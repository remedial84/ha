# /config/pyscript/arrivals.py
#
# One message for one homecoming. Two people and a car that arrive shortly after each other used to send three
# messages; now whoever follows within three minutes of the last one joins the message that is already there.
#
# The first one sounds and shows the camera at that moment. Who follows changes the same message, without a sound.
# Once everybody is out of the camera's sight a moving picture takes the place of the still. For several who came
# together that is one film: the previews of Frigate one after the other, kept for two days in /media (not public).
#
# Leaving works the same way, in a message of its own.
#
# The automations decide what arriving and leaving is ("Person arriving detected", "Vehicle detected arriving",
# "Person leaving detected", "Vehicle detected leaving").
#
# Gives:
#   action  pyscript.arrival      event_id (Frigate's), what (person or car), where, plate, way (arriving or leaving),
#                             to (who gets it, allphones)
#   action  pyscript.arrival_film event_ids: makes such a film and says where it is, sends nothing (for a test; without ids: the last three)

import re
import time

CAMERA = "northwest"
TOGETHER = 180       # seconds after the last one in which somebody still belongs to the same homecoming
SETTLE = 0.5         # two people seen in the same moment: one sending
PATIENCE = 90        # the moving picture doesn't wait longer than this for somebody who stays in sight
AFTER = 4            # Frigate needs a moment to make it

FILMS = "/media/house_dashboard/arrivals"      # read as /media/local/house_dashboard/arrivals, which asks for a sign-in
FRAMES = 90          # of the whole film: a phone doesn't take a large picture in a message
WIDE = 400

homecoming = {}      # (who gets it, arriving or leaving): {"way", "tag", "seen": [{"id", "what", "where", "plate", "at"}], "want": the picture still to send, "busy", "loud": tries left to sound}
gone = {}            # Frigate's event: when it ended


@mqtt_trigger("frigate/events", "payload_obj['type'] == 'end'")
def arrival_out_of_sight(payload_obj=None):
    now = time.time()
    for old in [i for i, at in gone.items() if now - at > 600]:
        del gone[old]
    gone[payload_obj["after"]["id"]] = now


