# /config/pyscript/party.py
#
# Party mode: input_boolean.party_mode on and off (packages/party.yaml has its settings).
#
# On:   the rules that would spoil a party are paused, the lights play, Library Radio plays on the better speakers.
# Off:  everything that was changed goes back to how it was before. What that is stands in pyscript.party, which
#       survives a restart of Home Assistant, so a party that ends while it is down is tidied up as well.
# At 4 in the morning a party that somebody forgot ends by itself.
#
# Surprises (input_boolean.party_surprises): a wave of colour after two minutes and then every quarter of an hour, and the front steps
# greet who comes up the driveway.
#
# Gives:
#   action  pyscript.party_show       the house shows what it can do, for a minute
#   action  pyscript.party_rehearse   what on and off would do now, without doing any of it

import random
import re
import time

SWITCH, NOTE, MUSIC = "input_boolean.party_mode", "pyscript.party", "media_player.better_speakers"

# Spoils a party: lights that go white or out, announcements over the music, bedtime, the camera over the TV.
# Goes on: storage and pantry lights, fridge and freezer alarms, fire alarm, messages about who arrives, climate by day.
PAUSED = ["automation." + a for a in (
    "upstairs_light_on_motion", "downstairs_light_on_motion", "hallway_lights_on_motion", "front_steps_light_motion",
    "set_lights_when_watching_tv", "brighten_when_tv_stopped", "brighten_lights_when_show_paused",
    "down_lights_party_mode_from_hallway", "down_lights_party_mode_from_office", "down_lights_party_mode_from_rumpus",
    "re_enable_adaptive_lighting_for_downstairs_after_party_mode",
    "power_excess_power_in_the_house", "announcement_washing_complete", "announcement_weight_gain", "rubbish_takeout",
    "make_sure_the_front_door_gets_closed", "presence_announce_arrivals_on_door_open", "presence_announce_departures",
    "security_frigate_alert_person_leaving_detected", "security_frigate_alert_vehicle_detected_leaving",
    "valerie_bedtime_30_minute_warning_8_00pm", "valerie_bedtime_10_minute_warning_8_20pm", "valerie_bedtime_sequence_8_30pm",
    "check_things_at_bedtime", "climate_night_mode_master_bedroom_light_off", "climate_night_mode_backup_11pm",
    "presence_away_mode_everyone_left_home", "media_show_camera_on_tv_person_on_the_driveway_or_stairs")]
SUNNY = ["switch.adaptive_lighting_" + s for s in ("mostlights", "kitchenlights", "downstairslights")]

L = lambda name, *n: [f"light.{name}_{i}" for i in n]
UP = L("deck_light", 4, 3, 2, 1) + L("family", 2, 1, 4, 3) + L("cooking", 1, 3, 2, 5, 4) + L("table", 2, 1, 4, 3) + L("living_room_downlight", 3, 6, 2, 5, 4, 1) + L("hallway", 4, 3, 2, 1) + L("front_steps", 2, 1)
RUMPUS = L("down_hallway", 1, 2, 3) + L("down_office", 4, 2, 3, 1) + L("rumpus", 4, 1, 5, 2, 6, 3)
REST = L("office", 1, 2) + L("valerie", 2, 4, 1, 3) + L("wesley", 4, 3, 2, 1) + L("master_bedroom", 5, 3, 4, 6, 2, 7, 1) + L("guest", 1)
WHERE = {"Party rooms": UP + RUMPUS, "Upstairs": UP, "Rumpus": RUMPUS, "Whole house": UP + RUMPUS + REST}
LOOK = {"Rainbow": "prism", "Fire": "fire", "Ocean": "underwater", "Space": "cosmos", "Colour dance": None}
COLOURS = [(0, 100), (28, 100), (50, 100), (110, 95), (170, 95), (205, 100), (245, 95), (280, 95), (320, 95)]
STEPS = L("front_steps", 2, 1)

state.persist(NOTE)
run = [0]            # goes up when the lights get something else to do: whatever was playing with them stops
greeted = [0]
fake = [None]        # what the rehearsal wrote down
dry = [None]         # a list: a rehearsal, commands are written down there instead of sent


def _do(action, **data):
    if dry[0] is not None:
        dry[0].append({action: data})
        return
    domain, name = action.split(".")
    try:
        service.call(domain, name, blocking=True, **data)
    except Exception as e:      # one lamp without power doesn't end the party, nor keep it from being tidied up
        log.warning(f"party: {action} {data.get('entity_id')}: {type(e).__name__}: {e}")


def _tell(action, **data):
    """The same without waiting until it is done: speakers take their time, and lights shouldn't wait for them"""
    if dry[0] is not None:
        dry[0].append({action: data})
        return
    domain, name = action.split(".")
    service.call(domain, name, blocking=False, **data)


