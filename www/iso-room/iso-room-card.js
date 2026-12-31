/*
 * iso-room-card — an interactive isometric room for Home Assistant.
 *
 * Pre-rendered layers (Blender) are put together like real light: lamps are added in linear light and bright spots roll off
 * softly, so surfaces keep their colour and texture with every lamp on. WebGL does the adding, one shared context for all cards.
 *
 * Pictures (folder in `path`, the same room from the opposite corner in `turn_path`), described by their scene.json.
 * With `manifest` ({picture name: version}) the newest version is looked up: path/<version>/...
 *   base_day / base_night          crossfaded by sun elevation
 *   <light layer>                  one lamp (or group) on black, strength = brightness, tinted to the light's rgb_color
 *   <layer_prefix><pos>            a blind per position, plus <layer_prefix><pos>_<light layer>: that blind in the light of a lamp
 *   <overlay prefix>_day/_night    drawn over the room when an entity is on, plus <prefix>_<light layer>
 *   v_<variant>_<layer>            part of the picture that replaces the normal one while the variant applies
 *   scene.boxes[layer]             [x, y, w, h]: that layer was cropped to this part of the picture
 *   scene.gain[layer]              how much brighter that layer really is than its file (each file uses the whole range it has)
 *   scene.planes[name]             {c, u, v}: a flat spot in the room (centre, 1 cm to the right, 1 cm up) to draw live things on
 *   scene.regions / anchors / pendants / fixtures / links: what can be tapped, and where. Region "turn" leads to the other side
 *   scene.fx                       clocks, visors, sparkles, pulses and variants that belong to this picture (same form as the options)
 *   scene.fx.shutters              [{prefix, plane, h, rest, slat, rail}]: roller shutters drawn once, all the way down, as <prefix>0. As much of one shows as hangs down (cm; plane = middle of the
 *                                  window, h = its height, rest = what still shows when it is open), so it stops at exactly the height it really has. Blinds without this fade from one drawn position to the next
 *
 * Options
 *   lights:   [entity or {entity, layer, name, anchor, cover_layer, icon}]     tap: switch, hold: controls. Also a named slider in the list
 *   all_lights: entity or list        "All lights": off when any of them is on, else on
 *   switches: [{region, name, lights}]  wall switches: tap = those lights off, or on when all are off. Without it every region switch* is one for all lights.
 *             lights of another room: a word says what the tap did, and a small lamp shows at the switch while they are on
 *   covers:   [{entity, name, region, layer_prefix}]      cover: {entity, region, layer_prefix}  (single blind, older pictures)
 *             tap: controls. A shutter has a handle on its lower edge: drag it up or down (or hold the window, then drag); a tap on the handle stops it while it moves
 *   power:    [{layer, region, entity, state_entity, name, gain, day_gain}]   glow while on (TV, PC, lit windows; day_gain: how much of it shows by day). tap: controls, hold: asks what to do (switch, controls, note)
 *   overlays: [{entity, prefix}]
 *   info:     [{entity, region, name, icon, kind: "media"|"status"|"days" (days: next event of a calendar), tap: "toggle", hold: "toggle", path, words: [off, on], battery}]     path: a tap opens that page
 *             hold: "toggle": holding asks first, then switches
 *             button: true gives something small a floating button of its own beside it, with a dashed line to it (cameras have one by themselves; false: no button)
 *             battery: the sensor with this sensor's charge. Once empty it repeats what it saw last, so the list and the picture say so instead, and its variants stay away (a variant can name the battery too)
 *   variants: [{name, entity, state, minutes, months, days, today}]  when a variant shows: an entity's state (minutes: only that long, for sensors that get stuck), months (1-12), weekdays (0 = Sunday), today: a calendar's next event is today
 *   doors:    [{region, path, name, side, entity}]  doorways that open the next room; region can be a list: the first one this picture has. entity: the sensor on that door, a double tap (or holding) shows it
 *   links:    [{room, path, name, entity, side, icon, at}]  rooms on a floor view
 *             at: [x, y] for a place that is not in this picture (the garden): it gets a button there, x and y as a part of the width and height
 *             side: 0 or 1 opens that page on this side of its picture (0 = path, 1 = turn_path)
 *   sides:    [name, name]            what the two sides are called: the turn button then says where it takes you
 *   climate:  {entity, anchor, main}  main: the whole-house unit this room is a zone of      chips: [{entity, name, icon, unit, decimals, attribute}]  readings
 *   clocks:   [{plane, look: "gold"|"teaching", r}]   screens: [{plane, entity, w, h, kind: "tv"|"thermostat"}]
 *   signs:    [{plane, entity, state, text, color}]   visors: [{plane, slit: [[x, y]...], every}]   sparkles: [{plane, at: [[x, y]...]}]
 *   pulses:   [{layer, every, region, name, icon, words: [at rest, glowing]}]   a glow that comes by itself every so many seconds. region: a tap there sets it off, in full:
 *             the room goes quiet and light spreads from the flat spot `plane` of the picture. name: also a line in the list that says which of the two words applies
 *   sprays:   [{name, entity}]      moving water while the entity is on (the picture knows where; fan: [from, to] in degrees for a sprinkler that doesn't spray all round)
 *   house:    [chip, ...]           the whole house at a glance, on the picture itself: on a phone above it, on a PC in its emptiest corner
 *             {entity, name, icon, words: [off, on] or {state: word}, path | tap: "toggle" | "run", when: {entity, state | not}, lights_up: [states], left, warn, battery, said}     a chip. when: only shows then
 *                 tap: more about it unless path (opens that page), "toggle" (entity can be a list) or "run" (a script). left: the attribute with the time it still takes. said: what a tap answers
 *             {kind: "people", entity: a group, busy: {person: entity}}        round pictures, those who are out in grey; visitors at home as well; a red dot while `busy` says "Busy"
 *             {kind: "lights", groups: [{name, lights: [...]}]}                how many are on; tap: which, and switch them off
 *             {kind: "weather", entity}    {kind: "climate", entity, zones: [...], path}    {kind: "power", entity: solar, grid: meter (below 0: from the grid)}
 *             {kind: "bins", bins: [{entity, color, name}]}  who is next to go out     {kind: "playing", entity: [...], path}  what plays where, only while something does
 *   notes:    a to-do list: hold a spot (or press Note) to write something down about it
 *   start_turned: true                open on the turned side (each device remembers the side used last)
 *   lamp_day / lamp_night / moon      strength of the lamps by day and night, and of the light at night without lamps
 *   tint                              how much a lamp in a real colour takes daylight's place where it shines (0: only adds its light)
 *
 * Load the file with ?tag=<name> to register the card under another element name, next to an older version.
 */
const ISO_VERSION = "0.7.0";
const ISO_TAG = new URL(import.meta.url).searchParams.get("tag") || "iso-room-card";
const LAMP_DAY = 0.72, LAMP_NIGHT = 1.6, MOON = 4, TINT = 1;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const list = (v) => (v == null ? [] : [].concat(v));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const svgEl = (tag, attrs = {}, parent) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
};
const div = (cls, parent, html = "") => {
  const el = document.createElement("div");
  el.className = cls;
  el.innerHTML = html;
  if (parent) parent.appendChild(el);
  return el;
};
// f after so many milliseconds; what it returns calls it off. In two steps: a finger that was lifted while the browser was busy is heard in between, so a quick tap never counts as holding
const after = (ms, f) => { let id = setTimeout(() => { id = setTimeout(f, 30); }, ms - 30); return () => clearTimeout(id); };
// A window opened under the finger. The click a browser sends once that finger has lifted would land on whatever lies there now, so that one doesn't count; the next press does. held: the finger is still on the screen
const liftQuietly = (held) => {
  const off = new AbortController(), on = (n, f) => window.addEventListener(n, f, { capture: true, signal: off.signal }), over = () => off.abort();
  const lifted = () => { on("pointerdown", over); setTimeout(over, 400); };
  on("click", (e) => { if (e.detail) { e.stopImmediatePropagation(); e.preventDefault(); } });
  if (held) for (const n of ["pointerup", "pointercancel"]) on(n, lifted); else lifted();
};
const memory = {
  get(k) { try { return localStorage.getItem(`iso-room ${k}`); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(`iso-room ${k}`, v); } catch { /* private window */ } },
};
// Shapes in the picture: how far a spot is from one (0 inside it), and how broad one is across its longest side
const apart = ([x, y], poly) => {
  let inside = false, d = 1e9;
  poly.forEach(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length], u = bx - ax, v = by - ay, t = clamp(((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1), 0, 1);
    if (ay > y !== by > y && x < (u * (y - ay)) / v + ax) inside = !inside;
    d = Math.min(d, Math.hypot(ax + t * u - x, ay + t * v - y));
  });
  return inside ? 0 : d;
};
const breadth = (poly) => {
  let area = 0, long = 1;
  poly.forEach(([ax, ay], i) => {
    const [bx, by] = poly[(i + 1) % poly.length]; area += (ax * by - bx * ay) / 2;
    for (const [cx, cy] of poly) long = Math.max(long, Math.hypot(ax - cx, ay - cy));
  });
  return Math.abs(area) / long;
};
// Where there is something in a picture and where only empty ground: a small map of it, and the part of the width and height it takes up: [left, top, right, bottom]
const outline = (pic) => {
  const w = 160, h = Math.round((w * pic.height) / pic.width), cv = document.createElement("canvas"), box = [w, h, 0, 0];
  cv.width = w; cv.height = h;
  const x = cv.getContext("2d", { willReadFrequently: true });
  x.drawImage(pic, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, on = Array.from({ length: w * h }, (_, i) => d[i * 4 + 3] > 100);
  on.forEach((v, i) => { if (v) { const a = i % w, b = (i - a) / w; box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], b); box[2] = Math.max(box[2], a + 1); box[3] = Math.max(box[3], b + 1); } });
  return { w, h, on, box: box[2] ? box.map((v, i) => v / (i % 2 ? h : w)) : [0, 0, 1, 1] };
};
const watts = (v) => (Math.abs(v) >= 950 ? `${(Math.abs(v) / 1000).toFixed(1)} kW` : `${Math.round(Math.abs(v) / 10) * 10} W`);
const SKY = Object.fromEntries("cloudy fog hail lightning lightning-rainy pouring rainy snowy snowy-rainy sunny windy windy-variant".split(" ").map((w) => [w, `mdi:weather-${w}`]));
Object.assign(SKY, { "clear-night": "mdi:weather-night", partlycloudy: "mdi:weather-partly-cloudy", exceptional: "mdi:weather-cloudy-alert" });
let large = memory.get("big") === "1";   // "Bigger" on a phone: for every page, also those that are already open
let wanted = null;   // {path, side}: the last link asked for this side of the page it opened
const ACTIVE = ["on", "home", "playing", "paused", "idle", "buffering"];
const GONE = [undefined, "unavailable", "unknown"];
const WARM = [255, 214, 170];
// How much of a real colour a lamp shows, 0 to 1. Any white counts as none, from candle light to daylight, also from lamps that report their white as a colour
const colorful = (s) => {
  const a = s?.attributes || {}, top = Math.max(1, ...(a.rgb_color || []));
  if (!a.rgb_color || !["hs", "rgb", "rgbw", "rgbww", "xy"].includes(a.color_mode)) return 0;
  const [r, g, b] = a.rgb_color.map((v) => v / top), off = r === 1 && g > 0.53 ? Math.abs(b - (g - 0.51) * 2.04) : 1;   // off: how far from the whites, which lie almost on a line
  return clamp((off - 0.06) / 0.14, 0, 1) * clamp((1 - Math.min(r, g, b)) / 0.3, 0, 1);
};
// The colour a lamp gives the room. The eye gets used to most of the yellow in white light; real colours stay as they are
const lampColor = (s) => {
  const c = s?.attributes?.rgb_color || WARM, k = colorful(s), top = Math.max(1, ...c);
  return c.map((v, i) => Math.round(lerp(lerp((v / top) * 255, [255, 236, 214][i], 0.5), (v / top) * 255, k)));
};

// ------------------------------------------------------------------ putting the picture together
// One picture file. Its compressed form stays in memory, the big decoded one only on the graphics card while it is in use
class Layer {
  constructor(url, box, gain = 1) { this.url = url; this.box = box; this.gain = gain; }

  load() {
    this._blob = this._blob || fetch(this.url).then((r) => {
      if (!r.ok) throw new Error(`missing ${this.url.split("?")[0].split("/").pop()}`);
      return r.blob();
    }).catch((e) => { this._blob = null; throw e; });
    return this._blob;
  }

  async decode() { return createImageBitmap(await this.load(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }
}

const VERTEX = `#version 300 es
  uniform vec4 box; in vec2 p; out vec2 uv;
  void main() { uv = p; vec2 q = box.xy + p * box.zw; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.); }`;
const FRAGMENT = (body) => `#version 300 es
  precision highp float; precision highp sampler2D;
  uniform sampler2D t; uniform vec4 gain; in vec2 uv; out vec4 o;
  ${body}`;
const PROGRAMS = {
  // a layer, turned into linear light and added
  layer: FRAGMENT(`void main() { vec4 c = texture(t, uv); vec3 l = c.rgb * (c.rgb * (c.rgb * .305306011 + .682171111) + .012522878);
    o = vec4(l * c.a * gain.rgb, c.a * gain.a); }`),
  // the same for a roller shutter, picture of it all the way down: nothing is left below its lower edge, and just above that comes the plain rail. at: lower edge, top of the window, slat, rail (cm above its middle)
  shutter: FRAGMENT(`uniform vec4 box, at; uniform vec2 size, mid, inv, up;
    void main() {
      vec4 c = texture(t, uv); float h = dot(inv, (box.xy + uv * box.zw) * size - mid), d = h - at.x;
      if (d < at.w) {
        float n = max(1., floor((at.y - at.x - at.w) / at.z)); vec4 r = texture(t, uv + up * (at.y - (n - .5) * at.z - h) / (size * box.zw));   // as plain as the middle of the last slat above it
        if (r.a > .5) c.rgb = r.rgb;
        c.rgb *= mix(.62, 1., smoothstep(.1, .8, at.w - d)) * mix(.7, 1.05, smoothstep(.2, 1.3, d));
      }
      vec3 l = c.rgb * (c.rgb * (c.rgb * .305306011 + .682171111) + .012522878); float a = c.a * clamp(d / length(inv) + .5, 0., 1.);
      o = vec4(l * a * gain.rgb, a * gain.a);
    }`),
  // a lamp in a real colour: next to it white light hardly shows. What is lit already (the pictures d1 and d2) takes on its colour, as far as the lamp outshines it there. What the things
  // themselves look like cancels out in the comparison, so wood stays wood. level: strength of the lamp and of the two pictures
  tint: FRAGMENT(`uniform sampler2D d1, d2; uniform vec4 box, b1, b2; uniform vec3 level;
    vec3 lit(sampler2D s, vec2 p) { vec4 c = texture(s, p); return c.rgb * (c.rgb * (c.rgb * .305306011 + .682171111) + .012522878) * c.a; }
    void main() {
      vec2 q = box.xy + uv * box.zw; float l = dot(lit(t, uv), vec3(level.x)), b = dot(lit(d1, (q - b1.xy) / b1.zw), vec3(level.y)) + dot(lit(d2, (q - b2.xy) / b2.zw), vec3(level.z));
      o = vec4(mix(vec3(1.), gain.rgb, gain.a * pow(l / (l + b + .004), .6)), 1.);   // the power: coloured light also comes back from the walls, more than the picture of one lamp shows
    }`),
  over: FRAGMENT("void main() { o = texelFetch(t, ivec2(gl_FragCoord.xy), 0) * gain.a; }"),
  // bright spots roll off instead of burning out, measured on the strongest channel so wood stays wood
  tone: FRAGMENT(`const float T = .5;
    void main() { vec4 s = texelFetch(t, ivec2(gl_FragCoord.xy), 0); float a = min(s.a, 1.); if (a < .002) { o = vec4(0.); return; }
      vec3 c = s.rgb / a; float m = max(max(c.r, c.g), max(c.b, 1e-5)), r = m < T ? m : T + (1. - T) * (1. - exp((T - m) / (1. - T)));
      c = mix(c * r / m, vec3(r), .3 * smoothstep(1.2, 7., m));
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
      c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
      o = vec4(clamp(c, 0., 1.) * a, a); }`),
};

class Painter {
  constructor() {
    this.cv = document.createElement("canvas");
    const gl = this.gl = this.cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) throw new Error("no WebGL 2 with float buffers");
    this.cv.addEventListener("webglcontextlost", () => { this.lost = true; redraw(); });
    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    this.prog = {};
    for (const [name, src] of Object.entries(PROGRAMS)) {
      const p = gl.createProgram();
      gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, src));
      gl.bindAttribLocation(p, 0, "p");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`shader ${name}: ${gl.getProgramInfoLog(p)}`);
      this.prog[name] = { p, ...Object.fromEntries(["box", "gain", "size", "mid", "inv", "up", "at", "d1", "d2", "b1", "b2", "level"].map((u) => [u, gl.getUniformLocation(p, u)])) };
    }
    gl.useProgram(this.prog.tint.p);
    gl.uniform1i(this.prog.tint.d1, 1); gl.uniform1i(this.prog.tint.d2, 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = new Map();
  }

  has(layer) { return this.tex.has(layer); }

  _texture() {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [["MIN_FILTER", gl.NEAREST], ["MAG_FILTER", gl.NEAREST], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], v);
    return t;
  }

  add(layer, bitmap) {
    if (this.lost || this.has(layer)) return bitmap.close();
    const gl = this.gl;
    this.tex.set(layer, this._texture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    bitmap.close();
  }

  free(layers) { for (const l of layers) if (this.tex.has(l)) { this.gl.deleteTexture(this.tex.get(l)); this.tex.delete(l); } }

  _size(W, H) {
    const gl = this.gl;
    if (this.cv.width === W && this.cv.height === H && this.room) return;
    this.cv.width = W; this.cv.height = H;
    for (const b of [this.room, this.part]) if (b) { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.t); }
    const make = () => {
      const t = this._texture(), f = gl.createFramebuffer();
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    };
    this.room = make(); this.part = make();
  }

  _draw(prog, tex, box, gain) {
    const gl = this.gl, p = this.prog[prog];
    gl.useProgram(p.p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform4fv(p.box, box);
    gl.uniform4fv(p.gain, gain);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // What was drawn so far takes on the colour of a lamp. tint: {k: how much, level: strength of the lamp, base: the pictures under it, as they were drawn}
  _tint(layer, rgb, { k, level, base }, part) {
    const gl = this.gl, p = this.prog.tint, [a, b = [a[0], [0, 0, 0]]] = base, mean = ([l, g]) => (l.gain * (g[0] + g[1] + g[2])) / 3;
    gl.useProgram(p.p);
    [a, b].forEach(([l], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(l)); gl.uniform4fv(p[`b${i + 1}`], part(l)); });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform3f(p.level, level * layer.gain, mean(a), mean(b));
    gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
    this._draw("tint", this.tex.get(layer), part(layer), [...rgb, k]);
    gl.blendFunc(gl.ONE, gl.ONE);
  }

  // groups: [{k, draws: [[layer, [r, g, b], alpha, tint], ...], shutter}]. The first is the room, the others lie on top of it
  paint(ctx, W, H, groups) {
    const gl = this.gl, all = [0, 0, 1, 1], part = ({ box: b }) => (b ? [b[0] / W, b[1] / H, b[2] / W, b[3] / H] : all);
    this._size(W, H);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    groups.forEach((g, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, (i ? this.part : this.room).f);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE);
      const s = g.shutter;
      if (s) {
        const p = this.prog.shutter, [a, b, c, d] = [...s.u, ...s.v], e = a * d - b * c;
        gl.useProgram(p.p);
        gl.uniform2f(p.size, W, H); gl.uniform2f(p.mid, ...s.c); gl.uniform2f(p.inv, -b / e, a / e); gl.uniform2f(p.up, c, d);
        gl.uniform4f(p.at, s.h / 2 - s.down, s.h / 2, s.slat, s.rail);
      }
      for (const [layer, rgb, a, tint] of g.draws) {
        if (tint) this._tint(layer, rgb, tint, part); else this._draw(s ? "shutter" : "layer", this.tex.get(layer), part(layer), [...rgb.map((v) => v * layer.gain), a]);
      }
      if (!i) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.room.f);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this._draw("over", this.part.t, all, [0, 0, 0, g.k]);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    this._draw("tone", this.room.t, all, [1, 1, 1, 1]);
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(this.cv, 0, 0);
  }
}

