# python_scripts/create_person.py

# Parameters passed from the action call
name = data.get("name")
trackers = data.get("trackers", [])

if not name:
    logger.error("Application Error: No name provided for person creation.")
else:
    # We use the internal 'hass' object which has full registry access
    # This is the exact same method the UI uses.
    hass.async_create_task(
        hass.services.async_call(
            "person", "create", 
            {"name": name, "device_trackers": trackers}, 
            blocking=False
        )
    )
    logger.info(f"Application Success: Created person {name}")