def _nap(seconds):
    if dry[0] is None:
        task.sleep(seconds)


def _is(entity_id):
    try:
        return state.get(entity_id)
    except NameError:
        return None


def _attr(entity_id):
    try:
        return state.getattr(entity_id) or {}
    except NameError:
        return {}


def _note():
    if dry[0] is not None:
        return fake[0]
    if _is(NOTE) != "on":
        return None
    a = _attr(NOTE)
    return {k: a.get(k) for k in ("since", "rules", "sunny", "lights", "volumes", "pond")}


def _keep(note):
    if dry[0] is not None:
        fake[0] = note
    else:
        state.set(NOTE, "on" if note else "off", new_attributes=dict(note or {}, friendly_name="Party, what to put back", icon="mdi:party-popper"))


def _lamps():
    """Where the party is, as far as these lamps have power"""
    return [e for e in WHERE.get(_is("input_select.party_where"), WHERE["Party rooms"]) if _is(e) in ("on", "off")]


def _everywhere(lamps):
    """Room by room in turn, so that something happens in every room at once instead of a wave that is elsewhere"""
    rooms = {}
    for e in lamps:
        rooms.setdefault(e.rsplit("_", 1)[0], []).append(e)
    rooms, out = list(rooms.values()), []
    for i in range(max([len(x) for x in rooms] or [0])):
        out += [x[i] for x in rooms if i < len(x)]
    return out


def _colour(e, colour, transition):
    if _attr(e).get("effect") not in (None, "off"):       # a lamp that plays an effect doesn't listen to colours
        _do("light.turn_on", entity_id=e, effect="off")
    _do("light.turn_on", entity_id=e, hs_color=list(colour), brightness_pct=100, transition=transition)


def _volumes():
    """How loud every Google speaker is, also those that play nothing"""
    from homeassistant.core import async_get_hass
    from homeassistant.helpers import entity_registry
    from homeassistant.helpers.entity_component import DATA_INSTANCES
    hass = async_get_hass()
    known, players, loud = entity_registry.async_get(hass).entities, hass.data[DATA_INSTANCES]["media_player"], {}
    for e in state.names("media_player"):
        if e not in known or known[e].platform != "cast" or _attr(e).get("device_class") != "speaker":
            continue
        player = players.get_entity(e)
        info, now = getattr(getattr(player, "_cast_info", None), "cast_info", None), getattr(player, "cast_status", None)
        if getattr(info, "cast_type", None) != "group" and getattr(now, "volume_level", None) is not None:
            loud[e] = round(now.volume_level, 2)
    return loud


def _take(note, lamps):
    """Writes down how these lamps were before the party touched them"""
    for e in lamps:
        if e not in note["lights"]:
            a = _attr(e)
            note["lights"][e] = {"on": _is(e) == "on", "brightness": a.get("brightness"), "kelvin": a.get("color_temp_kelvin")}


def _paint(lamps, mine, slow=0.3):
    """The chosen look, lamp after lamp"""
    effect = LOOK.get(_is("input_select.party_lights"))
    for i, e in enumerate(lamps):
        if run[0] != mine:
            return
        if effect:
            _do("light.turn_on", entity_id=e, effect=effect, brightness_pct=100)
        else:
            _do("light.turn_on", entity_id=e, effect="off")
            _do("light.turn_on", entity_id=e, hs_color=list(COLOURS[i % len(COLOURS)]), brightness_pct=100, transition=1)
        _nap(slow)


def _wave(lamps, colour, mine, slow=0.08):
    for e in lamps:
        if run[0] != mine:
            return
        _colour(e, colour, 0.3)
        _nap(slow)


def _still_on(note):
    """The lamps of the party that nobody has switched off by hand"""
    return [e for e in _lamps() if e in note["lights"] and _is(e) == "on"]


def _play(mine):
    """Keeps the lights busy until something else is asked of them, or the party is over"""
    surprise = time.time() + random.randint(120, 180)      # the first one soon
    while run[0] == mine and _is(SWITCH) == "on":
        note = _note()
        if not note:
            return
        lamps = _still_on(note)
        if _is("input_boolean.party_surprises") == "on" and time.time() > surprise and lamps:
            surprise = time.time() + random.randint(600, 1200)
            for c in random.sample(COLOURS, 3):
                _wave(_everywhere(lamps), c, mine)
            _paint(_everywhere(lamps), mine, 0.1)
        elif LOOK.get(_is("input_select.party_lights")) is None and lamps:
            _do("light.turn_on", entity_id=random.choice(lamps), hs_color=list(random.choice(COLOURS)), brightness_pct=100, transition=2)
            task.sleep(0.5)
            continue
        task.sleep(2)


