#!/usr/bin/env python3
"""
Creates all climate automation helpers in Home Assistant via WebSocket API.
HA generates entity IDs from the name field, so we create with a name that
slugifies to the right ID, then rename to a friendly display name afterward.

Usage:
    python3 create_climate_helpers.py --token YOUR_TOKEN
    python3 create_climate_helpers.py --url ws://192.168.14.77:8123/api/websocket --token YOUR_TOKEN

Get your token: HA Profile -> Security -> Long-Lived Access Tokens
"""

import aiohttp
import asyncio
import argparse
import json
import re


def slugify(name: str) -> str:
    """Replicate HA's entity ID slugification."""
    name = name.lower()
    name = re.sub(r"[^a-z0-9_]+", "_", name)
    name = re.sub(r"_+", "_", name).strip("_")
    return name


async def create_helpers(url: str, token: str):
    if token.startswith("Bearer "):
        token = token[7:]

    msg_id = 0

    def next_id():
        nonlocal msg_id
        msg_id += 1
        return msg_id

    async with aiohttp.ClientSession() as session:
        async with session.ws_connect(url) as ws:

            # ── Auth ──────────────────────────────────────────────────────────
            msg = await ws.receive_json()
            assert msg["type"] == "auth_required", f"Expected auth_required, got {msg}"
            await ws.send_json({"type": "auth", "access_token": token})
            msg = await ws.receive_json()
            assert msg["type"] == "auth_ok", f"Auth failed: {msg}"
            print(f"Connected to HA {msg.get('ha_version', '?')}\n")

            async def send(payload: dict) -> dict:
                i = next_id()
                await ws.send_json({"id": i, **payload})
                while True:
                    r = await ws.receive_json()
                    if r.get("id") == i:
                        return r

            async def rename_entity(old_entity_id: str, new_entity_id: str, friendly_name: str):
                """Rename entity ID and set friendly name in registry."""
                r = await send({
                    "type": "config/entity_registry/update",
                    "entity_id": old_entity_id,
                    "new_entity_id": new_entity_id,
                    "name": friendly_name,
                })
                return r.get("success", False)

            failures = []

            async def make_input_number(
                target_id, friendly_name,
                minimum, maximum, initial,
                step=0.5, unit="°C", icon="mdi:thermometer"
            ):
                """
                Create input_number then rename its entity ID to target_id.
                The creation name must slugify to something HA accepts.
                We use the target_id (without domain) as the creation name so
                HA slugifies it to exactly what we want.
                """
                # Use underscores as spaces — HA slugifies spaces to underscores
                creation_name = target_id.replace("_", " ")
                domain = "input_number"
                expected_id = f"{domain}.{slugify(creation_name)}"

                r = await send({
                    "type": f"{domain}/create",
                    "name": creation_name,
                    "min": minimum,
                    "max": maximum,
                    "initial": initial,
                    "step": step,
                    "unit_of_measurement": unit,
                    "icon": icon,
                    "mode": "slider",
                })
                if not r.get("success"):
                    print(f"  ✗ {domain}.{target_id} — create failed: {json.dumps(r.get('error', r))[:120]}")
                    failures.append(f"{domain}.{target_id}")
                    return

                # Rename entity ID and set friendly display name
                full_target = f"{domain}.{target_id}"
                ok = await rename_entity(expected_id, full_target, friendly_name)
                if ok:
                    print(f"  ✓ {full_target}  ({friendly_name})")
                else:
                    print(f"  ~ {full_target} created but rename failed — check entity registry")

            async def make_input_boolean(target_id, friendly_name, icon="mdi:toggle-switch"):
                creation_name = target_id.replace("_", " ")
                domain = "input_boolean"
                expected_id = f"{domain}.{slugify(creation_name)}"

                r = await send({
                    "type": f"{domain}/create",
                    "name": creation_name,
                    "icon": icon,
                })
                if not r.get("success"):
                    print(f"  ✗ {domain}.{target_id} — create failed: {json.dumps(r.get('error', r))[:120]}")
                    failures.append(f"{domain}.{target_id}")
                    return

                full_target = f"{domain}.{target_id}"
                ok = await rename_entity(expected_id, full_target, friendly_name)
                if ok:
                    print(f"  ✓ {full_target}  ({friendly_name})")
                else:
                    print(f"  ~ {full_target} created but rename failed — check entity registry")

            async def make_input_select(target_id, friendly_name, options, icon="mdi:format-list-bulleted"):
                creation_name = target_id.replace("_", " ")
                domain = "input_select"
                expected_id = f"{domain}.{slugify(creation_name)}"

                r = await send({
                    "type": f"{domain}/create",
                    "name": creation_name,
                    "options": options,
                    "icon": icon,
                })
                if not r.get("success"):
                    print(f"  ✗ {domain}.{target_id} — create failed: {json.dumps(r.get('error', r))[:120]}")
                    failures.append(f"{domain}.{target_id}")
                    return

                full_target = f"{domain}.{target_id}"
                ok = await rename_entity(expected_id, full_target, friendly_name)
                if ok:
                    print(f"  ✓ {full_target}  ({friendly_name})")
                else:
                    print(f"  ~ {full_target} created but rename failed — check entity registry")

            # ── Temperature targets ───────────────────────────────────────────
            print("── Temperature targets ──")
            await make_input_number("climate_heat_target_day",        "Heat target — day",               10, 25, 18)
            await make_input_number("climate_heat_target_night",      "Heat floor — overnight (adults)", 10, 20, 15)
            await make_input_number("climate_heat_target_night_kids", "Heat floor — overnight (kids)",   10, 20, 16.5)
            await make_input_number("climate_heat_target_office",     "Heat target — Chris's office",    10, 25, 19)
            await make_input_number("climate_cool_target_day",        "Cool target — day",               18, 30, 24)

            # ── Solar boost ───────────────────────────────────────────────────
            print("\n── Solar boost limits ──")
            await make_input_number("climate_solar_boost_heat_max", "Solar boost — max heat target", 18, 25, 22)
            await make_input_number("climate_solar_boost_cool_min", "Solar boost — min cool target", 18, 24, 21)
            await make_input_number("climate_solar_threshold", "Solar threshold for boost", 500, 5000, 1500,
                                    step=100, unit="W", icon="mdi:solar-power")

            # ── Window advisory ───────────────────────────────────────────────
            print("\n── Window advisory ──")
            await make_input_number("climate_window_delta", "Window advisory — outdoor advantage", 0.5, 5, 2)

            # ── System ────────────────────────────────────────────────────────
            print("\n── System ──")
            await make_input_number("climate_preheat_minutes", "Home soon — preheat lead time",
                                    5, 60, 15, step=5, unit="min", icon="mdi:timer")

            print()
            await make_input_boolean("climate_windows_open",    "Climate — windows open",         "mdi:window-open")
            await make_input_boolean("climate_auto_enabled",    "Climate automation enabled",     "mdi:home-thermometer")
            await make_input_boolean("climate_nature_shutdown", "Climate — nature doing the job", "mdi:weather-sunny")

            print()
            await make_input_select("climate_season", "Climate season override",
                                    ["Auto", "Winter", "Summer"],
                                    icon="mdi:weather-partly-cloudy")

            # ── Summary ───────────────────────────────────────────────────────
            print()
            if failures:
                print(f"⚠️  {len(failures)} helper(s) failed:")
                for f in failures:
                    print(f"     • {f}")
                print("\nCreate these manually: Settings → Helpers → Add helper")
                print("Entity IDs must match exactly as listed above.")
            else:
                print("✓ All helpers created.")

            print()
            print("Next: Settings → System → Restart → Quick reload")
            print("Then paste template sensors, scripts, and automations.")


def main():
    parser = argparse.ArgumentParser(description="Create climate helpers in Home Assistant")
    parser.add_argument(
        "--url",
        default="ws://localhost:8123/api/websocket",
        help="WebSocket URL (default: ws://localhost:8123/api/websocket)"
    )
    parser.add_argument("--token", required=True, help="Long-lived access token")
    args = parser.parse_args()

    url = args.url
    if url.startswith("http://"):
        url = "ws://" + url[7:]
    elif url.startswith("https://"):
        url = "wss://" + url[8:]
    if not url.endswith("/api/websocket"):
        url = url.rstrip("/") + "/api/websocket"

    asyncio.run(create_helpers(url, args.token))


if __name__ == "__main__":
    main()