# /config/pyscript/immich_profile_pics.py
#
# Pulls a random face-cropped photo from Immich for each HA person that has
# an `immich_name` set in customize.yaml, then saves:
#   - /config/www/people/<slug>_home.png      (colour, circular crop)
#   - /config/www/people/<slug>_not_home.png  (greyscale, circular crop)
#
# Requirements (auto-installed via /config/pyscript/requirements.txt):
#   requests
#   Pillow
#
# Setup:
#   1. Add `immich_name: Exact Immich Name` to each person in customize.yaml
#   2. Add your Immich API key to secrets.yaml: immich_api_key: your_key_here
#   3. Enable all imports in pyscript config:
#        pyscript:
#          allow_all_imports: true
#
# The script registers as service `pyscript.update_profile_pics` so you can
# trigger it manually from Developer Tools > Actions.

import io
import os
import random

SECRETS_YAML = "/config/secrets.yaml"

IMMICH_BASE_URL = "http://192.168.14.154:2283"
CUSTOMIZE_YAML  = "/config/customize.yaml"
OUTPUT_DIR      = "/config/www/people"
OUTPUT_SIZE     = 200    # final image px (square)
FACE_PADDING    = 0.5    # extra padding around bounding box (fraction of face size)


# ── Blocking helpers (all run via task.executor) ──────────────────────────────

@pyscript_executor
def _read_yaml_file(path):
    import yaml
    with open(path) as f:
        return yaml.safe_load(f)


@pyscript_executor
def _api_get(path, api_key, params=None):
    import requests
    headers = {"x-api-key": api_key, "Accept": "application/json"}
    url = f"{IMMICH_BASE_URL}/api/{path.lstrip('/')}"
    r = requests.get(url, headers=headers, params=params, timeout=30)
    r.raise_for_status()
    return r.json()


@pyscript_executor
def _api_post(path, api_key, body):
    import requests
    headers = {"x-api-key": api_key, "Accept": "application/json", "Content-Type": "application/json"}
    url = f"{IMMICH_BASE_URL}/api/{path.lstrip('/')}"
    r = requests.post(url, headers=headers, json=body, timeout=30)
    r.raise_for_status()
    return r.json()


@pyscript_executor
def _download_asset(asset_id, api_key):
    import requests
    headers = {"x-api-key": api_key, "Accept": "application/octet-stream"}
    url = f"{IMMICH_BASE_URL}/api/assets/{asset_id}/original"
    r = requests.get(url, headers=headers, timeout=60)
    r.raise_for_status()
    return r.content


@pyscript_executor
def _process_and_save(img_bytes, bbox, ml_dims, slug):
    """Crop face, make circular, save colour + greyscale versions."""
    from PIL import Image, ImageDraw, ImageFilter, ImageOps

    img = Image.open(io.BytesIO(img_bytes)).convert("RGBA")
    actual_w, actual_h = img.size
    ml_w, ml_h = ml_dims

    # Scale bbox from ML preview coords to actual image coords
    scale_x = actual_w / ml_w
    scale_y = actual_h / ml_h
    x1, y1, x2, y2 = bbox
    x1 = int(x1 * scale_x)
    y1 = int(y1 * scale_y)
    x2 = int(x2 * scale_x)
    y2 = int(y2 * scale_y)

    # Add padding
    face_w, face_h = x2 - x1, y2 - y1
    pad_x = int(face_w * FACE_PADDING)
    pad_y = int(face_h * FACE_PADDING)
    x1 = max(0, x1 - pad_x)
    y1 = max(0, y1 - pad_y)
    x2 = min(actual_w, x2 + pad_x)
    y2 = min(actual_h, y2 + pad_y)

    # Force square crop
    crop_w, crop_h = x2 - x1, y2 - y1
    if crop_w > crop_h:
        diff = crop_w - crop_h
        y1 = max(0, y1 - diff // 2)
        y2 = min(actual_h, y1 + crop_w)
    elif crop_h > crop_w:
        diff = crop_h - crop_w
        x1 = max(0, x1 - diff // 2)
        x2 = min(actual_w, x1 + crop_h)

    cropped = img.crop((x1, y1, x2, y2)).resize(
        (OUTPUT_SIZE, OUTPUT_SIZE), Image.LANCZOS
    ).convert("RGBA")

    # Circular mask
    mask = Image.new("L", (OUTPUT_SIZE, OUTPUT_SIZE), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, OUTPUT_SIZE - 1, OUTPUT_SIZE - 1), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=1))

    home_img = Image.new("RGBA", (OUTPUT_SIZE, OUTPUT_SIZE), (0, 0, 0, 0))
    home_img.paste(cropped, (0, 0), mask)

    # Greyscale version — same alpha, desaturated
    r_ch, g_ch, b_ch, a_ch = home_img.split()
    grey = ImageOps.grayscale(home_img.convert("RGB")).convert("RGBA")
    grey.putalpha(a_ch)

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    home_img.save(f"{OUTPUT_DIR}/{slug}_home.png", "PNG")
    grey.save(f"{OUTPUT_DIR}/{slug}_not_home.png", "PNG")

    return f"Saved {slug}_home.png + {slug}_not_home.png"