@pyscript_executor
def _join(urls, headers, folder, name, most, wide):
    """The previews one after the other as one moving picture. Gives (how many are in it, kilobytes, seconds)"""
    import io, os, time
    import requests
    from PIL import Image, ImageSequence
    parts = []
    for url in urls:
        for again in range(3):
            try:
                r = requests.get(url, headers=headers, timeout=15)
                if r.ok and r.content[:3] == b"GIF":
                    i = Image.open(io.BytesIO(r.content))
                    parts.append([(f.convert("RGB"), f.info.get("duration") or 100) for f in ImageSequence.Iterator(i)])
                    break
            except (requests.RequestException, OSError):
                pass
            time.sleep(2)
    if len(parts) < 2:
        return len(parts), 0, 0
    w, h = parts[0][0][0].size
    size = (min(w, wide), round(h * min(w, wide) / w))
    frames, times = [], []
    for p in parts:
        step = max(1, -(-len(p) * len(parts) // most))
        fast = min(1, 5000 / max(1, sum(t for _, t in p)))      # somebody who stays long is shown faster, in five seconds
        for k in range(0, len(p), step):
            frames.append(p[k][0].resize(size, Image.LANCZOS).quantize(96, dither=Image.Dither.NONE))
            times.append(max(40, round(sum(t for _, t in p[k:k + step]) * fast)))
        times[-1] += 500      # a breath before the next one
    os.makedirs(folder, exist_ok=True)
    for old in os.listdir(folder):
        if old.endswith(".gif") and time.time() - os.path.getmtime(os.path.join(folder, old)) > 2 * 86400:
            os.remove(os.path.join(folder, old))
    path = os.path.join(folder, name)
    frames[0].save(path + ".new", "GIF", save_all=True, append_images=frames[1:], duration=times, loop=0, optimize=False)
    os.replace(path + ".new", path)
    return len(parts), os.path.getsize(path) // 1024, sum(times) / 1000


def _frigate():
    from homeassistant.core import async_get_hass
    for v in async_get_hass().data.get("frigate", {}).values():
        if isinstance(v, dict) and "client" in v:
            return v["client"]
    raise RuntimeError("Frigate is not connected")


def _film(ids):
    """One moving picture of several sightings: where it can be read, or None. And what is in it"""
    c = _frigate()
    ids = [i for i in ids if re.fullmatch(r"[\w.-]{6,60}", str(i))]
    name = f"{ids[-1]}-{len(ids)}.gif"
    n, kb, seconds = _join([f"{c._host}/api/events/{i}/preview.gif" for i in ids], c.get_auth_headers(), FILMS, name, FRAMES, WIDE)
    return (f"/media/local/house_dashboard/arrivals/{name}" if n > 1 else None), {"sightings": n, "kilobytes": kb, "seconds": seconds}


@service(supports_response="only")
def arrival_film(event_ids=None):
    if not event_ids:
        c = _frigate()
        event_ids = [e["id"] for e in reversed(c.api_wrapper("get", f"{c._host}/api/events?limit=3&has_clip=1&cameras={CAMERA}"))]
    url, what = _film(event_ids)
    return {"url": url, "event_ids": event_ids, **what}


def _words(seen, way):
    """Title, text and icon for everybody who came (or left) so far"""
    out = way == "leaving"
    people = [s for s in seen if s["what"] != "car"]
    cars = [s for s in seen if s["what"] == "car"]
    plates = [f"Plate: {s['plate']}." for s in cars if s["plate"]]
    if len(seen) == 1:
        if cars:
            text = " ".join(plates) or ("A car is heading off." if out else "A car at the house.")
            return "🚗💨 Vehicle Leaving" if out else "🚗🏠 Vehicle Arriving", text, "mdi:car"
        if out:
            return "👋 Person Leaving", f"{seen[0]['where'] or 'Someone is heading down the driveway'}.", "mdi:exit-run"
        return "🚶‍♂️ Person Arriving", f"{seen[0]['where'] or 'Someone at the house'}.", "mdi:walk"
    who = []
    if people:
        who.append("Person" if len(people) == 1 else f"{len(people)} People")
    if cars:
        who.append("a Car" if people and len(cars) == 1 else f"{len(cars)} Cars")
    clock = [time.strftime("%I:%M %p", time.localtime(s["at"])).lstrip("0").lower() for s in (seen[0], seen[-1])]
    when = f"At {clock[0]}." if clock[0] == clock[1] else f"First at {clock[0]}, last at {clock[1]}."
    if out:
        return f"{'🚗' if cars else ''}👋 {' and '.join(who)} Leaving", " ".join([when] + plates), "mdi:home-export-outline"
    return f"{'🚗' if cars else '🚶‍♂️'}🏠 {' and '.join(who)} Arriving", " ".join([when] + plates), "mdi:home-import-outline"


def _send(h, to, picture):
    """Show this homecoming as it is now. Sendings of one homecoming go one after the other, so the newest stays"""
    h["want"] = picture
    if h["busy"]:
        return
    h["busy"] = True
    try:
        task.sleep(SETTLE)
        while h["want"]:
            picture, h["want"] = h["want"], None
            title, message, icon = _words(h["seen"], h["way"])
            last = h["seen"][-1]["id"]
            clip = f"/lovelace-house-v2/outside?clip={','.join([s['id'] for s in h['seen'][-8:]])}"      # one after the other
            still = picture == "still"
            image = f"/api/camera_proxy/camera.{CAMERA}" if still else f"/api/frigate/notifications/{last}/event_preview.gif"
            if not still and len(h["seen"]) > 1:
                try:
                    image = _film([s["id"] for s in h["seen"][-8:]])[0] or image
                except Exception as e:
                    log.warning(f"arrivals: film: {type(e).__name__}: {e}")          # the last one's own picture then
            first = h["loud"] > 0
            data = {
                "tag": h["tag"],
                "group": f"{CAMERA}-frigate-notification",
                "image": image,
                "attachment": {"url": image, "content-type": "jpeg" if still else "gif"},
                "clickAction": clip,
                "url": clip,
                "actions": [
                    {"action": "URI", "title": "View Clip", "uri": clip},
                    {"action": "URI", "title": "View Stream", "uri": f"entityId:camera.{CAMERA}"},
                    {"action": "URI", "title": "Who is it?", "uri": f"/lovelace-house-v2/outside?who={last}"},
                ],
                "color": "#03a9f4",
                "notification_icon": icon,
                "priority": "high",
                "ttl": 0,
                "push": {"sound": {"name": "default" if first else "none", "volume": 1 if first else 0, "critical": 0}},
            }
            if not first:
                data["alert_once"] = True
            try:
                service.call("notify", to, blocking=True, title=title, message=message, data=data)
                h["loud"] = 0
            except Exception as e:
                h["loud"] -= 1          # nobody heard it: the next one may sound, once
                log.error(f"arrivals: sending: {type(e).__name__}: {e}")
    finally:
        h["busy"] = False


@service
def arrival(event_id, what="person", where="", plate="", to="allphones", way="arriving"):
    """Somebody or a car arrived or left: a new message, or added to the one of this homecoming"""
    now = time.time()
    h = homecoming.get((to, way))
    if h is None or now - h["seen"][-1]["at"] > TOGETHER:
        h = homecoming[(to, way)] = {"way": way, "tag": f"{way}-{event_id}", "seen": [], "want": None, "busy": False, "loud": 2}
    if event_id in [s["id"] for s in h["seen"]]:
        return
    h["seen"].append({"id": event_id, "what": what, "where": where, "plate": plate, "at": now})
    mine = len(h["seen"])
    _send(h, to, "still")
    while time.time() - now < PATIENCE and [s for s in h["seen"] if s["id"] not in gone]:
        task.sleep(1)
        if len(h["seen"]) != mine:
            return          # the one who came after this one sees to the picture
    task.sleep(AFTER)
    if len(h["seen"]) == mine:
        _send(h, to, "moving")