// Without WebGL: plain canvas blending. "screen" can't burn out either, so the picture keeps its detail
class PlainPainter {
  constructor() {
    this.tex = new Map();
    this.part = document.createElement("canvas");
    this.part.addEventListener("contextrestored", redraw);
    this.mix = document.createElement("canvas");
  }

  // a lamp's picture in the lamp's colour
  _colored(pic, rgb) {
    const m = this.mix, x = m.getContext("2d"), top = Math.max(...rgb);
    m.width = pic.width; m.height = pic.height;
    x.drawImage(pic, 0, 0);
    x.globalCompositeOperation = "multiply";
    x.fillStyle = `rgb(${rgb.map((v) => Math.round(255 * (v / top) ** (1 / 2.2))).join(",")})`;
    x.fillRect(0, 0, m.width, m.height);
    x.globalCompositeOperation = "destination-in";
    x.drawImage(pic, 0, 0);
    return m;
  }

  has(layer) { return this.tex.has(layer); }

  add(layer, bitmap) { if (this.has(layer)) bitmap.close(); else this.tex.set(layer, bitmap); }

  free(layers) { for (const l of layers) if (this.tex.has(l)) { this.tex.get(l).close(); this.tex.delete(l); } }

  paint(ctx, W, H, groups) {
    if (this.part.width !== W || this.part.height !== H) { this.part.width = W; this.part.height = H; }
    const o = this.part.getContext("2d");
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    for (const g of groups) {
      o.globalAlpha = 1;
      o.clearRect(0, 0, W, H);
      const s = g.shutter;
      if (s) {   // only what is above its lower edge
        const [x, y] = [0, 1].map((i) => s.c[i] + s.v[i] * (s.h / 2 - s.down));
        o.save();
        o.beginPath();
        for (const [a, b] of [[-999, 0], [999, 0], [999, 999], [-999, 999]]) o.lineTo(x + s.u[0] * a + s.v[0] * b, y + s.u[1] * a + s.v[1] * b);
        o.clip();
      }
      for (const [layer, rgb, a, tint] of g.draws) {
        if (tint) continue;
        const light = (Math.max(...rgb) * layer.gain) / (a || 1), pic = this.tex.get(layer);
        o.globalCompositeOperation = a ? "lighter" : "screen";
        o.globalAlpha = clamp(a || light ** (1 / 2.2), 0, 1);
        o.filter = a && Math.abs(light - 1) > 0.01 ? `brightness(${(light ** (1 / 2.2)).toFixed(3)})` : "none";
        o.drawImage(!a && Math.min(...rgb) < 0.8 * Math.max(...rgb) ? this._colored(pic, rgb) : pic, layer.box?.[0] || 0, layer.box?.[1] || 0);
      }
      if (s) o.restore();
      o.globalAlpha = 1;
      o.filter = "none";
      o.globalCompositeOperation = "source-over";
      ctx.globalAlpha = clamp(g.k, 0, 1);
      ctx.drawImage(this.part, 0, 0);
    }
    ctx.globalAlpha = 1;
  }
}

// {picture: version}: with `manifest` set, path and turn_path stay the same and the newest version of each picture is looked up here
const manifests = {};
function versions(url) {
  const m = manifests[url];
  if (m && Date.now() - m.at < 60000) return m.get;
  const get = fetch(url, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(`picture list ${r.status}`); return r.json(); });
  manifests[url] = { at: Date.now(), get };
  get.catch(() => { delete manifests[url]; });
  return get;
}

const cards = new Set();   // on screen now
const redraw = () => { for (const c of cards) c._changed(); };
window.isoPainter = () => shared;   // for tests: which way of drawing is in use
let shared = null, tries = 0;
function painter() {
  if (shared && !shared.lost) return shared;
  const had = !!shared;
  try { shared = new Painter(); } catch (e) {
    console.info("iso-room-card: simple drawing,", e.message);
    shared = new PlainPainter();
    if (had) regain(shared);
  }
  return shared;
}
// WebGL was there before: a graphics driver that starts again needs a moment
function regain(plain) {
  if (tries < 3) setTimeout(() => {
    if (shared !== plain) return;
    try { shared = new Painter(); } catch { return regain(plain); }
    plain.free([...plain.tex.keys()]);
    redraw();
  }, 1500 * 4 ** tries++);
}

// ------------------------------------------------------------------ look
const STYLE = `
  :host { display: block; height: 100%; }
  ha-card { position: relative; overflow: hidden; min-height: 100%; box-sizing: border-box; container: iso / inline-size; color: #fff;
    background: radial-gradient(120% 90% at 50% 30%, #3a4152 0%, #232733 70%); font: 500 14px/1.25 var(--ha-font-family-body, Roboto, sans-serif);
    -webkit-tap-highlight-color: transparent; }
  .page { display: grid; grid-template-columns: minmax(0, 1fr); }
  .view { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; min-width: 0; }
  .stage { position: relative; overflow: hidden; margin: 0 auto; scroll-margin-top: calc(var(--header-height, 56px) + 4px); width: min(100%, var(--iso-max-width, 1500px), calc((100dvh - var(--header-height, 56px) - 14px - var(--strip, 0px)) * var(--ar, 1.25)));
    aspect-ratio: var(--ar, 1.25); touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  .stage.zoomed { cursor: grab; } .stage.free { touch-action: none; }     /* free: higher than the screen, so a finger moves it up and down too */
  .world { position: absolute; inset: 0; transform-origin: 0 0; isolation: isolate; --z: 1; }
  .world.glide { transition: transform .32s ease-out; }
  .world.fade > * { opacity: 0; }
  .world > * { transition: opacity .18s; }
  .world > :is(canvas, svg) { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  svg.fx, .ui { pointer-events: none; }
  .ui { position: absolute; inset: 0; }

  svg.hot polygon { fill: rgba(255,255,255,.001); stroke: transparent; stroke-width: calc(2px / var(--z)); vector-effect: non-scaling-stroke; cursor: pointer; transition: stroke .2s, fill .2s; }
  svg.hot polygon.room { stroke-width: calc(1.5px / var(--z)); }
  @media (hover: hover) { svg.hot polygon:hover { stroke: rgba(255,255,255,.8); fill: rgba(255,255,255,.07); } }
  svg.hot polygon.pressed { stroke: #fff; fill: rgba(255,255,255,.14); }
  .hint svg.hot polygon { stroke: rgba(150,205,255,.95); fill: rgba(120,180,255,.16); }
  .lead { stroke: rgba(170,215,255,.9); stroke-width: calc(1.3px / var(--z)); vector-effect: non-scaling-stroke; pointer-events: none; opacity: 0; } .hint .lead { opacity: 1; }
  svg.hello { opacity: 0; pointer-events: none; will-change: opacity; animation: hello 1.7s ease-out; }
  svg.hello polygon { stroke: rgba(150,205,255,.75); fill: rgba(120,180,255,.12); stroke-width: 2px; vector-effect: non-scaling-stroke; }
  @keyframes hello { 25% { opacity: 1; } }
  .tag { position: absolute; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); font-size: 11px; font-weight: 600; white-space: nowrap; padding: 3px 7px;
    border-radius: 9px; background: rgba(18,40,66,.88); opacity: 0; transition: opacity .2s; }
  .tag.keep { opacity: 1; background: rgba(20,24,32,.5); }
  .hint .tag { opacity: 1; z-index: 1; }     /* the names lie over the lamps' buttons, which stick out above and below */
  .tag.under { transform: translate(-50%, calc(-50% + 31px / var(--z))) scale(calc(1 / var(--z))); }
  line.tether { stroke: rgba(255,255,255,.42); stroke-width: calc(1.4px / var(--z)); stroke-dasharray: calc(3px / var(--z)) calc(4px / var(--z)); vector-effect: non-scaling-stroke; }
  .fixture { position: absolute; width: 6px; height: 6px; margin: -3px; border-radius: 50%; background: rgba(255,255,255,.4); transform: scale(calc(1 / var(--z))); transition: background .3s, box-shadow .3s; }

  .bulb { position: absolute; width: var(--b, 32px); height: var(--b, 32px); box-sizing: border-box; border-radius: 50%; display: grid; place-items: center;
    transform: translate(-50%, -50%) scale(calc(1 / var(--z))); background: rgba(26,30,40,.74); border: 1px solid rgba(255,255,255,.3); color: rgba(255,255,255,.8);
    --mdc-icon-size: calc(var(--b, 32px) * .56); pointer-events: auto; cursor: pointer; transition: background .25s, box-shadow .25s, color .25s, opacity .3s; }
  .bulb.on { color: #2a2118; background: rgb(var(--c)); box-shadow: 0 0 14px 2px rgba(var(--c), .6); }
  .bulb.pressed { transform: translate(-50%, -50%) scale(calc(.88 / var(--z))); }
  .bulb.wait::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 2px solid rgba(255,255,255,.75); border-top-color: transparent; animation: spin .8s linear infinite; }
  .gone { opacity: .4; }
  .look { --at: translate(-50%, -50%) translate(calc(var(--dx) / var(--z)), calc(var(--dy) / var(--z))); transform: var(--at) scale(calc(1 / var(--z))); color: #cfe6ff; border-color: rgba(156,208,255,.6); }     /* beside a camera: the same distance on the screen at every zoom */
  .look.pressed { transform: var(--at) scale(calc(.88 / var(--z))); }
  .look::before { content: ""; position: absolute; left: 50%; top: 50%; width: calc(var(--far) - var(--b, 32px) / 2 - 3px); border-top: 1.4px dashed rgba(255,255,255,.55); transform-origin: 0 0; transform: rotate(var(--turn)) translateX(calc(var(--b, 32px) / 2)); pointer-events: none; }
  .way { --b: 40px; color: #d3efbd; border-color: rgba(176,222,148,.6); background: rgba(35,54,41,.82); }     /* leads out of the house: bigger than a lamp, and green */
  @media (hover: hover) { .way:hover { background: rgba(58,88,64,.92); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  @container iso (max-width: 759px) { .bulb { --b: 26px; } .way { --b: 34px; } .fixture { width: 5px; height: 5px; margin: -2.5px; } }

  .grip { position: absolute; width: 38px; height: 18px; box-sizing: border-box; border-radius: 9px; display: grid; place-items: center; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); background: rgba(26,30,40,.8);
    border: 1px solid rgba(255,255,255,.5); box-shadow: 0 2px 6px rgba(0,0,0,.35); color: #fff; --mdc-icon-size: 17px; pointer-events: auto; cursor: ns-resize; touch-action: none; transition: background .2s, opacity .3s; }
  .grip::before { content: ""; position: absolute; inset: -14px -5px; }     /* room for a finger */
  .grip.held, .grip.pressed { background: #ffd9ae; color: #2a2118; }
  .grip.moving ha-icon { animation: breathe .8s ease-in-out infinite alternate; }
  .grip.off { display: none; }
  .grip b { position: absolute; left: 50%; bottom: calc(100% + 18px); transform: translateX(-50%); font-size: 13px; font-weight: 600; white-space: nowrap; padding: 4px 9px; border-radius: 10px; color: #fff; background: rgba(16,18,24,.92); opacity: 0; transition: opacity .2s; pointer-events: none; }
  .grip.low b { bottom: auto; top: calc(100% + 22px); }
  .grip.held b { opacity: 1; }
  .hint .grip { border-color: rgba(150,205,255,.95); box-shadow: 0 0 0 3px rgba(120,180,255,.45); }
  @keyframes breathe { to { opacity: .35; } }

  .rings, .airflow { position: absolute; display: none; transform: scale(calc(1 / var(--z))); }
  .rings.on, .airflow.on { display: block; }
  .rings i { position: absolute; left: -13px; top: -13px; width: 26px; height: 26px; box-sizing: border-box; border-radius: 50%; border: 2px solid rgba(120,200,255,.9); animation: ring 1.8s ease-out infinite; }
  .rings i:nth-child(2) { animation-delay: .6s; } .rings i:nth-child(3) { animation-delay: 1.2s; }
  @keyframes ring { 0% { transform: scale(.4); opacity: 1; } 100% { transform: scale(2.2); opacity: 0; } }
  .airflow i { position: absolute; top: 0; width: 3px; height: 22px; border-radius: 2px; background: var(--flow, #ffb060); animation: flow 1.6s linear infinite; opacity: 0; }
  .airflow i:nth-child(1) { left: -18px; } .airflow i:nth-child(2) { left: -1px; animation-delay: .5s; } .airflow i:nth-child(3) { left: 16px; animation-delay: 1s; }
  @keyframes flow { 0% { transform: translateY(0); opacity: 0; } 25% { opacity: .9; } 100% { transform: translateY(40px); opacity: 0; } }
  .dot.lamp { display: none; color: #ffd27a; }
  .dot.lamp.on { display: block; }
  .nobat { position: absolute; display: none; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); width: 24px; height: 24px; border-radius: 50%; place-items: center; color: #ffb74d; background: rgba(28,31,40,.86); box-shadow: 0 0 0 1px rgba(255,183,77,.55), 0 3px 10px rgba(0,0,0,.35); --mdc-icon-size: 15px; pointer-events: none; }
  .nobat.on { display: grid; }
  .dot { position: absolute; width: 9px; height: 9px; border-radius: 50%; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); background: currentColor; box-shadow: 0 0 8px currentColor; }
  .spot { position: absolute; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); pointer-events: auto; cursor: pointer; font-size: 12px; font-weight: 600; white-space: nowrap;
    background: rgba(30,34,44,.78); border: 1px solid rgba(255,255,255,.22); border-radius: 11px; padding: 4px 7px; }
  .pin { position: absolute; width: 20px; height: 20px; margin: -20px 0 0 -10px; transform-origin: 50% 100%; transform: rotate(-45deg) scale(calc(1 / var(--z))); border-radius: 50% 50% 50% 0;
    background: #ffd54a; border: 1.5px solid #4b3a00; box-sizing: border-box; box-shadow: 0 2px 5px rgba(0,0,0,.5); pointer-events: auto; cursor: pointer; }
  .pin::after { content: ""; position: absolute; inset: 5px; border-radius: 50%; background: #4b3a00; }

  .pulse { position: absolute; inset: 0; visibility: hidden; transition: visibility 0s 2.8s; }
  .pulse.on { visibility: visible; transition: none; }
  .aura { position: absolute; aspect-ratio: 1; opacity: 0; transition: opacity 2.6s ease-in-out; }     /* a round patch on the wall behind it: shine, rays that turn past each other, rings that run out, sparks */
  .on > .aura { opacity: .85; transition-duration: 2s; } .asked.on > .aura { opacity: 1; }
  .aura * { position: absolute; inset: 0; border-radius: 50%; }
  .aura b { --m: conic-gradient(#000 96deg, transparent 140deg 220deg, #000 264deg); -webkit-mask: var(--m); mask: var(--m); background: radial-gradient(closest-side, transparent 9%, rgba(255,204,96,.4) 20%, rgba(255,190,80,.15) 50%, transparent 85%); }     /* none of it in front of the statue */
  .aura i { --m: radial-gradient(closest-side, transparent 17%, #000 23%, rgba(0,0,0,.55) 55%, transparent 97%); -webkit-mask: var(--m); mask: var(--m); animation: spin 80s linear infinite; }
  .aura i { background: repeating-conic-gradient(rgba(255,212,116,0) 0 4deg, rgba(255,224,146,.9) 7deg 8deg, rgba(255,212,116,0) 11deg 15deg); }
  .aura i + i { background: repeating-conic-gradient(rgba(255,206,100,0) 0 8deg, rgba(255,214,120,.6) 17deg 19deg, rgba(255,206,100,0) 28deg 36deg); animation: spin 110s linear infinite reverse; }
  .aura u { background: radial-gradient(closest-side, transparent 88%, rgba(255,226,150,.85) 95%, transparent); opacity: 0; }
  .aura s { inset: auto; left: var(--x); top: 56%; width: max(2.2%, 3px); aspect-ratio: 1; background: radial-gradient(closest-side, #fffbe6 20%, #ffd566 55%, transparent); opacity: 0; }
  .asked .aura u { animation: ripple 4.2s var(--d) ease-out infinite; }
  .asked .aura s { animation: rise 3.6s var(--d) ease-out infinite; }
  @keyframes ripple { 0% { transform: scale(.15); opacity: 0; } 12% { opacity: 1; } 100% { transform: scale(1.25); opacity: 0; } }
  @keyframes rise { 0% { transform: none; opacity: 0; } 18% { opacity: 1; } 65% { opacity: .9; } 100% { transform: translate(var(--w), -1500%); opacity: 0; } }
  .hush :is(.bulb, .spot, .grip, .fixture, .tether) { opacity: .35; }
  .scan { animation: scan var(--every, 1.5s) ease-in-out infinite alternate; }
  .spray { fill: none; stroke: rgba(236,247,255,.9); stroke-width: 1.4; stroke-linecap: round; stroke-dasharray: 1.5 6; vector-effect: non-scaling-stroke; animation: spray .9s linear infinite; }
  @keyframes spray { to { stroke-dashoffset: -15; } }
  @media (max-width: 700px) { .spray { stroke-width: .9; stroke-dasharray: 1 4; } }
  @keyframes scan { from { transform: translate(var(--from)); } to { transform: translate(var(--to)); } }

  /* The whole house at a glance */
  .house { position: absolute; display: flex; gap: 6px; pointer-events: none; z-index: 1; } .house:empty { display: none; }
  .chip { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 11px 0 8px; border-radius: 16px; background: rgba(22,26,36,.72); border: 1px solid rgba(255,255,255,.16); color: rgba(255,255,255,.92); font-size: 12.5px; font-weight: 600; white-space: nowrap;
    pointer-events: auto; touch-action: manipulation; transition: background .2s, color .2s, transform .12s; --mdc-icon-size: 18px; }
  .chip:active { transform: scale(.95); } :is(.chip, .btn).none { display: none; } .chip ha-icon { color: rgba(255,255,255,.62); flex: none; } .chip ha-icon + ha-icon { margin-left: -4px; }
  .chip.on ha-icon { color: var(--c, #ffd9ae); } .chip.on.lit { background: rgba(92,70,42,.82); border-color: rgba(255,217,174,.5); } .chip.warn { background: rgba(112,66,16,.9); border-color: rgba(255,183,77,.7); } .chip.warn ha-icon { color: #ffb74d; }
  @media (hover: hover) { .chip:hover { background: rgba(58,64,80,.92); } .chip.on.lit:hover { background: rgba(116,90,56,.92); } }
  .who { display: flex; gap: 5px; pointer-events: auto; } .who.none { display: none; }
  .who button { position: relative; width: 34px; height: 34px; padding: 0; border-radius: 50%; border: 2px solid rgba(255,255,255,.3); background: #3b4355; display: grid; place-items: center; font-weight: 600; font-size: 13px; touch-action: manipulation; transition: opacity .3s, border-color .3s; }
  .who img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; pointer-events: none; }
  .who button.home { border-color: #6fd08c; } .who button:not(.home) { filter: grayscale(1); opacity: .5; }
  .who button.busy::after { content: ""; position: absolute; right: -3px; top: -3px; width: 10px; height: 10px; border-radius: 50%; background: #ff5247; border: 2px solid #262c3a; }
  .chip .s, .short .chip .l { display: none; } .short .chip .s { display: inline; } .short .chip:not(:has(.s:not(:empty))) { padding: 0 6px; }     /* .l: in full, .s: only what matters */

  @media (max-height: 500px) { .house { gap: 4px; } .chip { min-height: 27px; font-size: 12px; } .who button { width: 27px; height: 27px; } }     /* a phone held sideways */

  .hud { position: absolute; left: 0; right: 0; bottom: 10px; display: flex; justify-content: center; pointer-events: none; }
  .toast { padding: 8px 14px; border-radius: 16px; background: rgba(16,18,24,.92); opacity: 0; transition: opacity .25s; max-width: 80%; text-align: center; }
  .toast.show { opacity: 1; }
  .stage .fit { position: absolute; right: 10px; bottom: 10px; display: none; background: rgba(24,28,38,.85); }
  .stage.zoomed .fit { display: flex; }
  .loading { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,255,255,.6); text-align: center; padding: 20px; }

  button { font: inherit; color: inherit; cursor: pointer; }
  .btn { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 12px; border-radius: 20px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.16);
    font-weight: 600; font-size: 13px; white-space: nowrap; transition: background .2s, transform .12s; --mdc-icon-size: 18px; }
  @media (hover: hover) { .btn:hover, .tile:hover { background-color: rgba(255,255,255,.17); } }
  .btn:active { transform: scale(.96); }
  .btn.on { background: #ffd9ae; color: #2a2118; }
  .btn.busy ha-icon { animation: spin 1s linear infinite; }
  .bar { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; padding: 6px 8px 8px; }
  .bar .btn { padding: 0 11px 0 9px; } .bar .long { display: none; }
  .more { display: none; }
  .panel { padding: 0 10px 18px; min-width: 0; }
  h2 { margin: 0 14px 6px; font-size: 21px; font-weight: 500; display: none; }
  .panel h3 { margin: 12px 4px 6px; font-size: 12px; font-weight: 600; letter-spacing: .04em; color: rgba(255,255,255,.62); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); gap: 8px; }
  .tile { position: relative; overflow: hidden; display: flex; align-items: center; gap: 8px; min-height: 46px; box-sizing: border-box; padding: 4px 11px 4px 10px; border-radius: 14px; text-align: left;
    background: rgba(255,255,255,.085); border: 0; width: 100%; cursor: pointer; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; transition: background .2s; --mdc-icon-size: 20px; }
  .tile.wide { grid-column: 1 / -1; }
  .tile > * { position: relative; pointer-events: none; }
  .tile .fill { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--f, 0) * 100%); background: rgba(var(--c, 150,190,240), .36); border-right: 2px solid rgba(var(--c, 150,190,240), .9); box-sizing: border-box; transition: width .25s, background .3s, opacity .3s; }
  .tile.drag .fill { transition: none; }
  .tile:not(.on.slide) .fill { opacity: 0; }
  .tile ha-icon { color: rgba(255,255,255,.6); flex: none; }
  .tile.on ha-icon { color: rgb(var(--c, 150,190,240)); }
  .tile.flat ha-icon, .tile.flat .n small { color: #ffb74d; }
  .tile .n { flex: 1; min-width: 0; font-size: 14px; line-height: 1.2; }
  .tile .n b { font-weight: 500; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tile .n small { display: block; font-size: 11.5px; font-weight: 400; color: rgba(255,255,255,.68); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tile.pressed { background: rgba(255,255,255,.2); }
  .tile .mini { pointer-events: auto; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: rgba(255,255,255,.12); display: grid; place-items: center; }
  .tile .mini:active { background: rgba(255,255,255,.3); }
  :is(.tile, .btn, .mini):focus-visible { outline: 2px solid #9cd0ff; outline-offset: 2px; }

  /* On a phone the picture has the screen to itself, as large as it goes; one line of buttons under it, everything else further down */
  @container iso (max-width: 759px) {
    .stage { width: 100%; aspect-ratio: auto; scroll-margin-top: var(--top, 56px); height: calc(100dvh - var(--top, calc(var(--header-height, 56px) + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))) - 70px - var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); min-height: 240px; }
    .stage .fit { display: none !important; }
    .house { left: 0; right: 0; top: 0; padding: 8px 6px 0; flex-wrap: wrap; justify-content: center; }
    .chip { min-height: 30px; padding: 0 9px 0 7px; gap: 5px; font-size: 12.5px; }
    .who button { width: 30px; height: 30px; } .who { gap: 4px; }
    .bar { flex-wrap: nowrap; justify-content: space-evenly; align-items: stretch; gap: 0; height: 52px; box-sizing: border-box; padding: 0 4px; }
    .bar .btn { flex: 1 1 0; min-width: 0; max-width: 96px; flex-direction: column; gap: 3px; min-height: 0; padding: 0; border: 0; border-radius: 14px; background: none; color: rgba(255,255,255,.86); font-size: 11px; font-weight: 500; --mdc-icon-size: 22px; }
    .bar .btn.on { color: #ffd9ae; } .bar .btn:active { background: rgba(255,255,255,.12); }
    .more { display: grid; place-items: center; width: 100%; height: 18px; padding: 0; border: 0; background: none; } .more::before { content: ""; width: 38px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.32); }     /* there is more to pull up */
    .panel { scroll-margin-top: var(--top, 56px); padding-bottom: calc(18px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))); }
  }

  @container iso (min-width: 760px) {
    .big { display: none !important; }
    .view.col .house { flex-direction: column; align-items: flex-start; } .view.up .house { flex-direction: column-reverse; }     /* up: from a lower corner upwards, who is home at the bottom */
    .view.row .house { position: relative; flex-wrap: wrap; justify-content: center; padding: 10px 8px 2px; } .view.line .house { flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; pointer-events: auto; } .view.line .house > * { flex: none; }
    .page { grid-template-columns: minmax(0, 1fr) clamp(236px, 27cqw, 310px); column-gap: 6px; }
    .side { max-height: calc(100dvh - var(--header-height, 56px)); overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; }
    h2 { display: block; }
    .bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 4px 10px; gap: 7px; }
    .bar .btn { padding: 0 8px; }
    .bar.odd .btn:last-child { grid-column: 1 / -1; }
    .side { padding-top: 12px; box-sizing: border-box; }
    .grid { grid-template-columns: minmax(0, 1fr); gap: 7px; }
    .grid.rooms { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .tile { min-height: 42px; }
  }
  @container iso (min-width: 1080px) { .bar .long { display: inline; } .bar .short { display: none; } }

  dialog { outline: none; border: 0; border-radius: 18px; padding: 18px; width: min(420px, calc(100vw - 28px)); box-sizing: border-box; background: #2b3140; color: #fff; font: 500 14px/1.35 var(--ha-font-family-body, Roboto, sans-serif); }
  dialog::backdrop { background: rgba(0,0,0,.5); }
  dialog p { margin: 0 0 10px; } dialog p.where { font-size: 12.5px; color: rgba(255,255,255,.7); }
  dialog textarea { width: 100%; box-sizing: border-box; min-height: 88px; resize: vertical; border-radius: 12px; border: 1px solid rgba(255,255,255,.25); background: rgba(0,0,0,.25); color: #fff; font: inherit; font-size: 16px; padding: 10px; }
  dialog .row { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
  dialog .btn.main { background: #9cd0ff; color: #10202e; }
  dialog .pick { display: grid; gap: 8px; } dialog .pick .btn { display: grid; grid-template-columns: auto 1fr; justify-items: start; align-content: center; min-height: 48px; border-radius: 14px; padding: 7px 14px; gap: 2px 12px; font-size: 14px; white-space: normal; text-align: left; } dialog .pick small { grid-column: 2; font-size: 12.5px; font-weight: 400; color: rgba(255,255,255,.7); }
  @media (prefers-reduced-motion: reduce) { .aura *, .scan, .spray, .rings i, .airflow i, .grip ha-icon, svg.hello { animation: none !important; } .world, .world > * { transition: none; } }
`;