@pyscript_executor
def _get_face_bbox(asset_id, person_id, api_key):
    """
    Call GET /api/faces?assetId={id} (Immich v3+) and return
    (bbox_tuple, (ml_w, ml_h)) for person_id, or None.
    """
    import requests
    headers = {"x-api-key": api_key, "Accept": "application/json"}
    url = f"{IMMICH_BASE_URL}/api/faces"
    r = requests.get(url, headers=headers, params={"id": asset_id}, timeout=30)
    r.raise_for_status()
    faces = r.json()
    for face in faces:
        if (face.get("person") or {}).get("id") != person_id:
            continue
        if face.get("sourceType") not in ("machine-learning", None):
            continue
        bb = (
            face.get("boundingBoxX1"),
            face.get("boundingBoxY1"),
            face.get("boundingBoxX2"),
            face.get("boundingBoxY2"),
        )
        ml_w = face.get("imageWidth")
        ml_h = face.get("imageHeight")
        if None not in bb and ml_w and ml_h:
            return bb, (ml_w, ml_h)
    return None


# ── Main service ──────────────────────────────────────────────────────────────

@service
def update_profile_pics():
    """Update HA person profile pictures from Immich face photos."""

    secrets = _read_yaml_file(SECRETS_YAML)
    api_key = secrets.get("immich_api_key", "") if secrets else ""
    if not api_key:
        log.error("immich_profile_pics: immich_api_key not found in secrets.yaml")
        return

    # 1. Read customize.yaml and find people with immich_name
    customize = _read_yaml_file(CUSTOMIZE_YAML)
    targets = {}
    for entity_id, attrs in (customize or {}).items():
        if not entity_id.startswith("person.") or not isinstance(attrs, dict):
            continue
        immich_name = attrs.get("immich_name")
        if immich_name:
            slug = entity_id.replace("person.", "")
            targets[slug] = immich_name
            log.info(f"immich_profile_pics: target {slug} -> '{immich_name}'")

    if not targets:
        log.warning("immich_profile_pics: no person entities with immich_name found")
        return

    # 2. Get all Immich people
    log.info("immich_profile_pics: fetching people from Immich...")
    data = _api_get("people", api_key, params={"withHidden": "false"})
    immich_people = data if isinstance(data, list) else data.get("people", [])
    # Normalise all Immich names: strip whitespace and collapse internal spaces
    name_to_id = {" ".join(p["name"].split()): p["id"] for p in immich_people if p.get("name")}
    log.info(f"immich_profile_pics: found {len(name_to_id)} named people in Immich")

    # 3. Process each target
    for slug, immich_name in targets.items():
        # Normalise the configured name the same way
        immich_name = " ".join(immich_name.split())
        log.info(f"immich_profile_pics: processing {slug} ({immich_name})")

        # Name lookup: exact, then case-insensitive
        person_id = name_to_id.get(immich_name)
        if not person_id:
            lower_map = {k.lower(): v for k, v in name_to_id.items()}
            person_id = lower_map.get(immich_name.lower())

        if not person_id:
            available = ", ".join(sorted(name_to_id.keys()))
            log.error(
                f"immich_profile_pics: '{immich_name}' not found in Immich. "
                f"Available: {available}"
            )
            continue

        # Get assets for this person via metadata search (paginated, take first 250)
        search_result = _api_post("search/metadata", api_key, {
            "personIds": [person_id],
            "type": "IMAGE",
            "size": 250,
            "page": 1,
        })
        assets = search_result.get("assets", {}).get("items", [])
        if not assets:
            log.error(f"immich_profile_pics: no images found for {immich_name}")
            continue

        log.info(f"immich_profile_pics: {len(assets)} images for {slug}, picking random...")
        random.shuffle(assets)

        success = False
        for attempt, asset in enumerate(assets[:10]):
            asset_id = asset["id"]
            try:
                result = _get_face_bbox(asset_id, person_id, api_key)
                if result is None:
                    continue

                bbox, ml_dims = result
                log.info(f"immich_profile_pics: {slug} - face found (attempt {attempt+1})")

                img_bytes = _download_asset(asset_id, api_key)
                msg = _process_and_save(img_bytes, bbox, ml_dims, slug)
                log.info(f"immich_profile_pics: {msg}")
                success = True
                break

            except Exception as ex:
                log.warning(f"immich_profile_pics: asset {asset_id[:8]}... failed: {ex}")
                continue

        if not success:
            log.error(
                f"immich_profile_pics: could not find usable face for {immich_name} "
                f"in {min(10, len(assets))} sampled assets"
            )

    log.info("immich_profile_pics: done")


# ── Daily trigger ─────────────────────────────────────────────────────────────

@time_trigger("cron(0 3 * * *)")
def daily_profile_pic_refresh():
    """Refresh profile pics every day at 3am."""
    log.info("immich_profile_pics: running daily refresh")
    update_profile_pics()
