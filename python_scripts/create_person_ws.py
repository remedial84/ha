import aiohttp
import asyncio
import sys
import json

async def create_person():
    name = sys.argv[1]
    token = sys.argv[2]
    if token.startswith("Bearer "): token = token[7:]
    
    trackers_arg = sys.argv[3] if len(sys.argv) > 3 else ""
    trackers = trackers_arg.split(",") if trackers_arg else []

    url = "http://localhost:8123/api/websocket"

    async with aiohttp.ClientSession() as session:
        async with session.ws_connect(url) as ws:
            await ws.receive_json() # auth_required
            await ws.send_json({"type": "auth", "access_token": token})
            await ws.receive_json() # auth_ok

            # 1. Create the Person
            await ws.send_json({
                "id": 1,
                "type": "person/create",
                "name": name,
                "device_trackers": trackers
            })
            resp = await ws.receive_json()
            
            # 2. Get the Entity ID and apply the 'identity' label
            # We slugify the name to guess the entity_id
            entity_id = f"person.{name.lower().replace(' ', '_')}"
            
            await ws.send_json({
                "id": 2,
                "type": "config/entity_registry/update",
                "entity_id": entity_id,
                "labels": ["identity"]
            })
            await ws.receive_json()
            print(json.dumps(resp))

if __name__ == "__main__":
    asyncio.run(create_person())