def _volume():
    try:
        return max(0.05, min(1, float(_is("input_number.party_volume")) / 100))
    except (TypeError, ValueError):
        return 0.5


def _begin():
    run[0] += 1
    mine = run[0]
    note = _note() or {"since": time.time(), "rules": [a for a in PAUSED if _is(a) == "on"], "sunny": [s for s in SUNNY if _is(s) == "on"], "lights": {}, "volumes": _volumes(), "pond": _is("switch.pond_lights")}
    lamps = _lamps()
    _take(note, lamps)
    _keep(note)          # first written down, then changed
    if note["rules"]:
        _do("automation.turn_off", entity_id=note["rules"], stop_actions=True)
    if note["sunny"]:
        _do("switch.turn_off", entity_id=note["sunny"])
    if _is("sun.sun") == "below_horizon":
        _do("switch.turn_on", entity_id="switch.pond_lights")
    if _is(MUSIC) not in ("playing", "buffering"):
        _do("script.voice_jukebox", speaker=MUSIC, songs="radio")
    _do("media_player.volume_set", entity_id=MUSIC, volume_level=_volume())
    _paint(lamps, mine)
    return mine


def _lamp_back(e, was):
    """An effect has to be ended by itself: a lamp that only goes out would show it again the next time"""
    if was["on"]:
        _do("light.turn_on", entity_id=e, effect="off")
        how = {"brightness": was["brightness"] or 255}
        if was["kelvin"]:
            how["color_temp_kelvin"] = was["kelvin"]
        _do("light.turn_on", entity_id=e, **how)
    else:
        _do("light.turn_on", entity_id=e, effect="off", brightness_pct=1)
        _do("light.turn_off", entity_id=e)


def _end():
    note = _note()
    run[0] += 1
    if not note:
        return
    _tell("media_player.media_stop", entity_id=MUSIC)
    dark, home = _is("sun.sun") == "below_horizon", _is("group.residents") == "home"
    others = [e for e in state.names("light") if e not in note["lights"] and re.search(r"_\d+$", e) and _is(e) == "off"]
    for e, was in note["lights"].items():
        _lamp_back(e, was)
        _nap(0.1)
    _nap(3)          # adaptive lighting looks at who is on, and the lamps are slow to say so
    if note["sunny"]:
        _do("switch.turn_on", entity_id=note["sunny"])
    lit = dark and home and not [e for e in note["lights"] if note["lights"][e]["on"]]
    if lit:
        _do("light.turn_on", entity_id=["light.kitchen", "light.hallway"])       # nobody has to look for their shoes in the dark
    for s in note["sunny"]:
        _do("adaptive_lighting.set_manual_control", entity_id=s, manual_control=False)
    _nap(3)          # it also looks after the whole downstairs as one light: one lamp on there, and it lights them all
    for e in [x for x in note["lights"] if not note["lights"][x]["on"]] + others:
        if _is(e) == "on" and not (lit and e.startswith(("light.cooking_", "light.table_", "light.hallway_"))):
            _do("light.turn_off", entity_id=e)
    if note["pond"] in ("on", "off"):
        _do(f"switch.turn_{note['pond']}", entity_id="switch.pond_lights")
    for e, loud in (note["volumes"] or {}).items():
        _do("media_player.volume_set", entity_id=e, volume_level=loud)
    for q in ("arrival", "departure"):      # who came and went meanwhile isn't announced afterwards
        _do("input_text.set_value", entity_id=f"input_text.{q}_queue", value="[]")
    if note["rules"]:
        _do("automation.turn_on", entity_id=note["rules"])
    _keep(None)          # everything is back: nothing left to do after a restart
    if _is("input_boolean.climate_auto_enabled") == "on":
        _do("script.climate_apply_zone_targets", reason="The party is over")
    if _is("group.residents") == "not_home":
        _do("automation.trigger", entity_id="automation.presence_away_mode_everyone_left_home", skip_condition=False)


@state_trigger(f"{SWITCH}")
def party_switch(value=None, old_value=None):
    if old_value not in ("on", "off") or value == old_value:      # Home Assistant starting, see below
        return
    task.unique("party_switch")      # on and off again straight away: only the last one counts
    if value == "on":
        mine = _begin()
        _play(mine)
    elif value == "off":
        _end()


@time_trigger("startup")
def party_after_restart():
    task.sleep(45)
    if _is(SWITCH) == "on":
        task.unique("party_switch")
        _play(_begin())
    elif _note():
        task.unique("party_switch")
        _end()


@time_trigger("cron(0 4 * * *)")
def party_is_over():
    if _is(SWITCH) == "on":
        input_boolean.turn_off(entity_id=SWITCH)


