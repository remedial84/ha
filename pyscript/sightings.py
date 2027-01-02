# /config/pyscript/sightings.py
#
# Gives somebody the camera saw a name in Frigate, so that the sighting can be found by it later.
# An empty name takes it away again.
#
# Gives:
#   action  pyscript.name_sighting    event_id (Frigate's), name

import re


@service(supports_response="optional")
def name_sighting(event_id, name=""):
    from homeassistant.core import async_get_hass
    if not re.fullmatch(r"[\w.-]{6,60}", str(event_id)):
        raise ValueError("not an id of Frigate")
    clients = [v["client"] for v in async_get_hass().data.get("frigate", {}).values() if isinstance(v, dict) and "client" in v]
    if not clients:
        raise RuntimeError("Frigate is not connected")
    c = clients[0]
    answer = c.api_wrapper("post", f"{c._host}/api/events/{event_id}/sub_label", data={"subLabel": str(name)[:100], "subLabelScore": 1.0 if name else None, "camera": None})
    return {"answer": answer}
