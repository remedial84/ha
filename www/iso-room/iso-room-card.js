/*
 * iso-room-card — an interactive isometric room for Home Assistant.
 *
 * Draws pre-rendered layers (Blender) on a canvas and keeps them in step with entity state:
 *   base_day / base_night  crossfaded by sun elevation
 *   blind_<pos>            nearest two positions crossfaded to the cover's current position
 *   light layers           additive, opacity = brightness, tinted to the light's rgb_color
 *   power layers           additive glow when an entity is on (e.g. PC screens + RGB)
 *   overlays               drawn over the room when an entity is on (e.g. someone at the PC):
 *                          <prefix>_day / <prefix>_night crossfaded like the base, dimmed by the blind,
 *                          plus <prefix>_<light layer> added per light, tinted like the room's lights
 * covers: [{entity, region, name, layer_prefix}]  several blinds; with layer_prefix each one also moves in the picture:
 *                          <layer_prefix><pos>, positions from scene.blinds[<layer_prefix>], drawn over the lit room with
 *                          <layer_prefix><pos>_<light layer> added per light, so no lamp glow shows through a closed blind
 * turn_path: folder with the same room seen from the opposite corner; adds a "Turn" button. Layers that picture
 *                          doesn't list in scene.layers (a blind on a cut-away wall) are skipped.
 * Load the file with ?tag=<name> to register the card under another element name, next to an older version.
 * Clickable regions and anchors come from scene.json, written by the Blender build script.
 * all_lights: entity or list    an "All lights" button in the corner: off when any of them is on, else on (hold: more-info of a single entity)
 * lights[].chip / info[].chip: an icon; gives that item a corner button in pictures where it has no place
 * lights[].cover_layer: lamps sharing one <layer_prefix><pos>_<cover_layer> picture on the blinds, each adding an equal part
 * info[].hold: "toggle"    holding the item switches it on or off
 * chips: [{entity, name, icon, unit, decimals, attribute}] live readings stacked in the corner, "<value> <unit> <name>"
 *                          (tap: more-info).
 */
const ISO_VERSION = "0.5.0";
const ISO_TAG = new URL(import.meta.url).searchParams.get("tag") || "iso-room-card";