@state_trigger("input_select.party_lights", "input_select.party_where")
def party_looks():
    """Another look, or another part of the house. What is left out now goes back to how it was"""
    task.unique("party_looks")
    note = _note()
    if _is(SWITCH) != "on" or not note:
        return
    run[0] += 1
    mine = run[0]
    lamps = _lamps()
    gone = [e for e in note["lights"] if e not in lamps]
    new = [e for e in lamps if e not in note["lights"]]
    _take(note, lamps)
    _keep(note)
    for e in gone:
        _lamp_back(e, note["lights"][e])
    _paint([e for e in lamps if e in new or _is(e) == "on"], mine, 0.2)
    _play(mine)


@state_trigger("input_number.party_volume")
def party_volume():
    if _is(SWITCH) == "on":
        _do("media_player.volume_set", entity_id=MUSIC, volume_level=_volume())


@state_trigger("sun.sun == 'below_horizon'")
def party_sunset():
    if _is(SWITCH) == "on" and _note():
        _do("switch.turn_on", entity_id="switch.pond_lights")


@mqtt_trigger("frigate/events", "payload_obj['after']['label'] == 'person' and payload_obj['type'] != 'end' and 'drive' in payload_obj['after']['current_zones'] and 'drive' not in payload_obj['before']['current_zones']")
def party_guest():
    """The front steps greet who comes"""
    note = _note()
    if _is(SWITCH) != "on" or _is("input_boolean.party_surprises") != "on" or not note or time.time() - greeted[0] < 60:
        return
    steps = [e for e in STEPS if e in note["lights"] and _is(e) == "on"]
    if not steps:
        return
    greeted[0] = time.time()
    for c in ((110, 95), (50, 100), (320, 95), (205, 100), (110, 95)):
        for e in steps:
            _colour(e, c, 0.4)
        _nap(0.9)
    effect = LOOK.get(_is("input_select.party_lights"))
    for e in steps if effect and _is(SWITCH) == "on" else []:
        _do("light.turn_on", entity_id=e, effect=effect, brightness_pct=100)


def _hello():
    guests = [p for p in state.names("person") if _is(p) == "home"]
    hour = time.localtime().tm_hour
    text = f"Good {'evening' if hour >= 17 or hour < 4 else 'afternoon' if hour >= 12 else 'morning'} everybody. I am the house. "
    if len(guests) > 2:
        text += f"I know {len(guests)} of you by name. "
    warm = _attr("weather.evatt").get("temperature")
    if warm is not None:
        text += f"It is {round(warm)} degrees outside. "
    return text + "Watch my lights."


@service
def party_show():
    """yaml
name: Show off
description: The house says hello and plays with its lights for a minute. Only during a party.
"""
    task.unique("party_show", kill_me=True)
    note = _note()
    if dry[0] is None and (_is(SWITCH) != "on" or not note):
        return
    lamps = _everywhere(_still_on(note) if note else _lamps())
    _tell("script.media_show_camera_on_tv_now", seconds=20)
    _tell("pyscript.speaker_say", entity_id=MUSIC, message=_hello())
    run[0] += 1
    mine = run[0]
    for e in lamps:
        if run[0] != mine:       # somebody chose another look, or the party is over: that goes first
            return
        _do("light.turn_on", entity_id=e, effect="off", brightness_pct=2)
        _nap(0.05)
    _nap(1)
    for i, c in enumerate(((205, 100), (320, 95), (50, 100), (110, 95))):
        _wave(lamps[::-1] if i % 2 else lamps, c, mine)
    if run[0] != mine:
        return
    for i in range(4):
        _do("switch.toggle", entity_id="switch.pond_lights")
        _nap(0.8)
    for e in lamps:
        if run[0] != mine:
            return
        _do("light.turn_on", entity_id=e, effect="sparkle", brightness_pct=100)
        _nap(0.08)
    _nap(8)
    if run[0] == mine and (dry[0] is not None or _is(SWITCH) == "on"):
        _paint(lamps, mine, 0.15)
        if dry[0] is None:
            task.create(_play, mine)      # by itself: who asked for the show doesn't wait for the end of the party


@service(supports_response="only")
def party_rehearse():
    """yaml
name: Rehearse
description: Tells what starting and ending a party would do now, without doing any of it.
"""
    if _note() or _is(SWITCH) == "on":
        return {"error": "there is a party going on"}
    out, before = {}, run[0]
    dry[0] = []
    try:
        _begin()
        out["before"] = dict(fake[0])
        out["on"], dry[0] = dry[0], []
        party_show()
        out["show"], dry[0] = dry[0], []
        _end()
        out["off"] = dry[0]
    finally:
        dry[0] = fake[0] = None
        run[0] = before
    return out
