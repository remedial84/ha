# /config/pyscript/speaker_say.py
#
# Says something on a Google speaker and goes on with what was playing. A speaker can run one thing
# at a time: the message takes the place of the music, so "play" afterwards has nothing to play.
# What was on is therefore remembered first and started again at the same spot:
#   Plex: the same queue, the same song, the same second.  An audiobook (audiobooks.py): where it was.
#   Files and radio streams: the same address.  Spotify and other apps can't be started again from here.
#
# A message on a group of speakers takes the place of whatever its members were playing, each on its own or
# as part of another group. So all Google speakers are remembered, and every one that was interrupted goes on.
# Messages for the same speakers wait for each other; the music comes back after the last one.
#
# The music isn't paused first: Plex never confirms that, and Home Assistant gives up after ten seconds.
#
# Gives:
#   action  pyscript.speaker_say      entity_id, message, language (en-AU: Google Cloud voice, others: Google Translate)
#   sensor  sensor.speaker_say        what the last message interrupted, and how that went on (to find faults)

import json
import re
import time

PLEX, FILES = "9AC194DC", "CC1AD845"      # the apps on the speaker
MEMBER = ("705D30C6", "531A4F84")         # a speaker that plays along with its group
saying = []      # the messages being said or waiting for their turn: {"turn": number, "on": speaker, "group": bool}
turn = [0]
held = {}        # speaker: {"was": what it was playing, "with": [speakers playing along], "hit": a message came through it}


@pyscript_executor
def _queue_at(server, queue_id, key):
    """The Plex queue to go on with at this song: the same one if it stands there, otherwise one with the songs from here on"""
    from plexapi.playqueue import PlayQueue
    q = PlayQueue.get(server, queue_id, own=True, window=200)
    here = q.selectedItem
    if here is not None and here.key == key:
        return q.playQueueID
    keys = [i.key for i in q.items]
    if key not in keys:
        return None
    return PlayQueue.create(server, q.items[keys.index(key):], includeRelated=False).playQueueID


def _before(entity_id):
    """What is playing now, and how to start it again: None when nothing is"""
    if state.get(entity_id) not in ("playing", "buffering"):
        return None
    from homeassistant.core import async_get_hass
    from homeassistant.helpers.entity_component import DATA_INSTANCES
    a = state.getattr(entity_id) or {}
    url, at = a.get("media_content_id") or "", a.get("media_position") or 0
    if a.get("media_position_updated_at"):
        at = at + max(0, time.time() - a["media_position_updated_at"].timestamp())
    if "/api/tts_proxy/" in url:
        return None
    was = {"app": a.get("app_id"), "name": a.get("app_name"), "url": url, "at": int(at), "type": a.get("media_content_type") or "music", "title": a.get("media_title")}
    book = _book(entity_id)
    if book:
        was["book"] = book
    elif was["app"] == PLEX:
        status = async_get_hass().data[DATA_INSTANCES]["media_player"].get_entity(entity_id).media_status
        found = re.search(r"/playQueues/(\d+)", json.dumps(getattr(status, "media_custom_data", None) or {}, default=str))
        was["queue"] = int(found.group(1)) if found else None
    return was


def _book(entity_id):
    try:
        return state.get(f"pyscript.audiobook_at_{entity_id.split('.')[1]}").split(" ", 1)
    except (NameError, AttributeError):
        return None


def _go_on(entity_id, was):
    """Starts again what was on. Gives back in a word how"""
    if was.get("book"):
        for i in range(12):      # until its place is saved
            if not _book(entity_id):
                break
            task.sleep(0.5)
        pyscript.audiobook_continue(reader=was["book"][0], item=was["book"][1], entity_id=entity_id, blocking=False)
        return "book"
    if was["app"] == PLEX:
        found = re.search(r"/library/metadata/(\d+)", was["url"])
        if not found:
            return "no song"
        how, what = "song", {"plex_key": int(found.group(1))}
        if was.get("queue"):
            try:
                from homeassistant.core import async_get_hass
                from homeassistant.components.plex.services import get_plex_server
                n = _queue_at(get_plex_server(async_get_hass()).plex_server, was["queue"], was["url"])
                if n:
                    how, what = "queue", {"playqueue_id": n}
            except Exception as e:
                log.error(f"speaker_say: queue: {type(e).__name__}: {e}")
        what["offset"] = was["at"]
        media_player.play_media(entity_id=entity_id, media_content_id="plex://" + json.dumps(what), media_content_type="music", blocking=True)
        return how
    if was["app"] == FILES and was["url"].startswith("http"):
        media_player.play_media(entity_id=entity_id, media_content_id=was["url"], media_content_type=was["type"], extra={"title": was["title"], "current_time": was["at"]}, blocking=True)
        return "file"
    return "can't"


