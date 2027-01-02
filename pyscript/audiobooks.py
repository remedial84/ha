# /config/pyscript/audiobooks.py
#
# Carries on with an audiobook from Audiobookshelf on a Google speaker, and tells
# Audiobookshelf how far it got, so a phone picks up at the same place afterwards.
#
# Setup, in /config/secrets.yaml (then reload pyscript, no restart needed):
#   audiobookshelf_url: https://the.address.the.phones.use
#   audiobookshelf_key_<reader>: an API key of that reader      (one line per reader)
# A key is made in Audiobookshelf under Settings > API Keys; choose there whose it is.
#
# Gives:
#   action  pyscript.audiobook_continue   reader, entity_id, item (optional)
#   sensor  sensor.audiobook_<reader>     the book that comes next; attribute `books` has the last few, and the next ones of their series

import time

SECRETS = "/config/secrets.yaml"
LOOK = 2        # seconds between two looks at the speaker
TELL = 20       # seconds between two reports to Audiobookshelf


@pyscript_executor
def _read_secrets(path):
    import yaml
    with open(path) as f:
        return yaml.safe_load(f) or {}


@pyscript_executor
def _http(method, url, key, body=None):
    import requests
    r = requests.request(method, url, headers={"Authorization": f"Bearer {key}"}, json=body, timeout=20)
    r.raise_for_status()
    return r.json() if "json" in r.headers.get("Content-Type", "") else None


def _readers():
    s = _read_secrets(SECRETS)
    base = str(s.get("audiobookshelf_url") or "").rstrip("/")
    if base and "://" not in base:
        base = "https://" + base
    start = "audiobookshelf_key_"
    return base, {k[len(start):]: v for k, v in s.items() if k.startswith(start) and v} if base else {}


