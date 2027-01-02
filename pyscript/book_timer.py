# /config/pyscript/book_timer.py
#
# A sleep timer for audiobooks: in bed time a book stops after half an hour of playing,
# at the end of a chapter when one ends between 25 and 35 minutes (the one nearest to 30).
# It doesn't matter how the book was started (the House, or cast from a phone).
#   - pausing stops the clock; a book that was already on when bed time begins gets its half hour from then
#   - starting a book again gives a new half hour; going on by itself after an announcement doesn't
# audiobooks.py sees the speaker stop and saves the place in the book.

import re
import time

SPEAKERS = ["media_player.valerie_speaker"]
BED_TIME = ("19:30", "05:00")       # from, until
MINUTES, EARLY, LATE = 30, 25, 35    # no chapter that ends between early and late: exactly the first
LOOK = 2                            # seconds between two looks
clock, access = {}, {}


@pyscript_executor
def _secrets(path):
    import yaml
    with open(path) as f:
        return yaml.safe_load(f) or {}


@pyscript_executor
def _session(base, keys, session):
    """What Audiobookshelf knows about what is playing: (chapter ends, where each file begins, length), or None"""
    import requests
    for key in keys:
        r = requests.get(f"{base}/api/session/{session}", headers={"Authorization": f"Bearer {key}"}, timeout=10)
        if r.status_code == 200:
            s = r.json()
            return [c["end"] for c in s.get("chapters") or []], {t["index"]: t["startOffset"] for t in s.get("audioTracks") or []}, s.get("duration") or 0
    return None


def _bed_time():
    from homeassistant.util import dt
    return not BED_TIME[1] <= dt.now().strftime("%H:%M") < BED_TIME[0]


def _look(speaker, host, now):
    """One look at the speaker. Gives back True when the book has to stop"""
    c = clock.setdefault(speaker, {"book": None, "heard": 0, "seen": 0, "before": now, "message": False, "chapters": None, "asked": 0})
    passed, c["before"] = now - c["before"], now
    s, url = state.get(speaker), (state.getattr(speaker) or {}).get("media_content_id") or ""
    if "/api/tts_proxy/" in url:
        c["message"] = True
        return False
    if s not in ("playing", "paused", "buffering") or host not in url and "/public/session/" not in url:
        return False
    book = url.split("?")[0].split("/track/")[0]
    if book != c["book"]:
        if not (c["message"] and now - c["seen"] < 180):
            c["heard"] = 0
        c.update(book=book, chapters=None, asked=0)
    elif s == "playing" and _bed_time():
        c["heard"] += min(passed, 10)
    c["seen"], c["message"] = now, False
    if c["heard"] < EARLY * 60 - 30 or s != "playing":
        return False
    end = _chapter_end(c, speaker, url, now)
    if end is None:
        if c["heard"] < MINUTES * 60:
            return False
    elif end == "book" or end > LOOK + 1:       # the book is over by itself, or the chapter goes on for a while
        return False
    elif end > 0:
        task.sleep(end)
    c["heard"] = 0
    return True


def _chapter_end(c, speaker, url, now):
    """Seconds until the chapter end to stop at. None: there is none. "book": it is the end of the book"""
    if c["chapters"] is None and c["asked"] < 3 and "/public/session/" in url:
        c["asked"] += 1
        try:
            c["chapters"] = _session(access["base"], access["keys"], url.split("/public/session/")[1].split("/")[0])
        except Exception as e:
            log.error(f"book_timer: chapters: {type(e).__name__}")
    if not c["chapters"]:
        return None
    ends, begins, length = c["chapters"]
    a = state.getattr(speaker) or {}
    begin = begins.get(int(re.findall(r"/track/(\d+)", url)[0])) if "/track/" in url else None
    if begin is None or a.get("media_position") is None or not a.get("media_position_updated_at"):
        return None
    at = begin + a["media_position"] + max(0, now - a["media_position_updated_at"].timestamp())
    near = None
    for end in ends:
        when = c["heard"] + end - at
        if end > at and EARLY * 60 <= when <= LATE * 60 and (near is None or abs(when - MINUTES * 60) < abs(near[0] - MINUTES * 60)):
            near = when, end
    if near is None:
        return None
    return "book" if near[1] > length - 5 else near[1] - at


@time_trigger("startup")
def book_timer():
    s = _secrets("/config/secrets.yaml")
    host = str(s.get("audiobookshelf_url") or "").split("://")[-1].strip("/") or "/public/session/"
    access.update(base=("http://" if str(s.get("audiobookshelf_url")).startswith("http://") else "https://") + host, keys=[s[k] for k in s if k.startswith("audiobookshelf_key_") and s[k]])
    while True:
        for speaker in SPEAKERS:
            try:
                if _look(speaker, host, time.time()):
                    media_player.media_stop(entity_id=speaker, blocking=True)
            except Exception as e:
                log.error(f"book_timer: {speaker}: {type(e).__name__}: {e}")
                task.sleep(20)
        task.sleep(LOOK)