def _speakers():
    """All Google speakers and groups, and which of them are groups"""
    from homeassistant.core import async_get_hass
    from homeassistant.helpers import entity_registry
    from homeassistant.helpers.entity_component import DATA_INSTANCES
    hass = async_get_hass()
    known, players = entity_registry.async_get(hass).entities, hass.data[DATA_INSTANCES]["media_player"]
    every, groups = [], []
    for e in state.names("media_player"):
        if e in known and known[e].platform == "cast" and (state.getattr(e) or {}).get("device_class") == "speaker":
            every.append(e)
            cast = getattr(players.get_entity(e), "_cast_info", None)
            if getattr(getattr(cast, "cast_info", None), "cast_type", None) == "group":
                groups.append(e)
    return every, groups


def _url(entity_id):
    return (state.getattr(entity_id) or {}).get("media_content_id") or ""


def _remember(every):
    """Keeps what every speaker is playing now. What a message already interrupted stays as it was"""
    for e in every:
        if (state.getattr(e) or {}).get("app_id") in MEMBER or (e in held and held[e]["hit"]):
            continue
        was = _before(e)
        if was:
            along = [m for m in every if m != e and (state.getattr(m) or {}).get("app_id") in MEMBER and _url(m) == was["url"]]
            held[e] = {"was": was, "with": along, "hit": False}


def _look():
    """Marks the speakers whose music made place for a message"""
    for e in list(held):
        if [m for m in [e] + held[e]["with"] if "/api/tts_proxy/" in _url(m)]:
            held[e]["hit"] = True


def _all_go_on():
    """Starts again everything that was interrupted. Gives back {speaker: how}"""
    how, back = {}, []
    for e in list(held):
        kept = held.pop(e)
        if not kept["hit"]:
            continue
        was, now, url = kept["was"], state.get(e), _url(e)
        if now in ("playing", "buffering") and "/api/tts_proxy/" not in url:
            if url != was["url"]:
                how[e] = "something else is on"
                continue
            was = _before(e) or was       # the rest of its group played on
        try:
            how[e] = _go_on(e, was)
            if how[e] not in ("can't", "no song"):
                back.append(e)
        except Exception as x:
            how[e] = f"{type(x).__name__}: {x}"
            log.error(f"speaker_say: {e}: {how[e]}")
    for i in range(16):      # a next message has to find it playing
        if not [e for e in back if state.get(e) != "playing" or "/api/tts_proxy/" in _url(e)]:
            break
        task.sleep(0.5)
    return how


def _say(entity_id, message, language):
    """Says it and waits until it is over"""
    old = _url(entity_id)
    if language == "en-AU":
        tts.google_cloud_say(entity_id=entity_id, message=message, blocking=True)
    else:
        tts.google_translate_say(entity_id=entity_id, message=message, language=language, blocking=True)
    began, started, loaded = time.time(), False, 0
    while time.time() - began < (90 if started else 15):
        task.sleep(0.4)
        _look()
        s, url = state.get(entity_id), _url(entity_id)
        mine = "/api/tts_proxy/" in url and url != old
        if mine and s in ("playing", "buffering"):
            started = True
        elif started:
            break
        elif mine:      # loaded, not heard yet; a very short one can be over between two looks
            loaded = loaded or time.time()
            if time.time() - loaded > 4:
                break


@service
def speaker_say(entity_id=None, message=None, language="en-AU"):
    """yaml
name: Say something on a speaker
description: Says a message on a Google speaker or a group of them, then goes on with the music or the audiobook that was playing.
fields:
  entity_id:
    description: The speaker, or a group of speakers
    required: true
    example: media_player.kitchen_speaker
  message:
    description: What to say
    required: true
    example: Dinner is ready!
  language:
    description: en-AU for English, my for Burmese
    example: my
"""
    if isinstance(entity_id, list):
        entity_id = entity_id[0]
    every, groups = _speakers()
    turn[0] += 1
    me = {"turn": turn[0], "on": entity_id, "group": entity_id in groups}
    saying.append(me)
    how, fault, before = {}, None, {}
    try:
        since = time.time()
        while time.time() - since < 120:      # those before me on the same speakers
            first = saying[:saying.index(me)]
            if not [x for x in first if x["on"] == entity_id or x["group"] or me["group"]]:
                break
            task.sleep(0.3)
        _remember(every)
        try:
            _say(entity_id, message, language)
        except Exception as x:
            fault = x
        _look()
        before = {e: {k: v for k, v in held[e]["was"].items() if k != "url"} for e in held if held[e]["hit"]}
        if len(saying) == 1:      # the last one brings everything back
            if before:
                task.sleep(0.6)
            how = _all_go_on()
    finally:
        saying.remove(me)
        if not saying:
            held.clear()
    short = {e.split(".")[1]: how[e] for e in how}
    if fault:
        said = f"{type(fault).__name__}: {fault}"
    elif short:
        said = ", ".join([f"{e}: {short[e]}" for e in short])
    else:
        said = "after the next message" if before else "nothing was on"
    state.set("sensor.speaker_say", said[:200], new_attributes={"friendly_name": "Speaker message", "icon": "mdi:bullhorn", "speaker": entity_id, "before": before})
    if fault:
        raise fault