def _left(seconds):
    m = int(seconds // 60)
    return f"{m // 60} h {m % 60} min left" if m >= 60 else f"{m} min left"


def _series(m):
    """A book's series: [(id, number)]"""
    of, out = m.get("series") or [], []
    for x in of if isinstance(of, list) else [of]:
        try:
            out.append((x["id"], float(x.get("sequence") or "")))
        except ValueError:
            out.append((x["id"], None))
    return out


def _next_book(i):
    m = i["media"]["metadata"]
    nr = [n for s, n in _series(m) if n is not None]
    return {"id": i["id"], "title": m.get("title") or "Book", "author": m.get("authorName") or "", "left": f"next in the series, book {nr[0]:g}" if nr else "next in the series"}


def _books(base, key):
    """What can be gone on with: the book last played on a speaker, or when that is finished the next one of its series;
    then the other unfinished books by when they were last heard, then Audiobookshelf's own "Continue Series" """
    items = _http("GET", f"{base}/api/me/items-in-progress?limit=12", key)["libraryItems"]
    me = _http("GET", f"{base}/api/me", key)
    heard = _http("GET", f"{base}/api/me/listening-sessions?itemsPerPage=40", key)["sessions"]
    progress = {p["libraryItemId"]: p for p in me.get("mediaProgress", []) if not p.get("episodeId")}
    books = []
    for i in items:
        p = progress.get(i["id"])
        if i.get("mediaType") != "book" or not p or p.get("isFinished") or not p.get("duration") or p.get("hideFromContinueListening"):
            continue
        m = i["media"]["metadata"]
        books.append({"id": i["id"], "title": m.get("title") or "Book", "author": m.get("authorName") or "", "left": _left(max(0, p["duration"] - p["currentTime"]))})
    books = books[:6]
    cast = [h for h in heard if "cast" in str(h.get("mediaPlayer")).lower() and not h.get("episodeId")] or ([] if books else heard)
    done = [i for i in progress if progress[i].get("isFinished")]
    first, after = [], []
    if cast:
        last = cast[0]["libraryItemId"]
        first = [b for b in books if b["id"] == last]
        if not first and last in done:
            try:
                first = _after(base, key, cast[0], progress)
            except Exception as e:
                log.error(f"audiobooks: next of the series: {type(e).__name__}")
    far = {}      # how far somebody is in each series: an earlier book isn't "next"
    for h in heard:
        for s, n in _series(h.get("mediaMetadata") or {}):
            if n is not None:
                far[s] = max(n, far.get(s, n))
    try:
        for l in _http("GET", f"{base}/api/libraries", key)["libraries"]:
            if l.get("mediaType") != "book":
                continue
            for shelf in _http("GET", f"{base}/api/libraries/{l['id']}/personalized?limit=8", key):
                if shelf["id"] == "continue-series":
                    for i in shelf["entities"]:
                        behind = [s for s, n in _series(i["media"]["metadata"]) if n is not None and n < far.get(s, n)]
                        if i["media"].get("duration") and i["id"] not in done and not behind:
                            after.append(_next_book(i))
    except Exception as e:
        log.error(f"audiobooks: continue series: {type(e).__name__}")
    out = []
    for b in first + books + after:
        if b["id"] not in [o["id"] for o in out]:
            out.append(b)
    return out[:12]


def _after(base, key, heard, progress):
    """The next unfinished book of the series of the book that was heard: a list of one, or an empty one"""
    import base64
    for series, number in _series(heard.get("mediaMetadata") or {}):
        if number is None:
            continue
        code = base64.b64encode(series.encode()).decode().replace("=", "%3D").replace("+", "%2B").replace("/", "%2F")
        found = _http("GET", f"{base}/api/libraries/{heard['libraryId']}/items?limit=200&minified=1&filter=series.{code}", key)["results"]
        later = []
        for i in found:
            for s, n in _series(i["media"]["metadata"]):
                if s == series and n is not None and n > number and i["media"].get("duration") and not (progress.get(i["id"]) or {}).get("isFinished"):
                    later.append((n, i["id"], i))
        if later:
            return [_next_book(later[[x[:2] for x in later].index(min([x[:2] for x in later]))][2])]
    return []


def _tell_sensor(reader, base, key):
    books = _books(base, key)
    state.set(f"sensor.audiobook_{reader}", books[0]["title"][:250] if books else "none", new_attributes={"friendly_name": f"Audiobook {reader.capitalize()}", "icon": "mdi:book-play", "books": books})
    return books


@time_trigger("startup", "period(now, 10min)")
def audiobooks_refresh():
    base, readers = _readers()
    for reader, key in readers.items():
        try:
            _tell_sensor(reader, base, key)
        except Exception as e:
            log.error(f"audiobooks: {reader}: {type(e).__name__}")


def _spot(entity_id, url):
    """What the speaker does with this file: (state, seconds into it). None: it plays something else, or is off"""
    s = state.get(entity_id)
    a = state.getattr(entity_id) or {}
    if s in ("off", "unavailable", "unknown", "standby") or a.get("media_content_id") != url:
        return None
    at = a.get("media_position") or 0
    if s == "playing" and a.get("media_position_updated_at"):
        at = at + max(0, time.time() - a["media_position_updated_at"].timestamp())
    return s, at


@service
def audiobook_continue(reader=None, entity_id=None, item=None):
    """yaml
name: Continue an audiobook
description: Carries on with a book from Audiobookshelf on a speaker, where its reader left off.
fields:
  reader:
    description: Whose place in the book (audiobookshelf_key_<reader> in secrets.yaml)
    required: true
    example: val
  entity_id:
    description: The speaker
    required: true
    example: media_player.valerie_speaker
  item:
    description: The id of a book. Left out, the one last played on a speaker, or the next of its series
"""
    if isinstance(entity_id, list):
        entity_id = entity_id[0]
    base, readers = _readers()
    key = readers.get(reader)
    if not key:
        raise ValueError(f"No Audiobookshelf key for {reader}")
    if not item:
        books = _books(base, key)
        if not books:
            raise ValueError("No unfinished book")
        item = books[0]["id"]
    task.unique(f"audiobook {entity_id}")       # another book on the same speaker ends this one
    s = _http("POST", f"{base}/api/items/{item}/play", key, {"deviceInfo": {"deviceId": f"home-assistant {entity_id}", "clientName": "Home Assistant"}, "mediaPlayer": "cast-player", "forceDirectPlay": True, "supportedMimeTypes": []})
    tracks, total = s["audioTracks"], s["duration"]
    at, n = s["currentTime"], 0
    while n < len(tracks) - 1 and at >= tracks[n]["startOffset"] + tracks[n]["duration"]:
        n += 1
    done, told, said, playing = at, 0, time.time(), False

    mark = f"pyscript.audiobook_at_{entity_id.split('.')[1]}"      # for speaker_say.py: what to go on with after a message
    state.set(mark, f"{reader} {item}")
    def_url = f"{base}/public/session/{s['id']}/track/"
    try:
        while n < len(tracks):
            t = tracks[n]
            url, begin = f"{def_url}{t['index']}", max(0, at - t["startOffset"])
            media_player.play_media(entity_id=entity_id, media_content_id=url, media_content_type=t.get("mimeType") or "audio/mpeg", blocking=True,
                                    extra={"title": s["displayTitle"], "thumb": f"{base}/api/items/{item}/cover", "current_time": begin, "stream_type": "BUFFERED",
                                           "metadata": {"metadataType": 3, "title": s["displayTitle"], "artist": s.get("displayAuthor") or "", "images": [{"url": f"{base}/api/items/{item}/cover"}]}})
            began, seen, ended, before = time.time(), False, False, time.time()
            while True:
                task.sleep(LOOK)
                now, spot = time.time(), _spot(entity_id, url)
                near = t["startOffset"] + t["duration"] - done < 8
                if spot and spot[0] in ("playing", "paused", "buffering"):
                    seen = True
                    if spot[0] == "playing":
                        told += now - before
                    done = min(total, t["startOffset"] + min(spot[1], t["duration"]))
                elif seen:
                    ended = near
                    break
                elif now - began > 40:          # it never started
                    break
                before = now
                if seen and (now - said > TELL and told > 0 or playing and spot[0] == "paused"):
                    _report(base, key, s["id"], "sync", done, told, total)
                    told, said = 0, now
                playing = bool(spot) and spot[0] == "playing"
            if not ended:
                break
            at = done = t["startOffset"] + t["duration"]
            n += 1
    finally:
        _report(base, key, s["id"], "close", done, told, total)
        state.delete(mark)
    _tell_sensor(reader, base, key)


def _report(base, key, session, what, at, listened, total):
    try:
        _http("POST", f"{base}/api/session/{session}/{what}", key, {"currentTime": at, "timeListened": round(listened), "duration": total})
    except Exception as e:
        log.error(f"audiobooks: {what} failed: {type(e).__name__}")