// ------------------------------------------------------------------ the card
class IsoRoomCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.path) throw new Error("iso-room-card: 'path' is required, e.g. /local/iso/office");
    this._config = { sun: "sun.sun", asset_version: ISO_VERSION, image_ext: "webp", ...config };
    for (const k of ["lights", "power", "overlays", "info", "chips", "covers", "links", "doors", "switches", "variants", "clocks", "screens", "signs", "visors", "sparkles", "pulses", "sprays", "house"]) this._config[k] = list(config[k]);
    const c = this._config, last = (v, by) => String(v).split(by).pop();
    // what goes without saying: a light's layer and name, the spot of a doorway
    c.lights = c.lights.map((l) => (typeof l === "string" ? { entity: l } : l)).map((l) => {
      const id = last(l.entity, "."), no = id.match(/_(\d+)$/)?.[1];
      return { layer: `light_${id}`, name: no ? `Light ${no}` : id[0].toUpperCase() + id.slice(1).replace(/_/g, " "), ...l };
    });
    c.doors = c.doors.map((d) => ({ region: `door_${last(d.path, "/")}`, ...d }));
    const at = c.house.flatMap((h) => [h.entity, h.grid, h.when?.entity, h.zones, Object.values(h.busy || {}), list(h.bins).map((b) => b.entity), list(h.groups).map((g) => g.lights)]).flat(2);
    this._ids = [...new Set([c.sun, ...at, c.cover?.entity, c.climate?.entity, c.climate?.main, c.notes, ...list(c.all_lights), ...c.switches.flatMap((s) => s.lights || []), ...c.power.flatMap((p) => [p.entity, p.state_entity]),
      ...[c.lights, c.covers, c.overlays, c.info, c.chips, c.variants, c.links, c.doors, c.clocks, c.screens, c.signs, c.sprays].flat().map((x) => x.entity), ...[...c.info, ...c.variants, ...c.doors, ...c.house].map((x) => x.battery)].flat().filter(Boolean))];
    this._stop();
    this._built = this._ready = false;
  }

  getCardSize() { return 9; }

  getGridOptions() { return { columns: "full", min_rows: 6 }; }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (!this._built) return this._build();
    if (old && !this._ids.some((id) => old.states[id] !== hass.states[id])) return;
    if (this._config.notes && old?.states[this._config.notes] !== hass.states[this._config.notes]) this._readNotes();
    this._changed();
  }

  connectedCallback() {
    if (!this._built) return;
    cards.add(this);
    if (!this._ready) return;
    this._canvas.width = this._scene.size[0];
    this._canvas.height = this._scene.size[1];
    this._cur = null;
    this._changed();
    this._startFx();
    const side = this._asked();
    if (side != null && side !== this._sideNow) this._turn();
  }

  // Home Assistant keeps every view you visit: give the big pictures back while this one is off screen
  disconnectedCallback() {
    this._stop();
    if (this._canvas) this._canvas.width = this._canvas.height = 0;
  }

  _stop() {
    cards.delete(this);
    cancelAnimationFrame(this._raf);
    for (const t of this._timers || []) clearInterval(t);
    this._timers = [];
    if (shared) for (const s of Object.values(this._sides || {})) shared.free(Object.values(s.layers));
  }

  // ---------------------------------------------------------------- setup
  _build() {
    this._built = true;
    for (const it of this._config.info) for (const id of list(this._hass.states[it.entity]?.attributes.entity_id)) if (id.startsWith("person.")) this._ids.push(id);   // a group of people: watch each of them
    if (this._config.house.some((h) => h.kind === "people")) this._ids.push(...Object.keys(this._hass.states).filter((id) => id.startsWith("person.")));   // visitors
    this._sides = {};
    this._wish = {};
    this._lit = {};
    this._timers = [];
    this._zoom = { z: 1, x: 0, y: 0 };
    this._fit = null;
    const c = this._config, root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style><ha-card><div class="page">
      <div class="view col"><div class="house"></div><div class="stage"><div class="world"><canvas></canvas><svg class="fx"></svg><svg class="hot"></svg><div class="ui"></div></div>
        <div class="loading">Loading…</div><button class="btn fit"><ha-icon icon="mdi:fit-to-page-outline"></ha-icon>Whole room</button><div class="hud"><div class="toast"></div></div></div></div>
      <div class="side"><h2></h2><div class="bar"></div><button class="more" type="button" title="All controls" aria-label="All controls"></button><div class="panel"></div></div></div><dialog tabindex="-1" autofocus></dialog></ha-card>`;
    const q = (s) => root.querySelector(s);
    this._stage = q(".stage"); this._world = q(".world"); this._canvas = q("canvas"); this._fx = q("svg.fx"); this._hot = q("svg.hot"); this._ui = q(".ui");
    this._bar = q(".bar"); this._panel = q(".panel"); this._toastEl = q(".toast"); this._dialog = q("dialog"); this._card = q("ha-card"); this._view = q(".view"); this._house = q(".house");
    if (c.max_width != null) this._stage.style.setProperty("--iso-max-width", `${c.max_width}px`);
    this._bindStage();
    this._canvas.addEventListener("contextrestored", () => this._changed());   // the browser had to drop the picture (graphics driver restarted, app long in the background): draw it again
    q(".fit").addEventListener("click", () => this._frame(true));
    q(".more").addEventListener("click", () => this._panel.scrollIntoView({ behavior: "smooth", block: "start" }));
    this._buildPanel();
    this._sizes?.disconnect();
    this._sizes = new ResizeObserver(() => requestAnimationFrame(() => this._layout()));
    for (const el of [this._view, this._stage, this._house]) this._sizes.observe(el);
    if (this.isConnected) cards.add(this);
    const key = c.title || c.path, ask = this._asked();
    if (ask != null) memory.set(`side ${key}`, ask);
    const saved = ask == null ? memory.get(`side ${key}`) : String(ask), side = c.turn_path && (saved == null ? c.start_turned : saved === "1") ? 1 : 0;
    const canvas = this._canvas;
    this._show(side).then(() => this._hello(key)).catch((e) => {
      if (canvas !== this._canvas) return;   // set up again meanwhile: that one no longer matters
      q(".loading").textContent = `Couldn't load this room: ${e.message}`;
      console.error("iso-room-card", e);
    });
    if (c.notes) this._readNotes();
  }

  // scene.json and the list of layers of one side. side 0 = path, 1 = turn_path
  async _side(side) {
    if (this._sides[side]) return this._sides[side];
    const c = this._config, path = (side ? c.turn_path : c.path).replace(/\/$/, ""), man = c.manifest && (await versions(c.manifest)), ver = man?.[path.split("/").pop()];
    if (man && !ver) throw new Error(`no picture for ${path.split("/").pop()}`);
    const dir = ver ? `${path}/${ver}` : path, v = ver ? "" : `?v=${encodeURIComponent(c.asset_version)}`;
    const res = await fetch(`${dir}/scene.json${v}`, { cache: "no-cache" });   // tappable spots can move without a new picture
    if (!res.ok) throw new Error(`scene.json ${res.status}`);
    const scene = await res.json(), layers = {};
    for (const n of scene.layers || ["base_day", "base_night", ...c.lights.map((l) => l.layer), ...c.power.map((p) => p.layer)].filter(Boolean)) layers[n] = new Layer(`${dir}/${n}.${c.image_ext}${v}`, scene.boxes?.[n], scene.gain?.[n]);
    return (this._sides[side] = { scene, layers });
  }

  // True once all these layers are on the graphics card; missing ones are fetched, and the picture is brought up to date when they arrive
  _has(names) {
    const p = painter(), canvas = this._canvas, sides = this._sides;
    let ok = true;
    for (const n of names) {
      const l = this._layers[n];
      if (!l || p.has(l)) continue;
      ok = false;
      if (l.busy) continue;
      l.busy = true;
      l.decode().then((bmp) => {
        l.busy = false;
        if (!cards.has(this) || canvas !== this._canvas || !Object.values(sides).some((s) => s.layers === this._layers && s.layers[n] === l)) return bmp.close();
        painter().add(l, bmp);
        this._news ||= setTimeout(() => { this._news = 0; this._changed(); }, 40);   // they come in bunches: one repaint for all
      }).catch((e) => { l.busy = false; if (!l.failed) { l.failed = true; console.warn("iso-room-card", e.message); } });
    }
    return ok;
  }

  async _show(side) {
    const canvas = this._canvas, s = await this._side(side), first = this._night() > 0.5 ? "base_night" : "base_day";
    if (canvas !== this._canvas) return;
    const bmp = painter().has(s.layers[first]) ? null : await s.layers[first].decode();
    if (canvas !== this._canvas) return bmp?.close();
    if (bmp) { s.seen ||= outline(bmp); painter().add(s.layers[first], bmp); }
    if (this._layers && this._layers !== s.layers) painter().free(Object.values(this._layers));
    this._sideNow = side; this._scene = s.scene; this._layers = s.layers;
    if (this._turnEl) this._turnEl.querySelector("span").textContent = this._turnName();
    const [W, H] = s.scene.size;
    this._stage.style.setProperty("--ar", W / H);
    canvas.width = W; canvas.height = H;
    this._seen = s.seen || { box: [0, 0, 1, 1] };
    this._bulbs = []; this._eyes = []; this._own = false; this._fit = null;
    this._layout(false);
    this._dress();
    this._layout(false);
    this.shadowRoot.querySelector(".loading")?.remove();
    this._cur = null;
    this._ready = true;
    this._changed();
    this._startFx();
    this._later(async () => {   // the rest of the files, then the first look of the other side, so nothing has to wait when it is needed
      for (const l of Object.values(s.layers)) await l.load().catch(() => {});
      if (this._config.turn_path && canvas === this._canvas) { const o = await this._side(side ? 0 : 1).catch(() => null); if (o) await o.layers[first]?.load().catch(() => {}); }
    });
  }

  // Everything that lies on the picture: what can be tapped, the live things, the notes
  _dress() {
    const [W, H] = this._scene.size;
    this._dressed = this._fit.w;
    for (const svg of [this._fx, this._hot]) { svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.replaceChildren(); }
    this._ui.replaceChildren();
    this._world.querySelector("svg.hello")?.remove();
    this._buildSpots();
    this._buildFx();
    this._drawPins();
  }

  // Where the picture lies. On a PC the stage has the picture's shape. On a phone the stage is the screen: the picture goes into it as large as it can, its empty margins cut off (but not a button that floats there)
  _layout(again = true) {
    const st = this._stage, sc = this._scene, width = this._card?.clientWidth;
    if (!sc) return;
    const phone = width > 0 && width < 760, [w0, h0] = sc.size, was = this._fit;
    if (phone) { const top = Math.round(this.getBoundingClientRect().top + window.scrollY); if (top >= 0 && top < 260) this._card.style.setProperty("--top", `${top}px`); this._view.className = "view short"; this._house.style.left = this._house.style.top = ""; } else if (width) this._corner();
    const W = st.clientWidth, H = st.clientHeight;
    if (!W || !H) { this._fit ||= { phone: false, area: [0, 0, 400, (400 * h0) / w0], box: [0, 0, 1, 1], w: 400, h: (400 * h0) / w0 }; return; }   // not on screen
    const area = phone ? [4, this._house.offsetHeight + 4, W - 4, H - 4] : [0, 0, W, H];
    let box = [0, 0, 1, 1], w = W;
    if (phone) {
      const into = (b) => Math.min((area[2] - area[0]) / (b[2] - b[0]), ((area[3] - area[1]) / (b[3] - b[1])) * (w0 / h0)), seen = this._seen.box;
      w = into(seen);
      for (let i = 0; i < 4; i++) {
        box = [...seen];
        for (const { at, off = [0, 0], el } of [...this._bulbs, ...this._eyes]) at.forEach((v, j) => {
          const full = j ? (w * h0) / w0 : w, r = el.offsetWidth / 2 + 2, p = (v / sc.size[j]) * full + off[j];
          box[j] = Math.min(box[j], (p - r) / full); box[j + 2] = Math.max(box[j + 2], (p + r) / full);
        });
        w = into(box);
      }
    }
    const h = (w * h0) / w0;
    this._fit = { phone, area, box, w, h };
    this._world.style.width = phone ? `${w}px` : ""; this._world.style.height = phone ? `${h}px` : "";
    if (again && this._ready && Math.abs(w / this._dressed - 1) > 0.12) { this._dress(); this._changed(); }   // another size: buttons held off to the side keep their distance on the screen
    if (was && this._own && was.phone === phone) this._setZoom(this._zoom.z, (this._zoom.x * w) / was.w, (this._zoom.y * w) / was.w); else this._frame();
  }

  // So near that the picture fills the height of a phone; the rest of its width is a sideways drag away
  _near() { const { phone, area, box, h } = this._fit; return phone ? clamp((area[3] - area[1]) / ((box[3] - box[1]) * h), 1, 3) : 1; }

  // The whole picture, or as large as the phone is high (each device remembers which). x: what should be in the middle, as a part of the width
  _frame(glide = false, big = large, x) {
    const { area, box, w } = this._fit, z = big ? this._near() : 1;
    this._own = false;
    this._setZoom(z, (area[0] + area[2]) / 2 - (x ?? (box[0] + box[2]) / 2) * w * z, 0, glide);
  }

  // On a PC the whole-house strip stands in the emptiest corner of the picture. Where it would lie on the house it says less; if that isn't enough either it becomes a line above it, which takes no more than a small part of the height
  _corner() {
    const el = this._house, v = this._view, high = window.innerHeight;
    if (!el.childElementCount || !this._seen?.on) return;
    const how = (c) => { v.className = `view ${c}`; el.style.left = el.style.top = ""; const row = c.startsWith("row"); this._card.style.setProperty("--strip", row ? `${el.offsetHeight}px` : "0px"); return row ? el.offsetHeight : 0; };
    for (const c of ["col up", "col up short"]) { how(c); if (this._stand()) return; }
    if (how("row") > high * 0.13 && how("row short") > high * 0.13) how("row short line");
  }

  // Looks for a corner where the chips cover (almost) nothing of the house, and puts them there
  _stand() {
    const v = this._view, el = this._house, a = v.getBoundingClientRect(), b = this._stage.getBoundingClientRect(), me = el.getBoundingClientRect(), { w, h, on } = this._seen, [w0, h0] = this._scene.size;
    const chips = [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.x - me.x, y: r.y - me.y, w: r.width, h: r.height })), things = [...this._bulbs, ...this._eyes];
    const covers = (x, y, up) => chips.reduce((sum, c) => {   // how much of the house (in squares of the small map), and how many buttons, lie under the chips there
      const top = up ? y + c.y : y + me.height - c.y - c.h, x0 = (x + c.x - 6 - b.x + a.x) / b.width, y0 = (top - 4 - b.y + a.y) / b.height, x1 = x0 + (c.w + 12) / b.width, y1 = y0 + (c.h + 8) / b.height;
      for (let j = Math.max(0, Math.floor(y0 * h)); j < Math.min(h, y1 * h); j++) for (let i = Math.max(0, Math.floor(x0 * w)); i < Math.min(w, x1 * w); i++) sum += on[j * w + i];
      return sum + 40 * things.filter(({ at }) => at[0] / w0 > x0 - 0.02 && at[0] / w0 < x1 + 0.02 && at[1] / h0 > y0 - 0.02 && at[1] / h0 < y1 + 0.02).length;
    }, 0);
    const right = a.width - me.width - 14, low = a.height - me.height - 14;
    if (low < 14) return false;
    const [least, x, y, up] = [[14, low, true], [14, 14, false], [right, 14, false], [right, low, true]].map((p) => [covers(...p), ...p]).reduce((m, p) => (p[0] < m[0] ? p : m));
    if (least > 12) return false;
    v.classList.toggle("up", up);
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    return true;
  }

  _later(fn) { (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => fn(), { timeout: 1500 }); }

  _turnName() { return this._config.sides?.[this._sideNow ? 0 : 1] || "Turn"; }

  // Look at the room from the opposite corner: load that picture first, then fade across
  async _turn() {
    if (this._turning) return;
    this._turning = true;
    const side = this._sideNow ? 0 : 1;
    this._turnEl?.classList.add("busy");
    try {
      const s = await this._side(side);
      await Promise.all(["base_day", "base_night"].map((n) => s.layers[n]?.load()));
      this._world.classList.add("fade");
      await new Promise((r) => setTimeout(r, 190));
      await this._show(side);
      memory.set(`side ${this._config.title || this._config.path}`, side);
    } catch (e) {
      this._toast("Couldn't load the other side");
      console.error("iso-room-card", e);
    }
    this._world.classList.remove("fade");
    this._turnEl?.classList.remove("busy");
    this._turning = false;
  }

  // Live things: the ones in the options plus the ones that come with the picture (scene.fx)
  _extras(kind) { const x = [...this._config[kind], ...list(this._scene.fx?.[kind])]; return kind === "variants" ? x.sort((a, b) => !!a.entity - !!b.entity) : x; }

  // Glows: what the page says about one goes before what the picture says
  _pulses() {
    const own = this._config.pulses, here = list(this._scene?.fx?.pulses), same = (a) => (b) => a.layer === b.layer;
    return [...own.map((p) => ({ ...here.find(same(p)), ...p })), ...here.filter((p) => !own.some(same(p)))];
  }

  _pct([x, y]) { const [W, H] = this._scene.size; return `left:${(x / W) * 100}%;top:${(y / H) * 100}%;`; }

  // What a tap (and holding, and a double tap) does on an element of the picture
  _hook(el, name, tap, hold, twice) { el._act = { el, name, tap, hold, twice }; return el; }

  _buildSpots() {
    const c = this._config, sc = this._scene, pend = sc.pendants || {}, more = (id) => () => this._more(id);
    this._bulbs = []; this._eyes = []; this._marks = []; this._areas = []; this._grips = [];
    const small = [];
    const air = c.climate && (c.climate.anchor || c.climate.entity), vent = air && sc.anchors?.[air], lamps = c.lights.map((l) => pend[l.anchor || l.entity] || sc.anchors?.[l.anchor || l.entity]).filter(Boolean);
    const region = (key, name, tap, hold, twice) => {
      const poly = list(key).map((k) => sc.regions?.[k]).find(Boolean);
      if (!poly) return null;   // not visible from this side: it is still in the list
      const el = svgEl("polygon", { points: poly.map((p) => p.join(",")).join(" ") }, this._hot), xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      svgEl("title", {}, el).textContent = name;
      div("tag", this._ui, esc(name)).style.cssText = this._pct(mid);
      this._areas.push({ act: this._hook(el, name, tap, hold, twice)._act, poly, broad: breadth(poly) });
      return { el, mid, poly, top: poly.reduce((a, p) => (p[1] < a[1] ? p : a)) };
    };
    // a spot in a tap area that no light button covers
    const free = ({ mid, poly }) => {
      const room = (p) => Math.min(1e9, ...lamps.map((b) => Math.hypot(b[0] - p[0], b[1] - p[1])));
      return [mid, ...poly.map((p) => [(p[0] + mid[0]) / 2, (p[1] + mid[1]) / 2])].reduce((a, p) => (room(p) > room(a) ? p : a));
    };
    // where along its lower edge the handle of a shutter sits (cm from the middle): in the middle, unless a button floats over it there at some height, on a phone
    const aside = (s) => {
      const things = [...lamps.map((p) => [p, 14]), ...(vent ? [[pend[air] || vent, 30]] : [])], clear = (o) => Math.min(1, ...things.flatMap(([p, r]) => [0, 0.25, 0.5, 0.75, 1].map((t) => {
        const up = s.h / 2 - lerp(s.rest, s.h, t) + s.rail / 2, d = [0, 1].map((i) => (s.c[i] + s.v[i] * up + s.u[i] * o - p[i]) * 0.21);
        return Math.hypot(d[0] / (r + 20), d[1] / 24);
      })));
      return [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36].map((f) => f * (s.w || 0)).reduce((a, o) => (clear(o) - Math.abs(o) / 900 > clear(a) - Math.abs(a) / 900 + 0.001 ? o : a));
    };
    for (const lk of c.links) {
      const r = sc.links?.[lk.room];
      if (!r) continue;
      const el = svgEl("polygon", { points: r.poly.map((p) => p.join(",")).join(" "), class: "room" }, this._hot);
      svgEl("title", {}, el).textContent = lk.name || lk.room;
      this._areas.push({ act: this._hook(el, lk.name || lk.room, () => this._go(lk.path, lk.side))._act, poly: r.poly, broad: breadth(r.poly) });
      if (lk.name) div(`tag ${c.room_labels === false ? "" : "keep"}`, this._ui, esc(lk.name)).style.cssText = this._pct(r.label);
    }
    const empty = (r, id) => this._mark("nobat", '<ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon>', free(r), (el) => el.classList.toggle("on", this._charge(id) <= 5));
    for (const d of c.doors) {
      const r = region(d.region, d.name, () => this._go(d.path, d.side), d.entity && more(d.entity), d.entity && more(d.entity));
      if (r && d.battery) empty(r, d.entity);
    }
    if (c.turn_path) region("turn", this._turnName(), () => this._turn());
    for (const cv of [...list(c.cover), ...c.covers]) {
      const name = cv.name || "Blind", s = this._placeable(cv.entity) && this._shutter(cv.layer_prefix), r = region(cv.region || cv.entity, name, more(cv.entity), s ? null : (p) => this._askCover(cv, p));
      if (!s) continue;
      const el = div("grip", this._ui, '<ha-icon icon="mdi:unfold-more-horizontal"></ha-icon><b></b>'), grip = { el, s, off: aside(s), id: cv.entity, prefix: cv.layer_prefix };
      el.title = `${name}: drag up or down`;
      this._hook(el, name, () => (this._moving(cv.entity) ? this._halt(cv.entity) : this._more(cv.entity)))._act.grip = grip;
      if (r) r.el._act.grip = grip;
      this._grips.push(grip);
      this._putGrip(grip, this._position(cv.entity));
      this._marks.push(() => {
        const st = this._st(cv.entity)?.state, moving = this._moving(cv.entity);
        el.classList.toggle("off", GONE.includes(st) && st !== "unknown");
        if (el.classList.toggle("moving", moving) !== grip.moving) { grip.moving = moving; el.firstChild.setAttribute("icon", moving ? "mdi:stop" : "mdi:unfold-more-horizontal"); }
        el.querySelector("b").textContent = this._openness(cv.entity);
      });
    }
    for (const p of c.power) if (p.region) region(p.region, p.name || p.entity, () => (p.entity ? this._more(p.entity) : this._toast(`${p.name || "This"} isn't in Home Assistant yet`)), p.entity && ((at) => this._askSwitch(p, at)));
    for (const it of c.info) {
      const [tap, hold] = this._does(it), r = region(it.region || it.entity, it.name || it.entity, tap, hold);
      if (r && it.kind === "media") this._mark("rings", "<i></i><i></i><i></i>", r.mid, (el) => el.classList.toggle("on", this._st(it.entity)?.state === "playing"));
      if (r && it.kind === "status") this._mark("dot", "", [r.top[0], r.top[1] - 12], (el) => { const s = this._st(it.entity)?.state; el.style.color = GONE.includes(s) ? "#999" : [...ACTIVE, "connected", "online", "ok"].includes(s) ? "#4cd964" : "#ff453a"; });
      if (r && (it.button ?? it.entity?.startsWith("camera."))) small.push({ it, r, tap, hold });
      if (r && it.battery) empty(r, it.entity);
    }
    for (const p of c.pulses) if (p.region) region(p.region, p.name || "Glow", () => this._glow(p, true));
    const walls = c.switches.length || !c.lights.length ? c.switches : Object.keys(sc.regions || {}).filter((k) => k.startsWith("switch")).map((k) => ({ region: k }));   // light switches on the wall: this room's lights
    for (const s of walls) {
      const ids = () => (s.lights ? list(s.lights) : this._roomLights()), r = region(s.region, s.name || "Light switch", () => this._switch(ids(), s.name));
      if (r && this._elsewhere(ids())) this._mark("dot lamp", "", [r.top[0], r.top[1] - 12], (el) => el.classList.toggle("on", this._anyOn(ids())));
    }

    // Light buttons above the lamps, a dashed line down to each fitting
    for (const l of c.lights) {
      const key = l.anchor || l.entity, base = sc.anchors?.[key];
      if (!base) continue;
      const at = pend[key] || base, dots = (sc.fixtures?.[key] || (pend[key] ? [base] : [])).map((f) => {
        svgEl("line", { class: "tether", x1: at[0], y1: at[1], x2: f[0], y2: f[1] }, this._fx);
        const d = div("fixture", this._ui); d.style.cssText = this._pct(f); return d;
      });
      const el = div("bulb", this._ui, `<ha-icon icon="${esc(l.icon || "mdi:lightbulb")}"></ha-icon>`);
      el.style.cssText = this._pct(at);
      el.title = l.name || l.entity;
      this._hook(el, l.name || l.entity, () => this._toggleLight(l.entity), more(l.entity));
      this._bulbs.push({ l, el, dots, at });
    }

    // Air conditioning at its vent
    if (vent) {
      const at = pend[air] || vent;
      if (pend[air]) svgEl("line", { class: "tether", x1: at[0], y1: at[1], x2: vent[0], y2: vent[1] }, this._fx);
      this._mark("airflow", "<i></i><i></i><i></i>", vent, (el) => { const f = this._airflow(); el.classList.toggle("on", !!f); el.style.setProperty("--flow", f || ""); });
      const el = this._mark("spot", "–", at, (e) => { e.textContent = this._climateText(); });
      this._hook(el, c.climate.name || "Air conditioning", more(c.climate.entity));
    }

    // The way to a place that is not in this picture (the garden, from a floor): a button on the empty ground where it lies
    for (const lk of c.links) {
      if (!lk.at || sc.links?.[lk.room]) continue;
      const name = lk.name || lk.room, at = lk.at.map((v, i) => v * sc.size[i]), el = div("bulb way", this._ui, `<ha-icon icon="${esc(lk.icon || "mdi:tree")}"></ha-icon>`);
      el.style.cssText = this._pct(at);
      el.title = name;
      div("tag under", this._ui, esc(name)).style.cssText = this._pct(at);
      this._hook(el, name, () => this._go(lk.path, lk.side));
      this._eyes.push({ el, at });
    }

    // What is too small to hit (a camera on the wall) gets a button of its own, held off to the side where it covers least, a dashed line back to the thing
    const k = this._fit.w / sc.size[0], far = 42;
    for (const { it, r, tap, hold } of small) {
      const at = r.mid, near = [...this._bulbs, ...this._eyes].map((b) => b.at.map((v, i) => v + (b.off?.[i] || 0) / k));
      const cost = (d) => {
        const q = at.map((v, i) => v + d[i] / k), px = (p) => Math.hypot(p[0] - q[0], p[1] - q[1]) * k;
        return (q.some((v, i) => v * k < 18 || (sc.size[i] - v) * k < 18) ? 999 : 0) + near.reduce((n, p) => n + 9 * Math.max(0, 34 - px(p)) + 0.3 * Math.max(0, 62 - px(p)), 0) + (vent ? 9 * Math.max(0, 48 - px(pend[air] || vent)) : 0)
          + this._areas.reduce((n, a) => n + (a.act === r.el._act ? 0 : (Math.max(0, 14 - apart(q, a.poly) * k) * 4) / (a.broad * k + 4)), 0);
      };
      const off = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6 - Math.PI / 2).map((a) => [far * Math.cos(a), far * Math.sin(a)]).reduce((a, d) => (cost(d) < cost(a) - 0.01 ? d : a));
      const el = this._mark("bulb look", `<ha-icon icon="${esc(it.icon || "mdi:cctv")}"></ha-icon>`, at, (e) => e.classList.toggle("gone", GONE.includes(this._st(it.entity)?.state)));
      for (const [n, v] of [["dx", `${off[0].toFixed(1)}px`], ["dy", `${off[1].toFixed(1)}px`], ["far", `${far}px`], ["turn", `${Math.atan2(-off[1], -off[0]).toFixed(3)}rad`]]) el.style.setProperty(`--${n}`, v);
      div("fixture", this._ui).style.cssText = this._pct(at);
      el.title = it.name || it.entity;
      this._hook(el, it.name || it.entity, tap, hold);
      this._eyes.push({ el, at, off });
    }
  }

  // ---------------------------------------------------------------- blinds and shutters
  // 100 = open, 0 = closed
  _position(id) { const s = this._st(id); return s?.attributes.current_position ?? (s?.state === "closed" ? 0 : 100); }

  _openness(id) { const p = Math.round(this._position(id)); return p >= 100 ? "Open" : p <= 0 ? "Closed" : `${p}% open`; }

  _placeable(id) { return !!((this._st(id)?.attributes.supported_features ?? 4) & 4); }   // some only know up, down and stop

  _moving(id) { const w = this._wish[id]; return ["opening", "closing"].includes(this._hass.states[id]?.state) || (!!w && !w.live); }

  // done = false: only show it, while the finger is still moving
  _place(id, pos, done = true) {
    if (!done) return this._wishFor(id, { attributes: { current_position: pos }, live: true }, 8000);
    this._wishFor(id, { state: pos > 0 ? "open" : "closed", attributes: { current_position: pos } }, 40000);
    this._call("cover", "set_cover_position", id, { position: pos });
  }

  _halt(id) { delete this._wish[id]; this._changed(); this._call("cover", "stop_cover", id); }

  // The measurements of a shutter in this picture, or nothing when it can't be seen from this side
  _shutter(prefix) { const s = prefix && list(this._scene.fx?.shutters).find((x) => x.prefix === prefix), p = s && this._scene.planes?.[s.plane]; return p ? { slat: 4, rail: 6, rest: 0, ...s, ...p } : null; }

  _down(s, pos) { return s.h - ((s.h - s.rest) * clamp(pos, 0, 100)) / 100; }   // how much of it hangs down, in cm

  _putGrip({ el, s, off }, pos) {
    const up = s.h / 2 - this._down(s, pos) + s.rail / 2;
    el.style.cssText = this._pct([0, 1].map((i) => s.c[i] + s.v[i] * up + s.u[i] * off));
  }

  _mark(cls, html, at, update) {
    const el = div(cls, this._ui, html);
    el.style.cssText = this._pct(at);
    this._marks.push(() => update(el));
    return el;
  }

  // ---------------------------------------------------------------- the list of controls
  _buildPanel() {
    const c = this._config, bar = this._bar, panel = this._panel, button = (cls, icon, label, title, fn) => {
      const b = document.createElement("button");
      b.className = `btn ${cls}`; b.type = "button"; b.title = title;
      b.innerHTML = `<ha-icon icon="${icon}"></ha-icon><span>${label}</span>`;
      b.addEventListener("click", fn);
      bar.appendChild(b);
      return b;
    };
    this._tiles = [];
    bar.replaceChildren(); panel.replaceChildren();
    if (c.turn_path) this._turnEl = button("turn", "mdi:rotate-3d-variant", esc(this._turnName()), c.sides ? "Go to the other side" : "See the room from the other side", () => this._turn());
    if (c.all_lights) {
      const b = button("", "mdi:lightbulb-group", "All lights", "Every light in this room", () => this._switch(this._roomLights()));
      this._tiles.push(() => b.classList.toggle("on", this._anyOn(this._roomLights())));
    }
    this._bigEl = button("big", "mdi:magnify-plus-outline", "Bigger", "Fill the height of the screen", () => { large = !(this._zoom.z > 1.01); memory.set("big", large ? 1 : 0); this._frame(true); });
    if (c.notes) this._noteEl = button("", "mdi:note-plus-outline", "Note", "Write a note about a spot in the room", () => this._noteMode(!this._noting));
    this._hintEl = button("", "mdi:gesture-tap", '<span class="long">What can I tap?</span><span class="short">Help</span>', "Show everything that can be tapped", () => this._hint());
    bar.classList.toggle("odd", bar.childElementCount % 2 === 0);   // "Bigger" is for phones only
    this.shadowRoot.querySelector("h2").textContent = c.title || "";
    const section = (title, cls = "") => {
      if (title) { const h = document.createElement("h3"); h.textContent = title; panel.appendChild(h); }
      return div(`grid ${cls}`, panel);
    };
    const lights = c.lights.filter((l) => l.list !== false);
    if (lights.length) {
      const g = section("Lights");
      if (c.all_lights && lights.length > 1) this._lightTile(g, { name: "All lights", icon: "mdi:lightbulb-group" }, () => this._roomLights(), "wide");
      for (const l of lights) this._lightTile(g, l, () => [l.entity]);
    }
    const covers = [...list(c.cover), ...c.covers];
    if (covers.length) {
      const metal = (cv) => this._st(cv.entity)?.attributes.device_class === "shutter", g = section(covers.every(metal) ? "Shutters" : "Blinds");
      for (const cv of covers) {
        const id = cv.entity, placeable = this._placeable(id), icons = metal(cv) ? ["mdi:window-shutter", "mdi:window-shutter-open"] : ["mdi:roller-shade-closed", "mdi:roller-shade"];
        const t = this._tile(g, { icon: icons[1], name: cv.name || "Blind", cls: "wide", tap: () => this._more(id), get: () => this._position(id) / 100, set: placeable && ((v, done) => this._place(id, done ? Math.round(v * 100) : v * 100, done)) });
        this._mini(t, "mdi:arrow-up", "Open", () => (placeable ? this._place(id, 100) : this._call("cover", "open_cover", id)));
        if (!placeable) this._mini(t, "mdi:stop", "Stop", () => this._call("cover", "stop_cover", id));
        this._mini(t, "mdi:arrow-down", "Close", () => (placeable ? this._place(id, 0) : this._call("cover", "close_cover", id)));
        this._tiles.push(() => {
          const s = this._st(id), p = this._position(id);
          t.querySelector("ha-icon").setAttribute("icon", icons[p > 0 ? 1 : 0]);
          this._fill(t, p > 0, p / 100, null, s?.state === "unavailable" ? "offline" : !placeable && s?.state === "unknown" ? "" : this._openness(id));
        });
      }
    }
    const rest = [];
    if (c.climate) rest.push([{ icon: "mdi:thermometer", name: c.climate.name || "Air conditioning", tap: () => this._more(c.climate.entity) }, (t) => this._fill(t, !!this._airflow(), 0, null, this._climateText())]);
    for (const it of c.info) if (it.list !== false) rest.push(this._infoTile(it));
    for (const p of c.power) if (p.entity) rest.push([{ icon: p.icon || "mdi:power", name: p.name || p.entity, tap: () => this._more(p.entity), hold: () => this._askSwitch(p) },
      (t) => { const s = this._st(p.state_entity || p.entity)?.state; this._fill(t, ACTIVE.includes(s), 0, null, GONE.includes(s) ? "offline" : ACTIVE.includes(s) ? "On" : "Off"); }]);
    for (const ch of c.chips) rest.push([{ icon: ch.icon || "mdi:information-outline", name: ch.name || ch.entity, tap: () => this._more(ch.entity) }, (t) => this._fill(t, false, 0, null, this._reading(ch))]);
    for (const p of c.pulses) if (p.name) rest.push([{ icon: p.icon || "mdi:creation", name: p.name, tap: () => { this._stage.scrollIntoView({ block: this._fit?.phone ? "start" : "nearest", behavior: "smooth" }); this._glow(p, true); } },
      (t) => { const on = !!this._glowing(p); this._fill(t, on, 0, [255, 212, 116], list(p.words)[on ? 1 : 0] || ""); }]);
    if (rest.length) {
      const g = section("Also here");
      for (const [o, update] of rest) { const t = this._tile(g, o); this._tiles.push(() => update(t)); }
    }
    const rooms = [...c.links, ...c.doors.filter((d, i) => c.doors.findIndex((e) => e.path === d.path && e.side === d.side) === i)];
    if (rooms.length && c.room_list !== false) {
      const g = section(c.links.length > 2 ? "Rooms" : "Next door", "rooms");
      for (const r of rooms) {
        const t = this._tile(g, { icon: r.icon || (c.links.length > 2 ? "mdi:door" : "mdi:door-open"), name: r.name || r.room, tap: () => this._go(r.path, r.side) });
        if (r.entity) this._tiles.push(() => { const on = list(r.entity).some((id) => this._st(id)?.state === "on"); this._fill(t, on, 0, WARM, on ? "Light on" : ""); });
      }
    }
    panel.querySelectorAll(".grid:empty").forEach((g) => g.remove());
    this._buildHouse();
  }

  // ---------------------------------------------------------------- the whole house at a glance
  _buildHouse() {
    this._house.replaceChildren();
    for (const it of this._config.house) {
      if (it.kind === "people") { this._people(it); continue; }
      const el = document.createElement("button");
      el.type = "button"; el.className = "chip";
      this._house.appendChild(el);
      let was, stop, held;
      this._tiles.push(() => {
        const r = this._chip(it);
        if (was === (was = JSON.stringify(r))) return;
        el.classList.toggle("none", !r);
        if (!r) return;
        for (const k of ["on", "lit", "warn"]) el.classList.toggle(k, !!r[k]);
        el.innerHTML = `${list(r.icon).map((i) => `<ha-icon icon="${esc(i.icon || i)}"${i.color ? ` style="color:${esc(i.color)}"` : ""}></ha-icon>`).join("")}<span class="s">${esc(r.short)}</span><span class="l">${esc(r.long)}</span>`;
        el.style.setProperty("--c", r.color || "");
        el.title = r.long;
        el.setAttribute("aria-label", r.long);
      });
      const more = () => this._more(it.kind === "power" && !(parseFloat(this._st(it.entity)?.state) >= 30) ? it.grid : list(it.entity || it.bins?.[0].entity)[0]);
      el.addEventListener("pointerdown", (e) => { held = false; if (!e.button) stop = after(550, () => { held = true; liftQuietly(true); this._haptic("medium"); more(); }); });
      for (const n of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(n, () => stop?.());
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      el.addEventListener("click", () => {
        if (held) { held = false; return; }
        this._haptic();
        if (it.path) return this._go(it.path, it.side);
        if (it.kind === "lights") return this._askLights(it);
        if (it.kind === "bins") return this._toast(this._chip(it).say);
        if (it.tap === "run") { this._call("script", "turn_on", it.entity); return this._toast(it.said || it.name); }
        if (it.tap !== "toggle") return more();
        const on = list(it.entity).some((id) => this._st(id)?.state === "on");
        this._does(it)[0]();
        this._toast(`${it.said || it.name}: ${on ? "off" : "on"}`);
      });
    }
  }

  // Who is home: the people of the house, and visitors while they are here
  _people(it) {
    const row = div("who", this._house);
    let was;
    this._tiles.push(() => {
      const person = (id) => id.startsWith("person."), own = list(this._st(it.entity)?.attributes.entity_id).filter(person), here = (id) => this._st(id)?.state === "home";
      const all = [...own, ...Object.keys(this._hass.states).filter((id) => person(id) && !own.includes(id) && here(id))].map((id) => ({ id, name: this._st(id)?.attributes.friendly_name || id.slice(7), pic: this._st(id)?.attributes.entity_picture, home: here(id), busy: this._st(it.busy?.[id])?.state === "Busy" }));
      if (was === (was = JSON.stringify(all))) return;
      row.classList.toggle("none", !all.length);
      row.replaceChildren(...all.sort((a, b) => b.home - a.home).map((p) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = `${p.home ? "home" : ""} ${p.busy ? "busy" : ""}`; b.title = `${p.name}: ${p.home ? "home" : "out"}${p.busy ? ", busy" : ""}`;
        b.setAttribute("aria-label", b.title);
        b.textContent = p.name[0].toUpperCase();
        if (p.pic) { const img = new Image(); img.alt = ""; img.draggable = false; img.onerror = () => img.remove(); img.src = p.pic; b.appendChild(img); }
        b.addEventListener("click", () => { this._haptic(); this._more(p.id); });
        return b;
      }));
    });
  }

  // What a chip says now: {icon, short (phone), long (PC), on, lit, warn, color}. Nothing: it stays away
  _chip(it) {
    const ids = list(it.entity), s = this._st(ids.find((id) => this._st(id)?.state === "on") || ids[0]), v = s?.state, a = s?.attributes || {}, w = it.when, on = ACTIVE.includes(v);
    if (w) { const x = this._st(w.entity || it.entity)?.state; if (GONE.includes(x) || (w.not != null ? list(w.not).includes(x) : !list(w.state ?? "on").includes(x))) return null; }
    if (it.battery && this._charge(it.entity) <= 5) return null;
    if (it.kind === "lights") {
      const lit = it.groups.flatMap((g) => g.lights).filter((id) => this._st(id)?.state === "on").length, empty = it.home && this._st(it.home)?.state === "not_home";
      return { icon: lit ? "mdi:lightbulb-on" : "mdi:lightbulb-outline", short: lit ? `${lit} on` : "Off", long: lit ? `${lit} light${lit > 1 ? "s" : ""} on` : "All lights off", on: !!lit, warn: !!lit && empty };
    }
    if (it.kind === "weather") { const t = a.temperature == null ? "" : `${Math.round(a.temperature)}°`; return GONE.includes(v) ? null : { icon: SKY[v] || "mdi:thermometer", short: t, long: `${t} outside · ${this._words({ state: v.replace("partlycloudy", "partly cloudy").replace("clear-night", "clear"), attributes: {} }).toLowerCase()}` }; }
    if (it.kind === "climate") {
      const t = list(it.zones).map((z) => this._st(z)?.attributes.current_temperature).filter((x) => x != null), inside = t.length ? `${Math.round(t.reduce((n, x) => n + x, 0) / t.length)}°` : "", run = !GONE.includes(v) && v !== "off", act = run ? a.hvac_action || v : "", to = a.temperature != null ? `${a.temperature}°` : "";
      const how = /cool/.test(act) && !/heat/.test(act) ? ["mdi:snowflake", "cooling", "#5ac8fa"] : /heat/.test(act) && !/cool/.test(act) ? ["mdi:fire", "heating", "#ff9a3c"] : ["mdi:fan", "air on", "#d0d6e0"];
      return { icon: run ? how[0] : "mdi:home-thermometer-outline", short: run && to ? `${inside} → ${to}` : inside || "Off", long: [inside && `${inside} inside`, run ? (to ? `${how[1]}${how[1] === "air on" ? "," : ""} to ${to}` : how[1]) : "air off"].filter(Boolean).join(" · "), on: run, color: how[2] };
    }
    if (it.kind === "power") {
      const sun = parseFloat(v), net = parseFloat(this._st(it.grid)?.state), day = sun >= 30, flow = isNaN(net) || Math.abs(net) < 30 ? "" : `${watts(net)} ${net > 0 ? "to" : "from"} the grid`;
      return isNaN(sun) && !flow ? null : { icon: day ? "mdi:solar-power-variant" : "mdi:transmission-tower", short: watts(day ? sun : net || 0), long: [day && `${watts(sun)} from the sun`, flow].filter(Boolean).join(" · ") || "No solar power", on: day, color: "#ffd54a" };
    }
    if (it.kind === "bins") {
      const day = (b) => { const t = this._st(b.entity)?.attributes.start_time; return t ? new Date(String(t).replace(" ", "T")).setHours(0, 0, 0, 0) : NaN; }, all = it.bins.filter((b) => day(b)), first = Math.min(...all.map(day)), due = all.filter((b) => day(b) === first);
      if (!due.length) return null;
      const say = this._day(this._st(due[0].entity)), soon = ["Today", "Tomorrow"].includes(say), all3 = it.bins.map((b) => `${b.name}: ${this._day(this._st(b.entity))}`).join(" · ");
      return { icon: due.map((b) => ({ icon: b.icon || "mdi:trash-can", color: b.color })), short: soon || first - Date.now() > 6048e5 ? say : new Date(first).toLocaleDateString(this._hass.locale?.language, { weekday: "short" }), long: `${due.map((b) => b.name).join(" + ")}: ${say}`, lit: soon, on: soon, say: all3 };
    }
    if (it.kind === "playing") {
      const on = list(it.entity).filter((id) => this._st(id)?.state === "playing"), name = (id) => it.names?.[id] || this._st(id).attributes.friendly_name;
      return on.length ? { icon: "mdi:music", short: on.length > 1 ? `${on.length} rooms` : name(on[0]), long: on.length > 1 ? `Playing in ${on.length} rooms` : [name(on[0]), this._st(on[0]).attributes.media_title].filter(Boolean).join(": "), on: true, color: "#8fd3ff" } : null;
    }
    if (GONE.includes(v) && !w) return null;
    const [hours, mins] = String((it.left && a[it.left]) || "0:0").split(":").map(Number), left = hours + mins > 0 && [hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(" "), word = left || (Array.isArray(it.words) ? it.words[on ? 1 : 0] : it.words?.[v]);
    return { icon: it.icon || "mdi:information-outline", short: it.short ?? word ?? (w ? it.name : ""), long: word ? `${it.name}: ${left ? `${left} left` : word.toLowerCase()}` : it.name, on: on || list(it.lights_up).includes(v), lit: on && it.tap === "toggle", warn: it.warn };
  }

  // What a tap and holding do for an entry of `info`
  _does(it) {
    const more = () => this._more(it.entity), flip = () => { const ids = list(it.entity), on = ids.some((id) => this._st(id)?.state === "on"); for (const id of ids) this._wishFor(id, { state: on ? "off" : "on" }); this._call("homeassistant", on ? "turn_off" : "turn_on", it.entity); };
    if (it.path) return [() => this._go(it.path), it.entity ? more : null];
    return it.tap === "toggle" ? [flip, more] : [more, it.hold === "toggle" ? (p) => this._askSwitch(it, p) : null];
  }

  _infoTile(it) {
    const media = it.entity?.startsWith("media_player."), icon = it.icon || (media ? (it.region === "tv" ? "mdi:television" : "mdi:speaker") : it.path ? "mdi:thermostat" : "mdi:information-outline");
    return [{ icon, name: it.name || it.entity, tap: this._does(it)[0], hold: this._does(it)[1] }, (t) => {
      const s = this._st(it.entity), a = s?.attributes || {}, on = ACTIVE.includes(s?.state);
      let text = GONE.includes(s?.state) ? "offline" : media ? (["playing", "paused"].includes(s.state) ? [a.media_title, a.media_artist].filter(Boolean).join(" · ") || a.app_name || "Playing" : on ? a.app_name || "On" : "Off") : this._words(s);
      if (it.kind === "days") text = this._day(s);
      if (it.path && !media) text = a.current_temperature != null ? `${a.current_temperature}°` : text;
      if (it.words && !GONE.includes(s?.state)) text = it.words[on ? 1 : 0];
      const left = this._charge(it.entity), flat = left <= 5;
      if (flat) text = "Battery empty"; else if (left <= 30) text += " · battery low";     // one sensor went from 30 to 5 % within a week
      if (it.battery) { t.classList.toggle("flat", flat); t.querySelector("ha-icon").setAttribute("icon", flat ? "mdi:battery-alert-variant-outline" : icon); }
      this._fill(t, it.kind === "days" ? text === "Today" || text === "Tomorrow" : on && !flat, 0, null, text);
      if (!media) return;
      const play = ["playing", "paused"].includes(s?.state);
      t._play = t._play || this._mini(t, "mdi:pause", "Play or pause", () => this._call("media_player", "media_play_pause", it.entity));
      t._play.style.display = play ? "" : "none";
      t._play.firstChild.setAttribute("icon", s?.state === "playing" ? "mdi:pause" : "mdi:play");
    }];
  }

  // How full the battery of a sensor is, in percent (100 when nobody says)
  _charge(id) {
    const c = this._config, b = [...c.info, ...c.variants, ...c.doors, ...c.house].find((it) => it.battery && it.entity === id)?.battery, v = b ? parseFloat(this._st(b)?.state) : NaN;
    return isNaN(v) ? 100 : v;
  }

  // The next event of a calendar (or a sensor that counts days) in words
  _day(s) {
    const at = s?.attributes.start_time && new Date(String(s.attributes.start_time).replace(" ", "T"));
    const d = at ? Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5) : parseInt(s?.state, 10);
    if (isNaN(d)) return "–";
    return d < 1 ? "Today" : d === 1 ? "Tomorrow" : !at ? `In ${d} days` : at.toLocaleDateString(this._hass.locale?.language, d < 7 ? { weekday: "long" } : { day: "numeric", month: "short" });
  }

  _words(s) {
    const v = s?.state, dc = s?.attributes.device_class, u = s?.attributes.unit_of_measurement, people = list(s?.attributes.entity_id).filter((id) => id.startsWith("person."));
    if (people.length) return people.filter((id) => this._st(id)?.state === "home").map((id) => this._st(id).attributes.friendly_name).join(", ") || "Nobody";
    if (u === "W" && Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)} kW`;
    if (u === "GiB" && v >= 1024) return `${(v / 1024).toFixed(1)} TiB`;
    if (["door", "window", "opening", "garage_door"].includes(dc)) return v === "on" ? "Open" : "Closed";
    if (["motion", "occupancy"].includes(dc)) return v === "on" ? "Movement" : "Nobody";
    if (u) return `${isNaN(parseFloat(v)) ? v : Math.round(parseFloat(v) * 10) / 10}${u.startsWith("%") || u.startsWith("°") ? "" : " "}${u}`;
    return v ? v[0].toUpperCase() + v.slice(1).replace(/_/g, " ") : "";
  }

  _reading(ch) {
    const s = this._st(ch.entity);
    let v = s ? (ch.attribute ? s.attributes[ch.attribute] : s.state) : null;
    if (v == null || GONE.includes(v)) return "–";
    if (ch.decimals != null && !isNaN(parseFloat(v))) v = parseFloat(v).toFixed(ch.decimals);
    const unit = ch.unit ?? (ch.attribute ? "" : s.attributes.unit_of_measurement || "");
    return `${v}${unit && !unit.startsWith("%") ? " " : ""}${unit}`;
  }

  // The room's own unit, or its zone of the whole-house one (`main`): a zone only blows while that one runs
  _climate() {
    const c = this._config.climate, s = this._st(c?.entity), m = (c?.main && this._st(c.main)) || s;
    return { s, m, on: !!s && ![s.state, m.state].some((v) => v === "off" || GONE.includes(v)) };
  }

  _climateText() {
    const { s, m, on } = this._climate(), a = s?.attributes || {}, to = a.temperature ?? m?.attributes.temperature;
    if (GONE.includes(s?.state)) return "offline";
    return `${a.current_temperature != null ? `${Math.round(a.current_temperature * 10) / 10}°` : "–"}${!on ? " · off" : to != null ? ` → ${to}°` : ""}`;
  }

  _airflow() {
    const { m, on } = this._climate(), act = on ? m.attributes.hvac_action || m.state : "";
    return /heating|^heat$/.test(act) ? "#ff9a3c" : /cool/.test(act) ? "#5ac8fa" : /heat|fan|dry/.test(act) ? "#d0d6e0" : null;
  }

  // One row of the list. get/set: it is also a slider (drag sideways); set(value 0..1, done)
  _tile(parent, { icon, name, cls = "", tap, hold, get, set }) {
    const t = div(`tile ${cls} ${set ? "slide" : ""}`, parent, `<div class="fill"></div><ha-icon icon="${esc(icon)}"></ha-icon><div class="n"><b>${esc(name)}</b><small></small></div>`);
    t.tabIndex = 0;
    t.setAttribute("role", set ? "slider" : "button");
    t.setAttribute("aria-label", name);
    let p = null;
    const end = () => { p?.stop?.(); t.classList.remove("pressed", "drag"); p = null; };
    t.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || e.composedPath().some((x) => x.classList?.contains("mini"))) return;
      p = { x: e.clientX, y: e.clientY, from: get?.() || 0, w: t.getBoundingClientRect().width, id: e.pointerId };
      t.classList.add("pressed");
      if (hold) p.stop = after(550, () => { p.held = true; liftQuietly(true); t.classList.remove("pressed"); hold(); });
    });
    t.addEventListener("pointermove", (e) => {
      if (!p || p.held || e.pointerId !== p.id) return;
      const dx = e.clientX - p.x;
      if (!p.drag && Math.hypot(dx, e.clientY - p.y) > 9) {
        p.stop?.();
        if (!set || Math.abs(dx) < Math.abs(e.clientY - p.y)) return end();
        p.drag = true; p.x = e.clientX; p.sent = Date.now();
        t.setPointerCapture?.(e.pointerId);
        t.classList.add("drag");
        return;
      }
      if (!p.drag) return;
      p.value = clamp(p.from + (e.clientX - p.x) / p.w, 0, 1);
      set(p.value, false, Date.now() - p.sent > 400 && (p.sent = Date.now()));
    });
    t.addEventListener("pointerup", () => {
      if (!p) return;
      const { drag, held, value } = p;
      end();
      if (drag) { if (value != null) set(value, true); } else if (!held) { this._haptic(); tap?.(); }
    });
    t.addEventListener("pointercancel", end);
    t.addEventListener("pointerleave", () => { if (p && !p.drag) end(); });
    t.addEventListener("contextmenu", (e) => e.preventDefault());
    t.addEventListener("keydown", (e) => {
      if (e.target !== t) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap?.(); }
      const step = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key];
      if (step && set) { e.preventDefault(); set(clamp((get() || 0) + step, 0, 1), true); }
    });
    return t;
  }

  _mini(tile, icon, label, fn) {
    const b = document.createElement("button");
    b.className = "mini"; b.type = "button"; b.title = label;
    b.innerHTML = `<ha-icon icon="${icon}"></ha-icon>`;
    b.addEventListener("click", (e) => { e.stopPropagation(); this._haptic(); fn(); });
    tile.appendChild(b);
    return b;
  }

  _fill(t, on, k, rgb, text) {
    t.classList.toggle("on", !!on);
    t.classList.toggle("gone", text === "offline");
    t.style.setProperty("--f", k || 0);
    if (rgb) t.style.setProperty("--c", rgb.join(","));
    const small = t.querySelector("small");
    small.textContent = text;
    small.style.display = text ? "" : "none";
    if (t.getAttribute("role") === "slider") { t.setAttribute("aria-valuenow", Math.round((k || 0) * 100)); t.setAttribute("aria-valuetext", text); }
  }

  _lightTile(g, l, ids, cls = "") {
    const read = () => {
      const on = ids().map((id) => this._st(id)).filter((s) => s?.state === "on");
      return { on, k: on.length ? on.reduce((a, s) => a + (s.attributes.brightness ?? 255), 0) / on.length / 255 : 0, rgb: lampColor(on[0]) };
    };
    const dim = (v, done, send) => {
      const pct = Math.round(v * 100);
      for (const id of ids()) this._wishFor(id, pct ? { state: "on", attributes: { brightness: (pct / 100) * 255 } } : { state: "off" }, done ? 2500 : 6000);
      if (done || (send && pct)) this._call("light", pct ? "turn_on" : "turn_off", this._targets(ids()), pct ? { brightness_pct: pct } : {});
    };
    const t = this._tile(g, { icon: l.icon || "mdi:lightbulb", name: l.name || l.entity, cls, tap: () => (ids().length > 1 ? this._switch(ids()) : this._toggleLight(l.entity)), hold: () => this._more(l.entity || list(this._config.all_lights)[0]), get: () => read().k, set: ids().some((id) => String(this._st(id)?.attributes.supported_color_modes) !== "onoff") ? dim : null });
    this._tiles.push(() => {
      const { on, k, rgb } = read(), gone = ids().every((id) => GONE.includes(this._st(id)?.state));
      this._fill(t, on.length, k, rgb, gone ? "offline" : !on.length ? "Off" : t.classList.contains("slide") ? `${Math.max(1, Math.round(k * 100))}%` : "On");
    });
  }

  // ---------------------------------------------------------------- live things drawn on flat spots in the room
  _plane(name) {
    const p = this._scene.planes?.[name];
    if (!p) return null;
    return svgEl("g", { transform: `matrix(${p.u[0]} ${p.u[1]} ${-p.v[0]} ${-p.v[1]} ${p.c[0]} ${p.c[1]})` }, this._fx);   // inside: centimetres, x right, y down
  }

  _buildFx() {
    this._live = []; this._ticks = []; this._twinkles = [];
    for (const k of this._extras("clocks")) {
      const g = this._plane(k.plane);
      if (!g) continue;
      const r = k.r || 10, kids = k.look === "teaching", hand = (len, w, color, back = 0.12) => svgEl("path", { d: `M${-w / 2} ${len * back}L${-w * 0.35} ${-len * 0.9}L0 ${-len}L${w * 0.35} ${-len * 0.9}L${w / 2} ${len * back}Z`, fill: color }, g);
      const h = hand(r * 0.55, r * 0.13, kids ? "#d8342c" : "#c9a24a"), m = hand(r * 0.82, r * 0.09, kids ? "#2b62c4" : "#d6b05a"), s = kids ? hand(r * 0.86, r * 0.035, "#2f9a4b", 0.2) : null;
      svgEl("circle", { r: r * 0.07, fill: kids ? "#333" : "#b98f3c" }, g);
      this._live.push(g);
      this._ticks.push(() => {
        const d = new Date(), sec = d.getSeconds(), min = d.getMinutes() + sec / 60, turn = (el, a) => el.setAttribute("transform", `rotate(${a.toFixed(1)})`);
        turn(m, min * 6); turn(h, ((d.getHours() % 12) + min / 60) * 30); if (s) turn(s, sec * 6);
      });
    }
    for (const sc of this._extras("screens")) {
      const g = this._plane(sc.plane);
      if (!g) continue;
      const { w = 100, h = 56 } = sc;
      if (sc.kind === "thermostat") {
        const t = svgEl("text", { "text-anchor": "middle", y: h * 0.22, "font-size": h * 0.62, "font-weight": 600, fill: "#eaf4ff", "font-family": "Roboto, sans-serif" }, g);
        this._marks.push(() => { const a = this._st(sc.entity)?.attributes || {}; t.textContent = a.current_temperature != null ? `${Math.round(a.current_temperature)}°` : ""; });
      } else {
        const pic = svgEl("image", { x: -w / 2, y: -h / 2, width: w, height: h, preserveAspectRatio: "xMidYMid slice", opacity: 0 }, g), words = svgEl("g", { "text-anchor": "middle", fill: "#eef3fb", "font-family": "Roboto, sans-serif" }, g);
        const bar = svgEl("rect", { x: -w / 2, y: h * 0.47, width: 0, height: h * 0.03, fill: "#e53935" }, g), a = () => this._st(sc.entity)?.attributes || {}, runs = () => ["playing", "paused"].includes(this._st(sc.entity)?.state);
        let was;
        this._marks.push(() => {
          const url = runs() && a().entity_picture, text = runs() && !url ? [a().media_title || a().app_name, a().media_series_title || a().media_artist].filter(Boolean) : [];
          pic.setAttribute("opacity", url ? 0.92 : 0);
          if (url && pic.getAttribute("href") !== url) pic.setAttribute("href", url);
          if (was === (was = text.join("|"))) return;
          words.innerHTML = "";                       // no artwork: the title, in at most two lines, with the series or artist under it
          if (!text.length) return;
          const size = h * 0.15, fit = Math.floor((w * 0.9) / (size * 0.52)), lines = [];
          for (const word of String(text[0]).split(/\s+/)) lines.length && `${lines[lines.length - 1]} ${word}`.length <= fit ? (lines[lines.length - 1] += ` ${word}`) : lines.push(word);
          if (lines.length > 2) { lines.length = 2; lines[1] = `${lines[1].slice(0, fit - 1)}…`; }
          svgEl("rect", { x: -w / 2, y: -h / 2, width: w, height: h, fill: "#101827", opacity: 0.86 }, words);
          lines.forEach((l, i) => { svgEl("text", { y: size * (0.35 + (i - (lines.length - 1) / 2) * 1.15) - (text[1] ? size * 0.5 : 0), "font-size": size, "font-weight": 600 }, words).textContent = l; });
          if (text[1]) svgEl("text", { y: size * (0.35 + lines.length * 0.62 + 0.35), "font-size": size * 0.72, opacity: 0.75 }, words).textContent = String(text[1]).slice(0, Math.floor(fit * 1.35));
        });
        this._ticks.push(() => {                       // how far the film or song is
          const { media_position: at, media_duration: all, media_position_updated_at: t } = a(), now = (at || 0) + (this._st(sc.entity)?.state === "playing" && t ? (Date.now() - new Date(t)) / 1000 : 0);
          bar.setAttribute("width", runs() && all > 0 ? (w * clamp(now / all, 0, 1)).toFixed(1) : 0);
        });
      }
    }
    for (const sg of this._extras("signs")) {
      const g = this._plane(sg.plane);
      if (!g) continue;
      const w = sg.w || 26, h = w * 0.42;
      svgEl("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h * 0.16, fill: sg.color || "#c62828", stroke: "#fff", "stroke-width": h * 0.07 }, g);
      svgEl("text", { "text-anchor": "middle", y: h * 0.24, "font-size": h * 0.66, "font-weight": 700, fill: "#fff", "font-family": "Roboto, sans-serif" }, g).textContent = sg.text || "BUSY";
      this._live.push(g);
      this._marks.push(() => { g.style.display = list(sg.state || "on").includes(this._st(sg.entity)?.state) ? "" : "none"; });
    }
    this._extras("visors").forEach((v, i) => {   // a red dot that sweeps along the eye slit, from one end to the other in `every` seconds. The slit may slope: the dot follows its middle
      const g = this._plane(v.plane);
      if (!g) return;
      const P = v.slit, xs = P.map((p) => p[0]), a = Math.min(...xs), b = Math.max(...xs), id = `slit${i}`, shape = P.map((p) => p.join(",")).join(" ");
      const at = (x) => {   // height of the middle, and how wide the slit is there
        const ys = P.flatMap(([ax, ay], j) => { const [bx, by] = P[(j + 1) % P.length]; return ax > x !== bx > x ? [ay + ((by - ay) * (x - ax)) / (bx - ax)] : []; });
        return [(Math.min(...ys) + Math.max(...ys)) / 2, Math.max(...ys) - Math.min(...ys)];
      };
      const [x0, x1] = [a + (b - a) * 0.14, b - (b - a) * 0.14], [y0, h0] = at(x0), [y1, h1] = at(x1), r = Math.max(h0, h1) * 0.5;
      const way = `--from:${x0.toFixed(3)}px,${y0.toFixed(3)}px;--to:${x1.toFixed(3)}px,${y1.toFixed(3)}px;--every:${v.every || 1.5}s`, shade = (n, stops) => `<radialGradient id="${id}${n}">${stops.map(([o, c, k]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${k}"/>`).join("")}</radialGradient>`;
      const spot = (k, n, more = "") => `<circle class="scan" r="${(r * k).toFixed(3)}" fill="url(#${id}${n})" style="${way}"${more}/>`;
      g.innerHTML = `<defs><clipPath id="${id}"><polygon points="${shape}"/></clipPath>${shade("d", [[0, "#ffe9df", 1], [0.3, "#ff5a3c", 1], [0.65, "#ff1a0a", 1], [1, "#f00000", 0]])}${shade("h", [[0, "#ff2410", 0.95], [0.45, "#ff1400", 0.5], [1, "#ff0000", 0]])}</defs>
        ${spot(5.2, "h", ' opacity=".5"')}<polygon points="${shape}" fill="#200202" opacity=".9"/><g clip-path="url(#${id})">${spot(4, "h")}</g>${spot(1.5, "d")}`;
    });
    for (const s of this._extras("sparkles")) {
      const g = this._plane(s.plane);
      if (g) this._twinkles.push(...s.at.map(([x, y, k = 1]) => { const e = svgEl("path", { d: "M0-1L.13-.13L1 0L.13 .13L0 1L-.13 .13L-1 0L-.13-.13Z", fill: "#fff", opacity: 0 }, g); e._at = `translate(${x}px, ${y}px) scale(${(s.size || 4) * k})`; return e; }));
    }
    for (const s of list(this._scene.fx?.sprays)) {   // sprinklers: a fan of water per nozzle while they run (its two flat spots give the directions on the ground), all round or from one angle to another
      const who = this._config.sprays.find((x) => x.name === s.name)?.entity, pl = who ? list(s.planes).map((n) => this._scene.planes?.[n]).filter(Boolean) : [];
      if (pl.length < 2) continue;
      const g = svgEl("g", {}, this._fx), id = "wet" + Math.random().toString(36).slice(2, 8), R = Math.max(...s.r) * 1.1, [from, to] = (s.fan || [0, 360]).map((d) => (d * Math.PI) / 180), rim = (a) => `${(R * Math.cos(a)).toFixed(2)} ${(R * Math.sin(a)).toFixed(2)}`;
      g.innerHTML = `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R}"><stop offset=".05" stop-color="#e4f3ff" stop-opacity=".34"/><stop offset="1" stop-color="#e4f3ff" stop-opacity="0"/></radialGradient></defs>`;
      for (let i = 0; i + 1 < pl.length; i += 2) {
        const { c, u, v } = pl[i], w = pl[i + 1].u;
        svgEl(s.fan ? "path" : "circle", { ...(s.fan ? { d: `M0 0L${rim(from)}A${R} ${R} 0 ${to - from > Math.PI ? 1 : 0} 1 ${rim(to)}Z` } : { r: R }), fill: `url(#${id})`, transform: `matrix(${u[0]} ${u[1]} ${w[0]} ${w[1]} ${c[0]} ${c[1]})` }, g);
        s.r.forEach((r, j) => {
          const n = j ? 14 : 9, arcs = Array.from({ length: n }, (_, k) => {
            const a = from + ((k + (s.fan ? 0.3 + j * 0.4 : i * 0.17)) / n) * (to - from), dx = Math.cos(a) * u[0] + Math.sin(a) * w[0], dy = Math.cos(a) * u[1] + Math.sin(a) * w[1], at = (t, h) => `${(c[0] + dx * t + v[0] * h).toFixed(1)} ${(c[1] + dy * t + v[1] * h).toFixed(1)}`;
            return `M${at(0, 0)}Q${at(r * 0.5, Math.min(r * 0.75, 90 + r * 0.25))} ${at(r, 0)}`;
          });
          svgEl("path", { class: "spray", d: arcs.join(""), style: `animation-delay:-${(i * 0.17 + j * 0.3).toFixed(2)}s` }, g);
        });
      }
      this._marks.push(() => { g.style.display = ACTIVE.includes(this._st(who)?.state) ? "" : "none"; });
    }
    for (const p of this._pulses()) {
      const pl = this._layers[p.layer] && this._scene.planes?.[p.plane];
      if (!pl) continue;
      // light on the wall around that spot, in its perspective
      const el = div("pulse"), k = Math.hypot(...pl.u), [a, b, c, d] = [...pl.u, ...pl.v.map((n) => -n)].map((n) => (n / k).toFixed(4)), size = (2 * (p.reach || 105) * k) / this._scene.size[0];
      const sparks = Array.from({ length: 14 }, (_, i) => `<s style="--x:${40 + ((i * 37) % 21)}%;--d:${(0.8 + i * 0.27).toFixed(2)}s;--w:${((i * 53) % 9) * 60 - 240}%"></s>`).join("");
      div("aura", el, `<b><i></i><i></i></b>${[0.3, 1.7, 3.1].map((t) => `<u style="--d:${t}s"></u>`).join("")}${sparks}`).style.cssText = `${this._pct(pl.c)}width:${size * 100}%;transform:translate(-50%, -50%) matrix(${a}, ${b}, ${c}, ${d}, 0, 0)`;
      this._ui.prepend(el);
      this._marks.push(() => { const g = this._glowing(p); el.classList.toggle("on", !!g); if (g) el.classList.toggle("asked", g.asked); });
    }
  }

  _glowing(p) { const g = this._lit[p.layer]; return g?.until > Date.now() ? g : null; }

  // Let it glow for a while. asked: somebody tapped it, so turn to the side it can be seen from, and give it the whole stage
  async _glow(p, asked = false) {
    if (asked && !this._layers?.[p.layer] && this._config.turn_path) await this._turn();
    this._lit[p.layer] = { until: Date.now() + (asked ? 11000 : 8000), asked };
    this._watchGlow();
    if (asked && list(p.words)[1]) this._toast(p.words[1], 3500);
  }

  _watchGlow() {
    this._changed();
    for (const g of Object.values(this._lit)) if (g.until > Date.now()) this._timers.push(setTimeout(() => this._changed(), g.until - Date.now() + 40));
  }

  _startFx() {
    for (const t of this._timers) clearInterval(t);
    this._timers = [];
    if (!cards.has(this)) return;
    const tick = () => { for (const f of this._ticks || []) f(); };
    tick();
    if (this._ticks?.length) this._timers.push(setInterval(tick, 1000));
    this._watchGlow();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const p of this._pulses()) if (p.every) {   // soon after the room opens, then every so often
      const now = () => { if (!document.hidden && !this._glowing(p)) this._glow(p); };
      this._timers.push(setTimeout(now, 5000), setInterval(now, p.every * 1000));
    }
    if (this._twinkles?.length) {
      const burst = () => {
        const all = this._twinkles || [];
        if (document.hidden || !all.length) return;
        for (let i = 0; i < 4; i++) {
          const e = all[Math.floor(Math.random() * all.length)];
          e.animate([{ transform: `${e._at} scale(.1) rotate(0deg)`, opacity: 0 }, { transform: `${e._at} scale(1) rotate(35deg)`, opacity: 1, offset: 0.45 }, { transform: `${e._at} scale(.1) rotate(70deg)`, opacity: 0 }], { duration: 750 + Math.random() * 500, delay: i * 260 + Math.random() * 200, easing: "ease-in-out" });
        }
      };
      this._timers.push(setInterval(burst, 6500));
      this._timers.push(setTimeout(burst, 1200));
    }
  }

  // ---------------------------------------------------------------- fingers and mouse
  _bindStage() {
    const st = this._stage, down = new Map();
    let press = null, pinch = null, pan = null, blank = 0, once = null;
    const at = (e) => { const r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const drop = () => {
      if (press) { press.stop?.(); press.hit?.el.classList.remove("pressed"); }
      if (press?.slide) press.slide.end();   // broken off: nothing was meant
      else if (press?.ready) press.hit.grip?.el.classList.remove("held");
      press = null;
    };
    const hold = (el, y) => { clearTimeout(el._rest); el.classList.add("held"); el.classList.toggle("low", y < 74); };   // low: no room for the words above it
    // A shutter in hand: its lower edge goes along with the finger. On a phone 1 % is less than a pixel, so there it stops at every 5 %
    const slide = ({ el, s, id }, from) => {
      const was = this._position(id), per = ((s.v[0] ** 2 + s.v[1] ** 2) * (s.h - s.rest) * this._fit.w * this._zoom.z) / this._scene.size[0] / 100, fine = Math.abs(per / (s.v[1] || 1)) < 1 ? 5 : 1;
      let pos = was;
      return {
        to: (p) => { hold(el, p[1]); pos = clamp(was + ((p[0] - from[0]) * s.v[0] + (p[1] - from[1]) * s.v[1]) / per, 0, 100); this._place(id, pos, false); },
        end: (done) => {
          el._rest = setTimeout(() => el.classList.remove("held"), done ? 1100 : 0);
          pos = Math.round(pos / fine) * fine;
          if (done && Math.abs(pos - was) >= 1) { this._haptic("medium"); this._place(id, pos); } else { delete this._wish[id]; this._changed(); }
        },
      };
    };
    st.addEventListener("pointerdown", (e) => {
      if (e.button > 0 || e.target.closest?.(".fit") || !this._ready) return;
      const p = at(e);
      down.set(e.pointerId, p);
      if (down.size === 2) {
        drop(); pan = null;
        const [a, b] = [...down.values()];
        pinch = { d: Math.max(20, dist(a, b)), m: mid(a, b), ...this._zoom };
        return;
      }
      if (down.size > 2) return;
      const hit = this._noting ? null : this._hit(e, p);
      press = { hit, p, ready: !!hit?.grip && (e.pointerType === "mouse" || e.composedPath().includes(hit.grip.el)) };   // a finger on the window itself may just want to scroll the page: that one has to wait a moment
      hit?.el.classList.add("pressed");
      press.stop = after(550, () => {
        if (hit?.grip) { if (!press.ready) this._haptic("medium"); press.ready = true; hold(hit.grip.el, p[1]); return; }
        press.held = true;
        liftQuietly(true);
        hit?.el.classList.remove("pressed");
        if (hit?.hold) { this._haptic("medium"); hit.hold(p); } else if (this._config.notes) { this._haptic("medium"); this._askNote(p, hit?.name); }
      });
      pan = { p, ...this._zoom, trail: [] };
    });
    st.addEventListener("pointermove", (e) => {
      if (!down.has(e.pointerId)) return;
      const p = at(e);
      down.set(e.pointerId, p);
      if (pinch && down.size > 1) {
        const [a, b] = [...down.values()], z = clamp((pinch.z * dist(a, b)) / pinch.d, 1, 4), m = mid(a, b), k = z / pinch.z;
        this._own = true;
        return this._setZoom(z, m[0] - (pinch.m[0] - pinch.x) * k, m[1] - (pinch.m[1] - pinch.y) * k);
      }
      if (press?.slide) return press.slide.to(p);
      if (press?.ready && dist(press.p, p) > 5) {
        press.stop();
        press.hit.el.classList.remove("pressed");
        st.setPointerCapture?.(e.pointerId);
        press.slide = slide(press.hit.grip, press.p);
        return press.slide.to(p);
      }
      if (press && !press.held && dist(press.p, p) > 9) { drop(); if (this._zoom.z > 1) st.setPointerCapture?.(e.pointerId); }
      if (!press && pan && this._zoom.z > 1) {
        this._own = true;
        pan.trail = [...pan.trail.filter((q) => e.timeStamp - q.t < 90), { t: e.timeStamp, p }];
        this._setZoom(this._zoom.z, pan.x + p[0] - pan.p[0], pan.y + p[1] - pan.p[1]);
      }
    });
    const up = (e) => {
      if (!down.delete(e.pointerId)) return;
      if (pinch) { pinch = null; const p = [...down.values()][0]; pan = p ? { p, ...this._zoom } : null; if (this._zoom.z < 1.06) this._frame(true, false); return; }
      const q = press, last = pan?.trail?.[0], dt = last ? e.timeStamp - last.t : 0;
      if (!q && dt > 12 && dt < 140 && e.type === "pointerup") {   // let go while moving: it runs on a little
        const [vx, vy] = at(e).map((v, i) => (v - last.p[i]) / dt);
        if (Math.hypot(vx, vy) > 0.25) this._setZoom(this._zoom.z, this._zoom.x + vx * 170, this._zoom.y + vy * 170, true);
      }
      if (q?.slide && e.type === "pointerup") { q.slide.end(true); q.slide = null; q.ready = false; q.held = true; }
      drop(); pan = null;
      if (!q || q.held || e.type !== "pointerup") return;
      if (this._noting) { this._noteMode(false); this._askNote(q.p, this._hit(e, q.p)?.name); } else if (q.hit) {
        const { hit } = q, second = once?.hit === hit;
        this._haptic();
        once?.stop(); once = null;
        if (second) { hit.el.classList.remove("pressed"); return hit.twice(); }
        if (!hit.twice) return hit.tap?.();
        hit.el.classList.add("pressed");   // something else for a double tap: wait a moment whether there is another one
        once = { hit, stop: after(270, () => { once = null; hit.el.classList.remove("pressed"); hit.tap(); }) };
      } else if (Date.now() - blank < 320) {   // double tap on an empty spot: closer, or back to the whole room
        const { x, y, z } = this._zoom, near = this._near();
        blank = 0;
        if (z > 1.01) this._frame(true, false); else if (near > 1.15) this._frame(true, true, (q.p[0] - x) / this._fit.w); else { this._own = true; this._setZoom(2.2, q.p[0] - (q.p[0] - x) * 2.2, q.p[1] - (q.p[1] - y) * 2.2, true); }
      } else blank = Date.now();
    };
    for (const n of ["pointerup", "pointercancel"]) st.addEventListener(n, up);
    st.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && this._zoom.z <= 1.001) { down.delete(e.pointerId); drop(); pan = null; } });
    st.addEventListener("contextmenu", (e) => e.preventDefault());
    st.addEventListener("touchmove", (e) => { if (e.cancelable && (e.touches.length > 1 || this._tall || press?.ready)) e.preventDefault(); }, { passive: false });   // or the page would scroll along
    st.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const p = at(e), o = this._zoom, z = clamp(o.z * Math.exp(-e.deltaY * 0.008), 1, 4);
      this._own = z > 1;
      this._setZoom(z, p[0] - ((p[0] - o.x) * z) / o.z, p[1] - ((p[1] - o.y) * z) / o.z);
    }, { passive: false });
  }

  // What a finger means. On a phone most things are smaller than a fingertip (a wall switch is 3 px wide), so they reach further than they are drawn:
  // the closest for its size wins, a light button always when the finger is on it. A mouse points exactly: the light button near it, then whatever lies under it
  _hit(e, p) {
    const { z, x, y } = this._zoom, k = (this._fit.w * z) / this._scene.size[0], q = [(p[0] - x) / k, (p[1] - y) / k], mouse = e.pointerType === "mouse";
    const under = e.composedPath().find((n) => n._act)?._act || null, top = this._areas.find((a) => a.act === under), own = (a) => Math.min(1, (a.broad * k) / 34);
    let best = under, low = top && !mouse ? own(top) : 1;
    const offer = (act, s) => { if (s < low) { low = s; best = act; } };
    for (const b of [...this._bulbs, ...this._eyes]) {
      const d = Math.hypot((b.at[0] - q[0]) * k + (b.off?.[0] || 0), (b.at[1] - q[1]) * k + (b.off?.[1] || 0)), r = b.el.offsetWidth / 2;
      offer(b.el._act, mouse ? d / 17 : d < r ? d / r - 1 : (d - r) / (23 - r));
    }
    for (const { el } of this._grips) {   // the handle of a shutter: before what lies around it, after a light button right under the finger
      const r = el.getBoundingClientRect(), d = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
      if (r.width && (mouse ? el._act === under : d < 25)) offer(el._act, mouse ? d / 25 : d / 25 - 0.25);
    }
    if (!mouse) for (const a of this._areas) {
      const o = own(a), d = apart(q, a.poly) * k, reach = Math.min(15, (34 - a.broad * k) / 2);
      if (a.act === under || a.broad < 4 || d >= reach || (!d && top && o > own(top) / 2)) continue;   // on top already, seen from its edge, too far away, behind what the finger is on
      offer(a.act, o + (d / reach) * (1 - o));
    }
    return best;
  }

  // z: how much closer than the whole picture; x, y: where its upper left corner lies on the stage. What fits is centred, what doesn't can be moved as far as its edge
  _setZoom(z, x, y, glide = false) {
    const { w, h, box, area } = this._fit, put = (p, i, size) => { const a = box[i] * size * z, b = box[i + 2] * size * z, lo = area[i], hi = area[i + 2]; return b - a <= hi - lo + 0.5 ? (lo + hi - a - b) / 2 : clamp(p, hi - b, lo - a); };
    this._zoom = { z, x: put(x, 0, w), y: put(y, 1, h) };
    this._tall = (box[3] - box[1]) * h * z > area[3] - area[1] + 0.5;
    this._world.classList.toggle("glide", glide);
    this._world.style.transform = Math.hypot(z - 1, this._zoom.x, this._zoom.y) < 0.001 ? "" : `translate(${this._zoom.x}px, ${this._zoom.y}px) scale(${z})`;
    this._world.style.setProperty("--z", z);
    this._stage.classList.toggle("zoomed", z > 1.001);
    this._stage.classList.toggle("free", this._tall);
    const near = this._near(), out = z > 1.01, el = this._bigEl;
    if (!el) return;
    el.classList.toggle("none", near < 1.12 && !out);
    if (el._out === (el._out = out)) return;
    el.querySelector("ha-icon").setAttribute("icon", out ? "mdi:magnify-minus-outline" : "mdi:magnify-plus-outline");
    el.querySelector("span").textContent = out ? "Smaller" : "Bigger";
    el.title = out ? "See the whole picture" : "Fill the height of the screen";
  }

  // What can be tapped, with names
  _hint() {
    const on = this._world.classList.toggle("hint");
    clearTimeout(this._hintTimer);
    if (!on) return;
    this._spread();
    this._hintTimer = setTimeout(() => this._world.classList.remove("hint"), this._fit.phone ? 8000 : 6000);
  }

  // Names that would lie on each other or stick out of the picture move apart; one that had to go far keeps a line to its spot
  _spread() {
    const s = this._stage.getBoundingClientRect(), W = this._world.getBoundingClientRect(), k = this._scene.size[0] / W.width, top = this._fit.phone ? this._house.offsetHeight : 0, tags = [...this._ui.querySelectorAll(".tag")];
    this._hot.querySelectorAll(".lead").forEach((l) => l.remove());
    for (const el of tags) el.style.translate = "";
    const all = tags.map((el) => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2 - s.x, y = b.y + b.height / 2 - s.y; return { el, x, y, x0: x, y0: y, w: b.width / 2 + 2, h: b.height / 2 + 1.5 }; }).filter((t) => t.x > -t.w && t.x < s.width + t.w && t.y > top - 10 && t.y < s.height + 10);
    for (let n = 0, busy = true; n < 120 && busy; n++) {
      busy = false;
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
        const dx = b.x - a.x, dy = b.y - a.y, ox = a.w + b.w - Math.abs(dx), oy = a.h + b.h - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) return;
        busy = true;
        if (oy < ox) { const m = (oy / 2) * (dy < 0 ? -1 : 1); a.y -= m; b.y += m; } else { const m = (ox / 2) * (dx < 0 ? -1 : 1); a.x -= m; b.x += m; }
      }));
      for (const t of all) { t.x = clamp(t.x, t.w + 1, s.width - t.w - 1); t.y = clamp(t.y, top + t.h + 1, s.height - t.h - 1); }
    }
    for (const { el, x, y, x0, y0 } of all) {
      if (Math.hypot(x - x0, y - y0) < 0.5) continue;
      el.style.translate = `${(x - x0) / this._zoom.z}px ${(y - y0) / this._zoom.z}px`;
      if (Math.abs(y - y0) > 13) svgEl("line", { x1: (x0 + s.x - W.x) * k, y1: (y0 + s.y - W.y) * k, x2: (x + s.x - W.x) * k, y2: (y + s.y - W.y) * k, class: "lead" }, this._hot);
    }
  }

  // The first few times a room opens, what can be tapped lights up for a moment
  _hello(key) {
    const n = Number(memory.get(`hello ${key}`) || 0);
    if (n > 2) return;
    memory.set(`hello ${key}`, n + 1);
    const all = this._hot.cloneNode(true);   // one picture of all the outlines that fades in and out: lighting them up one by one would keep a phone busy just when somebody wants to tap
    all.setAttribute("class", "hello");
    this._hot.before(all);
    setTimeout(() => all.remove(), 1750);
  }

  // ---------------------------------------------------------------- notes
  _noteMode(on) {
    this._noting = on;
    this._noteEl?.classList.toggle("on", on);
    if (on) this._toast("Tap the spot your note is about", 5000);
  }

  _slug() { return (this._config.title || this._config.path).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  _askNote(p, near) {
    const { z, x, y } = this._zoom, at = [(p[0] - x) / z / this._fit.w, (p[1] - y) / z / this._fit.h].map((v) => clamp(v, 0, 1).toFixed(3)), d = this._dialog;
    const where = `${this._config.title || "Room"}${this._sideNow ? ", turned side" : ""}${near ? `, near ${near}` : ""}`;
    d.onclick = null;     // a tap beside it doesn't close this one: what was typed would be gone
    d.innerHTML = `<p>What should be noted here?</p><textarea maxlength="400"></textarea><p class="where">${esc(where)}. Goes to the ${esc(this._st(this._config.notes)?.attributes.friendly_name || "notes")} list.</p>
      <div class="row"><button class="btn no" type="button">Cancel</button><button class="btn main" type="button">Save</button></div>`;
    const text = d.querySelector("textarea");
    for (const n of ["keydown", "keyup", "keypress"]) text.addEventListener(n, (e) => e.stopPropagation());   // no Home Assistant shortcuts while typing
    d.querySelector(".no").addEventListener("click", () => d.close());
    d.querySelector(".main").addEventListener("click", async () => {
      const item = text.value.trim().replace(/\s+/g, " ");
      if (!item) return text.focus();
      try {
        await this._hass.callService("todo", "add_item", { item, description: `${where}\niso:${this._slug()}/${this._sideNow ? "b" : "a"}/${at.join("/")}` }, { entity_id: this._config.notes });
        d.close();
        this._toast("Noted");
        this._readNotes();
      } catch (e) { d.querySelector(".where").textContent = `Couldn't save: ${e.message || e}`; }
    });
    d.showModal();
    text.focus();
  }

  async _readNotes() {
    if (!this._hass?.callWS) return;
    try {
      const { items } = await this._hass.callWS({ type: "todo/item/list", entity_id: this._config.notes });
      this._notes = items.filter((i) => i.status !== "completed").map((i) => ({ ...i, at: (i.description || "").match(/iso:([a-z0-9-]+)\/([ab])\/([\d.]+)\/([\d.]+)/) })).filter((i) => i.at && i.at[1] === this._slug());
      this._drawPins();
    } catch (e) { console.info("iso-room-card: notes not readable,", e.message || e); }
  }

  _drawPins() {
    if (!this._scene) return;
    for (const p of this._ui.querySelectorAll(".pin")) p.remove();
    for (const n of this._notes || []) {
      if ((n.at[2] === "b") !== !!this._sideNow) continue;
      const el = div("pin", this._ui);
      el.style.cssText = `left:${n.at[3] * 100}%;top:${n.at[4] * 100}%;`;
      el.title = n.summary;
      this._hook(el, "Note", () => this._openNote(n));
    }
  }

  _openNote(n) {
    const d = this._dialog;
    d.onclick = null;
    d.innerHTML = `<p>${esc(n.summary)}</p><div class="row"><button class="btn no" type="button">Close</button><button class="btn main" type="button">Done, remove it</button></div>`;
    d.querySelector(".no").addEventListener("click", () => d.close());
    d.querySelector(".main").addEventListener("click", async () => {
      d.close();
      await this._call("todo", "update_item", this._config.notes, { item: n.uid, status: "completed" });
      this._readNotes();
    });
    liftQuietly();
    d.showModal();
  }

  // ---------------------------------------------------------------- questions
  // options: [[icon, what it does, function, small print]]
  _menu(title, options) {
    const d = this._dialog;
    d.innerHTML = `<p>${esc(title)}</p><div class="pick">${options.map(([icon, label, , small]) => `<button class="btn" type="button"><ha-icon icon="${esc(icon)}"></ha-icon><span>${esc(label)}</span>${small ? `<small>${esc(small)}</small>` : ""}</button>`).join("")}</div><div class="row"><button class="btn no" type="button">Cancel</button></div>`;
    d.querySelectorAll(".pick .btn").forEach((b, i) => b.addEventListener("click", () => { d.close(); this._haptic(); options[i][2](); }));
    d.querySelector(".no").addEventListener("click", () => d.close());
    d.onclick = (e) => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); };   // beside the window
    if (!d.open) d.showModal();
  }

  _noteHere(p, name) { return p && this._config.notes ? [["mdi:note-plus-outline", "Write a note here", () => this._askNote(p, name)]] : []; }

  // Holding never switches a PC or TV by itself: that is easily done by mistake (to write a note, say), and it takes with it what somebody is working on
  _askSwitch(it, p) {
    const name = it.name || it.entity, on = ACTIVE.includes(this._st(it.entity)?.state);
    this._menu(name, [["mdi:power", on ? "Switch it off" : "Switch it on", () => this._call("homeassistant", on ? "turn_off" : "turn_on", it.entity)], ["mdi:tune", "Controls", () => this._more(it.entity)], ...this._noteHere(p, name)]);
  }

  _askCover(cv, p) {
    const name = cv.name || "Blind", go = (what) => () => this._call("cover", `${what}_cover`, cv.entity);
    this._menu(name, [["mdi:arrow-up", "Open", go("open")], ["mdi:stop", "Stop", go("stop")], ["mdi:arrow-down", "Close", go("close")], ...this._noteHere(p, name)]);
  }

  // Which lights are on in the house, and off with them
  _askLights(it) {
    const lit = it.groups.map((g) => ({ ...g, on: g.lights.filter((id) => this._st(id)?.state === "on") })).filter((g) => g.on.length), all = lit.flatMap((g) => g.on), names = (ids) => ids.map((id) => it.names?.[id] || this._st(id).attributes.friendly_name || id).join(", ");
    if (!all.length) return this._toast("No lights are on");
    const off = (ids) => () => { for (const id of ids) this._wishFor(id, { state: "off" }); this._call("light", "turn_off", ids); };
    this._menu(`${all.length} light${all.length > 1 ? "s" : ""} on`, [...lit.map((g) => ["mdi:lightbulb-off-outline", `Switch off ${g.name.toLowerCase()}`, off(g.on), names(g.on)]), ...(lit.length > 1 ? [["mdi:home-lightbulb-outline", "Switch off everything", off(all)]] : [])]);
  }

  // ---------------------------------------------------------------- doing things
  _haptic(kind = "light") { window.dispatchEvent(new CustomEvent("haptic", { detail: kind })); }   // the phone app turns this into a short buzz

  _more(entityId) {
    if (!entityId) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId };
    this.dispatchEvent(ev);
  }

  _go(path, side) {
    if (!path) return;
    wanted = side == null ? null : { path, side };
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  // The side that the link to this page asked for. Counts once
  _asked() {
    if (!wanted || !this._config.turn_path || wanted.path !== location.pathname) return null;
    const { side } = wanted;
    wanted = null;
    return side;
  }

  async _call(domain, service, entityId, data = {}) {
    if (!this._hass || !list(entityId).length) return;
    try { await this._hass.callService(domain, service, { entity_id: entityId, ...data }); } catch (e) {
      this._wish = {};
      this._changed();
      this._toast(`That didn't work: ${e.message || e}`);
    }
  }

  // Show what was asked for straight away; the real state takes over when it arrives, or after a few seconds
  _wishFor(id, want, ms = 4000) {
    this._wish[id] = { ...want, until: Date.now() + ms };
    this._changed();
    setTimeout(() => { if (this._wish[id]?.until <= Date.now()) { delete this._wish[id]; this._changed(); } }, ms + 30);
  }

  _st(id) {
    const s = id ? this._hass?.states[id] : undefined, w = this._wish[id];
    if (!w || !s) return s;
    const b = w.attributes?.brightness, p = w.attributes?.current_position;
    if ((w.state == null || w.state === s.state) && (b == null || Math.abs(b - (s.attributes.brightness ?? 255)) < 5) && (p == null || Math.abs(p - (s.attributes.current_position ?? -1)) < 2)) { delete this._wish[id]; return s; }
    return { ...s, state: w.state ?? s.state, attributes: { ...s.attributes, ...w.attributes } };
  }

  _anyOn(ids) { return ids.some((id) => this._st(id)?.state === "on"); }

  _roomLights() { const own = this._config.lights.map((l) => l.entity), all = list(this._config.all_lights); return own.length ? own : all; }

  // A room's own light group switches all its lamps at the same moment
  _targets(ids) { const all = list(this._config.all_lights), own = this._config.lights.map((l) => l.entity); return all.length && ids.length > 1 && ids.length === own.length ? all : ids; }

  _toggleLight(id) {
    const on = this._st(id)?.state === "on";
    if (GONE.includes(this._st(id)?.state)) this._toast("That light is offline");
    this._wishFor(id, { state: on ? "off" : "on" });
    this._call("light", on ? "turn_off" : "turn_on", id);
  }

  // none of these lamps is in this picture
  _elsewhere(ids) { return !ids.some((id) => this._config.lights.some((l) => l.entity === id) || list(this._config.all_lights).includes(id)); }

  _switch(ids, name) {
    const on = this._anyOn(ids), there = ids.some((id) => !GONE.includes(this._st(id)?.state));
    for (const id of ids) if (!GONE.includes(this._st(id)?.state)) this._wishFor(id, { state: on ? "off" : "on" });
    if (this._elsewhere(ids)) this._toast(there ? `${name || "Light"} ${on ? "off" : "on"}` : "That light is offline");
    this._call("light", on ? "turn_off" : "turn_on", this._targets(ids));
  }

  _toast(msg, ms = 2600) {
    this._toastEl.textContent = msg;
    this._toastEl.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this._toastEl.classList.remove("show"), ms);
  }

  // ---------------------------------------------------------------- state -> picture
  _night() {
    const s = this._hass?.states[this._config.sun], e = s?.attributes.elevation ?? (s?.state === "below_horizon" ? -10 : 30);
    return clamp((4 - e) / 10, 0, 1);
  }

  _changed() {
    if (this._queued) return;
    this._queued = true;
    queueMicrotask(() => { this._queued = false; if (this._built && this._hass) this._sync(); });
  }

  _sync() {
    for (const f of this._tiles) f();
    if (!this._ready || !cards.has(this)) return;
    for (const f of this._marks) f();
    this._world.classList.toggle("hush", this._pulses().some((p) => this._layers[p.layer] && this._glowing(p)?.asked));   // the light buttons step back
    for (const { l, el, dots } of this._bulbs) {
      const s = this._st(l.entity), on = s?.state === "on", rgb = lampColor(on ? s : null);
      el.classList.toggle("on", on);
      el.classList.toggle("wait", !!this._wish[l.entity] && this._wish[l.entity].attributes == null);
      el.classList.toggle("gone", GONE.includes(s?.state));
      el.style.setProperty("--c", rgb.join(","));
      for (const d of dots) { d.style.background = on ? `rgb(${rgb.join(",")})` : ""; d.style.boxShadow = on ? `0 0 8px 1px rgb(${rgb.join(",")})` : ""; }
    }
    const next = this._wanted();
    this._animate(next);
  }

  _applies(v) {
    const d = new Date();
    if (v.months && !list(v.months).includes(d.getMonth() + 1)) return false;
    if (v.days && !list(v.days).includes(d.getDay())) return false;
    if (v.today) { const s = this._st(v.entity)?.attributes, t = s?.start_time && new Date(String(s.start_time).replace(" ", "T")); return !!t && t.toDateString() === d.toDateString(); }
    const s = v.entity && this._st(v.entity);
    if (v.entity && this._charge(v.entity) <= 5) return false;
    if (v.minutes && Date.now() - new Date(s?.last_changed || 0) > v.minutes * 60000) return false;
    return !v.entity || list(v.state ?? "on").map(String).includes(s?.state);
  }

  _covers() { const c = this._config; return [...(c.cover ? [{ layer_prefix: "blind_", ...c.cover }] : []), ...c.covers.filter((v) => v.layer_prefix)].filter((v) => this._steps(v.layer_prefix).length); }

  // The positions a blind was drawn in (a shutter: only closed)
  _steps(prefix) { return (this._shutter(prefix) && [0]) || this._scene.blinds?.[prefix] || (prefix === "blind_" ? this._scene.blind_positions : null) || []; }

  // Everything the picture depends on, as plain numbers that can glide from one value to the next. What isn't loaded yet stays as it was
  _wanted() {
    const c = this._config, cur = this._cur || {}, t = { night: this._night() };
    const lamps = (prefix) => c.lights.filter((l) => l.layer && this._st(l.entity)?.state === "on").map((l) => prefix + l.layer);
    const glows = (prefix) => c.power.filter((p) => p.layer && ACTIVE.includes(this._st(p.state_entity || p.entity)?.state)).map((p) => prefix + p.layer);
    this._has([t.night < 1 && "base_day", t.night > 0 && "base_night"].filter(Boolean));
    for (const l of c.lights) {
      if (!l.layer || !this._layers[l.layer]) continue;
      const s = this._st(l.entity), on = s?.state === "on", ready = !on || this._has([l.layer]), k = on ? (0.18 + 0.82 * ((s.attributes.brightness ?? 255) / 255)) ** 2.2 : 0;
      t[`k ${l.layer}`] = ready ? k : cur[`k ${l.layer}`] || 0;
      const rgb = on ? lampColor(s).map((v) => Math.max(0.035, toLinear(v / 255))) : [0, 1, 2].map((i) => cur[`${i} ${l.layer}`] ?? toLinear(WARM[i] / 255));
      rgb.forEach((v, i) => { t[`${i} ${l.layer}`] = v; });
      t[`s ${l.layer}`] = on ? colorful(s) : cur[`s ${l.layer}`] ?? 0;
    }
    for (const p of c.power) {
      if (!p.layer || !this._layers[p.layer]) continue;
      const on = ACTIVE.includes(this._st(p.state_entity || p.entity)?.state);
      t[`p ${p.layer}`] = on && this._has([p.layer]) ? 1 : 0;
    }
    t.hush = 0;
    for (const p of this._pulses()) {
      if (!this._layers[p.layer]) continue;
      const g = this._glowing(p), on = g && this._has([p.layer]);
      t[`g ${p.layer}`] = on ? 1 : 0;
      if (on && g.asked) t.hush = 1;
    }
    for (const v of this._extras("variants")) {
      if (!this._layers[`v_${v.name}_base_day`]) continue;
      const on = this._applies(v), need = [t.night < 1 && `v_${v.name}_base_day`, t.night > 0 && `v_${v.name}_base_night`, ...(on ? [...lamps(`v_${v.name}_`), ...glows(`v_${v.name}_`)] : [])].filter((n) => n && this._layers[n]);
      t[`v ${v.name}`] = on && this._has(need) ? 1 : on ? cur[`v ${v.name}`] || 0 : 0;
    }
    for (const o of c.overlays) {
      if (!this._layers[`${o.prefix}_day`]) continue;
      const on = ACTIVE.includes(this._st(o.entity)?.state), need = [`${o.prefix}_day`, `${o.prefix}_night`, ...(on ? lamps(`${o.prefix}_`) : [])].filter((n) => this._layers[n]);
      t[`o ${o.prefix}`] = on && this._has(need) ? 1 : 0;
    }
    for (const cv of this._covers()) {
      const pre = cv.layer_prefix, pos = this._position(cv.entity), key = `c ${pre}`, from = cur[key] ?? pos, ps = this._steps(pre);
      const lo = ps.filter((p) => p <= Math.min(from, pos)).pop() ?? ps[0], hi = ps.find((p) => p >= Math.max(from, pos)) ?? ps[ps.length - 1];
      const need = ps.filter((p) => p >= lo && p <= hi).flatMap((p) => [`${pre}${p}`, ...this._shades().filter(([, k]) => k > 0).map(([n]) => `${pre}${p}_${n}`)]).filter((n) => this._layers[n]);
      t[key] = this._has(need) ? pos : from;
    }
    const all = [...list(c.cover), ...c.covers];   // daylight fades as the blinds come down, also seen from the side where they don't show
    t.dim = all.length ? 1 - 0.42 * (1 - all.reduce((a, cv) => a + (t[`c ${cv.layer_prefix || "blind_"}`] ?? this._position(cv.entity)), 0) / 100 / all.length) : 1;
    return t;
  }

  _animate(to) {
    cancelAnimationFrame(this._raf);
    const from = this._cur, turn = Math.max(0, ...Object.keys(to).filter((k) => from && k.startsWith("c ")).map((k) => Math.abs(to[k] - (from[k] ?? to[k]))));
    if (!from || document.hidden || !this.isConnected || Object.values(this._wish).some((w) => w.live && w.attributes?.current_position != null)) { this._cur = to; return this._paint(); }   // nothing to glide from, nobody watching (no frames then either), or a shutter that hangs on a finger
    if (Object.keys(to).every((k) => from[k] === to[k])) { this._cur = to; return this._paint(); }
    const t0 = performance.now(), quick = Object.values(this._wish).some((w) => w.attributes?.brightness != null), slow = Object.keys(to).some((k) => /^(g |hush)/.test(k) && Math.abs((from[k] ?? 0) - to[k]) > 0.02), dur = slow ? 1500 : quick ? 90 : 420 + turn * 9;   // a shutter takes its time
    const step = (now) => {
      const p = clamp((now - t0) / dur, 0, 1), e = p * p * (3 - 2 * p);
      this._cur = Object.fromEntries(Object.entries(to).map(([k, v]) => [k, lerp(from[k] ?? (/^([kpvog] |hush)/.test(k) ? 0 : v), v, e)]));
      this._paint();
      if (p < 1) this._raf = requestAnimationFrame(step);
    };
    this._raf = requestAnimationFrame(step);
  }

  // Lamps that share one picture on the blinds: each adds an equal part, in its own colour. -> [[layer, strength, rgb, how much of a real colour that is]]
  _shades() {
    const cur = this._cur || {}, sum = {};
    for (const l of this._config.lights) if (l.layer) {
      const g = (sum[l.cover_layer || l.layer] ||= { n: 0, rgb: [0, 0, 0], k: 0, s: 0 }), on = this._st(l.entity)?.state === "on", k = cur[`k ${l.layer}`] || 0;
      g.n += 1; g.on = g.on || on || cur[`k ${l.layer}`] > 0.004;
      g.k += k; g.s += k * (cur[`s ${l.layer}`] || 0);
      for (let i = 0; i < 3; i++) g.rgb[i] += k * (cur[`${i} ${l.layer}`] || 0);
    }
    return Object.entries(sum).map(([n, g]) => [n, g.on ? 1 : 0, g.rgb.map((v) => v / g.n), g.k ? g.s / g.k : 0]);
  }

  _paint() {
    const cur = this._cur, L = this._layers, c = this._config, p = painter(), [W, H] = this._scene.size;
    if (!cur || !cards.has(this)) return;
    // hush: all other light steps back for the glow somebody asked for (less so in a room that is dark already)
    const n = cur.night, dark0 = n * (1 - clamp(c.lights.reduce((a, l) => a + (cur[`k ${l.layer}`] || 0), 0), 0, 1)), quiet = lerp(1, lerp(0.2, 0.5, dark0), cur.hush || 0);
    const sc = this._scene, lamp = quiet * lerp(c.lamp_day ?? sc.lamp_day ?? LAMP_DAY, c.lamp_night ?? sc.lamp_night ?? LAMP_NIGHT, n) * (sc.lamp_gain || 1), moon = c.moon ?? sc.moon ?? MOON, tint = (c.tint ?? sc.tint ?? TINT) * lerp(1, 0.4, n), ok = (name) => L[name] && p.has(L[name]);
    // a picture in the light of the moment: day, night, then each lamp. dark = how much of a day picture is left at night when it has no night version
    const lit = (day, night, lampLayers, w = 1, dark = 0.06) => {
      const d = ok(day), nn = night && ok(night), out = [];
      if (!d && !nn) return out;
      const kn = nn ? (d ? n : 1) : 0, kd = 1 - kn;
      if (d && kd > 0.002) out.push([L[day], [1, 1, 1].map((v, i) => quiet * w * kd * cur.dim * (nn ? 1 : lerp(1, dark * [0.7, 0.9, 1.25][i], n))), w * kd]);
      if (nn && kn > 0.002) out.push([L[night], [0.92, 1, 1.16].map((v) => v * quiet * moon * w * kn), w * kn]);
      const on = lampLayers.filter(([name, rgb]) => ok(name) && Math.max(...rgb) > 0.0005), base = [...out];
      for (const [name, rgb, s] of on) if (s > 0.01 && tint) { const top = Math.max(...rgb); out.push([L[name], rgb.map((v) => Math.max(0.06, v / top)), 0, { k: s, level: top * lamp * w * tint, base }]); }
      for (const [name, rgb] of on) out.push([L[name], rgb.map((v) => v * lamp * w), 0]);
      return out;
    };
    const lamps = (prefix) => c.lights.filter((l) => l.layer && cur[`k ${l.layer}`] > 0.0005).map((l) => [prefix + l.layer, [0, 1, 2].map((i) => cur[`k ${l.layer}`] * cur[`${i} ${l.layer}`]), cur[`s ${l.layer}`] || 0]);
    const room = lit("base_day", "base_night", lamps(""));
    if (!room.length) return this._has([n > 0.5 ? "base_night" : "base_day"]);
    const shine = (prefix) => c.power.filter((pw) => cur[`p ${pw.layer}`] > 0.004 && ok(prefix + pw.layer)).map((pw) => [L[prefix + pw.layer], [1, 1, 1].map(() => quiet * cur[`p ${pw.layer}`] * (pw.gain ?? 1) * lerp(pw.day_gain ?? 1, 1, n)), 0]);
    room.push(...shine(""));
    for (const pl of this._pulses()) if (cur[`g ${pl.layer}`] > 0.004 && ok(pl.layer)) room.push([L[pl.layer], [1, 1, 1].map(() => cur[`g ${pl.layer}`] * (pl.gain ?? 1)), 0]);
    const groups = [{ k: 1, draws: room }];
    for (const v of this._extras("variants")) if (cur[`v ${v.name}`] > 0.004) groups.push({ k: cur[`v ${v.name}`], draws: [...lit(`v_${v.name}_base_day`, `v_${v.name}_base_night`, lamps(`v_${v.name}_`)), ...shine(`v_${v.name}_`)] });
    for (const cv of this._covers()) {
      const sh = this._shutter(cv.layer_prefix), shade = this._shades().map(([name, , ...how]) => [`${cv.layer_prefix}0_${name}`, ...how]);
      if (sh) { groups.push({ k: 1, shutter: { ...sh, down: this._down(sh, cur[`c ${cv.layer_prefix}`]) }, draws: lit(`${cv.layer_prefix}0`, null, shade) }); continue; }
      const pre = cv.layer_prefix, pos = cur[`c ${pre}`], ps = this._steps(pre), lo = ps.filter((x) => x <= pos).pop() ?? ps[0], hi = ps.find((x) => x >= pos) ?? ps[ps.length - 1], f = hi === lo ? 0 : (pos - lo) / (hi - lo), draws = [];
      for (const [x, w] of [[lo, 1 - f], [hi, f]]) if (w > 0.01) draws.push(...lit(`${pre}${x}`, null, this._shades().map(([name, , ...how]) => [`${pre}${x}_${name}`, ...how]), w));
      if (draws.length) groups.push({ k: 1, draws });
    }
    for (const o of c.overlays) if (cur[`o ${o.prefix}`] > 0.004) groups.push({ k: cur[`o ${o.prefix}`], draws: lit(`${o.prefix}_day`, `${o.prefix}_night`, lamps(`${o.prefix}_`)) });
    p.paint(this._canvas.getContext("2d"), W, H, groups.filter((g) => g.draws.length));
    for (const g of this._grips) this._putGrip(g, cur[`c ${g.prefix}`] ?? 100);
    // clock hands and signs are drawn by the browser: dim them along with the room
    const glow = clamp(lerp(1, 0.3, n) + lamps("").reduce((a, [, rgb]) => a + rgb[1], 0) * 0.25, 0, 1) * lerp(1, 0.5, cur.hush || 0);
    for (const g of this._live) g.style.filter = glow > 0.98 ? "" : `brightness(${glow.toFixed(2)})`;
  }
}

if (!customElements.get(ISO_TAG)) {
  customElements.define(ISO_TAG, IsoRoomCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: ISO_TAG, name: ISO_TAG === "iso-room-card" ? "Isometric Room" : `Isometric Room (${ISO_TAG})`, description: "Interactive isometric room view" });
  console.info(`%c ISO-ROOM-CARD %c ${ISO_VERSION} `, "background:#5a67d8;color:#fff", "background:#222;color:#fff");
}
