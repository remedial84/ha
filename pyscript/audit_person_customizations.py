# /config/pyscript/person_customize_audit.py
#
# Service: pyscript.audit_person_customizations
#
# Call with return_response: true from Developer Tools > Actions to get
# copy-paste YAML back in the response panel.
#
# Returns:
#   new_persons:        YAML block for persons with no customize.yaml entry at all
#   incomplete_persons: YAML block for persons with an entry but missing fields
#   summary:            Human-readable summary

CUSTOMIZE_YAML  = "/config/customize.yaml"
REQUIRED_FIELDS = ["nicknames", "burmese_name", "immich_name"]


@pyscript_executor
def _read_yaml_file(path):
    import yaml
    with open(path) as f:
        return yaml.safe_load(f)


@pyscript_executor
def _to_yaml(data):
    import yaml

    class _PlainDumper(yaml.Dumper):
        pass

    def _str_representer(dumper, data):
        return dumper.represent_scalar("tag:yaml.org,2002:str", data)

    _PlainDumper.add_representer(str, _str_representer)

    return yaml.dump(
        data,
        Dumper=_PlainDumper,
        default_flow_style=False,
        allow_unicode=True,
        sort_keys=False,
        width=120,
    ).strip()


@pyscript_executor
def _is_burmese(text):
    """Check if string contains Myanmar Unicode characters (U+1000-U+109F)."""
    for c in text:
        if "\u1000" <= c <= "\u109f":
            return True
    return False


def _generate_burmese_name(full_name):
    """Call ai_task to transliterate a name into Burmese script."""
    try:
        response = service.call(
            "ai_task", "generate_data",
            blocking=True,
            return_response=True,
            task_name="Burmese name transliteration",
            instructions=(
                f"Transliterate the name '{full_name}' into Burmese script (Myanmar Unicode). "
                f"Return ONLY the Burmese script transliteration of the name, nothing else. "
                f"No explanation, no punctuation, just the name in Burmese script."
            ),
        )
        result = (response or {}).get("data", "").strip()
        if result and _is_burmese(result):
            return result
    except Exception as ex:
        log.warning(f"person_customize_audit: Burmese generation failed for {full_name}: {ex}")
    return None


@service(supports_response="only")
def audit_person_customizations():
    """Audit person customizations and return copy-paste YAML for missing entries."""

    customize = _read_yaml_file(CUSTOMIZE_YAML) or {}
    all_persons = sorted(state.names("person"))

    new_stubs        = {}
    incomplete_stubs = {}

    for entity_id in all_persons:
        existing = customize.get(entity_id)
        attrs    = state.getattr(entity_id) or {}
        friendly = attrs.get("friendly_name", entity_id.split(".")[1].title())

        if existing is None:
            burmese = _generate_burmese_name(friendly)
            new_stubs[entity_id] = {
                "nicknames":    [friendly],
                "burmese_name": burmese if burmese else "# TODO",
                "immich_name":  "# TODO",
            }

        elif isinstance(existing, dict):
            absent = [f for f in REQUIRED_FIELDS if not existing.get(f)]
            if not absent:
                continue

            stub = {
                "nicknames":    existing.get("nicknames", ["# TODO"]),
                "burmese_name": existing.get("burmese_name"),
                "immich_name":  existing.get("immich_name"),
            }

            if "burmese_name" in absent:
                burmese = _generate_burmese_name(friendly)
                stub["burmese_name"] = burmese if burmese else "# TODO"

            if "immich_name" in absent:
                stub["immich_name"] = "# TODO"

            incomplete_stubs[entity_id] = stub

    new_yaml        = _to_yaml(new_stubs)        if new_stubs        else "# None"
    incomplete_yaml = _to_yaml(incomplete_stubs) if incomplete_stubs else "# None"

    total = len(new_stubs) + len(incomplete_stubs)
    summary_parts = []
    if new_stubs:
        summary_parts.append(f"{len(new_stubs)} new: {', '.join(new_stubs)}")
    if incomplete_stubs:
        summary_parts.append(f"{len(incomplete_stubs)} incomplete: {', '.join(incomplete_stubs)}")
    summary = (
        f"{total} person(s) need attention. " + " | ".join(summary_parts)
        if total else "All persons fully configured!"
    )

    log.info(f"person_customize_audit: {summary}")

    return {
        "summary":            summary,
        "new_persons":        new_yaml,
        "incomplete_persons": incomplete_yaml,
    }