const STYLE = `
  :host { display: block; }
  ha-card { position: relative; overflow: hidden; background: radial-gradient(120% 90% at 50% 40%, #3a4152 0%, #232733 70%); }
  /* On narrow (portrait phone) screens the picture keeps a minimum width and pans sideways */
  .scroller { overflow-x: auto; overflow-y: hidden; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
  .scroller::-webkit-scrollbar { display: none; }
  .stage { position: relative; width: 100%; min-width: var(--iso-min-width, 720px); max-width: 1200px; margin: 0 auto;
    isolation: isolate; user-select: none; -webkit-user-select: none; }
  .rooms { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; padding: 4px 12px 14px; }
  .rooms button { font: 500 13px/1 var(--ha-font-family-body, Roboto, sans-serif); color: #fff; cursor: pointer;
    background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.22); border-radius: 16px; padding: 9px 14px; }
  .rooms button:hover { background: rgba(255,255,255,.18); }
  canvas { display: block; width: 100%; height: auto; }
  svg.hot { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  svg.hot polygon { fill: rgba(255,255,255,0.001); stroke: transparent; stroke-width: 3; cursor: pointer;
    transition: stroke .2s, fill .2s; -webkit-tap-highlight-color: transparent; }
  svg.hot polygon:hover, svg.hot polygon.pressed { stroke: rgba(255,255,255,.85); fill: rgba(255,255,255,.08);
    filter: drop-shadow(0 0 6px rgba(140,190,255,.9)); }
  svg.hot line.tether { stroke: rgba(255,255,255,.35); stroke-width: 2; stroke-dasharray: 4 5; pointer-events: none; }
  svg.hot circle.fixture { fill: rgba(255,255,255,.35); pointer-events: none; transition: fill .3s; }
  .anchor { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 6px;
    cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .bulb { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center;
    background: rgba(30,34,44,.72); border: 1px solid rgba(255,255,255,.25); color: rgba(255,255,255,.75);
    backdrop-filter: blur(4px); transition: background .3s, box-shadow .3s, color .3s, transform .15s; }
  .anchor:active .bulb { transform: scale(.92); }
  svg.hot polygon.room { fill: rgba(255,255,255,0.001); stroke: transparent; stroke-width: 2; }
  svg.hot polygon.room:hover, svg.hot polygon.room.pressed { fill: rgba(255,255,255,.07); stroke: rgba(255,255,255,.6);
    filter: none; }
  .room-label { position: absolute; transform: translate(-50%, -50%); pointer-events: none; white-space: nowrap;
    font: 600 11px/1 var(--ha-font-family-body, Roboto, sans-serif); color: rgba(255,255,255,.92); letter-spacing: .02em;
    padding: 3px 7px; border-radius: 9px; background: rgba(20,24,32,.5); backdrop-filter: blur(3px); }
  .corner { position: absolute; right: 14px; top: 12px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
  .corner .chip { cursor: pointer; display: flex; align-items: center; gap: 5px; }
  .corner button.chip { font: 600 12px/1 var(--ha-font-family-body, Roboto, sans-serif); }
  /* phones: the buttons go under the picture, or they would cover the lamps */
  ha-card { container-type: inline-size; }
  @container (max-width: 600px) { .corner { position: static; flex-flow: row wrap; justify-content: center; gap: 8px; padding: 10px 12px 14px; }
    .corner .chip { padding: 9px 11px; } }
  .corner .chip.on { background: #ffd6aa; color: #222; }
  .corner button.chip:hover { background: rgba(60,68,88,.85); }
  .corner button.busy ha-icon { animation: busy 1s linear infinite; }
  @keyframes busy { to { transform: rotate(360deg); } }
  .stage.turning canvas, .stage.turning svg.hot, .stage.turning .layer-ui { opacity: 0; }
  .stage.turns canvas, .stage.turns svg.hot, .stage.turns .layer-ui { transition: opacity .16s; }
  .bulb.on { color: #222; }
  .chip { font: 600 12px/1 var(--ha-font-family-body, Roboto, sans-serif); color: #fff; white-space: nowrap;
    background: rgba(30,34,44,.72); border: 1px solid rgba(255,255,255,.2); border-radius: 12px; padding: 5px 8px;
    backdrop-filter: blur(4px); }
  .airflow { position: absolute; width: 70px; height: 70px; transform: translate(-50%, 0);
    pointer-events: none; opacity: 0; transition: opacity .4s; }
  .airflow.on { opacity: 1; }
  .airflow i { position: absolute; top: 0; width: 3px; height: 26px; border-radius: 2px; background: var(--flow, #ffb060);
    animation: flow 1.6s linear infinite; opacity: 0; }
  .airflow i:nth-child(1) { left: 14px; } .airflow i:nth-child(2) { left: 33px; animation-delay: .5s; }
  .airflow i:nth-child(3) { left: 52px; animation-delay: 1s; }
  @keyframes flow { 0% { transform: translateY(0); opacity: 0; } 25% { opacity: .9; } 100% { transform: translateY(46px); opacity: 0; } }
  .rings { position: absolute; width: 0; height: 0; pointer-events: none; display: none; }
  .rings.on { display: block; }
  .rings i { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%;
    border: 2px solid rgba(120,200,255,.9); animation: ring 1.8s ease-out infinite; }
  .rings i:nth-child(2) { animation-delay: .6s; } .rings i:nth-child(3) { animation-delay: 1.2s; }
  @keyframes ring { 0% { transform: scale(.4); opacity: 1; } 100% { transform: scale(2.4); opacity: 0; } }
  .dot { position: absolute; width: 10px; height: 10px; border-radius: 50%; transform: translate(-50%, -50%);
    pointer-events: none; box-shadow: 0 0 8px currentColor; background: currentColor; transition: color .3s; }
  .title { position: absolute; left: 16px; top: 12px; color: #fff; font: 500 20px var(--ha-font-family-body, Roboto, sans-serif);
    text-shadow: 0 1px 4px rgba(0,0,0,.5); pointer-events: none; }
  .glint { position: absolute; inset: 0; pointer-events: none; mix-blend-mode: screen;
    -webkit-mask-size: 100% 100%; mask-size: 100% 100%; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
    background: linear-gradient(105deg, transparent 42%, rgba(255,255,255,.85) 50%, transparent 58%) no-repeat;
    background-size: 300% 100%; animation: glint var(--every, 7s) ease-in-out infinite; }
  @keyframes glint { 0%, 70% { background-position: 120% 0; } 100% { background-position: -20% 0; } }
  .toast { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); padding: 8px 14px; border-radius: 16px;
    background: rgba(20,22,28,.9); color: #fff; font: 14px var(--ha-font-family-body, Roboto, sans-serif);
    opacity: 0; transition: opacity .3s; pointer-events: none; }
  .toast.show { opacity: 1; }
  .loading { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,255,255,.6);
    font: 14px var(--ha-font-family-body, Roboto, sans-serif); }
`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

class IsoRoomCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.path) throw new Error("iso-room-card: 'path' is required, e.g. /local/iso/office");
    this._config = {
      sun: "sun.sun", lights: [], power: [], overlays: [], info: [], chips: [], asset_version: ISO_VERSION, ...config,
    };
    this._ready = false;
    if (this.shadowRoot) this.shadowRoot.innerHTML = "";
    this._built = false;
  }

  getCardSize() { return 9; }
  getGridOptions() { return { columns: "full", min_rows: 6 }; }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    if (!this._ready) return;
    const sig = this._signature();
    if (sig !== this._sig) {
      this._sig = sig;
      this._applyState();
    }
  }

  // ------------------------------------------------------------------ setup
  _build() {
    this._built = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style><ha-card><div class="scroller"><div class="stage">
      <canvas></canvas><svg class="hot"></svg><div class="layer-ui"></div>
      <div class="loading">Loading room…</div></div></div>
      ${this._config.title ? `<div class="title">${this._config.title}</div>` : ""}
      <div class="toast"></div><div class="rooms"></div></ha-card>`;
    this._card = root.querySelector("ha-card");
    this._scroller = root.querySelector(".scroller");
    this._stage = root.querySelector(".stage");
    if (this._config.min_width != null) this._stage.style.setProperty("--iso-min-width", `${this._config.min_width}px`);
    if (this._config.max_width != null) this._stage.style.maxWidth = `${this._config.max_width}px`;
    this._canvas = root.querySelector("canvas");
    this._svg = root.querySelector("svg.hot");
    this._ui = root.querySelector(".layer-ui");
    this._toastEl = root.querySelector(".toast");
    this._stage.classList.toggle("turns", !!this._config.turn_path);
    this._sides = {};
    const card = this._card, loading = root.querySelector(".loading");
    this._load().catch((e) => {
      if (card !== this._card) return;   // rebuilt meanwhile: that load no longer matters
      loading.textContent = `Couldn't load room: ${e.message}`;
      console.error("iso-room-card", e);
    });
  }

  // Home Assistant keeps every view you visit; give the big canvases back while this one is off screen (phones cap canvas memory)
  connectedCallback() {
    if (!this._ready || this._live) return;
    this._surfaces(true);
    this._center();
    this._cur = this._sig = null;
    if (this._hass) this.hass = this._hass;
  }

  disconnectedCallback() {
    if (!this._ready) return;
    cancelAnimationFrame(this._raf);
    this._surfaces(false);
  }

  _surfaces(on) {
    const [W, H] = on ? this._scene.size : [0, 0];
    for (const cv of [this._canvas, this._off, this._mix]) if (cv) { cv.width = W; cv.height = H; }
    this._freeTints();
    this._live = on;
  }

  _freeTints(keep) {
    for (const [k, cv] of Object.entries(this._tints || {})) if (!keep || !keep(k)) { cv.width = cv.height = 0; delete this._tints[k]; }
    this._tints = this._tints || {};
  }

  // Wider than the screen (phones): start in the middle of the picture
  _center() {
    requestAnimationFrame(() => {
      const sc = this._scroller;
      if (sc.scrollWidth > sc.clientWidth) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
    });
  }

  _url(name, side = this._side) {
    const path = side ? this._config.turn_path : this._config.path;
    return `${path.replace(/\/$/, "")}/${name}?v=${encodeURIComponent(this._config.asset_version)}`;
  }

  _img(name, side) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error(`missing ${name}`));
      im.src = this._url(name, side);
    });
  }

  async _load() {
    const c = this._config, card = this._card;
    await this._show(0);
    if (card !== this._card) return;   // rebuilt with another config while loading
    this.shadowRoot.querySelector(".loading").remove();
    const list = this.shadowRoot.querySelector(".rooms");
    if (c.room_list !== false) {
      for (const lk of c.links || []) {
        const b = document.createElement("button");
        b.textContent = lk.name || lk.room;
        b.addEventListener("click", () => this._navigate(lk.path));
        list.appendChild(b);
      }
    }
    if (!list.children.length) list.remove();
    this._center();
  }

  // Everything one picture needs: its scene.json and the layers this card uses. side 0 = path, 1 = turn_path
  async _fetchSide(side) {
    const c = this._config;
    const res = await fetch(this._url("scene.json", side), { cache: "no-cache" });  // hotspot moves need no re-render
    if (!res.ok) throw new Error(`scene.json ${res.status}`);
    const scene = await res.json();
    const ext = c.image_ext || "webp";
    let names = ["base_day", "base_night", ...c.lights.map((l) => l.layer), ...c.power.filter((p) => p.layer).map((p) => p.layer)];
    if (c.cover) for (const pos of scene.blind_positions || []) names.push(`${c.cover.layer_prefix || "blind_"}${pos}`);
    for (const cv of this._layeredCovers()) {
      for (const pos of (scene.blinds || {})[cv.layer_prefix] || []) {
        const n = `${cv.layer_prefix}${pos}`;
        names.push(n, ...new Set(c.lights.map((l) => `${n}_${l.cover_layer || l.layer}`)));
      }
    }
    for (const ov of c.overlays) {
      names.push(`${ov.prefix}_day`, `${ov.prefix}_night`);
      for (const l of c.lights) names.push(`${ov.prefix}_${l.layer}`);
    }
    names = [...new Set(names.filter((n) => n && !n.endsWith("undefined") && (!scene.layers || scene.layers.includes(n))))];
    const imgs = await Promise.all(names.map((n) => this._img(`${n}.${ext}`, side)));
    return { scene, imgs: Object.fromEntries(names.map((n, i) => [n, imgs[i]])) };
  }

  async _show(side) {
    const c = this._config, card = this._card;
    const s = this._sides[side] || (this._sides[side] = await this._fetchSide(side));
    if (card !== this._card) return;
    this._side = side;
    this._scene = s.scene;
    this._imgs = s.imgs;
    const [W, H] = this._scene.size;
    this._ctx = this._canvas.getContext("2d");
    this._svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    this._off = this._off || document.createElement("canvas");
    if (this._layeredCovers().length) this._mix = this._mix || document.createElement("canvas");
    this._surfaces(this.isConnected);

    this._svg.replaceChildren();
    this._ui.replaceChildren();
    if (this._corner) this._corner.remove();
    for (const el of this._stage.querySelectorAll(".glint")) el.remove();
    this._climateEl = this._airflow = null;
    this._buildHotspots();
    const ext = c.image_ext || "webp";
    for (const g of c.glints || []) {
      if (this._scene.layers && !this._scene.layers.includes(g.layer)) continue;
      const el = document.createElement("div");
      el.className = "glint";
      const url = `url("${this._url(`${g.layer}.${ext}`)}")`;
      el.style.webkitMaskImage = url;
      el.style.maskImage = url;
      if (g.every) el.style.setProperty("--every", `${g.every}s`);
      this._stage.insertBefore(el, this._svg);
    }
    this._cur = null;
    this._ready = true;
    this._sig = null;
    if (this._hass) this.hass = this._hass;
  }

  // Look at the room from the opposite corner: load that picture first, then fade across
  async _turn() {
    if (this._turning) return;
    this._turning = true;
    const side = this._side ? 0 : 1, stage = this._stage;
    this._turnEl.classList.add("busy");
    try {
      if (!this._sides[side]) this._sides[side] = await this._fetchSide(side);
      stage.classList.add("turning");
      await new Promise((r) => setTimeout(r, 170));
      await this._show(side);
    } catch (e) {
      this._toast("Couldn't load the other side");
      console.error("iso-room-card", e);
    }
    stage.classList.remove("turning");
    this._turnEl.classList.remove("busy");
    this._turning = false;
  }

  _layeredCovers() { return (this._config.covers || []).filter((cv) => cv.layer_prefix); }

  _pct(pt) {
    const [W, H] = this._scene.size;
    return `left:${(pt[0] / W) * 100}%;top:${(pt[1] / H) * 100}%;`;
  }

  _centroid(poly) {
    let x = 0, y = 0;
    for (const p of poly) { x += p[0]; y += p[1]; }
    return [x / poly.length, y / poly.length];
  }

  _buildHotspots() {
    const c = this._config, sc = this._scene;
    const svgNS = "http://www.w3.org/2000/svg";
    const addRegion = (regionKey, label, onTap, onHold) => {
      const poly = sc.regions[regionKey];
      if (!poly) { if (!this._config.turn_path) console.warn("iso-room-card: no region", regionKey); return null; }   // may only show from the other side
      const el = document.createElementNS(svgNS, "polygon");
      el.setAttribute("points", poly.map((p) => p.join(",")).join(" "));
      const t = document.createElementNS(svgNS, "title");
      t.textContent = label;
      el.appendChild(t);
      this._svg.appendChild(el);
      this._bindPress(el, onTap, onHold);
      return poly;
    };

    // Clickable regions
    if (c.cover) addRegion(c.cover.region, c.cover.name || "Blind",
      () => this._moreInfo(c.cover.entity), () => this._call("cover", "toggle", c.cover.entity));
    // Controls with no place in the picture (blind on a cut-away wall, unknown vent) stack in the corner
    this._corner = document.createElement("div");
    this._corner.className = "corner";
    this._card.appendChild(this._corner);   // fixed to the card, not the panning picture
    const cornerChip = (icon, label, onTap, onHold) => {
      const el = document.createElement("div");
      el.className = "chip";
      el.innerHTML = `<ha-icon icon="${icon}" style="--mdc-icon-size:16px"></ha-icon><span class="t">${label}</span>`;
      this._corner.appendChild(el);
      this._bindPress(el, onTap, onHold);
      return el;
    };
    if (c.turn_path) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip turn";
      b.title = "See the room from the other side";
      b.innerHTML = '<ha-icon icon="mdi:rotate-3d-variant" style="--mdc-icon-size:16px"></ha-icon><span>Turn</span>';
      b.addEventListener("click", () => this._turn());
      this._corner.appendChild(b);
      this._turnEl = b;
    }
    for (const cv of c.covers || []) {
      const tap = () => this._moreInfo(cv.entity), hold = () => this._call("cover", "toggle", cv.entity);
      if (sc.regions[cv.region || cv.entity]) addRegion(cv.region || cv.entity, cv.name || "Blind", tap, hold);
      else cornerChip("mdi:blinds", cv.name || "Blind", tap, hold);
    }
    this._chipEls = [];
    for (const ch of c.chips) {
      const el = cornerChip(ch.icon || "mdi:information-outline", "–", () => this._moreInfo(ch.entity));
      this._chipEls.push([ch, el.querySelector(".t")]);
    }
    for (const p of c.power) {
      if (!p.region) continue;   // glow-only layer
      addRegion(p.region, p.name || p.entity || "Device",
        () => (p.entity ? this._moreInfo(p.entity) : this._toast(`${p.name || "This device"} isn't in Home Assistant yet`)),
        () => (p.entity ? this._call("homeassistant", "toggle", p.entity) : null));
    }
    this._rings = {};
    this._dots = {};
    this._toggleChips = [];
    if (c.all_lights) {
      const all = [].concat(c.all_lights);
      const el = cornerChip("mdi:lightbulb-group", "All lights", () => this._toggleAll(all), all.length === 1 ? () => this._moreInfo(all[0]) : null);
      this._toggleChips.push([all, el]);
    }
    for (const it of c.info) {
      const tap = () => this._moreInfo(it.entity);
      const hold = it.hold === "toggle" ? () => this._call("homeassistant", "toggle", it.entity) : null;
      if (it.chip && !sc.regions[it.region]) { cornerChip(it.chip, it.name || it.entity, tap, hold); continue; }
      const poly = addRegion(it.region, it.name || it.entity, tap, hold);
      if (!poly) continue;
      const [cx, cy] = this._centroid(poly);
      if (it.kind === "media") {
        const r = document.createElement("div");
        r.className = "rings";
        r.style.cssText = this._pct([cx, cy]);
        r.innerHTML = "<i></i><i></i><i></i>";
        this._ui.appendChild(r);
        this._rings[it.entity] = r;
      } else if (it.kind === "status") {
        const top = poly.reduce((a, p) => (p[1] < a[1] ? p : a), poly[0]);
        const d = document.createElement("div");
        d.className = "dot";
        d.style.cssText = this._pct([top[0], top[1] - 12]);
        this._ui.appendChild(d);
        this._dots[it.entity] = d;
      }
    }

    // Room links (floor views): tap a room to open its view
    for (const lk of c.links || []) {
      const room = sc.links && sc.links[lk.room];
      if (!room) continue;   // no region in this picture: it still gets a button below
      const el = document.createElementNS(svgNS, "polygon");
      el.setAttribute("points", room.poly.map((p) => p.join(",")).join(" "));
      el.setAttribute("class", "room");
      const t = document.createElementNS(svgNS, "title");
      t.textContent = lk.name || lk.room;
      el.appendChild(t);
      this._svg.insertBefore(el, this._svg.firstChild);
      this._bindPress(el, () => this._navigate(lk.path));
      if (lk.name && c.room_labels !== false) {
        const lb = document.createElement("div");
        lb.className = "room-label";
        lb.style.cssText = this._pct(room.label);
        lb.textContent = lk.name;
        this._ui.appendChild(lb);
      }
    }

    // Light buttons at the ceiling anchors, tethered to each of their fittings
    this._bulbs = {};
    this._fixtures = {};
    const pend = sc.pendants || {};
    for (const l of c.lights) {
      const key = l.anchor || l.entity;
      const base = sc.anchors[key];
      if (!base) {
        if (l.chip) this._toggleChips.push([[l.entity], cornerChip(l.chip, l.name || l.entity, () => this._call("light", "toggle", l.entity), () => this._moreInfo(l.entity))]);
        continue;
      }
      const pt = pend[key] || base;
      const fx = (sc.fixtures && sc.fixtures[key]) || (pend[key] ? [base] : []);
      if (pend[key] && fx.length) this._fixtures[l.entity] = fx.map((f) => this._tether(pt, f));
      const a = document.createElement("div");
      a.className = "anchor";
      a.style.cssText = this._pct(pt);
      a.innerHTML = `<div class="bulb"><ha-icon icon="${l.icon || "mdi:light-recessed"}"></ha-icon></div>`;
      a.title = l.name || l.entity;
      this._ui.appendChild(a);
      this._bindPress(a, () => this._call("light", "toggle", l.entity), () => this._moreInfo(l.entity));
      this._bulbs[l.entity] = a.querySelector(".bulb");
    }

    // Climate chip + airflow at the vent
    if (c.climate && c.climate.position === "corner") {
      // vent position unknown: a chip in the corner instead of a spot in the room
      this._climateEl = cornerChip("mdi:air-conditioner", "–", () => this._moreInfo(c.climate.entity));
      this._airflow = document.createElement("div");   // detached: keeps _applyState simple
    } else if (c.climate) {
      const key = c.climate.anchor || c.climate.entity;
      const base = sc.anchors[key];
      if (base) {
        const pt = pend[key] || base;
        if (pend[key]) this._tether(pt, base);
        const flow = document.createElement("div");
        flow.className = "airflow";
        flow.style.cssText = this._pct(base);
        flow.innerHTML = "<i></i><i></i><i></i>";
        this._ui.appendChild(flow);
        this._airflow = flow;
        const a = document.createElement("div");
        a.className = "anchor";
        a.style.cssText = this._pct(pt);
        a.innerHTML = `<div class="chip"><ha-icon icon="mdi:air-conditioner" style="--mdc-icon-size:16px"></ha-icon>
          <span class="t">–</span></div>`;
        this._ui.appendChild(a);
        this._bindPress(a, () => this._moreInfo(c.climate.entity));
        this._climateEl = a;
      }
    }
  }

  _tether(from, to) {
    const svgNS = "http://www.w3.org/2000/svg";
    const ln = document.createElementNS(svgNS, "line");
    ln.setAttribute("class", "tether");
    ln.setAttribute("x1", from[0]); ln.setAttribute("y1", from[1]);
    ln.setAttribute("x2", to[0]); ln.setAttribute("y2", to[1]);
    const dot = document.createElementNS(svgNS, "circle");
    dot.setAttribute("class", "fixture");
    dot.setAttribute("cx", to[0]); dot.setAttribute("cy", to[1]); dot.setAttribute("r", 7);
    this._svg.insertBefore(dot, this._svg.firstChild);
    this._svg.insertBefore(ln, this._svg.firstChild);
    return dot;
  }

  _navigate(path) {
    if (!path) return;
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _bindPress(el, onTap, onHold) {
    let timer = null, held = false, active = false;
    const down = (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      active = true;
      held = false;
      el.classList.add("pressed");
      if (onHold) timer = setTimeout(() => { held = true; onHold(); }, 500);
    };
    const up = () => {
      el.classList.remove("pressed");
      clearTimeout(timer);
      if (active && !held && onTap) onTap();
      active = false;
    };
    const cancel = () => { el.classList.remove("pressed"); clearTimeout(timer); active = false; };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", cancel);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ------------------------------------------------------------------ actions
  _moreInfo(entityId) {
    if (!entityId) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId };
    this.dispatchEvent(ev);
  }

  _call(domain, service, entityId) {
    if (!entityId || !this._hass) return;
    this._hass.callService(domain, service, { entity_id: entityId });
  }

  _anyOn(ids) { return ids.some((id) => this._st(id)?.state === "on"); }

  _toggleAll(ids) { this._call("light", this._anyOn(ids) ? "turn_off" : "turn_on", ids); }

  _toast(msg) {
    this._toastEl.textContent = msg;
    this._toastEl.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this._toastEl.classList.remove("show"), 2600);
  }

  // ------------------------------------------------------------------ state
  _st(id) { return id ? this._hass.states[id] : undefined; }

  _signature() {
    const c = this._config;
    const ids = [c.sun, c.cover && c.cover.entity, c.climate && c.climate.entity, ...this._layeredCovers().map((cv) => cv.entity),
      ...c.lights.map((l) => l.entity), ...c.power.flatMap((p) => [p.entity, p.state_entity]), ...c.overlays.map((o) => o.entity), ...c.info.map((i) => i.entity), ...[].concat(c.all_lights || []), ...c.chips.map((ch) => ch.entity)];
    return ids.filter(Boolean).map((id) => {
      const s = this._st(id);
      if (!s) return `${id}:none`;
      const a = s.attributes;
      return `${id}:${s.state}:${a.brightness ?? ""}:${a.rgb_color ?? ""}:${a.current_position ?? ""}:` +
        `${a.hvac_action ?? ""}:${a.current_temperature ?? ""}:${a.elevation != null ? Math.round(a.elevation) : ""}`;
    }).join("|");
  }

  _targets() {
    const c = this._config;
    const sun = this._st(c.sun);
    const elev = sun && sun.attributes.elevation != null ? sun.attributes.elevation : (sun && sun.state === "below_horizon" ? -10 : 30);
    const t = { night: clamp((4 - elev) / 10, 0, 1), lights: {}, power: {}, overlays: {}, blind: 100, covers: {} };
    for (const l of c.lights) {
      if (!l.layer) continue;
      const s = this._st(l.entity);
      const on = s && s.state === "on";
      const b = on ? (s.attributes.brightness ?? 255) / 255 : 0;
      t.lights[l.layer] = { k: on ? 0.18 + 0.82 * b : 0, rgb: (on && s.attributes.rgb_color) || [255, 214, 170] };
    }
    for (const p of c.power) {
      if (!p.layer) continue;
      const s = this._st(p.state_entity || p.entity);
      t.power[p.layer] = s && ["on", "home", "playing", "idle"].includes(s.state) ? 1 : 0;
    }
    for (const ov of c.overlays) {
      const s = this._st(ov.entity);
      t.overlays[ov.prefix] = s && ["on", "home", "playing", "idle"].includes(s.state) ? 1 : 0;
    }
    const opened = (id) => {
      const s = this._st(id);
      if (!s) return 100;
      const pos = s.attributes.current_position;
      return pos != null ? pos : (s.state === "closed" ? 0 : 100);
    };
    if (c.cover) t.blind = opened(c.cover.entity);
    for (const cv of this._layeredCovers()) t.covers[cv.layer_prefix] = opened(cv.entity);
    return t;
  }

  _applyState() {
    const c = this._config;
    const target = this._targets();
    // UI bits that don't need animation
    for (const l of c.lights) {
      const el = this._bulbs[l.entity];
      if (!el) continue;
      const s = this._st(l.entity);
      const on = s && s.state === "on";
      const rgb = (on && s.attributes.rgb_color) || [255, 214, 170];
      el.classList.toggle("on", on);
      el.style.background = on ? `rgb(${rgb.join(",")})` : "";
      el.style.boxShadow = on ? `0 0 18px 4px rgba(${rgb.join(",")},.75)` : "";
      el.style.opacity = s && s.state === "unavailable" ? 0.4 : 1;
      for (const dot of this._fixtures[l.entity] || []) dot.style.fill = on ? `rgb(${rgb.join(",")})` : "";
    }
    for (const [ids, el] of this._toggleChips) {
      el.classList.toggle("on", this._anyOn(ids));
      el.style.opacity = ids.every((id) => (this._st(id)?.state ?? "unavailable") === "unavailable") ? 0.5 : 1;
    }
    for (const [id, el] of Object.entries(this._rings)) {
      const s = this._st(id);
      el.classList.toggle("on", !!s && s.state === "playing");
    }
    for (const [id, el] of Object.entries(this._dots)) {
      const s = this._st(id);
      el.style.color = !s || ["unavailable", "unknown"].includes(s.state) ? "#999"
        : (["on", "home", "connected", "online", "ok"].includes(s.state) ? "#4cd964" : "#ff453a");
    }
    for (const [ch, el] of this._chipEls || []) {
      const s = this._st(ch.entity);
      let v = s ? (ch.attribute ? s.attributes[ch.attribute] : s.state) : null;
      if (v == null || ["unavailable", "unknown"].includes(v)) v = "–";
      else if (ch.decimals != null && !isNaN(parseFloat(v))) v = parseFloat(v).toFixed(ch.decimals);
      const unit = v === "–" ? "" : (ch.unit ?? (s && !ch.attribute ? s.attributes.unit_of_measurement || "" : ""));
      el.textContent = `${v}${unit && !unit.startsWith("%") ? " " : ""}${unit}${ch.name && v !== "–" ? " " + ch.name : ""}`;
    }
    if (this._climateEl && c.climate) {
      const s = this._st(c.climate.entity);
      const t = this._climateEl.querySelector(".t");
      const flow = this._airflow;
      if (s) {
        const a = s.attributes;
        const temp = a.current_temperature != null ? `${Math.round(a.current_temperature * 10) / 10}°` : "–";
        const set = a.temperature != null && s.state !== "off" ? ` → ${a.temperature}°` : "";
        t.textContent = temp + set;
        const action = a.hvac_action || (s.state !== "off" ? s.state : "off");
        const active = ["heating", "cooling", "fan", "drying", "heat", "cool", "fan_only"].includes(action);
        flow.classList.toggle("on", active);
        flow.style.setProperty("--flow", /heat/.test(action) ? "#ff9a3c" : /cool/.test(action) ? "#5ac8fa" : "#d0d6e0");
      }
    }
    this._animateTo(target);
  }

  _animateTo(target) {
    // No animation on first draw or when the tab is hidden (rAF doesn't run there)
    if (!this._cur || document.hidden) {
      cancelAnimationFrame(this._raf);
      this._cur = JSON.parse(JSON.stringify(target));
      this._draw();
      this._freeTints((k) => this._used.has(k));
      return;
    }
    const from = JSON.parse(JSON.stringify(this._cur));
    const t0 = performance.now(), dur = 450;
    cancelAnimationFrame(this._raf);
    const step = (now) => {
      const p = clamp((now - t0) / dur, 0, 1);
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this._cur.night = lerp(from.night, target.night, e);
      this._cur.blind = lerp(from.blind, target.blind, e);
      for (const [k, v] of Object.entries(target.covers)) this._cur.covers[k] = lerp(from.covers[k] ?? v, v, e);
      for (const [k, v] of Object.entries(target.lights)) {
        const f = from.lights[k] || { k: 0, rgb: v.rgb };
        this._cur.lights[k] = { k: lerp(f.k, v.k, e), rgb: v.k > 0 ? v.rgb : f.rgb };
      }
      for (const [k, v] of Object.entries(target.power)) this._cur.power[k] = lerp(from.power[k] ?? 0, v, e);
      for (const [k, v] of Object.entries(target.overlays)) this._cur.overlays[k] = lerp(from.overlays?.[k] ?? 0, v, e);
      this._draw();
      if (p < 1) this._raf = requestAnimationFrame(step);
      else this._freeTints((k) => this._used.has(k));
    };
    this._raf = requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------ drawing
  _tinted(layer, rgb) {
    const key = `${layer}:${rgb.map((v) => Math.round(v / 8) * 8).join(",")}`;
    this._used.add(key);
    if (this._tints[key]) return this._tints[key];
    const img = this._imgs[layer];
    const cv = document.createElement("canvas");
    cv.width = img.width; cv.height = img.height;
    const x = cv.getContext("2d");
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = "multiply";
    x.fillStyle = `rgb(${rgb.join(",")})`;
    x.fillRect(0, 0, cv.width, cv.height);
    x.globalCompositeOperation = "destination-in";
    x.drawImage(img, 0, 0);
    // keep the cache small: one tint per layer
    this._freeTints((k) => !k.startsWith(layer + ":"));
    this._tints[key] = cv;
    return cv;
  }

  // Lamps that share one picture on the blinds: each adds its part, in its own colour
  _coverLights() {
    const groups = {};
    for (const l of this._config.lights) if (l.layer) (groups[l.cover_layer || l.layer] ||= []).push(this._cur.lights[l.layer]);
    const out = {};
    for (const [name, vs] of Object.entries(groups)) {
      const sum = [0, 1, 2].map((i) => vs.reduce((a, v) => a + (v ? v.k * v.rgb[i] : 0), 0) / vs.length);
      const top = Math.max(...sum);
      out[name] = { k: top / 255, rgb: top > 0 ? sum.map((v) => (v / top) * 255) : [255, 255, 255] };
    }
    return out;
  }

  // A blind of its own (covers[].layer_prefix): the two nearest positions, each lit by the lamps, blended without going see-through
  _drawLitBlind(ctx, prefix, pos) {
    const ps = (this._scene.blinds || {})[prefix] || [];
    if (!ps.length) return;
    const lo = ps.filter((p) => p <= pos).pop() ?? ps[0], hi = ps.find((p) => p >= pos) ?? ps[ps.length - 1];
    const f = hi === lo ? 0 : (pos - lo) / (hi - lo);
    const m = this._mix.getContext("2d"), lights = this._coverLights();
    m.globalCompositeOperation = "source-over";
    m.globalAlpha = 1;
    m.clearRect(0, 0, this._mix.width, this._mix.height);
    m.globalCompositeOperation = "lighter";
    for (const [p, k] of [[lo, 1 - f], [hi, f]]) {
      if (k < 0.01) continue;
      this._lit(this._imgs[prefix + p], null, 0, `${prefix}${p}_`, 0.88, lights);
      m.globalAlpha = k;
      m.drawImage(this._off, 0, 0);
    }
    ctx.drawImage(this._mix, 0, 0);
  }

  _drawBlind(ctx, prefix, ps, pos, night) {
    if (!ps || !ps.length) return;
    let lo = ps[0], hi = ps[ps.length - 1];
    for (const p of ps) { if (p <= pos) lo = p; }
    for (const p of [...ps].reverse()) { if (p >= pos) hi = p; }
    const f = hi === lo ? 0 : (pos - lo) / (hi - lo);
    const o = this._off.getContext("2d");
    o.globalCompositeOperation = "source-over";
    o.globalAlpha = 1;
    o.clearRect(0, 0, this._off.width, this._off.height);
    o.globalAlpha = 1 - f;
    o.drawImage(this._imgs[prefix + lo], 0, 0);
    if (f > 0.01) { o.globalAlpha = f; o.drawImage(this._imgs[prefix + hi], 0, 0); }
    o.globalAlpha = 1;
    if (night > 0.01) {
      o.globalCompositeOperation = "source-atop";
      o.fillStyle = `rgba(12,14,28,${0.72 * night})`;
      o.fillRect(0, 0, this._off.width, this._off.height);
    }
    ctx.drawImage(this._off, 0, 0);
  }

  _draw() {
    this._used = new Set();   // tints this picture needs
    if (!this._live) return;
    const ctx = this._ctx, cur = this._cur;
    const [W, H] = this._scene.size;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this._imgs.base_day, 0, 0);
    if (cur.night > 0.01) { ctx.globalAlpha = cur.night; ctx.drawImage(this._imgs.base_night, 0, 0); ctx.globalAlpha = 1; }
    // Daylight dims as the blind comes down
    const open = Object.values(cur.covers);
    const shade = (1 - cur.night) * 0.3 * (1 - (open.length ? open.reduce((a, v) => a + v, 0) / open.length : cur.blind) / 100);
    if (shade > 0.005) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = `rgba(18,16,30,${shade})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    }
    const c = this._config;
    if (c.cover) this._drawBlind(ctx, c.cover.layer_prefix || "blind_", this._scene.blind_positions, cur.blind, cur.night);
    // Additive light
    ctx.globalCompositeOperation = "lighter";
    for (const [layer, v] of Object.entries(cur.lights)) {
      if (v.k < 0.004 || !this._imgs[layer]) continue;
      ctx.globalAlpha = clamp(v.k, 0, 1);
      ctx.drawImage(this._tinted(layer, v.rgb), 0, 0);
    }
    for (const [layer, k] of Object.entries(cur.power)) {
      if (k < 0.004 || !this._imgs[layer]) continue;
      ctx.globalAlpha = clamp(k, 0, 1);
      ctx.drawImage(this._imgs[layer], 0, 0);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    for (const [prefix, pos] of Object.entries(cur.covers)) this._drawLitBlind(ctx, prefix, pos);
    for (const [prefix, k] of Object.entries(cur.overlays || {})) {
      if (k < 0.004 || !this._imgs[`${prefix}_day`]) continue;
      this._drawOverlay(prefix, shade);
      ctx.globalAlpha = clamp(k, 0, 1);
      ctx.drawImage(this._off, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  // An overlay lit to match the room: day/night look, blind shade, then each light's share on it
  _drawOverlay(prefix, shade) {
    this._lit(this._imgs[`${prefix}_day`], this._imgs[`${prefix}_night`], shade, `${prefix}_`);
  }

  // Draws a cut-out into the off-screen canvas. dark: how much a day picture is darkened at night when it has no night picture
  _lit(day, nightImg, shade, lightPrefix, dark = 0, lights = this._cur.lights) {
    const cur = this._cur;
    const o = this._off.getContext("2d");
    o.globalCompositeOperation = "source-over";
    o.globalAlpha = 1;
    o.clearRect(0, 0, this._off.width, this._off.height);
    o.drawImage(day, 0, 0);
    if (cur.night > 0.01 && nightImg) { o.globalAlpha = cur.night; o.drawImage(nightImg, 0, 0); o.globalAlpha = 1; }
    const tint = nightImg ? null : `rgba(12,14,28,${dark * cur.night})`;
    if (shade > 0.005 || (tint && cur.night > 0.01)) {
      o.globalCompositeOperation = "source-atop";
      o.fillStyle = tint || `rgba(18,16,30,${shade})`;
      o.fillRect(0, 0, this._off.width, this._off.height);
    }
    o.globalCompositeOperation = "lighter";
    for (const [layer, v] of Object.entries(lights)) {
      const name = `${lightPrefix}${layer}`;
      if (v.k < 0.004 || !this._imgs[name]) continue;
      o.globalAlpha = clamp(v.k, 0, 1);
      o.drawImage(this._tinted(name, v.rgb), 0, 0);
    }
    o.globalAlpha = 1;
    o.globalCompositeOperation = "source-over";
  }
}

if (!customElements.get(ISO_TAG)) {
  customElements.define(ISO_TAG, IsoRoomCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: ISO_TAG, name: ISO_TAG === "iso-room-card" ? "Isometric Room" : `Isometric Room (${ISO_TAG})`, description: "Interactive isometric room view" });
  console.info(`%c ISO-ROOM-CARD %c ${ISO_VERSION} `, "background:#5a67d8;color:#fff", "background:#222;color:#fff");
}
