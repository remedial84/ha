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
 *   scene.fx.acts                  [{name, region, how, say: [what a tap does, what the next one does], secs, keep}]: small surprises (a box that opens, a gate, a bath). secs: over by itself after so long
 *                                  (0: stays until the next tap), keep: this device remembers it. variants and glows with `act` show while it is on. A variant with beat: [on, off] comes and goes in that rhythm
 *                                  meanwhile; one with cycle: [off, on] does so all the time (seconds), a tap goes on to the other one
 *                                  shut: the region to tap while it is on, blocks: the way (region) that is closed then: a tap there puts it aside first. shade: how much less daylight the room gets
 *                                  A variant with slide {plane, h, ends: [[fixed edge, width when drawn, width when pushed together]]} (cm from the middle of `plane`) is cloth on a rail: it slides, folds
 *                                  and all. drape_<variant>: where it shows once it is drawn, without what stands in front of it. clean_<variant>_<layer>: that cloth by itself
 *   scene.fx.koi / baths / flows / sparks / twinkle        water with fish in it, water that rises, power on its way, a wand, jewels: where they are. `flows` needs the option of that name
 *                                  how: "drums" (planes dr_*, kit: {drum: [u, v, w, radius]}), "piano" (plane over the keys, <region>_rest: where the sheet music goes, keys: [lowest note, white keys, width, length in cm]; a random piece each time), "worship": heard as well, on the phone or computer that was tapped
 *   scene.portals                  doorways without a door: their whole opening can be tapped, a small arrow says so
 *   scene.parts                    {region: [polygon]}: the same thing in a second place (a room's other window, round the corner)
 *   scene.fx.shutters              [{prefix, plane, h, rest, slat, rail}]: roller shutters drawn once, all the way down, as <prefix>0. As much of one shows as hangs down (cm; plane = middle of the
 *                                  window, h = its height, rest = what still shows when it is open), so it stops at exactly the height it really has. Blinds without this fade from one drawn position to the next
 *
 * Options
 *   lights:   [entity or {entity, layer, name, anchor, cover_layer, icon}]     tap: switch, hold: controls. Also a named slider in the list
 *   all_lights: entity or list        "All lights": off when any of them is on, else on
 *   switches: [{region, name, lights}]  wall switches: tap = those lights off, or on when all are off. Without it every region switch* is one for all lights.
 *             lights of another room: a word says what the tap did, and a small lamp shows at the switch while they are on
 *   covers:   [{entity, name, region, layer_prefix, plate}]      cover: {entity, region, layer_prefix}  (single blind, older pictures). plate: the switch on the wall that works it: open, stop, close
 *             tap: controls. A shutter has a handle on its lower edge: drag it up or down (or hold the window, then drag); a tap on the handle stops it while it moves
 *   power:    [{layer, region, entity, state_entity, name, gain, day_gain}]   glow while on (TV, PC, lit windows; day_gain: how much of it shows by day). tap: controls, hold: asks what to do (switch, controls, note)
 *   overlays: [{entity, prefix}]
 *   clips:    {camera}      this page plays a clip of Frigate when its address ends in ?clip=<event id> (for messages on a phone; several with commas between them play one after the other). camera: what "Camera now" shows, in the same window
 *   acts:     [{name, title, icon, how: "feed", region, day, fed}]     day: a sensor that is on when the fish should be fed: it glows then. fed: an input_datetime with the day somebody last did
 *   info:     [{entity, region, name, icon, kind: "media"|"status"|"days" (days: next event of a calendar), tap: "toggle", hold: "toggle", path, words: [off, on], battery}]     path: a tap opens that page
 *             hold: "toggle": holding asks first, then switches
 *             button: true gives something small a floating button of its own beside it, with a dashed line to it (cameras have one by themselves; false: no button)
 *             remote: {send, screen, plex, live, names, apps: [{name, icon, color, command, package}], extras: [{entity | command, name, icon, said, hold}]}     a TV: a tap opens a remote control. send: the remote entity, screen: the player that has a
 *                     picture of what is on the TV (also shown on the TV in the room, `picture` of `screens`), plex: the player that knows what Plex plays, command: for the TV's own command line, through `screen`
 *                     names: {package: name} for apps the card doesn't know. hold: {label, script, said} runs a script, {label, title, timer, minutes: [...]} asks how long and starts that timer (or stops it)
 *                     live: {command, from, to, url}   also in `screens`: a look at the screen itself, every ten seconds (`every` beside it: another number) while somebody has it in view and nothing plays, once after a film has begun. command: makes a
 *                     picture or a clip of one second on the TV, from: where that is, to: where Home Assistant puts it, url: where it is read from then (/media/local/...)
 *             full: {entity, below, after}      a dehumidifier: on, but using less than so many watts (after so many seconds) means that its tank is full
 *             battery: the sensor with this sensor's charge. Once empty it repeats what it saw last, so the list and the picture say so instead, and its variants stay away (a variant can name the battery too). A battery that is unavailable counts as empty in the list and the picture.
 *             low: below how many percent the sign shows (5). spot: {a: [x, y], b: [x, y]} where the sign goes for a sensor the picture doesn't show, as parts of the picture, per side. cell: the kind of battery, for the sign's window
 *   variants: [{name, entity, state, minutes, months, days, today}]  when a variant shows: an entity's state (minutes: only that long, for sensors that get stuck), months (1-12), weekdays (0 = Sunday), today: a calendar's next event is today
 *   doors:    [{region, path, name, side, entity}]  doorways that open the next room; region can be a list: the first one this picture has. entity: the sensor on that door, a double tap (or holding) shows it
 *   links:    [{room, path, name, entity, side, icon, at}]  rooms on a floor view
 *             at: [x, y] for a place that is not in this picture (the garden): it gets a button there, x and y as a part of the width and height
 *             side: 0 or 1 opens that page on this side of its picture (0 = path, 1 = turn_path)
 *   sides:    [name, name]            what the two sides are called: the turn button then says where it takes you
 *             at: [x, y]: a button for this way on the empty ground outside, too (parts of the width and height)
 *   climate:  {entity, anchor, main, region}  region: a heater that stands in the room: a tap asks on, off or how warm.  main: the whole-house unit this room is a zone of      chips: [{entity, name, icon, unit, decimals, attribute}]  readings
 *   clocks:   [{plane, look: "gold"|"teaching", r}]   screens: [{plane, entity, w, h, kind: "tv"|"thermostat"}]
 *   signs:    [{plane, entity, state, text, color}]   visors: [{plane, slit: [[x, y]...], every}]   sparkles: [{plane, at: [[x, y]...]}]
 *   pulses:   [{layer, every, region, name, icon, words: [at rest, glowing]}]   a glow that comes by itself every so many seconds. region: a tap there sets it off, in full:
 *             the room goes quiet and light spreads from the flat spot `plane` of the picture. name: also a line in the list that says which of the two words applies
 *   sprays:   [{name, entity}]      moving water while the entity is on (the picture knows where; fan: [from, to] in degrees for a sprinkler that turns to and fro with a single jet)
 *   flows:    [{name, sun, grid}]   what the panels give (W) and what goes to the grid (below 0: comes from it): dots run along the way it takes, green while there is enough, amber while the house buys power
 *   acts:     [{name, icon, title}] the small surprises of the picture that also get a line in the list
 *             {name, title, icon, region, how: "feed", day}     food for the fish, by tapping the region (the bridge they are fed from). day: its outline glows while that entity is on
 *             how: "cheer": streamers and confetti over the room. button: true: a button of its own. today: a calendar; on the day of its next event it happens once by itself
 *             an easel (how: "paint" in the picture) needs art: a file {paints, pots, pictures: [{name, strokes: [[paint, width, [x, y, ...]]]}]} on a sheet of 440 x 660; each tap paints the next one
 *   in info:  choose: [{option, name, icon, color, small}]   an input_select as big buttons side by side.  remote.volume: [players, or {entity: a remote, VOLUME_UP, VOLUME_DOWN, VOLUME_MUTE: its names for these keys}] that turn the sound up and down themselves, before the remote is asked to
 *             sound: a window of its own for a speaker: what is in the file `sound.from`, without what `sound.without` names.  {also: [{entity, name}] other places it can play, music: [{name, icon, title: a Plex playlist, shuffle} or {name, icon, station}], library: "Music",
 *             mark: script.x  (kind: people) lets a visitor without a phone come and go by hand, in their window
 *             panel: {from, name}  a window of its own, described in a settings file (see _about): a film or picture on top, then switches, numbers, readings and what happened lately.  Also for an entry of `house`
 *             say: {script, phrases: [...], languages: [{name, code}]}, sounds: [{name, icon, url}], books: [{entity, reader, name}], book: {domain, service}}
 *             wash: {turn, pause, start, course, power}      a washing machine: clothes tumble on the flat spot with the region's name while it runs, a tap opens its buttons. turn: an input_text with the person who
 *             hangs it out ("" nobody): their picture flashes above the machine until it is tapped
 *   house:    [chip, ...]           the whole house at a glance, on the picture itself: on a phone above it, on a PC in its emptiest corner
 *             {entity, name, icon, words: [off, on] or {state: word}, path | tap: "toggle" | "run", when: {entity, state | not}, lights_up: [states], left, warn, battery, said}     a chip. when: only shows then
 *                 tap: more about it unless path (opens that page), "toggle" (entity can be a list) or "run" (a script). left: the attribute with the time it still takes. said: what a tap answers
 *             {kind: "people", entity: a group, busy: {person: entity}}        round pictures, those who are out in grey; visitors at home as well; a red dot while `busy` says "Busy"
 *             {kind: "lights", groups: [{name, lights: [...]}]}                how many are on; tap: which, and switch them off
 *             {kind: "weather", entity}    {kind: "climate", entity, zones: [...], path}    {kind: "power", entity: solar, grid: meter (below 0: from the grid)}
 *             {kind: "bins", bins: [{entity, color, name}]}  who is next to go out     {kind: "playing", entity: [...], path}  what plays where, only while something does. With sound: {from} (see info) a tap opens that speaker's window; books: [speakers that read books], remotes: {player: {entity, name, remote}} for a TV
 *             people, more: photos: {sensor: "sensor.photos_", folder: "/media/local/people/"}   a tap shows the person with these photos: the sensor of each has the attribute photos: [{file, date, place, age, with, face: [x, y, size], ratio}]
 *                 charge: {person: the battery of the phone}, choose: [{option, name, icon}] the buttons for `busy`
 *   notes:    a to-do list: hold a spot (or press Note) to write something down about it
 *   start_turned: true                open on the turned side (each device remembers the side used last)
 *   lamp_day / lamp_night / moon      strength of the lamps by day and night, and of the light at night without lamps
 *   tint                              how much a lamp in a real colour takes daylight's place where it shines (0: only adds its light)
 *
 * Load the file with ?tag=<name> to register the card under another element name, next to an older version.
 */
const ISO_VERSION = "0.9.10";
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
// A handful of spots spread evenly over a shape
const dotted = (poly) => {
  const [xs, ys] = [0, 1].map((i) => poly.map((p) => p[i])), at = (v, t) => lerp(Math.min(...v), Math.max(...v), (t + 0.5) / 9), all = Array.from({ length: 81 }, (_, i) => [at(xs, i % 9), at(ys, Math.floor(i / 9))]), own = all.filter((p) => !apart(p, poly));
  return own.length ? own : all;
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
let booth = null, shelf = null;      // what the Plex music library offers
let panels = null;      // the settings of the windows of _about, the same for all pages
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
  // cloth that slides along a rail: each half is pushed together towards its fixed edge, folds and all. t: the picture with the cloth all the way drawn, d2: that cloth by itself, d1: where it shows then, so
  // what stands in front stays there. at: how far it is drawn, how much the hem hangs behind, height; e1, e2: fixed edge, width when drawn and when pushed together (cm, from the middle to the right)
  drape: FRAGMENT(`uniform sampler2D d1, d2; uniform vec4 box, b1, b2, e1, e2; uniform vec3 at; uniform vec2 size, mid, inv, along, up, right; uniform float k2;
    vec3 lit(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
    vec4 pick(sampler2D s, vec2 p) { return any(lessThan(p, vec2(0.))) || any(greaterThan(p, vec2(1.))) ? vec4(0.) : texture(s, p); }
    vec3 half_(vec4 e, float x, float low) {       // how much of the pixel this half covers, which spot of the drawn cloth hangs there, how far its open edge is
      if (e.y == 0.) return vec3(0.);
      float w = mix(e.z, e.y, at.x) - sign(e.y) * at.y * low, f = (x - e.x) / w;
      return vec3(clamp((1. - f) * abs(w) / length(along) + .5, 0., 1.), e.x + f * e.y, (1. - f) * abs(w));
    }
    void main() {
      vec2 q = box.xy + uv * box.zw, d = q * size - mid; float x = dot(along, d), h = dot(inv, d), low = pow(clamp(.5 - h / at.z, 0., 1.), 1.6);
      vec3 a = half_(e1, x, low), b = half_(e2, x, low), c = a.x >= b.x ? a : b; vec2 p = q + right * (c.y - x) / size;
      vec4 A = pick(d2, (p - b2.xy) / b2.zw), B = texture(t, uv);
      for (int i = 1; i < 4 && A.a < .9; i++) A = pick(d2, (p + up * float(i) * 2.5 / size - b2.xy) / b2.zw);      // just below the hem: its folds have moved
      float m = pick(d1, (q - b1.xy) / b1.zw).a, near = smoothstep(.96, 1., at.x), cov = c.x * m * smoothstep(0., .07, at.x), rest = smoothstep(.82, 1., at.x) * (1. - cov) * (m > .02 ? c.x : 1.);      // rest: the wall around it, in its shade
      vec3 cloth = mix(lit(A.rgb) * k2 * mix(.55, 1., smoothstep(-.5, 5., c.z)), lit(B.rgb), near);
      o = vec4((cloth * cov + lit(B.rgb) * B.a * rest) * gain.rgb, (cov + B.a * rest) * gain.a);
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
      this.prog[name] = { p, ...Object.fromEntries(["box", "gain", "size", "mid", "inv", "along", "up", "right", "at", "d1", "d2", "b1", "b2", "e1", "e2", "k2", "level"].map((u) => [u, gl.getUniformLocation(p, u)])) };
    }
    gl.useProgram(this.prog.tint.p);
    gl.uniform1i(this.prog.tint.d1, 1); gl.uniform1i(this.prog.tint.d2, 2);
    gl.useProgram(this.prog.drape.p);
    gl.uniform1i(this.prog.drape.d1, 1); gl.uniform1i(this.prog.drape.d2, 2);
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

  // groups: [{k, draws: [[layer, [r, g, b], alpha, tint], ...], shutter, drape}]. The first is the room, the others lie on top of it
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
      const r = g.drape;
      if (r) {
        const p = this.prog.drape, [a, b, c, d] = [...r.u, ...r.v], e = a * d - b * c;
        gl.useProgram(p.p);
        gl.uniform2f(p.size, W, H); gl.uniform2f(p.mid, ...r.c); gl.uniform2f(p.inv, -b / e, a / e); gl.uniform2f(p.along, d / e, -c / e); gl.uniform2f(p.up, c, d); gl.uniform2f(p.right, a, b);
        gl.uniform3f(p.at, r.at, r.lag, r.h); gl.uniform4fv(p.b1, part(r.mask));
        [0, 1].forEach((n) => gl.uniform4f(p[`e${n + 1}`], ...(r.ends[n] || [0, 0, 0]), 0));
      }
      for (const [layer, rgb, a, tint] of g.draws) {
        if (tint) { this._tint(layer, rgb, tint, part); continue; }
        if (r) {
          const own = r.clean(layer), p = this.prog.drape;
          [r.mask, own].forEach((l, n) => { gl.activeTexture(gl.TEXTURE1 + n); gl.bindTexture(gl.TEXTURE_2D, this.tex.get(l)); });
          gl.activeTexture(gl.TEXTURE0);
          gl.useProgram(p.p);
          gl.uniform4fv(p.b2, part(own)); gl.uniform1f(p.k2, own.gain / layer.gain);
        }
        this._draw(r ? "drape" : s ? "shutter" : "layer", this.tex.get(layer), part(layer), [...rgb.map((v) => v * layer.gain), a]);
      }
      if (!i) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.room.f);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this._draw("over", this.part.t, all, [0, 0, 0, g.drape ? 1 : g.k]);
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

// ------------------------------------------------------------------ what is on the TV
// The apps of an Android TV by their package: what people call them, two colours, and how their sign is drawn. A sign stands in for the screen while there is no picture of it: film apps don't let theirs be copied
const APPS = {
  "com.plexapp.android": ["Plex", "#33373c", "#0e1012", "plex"], "com.google.android.youtube.tv": ["YouTube", "#3a1418", "#0b0b0d", "youtube"], "com.google.android.youtube.tvkids": ["YouTube Kids", "#7a1620", "#1a0608"],
  "au.net.abc.iview": ["iview", "#0d6a76", "#04141d", "iview"], "au.com.kayosports.tv": ["Kayo", "#0b3b23", "#040907", "kayo"], "com.sbs.ondemand.tv": ["SBS On Demand", "#3a2c10", "#0c0a08", "sbs"],
  "com.netflix.ninja": ["Netflix", "#7d0a10", "#140203"], "com.amazon.amazonvideo.livingroom": ["Prime Video", "#0f6fae", "#06131f"], "com.disney.disneyplus": ["Disney+", "#1b3a94", "#050a20"], "au.com.stan.and": ["Stan", "#0a56b8", "#04101f"],
  "com.spotify.tv.android": ["Spotify", "#11713a", "#06140c"], "org.videolan.vlc": ["VLC", "#b85a00", "#1c0f04"], "app.alextran.immich": ["Immich", "#3b4aa8", "#0b0e20"], "com.alexvas.dvr.pro": ["tinyCam", "#2b5f8a", "#08131d"],
  "com.android.vending": ["Play Store", "#1f6f58", "#07170f"], "com.android.tv.settings": ["Settings", "#3c4658", "#10141c"], "com.google.android.tvlauncher": ["Home screen", "#33507c", "#0c1220", "home"], "com.google.android.apps.tv.launcherx": ["Home screen", "#33507c", "#0c1220", "home"],
};
const appOf = (id = "", names) => {
  const own = names?.[id], known = APPS[id] || Object.values(APPS).find((a) => a[0].toLowerCase() === String(own || id).toLowerCase()), hue = [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  const part = /^\w+(\.\w+)+$/.test(id) ? id.split(".").find((p) => !/^(com|org|net|au|co|io|app|tv|android)$/.test(p)) || id : "", name = own || known?.[0] || (part ? part[0].toUpperCase() + part.slice(1) : id);
  return { name, look: known?.[3] || (/home/i.test(name) ? "home" : ""), colors: known ? known.slice(1, 3) : [`hsl(${hue} 42% 34%)`, `hsl(${hue} 50% 8%)`] };
};
const loop = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return `${(34 * Math.cos(t)).toFixed(1)} ${(13.5 * Math.sin(3 * t)).toFixed(1)}`; }).join("L");
const lettering = (s, y, size, more = "") => `<text text-anchor="middle" y="${y}" font-size="${size}" font-family="Roboto, Segoe UI, sans-serif" fill="#fff" ${more}>${esc(s)}</text>`;
const band = '<g transform="skewX(-18)"><rect class="sweep" x="-13" y="-60" width="26" height="120" fill="#fff" opacity=".075"/></g>';
// 160 x 90, from the middle
const ART = {
  iview: () => { const all = `M${loop(0, Math.PI * 2, 132)}Z`, line = (d, w, c, more = "") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${more}/>`; return `<g transform="translate(0 -10)">${line(all, 15, "#2fe3d5", 'opacity=".14"')}${line(all, 5.6, "#f3fdff")}${line(all, 5.6, "#22cfc2", 'class="run" pathLength="100" stroke-dasharray="17 83" stroke-linecap="round"')}${[1, 4].map((k) => [[0.16, 9.6, "#0a4653"], [0.19, 5.6, "#f3fdff"]].map(([r, w, c]) => line(`M${loop((k * Math.PI) / 3 - r, (k * Math.PI) / 3 + r, 8)}`, w, c)).join("")).join("")}</g>${lettering("iview", 30, 19, 'font-weight="700" letter-spacing="-.4"')}`; },
  kayo: () => `<g transform="skewX(-16)">${[[-30, 7, 0.9, 0], [-4, 3, 0.6, 0.5], [17, 11, 0.75, 1.1], [34, 4, 0.5, 1.6]].map(([y, h, o, d]) => `<rect class="streak" style="animation-delay:-${d}s" x="-46" y="${y}" width="92" height="${h}" rx="${h / 2}" fill="#21d45f" opacity="${o * 0.26}"/>`).join("")}</g>${lettering("KAYO", 11, 41, 'font-weight="900" font-style="italic" letter-spacing="-1.5" style="fill:#2bea6c"')}${lettering("SPORTS", 25, 8.5, 'font-weight="700" letter-spacing="5.4" opacity=".85" dx="2.7"')}`,
  youtube: () => `<g class="beat"><rect x="-27" y="-30" width="54" height="38" rx="10.5" fill="#ff0a32"/><path d="M-7.5 -20.6L10.5 -11L-7.5 -1.4Z" fill="#fff"/></g>${lettering("YouTube", 29, 18, 'font-weight="700" letter-spacing="-.9"')}`,
  plex: (id) => `<defs><linearGradient id="${id}x" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc62e"/><stop offset="1" stop-color="#d8860b"/></linearGradient></defs><path class="beat" d="M-15 -33H2L19 -10.5L2 12H-15L2 -10.5Z" fill="url(#${id}x)"/>${lettering("plex", 32, 20, 'font-weight="700" letter-spacing="-.2"')}${band}`,
  sbs: () => `<g transform="translate(0 -11) rotate(24)">${[-2, -1, 0, 1, 2].map((k, i) => { const a = k * 8.6, b = k * 3.2, w = 3.5 - Math.abs(k) * 0.35, r = 19 - Math.abs(k) * 2.6; return `<path class="glow" style="animation-delay:${i * 0.22}s" d="M${b} ${-r}Q${a * 1.45 - w} 0 ${b} ${r}Q${a * 1.45 + w * 1.9} 0 ${b} ${-r}Z" fill="#ffb81c"/>`; }).join("")}</g>${lettering("SBS On Demand", 29, 13.5, 'font-weight="700"')}`,
  home: (id, name) => `<path d="M0 -33L-22 -12.5H-15.5V6H-5V-6H5V6H15.5V-12.5H22Z" fill="#dbe8ff"/>${lettering(name, 27, 14, 'font-weight="600"')}${band}`,
  any: (id, name) => { const words = String(name).split(" "), two = name.length > 11 && words.length > 1, lines = two ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [name], size = Math.min(30, 236 / Math.max(6, ...lines.map((l) => l.length))); return `${lines.map((l, i) => lettering(l, size * (0.35 + (i - (lines.length - 1) / 2) * 1.12) - 3, size.toFixed(1), 'font-weight="700" letter-spacing="-.3"')).join("")}${band}`; },
};
let signs = 0;
// The sign of an app, to go into an <svg viewBox="-80 -45 160 90">. Below it what plays, or three dancing bars while something does
const signOf = (app, { title, plays, rests } = {}) => {
  const id = `sign${++signs}`, foot = title ? lettering(title.length > 36 ? `${title.slice(0, 35)}…` : title, 41, 7.4, 'opacity=".88"') : plays ? `<g class="bars" fill="#fff" opacity=".85">${[0, 1, 2, 3].map((i) => `<rect x="${i * 4.4 - 8.2}" y="34.5" width="3" height="7.5" rx="1" style="animation-delay:-${[0.3, 0.9, 0.1, 0.6][i]}s"/>`).join("")}</g>` : rests ? '<path d="M-4.4 34.5h3v7.5h-3zM1.4 34.5h3v7.5h-3z" fill="#fff" opacity=".85"/>' : "";
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${app.colors[0]}"/><stop offset="1" stop-color="${app.colors[1]}"/></linearGradient></defs><rect x="-130" y="-70" width="260" height="140" fill="url(#${id})"/><g${foot ? ' transform="translate(0 -4)"' : ""}>${(ART[app.look] || ART.any)(id, app.name)}</g>${foot}`;
};

// Black all over, or as good as
const black = (x, w, h) => x.getImageData(0, 0, w, h).data.reduce((n, v, i) => n + (i % 4 < 3 && v > 22), 0) <= 40;
// The first picture of a short clip (or a picture as it is) as something an <img> can show, and whether there is anything to see on it
const firstPicture = async (blob) => {
  const at = URL.createObjectURL(blob), film = /^video/.test(blob.type), el = document.createElement(film ? "video" : "img"), c = document.createElement("canvas"), s = document.createElement("canvas");
  try {
    if (film) {
      await new Promise((ok, no) => {
        const late = setTimeout(() => no(new Error("no picture in time")), 7000), seen = () => { if (el.readyState < 2) return; clearTimeout(late); if (el.requestVideoFrameCallback) { el.requestVideoFrameCallback(ok); setTimeout(ok, 450); } else setTimeout(ok, 60); };
        el.muted = el.playsInline = true; el.preload = "auto";
        for (const n of ["loadeddata", "canplay", "seeked"]) el.addEventListener(n, seen);
        el.onerror = () => { clearTimeout(late); no(new Error("can't be read")); };
        el.onloadedmetadata = () => { el.play()?.catch(() => {}); };      // some phones only fetch the picture once they are asked to play it
        el.src = at;
      });
      el.pause();
    } else { el.src = at; await el.decode(); }
    const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight, k = Math.min(1, 960 / w), look = s.getContext("2d", { willReadFrequently: true });
    c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(el, 0, 0, c.width, c.height);
    s.width = 32; s.height = 18; look.drawImage(c, 0, 0, 32, 18);
    if (black(look, 32, 18)) return { dark: true };
    const url = URL.createObjectURL(await new Promise((f) => c.toBlob(f, "image/jpeg", 0.87))), ready = new Image();
    ready.src = url; await ready.decode().catch(() => {});      // so that it doesn't flicker when it takes the last one's place
    return { url };
  } finally { if (film) { el.onerror = null; el.removeAttribute("src"); el.load(); } URL.revokeObjectURL(at); }
};
// One per address, for every card and the remote alike: {url, id: the app, at, plays} the last look; due: when the next one is, key: what it is about, dark: {app: until}, fails
const looks = {};
let touched = Date.now();     // when somebody last did something: a page that was left open doesn't go on asking the TV
for (const n of ["pointerdown", "pointermove", "keydown", "wheel"]) window.addEventListener(n, () => { touched = Date.now(); }, { capture: true, passive: true });

// ------------------------------------------------------------------ things that move
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), span = (t, a, b) => clamp((t - a) / (b - a), 0, 1), smooth = (t) => { const p = clamp(t, 0, 1); return p * p * (3 - 2 * p); }, pick = (a) => a[Math.floor(Math.random() * a.length)];
const still = matchMedia("(prefers-reduced-motion: reduce)");
document.addEventListener("visibilitychange", () => { if (!document.hidden) redraw(); });

// A page that stays open keeps the card it started with, while new pictures do come in. So when this file lies in a folder named after its version, with a card.json next to that folder
// that says which version is wanted, the page loads itself again once there is another one: as it comes back into view, or after a quiet while. Never while something is open or plays, and once per version
const NEWS = /\/\d+\.\d+\.\d+\/[^/]*$/.test(new URL(import.meta.url).pathname) ? new URL("../card.json", import.meta.url).href : null, QUIET = 45e3;
let newer = null, asked = 0;
const inUse = () => Date.now() - touched < QUIET || /[?&]edit=1/.test(location.search) || [...cards].some((c) => c._page || c._busy || c._show_ || c.shadowRoot?.querySelector("dialog[open]"));
const renew = () => {
  if (!newer || document.hidden || !cards.size || inUse()) return;
  try { if (sessionStorage.getItem("iso-room renewed") === newer) return; sessionStorage.setItem("iso-room renewed", newer); } catch { return; }      // without a memory it could go on forever
  location.reload();
};
const news = async () => {
  if (document.hidden || !cards.size) return;
  if (Date.now() - asked > 6e4) {
    asked = Date.now();
    try { const r = await fetch(NEWS, { cache: "no-store" }), v = r.ok && (await r.json()).version; if (v) newer = v === ISO_VERSION ? null : v; } catch { asked = 0; /* no connection: next time */ }
  }
  renew();
};
if (NEWS) { document.addEventListener("visibilitychange", news); setInterval(() => (newer || Date.now() - asked > 6e5 ? news() : 0), 15e3); }

// A soft round light. Each colour is drawn once
const lights = {};
const shine = (x, color, cx, cy, r, k = 1) => {
  if (!lights[color]) {
    const c = lights[color] = document.createElement("canvas"), g = c.getContext("2d"), q = ((c.width = c.height = 64), g.createRadialGradient(32, 32, 0, 32, 32, 32));
    for (const [o, a] of [[0, 1], [0.2, 0.55], [0.5, 0.16], [1, 0]]) q.addColorStop(o, `rgba(${color},${a})`);
    g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  }
  const was = x.globalAlpha;
  x.globalAlpha = was * clamp(k, 0, 1);
  x.drawImage(lights[color], cx - r, cy - r, 2 * r, 2 * r);
  x.globalAlpha = was;
};
const SHAPES = {
  star(x) { for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.17 : 1, a = (i * Math.PI) / 4; x.lineTo(r * Math.sin(a), -r * Math.cos(a)); } },
  heart(x) { x.moveTo(0, 0.95); x.bezierCurveTo(-1.55, -0.2, -0.8, -1.2, 0, -0.42); x.bezierCurveTo(0.8, -1.2, 1.55, -0.2, 0, 0.95); },
  note(x) { x.ellipse(-0.28, 0.72, 0.38, 0.27, -0.35, 0, TAU); x.rect(-0.02, -0.95, 0.12, 1.65); x.moveTo(0.02, -0.95); x.quadraticCurveTo(0.15, -0.5, 0.62, -0.3); x.quadraticCurveTo(0.72, 0.05, 0.5, 0.3); x.quadraticCurveTo(0.55, -0.15, 0.02, -0.3); },
  petal(x) { x.moveTo(0, -1); x.quadraticCurveTo(0.95, -0.2, 0, 1); x.quadraticCurveTo(-0.95, -0.2, 0, -1); },
  dot(x) { x.arc(0, 0, 1, 0, TAU); },
};
// Small things that fly for a moment. Each: x, y, vx, vy (a second), g (how it falls), sway, size, life (seconds), shape, color, spin, halo (a light around it; wide: how many times its size, glow: how strong), wait (seconds before it comes)
class Swarm {
  constructor() { this.all = []; }

  add(p) { this.all.push({ vx: 0, vy: 0, g: 0, sway: 0, spin: 0, turn: 0, size: 4, life: 1, shape: "star", color: "#fff", at: rnd(0, 7), t: -(p.wait || 0), ...p }); }

  draw(x, dt) {
    this.all = this.all.filter((p) => (p.t += dt) < p.life);
    for (const p of this.all) {
      if (p.t < 0) continue;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.t / p.life, k = Math.min(1, f * 7) * Math.min(1, (1 - f) / 0.4), r = p.size * (0.45 + 0.55 * Math.min(1, f * 5));
      x.save();
      x.translate(p.x + p.sway * Math.sin(p.at + p.t * 3.4), p.y);
      x.globalAlpha = k * (p.alpha ?? 1);
      if (p.halo) shine(x, p.halo, 0, 0, r * (p.wide || 3), p.glow || 0.75);
      x.rotate(p.turn + p.spin * p.t);
      x.scale(r, r);
      x.fillStyle = p.color;
      x.beginPath(); SHAPES[p.shape](x); x.fill();
      x.restore();
    }
    return this.all.length > 0;
  }
}

// Sounds, made here from nothing, for the phone or the computer that was tapped. Each gives the samples of one stroke, -1 to 1
const INSTRUMENTS = {
  piano(sr, m) {
    const f = 440 * 2 ** ((m - 69) / 12), n = Math.round(sr * clamp(2.6 - (m - 48) * 0.022, 1.1, 2.6)), out = new Float32Array(n), slow = 1.5 * 2 ** (-(m - 60) / 26);
    for (let k = 1; k <= 12; k++) {
      const g = f * k * Math.sqrt(1 + 0.00035 * k * k), a = (0.42 * Math.abs(Math.sin((Math.PI * k) / 7.3))) / k ** 1.05;
      if (g > sr * 0.42) break;
      for (const cent of [-0.0002, 0.0002]) {      // two strings, a hair apart
        const w = (TAU * g * (1 + cent)) / sr, c = 2 * Math.cos(w), fade = Math.exp(-(1 + 0.42 * k) / (slow * sr));
        let y1 = -Math.sin(w), y2 = -Math.sin(2 * w), e = a;
        for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; out[i] += y * e; e *= fade; }
      }
    }
    let low = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; low += (rnd(-1, 1) - low) * 0.12; out[i] = (out[i] + low * 0.5 * Math.exp(-t * 90)) * Math.min(1, t / 0.002) * Math.min(1, (n - i) / (sr * 0.12)); }
    return out;
  },
  kick: (sr) => stroke(sr, 0.5, (t, s) => { s.p += (TAU * (46 + 125 * Math.exp(-t * 32))) / sr; return Math.sin(s.p) * Math.exp(-t * 8.5) * 1.05 + rnd(-1, 1) * 0.25 * Math.exp(-t * 220); }),
  snare: (sr) => stroke(sr, 0.34, (t, s) => { const x = rnd(-1, 1), y = x - s.a; s.a = x; s.p += (TAU * (182 + 60 * Math.exp(-t * 60))) / sr; return y * 0.4 * Math.exp(-t * 15) + (Math.sin(s.p) * 0.55 + Math.sin(s.p * 1.78) * 0.25) * Math.exp(-t * 24); }),
  tom: (sr, f) => stroke(sr, 0.7, (t, s) => { s.p += (TAU * f * (1 + 0.55 * Math.exp(-t * 24))) / sr; return (Math.sin(s.p) + 0.22 * Math.sin(s.p * 1.59)) * 0.8 * Math.exp(-t * 6.2) + rnd(-1, 1) * 0.16 * Math.exp(-t * 90); }),
  cymbal: (sr, long) => stroke(sr, long ? 2.4 : 0.5, (t, s) => { let m = 0; for (const f of [317, 421, 553, 799, 1049, 1381]) m += (t * f * 3.1) % 1 < 0.5 ? 1 : -1; const x = m / 6 * 0.6 + rnd(-1, 1) * 0.7, y = x - s.a, z = y - s.b; s.a = x; s.b = y; return z * (long ? 0.6 * Math.exp(-t * 2.1) : 0.34 * Math.exp(-t * 9)); }),
  roar(sr) {
    const T = 2.7, form = [[1, 0.15], [0.75, 0.17], [0.4, 0.2]].map(([g, q]) => ({ g, q, a: 0, b: 0 }));
    let ph = 0, slow = 0, breath = 0;
    return stroke(sr, T, (t) => {
      const up = smooth(t / 0.32), down = smooth((t - 1.25) / 1.3), open = up * (1 - 0.75 * down);
      slow += (rnd(-1, 1) - slow) * 0.004; breath += (rnd(-1, 1) - breath) * 0.35;
      ph += ((68 + 72 * open) * (1 + 1.1 * slow + 0.03 * Math.sin(t * 34))) / sr;
      const saw = (q) => 1 - 2 * (q % 1), rough = 0.62 + 0.38 * Math.sin(TAU * 27 * t + 5 * Math.sin(t * 9)), src = (saw(ph) * 0.7 + saw(ph / 2) * 0.55) * rough + breath * (0.35 + 0.5 * down);
      let y = 0;
      [300 + 420 * open, 780 + 420 * open, 2300].forEach((f, i) => { const o = form[i], w = 2 * Math.sin((Math.PI * f) / sr); o.a += w * o.b; const high = src - o.a - o.q * 2.2 * o.b; o.b += w * high; y += o.b * o.g; });      // throat and mouth
      return Math.tanh(y * 2.4) * Math.min(1, t / 0.07) * smooth((T - t) / 0.75);
    });
  },
};
const stroke = (sr, secs, f) => { const out = new Float32Array(Math.round(sr * secs)), s = { p: 0, a: 0, b: 0 }, n = out.length; for (let i = 0; i < n; i++) out[i] = f(i / sr, s) * Math.min(1, (n - i) / (sr * 0.02)); return out; };
let hall = null;      // one for all cards: {ctx, out, made}
// strokes: [{t, play: [instrument, what], v}] t in seconds. -> {at: when it began (performance.now), stop}. Called straight from a tap: browsers allow no sound otherwise
const perform = (strokes, loud = 0.8) => {
  let from = performance.now() + 120;
  const show = { at: () => from, stop() {}, sound: false };
  try {
    if (!hall) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)(), out = ctx.createDynamicsCompressor(), room = ctx.createConvolver(), wet = ctx.createGain(), n = Math.round(ctx.sampleRate * 1.1), ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (const c of [0, 1]) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += (rnd(-1, 1) - low) * 0.4; d[i] = low * Math.exp((-5.5 * i) / n); } }
      room.buffer = ir; wet.gain.value = 0.16; out.threshold.value = -9; out.ratio.value = 5; out.connect(ctx.destination); room.connect(wet).connect(out);
      hall = { ctx, out, room, made: {} };
    }
    const { ctx, out, room, made } = hall, all = ctx.createGain();
    ctx.resume?.()?.catch?.(() => {});
    all.gain.value = loud; all.connect(out); all.connect(room);
    for (const s of strokes) { const k = s.play.join(" "); if (!made[k]) { const d = INSTRUMENTS[s.play[0]](ctx.sampleRate, s.play[1]), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.getChannelData(0).set(d); made[k] = b; } }
    const begin = ctx.currentTime + 0.12, nodes = strokes.map((s) => { const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = made[s.play.join(" ")]; g.gain.value = s.v ?? 1; n.connect(g).connect(all); n.start(begin + s.t); return n; });
    const late = (ctx.outputLatency || ctx.baseLatency || 0) * 1000, t0 = performance.now() + (begin - ctx.currentTime) * 1000 + late;
    from = t0; show.sound = true;
    show.at = () => (ctx.state === "running" ? (from = lerp(from, performance.now() + (begin - ctx.currentTime) * 1000 + late, 0.05)) : from);      // the picture keeps time with what is heard
    show.stop = () => { const t = ctx.currentTime; all.gain.setValueAtTime(loud, t); all.gain.linearRampToValueAtTime(0, t + 0.15); for (const n of nodes) try { n.stop(t + 0.2); } catch {} setTimeout(() => all.disconnect(), 400); };
  } catch (e) { console.warn("iso-room-card: no sound", e); }
  return show;
};
// The drums: [beat, drum, how hard]. R and L: which stick
const GROOVE = (() => {
  const B = 60 / 118, out = [], hit = (b, on, v = 1, hand = "") => out.push({ t: b * B, on, v, hand, play: on === "cymbal" ? ["cymbal", v > 0.9 ? 1 : 0] : on.startsWith("tom") || on === "floor" ? ["tom", { tom1: 168, tom2: 132, floor: 88 }[on]] : [on] });
  for (let bar = 0; bar < 3; bar++) { const b = bar * 4; for (let i = 0; i < 8; i++) hit(b + i / 2, "cymbal", i % 2 ? 0.45 : 0.75, "R"); for (const k of bar === 1 ? [0, 1.5, 2.5] : [0, 2, 2.5]) hit(b + k, "kick"); for (const k of [1, 3]) hit(b + k, "snare", 1, "L"); if (bar) hit(b + 3.75, "snare", 0.4, "L"); }
  ["snare", "tom1", "tom2", "floor"].forEach((d, n) => { for (let i = 0; i < 4; i++) hit(12 + n + i / 4, d, 0.7 + 0.1 * i, i % 2 ? "L" : "R"); });
  for (const k of [12, 13, 14, 15]) hit(k, "kick", 0.7);
  hit(16, "cymbal", 1, "R"); hit(16, "kick"); hit(16, "snare", 0.8, "L"); hit(17, "snare", 0.8, "L"); hit(17.5, "floor", 0.9, "L"); hit(18, "cymbal", 1, "R"); hit(18, "kick");
  return out.sort((a, b) => a.t - b.t);
})();
// The piano's pieces, all long out of copyright. Two lines each, right and left hand: notes one after the other, "+" together, "/n" how many steps long (1 if nothing is said), "." a rest
const PIECES = (() => {
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, num = (s) => 12 * (+s.slice(-1) + 1) + N[s[0]] + (s[1] === "#" ? 1 : 0);
  const piece = (title, by, step, right, left, slow = 1) => {
    const notes = [];
    let end = 0;
    for (const [hand, line] of [right, left].entries()) {
      let at = 0;
      for (const w of line.split(/[\s|]+/).filter(Boolean)) {
        const [what, n = 1] = w.split("/");
        if (what !== ".") what.split("+").forEach((s, i) => notes.push({ t: at * step + i * 0.012, key: num(s), hand, v: hand ? 0.5 : 0.82, play: ["piano", num(s)] }));
        at += +n;
      }
      end = Math.max(end, at);
    }
    const last = end * step, from = last * 0.9;      // it slows down a little towards the end
    for (const g of notes) if (g.t > from) g.t += ((g.t - from) ** 2 / (last - from)) * 0.45 * slow;
    notes.sort((a, b) => a.t - b.t);
    return { title, by, notes, secs: Math.ceil(notes.at(-1).t + 2.6) };
  };
  const bach = ["C4 E4 G4 C5 E5", "C4 D4 A4 D5 F5", "B3 D4 G4 D5 F5", "C4 E4 G4 C5 E5", "C4 E4 A4 E5 A5", "C4 D4 F#4 A4 D5", "B3 D4 G4 D5 G5", "B3 C4 E4 G4 C5", "A3 C4 E4 G4 C5", "D3 A3 D4 F#4 C5", "G3 B3 D4 G4 B4"].map((b) => b.split(" "));
  const elise = ["E5 D#5 E5 B4 D5 C5|./6", "A4/3 C4 E4 A4|A2 E3 A3 ./3", "B4/3 E4 G#4 B4|E2 E3 G#3 ./3", "C5/3 E4 E5 D#5|A2 E3 A3 ./3", "E5 D#5 E5 B4 D5 C5|./6", "A4/3 C4 E4 A4|A2 E3 A3 ./3", "B4/3 E4 C5 B4|E2 E3 G#3 ./3"];
  const fuer = ["E5 D#5|./2", ...elise, "A4/3 B4 C5 D5|A2 E3 A3 ./3", "E5/3 G4 F5 E5|C3 G3 C4 ./3", "D5/3 F4 E5 D5|G2 G3 B3 ./3", "C5/3 E4 D5 C5|A2 E3 A3 ./3", "B4/2 E4 E5 E5 D#5|E2 E3 ./4", ...elise, "A4/6|A2 E3 A3 ./3"].map((b) => b.split("|"));
  const roll = { D: "D3 A3 D4 F#4", A: "A2 E3 A3 C#4", b: "B2 F#3 B3 D4", f: "F#2 C#3 F#3 A3", G: "G2 D3 G3 B3" }, ground = ["D", "A", "b", "f", "G", "D", "G", "A"].map((c) => roll[c]).join(" ");
  const rag = { C: "C3 E3+G3+C4 G2 E3+G3+C4", F: "F2 F3+A3+C4 C3 F3+A3+C4", G: "G2 E3+G3+C4 G2 F3+G3+B3", D: "D3 F#3+A3+C4 A2 F#3+A3+C4", H: "G2 F3+G3+B3 D3 F3+G3+B3" }, oom = (bars) => bars.split("").map((c) => rag[c].split(" ").map((w) => `${w}/2`).join(" ")).join(" ");
  return [
    piece("Für Elise", "Beethoven", 0.18, fuer.map((b) => b[0]).join(" "), fuer.map((b) => b[1]).join(" ")),
    piece("Prelude in C", "Bach", 0.15, [...bach.map(([, , c, d, e]) => `./2 ${c} ${d} ${e} ${c} ${d} ${e}`).flatMap((h) => [h, h]), "C5+E5+G5/8"].join(" "), [...bach.map(([a, b_]) => `${a} ${b_}/7`).flatMap((h) => [h, h]), "C3+G3+C4/8"].join(" ")),
    piece("Minuet in G", "Petzold, from Bach's notebook", 0.225,
      "D5/2 G4 A4 B4 C5 | D5/2 G4/2 G4/2 | E5/2 C5 D5 E5 F#5 | G5/2 G4/2 G4/2 | C5/2 D5 C5 B4 A4 | B4/2 C5 B4 A4 G4 | F#4/2 G4 A4 B4 G4 | A4/6 | D5/2 G4 A4 B4 C5 | D5/2 G4/2 G4/2 | E5/2 C5 D5 E5 F#5 | G5/2 G4/2 G4/2 | C5/2 D5 C5 B4 A4 | B4/2 C5 B4 A4 G4 | A4/2 B4 A4 G4 F#4 | G4/6",
      "G3+B3+D4/4 A3/2 | B3/6 | C4/6 | B3/6 | A3/6 | G3/6 | D4/2 B3/2 G3/2 | D4/2 D3 C4 B3 A3 | B3/4 A3/2 | G3/2 B3/2 G3/2 | C4/6 | B3/2 C4 B3 A3 G3 | A3/4 F#3/2 | G3/4 B3/2 | C4/2 D4/2 D3/2 | G2+G3/6"),
    piece("Moonlight Sonata", "Beethoven", 0.31,
      "G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 | G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 G#3 C#4 E4 | A3 C#4 E4 A3 C#4 E4 A3 D4 F#4 A3 D4 F#4 | G#3 C4 F#4 G#3 C#4 E4 G#3 C#4 D#4 F#3 C4 D#4 | E3 G#3 C#4 G#3 C#4 E4 G#3 C#4 E4 G#3+G#4 C#4 E4 | G#3+G#4 D#4 F#4 G#3 D#4 F#4 G#3 D#4 F#4 G#3+G#4 D#4 F#4 | G#3+G#4 C#4 E4/6",
      "C#2+C#3/12 | B1+B2/12 | A1+A2/6 F#1+F#2/6 | G#1+G#2/6 G#1+G#2/6 | C#2+G#2+C#3/12 | C2+G#2+C3/12 | C#2+C#3/8", 0.6),
    piece("The Entertainer", "Joplin", 0.17,
      "D4 D#4 | E4 C5/2 E4 C5/2 E4 C5/6 C5 D5 D#5 | E5 C5 D5 E5/2 B4 D5/2 | C5/6 D4 D#4 | E4 C5/2 E4 C5/2 E4 C5/7 A4 G4 | F#4 A4 C5 E5/2 D5 C5 A4 | D5/6 D4 D#4 | E4 C5/2 E4 C5/2 E4 C5/6 C5 D5 D#5 | E5 C5 D5 E5/2 B4 D5/2 | C5/6 C5 D5 | E5 C5 D5 E5/2 C5 D5 C5 | E5 C5 D5 E5/2 C5 D5 C5 | E5 C5 D5 E5/2 B4 D5/2 | E4+G4+C5/8",
      `./2 ${oom("CFGCCCDHCFGCCFG")} C2+C3/8`),
    piece("Canon in D", "Pachelbel", 0.29,
      "F#5/4 E5/4 D5/4 C#5/4 B4/4 A4/4 B4/4 C#5/4 | F#5+D5/4 E5+C#5/4 D5+B4/4 C#5+A4/4 B4+G4/4 A4+F#4/4 B4+G4/4 C#5+E4/4 | D5+F#4/8",
      `${ground} ${ground} D2+D3+A3/8`),
    piece("Ode to Joy", "Beethoven", 0.2,
      "E4/2 E4/2 F4/2 G4/2 | G4/2 F4/2 E4/2 D4/2 | C4/2 C4/2 D4/2 E4/2 | E4/3 D4 D4/4 | E4/2 E4/2 F4/2 G4/2 | G4/2 F4/2 E4/2 D4/2 | C4/2 C4/2 D4/2 E4/2 | D4/3 C4 C4/4 | D4/2 D4/2 E4/2 C4/2 | D4/2 E4 F4 E4/2 C4/2 | D4/2 E4 F4 E4/2 D4/2 | C4/2 D4/2 G3/2 E4+E5/2 | E4+E5/2 E4+E5/2 F4+F5/2 G4+G5/2 | G4+G5/2 F4+F5/2 E4+E5/2 D4+D5/2 | C4+C5/2 C4+C5/2 D4+D5/2 E4+E5/2 | D4+D5/3 C4+C5 C4+E4+C5/4",
      "C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 G2 D3 B2 D3 | C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 G2 D3 B2 D3 | C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 G2 D3 B2 D3 | C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 C3 G3 C3/2 | G2 D3 B2 D3 C3 G3 E3 G3 | G2 D3 B2 D3 C3 G3 E3 G3 | G2 D3 B2 D3 G#2 E3 B2 E3 | A2/2 D3/2 G2/4 | C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 G2 D3 B2 D3 | C3 G3 E3 G3 C3 G3 E3 G3 | G2 D3 B2 D3 C2+C3+G3/4"),
  ];
})();
// Another one every time: all of them come by, in a random order, before one comes again
const nextPiece = (() => { let bag = [], last; return () => { if (!bag.length) { bag = [...PIECES].sort(() => Math.random() - 0.5); if (bag.at(-1) === last) bag.reverse(); } return (last = bag.pop()); }; })();

// Koi: how long (cm), body and fins, and patches of another colour: [where along the body (0 nose, 1 tail), how far to the side (-1 to 1), half its length, half its width (parts of the fish), colour]
const KOI = [
  { l: 70, body: "#f6a54f", fin: "#fbd0a0" },                                                                                       // the biggest one, light orange all over
  { l: 58, body: "#d5dde2", fin: "#eef3f5", spots: [[0.06, 0, 0.17, 0.2, "#ef7a26"]] },                                               // silver with an orange head
  { l: 55, body: "#f3f1ea", fin: "#ffffff", spots: [[0.13, 0.5, 0.06, 0.06, "#1d2025"], [0.32, -0.45, 0.1, 0.08, "#1d2025"], [0.5, 0.55, 0.09, 0.07, "#1d2025"], [0.66, -0.2, 0.07, 0.06, "#1d2025"], [0.84, 0.2, 0.06, 0.05, "#1d2025"]] },     // black and white
  { l: 50, body: "#f8f3ea", fin: "#fffaf2", spots: [[0.16, 0, 0.12, 0.11, "#dd4227"], [0.47, 0.2, 0.13, 0.12, "#dd4227"], [0.8, 0, 0.09, 0.08, "#dd4227"]] },
  { l: 46, body: "#f3c631", fin: "#fbe28a" },
  { l: 48, body: "#ee7a2c", fin: "#f6c9a4", spots: [[0.1, -0.5, 0.07, 0.07, "#1d2025"], [0.4, 0.5, 0.1, 0.08, "#f6f1e8"], [0.58, -0.4, 0.1, 0.08, "#1d2025"], [0.82, 0.3, 0.07, 0.06, "#f6f1e8"]] },
  { l: 42, body: "#5b6f80", fin: "#8fa0ad", spots: [[0.3, 1, 0.2, 0.05, "#c9683a"], [0.3, -1, 0.2, 0.05, "#c9683a"]] },
  ...["#f28a35", "#f4b13c", "#ee6f33", "#e9e4d8", "#f59a4a"].map((body, i) => ({ l: [17, 15, 16, 14, 15.5][i], body, fin: "#fbd9b4", tiny: true })),      // five little ones, always together
];
const ALONG = [[0, 0], [0.03, 0.042], [0.09, 0.075], [0.2, 0.106], [0.33, 0.117], [0.5, 0.1], [0.7, 0.062], [0.88, 0.03], [1, 0.02]];
const girth = (s) => { const i = Math.max(1, ALONG.findIndex(([a]) => a >= s)), [a, b] = [ALONG[i - 1], ALONG[i]]; return lerp(a[1], b[1], (s - a[0]) / (b[0] - a[0])); };
// One of them from above, nose to the right. beat: where its tail is in its stroke, bend: how it curls into a turn
const koi = (x, f, beat, bend, shade) => {
  const l = f.l, at = (s) => [l * (0.45 - s), l * (0.085 * Math.max(0, s) ** 1.7 * Math.sin(beat - s * 4.6) + bend * 0.36 * s * s)], side = (s, w) => { const [a, b] = at(s - 0.02), [c, d] = at(s + 0.02), n = Math.hypot(c - a, d - b), [p, q] = at(s); return [p - ((d - b) / n) * w * l, q + ((c - a) / n) * w * l]; };
  const steps = Array.from({ length: 15 }, (_, i) => i / 14), body = () => { x.beginPath(); for (const s of steps) x.lineTo(...side(s, girth(s))); for (const s of [...steps].reverse()) x.lineTo(...side(s, -girth(s))); x.closePath(); };
  if (shade) { body(); x.fill(); return; }
  x.fillStyle = f.fin;
  x.globalAlpha *= 0.72;
  const [a, b, c, d, e] = [side(0.97, 0.022), side(1.27, 0.12), at(1.15), side(1.27, -0.12), side(0.97, -0.022)];
  x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...side(1.08, 0.09), ...b); x.quadraticCurveTo(...side(1.2, 0.04), ...c); x.quadraticCurveTo(...side(1.2, -0.04), ...d); x.quadraticCurveTo(...side(1.08, -0.09), ...e); x.fill();
  for (const m of [1, -1]) {
    const o = 0.13 + 0.025 * Math.sin(beat * 0.5 + m);
    x.beginPath(); x.moveTo(...side(0.2, m * 0.09)); x.quadraticCurveTo(...side(0.2, m * (o + 0.09)), ...side(0.35, m * (o + 0.07))); x.quadraticCurveTo(...side(0.36, m * 0.13), ...side(0.29, m * 0.1)); x.fill();
    x.beginPath(); x.moveTo(...side(0.6, m * 0.07)); x.quadraticCurveTo(...side(0.64, m * 0.14), ...side(0.73, m * 0.12)); x.lineTo(...side(0.69, m * 0.05)); x.fill();
  }
  x.globalAlpha /= 0.72;
  x.fillStyle = f.body; body(); x.fill();
  x.save(); x.clip();
  for (const [s, w, rl, rw, color] of f.spots || []) { const [p, q] = side(s, w * girth(s)); x.fillStyle = color; x.beginPath(); x.ellipse(p, q, rl * l, rw * l, 0, 0, TAU); x.fill(); }
  x.lineWidth = l * 0.05; x.strokeStyle = "rgba(255,255,255,.3)"; x.beginPath(); for (const s of [0.12, 0.3, 0.5, 0.7]) x.lineTo(...side(s, 0.02)); x.stroke();      // light on its back
  x.restore();
  x.fillStyle = "#15181c"; for (const m of [1, -1]) { x.beginPath(); x.arc(...side(0.075, m * 0.058), l * 0.012, 0, TAU); x.fill(); }
};

// ------------------------------------------------------------------ the wedding picture, told on as a page of a storybook
// Drawn figures without faces, not the photo. The page is 968 x 648 like the picture on the wall. He kneels with his rose, finally stands up, they kiss, and they dance.
// Points of a figure: [along the page, towards us, up]
const PAGE = [968, 648], FLOOR = 612;
const flat = ([a, z, h]) => [a, FLOOR - h + z * 0.17], mix = (a, b, k) => (typeof a === "number" ? lerp(a, b, k) : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : Object.fromEntries(Object.keys(a).map((n) => [n, mix(a[n], b[n] ?? a[n], k)])));
const vec = { add: (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot: (a, b) => a.reduce((n, v, i) => n + v * b[i], 0), unit: (a) => { const n = Math.hypot(...a) || 1; return a.map((v) => v / n); } };
// An elbow or a knee between two points, bent towards `hint`. The far end comes along when it is out of reach
const bend = (a, b, l1, l2, hint) => {
  const d = vec.add(b, a, -1), n = clamp(Math.hypot(...d), 4, (l1 + l2) * 0.998), u = vec.unit(d), k = (l1 * l1 - l2 * l2 + n * n) / (2 * n), w = vec.unit(vec.add(hint, u, -vec.dot(hint, u)));
  return [vec.add(vec.add(a, u, k), w, Math.sqrt(Math.max(0, l1 * l1 - k * k))), vec.add(a, u, n)];
};
// Where a point of somebody's body is: f ahead of them, s to their right, h above the floor. a: where they look (0 right, a quarter turn: at us), lean: how far the chest is ahead of the hips, tip: leaning back as a whole, arch: how far the back is bent backwards
const body = (p) => (f, s, h) => {
  const over = Math.max(0, h - p.hip), L = 90, w = p.arch || 0;
  f += (p.lean || 0) * (over / 140);
  if (over && w) { const k = Math.min(over, L) * (w / L), rest = Math.max(0, over - L), r = L / w; [f, h] = [f * Math.cos(k) - r * (1 - Math.cos(k)) - rest * Math.sin(k), p.hip + f * Math.sin(k) + r * Math.sin(k) + rest * Math.cos(k)]; }
  const c = Math.cos(p.tip || 0), q = Math.sin(p.tip || 0), g = f * c - h * q, up = h * c + f * q, [ca, sa] = [Math.cos(p.a), Math.sin(p.a)];
  return [p.x + g * ca - s * sa, p.z + g * sa + s * ca, up];
};
const trace = (x, pts, w, color) => { x.strokeStyle = color; x.lineWidth = w; x.beginPath(); for (const p of pts) x.lineTo(...p); x.stroke(); };
const limb = (x, a, b, c, w, color) => { const [p, q, r] = [a, b, c].map(flat), m = [0, 1].map((i) => (p[i] + r[i]) / 4 + q[i] / 2); x.strokeStyle = color; x.lineWidth = w; x.beginPath(); x.moveTo(...p); x.quadraticCurveTo(...[0, 1].map((i) => lerp(m[i], q[i], 0.72)), ...r); x.stroke(); };
// The outline of a body that is round at every height: [height, how thick, how broad]
const hull = (p, at, rows, off = () => [0, 0]) => {
  const [c, s] = [Math.abs(Math.cos(p.a)), Math.abs(Math.sin(p.a))], mid = rows.map(([h]) => { const [x, z, u] = at(0, 0, h), [ox, oz] = off(h); return flat([x + ox, z + oz, u]); }), side = (m) => rows.map(([h, t, b], i) => { const [p0, p1] = [mid[Math.max(0, i - 1)], mid[Math.min(rows.length - 1, i + 1)]], n = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, k = clamp(1 - h / 80, 0, 1), d = [lerp((p0[1] - p1[1]) / n, 1, k), lerp((p1[0] - p0[0]) / n, 0, k)], w = (Math.hypot(t * c, b * s) * m) / (Math.hypot(...d) || 1); return [mid[i][0] + d[0] * w, mid[i][1] + d[1] * w]; });      // a hem lies level on the floor
  return [side(1), side(-1)];
};
const curve = (x, pts, start = true) => { if (start) x.moveTo(...pts[0]); else x.lineTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) { const e = i === pts.length - 2 ? pts[i + 1] : [0, 1].map((k) => (pts[i][k] + pts[i + 1][k]) / 2); x.quadraticCurveTo(...pts[i], ...e); } };
const outline2 = (x, [l, r]) => { x.beginPath(); curve(x, l); curve(x, [...r].reverse(), false); x.closePath(); };
const [SKIN_B, SKIN_G, DRESS, DARK_RED, SUIT, SUIT2, HAIR_B, HAIR_G] = ["#e2b08d", "#f0c8ac", "#d3202b", "#a5131f", "#191a1f", "#26282f", "#2a1b17", "#6f4a30"];

// She: long red dress that opens at the knee, with a train; red flowers in long dark hair. l, r: where her hands are
const bride = (p, l, r, t) => {
  const on = body(p), at = (f, s, h) => on(f, s, h + (p.rise || 0) * clamp(h / 120, 0, 1)), [ca, sa] = [Math.cos(p.a), Math.sin(p.a)], out = [], put = (z, draw) => out.push({ z, draw }), head = at(5 + (p.nod || 0) * 10, 0, 383 - Math.abs(p.nod || 0) * 5), hf = flat(head), up = (p.tip || 0) + (p.arch || 0), over = (raised, z) => (raised ? Math.min(z, p.z + 4.5) : z);      // a raised arm goes behind the head
  const off = (h) => { const k = clamp(1 - h / 110, 0, 1) ** 1.6; return [p.train[0] * 0.42 * k, p.train[1] * 0.42 * k]; }, far = Math.hypot(...p.train);
  put(p.z, (x) => {
    const R = [[0, 60 + far * 0.36, 60 + far * 0.36], [22, 48 + far * 0.2, 48 + far * 0.2], [58, 34, 34], [100, 26, 27], [150, 27, 29], [208, 28, 33], [240, 22, 26], [264, 18, 21], [292, 22, 25], [318, 21, 27]], H = hull(p, at, R, off), ink = x.createLinearGradient(H[0][4][0], 0, H[1][4][0], 0);
    ink.addColorStop(0, "#c21824"); ink.addColorStop(0.45, "#e02c36"); ink.addColorStop(1, "#b3141f");
    x.fillStyle = ink; outline2(x, H); x.fill();
    const c = flat(at(off(0)[0] * ca + off(0)[1] * sa, 0, 0));      // the hem lies round on the floor
    x.beginPath(); x.ellipse(c[0], c[1], 60 + far * 0.36, 11 + far * 0.03, 0, 0, TAU); x.fill();
    x.globalAlpha = 0.45; for (const m of [-0.62, -0.2, 0.3, 0.7]) { const w = (i) => [lerp(H[0][i][0], H[1][i][0], 0.5 + m / 2), lerp(H[0][i][1], H[1][i][1], 0.5 + m / 2)]; x.strokeStyle = m === 0.3 ? "#f0555c" : DARK_RED; x.lineWidth = 2.4; x.beginPath(); curve(x, [w(0), w(1), w(2), w(3), w(4)]); x.stroke(); } x.globalAlpha = 1;      // folds
  });
  put(p.z + 0.4, (x) => {      // shoulders and neck
    x.fillStyle = SKIN_B; outline2(x, hull(p, at, [[314, 20, 26], [324, 19, 28], [332, 13, 20], [338, 8, 9], [352, 8, 8.5], [366, 9, 9]])); x.fill();
    x.lineCap = "round"; x.fillStyle = DRESS; outline2(x, hull(p, at, [[304, 22.5, 28], [312, 22.5, 30], [320, 21, 30]])); x.fill();
  });
  for (const [m, hand] of [[1, r], [-1, l]]) {
    const s = at(0, m * 27, 325), [e, h] = bend(s, hand, 62, 60, vec.add([0, 0, -1], [-sa * m, ca * m, 0], 0.7));
    put(over(h[2] > s[2] + 45, (s[1] + h[1]) / 2 + (m * ca > 0 ? 3 : -3)), (x) => { x.lineCap = "round"; limb(x, s, e, h, 13, SKIN_B); x.fillStyle = SKIN_B; x.beginPath(); x.arc(...flat(h), 7.6, 0, TAU); x.fill(); trace(x, [flat(s), flat(vec.add(s, vec.add(e, s, -1), 0.3))], 17, DRESS); });
  }
  // hair: a long wave down her back that hangs and swings
  const lock = (x) => {
    const b = [hf[0] - ca * 11, hf[1] - 6], drop = [b[0] - ca * (up ? 22 : 11) - (p.swing || 0) * 34, b[1] + (up ? 118 : 112)], w = 17 + 9 * Math.abs(sa), m = [lerp(b[0], drop[0], 0.5) - ca * 9 - (p.swing || 0) * 5, lerp(b[1], drop[1], 0.52)];
    x.fillStyle = HAIR_B; x.beginPath(); x.moveTo(b[0] - w - 3, b[1]); x.bezierCurveTo(m[0] - w - 7, m[1] - 18, m[0] - w + 2, m[1] + 20, drop[0] - w * 0.55, drop[1] - 6); x.quadraticCurveTo(drop[0], drop[1] + 12 + 2 * Math.sin(t * 2), drop[0] + w * 0.5, drop[1] - 10); x.bezierCurveTo(m[0] + w + 3, m[1] + 24, m[0] + w - 4, m[1] - 14, b[0] + w + 2, b[1]); x.closePath(); x.fill();
    x.strokeStyle = "rgba(150,96,72,.35)"; x.lineWidth = 2; x.beginPath(); x.moveTo(b[0] - 4, b[1] + 14); x.bezierCurveTo(m[0] - 10, m[1] - 10, m[0] + 6, m[1] + 14, drop[0] - 3, drop[1] - 12); x.stroke();
  };
  put(p.z + (sa > 0 ? -2.5 : 8), lock);
  put(p.z + 5, (x) => {
    const [a, b] = hf, face = [a + ca * 7.5, b + 3.5], seen = sa > -0.45;
    x.fillStyle = HAIR_B; x.beginPath(); x.ellipse(a - ca * 2.5, b - 2.5, 27, 28.5, 0, 0, TAU); x.fill();
    if (seen) { x.fillStyle = SKIN_B; x.beginPath(); x.ellipse(...face, 17.5 + 3.5 * Math.max(0, sa), 21.5, -ca * 0.1, 0, TAU); x.fill(); x.fillStyle = HAIR_B; x.beginPath(); x.moveTo(a - 25, b - 5); x.quadraticCurveTo(a - 12, b - 33, a + ca * 10, b - 29); x.quadraticCurveTo(a + 24, b - 25, a + 25.5, b + 2); x.quadraticCurveTo(a + ca * 21 + 5, b - 12, a + ca * 13, b - 17.5); x.quadraticCurveTo(a - 9 + ca * 2, b - 12, a - 14 - ca * 2, b + 12); x.closePath(); x.fill(); x.fillStyle = "rgba(230,120,105,.35)"; x.beginPath(); x.ellipse(face[0] + ca * 5, face[1] + 7, 5, 3.4, 0, 0, TAU); x.fill(); }
  });
  const bloom = at(-9, 23, 392);
  put(p.z + (ca > -0.2 ? 6 : -4), (x) => { const [a, b] = flat(vec.add(bloom, vec.add(head, at(5, 0, 383), -1))); for (const [dx, dy, q] of [[-6, 8, 7.5], [5, 0, 8.5], [-3, -9, 7]]) { x.fillStyle = "#c3121f"; x.beginPath(); x.arc(a + dx, b + dy, q, 0, TAU); x.fill(); x.fillStyle = "#ef4a50"; x.beginPath(); x.arc(a + dx - 1.4, b + dy - 1.6, q * 0.5, 0, TAU); x.fill(); } });
  return out;
};

// He: dark suit, a red rose on it, glasses. feet: [right, left] on the floor, knees: which way they bend
const groom = (p, l, r) => {
  const at = body(p), [ca, sa] = [Math.cos(p.a), Math.sin(p.a)], F = [ca, sa, 0], over = (raised, z) => (raised ? Math.min(z, p.z + 4.5) : z), out = [], put = (z, draw) => out.push({ z, draw }), H = p.hip, nod = p.nod || 0, head = at(6 + nod * 14, 0, H + 197 - Math.abs(nod) * 7), hf = flat(head);
  p.feet.forEach((foot, i) => {
    const m = i ? -1 : 1, hip = at(-1, m * 11, H + 2), [k, f] = bend(hip, vec.add(foot, [0, 0, 13]), 108, 104, vec.add(F, [0, 0, p.knees[i]]));
    put(Math.min(p.z - 1, (hip[1] + f[1]) / 2 - 1), (x) => {
      x.lineCap = x.lineJoin = "round";
      const [a, b] = flat(f), toe = p.toes?.[i] ?? 0; x.fillStyle = "#0d0f13"; x.beginPath(); x.ellipse(a + ca * 11, b + 6 - toe * 3, 21 * Math.abs(ca) + 9, 8, toe * 0.7 * Math.sign(ca || 1), 0, TAU); x.fill();
      trace(x, [hip, k, f].map(flat), 27, SUIT); trace(x, [vec.add(hip, [ca * 4, 0, 0]), vec.add(k, [ca * 5, 0, 0]), vec.add(f, [ca * 3, 0, 4])].map(flat), 3, "rgba(120,126,142,.3)");
    });
  });
  put(p.z, (x) => {
    x.fillStyle = SKIN_G; outline2(x, hull(p, at, [[H + 142, 9, 10], [H + 160, 9, 9.5], [H + 178, 10, 10]])); x.fill();
    const h = hull(p, at, [[H - 26, 24, 30], [H - 4, 23, 28], [H + 36, 19, 25], [H + 76, 21, 28], [H + 112, 22, 34], [H + 136, 16, 33], [H + 148, 9, 17], [H + 153, 8, 10]]), ink = x.createLinearGradient(h[0][3][0], 0, h[1][3][0], 0);
    ink.addColorStop(0, "#131418"); ink.addColorStop(0.5, "#2b2d35"); ink.addColorStop(1, "#16171b"); x.fillStyle = ink; outline2(x, h); x.fill();
    if (sa > -0.15) {      // shirt, tie, rose
      const v = [at(10, -9, H + 153), at(24, 0, H + 86), at(10, 9, H + 153)].map(flat); x.fillStyle = "#f7f3ec"; x.beginPath(); for (const q of v) x.lineTo(...q); x.closePath(); x.fill();
      trace(x, [flat(at(13, 0, H + 147)), flat(at(23.5, 0, H + 92))], 5.5, "#262b38");
      const [a, b] = flat(at(19, -15, H + 113)); x.fillStyle = "#4c7a3d"; x.beginPath(); x.ellipse(a + 1, b + 7, 3, 6, 0.3, 0, TAU); x.fill(); x.fillStyle = "#d21f2a"; x.beginPath(); x.arc(a, b, 6.4, 0, TAU); x.fill(); x.fillStyle = "#f2585d"; x.beginPath(); x.arc(a - 1.2, b - 1.4, 2.7, 0, TAU); x.fill();
    }
  });
  for (const [m, hand] of [[1, r], [-1, l]]) {
    const s = at(0, m * 31, H + 133), [e, h] = bend(s, hand, 72, 68, vec.add([0, 0, -1], [-sa * m - ca * 0.4, ca * m - sa * 0.4, 0], 0.8));
    put(over(h[2] > s[2] + 45, (s[1] + h[1]) / 2 + (m * ca > 0 ? 3.5 : -3.5)), (x) => { x.lineCap = "round"; x.fillStyle = SKIN_G; x.beginPath(); x.arc(...flat(h), 8.6, 0, TAU); x.fill(); const cuff = vec.add(h, vec.add(e, h, -1), 0.16), end = vec.add(h, vec.add(e, h, -1), 0.24); trace(x, [flat(cuff), flat(end)], 16, "#f7f3ec"); limb(x, s, e, end, 21, m * ca > 0 ? SUIT2 : SUIT); });
  }
  put(p.z + 5, (x) => {
    const [a, b] = hf, face = [a + ca * 5.5, b + 3 + nod * 4];
    x.fillStyle = HAIR_G; x.beginPath(); x.ellipse(a - ca * 3.5, b - 4, 25.5, 26, 0, 0, TAU); x.fill();
    if (sa < -0.45) return;
    x.fillStyle = SKIN_G; x.beginPath(); x.ellipse(...face, 19 + 2.5 * Math.max(0, sa), 23.5, -ca * 0.06, 0, TAU); x.fill();
    x.fillStyle = HAIR_G; x.beginPath(); x.moveTo(a - 21 - ca * 5, b + 1); x.quadraticCurveTo(a - 23 - ca * 3, b - 26, a - 4, b - 32); x.quadraticCurveTo(a + ca * 25 + 4, b - 36, a + ca * 23 + 3, b - 18); x.quadraticCurveTo(a + ca * 8, b - 15, a - 5 - ca * 5, b - 12); x.quadraticCurveTo(a - 13 - ca * 6, b - 8, a - 15 - ca * 6, b + 4); x.closePath(); x.fill();
    x.strokeStyle = "#2b2f38"; x.lineWidth = 2;      // glasses
    for (const m of [-1, 1]) { const s = m * 8.6, q = face[0] + ca * 12 - s * sa * 0.95 - (ca * 2), w = 7.2 * (0.45 + 0.55 * Math.max(0.1, sa)), hid = s * ca + 20 * sa < -4; if (hid) continue; x.fillStyle = "rgba(225,240,250,.55)"; x.beginPath(); x.roundRect(q - w, face[1] - 7, 2 * w, 10.5, 3.6); x.fill(); x.stroke(); }
    x.beginPath(); x.moveTo(face[0] + ca * 6, face[1] - 3); x.lineTo(face[0] - ca * 15, face[1] - 4.5); x.stroke();
  });
  return out;
};

// The place: a path that bends away along a lake, fan palms, pale evening sky
const place = (x) => {
  const [W, H] = PAGE, poly = (c, ...p) => { x.fillStyle = c; x.beginPath(); for (const q of p) (q.length > 2 ? x.bezierCurveTo(...q) : x.lineTo(...q)); x.closePath(); x.fill(); }, grade = (y0, y1, ...c) => { const g = x.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };
  let seed = 7; const r = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }, puffs = (n, x0, x1, y0, y1, q0, q1, colors) => { for (let i = 0; i < n; i++) { x.fillStyle = colors[i % colors.length]; x.beginPath(); x.arc(r(x0, x1), r(y0, y1), r(q0, q1), 0, TAU); x.fill(); } };
  x.fillStyle = grade(0, 260, "#e6cdc4", "#f1dfd2", "#fbeedd"); x.fillRect(0, 0, W, H);
  shine(x, "255,240,206", 545, 215, 330, 0.95);
  puffs(46, 260, 980, 205, 226, 12, 30, ["#b3c0ab", "#a9b9a3", "#bcc7b1"]); puffs(40, 640, 990, 200, 224, 16, 36, ["#93a98c", "#87a080", "#9db194"]);
  x.fillStyle = grade(236, 430, "#dfd6d4", "#c5cbd2", "#aebbc6"); x.fillRect(180, 234, W, 250);
  for (let i = 0; i < 60; i++) { const y = r(242, 420), w = r(20, 90) * ((y - 200) / 140); x.fillStyle = `rgba(255,252,244,${r(0.12, 0.4).toFixed(2)})`; x.fillRect(r(260, 960), y, w, 1.5); }
  poly(grade(250, 648, "#94b06c", "#7ea257", "#6b924a"), [0, 262], [200, 262], [430, 276, 690, 330, 968, 418], [968, 648], [0, 648]);
  for (let i = 0; i < 260; i++) { const a = r(330, 968), y = r(300, 640); x.strokeStyle = ["#5f8743", "#86ab5e", "#a3bf75"][i % 3]; x.lineWidth = 1.6; x.beginPath(); x.moveTo(a, y); x.lineTo(a + r(-4, 4), y - r(5, 12)); x.stroke(); }
  // left: trees over the bend
  x.lineCap = "round"; for (const [a, b, c, d, w] of [[60, 300, 40, 60, 15], [146, 290, 160, 90, 10], [226, 286, 236, 120, 8]]) trace(x, [[a, b], [c, d]], w, "#7a6756");
  puffs(80, -20, 300, 196, 262, 16, 34, ["#6f9160", "#5f8353", "#7fa06d"]); puffs(120, -30, 330, -20, 118, 26, 52, ["#567a4b", "#486b41", "#668a57", "#5c8150"]); puffs(60, -20, 300, 40, 130, 8, 17, ["#7fa468", "#8fb176"]);
  const trunk = (a, b, w, c, d) => { trace(x, [a, b], w, c); for (let i = 1; i < 26; i++) { const p = [0, 1].map((k) => lerp(a[k], b[k], i / 26)); trace(x, [[p[0] - w * 0.42, p[1] + 2], [p[0] + w * 0.42, p[1]]], 1.4, d); } };
  trunk([410, -10], [322, 282], 17, "#ab9b8a", "#8a7a6a"); trunk([912, -20], [772, 372], 31, "#a29384", "#857564");
  // the path, its kerbs
  const right = [[60, 270], [330, 280, 590, 330, 690, 440], [740, 500, 790, 580, 822, 660]];
  poly(grade(268, 648, "#d9d0c6", "#d6cabd", "#c3b5a6"), [-10, 262], ...right, [-10, 660]);
  x.save(); x.beginPath(); for (const q of [[-10, 262], ...right, [-10, 660]]) (q.length > 2 ? x.bezierCurveTo(...q) : x.lineTo(...q)); x.clip();
  x.globalAlpha = 0.55; for (let i = -3; i < 16; i++) trace(x, [[-420 + i * 14, 240], [-560 + i * 118, 660]], 1.6, "#ab9d8e"); for (let i = 0, y = 292; y < 660; i++, y += 9 + i * 5.2) trace(x, [[-20, y + 18], [900, y - 26]], 1.6, "#ab9d8e"); x.globalAlpha = 1; x.restore();
  const island = [[-10, 286], [110, 292, 214, 372, 172, 452], [140, 520, 50, 560, -10, 596]]; poly(grade(286, 600, "#8bab62", "#6c944b"), ...island);
  const kerb = (pts) => { x.beginPath(); for (const q of pts) (q.length > 2 ? x.bezierCurveTo(...q) : x.lineTo(...q)); x.lineCap = "butt"; x.lineWidth = 15; x.strokeStyle = "#a08d77"; x.stroke(); x.setLineDash([9, 3.5]); x.lineWidth = 11.5; x.strokeStyle = "#cbb9a2"; x.stroke(); x.setLineDash([]); x.lineCap = "round"; };
  kerb(island); kerb(right);
  // fan palms
  const fan = (cx, cy, q, n, colors) => { for (let i = 0; i < n; i++) { const a = lerp(-2.95, -0.2, n < 2 ? 0.5 : i / (n - 1)) + r(-0.1, 0.1), sx = cx + Math.cos(a) * q * 0.72, sy = cy + Math.sin(a) * q * 0.62; trace(x, [[cx, cy], [sx, sy]], 2.6, "#5d7a45"); x.fillStyle = colors[i % colors.length]; for (let j = -7; j <= 7; j++) { const b = a + j * 0.2, l = q * (0.86 - Math.abs(j) * 0.028), e = [sx + Math.cos(b) * l, sy + Math.sin(b) * l * 0.92 + Math.abs(j) * 0.7]; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(b - 0.09) * l * 0.6, sy + Math.sin(b - 0.09) * l * 0.56); x.lineTo(...e); x.lineTo(sx + Math.cos(b + 0.09) * l * 0.6, sy + Math.sin(b + 0.09) * l * 0.56); x.closePath(); x.fill(); } } };
  const stump = (a, y0, y1, w) => { for (let y = y0; y < y1; y += 7) { x.fillStyle = y % 2 ? "#5c4d3e" : "#6d5b48"; x.beginPath(); x.ellipse(a + r(-2, 2), y, w * r(0.85, 1.1), 8, 0, 0, TAU); x.fill(); } };
  stump(236, 250, 288, 9); fan(236, 248, 38, 5, ["#7fa262", "#6f9455"]); stump(398, 272, 306, 12); fan(398, 268, 62, 6, ["#7d9f60", "#8caf6c", "#6b9052"]); stump(612, 270, 352, 17); fan(612, 262, 86, 7, ["#6f9654", "#83a865", "#5f8748"]); stump(800, 280, 432, 21); fan(800, 268, 122, 8, ["#66904d", "#7ba45d", "#578043"]);
  x.fillStyle = "rgba(252,240,224,.2)"; x.fillRect(0, 0, W, H);      // evening haze: whoever stands in front of it stands out
};

// Who stands how, at any moment of the story (seconds)
const story = (t) => {
  const PI = Math.PI, breath = Math.sin(t * 1.7);
  const kneel = { B: { x: 452, z: 0, a: 0.42, hip: 215, lean: 9 + breath, tip: 0, arch: 0, nod: 0.55, swing: 0, train: [-96, 8] }, G: { x: 704, z: 6, a: PI - 0.5, hip: 84, lean: 8 + breath, tip: 0, arch: 0, nod: -0.25, feet: [[618, -6, 0], [764, 12, 10]], knees: [1.4, -1.2], toes: [0, 1] }, Br: [510, 10, 249], Bl: [512, -4, 253], Gr: [526, 2, 256 + breath], Gl: [634, 26, 104] };
  const risen = { B: { ...kneel.B, x: 462, nod: 0.1, lean: 3 }, G: { x: 632, z: 2, a: PI - 0.42, hip: 225, lean: 4, tip: 0, arch: 0, nod: 0.25, feet: [[618, -14, 0], [648, 16, 0]], knees: [0.2, 0.2], toes: [0, 0] }, Br: [540, 14, 236], Bl: [536, -8, 240], Gr: [548, -4, 238], Gl: [552, 18, 234] };
  const near = { B: { ...risen.B, x: 497, a: 0.2, lean: 4, rise: 0, train: [-84, 4] }, G: { ...risen.G, x: 592, a: PI - 0.24, lean: 5, nod: 0.6, feet: [[580, -14, 0], [612, 16, 0]] }, Br: [602, 26, 354], Bl: [600, -26, 356], Gr: [490, -18, 270], Gl: [497, 24, 264] };
  const kiss = { B: { ...near.B, x: 500, lean: 13, nod: 0.3, rise: 13 }, G: { ...near.G, x: 612, hip: 214, lean: 0, arch: -0.25, nod: 0.3 }, Br: [606, 26, 362], Bl: [600, -24, 366], Gr: [496, -18, 280], Gl: [502, 24, 272] };
  // the dance: they turn around each other, one of his hands on her back, the others joined out to the side
  const hold = (at, spin = 0) => {
    const m = 548 + 46 * Math.sin((at - 9) * 0.85), g = 0.18 + (at - 9) * 1.55, d = 43 + 26 * Math.sin(PI * clamp(spin, 0, 1)), [c, s] = [Math.cos(g), Math.sin(g)], step = at * 5.2, S = [-s, c], turn = smooth(spin) * 4 * PI;
    const B = { x: m - d * c, z: -d * s * 0.9, a: g + turn, hip: 215, lean: 2, tip: 0, arch: 0, nod: 0.05, swing: spin > 0 && spin < 1 ? 1 : 0.5 * Math.sin(at * 1.6), train: [-60 * c + 34 * s, -30 * s] }, G = { x: m + d * c, z: d * s * 0.9, a: g + PI, hip: 221 + 3 * Math.abs(Math.sin(step / 2)), lean: 3, tip: 0, arch: 0, nod: 0.3, knees: [0.2, 0.2], toes: [0, 0] };
    const b = body(B), q = body(G); G.feet = [1, -1].map((k) => { const lift = Math.max(0, Math.sin(step + (k > 0 ? 0 : PI))); const p = q(12 * Math.cos(step + (k > 0 ? 0 : PI)), k * 14, 0); return [p[0], p[1], lift * 11]; });
    const joined = [m + S[0] * 96 + 4 * Math.sin(at * 2.6), S[1] * 84, 330 + 9 * Math.sin(at * 2.6)], over = vec.add(body({ ...B, a: 0 })(10, 0, 0), [0, 4, 462]), k = smooth(span(spin, 0, 0.16)) * smooth(span(spin, 1, 0.84));
    return { B, G, Br: mix(joined, over, k), Bl: mix(q(4, 26, 366), b(18, -46, 250), k), Gr: mix(b(-14, -12, 284), q(20, 38, 196), k), Gl: mix(vec.add(joined, [0, 0, -4]), vec.add(over, [0, 0, 2]), k) };
  };
  const last = hold(15.8), nearest = (a, to) => a + Math.round((to - a) / TAU) * TAU;      // the short way round
  const low = { B: { x: 610, z: 6, a: nearest(0.06, last.B.a), hip: 215, lean: 0, tip: 0.36, arch: 0.82, nod: -0.5, swing: 0, train: [44, 14] }, G: { x: 622, z: -6, a: nearest(PI - 0.16, last.G.a), hip: 186, lean: 10, arch: -0.72, tip: 0, nod: 0.5, feet: [[556, -24, 0], [744, 14, 4]], knees: [0.9, 0.25], toes: [0, 0.7] }, Br: [530, 20, 338], Bl: [330, 8, 236], Gr: [474, -14, 236], Gl: [534, 24, 226] };
  if (t < 1.4) return { ...kneel, rose: 1 };
  if (t < 3.4) { const k = smooth(span(t, 1.4, 3.4)), p = mix(kneel, risen, k); p.G.hip = lerp(84, 225, smooth(span(t, 1.7, 3.3))); p.G.lean += 26 * Math.sin(PI * k); return { ...p, rose: 1 }; }
  if (t < 4.7) return { ...mix(risen, near, smooth(span(t, 3.5, 4.7))), rose: 1 - span(t, 3.6, 4.3) };
  if (t < 7.9) return { ...mix(near, kiss, smooth(span(t, 4.7, 5.6)) * (1 - smooth(span(t, 7.2, 7.9)))), rose: 0 };
  if (t < 9) return { ...mix(near, hold(9), smooth(span(t, 7.9, 9))), rose: 0 };
  if (t < 15.8) return { ...hold(t, span(t, 11.1, 13.1)), rose: 0 };
  const sway = 0.03 * Math.sin((t - 17.2) * 1.5) * span(t, 17.2, 18), p = mix(last, low, smooth(span(t, 15.8, 17.2))); p.B.arch = (p.B.arch || 0) + sway;
  return { ...p, rose: 0 };
};
// The board around the picture has waves all along its edge
const BOARD = (() => {
  const [W, H] = PAGE, [mx, my] = [36, 30], a = 7, pts = [], side = (n, f) => { for (let i = 0; i < n * 12; i++) { const k = i / (n * 12); pts.push(f(k, a * Math.cos(k * n * TAU))); } };
  side(5, (k, o) => [-mx + k * (W + 2 * mx), -my - o]); side(4, (k, o) => [W + mx + o, -my + k * (H + 2 * my)]); side(5, (k, o) => [W + mx - k * (W + 2 * mx), H + my + o]); side(4, (k, o) => [-mx - o, H + my - k * (H + 2 * my)]);
  const d = `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}Z`;
  return `<svg viewBox="-70 -70 ${W + 140} ${H + 140}"><defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e8da"/><stop offset=".55" stop-color="#efdfcf"/><stop offset="1" stop-color="#dcc8b4"/></linearGradient></defs><path d="${d}" fill="#b39c86" stroke="#b39c86" stroke-width="35" stroke-linejoin="round"/><path d="${d}" fill="url(#b)" stroke="url(#b)" stroke-width="31" stroke-linejoin="round"/></svg>`;
})();
const STORY = 19.4;      // how long it takes, with a moment at the end to look at them

// One moment of it. back: the place, drawn once
const tell = (x, back, t, dt, swarm) => {
  const s = story(t), kiss = smooth(span(t, 5, 6)) * (1 - smooth(span(t, 7.3, 8.2))), end = smooth(span(t, 16.4, 17.4)), warm = Math.max(kiss, end * 0.8);
  x.drawImage(back, 0, 0, ...PAGE);
  if (warm > 0) shine(x, "255,226,170", (s.B.x + s.G.x) / 2, 250, 420, warm * 0.9);
  for (const p of [s.B, s.G]) { x.fillStyle = "rgba(70,54,44,.26)"; x.beginPath(); x.ellipse(...flat([p.x + (p === s.B ? p.train[0] * 0.3 : 0), p.z, -4]), p === s.B ? 88 : 62, 12, 0, 0, TAU); x.fill(); }
  const parts = [...bride(s.B, s.Bl, s.Br, t), ...groom(s.G, s.Gl, s.Gr)];
  if (s.rose > 0) parts.push({ z: 12, draw: (q) => { const [a, b] = flat(s.Gr); q.globalAlpha = s.rose; q.lineCap = "round"; trace(q, [[a - 2, b + 12], [a + 5, b - 44]], 3, "#4b7a3b"); q.fillStyle = "#5c8f49"; for (const [dx, dy, g] of [[9, -20, 0.7], [-5, -28, -0.8]]) { q.beginPath(); q.ellipse(a + dx, b + dy, 9, 4, g, 0, TAU); q.fill(); } q.fillStyle = "#c3121f"; q.beginPath(); q.arc(a + 6, b - 51, 9.5, 0, TAU); q.fill(); q.fillStyle = "#ef4a50"; q.beginPath(); q.arc(a + 4, b - 53, 5, 0, TAU); q.fill(); q.globalAlpha = 1; } });
  for (const p of parts.map((q, i) => ({ ...q, i })).sort((a, b) => a.z - b.z || a.i - b.i)) { x.save(); p.draw(x); x.restore(); }
  // petals on the air all the time, hearts when they kiss, music while they dance
  const some = (n) => Math.random() < dt * n, m = (s.B.x + s.G.x) / 2;
  if (some(1.6 + warm * 5)) swarm.add({ x: rnd(-40, 900), y: -14, vx: rnd(8, 34), vy: rnd(34, 62), sway: rnd(8, 20), size: rnd(5, 9), life: rnd(6, 9), shape: "petal", color: pick(["#d8303a", "#e8606a", "#f0a0a4", "#c31c28"]), spin: rnd(-1.4, 1.4), turn: rnd(0, 6), alpha: 0.9 });
  if (kiss > 0.35 && some(8)) swarm.add({ x: m - 10 + rnd(-46, 46), y: rnd(118, 164), vx: rnd(-46, 46), vy: rnd(-70, -30), sway: rnd(4, 12), size: rnd(8, 19), life: rnd(1.6, 3), shape: "heart", color: pick(["#e5303f", "#f2606c", "#f58c96"]), turn: rnd(-0.3, 0.3), halo: "255,170,170" });
  if (end > 0.5 && t < 18.6 && some(5)) swarm.add({ x: m + rnd(-230, 30), y: rnd(150, 215), vy: rnd(-60, -30), sway: rnd(4, 12), size: rnd(7, 15), life: rnd(1.6, 2.6), shape: "heart", color: pick(["#e5303f", "#f2606c", "#f58c96"]), turn: rnd(-0.3, 0.3) });
  if (t > 8.6 && t < 16 && some(2.4)) swarm.add({ x: m + pick([-1, 1]) * rnd(110, 230), y: rnd(240, 400), vx: rnd(-10, 10), vy: rnd(-58, -30), sway: rnd(7, 16), size: rnd(11, 18), life: rnd(2, 3.2), shape: "note", color: pick(["#6a4c3b", "#8c5a44", "#b0243a", "#c98a2e"]), turn: rnd(-0.2, 0.2) });
  swarm.draw(x, dt);
};

// ------------------------------------------------------------------ a picture that gets painted
// Strokes [paint, how wide, [x, y, x, y, ...]] in the order they are made, on a sheet of SHEET units. Under it a tray with the pots the brush is dipped into
const SHEET = [440, 660], TRAY = 66, PAINTING = 24;      // and how many seconds one takes
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(clamp(k > 0 ? v + (255 - v) * k : v * (1 + k), 0, 255))).join()})`; };
class Painting {
  constructor({ paints, pots, strokes }, secs) {
    Object.assign(this, { paints, pots, at: 0 });
    let t = 0, last = null, [lx, ly] = [SHEET[0] / 2, SHEET[1]];
    this.strokes = strokes.map(([paint, w, p], n) => {
      const q = [], P = []; for (let i = 0; i < p.length; i += 2) P.push([p[i], p[i + 1]]);
      const put = (a) => { const b = q[q.length - 1]; if (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 2.2) q.push(a); }, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      put(P[0]);
      for (let i = 1; i < P.length; i++) {      // round the corners, as a hand does
        const a = i === 1 ? P[0] : mid(P[i - 1], P[i]), c = P[i], b = i === P.length - 1 ? P[i] : mid(P[i], P[i + 1]), m = Math.max(2, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / 3));
        for (let j = 1; j <= m; j++) { const u = j / m, v = 1 - u; put([v * v * a[0] + 2 * u * v * c[0] + u * u * b[0], v * v * a[1] + 2 * u * v * c[1] + u * u * b[1]]); }
      }
      if (q.length < 2) q.push([q[0][0] + 1.5, q[0][1] + 1]);
      const along = [0]; for (let i = 1; i < q.length; i++) along.push(along[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
      const len = along[along.length - 1], dip = paint !== last, from = t, start = t + (dip ? 620 : 26 + Math.hypot(q[0][0] - lx, q[0][1] - ly) * 0.35), took = Math.max(50, len * 1.02 + 30);
      last = paint; t = start + took; [lx, ly] = q[q.length - 1];
      return { paint, w, q, along, len, dip, from, start, end: t, done: 0, seed: n * 7919 + 17 };
    });
    const k = secs / t;
    for (const s of this.strokes) { s.from *= k; s.start *= k; s.end *= k; }
    this.secs = secs;
  }

  // Everything that has been painted by now and wasn't there yet
  upto(x, t) {
    for (; this.at < this.strokes.length; this.at++) {
      const s = this.strokes[this.at];
      if (t < s.start) return;
      const want = s.len * clamp((t - s.start) / (s.end - s.start), 0, 1); let i = s.done; while (i < s.q.length - 1 && s.along[i] < want) i++;
      if (i > s.done) this._lay(x, s, s.done, i);
      s.done = i;
      if (t < s.end) return;
    }
  }

  // One piece of a stroke: every bristle draws its own line, a little lighter or darker than the next
  _lay(x, s, from, to) {
    const { q, along, len, w } = s, n = clamp(Math.round(w / 2.6), 2, 15), lw = (w / n) * (w < 7 ? 1.7 : 1.9), ink = this.paints[s.paint], r = dice(s.seed), all = (r() - 0.5) * 0.07;
    x.lineCap = x.lineJoin = "round"; x.lineWidth = lw;
    for (let j = 0; j < n; j++) {
      const o = n > 1 ? (j / (n - 1)) * 2 - 1 : 0, edge = Math.abs(o) > 0.86 && w > 8, phase = r() * 6, late = r() * w * 0.22, short = r() * w * 0.3, dry = r(), shift = (r() - 0.5) * 0.2;
      x.strokeStyle = tone(ink, all + (r() - 0.5) * (w > 7 ? 0.17 : 0.08) - (edge ? 0.06 : 0));
      x.beginPath();
      let pen = false;
      for (let i = Math.max(0, from - 1); i <= to; i++) {
        const a = along[i], rest = len - a, [x0, y0] = q[Math.max(0, i - 1)], [x1, y1] = q[Math.min(q.length - 1, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, near = Math.min(a, rest) / (w * 0.5), round = near < 1 ? Math.sqrt(1 - (1 - near) ** 2) : 1;
        const thin = (w > 8 && dry < 0.34 && a / len > 0.55 + dry && Math.sin(a * 0.11 + phase * 9) > 0.1) || (len > w * 1.6 && (a < late || rest < short) && Math.abs(o) > 0.3);
        if (thin) { pen = false; continue; }
        const off = (o + shift + 0.09 * Math.sin(a * 0.07 + phase)) * (w - lw) * 0.5 * (0.25 + 0.75 * round), px = q[i][0] - ((y1 - y0) / d) * off, py = q[i][1] + ((x1 - x0) / d) * off;
        if (pen) x.lineTo(px, py); else { x.moveTo(px, py); x.lineTo(px + 0.01, py); }
        pen = true;
      }
      x.stroke();
    }
  }

  pot(paint) { const i = Math.max(0, this.pots.findIndex(([, of]) => of.includes(paint))); return [(SHEET[0] * (i + 0.5)) / this.pots.length, SHEET[1] + TRAY * 0.3]; }

  // Where the tip of the brush is, what is on it and how high it is above the paper
  brush(t) {
    const S = this.strokes, s = S.find((o) => t < o.end);
    if (!s) return null;
    const before = S[S.indexOf(s) - 1], a = before ? before.q[before.q.length - 1] : [SHEET[0] * 0.7, SHEET[1] + 40], b = s.q[0];
    if (t >= s.start) { const at = s.len * clamp((t - s.start) / (s.end - s.start), 0, 1); let i = s.along.findIndex((v) => v >= at); if (i < 0) i = s.q.length - 1; return { at: s.q[i], paint: s.paint, up: 0, w: s.w }; }
    const u = clamp((t - s.from) / (s.start - s.from || 1), 0, 1), e = (v) => v * v * (3 - 2 * v), go = (p, q, v) => [lerp(p[0], q[0], e(v)), lerp(p[1], q[1], e(v))];
    if (!s.dip) return { at: go(a, b, u), paint: s.paint, up: Math.sin(u * Math.PI) * 0.5, w: s.w };
    const pot = this.pot(s.paint);
    return u < 0.38 ? { at: go(a, pot, u / 0.38), paint: before?.paint, up: Math.sin((u / 0.38) * Math.PI), w: before?.w } : u < 0.58 ? { at: [pot[0], pot[1] + 5 * Math.sin(((u - 0.38) / 0.2) * Math.PI)], paint: s.paint, up: 0, w: s.w } : { at: go(pot, b, (u - 0.58) / 0.42), paint: s.paint, up: Math.sin(((u - 0.58) / 0.42) * Math.PI), w: s.w };
  }
}
const sheetOfPaper = (x) => {
  const r = dice(4), g = x.createLinearGradient(0, 0, SHEET[0], SHEET[1]); g.addColorStop(0, "#fdfbf5"); g.addColorStop(1, "#f3efe5");
  x.fillStyle = g; x.fillRect(0, 0, ...SHEET);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${r() < 0.5 ? "120,105,80" : "255,255,255"},${0.03 + r() * 0.05})`; x.fillRect(r() * SHEET[0], r() * SHEET[1], 1 + r() * 3, 0.8 + r()); }
};
const paintTray = (x, p) => {
  const [W, H] = SHEET, n = p.pots.length, w = W / n;
  x.fillStyle = "#2c7fbf"; x.beginPath(); x.roundRect(-6, H + 2, W + 12, TRAY - 2, [0, 0, 12, 12]); x.fill();
  x.fillStyle = "#3f97d8"; x.fillRect(-6, H + 2, W + 12, 7); x.fillStyle = "rgba(0,0,0,.16)"; x.fillRect(-6, H + 9, W + 12, 3);
  p.pots.forEach(([color], i) => {
    const c = (i + 0.5) * w, r = w * 0.41, y = H + TRAY * 0.34;
    x.fillStyle = "rgba(0,0,0,.2)"; x.beginPath(); x.ellipse(c + 2, y + 26, r, r * 0.42, 0, 0, TAU); x.fill();
    x.fillStyle = "#e9ecef"; x.beginPath(); x.moveTo(c - r, y); x.lineTo(c - r * 0.86, y + 24); x.ellipse(c, y + 24, r * 0.86, r * 0.36, 0, Math.PI, 0, true); x.lineTo(c + r, y); x.fill();
    x.fillStyle = "rgba(0,0,0,.07)"; x.beginPath(); x.moveTo(c + r * 0.3, y); x.lineTo(c + r * 0.26, y + 32); x.lineTo(c + r * 0.86, y + 24); x.lineTo(c + r, y); x.fill();
    x.fillStyle = "#ffffff"; x.beginPath(); x.ellipse(c, y, r, r * 0.42, 0, 0, TAU); x.fill();
    x.fillStyle = tone(color, -0.1); x.beginPath(); x.ellipse(c, y + 0.6, r * 0.84, r * 0.32, 0, 0, TAU); x.fill();
    x.fillStyle = tone(color, 0.16); x.beginPath(); x.ellipse(c - r * 0.2, y, r * 0.46, r * 0.14, -0.1, 0, TAU); x.fill();
  });
};
// The brush, held by somebody to the right of the sheet
const paintBrush = (x, b, paints) => {
  const [px, py] = b.at, up = b.up * 16, k = clamp((b.w || 10) / 22, 0.42, 1.15), c = b.paint ? paints[b.paint] : "#d9d2c4";
  x.save(); x.translate(px + 7 + up * 0.5, py + 5 + up); x.rotate(-0.62); x.scale(1.3, 1.3); x.fillStyle = "rgba(20,24,40,.13)"; x.beginPath(); x.roundRect(-6 * k, 4, 12 * k, 190, 6); x.fill(); x.restore();      // its shadow
  x.save(); x.translate(px, py - up * 0.6); x.rotate(-0.62); x.scale(1.3, 1.3);
  const g = x.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, "#c4322e"); g.addColorStop(0.35, "#ee5f50"); g.addColorStop(1, "#8f1f1e");
  x.fillStyle = g; x.beginPath(); x.moveTo(-5 * k, 44); x.quadraticCurveTo(-7.6 * k, 84, -4.4, 200); x.quadraticCurveTo(0, 207, 4.4, 200); x.quadraticCurveTo(7.6 * k, 84, 5 * k, 44); x.fill();
  x.fillStyle = "#f4efe2"; x.fillRect(-4.6, 184, 9.2, 5);
  const m = x.createLinearGradient(-7, 0, 7, 0); m.addColorStop(0, "#8e959c"); m.addColorStop(0.35, "#f4f7f9"); m.addColorStop(1, "#7b8289");
  x.fillStyle = m; x.beginPath(); x.moveTo(-7 * k, 24); x.lineTo(-5.2 * k, 46); x.lineTo(5.2 * k, 46); x.lineTo(7 * k, 24); x.fill(); x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(-6.4 * k, 29, 12.8 * k, 1.2); x.fillRect(-6 * k, 33, 12 * k, 1.2);
  x.fillStyle = "#7a5a3a"; x.beginPath(); x.moveTo(-7 * k, 25); x.quadraticCurveTo(-9.5 * k, 12, -2 * k, 1); x.lineTo(2 * k, 1); x.quadraticCurveTo(9.5 * k, 12, 7 * k, 25); x.fill();
  x.fillStyle = c; x.beginPath(); x.moveTo(-8.2 * k, 15); x.quadraticCurveTo(-7.4 * k, 6, 0, -1); x.quadraticCurveTo(7.4 * k, 6, 8.2 * k, 15); x.quadraticCurveTo(4 * k, 12.5, 1.5 * k, 17); x.quadraticCurveTo(-3 * k, 12, -8.2 * k, 15); x.fill();
  x.fillStyle = tone(c, 0.25); x.beginPath(); x.ellipse(-2.6 * k, 8, 1.6 * k, 4, 0.3, 0, TAU); x.fill();
  x.restore();
};
const artworks = {};
const artwork = (url) => (artworks[url] ||= fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).catch((e) => { delete artworks[url]; throw e; }));
// The finished picture, painted in one go
const finished = (art, n, k = 1) => {
  const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = SHEET[0] * k; c.height = SHEET[1] * k; x.scale(k, k); sheetOfPaper(x);
  const p = new Painting({ ...art, ...art.pictures[n] }, PAINTING); p.upto(x, PAINTING + 1); return c;
};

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
  .world > :is(canvas, svg, .live) { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .live { pointer-events: none; } .live canvas { position: absolute; }
  svg.fx, .ui { pointer-events: none; }
  .ui { position: absolute; inset: 0; }

  svg.hot polygon { fill: rgba(255,255,255,.001); stroke: transparent; stroke-width: calc(2px / var(--z)); vector-effect: non-scaling-stroke; cursor: pointer; transition: stroke .2s, fill .2s; }
  svg.hot polygon.room { stroke-width: calc(1.5px / var(--z)); }
  @media (hover: hover) { svg.hot polygon:hover { stroke: rgba(255,255,255,.8); fill: rgba(255,255,255,.07); } }
  svg.hot polygon.pressed { stroke: #fff; fill: rgba(255,255,255,.14); }
  svg.hot polygon.portal { fill: rgba(255,232,190,.05); }
  .into { position: absolute; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 50%; background: rgba(26,30,40,.5); color: rgba(255,240,214,.92); --mdc-icon-size: 17px; pointer-events: none; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); }     /* an opening that leads on */
  .into ha-icon { transform: rotate(var(--turn)); } .into::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 1.5px solid rgba(255,226,176,.75); animation: call 3.6s ease-out infinite; }
  @keyframes call { 0%, 30% { transform: scale(.75); opacity: 0; } 45% { opacity: .9; } 100% { transform: scale(1.35); opacity: 0; } }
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
  .airflow.rise i { top: -44px; animation-name: risen; } @keyframes risen { 0% { transform: translateY(40px); opacity: 0; } 25% { opacity: .9; } 100% { transform: translateY(0); opacity: 0; } }
  .ui > * { transition-property: opacity, background, box-shadow, color; } .feeding .ui > * { opacity: 0 !important; }
  .whose { position: absolute; display: none; z-index: 4; transform: translate(-50%, -100%) scale(calc(1 / var(--z))); transform-origin: 50% 100%; text-align: center; cursor: pointer; pointer-events: auto; } .whose.on { display: block; }
  .whose .face { position: relative; display: grid; place-items: center; width: 62px; height: 62px; margin: 0 auto 5px; border-radius: 50%; background: #ffd27a; color: #2a2118; border: 3px solid #fff; box-shadow: 0 5px 16px rgba(0,0,0,.45); animation: nudge 1.5s ease-in-out infinite; }
  .whose .face::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 3px solid #ffd27a; animation: call 1.5s ease-out infinite; } .whose img { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; } .whose ha-icon { --mdc-icon-size: 34px; }
  .whose b { display: inline-block; padding: 3px 9px; border-radius: 11px; background: rgba(20,24,34,.86); color: #fff; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
  @keyframes nudge { 0%, 100% { transform: scale(1); filter: none; } 50% { transform: scale(1.1); filter: brightness(1.22); } } @media (prefers-reduced-motion: reduce) { .whose .face, .whose .face::after { animation: none; } }
  .look.due { color: #2a2118; background: #ffd27a; border-color: #ffe6b0; } .look.due::after { content: ""; position: absolute; inset: -5px; border-radius: 50%; border: 1.5px solid rgba(255,226,176,.8); animation: call 3.6s ease-out infinite; }
  .dot.lamp { display: none; color: #ffd27a; }
  .dot.lamp.on { display: block; }
  .nobat { position: absolute; display: none; transform: translate(-50%, -50%) scale(calc(1 / var(--z))); width: 24px; height: 24px; border-radius: 50%; place-items: center; color: #ffb74d; background: rgba(28,31,40,.86); box-shadow: 0 0 0 1px rgba(255,183,77,.55), 0 3px 10px rgba(0,0,0,.35); --mdc-icon-size: 15px; pointer-events: none; }
  .nobat.on { display: grid; } .nobat.tap { pointer-events: auto; cursor: pointer; z-index: 3; }
  .tank { position: absolute; display: none; transform: translate(-50%, -100%) scale(calc(1 / var(--z))); transform-origin: 50% 100%; align-items: center; gap: 4px; padding: 3px 9px 3px 6px; border-radius: 12px; font-size: 12px; font-weight: 600; white-space: nowrap; color: #fff; background: rgba(24,96,160,.94); box-shadow: 0 0 0 1px rgba(150,210,255,.7), 0 3px 12px rgba(0,0,0,.4); --mdc-icon-size: 15px; pointer-events: none; }
  .tank.on { display: flex; } .tank ha-icon { animation: breathe .8s ease-in-out infinite alternate; }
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

  .story { position: absolute; inset: 0; z-index: 3; cursor: pointer; background: rgba(14,16,24,0); transition: background .9s; } .story.open { background: rgba(14,16,24,.62); }
  .sheet { position: absolute; left: 0; top: 0; transform-origin: 50% 50%; box-sizing: border-box; opacity: 0; transition: transform 1s cubic-bezier(.5,.05,.2,1), opacity .55s .4s; will-change: transform; } .story.open .sheet { opacity: 1; transition: transform 1.1s cubic-bezier(.4,0,.15,1), opacity .45s; }
  .sheet svg { position: absolute; left: ${-7000 / PAGE[0]}%; top: ${-7000 / PAGE[1]}%; width: ${100 + 14000 / PAGE[0]}%; height: ${100 + 14000 / PAGE[1]}%; overflow: visible; filter: drop-shadow(0 16px 26px rgba(0,0,0,.5)); } .sheet canvas { position: relative; width: 100%; height: 100%; display: block; box-shadow: 0 0 0 1px rgba(120,90,60,.4); }
  .sheet.art canvas { position: absolute; box-shadow: none; } .sheet.art canvas:first-child { box-shadow: 0 12px 30px rgba(0,0,0,.45); } .sheet.art .tray, .sheet.art .hand { opacity: 0; transition: opacity .3s; } .story.open .art .tray, .story.open .art .hand { opacity: 1; transition: opacity .5s .7s; }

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
    .btn.big { display: none !important; }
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

  /* a speaker's window */
  dialog.sp { width: min(430px, calc(100vw - 16px)); max-height: min(780px, calc(100dvh - 24px)); padding: 0; border-radius: 26px; overflow: hidden; background: linear-gradient(#262b38, #1b1f29); box-shadow: 0 24px 70px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.09); }
  .clip .parts { display: flex; justify-content: center; gap: 8px; padding: 10px 18px 0; } .clip .parts button { width: 44px; height: 44px; border: 0; border-radius: 50%; font-family: inherit; font-size: 16px; font-weight: 600; color: #dfe6f2; background: rgba(255,255,255,.1); cursor: pointer; } .clip .parts .on { background: #5ec3f5; color: #06131c; }
  .clip [hidden] { display: none !important; } .clip video, .clip img.now { display: block; width: 100%; max-height: 62dvh; background: #000; aspect-ratio: 16 / 9; object-fit: contain; } .clip p { margin: 0; padding: 12px 18px 0; color: #dfe6f2; text-align: center; } .clip p:empty { display: none; } .clip .row { padding: 14px 16px 16px; } dialog.clip { width: min(760px, calc(100vw - 16px)); }
  dialog.sp[open] { display: flex; flex-direction: column; animation: come .26s ease-out; }
  @media (max-width: 700px) { dialog.sp { margin: auto auto calc(8px + env(safe-area-inset-bottom, 0px)); } }
  .sp .top { position: relative; flex: none; display: flex; align-items: center; gap: 13px; padding: 14px 62px 12px 14px; overflow: hidden; }
  .sp .top > .blur { position: absolute; inset: -30px; background-size: cover; background-position: center; filter: blur(26px) brightness(.5); opacity: 0; transition: opacity .4s; } .sp.plays .top > .blur { opacity: 1; }
  .sp .top > *:not(.blur) { position: relative; } .sp .art { flex: none; width: 62px; height: 62px; border-radius: 14px; background: rgba(255,255,255,.1) center / cover; display: grid; place-items: center; --mdc-icon-size: 30px; }
  .sp .what { min-width: 0; } .sp .what b, .sp .what small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sp .what b { font-size: 17px; font-weight: 600; } .sp .what small { margin-top: 2px; font-size: 13px; color: rgba(255,255,255,.75); }
  .sp .x { position: absolute !important; right: 10px; top: 10px; width: 42px; height: 42px; border: 0; border-radius: 50%; padding: 0; display: grid; place-items: center; background: rgba(10,13,20,.5); }
  .sp .body { overflow-y: auto; overscroll-behavior: contain; padding: 0 14px 16px; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; }
  .sp h4 { margin: 15px 2px 7px; font-size: 12px; font-weight: 600; letter-spacing: .04em; color: rgba(255,255,255,.62); }
  .sp .line { display: flex; gap: 8px; align-items: center; } .sp .chips { display: flex; flex-wrap: wrap; gap: 7px; } .sp .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .sp .k { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 6px 13px; border: 0; border-radius: 16px; background: rgba(255,255,255,.09); color: #eef2f8; font-size: 13.5px; font-weight: 600; text-align: left; touch-action: manipulation; transition: background .15s, transform .1s; --mdc-icon-size: 21px; }
  @media (hover: hover) { .sp .k:hover { background: rgba(255,255,255,.16); } } .sp .k:active { transform: scale(.96); background: rgba(255,255,255,.24); } .sp .k:focus-visible { outline: 2px solid #9cd0ff; outline-offset: 2px; } .sp .k[hidden], .sp [hidden] { display: none !important; }
  .sp .k.on { background: #ffd9ae; color: #2a2118; } .sp .k.go { background: #9cd0ff; color: #10202e; } .sp .two .k { justify-content: flex-start; min-height: 56px; min-width: 0; } .sp .two .k.all { grid-column: 1 / -1; } .sp .k > span { min-width: 0; } .sp .two .k b, .sp .two .k small { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sp .two .k small { font-size: 11.5px; font-weight: 400; color: rgba(255,255,255,.7); }
  .sp .music .k ha-icon { color: #e5a00d; } .sp .book .k ha-icon { color: #8ce8a6; } .sp .keys { justify-content: center; margin-top: 4px; } .sp .keys .k { flex: 1; } .sp .k ha-icon { flex: none; }
  .sp .book .none { margin: 0 2px; font-size: 13px; color: rgba(255,255,255,.72); }
  .sp .where .k { min-height: 38px; padding: 4px 13px; border-radius: 19px; } .sp .where { margin-top: 2px; } .sp .loud { margin-top: 10px; } .sp .loud .k { padding: 0; width: 46px; flex: none; }
  .sp input[type=range] { flex: 1; min-width: 0; height: 44px; margin: 0; accent-color: #ffd9ae; touch-action: none; } .sp .loud output { width: 40px; text-align: right; font-variant-numeric: tabular-nums; }
  .sp input[type=text] { flex: 1; min-width: 0; height: 46px; box-sizing: border-box; border-radius: 16px; border: 1px solid rgba(255,255,255,.22); background: rgba(0,0,0,.25); color: #fff; font: inherit; font-size: 16px; padding: 0 13px; outline: none; } .sp input[type=text]:focus { border-color: #9cd0ff; }
  .sp .say .line { margin-top: 8px; } .sp .lang { margin-top: 8px; } .sp .lang .k { min-height: 36px; padding: 4px 12px; border-radius: 18px; font-size: 12.5px; }
  .sp .more-list { position: absolute; inset: 0; z-index: 3; display: flex; flex-direction: column; background: #1f2430; animation: come .2s ease-out; } .sp .more-list header { flex: none; display: flex; align-items: center; gap: 8px; padding: 10px 14px; font-size: 16px; font-weight: 600; } .sp .more-list header .k { width: 44px; padding: 0; } .sp .more-list > div { overflow-y: auto; padding: 0 14px 16px; display: grid; gap: 7px; align-content: start; }
  .sp .more-list > div .k { justify-content: flex-start; min-height: 50px; } .sp .more-list i { flex: none; width: 38px; height: 38px; border-radius: 9px; background: rgba(255,255,255,.1) center / cover; display: grid; place-items: center; } .sp .more-list p { padding: 20px 4px; color: rgba(255,255,255,.7); }
  .sp .said { position: absolute; z-index: 4; left: 50%; bottom: 14px; transform: translate(-50%, 10px); width: max-content; max-width: calc(100% - 30px); box-sizing: border-box; padding: 10px 16px; border-radius: 16px; background: #0c0f16; font-size: 13.5px; font-weight: 600; opacity: 0; pointer-events: none; transition: opacity .2s, transform .2s; } .sp .said.show { opacity: 1; transform: translate(-50%, 0); }
  .pn .hero { position: relative; flex: none; overflow: hidden; } .pn .head { position: absolute; left: 18px; top: 15px; right: 66px; pointer-events: none; text-shadow: 0 1px 8px rgba(10,13,20,.8); } .pn .what b { font-size: 19px; } .pn .what small { white-space: normal; }
  .pn .film { aspect-ratio: 2; cursor: grab; touch-action: pan-y; padding-top: 26px; } .pn .film:active { cursor: grabbing; } .pn video { display: block; width: 100%; height: 100%; object-fit: cover; pointer-events: none; transition: filter .6s, opacity .6s; -webkit-mask-image: linear-gradient(transparent, #000 14%, #000 88%, transparent); mask-image: linear-gradient(transparent, #000 14%, #000 88%, transparent); }
  .pn .film.away video { filter: grayscale(1) brightness(.75); opacity: .35; } .pn .glow { position: absolute; left: 14%; right: 14%; bottom: 5%; height: 34%; border-radius: 50%; background: radial-gradient(closest-side, #4be38a, transparent); mix-blend-mode: screen; opacity: 0; pointer-events: none; transition: opacity .6s; } .pn .charge .glow { opacity: .55; animation: glow 2.6s ease-in-out infinite; } @keyframes glow { 50% { opacity: .2; } }
  .pn .map { aspect-ratio: var(--r, 1.5); margin-top: 52px; } .pn .map > img { display: block; width: 100%; height: 100%; object-fit: cover; -webkit-mask-image: linear-gradient(transparent, #000 17%, #000 94%, transparent); mask-image: linear-gradient(transparent, #000 17%, #000 94%, transparent); }
  .pn .spot { position: absolute; transform: translate(-50%, -50%); display: grid; place-items: center; min-width: 62px; min-height: 44px; padding: 4px 10px; border: 0; border-radius: 15px; background: rgba(18,22,32,.84); color: #fff; line-height: 1.15; box-shadow: 0 3px 12px rgba(0,0,0,.45), inset 0 0 0 2px var(--t, #888); touch-action: manipulation; } .pn .spot b { font-size: 16px; font-variant-numeric: tabular-nums; } .pn .spot small { font-size: 11px; color: rgba(255,255,255,.8); } .pn .spot.on small::after { content: " · air"; color: #8fd6ff; } .pn .spot:focus-visible { outline: 2px solid #9cd0ff; outline-offset: 2px; }
  .pn .tiles { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; } .pn .tiles > div { flex: 1 1 100px; box-sizing: border-box; min-width: 0; padding: 9px 12px; border-radius: 15px; background: rgba(255,255,255,.07); } .pn .tiles small { display: flex; gap: 5px; align-items: center; font-size: 11.5px; color: rgba(255,255,255,.7); --mdc-icon-size: 15px; } .pn .tiles b { display: block; margin-top: 2px; font-size: 16px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .pn .rows { display: grid; gap: 7px; } .pn .row { display: flex; align-items: center; gap: 11px; width: 100%; box-sizing: border-box; min-height: 52px; margin: 0; padding: 7px 12px; border: 0; border-radius: 16px; background: rgba(255,255,255,.07); color: #eef2f8; font: inherit; text-align: left; touch-action: manipulation; --mdc-icon-size: 22px; } .pn button.row:active { background: rgba(255,255,255,.2); } .pn button.row:focus-visible { outline: 2px solid #9cd0ff; outline-offset: 2px; } .pn .row > ha-icon { flex: none; color: rgba(255,255,255,.75); } .pn .row > span { flex: 1; min-width: 0; font-weight: 600; } .pn .row > span small { display: block; font-size: 12px; font-weight: 400; color: rgba(255,255,255,.7); }
  .pn .row > i { flex: none; position: relative; width: 46px; height: 27px; border-radius: 14px; background: rgba(255,255,255,.2); transition: background .2s; } .pn .row > i::after { content: ""; position: absolute; left: 3px; top: 3px; width: 21px; height: 21px; border-radius: 50%; background: #fff; transition: transform .2s; } .pn .row[aria-checked=true] > i { background: #57c785; } .pn .row[aria-checked=true] > i::after { transform: translateX(19px); } .pn .row.gone { opacity: .5; }
  .pn .num .k { flex: none; width: 44px; padding: 0; } .pn .num output { flex: none; min-width: 58px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; } .pn .num .k:disabled { opacity: .35; } .pn .air { margin-top: 8px; } .pn .chips .k { flex: 1; min-width: 74px; } .pn .six .k { flex: 1 1 30%; }
  .pn details { margin-top: 12px; } .pn summary { display: flex; align-items: center; min-height: 44px; padding: 0 4px; font-weight: 600; color: rgba(255,255,255,.85); cursor: pointer; list-style: none; } .pn summary::-webkit-details-marker { display: none; } .pn summary::after { content: ""; width: 7px; height: 7px; margin: -4px 5px 0 auto; border: solid rgba(255,255,255,.7); border-width: 0 2px 2px 0; transform: rotate(45deg); transition: transform .2s; } .pn details[open] summary::after { transform: rotate(-135deg); margin-top: 4px; }
  .pn .past { display: grid; grid-template-columns: auto 1fr auto; gap: 7px 12px; font-size: 13.5px; } .pn .past > * { color: rgba(255,255,255,.72); } .pn .past b { color: #fff; font-weight: 500; } .pn .past time { font-variant-numeric: tabular-nums; } .pn .past p { grid-column: 1 / -1; margin: 0; }
  @media (prefers-reduced-motion: reduce) { .pn .charge .glow { animation: none; } }
  /* the sprinklers' window: the controller on the wall, water runs down the wire of an open valve */
  .pn .board { margin-top: 50px; } .pn .board svg { display: block; width: 100%; height: auto; max-height: 290px; -webkit-mask-image: linear-gradient(transparent, #000 9%, #000 95%, transparent); mask-image: linear-gradient(transparent, #000 9%, #000 95%, transparent); }
  .pn .wire { opacity: 0; transition: opacity .5s; fill: none; stroke-linecap: round; } .pn .wire.on { opacity: 1; } .pn .wire path { fill: none; } .pn .wire .aura { stroke: var(--c); stroke-width: 46; opacity: .7; filter: blur(12px); } .pn .wire .core { stroke: var(--c); stroke-width: 11; } .pn .wire .drops { stroke: #1684ff; stroke-width: 12; stroke-dasharray: .1 27; animation: drops 1s linear infinite; } .pn .wire:not(.on) .drops { animation: none; } @keyframes drops { to { stroke-dashoffset: -27.1; } }
  .pn .led { fill: #37ff9b; opacity: .5; filter: blur(11px); mix-blend-mode: screen; animation: led 2.4s ease-in-out infinite; } @keyframes led { 50% { opacity: .12; } }
  .pn .valve { position: relative; overflow: hidden; } .pn .valve .k { flex: none; min-width: 92px; } .pn .valve > ha-icon { transition: color .3s; } .pn .valve.on > ha-icon { color: var(--c); } .pn .valve.on { background: color-mix(in srgb, var(--c) 17%, transparent); } .pn .valve.on .k { background: var(--c); color: #10202e; } .pn .valve em { position: absolute; left: 0; bottom: 0; height: 3px; background: var(--c); transition: width 1s linear; } .pn .valve small { font-variant-numeric: tabular-nums; } .pn .rows + .num { margin-top: 7px; } .pn .num + .chips { margin-top: 7px; } .pn .num + .chips .k { min-width: 56px; }
  .pn .rain { display: flex; gap: 5px; } .pn .rain > div { flex: 1 1 0; min-width: 0; display: grid; justify-items: center; gap: 3px; padding: 9px 1px 8px; border-radius: 14px; background: rgba(255,255,255,.07); text-align: center; --mdc-icon-size: 24px; } .pn .rain small { font-size: 11px; color: rgba(255,255,255,.72); white-space: nowrap; } .pn .rain b { font-size: 13.5px; font-variant-numeric: tabular-nums; } .pn .rain > div > ha-icon { color: #9fb4cc; } .pn .rain i { position: relative; width: 24px; height: 24px; color: rgba(255,255,255,.2); } .pn .rain i ha-icon { position: absolute; inset: 0; } .pn .rain i ha-icon + ha-icon { color: #58b4ff; clip-path: inset(calc(92% - var(--k, 0%) * .84) 0 0 0); }
  @media (prefers-reduced-motion: reduce) { .pn .wire .drops, .pn .led { animation: none; } .pn .valve em { transition: none; } }
  /* the party's window: the floor as a dance floor */
  .pn .dance { margin-top: 50px; aspect-ratio: 1.9; } .pn .dance > img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: 50% 40%; transition: filter 1s; filter: brightness(.8); -webkit-mask-image: linear-gradient(transparent, #000 12%, #000 92%, transparent); mask-image: linear-gradient(transparent, #000 12%, #000 92%, transparent); } .pn .dance.on > img { filter: brightness(.34) saturate(.8); } .pn .dance canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity 1s; mix-blend-mode: screen; -webkit-mask-image: linear-gradient(transparent, #000 12%, #000 92%, transparent); mask-image: linear-gradient(transparent, #000 12%, #000 92%, transparent); } .pn .dance.on canvas { opacity: 1; }
  .pn .acts { display: flex; gap: 8px; margin-top: 12px; } .pn .acts .k { flex: 1; min-height: 52px; } .pn .acts .k:disabled { opacity: .4; }
  /* who is it: the camera follows somebody, a tap on a face says who */
  .who-cam .cam { aspect-ratio: 16 / 9; background: #0c0f16; cursor: zoom-out; } .who-cam .cam.wide { cursor: zoom-in; } .who-cam .cam > * { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .who-cam .cam img { filter: blur(3px); } .who-cam .cam video { transform-origin: 0 0; opacity: 0; transition: opacity .35s; -webkit-mask-image: none; mask-image: none; } .who-cam .cam video.in { opacity: 1; } .who-cam .cam .shade { background: linear-gradient(rgba(10,13,20,.72), transparent 34%); pointer-events: none; } .who-cam .cam p { inset: auto 0 10px; height: auto; margin: 0; text-align: center; font-size: 13px; text-shadow: 0 1px 6px #000; pointer-events: none; }
  .who-cam .body { flex: 1; min-height: 0; } .who-cam .seen { display: flex; gap: 8px; overflow-x: auto; margin: 0 -14px; padding: 12px 14px 4px; scrollbar-width: none; } .who-cam .seen button { flex: none; width: 66px; padding: 0; border: 0; background: none; color: rgba(255,255,255,.75); font: inherit; font-size: 11px; line-height: 1.25; text-align: center; touch-action: manipulation; } .who-cam .seen i { display: block; width: 62px; height: 62px; margin: 0 auto 4px; border-radius: 15px; background: rgba(255,255,255,.08) center / cover; box-shadow: inset 0 0 0 1px rgba(255,255,255,.12); } .who-cam .seen .on i { box-shadow: 0 0 0 3px #9cd0ff; } .who-cam .seen b { display: block; color: #fff; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who-cam .way { margin-top: 9px; } .who-cam .faces { display: grid; grid-template-columns: repeat(auto-fill, minmax(66px, 1fr)); gap: 12px 4px; margin: 14px 0 12px; } .who-cam .faces button { position: relative; padding: 0; border: 0; background: none; color: rgba(255,255,255,.85); font: inherit; font-size: 12px; text-align: center; touch-action: manipulation; } .who-cam .faces i { position: relative; display: grid; place-items: center; width: 54px; height: 54px; margin: 0 auto 4px; border-radius: 50%; background: #3b4356; font-style: normal; font-size: 21px; font-weight: 600; overflow: hidden; box-shadow: 0 0 0 2px rgba(255,255,255,.2); transition: transform .15s; } .who-cam .faces i img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .who-cam .faces .home i { box-shadow: 0 0 0 2.5px #57c785; } .who-cam .faces .on i { box-shadow: 0 0 0 4px #9cd0ff; transform: scale(1.06); } .who-cam .faces .on { color: #fff; font-weight: 600; } .who-cam .faces .on::after { content: "✓"; position: absolute; left: calc(50% + 13px); top: 34px; width: 21px; height: 21px; border-radius: 50%; background: #9cd0ff; color: #10202e; font-size: 14px; line-height: 21px; } .who-cam .faces span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who-cam :is(.seen, .faces) button:focus-visible { outline: 2px solid #9cd0ff; outline-offset: 2px; border-radius: 12px; } .who-cam .foot { flex: none; padding: 10px 14px calc(14px + env(safe-area-inset-bottom, 0px)); background: #1b1f29; box-shadow: 0 -8px 18px rgba(0,0,0,.28); } .who-cam .foot .k { width: 100%; min-height: 50px; font-size: 15px; } .who-cam .foot .k:disabled { background: rgba(255,255,255,.08); color: rgba(255,255,255,.55); } .who-cam .said { bottom: 82px; }
  @media (prefers-reduced-motion: reduce) { dialog.sp, .sp .more-list { animation: none !important; } }
  /* somebody's window: the photo opens out from the face; a tap shows all of it */
  .who-is .hero { height: min(54dvh, 430px); background: #0c0f16; cursor: zoom-in; touch-action: none; user-select: none; -webkit-user-select: none; }
  .who-is .hero .ph { position: absolute; left: 0; top: 0; transform-origin: 0 0; max-width: none; opacity: 0; transition: opacity .45s, transform .85s cubic-bezier(.2,.75,.2,1); -webkit-user-drag: none; will-change: transform; } .who-is .ph.in { opacity: 1; } .who-is .held .ph { transition: opacity .45s; }
  .who-is .hero.out { animation: outof .95s cubic-bezier(.2,.75,.2,1); } @keyframes outof { from { clip-path: circle(56px at 50% 50%); } to { clip-path: circle(100% at 50% 50%); } }
  .who-is .shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(rgba(10,13,20,.66), transparent 27%, transparent 52%, rgba(10,13,20,.84)); transition: opacity .3s; }
  .who-is .cap { position: absolute; left: 18px; right: 18px; bottom: 15px; pointer-events: none; text-shadow: 0 1px 7px rgba(10,13,20,.9); } .who-is .cap b { display: block; font-size: 16px; font-weight: 600; } .who-is .cap small { display: block; margin-top: 2px; font-size: 13px; color: rgba(255,255,255,.86); }
  .who-is .dots { display: flex; gap: 5px; margin-top: 9px; } .who-is .dots i { flex: 1; max-width: 42px; height: 3px; border-radius: 2px; background: rgba(255,255,255,.34); } .who-is .dots i.on { background: #fff; }
  .who-is .step { position: absolute; top: 50%; width: 44px; height: 44px; margin-top: -22px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: rgba(10,13,20,.42); color: #fff; } .who-is .step.b { left: 8px; } .who-is .step.f { right: 8px; }
  dialog.who-is.full { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border-radius: 0; background: #07090d; } .who-is.full .hero { height: 100%; flex: 1; cursor: zoom-out; } .who-is.full .body, .who-is.full .head { display: none; } .who-is.full .cap { bottom: calc(18px + env(safe-area-inset-bottom, 0px)); } .who-is.full.near :is(.cap, .shade, .step) { opacity: 0; } .who-is.full .x { top: calc(10px + env(safe-area-inset-top, 0px)); }
  .who-is .x { z-index: 2; } .who-is .choose { display: flex; gap: 8px; margin-top: 14px; } .who-is .choose .k { flex: 1; flex-direction: column; gap: 3px; min-height: 62px; } .who-is .choose .k.on { background: var(--c); color: #14202c; } .who-is .choose small { font-size: 11px; font-weight: 500; opacity: .75; } .who-is .map { width: 100%; margin: 14px 0 0; aspect-ratio: auto; }
  @media (prefers-reduced-motion: reduce) { .who-is .hero.out { animation: none; } .who-is .hero .ph { transition: none; } }
  .hot polygon.due { fill: rgba(255,210,122,.1); stroke: #ffd27a; stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke; animation: due 2.8s ease-in-out infinite; } @keyframes due { 50% { stroke-opacity: .25; fill-opacity: .2; } }

  /* the remote control: from the bottom on a phone, in the middle of a PC */
  dialog .pick.big { grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; }
  dialog .pick.big .btn { grid-template-columns: 1fr; justify-items: center; align-content: center; gap: 7px; min-height: 118px; padding: 12px 4px; border-radius: 20px; font-size: 17px; font-weight: 600; text-align: center; border: 2px solid color-mix(in srgb, var(--c) 45%, transparent); background: color-mix(in srgb, var(--c) 13%, #2b3140); color: #fff; }
  dialog .pick.big ha-icon { --mdc-icon-size: 42px; width: 42px; height: 42px; color: var(--c); } dialog .pick.big small { grid-column: 1; }
  dialog .pick.big .btn[aria-pressed=true] { background: var(--c); border-color: #fff; color: #14202c; } dialog .pick.big .btn[aria-pressed=true] ha-icon { color: #14202c; } dialog .pick.big .btn[aria-pressed=true] small { color: rgba(20,32,44,.8); }
  dialog.tv { width: min(380px, calc(100vw - 16px)); padding: 10px; border-radius: 26px; background: linear-gradient(#262b38, #1b1f29); box-shadow: 0 24px 70px rgba(0,0,0,.6), inset 0 0 0 1px rgba(255,255,255,.09); user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  dialog.tv[open] { animation: come .26s ease-out; } @keyframes come { from { transform: translateY(36px); opacity: 0; } }
  @media (max-width: 700px) { dialog.tv { margin: auto auto calc(8px + env(safe-area-inset-bottom, 0px)); } }
  .tv .key { display: grid; place-items: center; padding: 0; border: 0; border-radius: 18px; min-height: 52px; background: rgba(255,255,255,.085); color: #eef2f8; touch-action: manipulation; transition: background .15s, transform .1s, opacity .25s; --mdc-icon-size: 24px; }
  @media (hover: hover) { .tv .key:hover { background: rgba(255,255,255,.15); } } .tv .key:active { transform: scale(.94); background: rgba(255,255,255,.24); }
  .tv .key span { font-size: 11px; font-weight: 600; } .tv .key:has(span) { align-content: center; gap: 2px; }
  .tv .screen { position: relative; overflow: hidden; border-radius: 17px; aspect-ratio: 16 / 9; background: radial-gradient(90% 90% at 50% 20%, #1c2433, #070a10); }
  .tv .screen > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .tv .screen > i { position: absolute; left: 0; bottom: 0; height: 4px; background: #e5a00d; }
  .tv .now { position: absolute; inset: 0; display: flex; align-items: center; gap: 14px; padding: 14px 16px; } .tv .now > div { min-width: 0; } .tv .now .poster { height: 100%; max-width: 44%; object-fit: contain; border-radius: 8px; }
  .tv .now b { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; font-size: 18px; font-weight: 600; line-height: 1.2; } .tv .now small { display: block; margin-top: 4px; font-size: 13px; color: rgba(255,255,255,.72); }
  .tv .now.over { inset: auto 0 0 0; padding: 26px 14px 9px; background: linear-gradient(transparent, rgba(0,0,0,.72)); } .tv .now.over b { font-size: 13.5px; } .tv .now.bare { padding: 0 14px 9px; background: none; } .tv.off .now { justify-content: center; } .tv.off .now b { color: rgba(255,255,255,.6); font-weight: 500; }
  .tv .x { position: absolute; right: 7px; top: 7px; width: 42px; height: 42px; min-height: 0; border-radius: 50%; background: rgba(10,13,20,.6); --mdc-icon-size: 20px; }
  .tv .keys { display: flex; gap: 7px; margin-top: 9px; } .tv .keys .key { flex: 1 1 0; min-width: 0; min-height: 56px; }
  .tv .power { background: rgba(255,82,71,.2); color: #ff9088; } .tv.off .power { background: rgba(86,205,120,.24); color: #8ce8a6; flex-grow: 2.2; }
  .tv .app ha-icon { color: var(--c); } .tv .app.here { background: color-mix(in srgb, var(--c) 34%, transparent); box-shadow: inset 0 0 0 1.5px var(--c); }
  .tv .field { display: grid; grid-template-columns: 1fr auto 1fr; gap: 12px; align-items: stretch; margin-top: 12px; } .tv .col { display: grid; gap: 8px; }
  .tv .pad { position: relative; width: clamp(186px, 54vw, 212px); aspect-ratio: 1; border-radius: 50%; background: radial-gradient(closest-side, transparent 40%, rgba(0,0,0,.35) 41%, transparent 43%), radial-gradient(#3d4558, #2c3240); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12), 0 8px 22px rgba(0,0,0,.35); touch-action: none; cursor: pointer; outline: none; }
  .tv .pad:focus-visible { box-shadow: 0 0 0 2px #9cd0ff; } .tv .pad > * { position: absolute; pointer-events: none; transition: color .15s, transform .15s, background .15s; } .tv .pad ha-icon { --mdc-icon-size: 34px; color: rgba(255,255,255,.72); }
  .tv .pad ha-icon:nth-child(1) { left: calc(50% - 17px); top: 9px; } .tv .pad ha-icon:nth-child(2) { right: 9px; top: calc(50% - 17px); } .tv .pad ha-icon:nth-child(3) { left: calc(50% - 17px); bottom: 9px; } .tv .pad ha-icon:nth-child(4) { left: 9px; top: calc(50% - 17px); }
  .tv .pad b { inset: 30%; display: grid; place-items: center; border-radius: 50%; font-size: 17px; font-weight: 600; background: linear-gradient(#566079, #434b5f); }
  .tv .pad[data-on="UP"] ha-icon:nth-child(1), .tv .pad[data-on="RIGHT"] ha-icon:nth-child(2), .tv .pad[data-on="DOWN"] ha-icon:nth-child(3), .tv .pad[data-on="LEFT"] ha-icon:nth-child(4) { color: #ffd9ae; transform: scale(1.3); } .tv .pad[data-on="CENTER"] b { background: #ffd9ae; color: #2a2118; }
  .tv.off :is(.field, .app) { opacity: .5; }
  .tv .extras { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 7px; margin-top: 12px; } .tv .extras:empty { display: none; } .tv .extras .key { position: relative; overflow: hidden; align-content: start; padding: 8px 5px 7px; gap: 3px; min-height: 76px; --mdc-icon-size: 22px; }
  .tv .extras span { line-height: 1.2; } .tv .extras small { font-size: 10.5px; line-height: 1.2; color: rgba(255,255,255,.66); } .tv .extras .on { background: rgba(156,208,255,.2); box-shadow: inset 0 0 0 1.5px rgba(156,208,255,.75); } .tv .extras .on ha-icon { color: #9cd0ff; }
  .tv .extras .runs { background: rgba(255,179,71,.2); box-shadow: inset 0 0 0 1.5px #ffb347; } .tv .extras .runs small { color: #ffd9ae; font-weight: 700; font-variant-numeric: tabular-nums; }
  .tv .holds::after { content: ""; position: absolute; inset: 0; background: rgba(255,255,255,.16); transform: scaleX(0); transform-origin: left; } .tv .holds:active::after { transform: none; transition: transform .5s linear .08s; }
  .tv .choose { position: absolute; inset: auto 8px 8px; z-index: 2; display: grid; gap: 8px; padding: 14px 12px 12px; border-radius: 20px; background: #2b3242; box-shadow: 0 -14px 44px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,255,255,.14); animation: come .2s ease-out; } .tv .choose p { margin: 0; text-align: center; font-size: 15px; font-weight: 600; }
  .tv .choose div { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; } .tv .choose .key b { font-size: 21px; line-height: 1; } .tv .choose .key[data-min] { align-content: center; gap: 3px; min-height: 60px; } .tv .choose .stop { background: rgba(255,82,71,.24); color: #ffa39c; } .tv .choose > .key span { font-size: 14px; } .tv .choose .no { min-height: 46px; background: none; }
  .tv .said { position: absolute; left: 10px; top: 10px; max-width: calc(100% - 78px); padding: 9px 13px; border-radius: 14px; background: rgba(12,15,22,.9); font-size: 13.5px; font-weight: 600; opacity: 0; transform: translateY(-8px); transition: opacity .25s, transform .25s; pointer-events: none; } .tv .said.show { opacity: 1; transform: none; }
  .tv .screen > .sign { position: absolute; inset: 0; width: 100%; height: 100%; }
  .sign .run { animation: sign-run 3.8s linear infinite; } @keyframes sign-run { to { stroke-dashoffset: -100; } }
  .sign .streak { animation: sign-streak 2.3s linear infinite; } @keyframes sign-streak { from { transform: translateX(-150px); } to { transform: translateX(150px); } }
  .sign .sweep { animation: sign-sweep 5.5s ease-in-out infinite; } @keyframes sign-sweep { 0%, 30% { transform: translateX(-130px); } 75%, 100% { transform: translateX(130px); } }
  .sign .beat { transform-box: fill-box; transform-origin: center; animation: sign-beat 2.6s ease-in-out infinite; } @keyframes sign-beat { 50% { transform: scale(1.075); } }
  .sign .glow { animation: sign-glow 3.2s ease-in-out infinite; } @keyframes sign-glow { 0%, 100% { opacity: 1; } 45% { opacity: .42; } }
  .sign .bars rect { transform-box: fill-box; transform-origin: bottom; animation: sign-bars .85s ease-in-out infinite alternate; } @keyframes sign-bars { from { transform: scaleY(.25); } }
  @media (max-height: 640px) { .tv .screen { aspect-ratio: 21 / 9; } }

  @media (prefers-reduced-motion: reduce) { dialog.tv, .tv .choose, .sign * { animation: none !important; } .sign .streak, .sign .sweep { visibility: hidden; } .aura *, .scan, .spray, .rings i, .airflow i, .grip ha-icon, .into::after, .tank ha-icon, svg.hello { animation: none !important; } .world, .world > * { transition: none; } }
`;

// ------------------------------------------------------------------ the card
class IsoRoomCard extends HTMLElement {
  setConfig(config) {
    if (!config || !config.path) throw new Error("iso-room-card: 'path' is required, e.g. /local/iso/office");
    this._config = { sun: "sun.sun", asset_version: ISO_VERSION, image_ext: "webp", ...config };
    for (const k of ["lights", "power", "overlays", "info", "chips", "covers", "links", "doors", "switches", "variants", "clocks", "screens", "signs", "visors", "sparkles", "pulses", "sprays", "flows", "acts", "house"]) this._config[k] = list(config[k]);
    const c = this._config, last = (v, by) => String(v).split(by).pop();
    // what goes without saying: a light's layer and name, the spot of a doorway
    c.lights = c.lights.map((l) => (typeof l === "string" ? { entity: l } : l)).map((l) => {
      const id = last(l.entity, "."), no = id.match(/_(\d+)$/)?.[1];
      return { layer: `light_${id}`, name: no ? `Light ${no}` : id[0].toUpperCase() + id.slice(1).replace(/_/g, " "), ...l };
    });
    c.doors = c.doors.map((d) => ({ region: `door_${last(d.path, "/")}`, ...d }));
    const at = c.house.flatMap((h) => [h.entity, h.grid, h.when?.entity, h.zones, Object.values(h.busy || {}), list(h.bins).map((b) => b.entity), list(h.groups).map((g) => g.lights)]).flat(2);
    this._ids = [...new Set([c.sun, ...c.house.flatMap((h) => list(h.valves).flatMap((x) => [x.entity, x.status])), ...at, c.cover?.entity, c.climate?.entity, c.climate?.main, c.notes, ...c.acts.flatMap((a) => [a.day, a.fed, a.today]), ...list(c.all_lights), ...c.switches.flatMap((s) => s.lights || []), ...c.power.flatMap((p) => [p.entity, p.state_entity]),
      ...[c.lights, c.covers, c.overlays, c.info, c.chips, c.variants, c.links, c.doors, c.clocks, c.screens, c.signs, c.sprays].flat().map((x) => x.entity), ...c.flows.flatMap((f) => [f.sun, f.grid]), ...c.screens.flatMap((x) => [x.picture, x.plex]),
      ...c.info.flatMap((x) => [x.full?.entity, x.remote?.screen, x.remote?.plex, x.remote?.send, ...list(x.remote?.volume).map((v) => v.entity || v), x.wash?.turn, ...list(x.remote?.extras).map((e) => e.entity)]), ...[...c.info, ...c.variants, ...c.doors, ...c.house].map((x) => x.battery)].flat().filter(Boolean))];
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
    this._clip();
  }

  // Home Assistant keeps every view you visit: give the big pictures back while this one is off screen
  disconnectedCallback() {
    this._stop();
    if (this._canvas) this._canvas.width = this._canvas.height = 0;
  }

  _stop() {
    cards.delete(this);
    cancelAnimationFrame(this._raf);
    cancelAnimationFrame(this._rolling); this._rolling = 0;
    this._page?.close();
    if (this._show_) { this._show_.stop(); this._show_ = null; for (const a of this._acts()) if (["drums", "piano", "worship"].includes(a.how) && this._play[a.name]) this._play[a.name].end ||= Date.now(); }
    clearTimeout(this._beat);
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
    this._play = {};    // small surprises: {name: {since, until, end}}
    this._turns = {};   // variants that take turns with the normal picture: {name: {on, at}}
    this._films = [];
    this._timers = [];
    this._zoom = { z: 1, x: 0, y: 0 };
    this._fit = null;
    const c = this._config, root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${STYLE}</style><ha-card><div class="page">
      <div class="view col"><div class="house"></div><div class="stage"><div class="world"><canvas></canvas><div class="live"></div><svg class="fx"></svg><svg class="hot"></svg><div class="ui"></div></div>
        <div class="loading">Loading…</div><button class="btn fit"><ha-icon icon="mdi:fit-to-page-outline"></ha-icon>Whole room</button><div class="hud"><div class="toast"></div></div></div></div>
      <div class="side"><h2></h2><div class="bar"></div><button class="more" type="button" title="All controls" aria-label="All controls"></button><div class="panel"></div></div></div><dialog tabindex="-1" autofocus></dialog></ha-card>`;
    const q = (s) => root.querySelector(s);
    this._stage = q(".stage"); this._world = q(".world"); this._canvas = q("canvas"); this._fx = q("svg.fx"); this._hot = q("svg.hot"); this._ui = q(".ui"); this._moves = q(".live");
    this._bar = q(".bar"); this._panel = q(".panel"); this._toastEl = q(".toast"); this._dialog = q("dialog"); this._dialog.addEventListener("click", (e) => { if (e.detail && performance.now() - this._opened < 300) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);      // a finger sends its click after the tap: that one isn't meant for the window that has just opened under it
    this._card = q("ha-card"); this._view = q(".view"); this._house = q(".house");
    if (c.max_width != null) this._stage.style.setProperty("--iso-max-width", `${c.max_width}px`);
    this._bindStage();
    this._canvas.addEventListener("contextrestored", () => this._changed());   // the browser had to drop the picture (graphics driver restarted, app long in the background): draw it again
    q(".fit").addEventListener("click", () => this._frame(true));
    q(".more").addEventListener("click", () => this._panel.scrollIntoView({ behavior: "smooth", block: "start" }));
    this._buildPanel();
    this._sizes?.disconnect();
    this._sizes = new ResizeObserver(() => requestAnimationFrame(() => this._layout()));
    for (const el of [this._view, this._stage, this._house]) this._sizes.observe(el);
    this._sees?.disconnect();
    this._sees = new IntersectionObserver((e) => { this._away = !e[e.length - 1].isIntersecting; this._roll(); });   // nothing moves for nobody
    this._sees.observe(this._stage);
    if (this.isConnected) cards.add(this);
    const key = c.title || c.path, ask = this._asked();
    if (ask != null) memory.set(`side ${key}`, ask);
    const saved = ask == null ? memory.get(`side ${key}`) : String(ask), side = c.turn_path && (saved == null ? c.start_turned : saved === "1") ? 1 : 0;
    const canvas = this._canvas;
    if (c.clips) window.addEventListener("location-changed", () => this._clip());
    this._show(side).then(() => { this._hello(key); this._clip(); }).catch((e) => {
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
    this._ui.replaceChildren(); this._moves.replaceChildren();
    this._films = []; this._water = null;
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
    if (was && Math.abs(was.w - w) > 2) this._page?.close();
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
    if (this._turning || !this._config.turn_path) return;
    this._turning = true;
    this._page?.close();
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
  _extras(kind) { const x = [...list(this._config[kind]), ...list(this._scene.fx?.[kind])]; return kind === "variants" ? x.sort((a, b) => !!a.entity - !!b.entity) : x; }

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
    const small = [], made = {};
    const air = c.climate && (c.climate.anchor || c.climate.entity), vent = air && sc.anchors?.[air], lamps = c.lights.map((l) => pend[l.anchor || l.entity] || sc.anchors?.[l.anchor || l.entity]).filter(Boolean);
    const region = (key, name, tap, hold, twice) => {
      const poly = list(key).map((k) => sc.regions?.[k]).find(Boolean);
      if (!poly) return null;   // not visible from this side: it is still in the list
      const el = svgEl("polygon", { points: poly.map((p) => p.join(",")).join(" ") }, this._hot), xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
      if (Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < sc.size[0] * 0.002) return el.remove(), null;      // on a wall that is seen edge-on
      const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      const own = list(key).find((k) => sc.regions[k]), tag = div("tag", this._ui, esc(name));
      const all = [poly, ...list(sc.parts?.[own])].map((p, i) => {
        const e = i ? svgEl("polygon", { points: p.map((q) => q.join(",")).join(" ") }, this._hot) : el, title = svgEl("title", {}, e), act = this._hook(e, name, tap, hold, twice)._act;
        title.textContent = name;
        this._areas.push({ act, el: e, poly: p, broad: breadth(p) });
        return { e, title, act };
      }), act = all[0].act;
      tag.style.cssText = this._pct(mid);
      const hide = (v) => { tag.style.display = v ? "none" : ""; for (const a of all) { a.act.off = v; a.e.style.display = v ? "none" : ""; } };
      return made[own] = { el, mid, poly, hide, tag, key: own, top: poly.reduce((a, p) => (p[1] < a[1] ? p : a)), call: (n) => { if (act.name !== n) for (const a of all) a.act.name = a.title.textContent = tag.textContent = n; } };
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
      this._areas.push({ act: this._hook(el, lk.name || lk.room, () => this._go(lk.path, lk.side))._act, el, poly: r.poly, broad: breadth(r.poly) });
      if (lk.name) div(`tag ${c.room_labels === false ? "" : "keep"}`, this._ui, esc(lk.name)).style.cssText = this._pct(r.label);
    }
    const empty = (r, id) => this._mark("nobat", '<ha-icon icon="mdi:battery-alert-variant-outline"></ha-icon>', r.at || free(r), (el) => el.classList.toggle("on", this._flat(id)));
    const ways = [];
    for (const d of c.doors) {
      const r = region(d.region, d.name, () => this._through(d), d.entity && more(d.entity), d.entity && more(d.entity));
      if (r) ways.push(r);
      if (r && d.at) {      // the way out also gets a button on the empty ground outside
        const at = d.at.map((v, i) => v * sc.size[i]), el = div("bulb way", this._ui, `<ha-icon icon="${esc(d.icon || "mdi:pine-tree")}"></ha-icon>`);
        el.style.cssText = r.tag.style.cssText = this._pct(at); r.tag.classList.add("under"); el.title = d.name;
        this._hook(el, d.name, () => this._through(d)); this._eyes.push({ el, at });
      }
      if (r && d.battery) empty(r, d.entity);
      if (!r || !list(sc.portals).includes(r.key)) continue;
      r.el.classList.add("portal");      // an opening without a door: an arrow in it, along the floor and away from the middle of the picture
      const away = r.mid.map((v, i) => v - sc.size[i] / 2), arrow = div("into", this._ui, '<ha-icon icon="mdi:arrow-right-thin"></ha-icon>');
      arrow.style.cssText = `${this._pct(r.mid)}--turn:${away[0] < 0 ? (away[1] < 0 ? 210 : 150) : away[1] < 0 ? -30 : 30}deg`;
    }
    if (c.turn_path) region("turn", this._turnName(), () => this._turn());
    for (const cv of [...list(c.cover), ...c.covers]) {
      if (cv.plate) region(cv.plate, `${cv.name || "Blind"} switch`, () => this._askCover(cv), (p) => this._askCover(cv, p));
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
      if (r && it.wash?.turn) {
        const e = this._mark("whose", '<span class="face"><ha-icon icon="mdi:hanger"></ha-icon><img alt=""></span><b></b>', [r.mid[0], r.top[1]], (el) => {
          const t = this._washes(it) ? null : this._turnOf(it.wash.turn), img = el.querySelector("img");
          el.classList.toggle("on", !!t);
          if (!t || el._who === (el._who = JSON.stringify(t))) return;
          img.style.display = t.pic ? "" : "none"; if (t.pic) img.src = t.pic;
          el.querySelector("b").textContent = t.name ? `${t.name}, hang it out!` : "Hang it out!"; el.title = "Hung out? Tap here";
        });
        e.querySelector("img").onerror = (ev) => { ev.target.style.display = "none"; };
        this._hook(e, "Hung out? Tap the face", () => this._hungOut(it)); e._act.first = true;
      }
      if (r && it.battery) empty(r, it.entity);
      const spot = !r && it.battery && it.spot?.[this._sideNow ? "b" : "a"];
      if (spot) {
        const e = empty({ at: spot.map((v, i) => v * sc.size[i]) }, it.entity), low = () => { const left = this._charge(it.entity); return `${it.name}: ${this._lost(it.entity) ? "no signal, the battery is probably empty" : left <= 5 ? "battery empty" : `battery at ${Math.round(left)}%`}${it.cell ? `. Takes ${it.cell}` : ""}`; };
        e.classList.add("tap"); e.title = `${it.name}: battery`; this._hook(e, e.title, () => this._toast(low(), 5000))._act.first = true;
      }
      if (r && it.full) this._mark("tank", '<ha-icon icon="mdi:water-alert"></ha-icon>Tank full', [r.mid[0], r.top[1] - 6], (el) => el.classList.toggle("on", this._full(it)));
    }
    for (const p of c.pulses) if (p.region) region(p.region, p.name || "Glow", () => this._glow(p, true));
    for (const a of this._acts()) {
      if (a.button && made[a.region]) { small.push({ it: a, r: made[a.region], tap: () => this._perform(a.name) }); continue; }      // something else already happens where it is tapped
      const r = region(a.region, a.say?.[0] || a.title || a.name, () => this._perform(a.name));
      if (a.button && r) small.push({ it: a, r, tap: () => this._perform(a.name) });
      if (r && a.day) this._marks.push(() => r.el.classList.toggle("due", this._hungry(a)));
      if (r && a.say?.[1]) this._marks.push(() => r.call(a.say[this._acting(a.name) ? 1 : 0]));
      const r2 = a.shut && region(a.shut, a.say?.[1] || a.title || a.name, () => this._perform(a.name));      // a curtain drawn across a door is in front of it
      if (r2) this._marks.push(() => { const on = !!this._acting(a.name); r2.hide(!on); for (const w of [r, ...ways.filter((w) => w.key === a.blocks)]) w?.hide(on); });
    }
    if (c.climate?.region) region(c.climate.region, c.climate.name || "Heater", () => this._askClimate(), (p) => this._askClimate(p));
    const walls = c.switches.length || !c.lights.length ? c.switches : Object.keys(sc.regions || {}).filter((k) => k.startsWith("switch")).map((k) => ({ region: k }));   // light switches on the wall: this room's lights
    for (const s of walls) {
      const ids = () => (s.lights ? list(s.lights) : this._roomLights()), r = region(s.region, s.name || "Light switch", () => this._switch(ids(), s.name));
      if (r && this._elsewhere(ids())) this._mark("dot lamp", "", [r.top[0], r.top[1] - 12], (el) => el.classList.toggle("on", this._anyOn(ids())));
    }

    // Of two things that lie over each other the smaller one comes on top: a mouse couldn't reach the speaker on the desk otherwise
    const size = ({ poly: p }) => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0));
    for (const a of [...this._areas].sort((a, b) => size(b) - size(a))) this._hot.appendChild(a.el);

    // Light buttons above the lamps, a dashed line down to each fitting
    for (const l of c.lights) {
      const key = l.anchor || l.entity, base = sc.anchors?.[key];
      if (!base) continue;
      const at = this._clear(pend[key] || base, key, pend), dots = (sc.fixtures?.[key] || (pend[key] ? [base] : [])).map((f) => {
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
      this._mark(`airflow${c.climate.region ? " rise" : ""}`, "<i></i><i></i><i></i>", vent, (el) => { const f = this._airflow(); el.classList.toggle("on", !!f); el.style.setProperty("--flow", f || ""); });
      const el = this._mark("spot", "–", at, (e) => { e.textContent = this._climateText(); });
      this._hook(el, c.climate.name || "Air conditioning", c.climate.region ? () => this._askClimate() : more(c.climate.entity));
    }

    // The way to a place that is not in this picture (the garden, from a floor): a button on the empty ground where it lies
    for (const lk of c.links) {
      if (!lk.at || sc.links?.[lk.room]) continue;
      const name = lk.name || lk.room, at = lk.at.map((v, i) => v * sc.size[i]), el = div("bulb way", this._ui, `<ha-icon icon="${esc(lk.icon || "mdi:pine-tree")}"></ha-icon>`);
      el.style.cssText = this._pct(at);
      el.title = name;
      div("tag under", this._ui, esc(name)).style.cssText = this._pct(at);
      this._hook(el, name, () => this._go(lk.path, lk.side));
      this._eyes.push({ el, at });
    }

    // What is too small to hit (a camera on the wall) gets a button of its own, held off to the side where it covers least, a dashed line back to the thing
    const k = this._fit.w / sc.size[0], dots = (a) => a.dots ||= dotted(a.poly);
    for (const { it, r, tap, hold } of small) {
      const at = r.mid, near = [...this._bulbs, ...this._eyes].map((b) => b.at.map((v, i) => v + (b.off?.[i] || 0) / k));
      const cost = (d) => {
        const q = at.map((v, i) => v + d[i] / k), px = (p) => Math.hypot(p[0] - q[0], p[1] - q[1]) * k;
        return (q.some((v, i) => v * k < 18 || (sc.size[i] - v) * k < 18) ? 999 : 0) + near.reduce((n, p) => n + 9 * Math.max(0, 34 - px(p)) + 0.3 * Math.max(0, 62 - px(p)), 0) + (vent ? 9 * Math.max(0, 48 - px(pend[air] || vent)) : 0)
          + this._areas.reduce((n, a) => n + (a.act === r.el._act ? 0 : (Math.max(0, 14 - apart(q, a.poly) * k) * 4) / (a.broad * k + 4) + 40 * Math.max(0, dots(a).filter((p) => px(p) < 23).length / dots(a).length - 0.25)), 0);      // and how much of it the button would take away
      };
      let far = 42;
      const off = it.at ? it.at.map((v, i) => (v * sc.size[i] - at[i]) * k) : Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6 - Math.PI / 2).map((a) => [far * Math.cos(a), far * Math.sin(a)]).reduce((a, d) => (cost(d) < cost(a) - 0.01 ? d : a));
      if (it.at) far = Math.hypot(...off);
      const el = this._mark("bulb look", `<ha-icon icon="${esc(it.icon || "mdi:cctv")}"></ha-icon>`, at, (e) => { e.classList.toggle("gone", !!it.entity && GONE.includes(this._st(it.entity)?.state)); e.classList.toggle("due", !!it.day && this._st(it.day)?.state === "on"); });
      for (const [n, v] of [["dx", `${off[0].toFixed(1)}px`], ["dy", `${off[1].toFixed(1)}px`], ["far", `${far}px`], ["turn", `${Math.atan2(-off[1], -off[0]).toFixed(3)}rad`]]) el.style.setProperty(`--${n}`, v);
      div("fixture", this._ui).style.cssText = this._pct(at);
      const name = it.title || it.name || it.entity;
      el.title = name;
      if (it.title) div("tag under", this._ui, esc(name)).style.cssText = this._pct(at.map((v, i) => v + off[i] / k));
      this._hook(el, name, tap, hold);
      this._eyes.push({ el, at, off });
    }
  }

  // ---------------------------------------------------------------- blinds and shutters
  // 100 = open, 0 = closed
  _position(id) { const s = this._st(id); return s?.attributes.current_position ?? (s?.state === "closed" ? 0 : 100); }

  // A light button that would lie on a picture which is a button itself moves over, just far enough; its dashed line still leads to the lamp
  _clear(at, key, pend) {
    const k = this._fit.w / this._scene.size[0], shapes = this._acts().filter((a) => a.how === "cheer").map((a) => this._scene.regions?.[a.region]).filter(Boolean), free = (q) => shapes.every((p) => apart(q, p) * k >= 17);
    if (free(at)) return at;
    const others = this._config.lights.map((l) => l.anchor || l.entity).filter((n) => n !== key).map((n) => pend[n] || this._scene.anchors?.[n]).filter(Boolean);
    for (let far = 6; far < 80; far += 3) for (let i = 0; i < 12; i++) {
      const w = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 6 - Math.PI / 2, q = [at[0] + (Math.cos(w) * far) / k, at[1] + (Math.sin(w) * far) / k];
      if (free(q) && q[1] * k > 16 && others.every((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) * k > 32)) return q;
    }
    return at;
  }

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
    if (c.climate) rest.push([{ icon: "mdi:thermometer", name: c.climate.name || "Air conditioning", tap: () => (c.climate.region ? this._askClimate() : this._more(c.climate.entity)) }, (t) => this._fill(t, !!this._airflow(), 0, null, this._climateText())]);
    for (const it of c.info) if (it.list !== false) rest.push(this._infoTile(it));
    for (const p of c.power) if (p.entity) rest.push([{ icon: p.icon || "mdi:power", name: p.name || p.entity, tap: () => this._more(p.entity), hold: () => this._askSwitch(p) },
      (t) => { const s = this._st(p.state_entity || p.entity)?.state; this._fill(t, ACTIVE.includes(s), 0, null, GONE.includes(s) ? "offline" : ACTIVE.includes(s) ? "On" : "Off"); }]);
    for (const ch of c.chips) rest.push([{ icon: ch.icon || "mdi:information-outline", name: ch.name || ch.entity, tap: () => this._more(ch.entity) }, (t) => this._fill(t, false, 0, null, this._reading(ch))]);
    for (const p of c.pulses) if (p.name) rest.push([{ icon: p.icon || "mdi:creation", name: p.name, tap: () => { this._stage.scrollIntoView({ block: this._fit?.phone ? "start" : "nearest", behavior: "smooth" }); this._glow(p, true); } },
      (t) => { const on = !!this._glowing(p); this._fill(t, on, 0, [255, 212, 116], list(p.words)[on ? 1 : 0] || ""); }]);
    for (const a of c.acts) if (a.icon) rest.push([{ icon: a.icon, name: a.title || a.name, tap: () => { this._stage.scrollIntoView({ block: this._fit?.phone ? "start" : "nearest", behavior: "smooth" }); this._perform(a.name); } },
      (t) => { const on = !!this._acting(a.name), say = this._acts().find((x) => x.name === a.name)?.say || []; this._fill(t, on, 0, [255, 212, 150], this._hungry(a) ? "Feeding day today" : (on && say[1]) || say[0] || ""); }]);
    if (rest.length) {
      const g = section("Also here");
      for (const [o, update] of rest) { const t = this._tile(g, o); this._tiles.push(() => update(t)); }
    }
    const rooms = [...c.links, ...c.doors.filter((d, i) => c.doors.findIndex((e) => e.path === d.path && e.side === d.side) === i)];
    if (rooms.length && c.room_list !== false) {
      const g = section(c.links.length > 2 ? "Rooms" : "Next door", "rooms");
      for (const r of rooms) {
        const t = this._tile(g, { icon: r.icon || (c.links.length > 2 ? "mdi:door" : "mdi:door-open"), name: r.name || r.room, tap: () => this._through(r) });
        if (r.region) this._tiles.push(() => { const a = this._barred(r); this._fill(t, false, 0, WARM, a ? a.barred || "Closed" : ""); });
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
      const more = () => this._more(it.kind === "playing" ? list(it.entity).find((id) => this._st(id)?.state === "playing") : it.kind === "power" && !(parseFloat(this._st(it.entity)?.state) >= 30) ? it.grid : list(it.entity || it.bins?.[0].entity)[0]);
      el.addEventListener("pointerdown", (e) => { held = false; if (!e.button) stop = after(550, () => { held = true; liftQuietly(true); this._haptic("medium"); more(); }); });
      for (const n of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(n, () => stop?.());
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      el.addEventListener("click", () => {
        if (held) { held = false; return; }
        this._haptic();
        if (it.panel) return this._about(it);
        if (it.kind === "playing" && it.sound) return this._askPlaying(it);
        if (it.path) return this._go(it.path, it.side);
        if (it.kind === "lights") return this._askLights(it);
        if (it.kind === "bins") return this._toast(this._chip(it).say);
        if (it.choose) return this._choose(it);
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
        b.addEventListener("click", () => { this._haptic(); this._person(it, p.id); });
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
    if (it.kind === "water") {
      const open = it.valves.filter((x) => this._st(x.entity)?.state === "on"), left = open.map((x) => this._pours(x)).filter((n) => n > 0), m = left.length ? Math.ceil(Math.max(...left) / 60) : 0;
      if (it.valves.every((x) => GONE.includes(this._st(x.entity)?.state))) return { icon: "mdi:sprinkler", short: "Offline", long: "The sprinklers are offline", warn: true };
      return open.length ? { icon: "mdi:sprinkler-variant", short: open.length > 1 ? `${open.length} on` : open[0].short || open[0].name, long: `${open.map((x) => x.name).join(" and ")}: ${m ? `${m} min left` : "on"}`, on: true, color: "#7cc8ff" } : { icon: "mdi:sprinkler", short: "Water", long: "Watering: off", head: "No water is running" };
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
    if (it.kind === "turn") { const t = this._turnOf(it.entity); return t && { icon: "mdi:hanger", short: t.name || "Washing", long: t.name ? `${t.name}: hang out the washing` : "The washing wants to be hung out", on: true, lit: true, color: "#ffd27a" }; }
    if (GONE.includes(v) && !w) return null;
    const [hours, mins] = String((it.left && a[it.left]) || "0:0").split(":").map(Number), left = hours + mins > 0 && [hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(" "), word = left || (Array.isArray(it.words) ? it.words[on ? 1 : 0] : it.words?.[v]);
    return { icon: it.icon || "mdi:information-outline", short: it.short ?? word ?? (w ? it.name : ""), long: word ? `${it.name}: ${left ? `${left} left` : word.toLowerCase()}` : it.name, on: on || list(it.lights_up).includes(v), lit: on && it.tap === "toggle", warn: it.warn };
  }

  // How many seconds a valve stays open; 0: closed, or nobody knows yet
  _pours(x) {
    const end = this._st(x.entity)?.state === "on" && this._st(x.status || x.entity)?.attributes.end_time, n = end ? Math.round((new Date(end) - Date.now()) / 1000) : 0;
    return n > 0 ? n : 0;
  }

  // What a tap and holding do for an entry of `info`
  _does(it) {
    if (it.sound) return [() => this._speaker(it), () => this._more(it.entity)];
    if (it.remote) return [() => this._remote(it), (p) => this._askSwitch(it, p)];
    if (it.choose) return [() => this._choose(it), () => this._more(it.entity)];
    if (it.wash) return [() => this._washer(it), () => this._more(it.entity)];
    const more = () => this._more(it.entity), flip = () => { const ids = list(it.entity), on = ids.some((id) => this._st(id)?.state === "on"); for (const id of ids) this._wishFor(id, { state: on ? "off" : "on" }); this._call("homeassistant", on ? "turn_off" : "turn_on", it.entity); };
    if (it.panel) return [() => this._about(it), more];
    if (it.path) return [() => this._go(it.path), it.entity ? more : null];
    return it.tap === "toggle" ? [flip, more] : [more, it.hold === "toggle" ? (p) => this._askSwitch(it, p) : null];
  }

  _infoTile(it) {
    const media = it.entity?.startsWith("media_player."), icon = it.icon || (media ? (it.region === "tv" ? "mdi:television" : "mdi:speaker") : it.path || it.panel ? "mdi:thermostat" : "mdi:information-outline");
    return [{ icon, name: it.name || it.entity, tap: this._does(it)[0], hold: this._does(it)[1] }, (t) => {
      const s = this._st(it.entity), a = s?.attributes || {}, show = it.remote && this._watching(this._tvOf(it)), on = it.remote ? !!show : ACTIVE.includes(s?.state);
      let text = GONE.includes(s?.state) ? "offline" : media ? (["playing", "paused"].includes(s.state) ? [a.media_title, a.media_artist].filter(Boolean).join(" · ") || a.app_name || "Playing" : on ? a.app_name || "On" : "Off") : this._words(s);
      if (it.remote) text = show ? [show.title || show.app || "On", show.title && show.sub].filter(Boolean).join(" · ") : GONE.includes(s?.state) ? "offline" : "Off";
      if (it.kind === "days") text = this._day(s);
      if ((it.path || it.panel) && !media) text = a.current_temperature != null ? `${a.current_temperature}°` : text;
      if (it.words && !GONE.includes(s?.state)) text = it.words[on ? 1 : 0];
      if (it.wash) text = this._washing(it);
      const full = this._full(it);
      if (full) text = "Tank full";
      if (it.full) { t.classList.toggle("flat", full); t.querySelector("ha-icon").setAttribute("icon", full ? "mdi:water-alert" : icon); }
      const left = this._charge(it.entity), lost = this._lost(it.entity), flat = left <= 5 || lost;
      if (lost) text = "No signal · check the battery"; else if (flat) text = "Battery empty"; else if (left <= 30) text += " · battery low";     // one sensor went from 30 to 5 % within a week
      if (it.battery) { t.classList.toggle("flat", flat); t.querySelector("ha-icon").setAttribute("icon", flat ? "mdi:battery-alert-variant-outline" : icon); }
      this._fill(t, it.kind === "days" ? text === "Today" || text === "Tomorrow" : on && !flat, 0, null, text);
      if (!media) return;
      const who = show?.player || it.entity, now = this._st(who)?.state;
      t._who = who;
      t._play = t._play || this._mini(t, "mdi:pause", "Play or pause", () => this._call("media_player", "media_play_pause", t._who));
      t._play.style.display = ["playing", "paused"].includes(now) ? "" : "none";
      t._play.firstChild.setAttribute("icon", now === "playing" ? "mdi:pause" : "mdi:play");
    }];
  }

  // A dehumidifier that is on and yet uses next to nothing has stopped because its tank is full. Just switched on it needs a moment to start
  _full(it) {
    const f = it.full, s = f && this._st(it.entity), w = parseFloat(this._st(f?.entity)?.state);
    return !!f && s?.state === "on" && w < (f.below ?? 10) && Date.now() - new Date(s.last_changed || 0) > (f.after ?? 60) * 1000;
  }

  // How full the battery of a sensor is, in percent (100 when nobody says)
  _charge(id) {
    const c = this._config, b = [...c.info, ...c.variants, ...c.doors, ...c.house].find((it) => it.battery && it.entity === id)?.battery, v = b ? parseFloat(this._st(b)?.state) : NaN;
    return isNaN(v) ? 100 : v;
  }

  _powered(id) { const c = this._config; return [...c.info, ...c.variants, ...c.doors, ...c.house].find((it) => it.battery && it.entity === id); }

  // A sensor that Home Assistant no longer hears: the last thing a battery does
  _lost(id) { const b = this._powered(id)?.battery; return !!b && this._st(b)?.state === "unavailable"; }

  // Time for a new battery: what the sign on the picture shows
  _flat(id) { return this._lost(id) || this._charge(id) <= (this._powered(id)?.low ?? 5); }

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
    this._buildFilms();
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
        const back = svgEl("rect", { x: -w / 2, y: -h / 2, width: w, height: h, fill: "#0c1119", opacity: 0 }, g), sign = svgEl("svg", { class: "sign", x: -w / 2, y: -h / 2, width: w, height: h, viewBox: "-80 -45 160 90", preserveAspectRatio: "xMidYMid slice" }, g);
        const pic = svgEl("image", { opacity: 0 }, g), words = svgEl("g", { fill: "#eef3fb", "font-family": "Roboto, sans-serif" }, g), bar = svgEl("rect", { x: -w / 2, y: h * 0.47, width: 0, height: h * 0.03, fill: "#e5a00d" }, g);
        let was;
        this._marks.push(() => {
          const on = this._watching(sc), poster = on?.poster;
          if (was === (was = JSON.stringify(on && [on.url, poster, on.title, on.sub, on.sign, on.sign && [on.plays, on.rests]]))) return;
          back.setAttribute("opacity", poster ? 0.93 : 0);
          pic.setAttribute("opacity", on?.url || poster ? 0.94 : 0);
          words.replaceChildren();
          sign.innerHTML = on?.sign ? signOf(on.sign, { ...on, title: [on.title, on.sub].filter(Boolean).join(" · ") }) : "";
          if (!on || on.sign) return;
          pic.setAttribute("href", on.url || poster);
          const at = poster ? { x: -w * 0.46, y: -h * 0.42, width: w * 0.36, height: h * 0.78, preserveAspectRatio: "xMinYMid meet" } : { x: -w / 2, y: -h / 2, width: w, height: h, preserveAspectRatio: "xMidYMid slice" };
          for (const [k, v] of Object.entries(at)) pic.setAttribute(k, v);
          if (on.url) return;
          // the title beside the poster, in at most three lines, with the episode under it
          const size = h * 0.125, fit = Math.floor((w * 0.53) / (size * 0.53)), lines = [], x = -w * 0.065, most = 3;
          for (const word of String(on.title || "").split(/\s+/)) lines.length && `${lines[lines.length - 1]} ${word}`.length <= fit ? (lines[lines.length - 1] += ` ${word}`) : lines.push(word);
          if (lines.length > most) { lines.length = most; lines[most - 1] = `${lines[most - 1].slice(0, fit - 1)}…`; }
          lines.forEach((l, i) => { svgEl("text", { x, y: size * (0.35 + (i - (lines.length - 1) / 2) * 1.15) - (on.sub ? size * 0.5 : 0), "font-size": size, "font-weight": 600 }, words).textContent = l; });
          const most2 = Math.floor(fit * 1.42), sub = String(on.sub || "");
          (sub.length > most2 ? sub.split(" · ").slice(0, 2) : [sub]).forEach((l, i) => { if (l) svgEl("text", { x, y: size * (0.7 + lines.length * 0.62 + i * 0.86), "font-size": size * 0.72, opacity: 0.75 }, words).textContent = l.length > most2 ? `${l.slice(0, most2 - 1)}…` : l; });
        });
        this._ticks.push(() => { const f = this._progress(sc); bar.setAttribute("width", f == null ? 0 : (w * f).toFixed(1)); if (!this._away) this._look(sc); });
      }
    }
    for (const it of this._config.info) {
      const g = it.wash && this._plane(`${it.region}_panel`);
      if (!g) continue;
      const t = svgEl("text", { "text-anchor": "middle", y: 1.7, "font-size": 5.2, "font-weight": 700, fill: "#7df0c0", "font-family": "Roboto, sans-serif" }, g);
      this._marks.push(() => { const a = this._st(it.entity)?.attributes || {}; t.textContent = this._washes(it) ? String(a.remain_time || "").split(":").slice(0, 2).join(":") : ""; });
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
      if (s.fan && !still.matches) { this._rotors(s, pl, who); continue; }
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

  static looks = looks;      // for the tests

  _tvOf(it) { const r = it.remote; return { entity: it.entity, picture: r.screen, plex: r.plex, live: r.live, names: r.names }; }

  // What is on the TV, null while it is off. While Plex plays: its poster, title and episode. Else a look at its screen (`live`, or the picture its player has, which is renewed less often). Where an app doesn't let
  // its screen be copied, and for a moment when another app opens: the sign of that app. id: the app's package, plays / rests: a film runs / stands still, begun: since when
  _watching({ entity, picture, plex, live, names }) {
    const tv = this._st(entity), shot = this._st(picture), film = this._st(plex), runs = (s) => ["playing", "paused"].includes(s?.state), since = (s) => +new Date(s?.last_changed || 0), a = tv?.attributes || {}, b = shot?.attributes || {}, f = film?.attributes || {};
    const known = !GONE.includes(tv?.state);      // the remote hears at once that the TV goes on or off, its picture's player up to ten seconds later
    if (known && !ACTIVE.includes(tv.state)) return null;      // Plex goes on saying "paused" for hours after the TV went off
    if (runs(film) && (film.state === "playing" || !known || !a.app_id || a.app_id === "com.plexapp.android")) return { id: "com.plexapp.android", app: "Plex", poster: f.entity_picture, title: f.media_series_title || f.media_title, sub: f.media_series_title ? [f.media_season != null && f.media_episode != null ? `S${f.media_season} E${f.media_episode}` : "", f.media_title].filter(Boolean).join(" · ") : "", player: plex };
    if (!ACTIVE.includes((known ? tv : shot)?.state) || (["off", "standby"].includes(shot?.state) && since(shot) > since(tv) && !runs(tv))) return null;
    const id = (known && a.app_id) || b.app_id || a.app_name || b.app_name || "", same = !(known && a.app_id) || !b.app_id || a.app_id === b.app_id, on = same && ACTIVE.includes(shot?.state), sign = appOf(id, names), L = live && looks[live.url];
    const is = (s) => tv?.state === s || (on && shot.state === s), w = { id, app: sign.name, plays: is("playing"), rests: is("paused"), begun: since(runs(tv) ? tv : shot) };
    if (L?.url && L.id === id && (w.plays ? L.plays && L.at > w.begun : Date.now() - L.at < 200e3)) return { ...w, url: L.url };
    if ((!live || L?.fails > 1) && on && b.entity_picture && this._shows(b.entity_picture)) return { ...w, url: b.entity_picture };
    if (!runs(tv)) return { ...w, sign };
    return a.entity_picture ? { ...w, url: a.entity_picture, player: entity } : { ...w, sign, title: a.media_title, sub: a.media_series_title || a.media_artist, player: entity };
  }

  // Called every second while the TV or its remote is in view: looks at the screen when it is time. Every ten seconds while it shows menus, once a minute when nobody touched the page for a while, in the end not at
  // all; once, eight seconds after a film began, and then it is left in peace
  _look(tv) {
    if (!tv.live || document.hidden) return;
    const w = this._watching(tv), now = Date.now(), rest = now - touched;
    if (!w || w.poster || !w.id) return;
    const L = (looks[tv.live.url] ||= { fails: 0, dark: {}, at: 0, since: 0, due: 0, pressed: 0 }), key = `${w.id} ${w.plays ? w.begun : ""}`;
    if (L.key !== key) {
      if (L.key && L.app !== w.id) L.since = now;
      L.due = w.plays ? Math.max(now, w.begun + 8000) : L.key ? now + 1200 : now;
      L.key = key; L.app = w.id;
    }
    if (L.busy || now < L.due || rest > 20 * 60e3 || (rest > 3 * 60e3 && now - L.asked < 60e3) || (w.plays && L.dark[w.id] > now)) return;
    L.busy = true; L.asked = now; L.due = Infinity;
    this._peek(tv, L, w, key).catch((e) => { L.fails++; L.why = String(e?.message || e); L.due = Date.now() + Math.min(300e3, 10e3 * 2 ** L.fails); if (L.fails === 2) this._renewed(); }).finally(() => { L.busy = false; if (L.soon) { L.due = Math.min(L.due, L.soon); L.soon = 0; } });
  }

  // Somebody pressed a button: what it did is worth a look in a moment
  _lookSoon(tv, ms = 900) { const L = tv.live && looks[tv.live.url]; if (L && !(L.fails > 1)) { L.pressed = Date.now(); L.soon = L.pressed + ms; if (!L.busy) { L.due = Math.min(L.due, Math.max(L.soon, L.asked + 2500)); L.soon = 0; } } }

  async _peek(tv, L, w, key) {
    const { command, from, to, url } = tv.live, hass = this._hass, read = (method) => hass.fetchWithAuth(url, { method, cache: "no-store" }), adb = (service, data) => hass.callService("androidtv", service, { entity_id: tv.picture, ...data }, undefined, false);
    // another phone may have looked a moment ago: then its picture will do. While something plays any picture of it will
    const now = Date.now(), head = await read("HEAD").catch(() => null), when = head?.ok ? head.headers.get("Last-Modified") : null, age = when && when !== L.file ? new Date(head.headers.get("Date")) - new Date(when) : NaN;
    if (!(age >= 0 && age < Math.min(now - L.pressed, w.plays ? now - w.begun - 5000 : Math.min(8000, now - L.since)))) {
      await adb("adb_command", { command });
      await adb("download", { device_path: from, local_path: to });
    }
    const file = await read("GET");
    if (!file.ok) throw new Error(`no picture (${file.status})`);
    const pic = await firstPicture(await file.blob()), done = Date.now();
    L.fails = 0; L.file = file.headers.get("Last-Modified");
    if (L.key !== key) { if (pic.url) URL.revokeObjectURL(pic.url); L.due = Math.min(L.due, done + 300); return; }      // another app by now
    if (pic.dark) L.dark[w.id] = done + 600e3; else delete L.dark[w.id];
    const old = L.url;
    Object.assign(L, { url: pic.url, id: w.id, at: done, plays: w.plays, due: w.plays ? Infinity : done + (pic.dark ? 60e3 : (tv.every || 7.5) * 1000) });
    if (old) setTimeout(() => URL.revokeObjectURL(old), 4000);
    this._renewed();
  }

  _renewed() { for (const c of cards) c._changed(); this._changed(); }

  // What is left of a timer, as 12:34. Empty while it doesn't run
  _left(id) {
    const s = this._st(id), sec = s?.state === "active" ? Math.ceil((new Date(s.attributes.finishes_at) - Date.now()) / 1000) : 0;
    return sec > 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : "";
  }

  // False for a picture that turned out to be black all over. Each is looked at once
  _shows(url) {
    if (this._looked?.url !== url) {
      const look = (this._looked = { url, ok: true }), img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true });
        c.width = 32; c.height = 18;
        try { x.drawImage(img, 0, 0, 32, 18); look.ok = !black(x, 32, 18); } catch { /* a picture from elsewhere can't be looked into */ }
        if (!look.ok) this._changed();
      };
      img.onerror = () => { look.ok = false; this._changed(); };
      img.src = url;
    }
    return this._looked.ok;
  }

  // How far the film or song is, 0 to 1
  _progress(sc) {
    const s = this._st(this._watching(sc)?.player), { media_position: at, media_duration: all, media_position_updated_at: t } = s?.attributes || {};
    return s && all > 0 ? clamp(((at || 0) + (s.state === "playing" && t ? (Date.now() - new Date(t)) / 1000 : 0)) / all, 0, 1) : null;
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

  // ---------------------------------------------------------------- small surprises: a box that opens, a gate, a bath that fills
  _acts() { const here = list(this._scene?.fx?.acts); return [...here.map((a) => ({ ...this._config.acts.find((o) => o.name === a.name), ...a })), ...this._config.acts.filter((o) => o.how && !here.some((a) => a.name === o.name))]; }

  // {since, until} while it is on (until 0: until the next tap)
  _acting(name) {
    const p = (this._play[name] ||= this._acts().find((a) => a.name === name)?.keep && memory.get(`act ${this._slug()} ${name}`) === "1" ? { since: 0, until: 0 } : null);
    return p && !p.end && (!p.until || p.until > Date.now()) ? p : null;
  }

  // A tap: it begins, or ends when there is a way back. Asked for in the list it may first take the other side of the room
  async _perform(name, secs) {
    const find = () => this._acts().find((a) => a.name === name && this._scene.regions?.[a.region]);
    let a = find();
    if (!a) { await this._turn(); a = find(); }
    if (!a) return;
    if (a.how === "wedding") return this._story(a);
    if (a.how === "paint") return this._easel(a);
    if (a.how === "feed") return this._feed(a);
    if (["drums", "piano", "worship"].includes(a.how)) return this._concert(a);
    const now = Date.now(), was = this._acting(name), long = secs ?? a.secs;
    for (const v of this._extras("variants")) if (v.act === name && v.cycle) { const q = this._turns[v.name]; if (q) { q.on = !q.on; q.at = now; } }
    this._play[name] = was && a.say?.[1] ? { ...was, end: now } : { since: now, until: long ? now + long * 1000 : 0, end: 0 };
    if (a.keep) memory.set(`act ${this._slug()} ${name}`, was ? 0 : 1);
    this._changed();
    this._roll(true);
  }

  // The picture on the wall: a page rises out of it, turns towards us and tells how it went on, then it goes back
  _story(a) {
    if (this._page) return this._page.close();
    const pl = this._scene.planes?.[a.region], st = this._stage, box = div("story", st, `<div class="sheet">${BOARD}<canvas></canvas></div>`), sheet = box.firstChild, cv = sheet.lastChild, W = st.clientWidth, H = st.clientHeight, w = Math.min(W * 0.885, H * 0.84 * (PAGE[0] / PAGE[1]), 1060), h = (w * PAGE[1]) / PAGE[0], k = clamp((devicePixelRatio || 1) * w / PAGE[0], 0.4, 1.8);
    const wall = () => { const z = (this._fit.w * this._zoom.z) / this._scene.size[0], c = [this._zoom.x + pl.c[0] * z, this._zoom.y + pl.c[1] * z], [a0, b0] = pl.u.map((v) => (v * z * 96.8) / w), [c0, d0] = pl.v.map((v) => (-v * z * 64.8) / h); return `matrix(${a0},${b0},${c0},${d0},${c[0] - w / 2},${c[1] - h / 2})`; }, open = `matrix(1,0,0,1,${(W - w) / 2},${(H - h) / 2})`;
    cv.width = Math.round(PAGE[0] * k); cv.height = Math.round(PAGE[1] * k);
    sheet.style.cssText = `width:${w}px;height:${h}px;transform:${pl ? wall() : open};`;
    const back = document.createElement("canvas"), x = cv.getContext("2d"), y = back.getContext("2d"), swarm = new Swarm();
    back.width = cv.width; back.height = cv.height; y.scale(k, k); place(y); x.scale(k, k);
    let t = 0, last = performance.now(), run = 0;
    const page = (this._page = { close: () => { if (page.gone) return; page.gone = true; box.classList.remove("open"); sheet.style.transform = pl && cards.has(this) ? wall() : open; setTimeout(() => { cancelAnimationFrame(run); box.remove(); if (this._page === page) this._page = null; }, 1050); } });
    const step = (now) => {
      const dt = clamp((now - last) / 1000, 0, 0.1); last = now;
      t = still.matches ? 6.4 : t + dt * (page.gone ? 0.3 : 1);      // without movement: the kiss, as a picture
      tell(x, back, t, dt, swarm);
      if (t > STORY || (still.matches && now - from > 6000)) page.close();
      if (box.isConnected) run = requestAnimationFrame(step);
    }, from = last;
    page.at = (v) => { t = v; };      // for tests
    tell(x, back, still.matches ? 6.4 : 0, 0.016, swarm);
    void sheet.offsetWidth;
    box.classList.add("open"); sheet.style.transform = open;
    run = requestAnimationFrame(step);
    box.addEventListener("click", () => { if (performance.now() - from > 450) page.close(); });      // the click that a finger's tap on the picture sends after it doesn't count
    for (const n of ["pointerdown", "pointerup", "pointermove"]) box.addEventListener(n, (e) => e.stopPropagation());
  }

  // Something that is heard as well as seen: a tap starts it, with the sound on this phone or computer, another one stops it
  _concert(a) {
    const now = Date.now(), on = this._acting(a.name);
    this._show_?.stop(); this._show_ = null;
    if (on) { this._play[a.name] = { ...on, end: now }; this._nearer(); this._changed(); return; }
    for (const b of this._acts()) if (["drums", "piano", "worship"].includes(b.how) && this._acting(b.name)) this._play[b.name].end = now;
    const piece = a.how === "piano" ? nextPiece() : null;
    if (piece) a = { ...a, secs: piece.secs };
    this._show_ = perform(a.how === "drums" ? GROOVE : piece ? piece.notes : [0.35, 3.7].map((t) => ({ t, play: ["roar"] })), { worship: 1, piano: 0.5, drums: 0.45 }[a.how]);
    if (piece) { this._show_.piece = piece; this._toast(`${piece.title} (${piece.by})`, 4000); }
    this._play[a.name] = { since: now, until: now + a.secs * 1000, end: 0 };
    const pl = this._scene.planes?.[{ drums: "dr_snare", piano: "piano", worship: "monkey" }[a.how]];
    if (pl) this._nearer(a.how === "drums" ? this._kit(a)(0, 0, 50) : pl.c, a);
    if (a.how === "worship" && !still.matches) for (const t of [350, 3700]) this._timers.push(setTimeout(() => this._acting(a.name) && this._stage.animate(Array.from({ length: 26 }, (_, i) => { const k = 5 * Math.sin((Math.PI * Math.min(i + 3, 25)) / 25); return { transform: `translate(${rnd(-k, k)}px,${rnd(-k, k)}px)` }; }).concat({ transform: "none" }), { duration: 1500 }), t + 100));
    this._changed(); this._roll(true);
  }

  // The view goes closer to a spot for as long as an act takes, and back again unless somebody has moved it. Without a spot: back now
  _nearer(at, a) {
    const back = () => { const c = this._closer; this._closer = null; if (c && c.mine === this._zoom && cards.has(this)) this._setZoom(c.was.z, c.was.x, c.was.y, true); };
    if (!at) return back();
    const { phone, area, w } = this._fit, k = w / this._scene.size[0], z = phone ? 3.4 : 1.9, was = this._closer?.was || { ...this._zoom }, since = this._play[a.name].since;
    if (still.matches || (this._zoom.z >= z && !this._closer)) return;
    this._setZoom(z, (area[0] + area[2]) / 2 - at[0] * k * z, (area[1] + area[3]) / 2 - at[1] * k * z, true); this._closer = { was, mine: this._zoom };
    this._timers.push(setTimeout(() => { if (this._play[a.name]?.since === since && !this._play[a.name].end) back(); }, a.secs * 1000));
  }

  // From centimetres in the drum kit's own room (u to the right, v to the front, w up) to the picture
  _kit(a) {
    const pl = this._scene.planes.dr_snare, [u0, v0, w0] = a.kit.snare, up = Math.sqrt(Math.max(0, pl.u[0] ** 2 + pl.v[0] ** 2 - pl.u[1] ** 2 - pl.v[1] ** 2));
    return (u, v, w) => [pl.c[0] + pl.u[0] * (u - u0) - pl.v[0] * (v - v0), pl.c[1] + pl.u[1] * (u - u0) - pl.v[1] * (v - v0) - up * (w - w0)];
  }

  // Two sticks that play by themselves, skins that ripple, and notes
  _drums(a) {
    const P = this._scene.planes, at = this._kit(a), swarm = new Swarm(), C = at(0, 0, 60), unit = Math.hypot(P.dr_snare.u[0], P.dr_snare.v[0]), R = 200 * unit, hands = ["R", "L"].map((h) => GROOVE.filter((g) => g.hand === h)), home = { R: [-24, -72, 98], L: [-2, -76, 98] }, WOOD = ["#8a5a2c", "#e9c48c", "#fbe6c0"];
    let told = -1;
    this._film([C[0] - R, C[1] - R * 1.1, 2 * R, 1.9 * R], (x, t, dt, px) => {
      const p = this._acting(a.name), s = this._show_, now = s ? (performance.now() - s.at()) / 1000 : -1;
      if (!p || !s) { told = -1; return swarm.draw(x, dt); }
      for (const g of GROOVE) {
        const age = now - g.t, pl = P[`dr_${g.on}`], r = a.kit[g.on][3];
        if (age < 0 || age > 0.5) continue;
        if (g.t > told) { told = g.t; if (g.v > 0.6) { const c = at(...a.kit[g.on]); swarm.add({ x: c[0] + rnd(-8, 8) * unit, y: c[1] - 6 * unit, vx: rnd(-26, 26) * px, vy: rnd(-85, -50) * px, g: 20 * px, sway: 2 * px, size: rnd(5, 9) * px, life: rnd(0.9, 1.5), color: pick(["#ffd166", "#7fd8ff", "#ff8fab", "#b8f28c"]), shape: pick(["note", "note", "star"]), turn: rnd(-0.3, 0.3) }); } }
        if (!pl) continue;
        x.globalCompositeOperation = "lighter";
        for (const q of [0, 0.09]) {      // rings that run out over the skin
          const f = (age - q) / 0.38; if (f < 0 || f > 1) continue;
          const d = r * (0.15 + 0.85 * f); x.beginPath(); for (let i = 0; i <= 30; i++) x.lineTo(...this._on(pl, d * Math.cos((i * TAU) / 30), d * Math.sin((i * TAU) / 30)));
          x.globalAlpha = (1 - f) * 0.75 * g.v; x.lineWidth = Math.max(1.4 * px, 1.2 * unit); x.strokeStyle = g.on === "cymbal" ? "#ffe2a0" : "#bff3ff"; x.stroke();
          if (!q) { x.globalAlpha *= 0.28; x.fillStyle = x.strokeStyle; x.fill(); }
        }
        x.globalCompositeOperation = "source-over";
      }
      hands.forEach((H, n) => {
        const i = H.findIndex((g) => g.t > now), next = H[i], last = i < 0 ? H[H.length - 1] : H[i - 1], rest = [n ? -26 : -40, -24, 84], spot = (g) => { const k = a.kit[g.on], side = g.on === "cymbal" ? [8, -4] : [n ? 3.5 : -3.5, -2]; return [k[0] + side[0], k[1] + side[1], k[2]]; };
        const from = last ? spot(last) : rest, to = next ? spot(next) : rest, t0 = last?.t ?? -0.6, t1 = next?.t ?? t0 + 0.9, f = clamp((now - t0) / (t1 - t0), 0, 1), e = smooth(f), lift = (next ? clamp((t1 - t0) * 42, 7, 24) : 0) * Math.sin(Math.PI * f ** 1.35);
        const tip = from.map((q, j) => lerp(q, to[j], e) + (j === 2 ? lift + 0.8 : 0)), h = home[n ? "L" : "R"], d = Math.hypot(...h.map((q, j) => q - tip[j])), end = tip.map((q, j) => q + ((h[j] - q) / d) * 41 + (j === 2 ? lift * 0.35 : 0)), A = at(...tip), B = at(...end), L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L, w = Math.max(0.95 * unit, 1.2 * px);
        x.globalAlpha = smooth((now + 0.5) / 0.4) * smooth((a.secs - 0.4 - now) / 0.8);
        const g = x.createLinearGradient(A[0] - nx * w, A[1] - ny * w, A[0] + nx * w, A[1] + ny * w); WOOD.forEach((c, j) => g.addColorStop([0, 0.45, 1][j], c));
        x.fillStyle = g; x.beginPath(); x.moveTo(A[0] + nx * w * 0.5, A[1] + ny * w * 0.5); x.lineTo(B[0] + nx * w, B[1] + ny * w); x.lineTo(B[0] - nx * w, B[1] - ny * w); x.lineTo(A[0] - nx * w * 0.5, A[1] - ny * w * 0.5); x.fill();
        x.beginPath(); x.arc(B[0], B[1], w, 0, TAU); x.fill(); x.beginPath(); x.ellipse(A[0], A[1], w * 1.5, w * 0.95, Math.atan2(B[1] - A[1], B[0] - A[0]), 0, TAU); x.fill();
      });
      x.globalAlpha = 1;
      swarm.draw(x, dt);
      return true;
    }, { name: "drums" }).on = false;
  }

  // The keys go down and light up by themselves, the notes fly off, and the sheet music on the rest keeps up. keys: [lowest note (a C or an A), white keys, their width together, their length]
  _pianist(a, pl) {
    const [LOW, many, wide, long] = a.keys || [36, 36, 66, 13], rest = this._scene.planes[`${a.region}_rest`], seen = !a.keys || !!rest, swarm = new Swarm(), unit = Math.hypot(pl.u[0], pl.v[0]), W = wide / many, IN = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], DARK = [1, 3, 6, 8, 10];
    const white = (m) => Math.floor(m / 12) * 7 + IN[m % 12], first = white(LOW), edge = long / 2, cut = -long * 0.13;
    const key = (m) => { const dark = DARK.includes(m % 12), u = -wide / 2 + (white(m) - first + (dark ? 1 : 0.5)) * W; return { u, w: dark ? 0.6 : W / 2 - 0.08, lo: dark ? cut : -edge, hi: dark ? edge : cut, dark }; };
    const ends = [-1, 1].map((e) => this._on(pl, (e * wide) / 2, 0)), pad = 40 * unit, x0 = Math.min(ends[0][0], ends[1][0]) - pad, x1 = Math.max(ends[0][0], ends[1][0]) + pad, y0 = Math.min(ends[0][1], ends[1][1]) - 95 * unit, y1 = Math.max(ends[0][1], ends[1][1]) + pad;
    let told = -1;
    // The sheet: lies on the rest as long as it is played, the notes that have sounded in colour
    const sheet = (x, piece, now, show) => {
      const w = 40, h = 16, page = 5.5, n = Math.max(0, Math.floor(now / page)), notes = piece.notes.filter((g) => !g.hand && g.t >= n * page && g.t < (n + 1) * page);
      x.save(); x.transform(rest.u[0], rest.u[1], -rest.v[0], -rest.v[1], rest.c[0], rest.c[1]);      // from here on in cm on the rest, down is down
      x.globalAlpha = show; x.fillStyle = "#fbf8ef"; x.fillRect(-w / 2, -h / 2 + 0.6, w, h - 0.6); x.fillStyle = "rgba(0,0,0,.14)"; x.fillRect(-0.15, -h / 2 + 0.6, 0.3, h - 0.6);
      x.fillStyle = "#3a3330"; x.font = "600 1.9px Georgia, serif"; x.textAlign = "center"; x.fillText(piece.title, -w / 4, -h / 2 + 3);
      for (const side of [0, 1]) for (const row of [0, 1]) {
        const left = -w / 2 + 1.6 + (side * w) / 2, top = -h / 2 + 5 + row * 5.2;
        x.fillStyle = "rgba(58,51,48,.55)"; for (let i = 0; i < 5; i++) x.fillRect(left, top + i * 0.62, w / 2 - 3.2, 0.1);
      }
      for (const g of notes) {
        const q = ((g.t - n * page) / page) * 4, part = Math.floor(q), side = part >> 1, row = part & 1, nx = -w / 2 + 2.6 + (side * w) / 2 + (q - part) * (w / 2 - 5), ny = -h / 2 + 5 + row * 5.2 + 2.48 - (white(g.key) - 37) * 0.31, past = g.t <= now;
        x.fillStyle = past ? `hsl(${(g.key * 29) % 360} 75% 46%)` : "#3a3330"; x.beginPath(); x.ellipse(nx, ny, 0.52, 0.38, -0.35, 0, TAU); x.fill(); x.fillRect(nx + 0.38, ny - 2, 0.13, 2);
      }
      x.restore();
    };
    this._film([x0, y0, x1 - x0, y1 - y0], (x, t, dt, px) => {
      const p = this._acting(a.name), s = this._show_, piece = s?.piece, now = s ? (performance.now() - s.at()) / 1000 : -1;
      if (!p || !piece) { told = -1; return swarm.draw(x, dt); }
      if (rest) sheet(x, piece, now, smooth((now + 0.15) / 0.5) * smooth((piece.secs - now) / 0.7));
      for (const g of piece.notes) {
        const age = now - g.t; if (age < 0 || age > 0.55) continue;
        const k = key(g.key), f = 1 - smooth((age - 0.16) / 0.38), hue = (g.key * 29) % 360, mid = this._on(pl, k.u, (k.lo + k.hi) / 2);
        if (g.t > told) { told = g.t; swarm.add({ x: mid[0], y: mid[1] - (seen ? 2 : 14) * unit, vx: rnd(-14, 14) * px, vy: rnd(-62, -42) * px, g: 6 * px, sway: rnd(2, 5) * px, size: rnd(6.5, 9.5) * px, life: rnd(1.6, 2.4), color: `hsl(${hue} 90% 74%)`, shape: "note", turn: rnd(-0.2, 0.2), halo: "255,236,190" }); }
        if (!seen) continue;      // from behind the keys are out of sight
        x.globalAlpha = f; x.fillStyle = `hsl(${hue} 95% ${k.dark ? 58 : 66}%)`; x.beginPath(); [[-1, k.lo], [1, k.lo], [1, k.hi], [-1, k.hi]].forEach(([e, v]) => x.lineTo(...this._on(pl, k.u + e * k.w, v))); x.closePath(); x.fill();
        x.globalCompositeOperation = "lighter"; x.globalAlpha = 0.5 * f; shine(x, "255,214,140", mid[0], mid[1], Math.max(7 * unit, 9 * px)); x.globalCompositeOperation = "source-over";
      }
      x.globalAlpha = 1;
      swarm.draw(x, dt);
      return true;
    }, { name: "piano" }).on = false;
  }

  // The giant monkey is a god: golden light round it, and a roar that can be seen
  _worship(a, pl) {
    const swarm = new Swarm(), up = Math.hypot(...pl.v), C = [pl.c[0], pl.c[1]], R = 120 * up;
    let owed = 0;
    this._film([C[0] - R, C[1] - R, 2 * R, 1.8 * R], (x, t, dt, px) => {
      const p = this._acting(a.name), [since] = this._course(a.name), s = this._show_;
      if (!p) return swarm.draw(x, dt);
      const now = s ? (performance.now() - s.at()) / 1000 : since, k = smooth(since / 0.6) * smooth((a.secs - since) / 0.9);
      x.globalCompositeOperation = "lighter";
      for (let i = 0; i < 16; i++) {      // rays, only from outside the monkey on
        const at = (i * TAU) / 16 + t * 0.22, w = 0.075, r0 = 27 * up, r1 = (62 + 14 * Math.sin(t * 2.3 + i * 2.1)) * up, g = x.createRadialGradient(...C, r0, ...C, r1);
        g.addColorStop(0, "rgba(255,214,110,0)"); g.addColorStop(0.15, "rgba(255,214,110,.5)"); g.addColorStop(1, "rgba(255,190,70,0)");
        x.globalAlpha = k; x.fillStyle = g; x.beginPath(); x.moveTo(C[0] + r0 * Math.cos(at), C[1] + r0 * Math.sin(at)); x.lineTo(C[0] + r1 * Math.cos(at - w), C[1] + r1 * Math.sin(at - w)); x.lineTo(C[0] + r1 * Math.cos(at + w), C[1] + r1 * Math.sin(at + w)); x.fill();
      }
      const m = [C[0], C[1] + 2 * up];
      for (const from of [0.35, 3.7]) for (let i = 0; i < 9; i++) {      // what is roared
        const f = (now - from - i * 0.2) / 0.85; if (f <= 0 || f >= 1) continue;
        x.globalAlpha = k * 0.85 * (1 - f) ** 1.3; x.strokeStyle = i % 2 ? "#ffd27a" : "#fff3d0"; x.lineWidth = (1 + 2.2 * f) * Math.max(px, 0.8 * up);
        x.beginPath(); x.ellipse(m[0], m[1], (7 + 74 * f) * up, (5 + 50 * f) * up, 0, 0, TAU); x.stroke();
      }
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
      if (since < a.secs - 1.4) for (owed += dt * 11; owed > 1; owed--) { const q = rnd(0, TAU), r = rnd(22, 46) * up; swarm.add({ x: C[0] + r * Math.cos(q), y: C[1] + r * Math.sin(q), vy: rnd(-22, -9) * px, size: rnd(2.6, 5.6) * px, life: rnd(0.7, 1.4), color: pick(["#fff6d8", "#ffdf8a", "#ffc94d"]), shape: "star", spin: rnd(-1, 1), halo: "255,214,120" }); }
      swarm.draw(x, dt);
      return true;
    }, { name: "worship" }).on = false;
  }

  // ---------------------------------------------------------------- a clip of the camera: a message on a phone leads here (?clip=...), because the app plays no bare films
  _clip() {
    const c = this._config.clips, ask = new URLSearchParams(location.search), who = c?.who && ask.get("who"), id = ask.get("clip") || who, ids = (id || "").split(",").slice(0, 8), d = this._dialog;
    if (!c || !id || !this.isConnected || !this._hass) return;
    const { dialog, ...kept } = history.state || {};      // a mark left by a closed window of Home Assistant would keep it from opening any other
    history.replaceState(history.state && kept, "", location.pathname);      // once: not again when somebody comes back to this page
    if (!ids.every((i) => /^[\w.-]{6,60}$/.test(i))) return;
    if (d.open) d.close();
    if (who) return void setTimeout(() => this._about({ panel: c.who, entity: c.camera }, who), 60);
    setTimeout(() => {
      let k = 0, n = 0, t = 0, live = 0; const base = () => `/api/frigate/notifications/${ids[k]}/`;
      d.className = "sp clip";
      d.innerHTML = `<video controls autoplay muted playsinline poster="${base()}snapshot.jpg"></video><img class="now" alt="" hidden><p></p>${ids.length > 1 ? `<div class="parts">${ids.map((_, i) => `<button type="button" aria-label="Clip ${i + 1} of ${ids.length}">${i + 1}</button>`).join("")}</div>` : ""}<div class="row">${c.camera ? '<button class="btn eye" type="button"><ha-icon icon="mdi:cctv"></ha-icon><span>Camera now</span></button>' : ""}${c.who ? '<button class="btn ask" type="button"><ha-icon icon="mdi:account-question"></ha-icon><span>Who is it?</span></button>' : ""}<button class="btn no" type="button">Close</button></div>`;
      const v = d.querySelector("video"), p = d.querySelector("p"), load = () => { if (!d.open) return; v.src = `${base()}clip.mp4${n ? `?try=${n}` : ""}`; };
      const parts = [...d.querySelectorAll(".parts button")], part = (i) => { clearTimeout(t); k = i; n = 0; p.textContent = ""; parts.forEach((b, j) => b.classList.toggle("on", j === k)); };      // several who came together: one after the other
      part(0);
      parts.forEach((b, i) => b.addEventListener("click", () => { part(i); if (live) d.querySelector(".eye").click(); load(); }));
      v.addEventListener("ended", () => { if (!live && k < ids.length - 1) { part(k + 1); load(); } });
      v.addEventListener("loadeddata", () => { p.textContent = ""; });
      v.addEventListener("error", () => { if (live || !v.getAttribute("src")) return; if (++n > 10 && k < ids.length - 1) { part(k + 1); return load(); } p.textContent = n > 10 ? "The clip isn't there (any more)" : "The clip is still being made…"; if (n <= 10) t = setTimeout(load, 4000); });      // the message comes while it is still being filmed
      d.querySelector(".no").addEventListener("click", () => d.close());
      d.querySelector(".ask")?.addEventListener("click", () => { const one = ids[k]; d.addEventListener("close", () => setTimeout(() => this._about({ panel: c.who, entity: c.camera }, one)), { once: true }); d.close(); });
      // The camera now: one picture after the other, which gets through everywhere
      const look = (run) => {
        if (run !== live || !d.open) return;
        const url = this._st(c.camera)?.attributes.entity_picture, again = (ms) => { if (run === live) t = setTimeout(look, ms, run); }, lost = () => { if (run !== live) return; p.textContent = "The camera doesn't answer, trying again…"; again(2500); };
        if (document.hidden) return again(1000);
        if (!url) return lost();
        const i = new Image(); i.className = "now"; i.alt = "The camera now";
        i.onload = () => { if (run !== live) return; d.querySelector("img.now").replaceWith(i); v.hidden = true; p.textContent = ""; again(500); };
        i.onerror = lost;
        i.src = `${url}${url.includes("?") ? "&" : "?"}at=${Date.now()}`;
      };
      let runs = 0;
      d.querySelector(".eye")?.addEventListener("click", (e) => {
        const b = e.currentTarget, on = !live; clearTimeout(t); live = on ? ++runs : 0;
        b.querySelector("span").textContent = on ? "Back to the clip" : "Camera now"; b.querySelector("ha-icon").setAttribute("icon", on ? "mdi:filmstrip" : "mdi:cctv");
        if (on) { v.pause(); p.textContent = "Looking…"; return look(live); }
        d.querySelector("img.now").hidden = true; v.hidden = false; p.textContent = "";
        if (v.error || !v.readyState) { n = 0; load(); } else v.play()?.catch(() => {});
      });
      d.addEventListener("close", () => { clearTimeout(t); live = 0; v.pause(); v.removeAttribute("src"); v.load(); d.className = ""; d.innerHTML = ""; }, { once: true });
      d.onclick = (e) => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); };
      d.showModal(); load();
    }, 60);
  }

  // A feeding day, and nobody has fed them yet
  _hungry(a) {
    if (!a.day || this._st(a.day)?.state !== "on") return false;
    const n = new Date(), p = (v) => String(v).padStart(2, "0");
    return !a.fed || String(this._st(a.fed)?.state).slice(0, 10) !== `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
  }

  // Food for the fish: on a phone the picture goes closer to the pond meanwhile, and back again unless somebody has moved it
  async _feed(a) {
    const day = this._hungry(a), said = day ? (a.fed ? "Noted: the fish are fed today" : a.reminds || "It's feeding day: the real ones are hungry too") : "";
    if (day && a.fed) { const n = new Date(), p = (v) => String(v).padStart(2, "0"), today = `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`; this._wishFor(a.fed, { state: today }); this._call("input_datetime", "set_datetime", a.fed, { date: today }); }
    await this._water?.ready;
    const at = !still.matches && this._water?.feed();
    if (!at) return this._toast(said || "The fish come for their food");
    const now = Date.now(), { phone, area, w } = this._fit, k = w / this._scene.size[0], was = this._closer?.was || { ...this._zoom };
    this._play[a.name] = { since: now, until: now + 15000, end: 0 };
    this._changed(); this._roll(true);
    this._world.classList.add("feeding");
    if (this._zoom.z < (phone ? 4 : 2) || this._closer) { const z = phone ? 6 : 2.8; this._setZoom(z, (area[0] + area[2]) / 2 - at[0] * k * z, (area[1] + area[3]) / 2 - at[1] * k * z, true); this._closer = { was, mine: this._zoom }; }
    this._timers.push(setTimeout(() => {
      if (this._play[a.name]?.since !== now) return;
      const c = this._closer; this._closer = null; this._world.classList.remove("feeding");
      if (c && c.mine === this._zoom && cards.has(this)) this._setZoom(c.was.z, c.was.x, c.was.y, true);
      if (said && cards.has(this)) this._toast(said, 5000);
    }, 15000));
  }

  // The easel: a clean sheet comes off it, gets painted before our eyes, and goes back. This device remembers what hangs there. A tap in between finishes it
  async _easel(a) {
    if (this._page) return this._page.done ? this._page.done() : this._page.close();
    let art;
    try { art = await artwork(a.art); } catch { return this._toast("Couldn't fetch the paints"); }
    if (this._page || !cards.has(this)) return;
    const key = `art ${this._slug()} ${a.name}`, n = (Number(memory.get(key) ?? -1) + 1) % art.pictures.length, pl = this._scene.planes?.[a.region], st = this._stage, W = st.clientWidth, H = st.clientHeight, s = Math.min((W * 0.9) / (SHEET[0] + 14), (H * 0.93) / (SHEET[1] + TRAY + 8)), [w, h] = SHEET.map((v) => v * s), k = clamp(s * (devicePixelRatio || 1), 0.5, 2);
    const box = div("story", st, '<div class="sheet art"><canvas></canvas><canvas class="tray"></canvas><canvas class="hand"></canvas></div>'), sheet = box.firstChild, [cv, pots, hand] = sheet.children, P = new Painting({ ...art, ...art.pictures[n] }, PAINTING);
    const wall = () => { const z = (this._fit.w * this._zoom.z) / this._scene.size[0], c = [this._zoom.x + pl.c[0] * z, this._zoom.y + pl.c[1] * z], u = pl.u.map((v) => (v * z * SHEET[0]) / 10 / w), v = pl.v.map((q) => (-q * z * SHEET[1]) / 10 / h); return `matrix(${u},${v},${c[0] - w / 2},${c[1] - h / 2})`; }, open = `matrix(1,0,0,1,${(W - w) / 2},${(H - h - TRAY * s) / 2})`;
    const pen = (c, x0, y0, cw, ch) => { c.width = Math.round(cw * k); c.height = Math.round(ch * k); c.style.cssText = `left:${x0 * s}px;top:${y0 * s}px;width:${cw * s}px;height:${ch * s}px`; const x = c.getContext("2d"); x.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); return x; };
    sheet.style.cssText = `width:${w}px;height:${h}px;transform:${pl ? wall() : open};`;
    const x = pen(cv, 0, 0, ...SHEET), y = pen(pots, -7, SHEET[1], SHEET[0] + 14, TRAY + 8), z = pen(hand, -20, -30, SHEET[0] + 200, SHEET[1] + 330);
    sheetOfPaper(x); paintTray(y, P);
    memory.set(key, n);
    this._busy = a.name; this._roll(true);
    let t = -0.95, last = performance.now(), run = 0;
    const from = last, page = (this._page = {
      done: () => { if (t < PAINTING) t = PAINTING; else page.close(); },
      close: () => { if (page.gone) return; page.gone = true; P.upto(x, PAINTING + 1); z.clearRect(-20, -30, 999, 1200); box.classList.remove("open"); if (pl && cards.has(this)) sheet.style.transform = wall(); setTimeout(() => { this._busy = null; this._roll(true); }, 850); setTimeout(() => { cancelAnimationFrame(run); box.remove(); if (this._page === page) this._page = null; }, 1050); },
      at: (v) => { t = v; },      // for tests
    });
    const step = (now) => {
      t = still.matches ? Math.max(t, PAINTING) + clamp((now - last) / 1000, 0, 0.1) : t + clamp((now - last) / 1000, 0, 0.1); last = now;
      if (!page.gone) {
        P.upto(x, t);
        z.clearRect(-20, -30, SHEET[0] + 220, SHEET[1] + 360);
        const b = t > 0 && P.brush(t); if (b) paintBrush(z, b, P.paints);
        if (t > PAINTING + 2.2 + (still.matches ? 3 : 0)) page.close();
      }
      if (box.isConnected) run = requestAnimationFrame(step);
    };
    void sheet.offsetWidth;
    box.classList.add("open"); sheet.style.transform = open;
    run = requestAnimationFrame(step);
    box.addEventListener("click", () => { if (performance.now() - from > 450) page.done(); });
    for (const e of ["pointerdown", "pointerup", "pointermove"]) box.addEventListener(e, (q) => q.stopPropagation());
  }

  // What was painted last, on the easel in the room
  _hung(a, pl, mask) {
    let pic = null, shown = -1, seen = null;
    mask?.decode().then((b) => { seen = b; this._roll(true); }).catch(() => {});
    const key = `art ${this._slug()} ${a.name}`, half = SHEET.map((v) => v / 20), ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => this._on(pl, p * half[0], q * half[1])), [l, t, r, b] = [Math.min, Math.max].flatMap((f) => [0, 1].map((i) => f(...ends.map((e) => e[i]))));
    this._film([l, t, r - l, b - t], (x) => {
      const n = Number(memory.get(key) ?? -1);
      if (n < 0 || (mask && !seen)) return false;
      const blank = this._busy === a.name;
      if (!blank && shown !== n) { artwork(a.art).then((art) => { shown = n; pic = finished(art, n % art.pictures.length); this._roll(true); }).catch(() => {}); if (!pic) return false; }
      x.save(); x.transform(pl.u[0] / 10, pl.u[1] / 10, -pl.v[0] / 10, -pl.v[1] / 10, ...this._on(pl, -half[0], half[1]));
      x.imageSmoothingQuality = "high";
      if (blank) { x.fillStyle = "#f6f2e9"; x.fillRect(0, 0, ...SHEET); } else x.drawImage(pic, 0, 0, ...SHEET);
      const g = x.createLinearGradient(0, 0, 0, SHEET[1]); g.addColorStop(0, "rgba(30,34,50,.2)"); g.addColorStop(0.12, "rgba(30,34,50,.06)"); g.addColorStop(1, "rgba(30,34,50,.1)"); x.fillStyle = g; x.fillRect(0, 0, ...SHEET);      // the roll above it throws a little shade
      x.restore();
      if (seen) { x.globalCompositeOperation = "destination-in"; x.drawImage(seen, ...(mask.box || [0, 0])); }
      return false;
    }, { name: "easel", fps: 20, dim: true });
  }

  // Since when, and since when no longer: [seconds it has been on, seconds since it ended (or null)]
  _course(name) {
    const p = this._play[name], now = Date.now(), end = p && (p.end || (p.until && p.until <= now ? p.until : 0));
    return p ? [((end || now) - p.since) / 1000, end ? (now - end) / 1000 : null] : [0, 999];
  }

  // Variants that take turns, or come and go in a rhythm, and surprises that end: look again when the next one is due
  _schedule() {
    clearTimeout(this._beat);
    if (document.hidden) return;
    const now = Date.now(), due = Object.values(this._play).filter((p) => p && !p.end && p.until > now).map((p) => p.until - now);
    for (const v of this._extras("variants")) {
      if (!this._layers[`v_${v.name}_base_day`]) continue;
      const q = v.cycle && !still.matches && this._turns[v.name], p = v.beat && this._acting(v.act);
      if (q) due.push(q.at + v.cycle[q.on ? 1 : 0] * 1000 - now);
      if (p) { const [on, off] = v.beat, at = ((now - p.since) / 1000) % (on + off); due.push(((at < on ? on : on + off) - at) * 1000); }
    }
    if (due.length) this._beat = setTimeout(() => this._changed(), Math.max(30, Math.min(...due) + 12));
  }

  // ---------------------------------------------------------------- what moves all the time
  // A small canvas over a part of the picture [x, y, w, h]. draw(pen, t, dt, px) counts in the picture's own pixels (px: how many of them are one on the screen); false: nothing to see until it is woken. dim: gets dark with the room
  _film([x, y, w, h], draw, { name, fps = 60, dim = false } = {}) {
    const [W, H] = this._scene.size, cv = document.createElement("canvas"), f = { name, cv, x, y, w, h, draw, fps, on: true, last: 0 };
    cv.style.cssText = `left:${(x / W) * 100}%;top:${(y / H) * 100}%;width:${(w / W) * 100}%;height:${(h / H) * 100}%;`;
    this._moves.appendChild(cv);
    if (dim) this._live.push(cv);
    this._films.push(f);
    return f;
  }

  _roll(wake) {
    if (wake) for (const f of this._films) f.on = true;
    if (this._rolling || this._away || !this._films.length || !cards.has(this)) return;
    const step = (now) => {
      this._rolling = 0;
      if (!cards.has(this) || this._away || !this._ready) return;
      const near = this._fit.w * this._zoom.z, px = this._scene.size[0] / near, k = clamp((devicePixelRatio || 1) / px, 0.2, 1.5);
      for (const f of this._films) {
        if (!f.on || now - f.last < 1000 / f.fps - 3) continue;
        if (!f.k || Math.abs(k / f.k - 1) > 0.2) { f.k = k; f.cv.width = Math.ceil(f.w * k); f.cv.height = Math.ceil(f.h * k); }
        const pen = f.cv.getContext("2d");
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, f.cv.width, f.cv.height);
        pen.setTransform(f.k, 0, 0, f.k, -f.x * f.k, -f.y * f.k);
        pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over";
        f.on = f.draw(pen, now / 1000, clamp((now - f.last) / 1000, 0.001, 0.1), px) !== false;
        f.last = now;
      }
      if (!still.matches && this._films.some((f) => f.on)) this._rolling = requestAnimationFrame(step);
    };
    this._rolling = requestAnimationFrame(step);
  }

  // from centimetres on a flat spot to the picture
  _on(pl, u, v) { return [pl.c[0] + u * pl.u[0] + v * pl.v[0], pl.c[1] + u * pl.u[1] + v * pl.v[1]]; }

  _buildFilms() {
    const P = this._scene.planes || {}, fx = this._scene.fx || {}, calm = still.matches;
    for (const k of list(fx.koi)) if (P[k.plane] && this._layers[k.layer]) this._pond(k, P[k.plane], this._layers[k.layer]);
    for (const b of list(fx.baths)) if (P[b.low] && P[b.full] && P[b.rim]) this._bath(b, P[b.low], P[b.full], P[b.rim]);
    for (const f of list(fx.flows)) this._power(f, this._config.flows.find((o) => o.name === f.name));
    for (const a of this._acts()) if (a.how === "paint" && P[a.region]) this._hung(a, P[a.region], this._layers[a.mask]);
    for (const it of this._config.info) if (it.wash && P[it.region]) this._tumble(it, P[it.region]);
    if (calm) return;
    for (const a of this._acts()) if (a.how === "cheer") this._cheer(a);
    for (const s of list(fx.sparks)) if (P[s.plane]) this._wand(s, P[s.plane], P[s.tip] || P[s.plane]);
    for (const j of list(fx.twinkle)) if (P[j.plane]) this._jewels(j, P[j.plane]);
    for (const a of this._acts()) if (a.how === "charm" && P[a.region]) this._charm(a, P[a.region]);
    for (const a of this._acts()) { if (a.how === "drums" && P.dr_snare && a.kit) this._drums(a); if (a.how === "piano" && P[a.region]) this._pianist(a, P[a.region]); if (a.how === "worship" && P[a.region]) this._worship(a, P[a.region]); }
    for (const d of list(fx.dehumidifiers)) if (P[d.plane]) this._dryer(P[d.plane], this._config.info.find((it) => it.full));
  }

  // Koi that swim up and down their pond, also under what lies across it: only where the water can be seen (`mask`)
  _pond(k, pl, mask) {
    const L = k.line, first = L[0][0], last = L[L.length - 1][0], way = (u) => { const i = clamp(L.findIndex((p) => p[0] >= u), 1, L.length - 1), [a, b] = [L[i - 1], L[i]], t = span(u, a[0], b[0]); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
    const fish = KOI.map((f, i) => { const u = lerp(first, last, (i + 0.5) / KOI.length), dir = i % 2 ? 1 : -1; return { ...f, u, v: way(u)[0], a: dir > 0 ? 0 : Math.PI, dir, lat: rnd(-0.8, 0.8), next: 0, beat: rnd(0, 6), bend: 0, pace: f.tiny ? rnd(30, 38) : rnd(17, 27) * (f.l > 60 ? 0.8 : 1), deep: f.tiny ? 0.1 : [0, 0.35, 0.15, 0.6, 0.45, 0.25, 0.8][i % 7] }; }), lead = fish.find((f) => f.tiny);
    for (const f of fish) if (f.tiny && f !== lead) { f.u = lead.u + rnd(-26, 26); f.dir = lead.dir; f.a = lead.a; }
    let seen = null, rings = [], food = [];
    const box = mask.box || [0, 0, ...this._scene.size], ready = mask.decode().then((b) => { seen = b; this._roll(true); }).catch(() => {});
    // Three handfuls of food where the most water can be seen. Gives back where that is in the picture
    this._water = { ready, food: () => food, fish, feed: () => {
      if (!seen) return null;
      const c = document.createElement("canvas"), y = ((c.width = Math.ceil(box[2])), (c.height = Math.ceil(box[3])), c.getContext("2d", { willReadFrequently: true })); y.drawImage(seen, 0, 0, box[2], box[3]);
      const data = y.getImageData(0, 0, c.width, c.height), wet = (u, v) => { const [a, b] = this._on(pl, u, v), i = Math.round(a - box[0]), j = Math.round(b - box[1]); return i >= 0 && j >= 0 && i < c.width && j < c.height && data.data[(j * c.width + i) * 4 + 3] > 200; };
      const spot = (u0) => { const u = clamp(u0 + rnd(-58, 58), first + 20, last - 20), [m, h] = way(u); return [u, m + rnd(-0.75, 0.75) * h]; }, now = performance.now() / 1000;
      const best = Array.from({ length: 15 }, (_, i) => lerp(first + 80, last - 80, i / 14)).map((u) => [u, Array.from({ length: 60 }, () => spot(u)).filter((p) => wet(...p)).length]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      food = food.filter((p) => !p.gone);
      for (let n = 0; n < 33; n++) for (let m = 0; m < 40; m++) { const [u, v] = spot(best); if (wet(u, v)) { food.push({ u, v, t: now + 0.9 + Math.floor(n / 11) * 4.2 + rnd(0, 1.1), crumb: n % 11 > 7 }); break; } }
      return this._on(pl, best, way(best)[0]);
    } };
    this._film(box, (x, t, dt, px) => {
      if (!seen) return false;
      food = food.filter((p) => !p.gone && t - p.t < 16);
      const ripe = food.filter((p) => t > p.t), big = clamp(1.35 - this._fit.w / 4000, 1, 1.25);      // a little larger than life on a phone
      x.save();
      x.transform(...pl.u, ...pl.v, ...pl.c);
      for (const f of [...fish].sort((a, b) => b.deep - a.deep)) {
        if (t > f.next) { f.next = t + rnd(3, 8); f.lat = rnd(-0.85, 0.85); f.hurry = Math.random() < 0.25 ? 1.8 : rnd(0.7, 1.15); if (Math.random() < 0.12) f.dir *= -1; }
        if (f.tiny && f !== lead) { f.dir = Math.abs(lead.u - f.u) > 22 ? Math.sign(lead.u - f.u) : lead.dir; f.hurry = Math.abs(lead.u - f.u) > 22 ? 1.5 : 1; }
        const bite = (food.length && ripe.filter((p) => !f.tiny || p.crumb).reduce((a, p) => { const d = Math.hypot(p.u - f.u, p.v - f.v) + (fish.some((o) => o !== f && o.bite === p) ? 60 : 0); return !a || d < a.d ? { p, d } : a; }, null)?.p) || null;
        f.bite = bite;
        const reach = f.l * 0.55;
        if (f.u > last - reach) f.dir = -1; else if (f.u < first + reach) f.dir = 1;
        const to = f.u + f.dir * 62, [mid, half] = way(clamp(to, first, last)), room = Math.max(4, half - f.l * 0.16);
        let goal = mid + f.lat * room;
        for (const o of fish) if (o !== f && !o.tiny === !f.tiny && !f.tiny && Math.abs(o.u - f.u) < 48 && Math.abs(o.v - f.v) < 24) goal += (f.v > o.v ? 1 : -1) * 16;      // out of each other's way
        const want = bite ? Math.atan2(bite.v - f.v, bite.u - f.u) : Math.atan2(clamp(goal, mid - room, mid + room) - f.v, clamp(to, first + 10, last - 10) - f.u), turn = Math.atan2(Math.sin(want - f.a), Math.cos(want - f.a)), near = bite ? Math.hypot(bite.u - f.u, bite.v - f.v) : 0, rate = bite ? clamp(turn * 5, -4, 4) : clamp(turn * 1.5, -1.5, 1.5), speed = bite ? clamp(near * 1.6, 22, f.tiny ? 120 : 105) * (Math.abs(turn) > 1 ? 0.3 : 1) : f.pace * (f.hurry || 1) * (Math.abs(turn) > 1 ? 0.75 : 1);
        f.a += rate * dt; f.bend = lerp(f.bend, -rate * 0.55, Math.min(1, dt * 3));
        f.u += Math.cos(f.a) * speed * dt; f.v += Math.sin(f.a) * speed * dt;
        f.beat += dt * (2.4 + speed * (bite ? 0.1 : 0.16) + Math.abs(rate) * 1.5);
        if (bite && near < Math.max(6, f.l * 0.5)) { bite.gone = true; rings.push({ u: bite.u, v: bite.v, t }); }
        x.save();
        x.translate(f.u + (f.tiny ? 3 : 7), f.v - (f.tiny ? 4 : 9)); x.rotate(f.a); x.scale(big, big);
        x.globalAlpha = 0.2; x.fillStyle = "#04120f"; koi(x, f, f.beat, f.bend, true);      // its shadow on the bottom
        x.restore(); x.save();
        x.translate(f.u, f.v); x.rotate(f.a); x.scale(big, big);
        x.globalAlpha = lerp(0.95, 0.66, f.deep); koi(x, f, f.beat, f.bend);
        x.restore();
        if (f.deep < 0.3 && !f.tiny && Math.random() < dt * 0.05) rings.push({ u: f.u + Math.cos(f.a) * f.l * 0.4, v: f.v + Math.sin(f.a) * f.l * 0.4, t });
      }
      x.globalCompositeOperation = "source-atop"; x.fillStyle = "rgba(38,84,72,.2)"; x.fillRect(first - 200, -400, last - first + 400, 800);      // seen through green water
      x.globalCompositeOperation = "source-over";
      rings = rings.filter((r) => t - r.t < 2.6);
      for (const r of rings) for (const o of [0, 0.35]) { const g = (t - r.t - o) / 2.2; if (g > 0 && g < 1) { x.globalAlpha = 0.5 * (1 - g); x.strokeStyle = "#e9f6f4"; x.lineWidth = 1.6; x.beginPath(); x.arc(r.u, r.v, 5 + g * (r.small ? 13 : 34), 0, TAU); x.stroke(); } }      // one of them has been up for air
      x.restore();
      for (const p of food) {      // pellets that come down, land and float
        const s = t - p.t, [a, b] = this._on(pl, p.u, p.v), up = s < 0 ? 90 * (1 - (1 + s / 0.5) ** 2) : 0, r = (p.crumb ? 1.7 : 2.7) * Math.max(1, px * 0.62);
        if (s < -0.5) continue;
        if (!p.wet && s >= 0) { p.wet = true; rings.push({ u: p.u, v: p.v, t, small: true }); }
        x.globalAlpha = clamp((16 - s) / 2, 0, 1); x.fillStyle = "#5a3313"; x.beginPath(); x.arc(a, b - up + 0.7, r, 0, TAU); x.fill(); x.fillStyle = "#d08a45"; x.beginPath(); x.arc(a - r * 0.15, b - up - r * 0.2, r * 0.75, 0, TAU); x.fill();
      }
      x.globalAlpha = 1; x.globalCompositeOperation = "destination-in";
      x.drawImage(seen, ...(mask.box || [0, 0]));
    }, { name: "koi", fps: 30, dim: true });
  }

  // A spa bath: the water rises to the jets, they bubble, and it runs out again. Now and then it does so by itself
  _bath(b, low, full, rim) {
    const ring = ([a, h, n], pl) => Array.from({ length: 56 }, (_, i) => { const g = (i / 56) * TAU, c = Math.cos(g), s = Math.sin(g); return this._on(pl, a * Math.sign(c) * Math.abs(c) ** (2 / n), h * Math.sign(s) * Math.abs(s) ** (2 / n)); });
    const edge = ring(b.rings[2], rim), xs = edge.map((p) => p[0]), ys = edge.map((p) => p[1]), x0 = Math.min(...xs) - 30, y0 = Math.min(...ys) - 40, bubbles = [], path = (x, pts) => { x.beginPath(); for (const p of pts) x.lineTo(...p); x.closePath(); }, unit = Math.hypot(...low.u);
    const level = () => { const [on, off] = this._course("bath"); return smooth(on / 9) * (off == null ? 1 : 1 - smooth(off / 8)); };
    this._film([x0, y0, Math.max(...xs) + 30 - x0, Math.max(...ys) + 90 - y0], (x, t, dt, px) => {
      const lv = level(), [, off] = this._course("bath");
      if (lv < 0.004) { bubbles.length = 0; if (off != null) return false; }
      const pl = { c: [0, 1].map((i) => lerp(low.c[i], full.c[i], lv)), u: low.u, v: low.v }, at = (u, v) => this._on(pl, u, v), shape = b.rings[0].map((v, i) => lerp(v, b.rings[1][i], lv ** 0.7)), skin = ring(shape, pl), hot = lv > 0.82 && off == null;
      x.save();
      path(x, edge); x.clip();
      path(x, skin);
      const g = x.createRadialGradient(...pl.c, 4, ...pl.c, shape[0] * unit * 1.1);
      g.addColorStop(0, "rgba(176,226,236,.8)"); g.addColorStop(0.75, "rgba(120,196,214,.84)"); g.addColorStop(1, "rgba(96,176,198,.9)");
      x.globalAlpha = Math.min(1, lv * 9); x.fillStyle = g; x.fill();
      x.save(); x.clip();
      x.lineWidth = Math.max(1.1 * px, 1.6); x.lineCap = "round";
      for (let i = 0; i < 7; i++) {      // light that plays on the surface
        const v = shape[1] * (-0.8 + (1.6 * i) / 6), m = t * (hot ? 2.1 : 0.8) + i * 1.9;
        x.strokeStyle = `rgba(255,255,255,${(0.2 + 0.14 * Math.sin(m * 0.7)).toFixed(3)})`; x.beginPath();
        for (let j = 0; j <= 12; j++) x.lineTo(...at(shape[0] * (-0.92 + (1.84 * j) / 12), v + 2.6 * Math.sin(j * 1.25 + m) + 1.6 * Math.sin(j * 0.6 - m * 1.4)));
        x.stroke();
      }
      if (hot) for (const [u, v] of b.jets) {
        shine(x, "255,255,255", ...at(u * 0.93, v * 0.86), 15 * unit * (0.85 + 0.15 * Math.sin(t * 9 + u)), 0.75);
        if (bubbles.length < 170 && Math.random() < dt * 34) { const s = rnd(14, 30); bubbles.push({ u: u + rnd(-3, 3), v: v * 0.94 + rnd(-2, 2), du: -Math.sign(u) * s * (u ? 0.45 : 0) + rnd(-7, 7), dv: -Math.sign(v) * s + rnd(-6, 6), r: rnd(1.1, 3), t: 0, life: rnd(0.8, 1.9) }); }
      }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const q = bubbles[i]; q.t += dt;
        if (q.t > q.life) { bubbles.splice(i, 1); continue; }
        q.u += q.du * dt; q.v += q.dv * dt; q.du *= 1 - dt * 0.9; q.dv *= 1 - dt * 0.9;
        const f = q.t / q.life, r = Math.max(q.r * unit * (0.5 + 0.8 * f), 0.8 * px);
        x.globalAlpha = 0.85 * (1 - f) + 0.1; x.fillStyle = "#fff"; x.beginPath(); x.arc(...at(q.u, q.v), r, 0, TAU); x.fill();
      }
      x.restore();
      x.globalAlpha = 0.75 * Math.min(1, lv * 9); x.strokeStyle = "rgba(255,255,255,.8)"; x.lineWidth = Math.max(0.9 * px, 1.3); path(x, skin); x.stroke();
      if (off != null && lv > 0.03 && lv < 0.9) { x.globalAlpha = 0.55; x.lineWidth = Math.max(px, 1.5); for (let i = 0; i < 3; i++) { x.beginPath(); for (let j = 0; j <= 14; j++) { const a = t * 5 + i * 2.1 + j * 0.24, r = 3 + j * 0.8; x.lineTo(...at(r * Math.cos(a), r * Math.sin(a))); } x.stroke(); } }      // it turns as it runs out
      x.restore();
      if (off == null && lv < 0.985) {      // in through the spout, a bit past the edge
        const [su, sv] = b.spout, from = this._on(rim, su, sv * 0.97), to = at(su, sv * 0.62), over = this._on(rim, su, sv * 0.74), w = 2.6 * unit;
        x.globalAlpha = 0.9; x.lineCap = "round";
        for (const [k, c] of [[1.6, "rgba(150,212,232,.7)"], [0.9, "rgba(236,250,255,.95)"]]) { x.strokeStyle = c; x.lineWidth = Math.max(w * k, px * k); x.beginPath(); x.moveTo(...from); x.quadraticCurveTo(over[0], over[1] - 3 * unit, to[0] + Math.sin(t * 19) * unit * 0.5, to[1]); x.stroke(); }
        shine(x, "255,255,255", ...to, 8 * unit * (0.9 + 0.2 * Math.sin(t * 23)), 0.95);
      }
    }, { name: "bath", dim: true }).on = level() > 0 || !!this._acting("bath");
  }

  // Where the power comes from and goes to. gold: from the roof; green: enough of it, the rest goes to the street; amber: some comes from there
  _power(f, own) {
    const P = this._scene.planes || {}, spot = (n) => P[n]?.c, sun = list(f.sun).map(spot).filter(Boolean), grid = list(f.grid).map(spot).filter(Boolean), at = P[f.plane || f.glow || f.region];
    if (!own || !at || sun.length < 2 || grid.length < 2) return;
    const all = [...sun, ...grid, at.c], x0 = Math.min(...all.map((p) => p[0])) - 60, y0 = Math.min(...all.map((p) => p[1])) - 60, box = [x0, y0, Math.max(...all.map((p) => p[0])) + 60 - x0, Math.max(...all.map((p) => p[1])) + 60 - y0];
    const way = (pts) => { const far = [0]; pts.slice(1).forEach((p, i) => far.push(far[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))); return { pts, long: far[far.length - 1], at: (d) => { const i = clamp(far.findIndex((v) => v >= d), 1, pts.length - 1), t = span(d, far[i - 1], far[i]); return [0, 1].map((j) => lerp(pts[i - 1][j], pts[i][j], t)); } }; };
    const down = way(sun), out = way(grid), read = (id) => { const v = parseFloat(this._st(id)?.state); return isNaN(v) || Math.abs(v) < 30 ? 0 : v; };
    let gone = 0, sent = 0;
    const film = this._film(box, (x, t, dt, px) => {
      const made = Math.max(0, read(own.sun)), net = read(own.grid), color = net < 0 ? "255,170,60" : "104,226,120", r = Math.max(1.7 * px, 3), gap = Math.max(11 * px, 26);
      if (!made && !net) return false;
      const run = (w, rgb, shift) => {
        x.lineJoin = x.lineCap = "round"; x.strokeStyle = `rgba(${rgb},.3)`; x.lineWidth = r * 1.1; x.beginPath(); for (const p of w.pts) x.lineTo(...p); x.stroke();
        for (let d = shift % gap; d < w.long; d += gap) { if (d < 0) continue; const p = w.at(d); shine(x, rgb, ...p, r * 3.4, 0.7); x.fillStyle = `rgba(255,255,255,.95)`; x.beginPath(); x.arc(...p, r * 0.72, 0, TAU); x.fill(); }
      };
      const pace = (v) => gap * (0.7 + Math.min(2.2, Math.abs(v) / 1800));
      gone += dt * pace(made); sent = (sent + dt * pace(net) * (net < 0 ? -1 : 1) + gap * 1000) % gap;
      if (made) run(down, "255,206,74", gone);
      if (net) run(out, color, sent);
      const [w, h] = [Math.hypot(...at.u) * 42, Math.hypot(...at.v) * 60], beat = 0.72 + 0.28 * Math.sin(t * 2.1);
      shine(x, color, ...at.c, Math.max(w, h, 15 * px) * 1.25, 0.8 * beat);
      x.save(); x.transform(at.u[0], at.u[1], -at.v[0], -at.v[1], ...at.c); x.globalAlpha = 0.34 * beat; x.fillStyle = `rgb(${color})`; x.beginPath(); x.roundRect(-(f.w || 40) / 2, -(f.h || 50) / 2, f.w || 40, f.h || 50, 4); x.fill(); x.restore();
    }, { name: "power", fps: 40 });
    this._marks.push(() => { if (!film.on && (read(own.sun) || read(own.grid))) { film.on = true; this._roll(); } });
  }

  // Lawn sprinklers that turn to and fro, one jet each: what left the nozzle a moment ago flies on in the direction it had then, so the jet trails behind
  _rotors(s, pl, id) {
    const R = Math.max(...s.r), [from, to] = s.fan.map((d) => (d * Math.PI) / 180), heads = pl.filter((_, i) => i % 2 === 0).map((p, i) => ({ c: p.c, u: p.u, w: pl[i * 2 + 1].u, v: p.v }));
    const spot = (h, a, d, up) => [0, 1].map((i) => h.c[i] + (Math.cos(a) * h.u[i] + Math.sin(a) * h.w[i]) * d + h.v[i] * up), rim = heads.flatMap((h) => Array.from({ length: 13 }, (_, i) => spot(h, lerp(from, to, i / 12), R, 0)).concat([[h.c[0], h.c[1] - 190 * Math.abs(h.v[1])]])), x0 = Math.min(...rim.map((p) => p[0])) - 30, y0 = Math.min(...rim.map((p) => p[1])) - 130 * Math.abs(heads[0].v[1]);
    const swing = (t, i) => { const p = (((t / 7.5 + i * 0.83) % 2) + 2) % 2, q = p < 1 ? p : 2 - p; return lerp(from, to, lerp(q, smooth(q), 0.6)); }, FLY = 1.25, chance = (n) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); }, runs = () => ACTIVE.includes(this._st(id)?.state);
    const film = this._film([x0, y0, Math.max(...rim.map((p) => p[0])) + 30 - x0, Math.max(...rim.map((p) => p[1])) + 40 - y0], (x, t, dt, px) => {
      if (!runs()) return false;
      x.lineCap = x.lineJoin = "round";
      heads.forEach((h, i) => {
        const jet = (f, k = 1, lift = 1) => spot(h, swing(t - f * FLY, i), R * k * f, (8 + 520 * f * (1 - f)) * lift * (0.4 + 0.6 * k)), arc = Array.from({ length: 25 }, (_, j) => jet(j / 24)), pen = (a, b, w, c) => { x.strokeStyle = c; x.lineWidth = Math.max(w * 1.7, w * px); x.beginPath(); for (const p of arc.slice(a, b)) x.lineTo(...p); x.stroke(); };
        pen(0, 25, 3.4, "rgba(214,238,255,.16)"); pen(0, 19, 1.9, "rgba(228,244,255,.4)"); pen(0, 13, 1.1, "rgba(255,255,255,.92)");
        x.fillStyle = "#f4fbff";
        for (let n = 0; n < 64; n++) {      // it breaks up into drops, some fall short
          const f = (chance(n) + t / FLY) % 1, k = 0.42 + 0.58 * chance(n + 77) ** 0.6, p = jet(f, k, 0.75 + 0.3 * chance(n + 7)), r = Math.max(0.55 * px, 1.1) * (0.7 + 0.8 * chance(n + 31));
          if (f < 0.12) continue;
          x.globalAlpha = 0.4 + 0.5 * chance(n + 5); x.beginPath(); x.arc(p[0] + (chance(n + 3) - 0.5) * 16 * f, p[1], r, 0, TAU); x.fill();
        }
        for (let n = 0; n < 10; n++) { const f = (chance(n + 200) + t * 1.7) % 1, p = spot(h, swing(t - FLY - f * 0.5, i) + (chance(n + 9) - 0.5) * 0.12, R * (0.72 + 0.3 * chance(n + 40)), 0); shine(x, "240,250,255", p[0], p[1] - 4, (8 + 20 * f) * (px > 3 ? 1.5 : 1), 0.4 * (1 - f)); }      // spray where it lands
        x.globalAlpha = 1;
      });
    }, { name: "water", dim: true });
    this._marks.push(() => { if (!film.on && runs()) { film.on = true; this._roll(); } });
  }

  // A wand: now and then sparks drip from its tip. When it works they pour out, and a silver otter comes swimming through the air
  _wand(s, lies, tip) {
    const swarm = new Swarm(), [x0, y0] = tip.c, box = [x0 - 640, y0 - 330, 900, 720], GOLD = ["#fff6d8", "#ffe08a", "#ffc94d", "#fff"];
    let next = 0;
    // the way of the otter, by distance: out of the tip, a round through the room, and away over the desk
    const P = [[0, 0], [-70, -75], [-210, -150], [-395, -120], [-500, 20], [-430, 165], [-250, 185], [-80, 90], [60, -45], [170, -160], [250, -260]], way = [];
    for (let f = 0; f <= P.length - 1; f += 0.04) { const i = Math.min(P.length - 2, Math.floor(f)), t = f - i, p = [i - 1, i, i + 1, i + 2].map((j) => P[clamp(j, 0, P.length - 1)]); way.push([0, 1].map((k) => (k ? y0 : x0) + 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3))); }
    const far = [0]; way.slice(1).forEach((p, i) => far.push(far[i] + Math.hypot(p[0] - way[i][0], p[1] - way[i][1])));
    const path = { long: far[far.length - 1], at: (d) => { const i = clamp(far.findIndex((v) => v >= d), 1, way.length - 1), t = span(d, far[i - 1], far[i]); return [0, 1].map((k) => lerp(way[i - 1][k], way[i][k], t)); } };
    const spark = (from, px, wild) => { const a = rnd(0, TAU), v = rnd(6, wild ? 34 : 17) * px; swarm.add({ x: from.c[0], y: from.c[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 12 * px, g: 34 * px, size: rnd(1.3, wild ? 3.6 : 2.6) * px, life: rnd(0.5, 1.4), color: pick(GOLD), halo: "255,214,110", spin: rnd(-3, 3), shape: Math.random() < 0.6 ? "star" : "dot", wait: rnd(0, 0.25) }); };
    this._film(box, (x, t, dt, px) => {
      const p = this._acting(s.act), [on] = p ? this._course(s.act) : [0];
      if (!p) {
        if (t > next) { next = t + rnd(1.4, 3.6); for (let i = 0; i < 9; i++) spark(lies, px); }
        if (Math.random() < dt * 2.4) spark(lies, px);
        shine(x, "255,226,140", ...lies.c, (5 + 1.6 * Math.sin(t * 5.3) + Math.sin(t * 13)) * px, 0.6);
      } else {
        const strong = smooth(on / 1.2) * smooth((s.secs || 9) - on), n = dt * 46 * strong;
        for (let i = 0; i < n + Math.random() - 0.5; i++) spark(tip, px, true);
        shine(x, "255,236,170", ...tip.c, (15 + 3 * Math.sin(t * 11)) * px, strong);
        const q = span(on, 1.1, 8.2);
        if (q > 0 && q < 1) this._otter(x, path, q, t, Math.min(smooth(q * 7), smooth((1 - q) * 6)), px, swarm);
      }
      swarm.draw(x, dt);
    }, { name: "wand" });
  }

  // The silver otter: it follows its path nose first, paddles with its paws, light all around it. q: how far it has come, 0 to 1
  _otter(x, path, q, t, k, px, swarm) {
    const long = clamp(50 * px, 215, 270), S = Array.from({ length: 31 }, (_, i) => i / 30), WIDE = [[0, 0.02], [0.03, 0.044], [0.07, 0.061], [0.12, 0.064], [0.17, 0.052], [0.26, 0.064], [0.4, 0.082], [0.52, 0.083], [0.61, 0.066], [0.69, 0.038], [0.8, 0.025], [0.92, 0.014], [1, 0.003]];
    const wide = (s) => { const i = Math.max(1, WIDE.findIndex(([a]) => a >= s)); return long * lerp(WIDE[i - 1][1], WIDE[i][1], span(s, WIDE[i - 1][0], WIDE[i][0])); };
    const pts = S.map((s) => { const [a, b] = path.at(q * (path.long + long) - s * long); return [a, b + Math.sin(t * 5.5 - s * 6) * long * 0.05 * s]; }), flow = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(30, i + 1)], n = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [(a[0] - b[0]) / n, (a[1] - b[1]) / n]; });
    const up = flow[12][0] < 0 ? -1 : 1, edge = (i, m) => [pts[i][0] - flow[i][1] * m, pts[i][1] + flow[i][0] * m], SILVER = "rgba(222,238,255,.86)", RIM = "rgba(255,255,255,.98)";      // edge: m > 0 is its belly when it swims to the right
    x.save();
    x.globalAlpha = k; x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 28; i += 3) shine(x, "120,180,255", ...pts[i], long * 0.24, 0.36);
    x.globalCompositeOperation = "source-over"; x.lineJoin = x.lineCap = "round";
    const paw = (i, lean, color) => { const [bx, by] = edge(i, up * wide(S[i]) * 0.62), a = Math.sin(t * 8 + lean) * 0.75 - 0.25, [fx, fy] = flow[i], [dx, dy] = [-fy * up, fx * up], knee = [bx + (dx * 0.06 + fx * a * 0.03) * long, by + (dy * 0.06 + fy * a * 0.03) * long]; x.strokeStyle = color; x.lineWidth = long * 0.042; x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(...knee, knee[0] + (dx * 0.03 + fx * (0.045 + a * 0.05)) * long, knee[1] + (dy * 0.03 + fy * (0.045 + a * 0.05)) * long); x.stroke(); };
    paw(8, 2.2, "rgba(170,205,250,.85)"); paw(18, 3.8, "rgba(170,205,250,.85)");      // on its far side
    x.fillStyle = SILVER; x.strokeStyle = RIM; x.lineWidth = Math.max(0.7 * px, 1.8);
    x.beginPath(); S.forEach((s, i) => x.lineTo(...edge(i, wide(s)))); for (let i = 30; i >= 0; i--) x.lineTo(...edge(i, -wide(S[i]))); x.closePath(); x.fill(); x.stroke();
    paw(7, 0, SILVER); paw(17, 1.6, SILVER);
    x.strokeStyle = RIM; x.fillStyle = SILVER; x.lineWidth = Math.max(0.7 * px, 1.8);
    const [hx, hy] = edge(4, -up * wide(0.13) * 0.98); x.beginPath(); x.arc(hx, hy, long * 0.021, 0, TAU); x.fill(); x.stroke();      // its ear
    x.fillStyle = "#24456f"; x.beginPath(); x.arc(...edge(2, -up * wide(0.07) * 0.3), long * 0.0125, 0, TAU); x.fill(); x.beginPath(); x.arc(...edge(0, 0), long * 0.0125, 0, TAU); x.fill();
    x.lineWidth = Math.max(0.35 * px, 0.8); x.strokeStyle = "rgba(240,248,255,.9)";
    for (const m of [0.25, 0.75, 1.2]) { const a = edge(1, up * wide(0.03) * m), f = flow[1]; x.beginPath(); x.moveTo(...a); x.lineTo(a[0] + (-f[1] * up * 0.05 - f[0] * 0.035) * long * (0.6 + m * 0.4), a[1] + (f[0] * up * 0.05 - f[1] * 0.035) * long * (0.6 + m * 0.4)); x.stroke(); }
    x.restore();
    if (Math.random() < 0.7) { const [a, b] = pick(pts); swarm.add({ x: a + rnd(-14, 14), y: b + rnd(-14, 14), vy: rnd(-4, 10) * px, size: rnd(0.9, 2.2) * px, life: rnd(0.6, 1.6), color: "#e8f3ff", halo: "150,200,255", shape: Math.random() < 0.5 ? "star" : "dot", spin: rnd(-2, 2) }); }
  }

  // The jewellery box: a glint now and then on its lid; open, it sparkles in the colours of what is in it
  _jewels(j, pl) {
    const swarm = new Swarm(), GEMS = [["#fff", "255,255,255"], ["#ffe59a", "255,214,100"], ["#ff8fa8", "255,90,130"], ["#9ecbff", "90,160,255"], ["#a5f2c8", "80,230,150"], ["#e2b8ff", "190,120,255"]];
    let next = 0;
    this._film([pl.c[0] - 150, pl.c[1] - 190, 300, 270], (x, t, dt, px) => {
      const on = this._acting(j.act), [since] = this._course(j.act), any = () => this._on(pl, rnd(-0.5, 0.5) * j.w, rnd(-0.5, 0.5) * j.h);
      if (on) {
        const k = smooth(since / 0.8), many = dt * (since < 5 ? 11 : 6);
        shine(x, "255,214,120", pl.c[0], pl.c[1] - 5 * px, (16 + 1.5 * Math.sin(t * 2.6)) * px, 0.3 * k);
        for (let i = 0; i < many + Math.random() - 0.5; i++) { const [a, b] = any(), [color, halo] = pick(GEMS), far = Math.random() < 0.35; swarm.add({ x: a, y: b, vx: far ? rnd(-7, 7) * px : 0, vy: far ? rnd(-22, -9) * px : 0, size: rnd(1.5, 3.9) * px, life: rnd(0.45, far ? 1.6 : 0.95), color, halo, wide: 2, glow: 0.45, spin: rnd(-1.2, 1.2) }); }
      } else if (t > next) { next = t + rnd(3, 6); const [a, b] = any(); swarm.add({ x: a, y: b, size: 5 * px, life: 1.1, spin: 0.8, halo: "255,236,190" }); }
      swarm.draw(x, dt);
    }, { name: "jewels" });
  }

  // Eevee uses Charm: hearts
  _charm(a, pl) {
    const swarm = new Swarm(), PINK = ["#ff4f7f", "#ff7aa0", "#ff9dbb", "#ff3768"];
    let owed = 0;
    this._film([pl.c[0] - 260, pl.c[1] - 480, 520, 560], (x, t, dt, px) => {
      const on = this._acting(a.name), [since, off] = this._course(a.name);
      if (on && since < (a.secs || 6) - 1) {
        owed += dt * (since < 0.4 ? 22 : 7);
        for (; owed > 1; owed--) swarm.add({ x: pl.c[0] + rnd(-13, 13) * px, y: pl.c[1] + rnd(-19, -8) * px, vx: rnd(-15, 15) * px, vy: rnd(-46, -24) * px, g: 7 * px, sway: rnd(1, 3.6) * px, size: rnd(3.4, 8) * px, life: rnd(1.5, 2.7), color: pick(PINK), shape: "heart", spin: rnd(-0.3, 0.3), turn: rnd(-0.3, 0.3), halo: Math.random() < 0.35 ? "255,150,185" : null });
      }
      return swarm.draw(x, dt) || !!on || (off ?? 99) < 0.1;
    }, { name: "charm" }).on = false;
  }

  // The dehumidifier at work: dry air rises from its grille
  _dryer(pl, it) {
    const runs = () => it && this._st(it.entity)?.state === "on" && !this._full(it), film = this._film([pl.c[0] - 90, pl.c[1] - 150, 180, 190], (x, t, dt, px) => {
      if (!runs()) return false;
      const unit = Math.hypot(...pl.u), tall = Math.max(46 * unit, 17 * px), wide = Math.max(9 * unit, 5 * px);
      x.lineCap = "round";
      for (let i = 0; i < 3; i++) for (let j = 0; j < 12; j++) {
        const f = (j / 12 + t * 0.32 + i * 0.13) % 1, g = f + 0.085, p = (h) => [pl.c[0] + (i - 1) * wide + Math.sin(h * 7 - t * 2.4 + i) * wide * 0.32 * (0.4 + h), pl.c[1] - h * tall];
        x.globalAlpha = 0.62 * Math.sin(Math.min(1, f) * Math.PI); x.strokeStyle = "#dff3ff"; x.lineWidth = Math.max(1.3 * px, 2); x.beginPath(); x.moveTo(...p(f)); x.lineTo(...p(Math.min(1, g))); x.stroke();
      }
    }, { name: "air" });
    this._marks.push(() => { if (!film.on && runs()) { film.on = true; this._roll(); } });
  }

  _startFx() {
    for (const t of this._timers) clearInterval(t);
    this._timers = [];
    if (!cards.has(this)) return;
    const tick = () => { for (const f of this._ticks || []) f(); };
    tick();
    const key = `cheered ${new Date().toDateString()}`;
    for (const a of this._acts()) if (a.how === "cheer" && a.today && this._plays(a.today) && memory.get("cheered") !== key) this._timers.push(setTimeout(() => { if (!document.hidden && !this._acting(a.name)) { memory.set("cheered", key); this._perform(a.name); } }, 1800));
    if (this._ticks?.length) this._timers.push(setInterval(tick, 1000));
    this._watchGlow();
    this._roll(true);
    if (still.matches) return;
    if (this._films.length && this._acts().some((a) => a.how === "bath")) {      // it fills by itself soon after the room opens, and every few minutes
      const run = () => { if (!document.hidden && !this._away && !this._acting("bath")) this._perform("bath", 38); };
      this._timers.push(setTimeout(run, 9000), setInterval(run, 180000));
    }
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
      if (pinch) { pinch = null; const p = [...down.values()][0]; pan = p ? { p, ...this._zoom, trail: [] } : null; if (this._zoom.z < 1.06) this._frame(true, false); return; }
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
    if (under?.first) return under;      // a face that asks for something lies on top of everything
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
      if (a.act.off) continue;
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
    const s = this._stage.getBoundingClientRect(), W = this._world.getBoundingClientRect(), k = this._scene.size[0] / W.width, top = this._fit.phone ? this._house.offsetHeight : 0, tags = [...this._ui.querySelectorAll(".tag")].filter((el) => el.style.display !== "none");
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
    if (d.className) return d.addEventListener("close", () => setTimeout(() => this._menu(title, options)), { once: true });
    d.innerHTML = `<p>${esc(title)}</p><div class="pick">${options.map(([icon, label, , small]) => `<button class="btn" type="button"><ha-icon icon="${esc(icon)}"></ha-icon><span>${esc(label)}</span>${small ? `<small>${esc(small)}</small>` : ""}</button>`).join("")}</div><div class="row"><button class="btn no" type="button">Cancel</button></div>`;
    d.querySelectorAll(".pick .btn").forEach((b, i) => b.addEventListener("click", () => { d.close(); this._haptic(); options[i][2](); }));
    d.querySelector(".no").addEventListener("click", () => d.close());
    this._opened = performance.now();
    d.onclick = (e) => { const r = d.getBoundingClientRect(); if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close(); };   // beside the window
    if (!d.open) d.showModal();
  }

  _noteHere(p, name) { return p && this._config.notes ? [["mdi:note-plus-outline", "Write a note here", () => this._askNote(p, name)]] : []; }

  // Holding never switches a PC or TV by itself: that is easily done by mistake (to write a note, say), and it takes with it what somebody is working on
  _askSwitch(it, p) {
    const name = it.name || it.entity, on = ACTIVE.includes(this._st(it.entity)?.state);
    this._menu(name, [["mdi:power", on ? "Switch it off" : "Switch it on", () => this._call("homeassistant", on ? "turn_off" : "turn_on", it.entity)], ["mdi:tune", "Controls", () => this._more(it.entity)], ...this._noteHere(p, name)]);
  }

  // One of a few things, as big buttons side by side (at work: busy, safe to come in, free)
  _choose(it) {
    const name = it.name || it.entity, now = this._st(it.entity)?.state;
    if (GONE.includes(now)) return this._toast(`${name} is offline`);
    this._menu(name, it.choose.map((c) => [c.icon, c.name || c.option, () => { this._wishFor(it.entity, { state: c.option }); this._call("input_select", "select_option", it.entity, { option: c.option }); this._toast(`${name}: ${(c.name || c.option).toLowerCase()}`); }, c.small]));
    const box = this._dialog.querySelector(".pick");
    box?.classList.add("big");
    box?.querySelectorAll(".btn").forEach((b, i) => { const c = it.choose[i]; b.style.setProperty("--c", c.color || "#9cd0ff"); b.setAttribute("aria-pressed", String(c.option === now)); if (c.option === now) b.focus(); });
  }

  // ---------------------------------------------------------------- the washing machine
  // Whose turn it is to hang the washing out: {id, name, pic}. Nothing: it is done. An automation writes a person in there ("anyone": nobody was at home)
  _turnOf(id) {
    const v = this._st(id)?.state;
    if (!v || GONE.includes(v)) return null;
    const s = this._hass.states[v];
    return { id: v, name: s ? s.attributes.friendly_name || v.slice(7) : "", pic: s?.attributes.entity_picture };
  }

  _washes(it) { const v = this._st(it.entity)?.state; return !GONE.includes(v) && v !== "off"; }

  _washing(it) {
    const s = this._st(it.entity), a = s?.attributes || {}, turn = it.wash.turn && this._turnOf(it.wash.turn), [h, m] = String(a.remain_time || "0:0").split(":").map(Number);
    if (this._washes(it)) return [a.run_state && a.run_state !== "-" ? a.run_state : "On", h + m > 0 && `${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ")} left`].filter(Boolean).join(" · ");
    return turn ? `Done · ${turn.name ? `${turn.name} hangs it out` : "to be hung out"}` : GONE.includes(s?.state) ? "offline" : "Off";
  }

  _hungOut(it) {
    const id = it.wash.turn, t = this._turnOf(id);
    if (!t) return;
    this._haptic("medium");
    this._wishFor(id, { state: "" }, 6000);
    this._call("input_text", "set_value", id, { value: "" });
    this._toast(t.name ? `Thank you, ${t.name}! The washing is hanging` : "Thank you! The washing is hanging", 4000);
  }

  // Its buttons. Most of them only answer while the machine is on
  _washer(it) {
    const w = it.wash, can = (id) => id && this._st(id) && this._st(id).state !== "unavailable", turn = w.turn && this._turnOf(w.turn), runs = this._washes(it), press = (id) => () => this._call("button", "press", id);
    this._menu(`${it.name || "Washing machine"}: ${this._washing(it).replace(/^./, (c) => c.toLowerCase()).replace(" · ", ", ")}`, [
      ...(turn && !runs ? [["mdi:hanger", turn.name ? `${turn.name} has hung it out` : "It is hung out", () => this._hungOut(it)]] : []),
      ...(can(w.pause) && runs ? [["mdi:pause", "Pause", press(w.pause)]] : []),
      ...(can(w.start) ? [["mdi:play", "Start", press(w.start)]] : []),
      ...(can(w.course) ? [["mdi:tune-vertical-variant", "Choose a programme", () => this._more(w.course)]] : []),
      ...(can(w.power) && this._st(w.power).state === "on" ? [["mdi:power", "Switch it off", () => this._call("switch", "turn_off", w.power)]] : []),
      ["mdi:washing-machine", "Everything about it", () => this._more(it.entity), runs ? "" : "Press its own power button first: while it is off it can't be started from here"]]);
  }

  // Behind its glass: water, and clothes that tumble, faster while it spins. And the time it still takes on its small display
  _tumble(it, pl, panel) {
    const R = 15.6, ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => this._on(pl, p * R, q * R)), [l, t0, r, b] = [Math.min, Math.max].flatMap((f) => [0, 1].map((i) => f(...ends.map((e) => e[i]))));
    const COL = ["#e8525a", "#f4f1ea", "#3f8fd8", "#f5c542", "#58b98a", "#8d6fd0", "#f0f3f7", "#ef8f4b"], load = COL.map((c, i) => ({ c, a: (i / COL.length) * TAU, r: 5 + (i % 3) * 3.1, s: 4.3 + ((i * 5) % 4) * 0.8, n: i })), suds = Array.from({ length: 16 }, (_, i) => ({ u: Math.sin(i * 7.3), q: (i * 0.37) % 1, s: 0.5 + ((i * 3) % 4) * 0.28 }));
    let turn = 0;
    const film = this._film([l - 3, t0 - 3, r - l + 6, b - t0 + 6], (x, t, dt) => {
      if (!this._washes(it)) return false;
      const spin = /spin/i.test(this._st(it.entity)?.attributes.run_state || ""), way = spin ? 1 : Math.sin(t * 0.42) > 0 ? 1 : -1, ease = spin ? 1 : smooth(Math.min(1, Math.abs(Math.sin(t * 0.42)) * 4));
      turn += dt * (still.matches ? 0 : spin ? 15 : 2.5 * way * ease);
      x.save(); x.transform(pl.u[0], pl.u[1], -pl.v[0], -pl.v[1], ...pl.c);
      x.beginPath(); x.arc(0, 0, R, 0, TAU); x.clip();
      x.fillStyle = "rgba(20,32,46,.82)"; x.fillRect(-R, -R, 2 * R, 2 * R);
      x.strokeStyle = "rgba(190,205,220,.24)"; x.lineWidth = 0.5;      // the holes and ribs of the drum
      for (let i = 0; i < 3; i++) { const a = turn + (i * TAU) / 3; x.beginPath(); x.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.stroke(); }
      for (const q of load) {
        const a = q.a + turn, out = spin ? 11.2 : q.r, fall = spin ? 0 : 3.4, cx = Math.cos(a) * out, cy = Math.sin(a) * out * 0.92 + fall - (spin ? 0 : 2.2 * Math.max(0, Math.sin(a + 2)));
        x.save(); x.translate(cx, cy); x.rotate(spin ? a : a * 1.6 + Math.sin(t * 2.2 + q.n) * 0.4); x.globalAlpha = spin ? 0.8 : 1; x.fillStyle = q.c;
        x.beginPath(); const S = q.s * (spin ? 0.9 : 1.12), wob = Math.sin(t * 3 + q.n * 2) * 0.16;
        x.moveTo(-S, -S * 0.3); x.bezierCurveTo(-S * 0.7, -S * (1.05 + wob), S * 0.5, -S * (0.75 - wob), S, -S * 0.35); x.bezierCurveTo(S * (1.15 + wob), S * 0.3, S * 0.3, S * (0.85 + wob), -S * 0.25, S * 0.7); x.bezierCurveTo(-S * 0.9, S * (0.85 - wob), -S * 1.1, S * 0.2, -S, -S * 0.3); x.fill();
        x.strokeStyle = "rgba(20,26,40,.28)"; x.lineWidth = 0.55; x.beginPath(); x.moveTo(-S * 0.6, -S * 0.1); x.quadraticCurveTo(0, S * 0.35, S * 0.6, -S * 0.1); x.stroke();
        x.restore();
      }
      if (!spin) {
        const lie = (u) => 5.4 + Math.sin(u * 0.32 + t * 2.6) * 0.8 - u * 0.1 * way * ease;
        x.fillStyle = "rgba(120,190,235,.42)"; x.beginPath(); x.moveTo(-R, R); for (let u = -R; u <= R; u += 2) x.lineTo(u, lie(u)); x.lineTo(R, R); x.fill();
        x.fillStyle = "rgba(255,255,255,.85)"; for (const s of suds) { const u = s.u * 13, v = lie(u) - 0.4 + Math.sin(t * 1.7 + s.q * 9) * 0.5; x.beginPath(); x.arc(u, v, s.s * 1.5, 0, TAU); x.fill(); }
      }
      x.fillStyle = "rgba(255,255,255,.13)"; x.beginPath(); x.ellipse(-5.5, -7.5, 7.5, 3.4, -0.7, 0, TAU); x.fill();      // the shine on the glass
      x.restore();
    }, { name: "wash", fps: 30, dim: true });
    this._marks.push(() => { if (!film.on && this._washes(it)) { film.on = true; this._roll(); } });
  }

  // "Go Pies!": black and white streamers and confetti over the whole room, a few footballs, and the words for a moment. On the day of a game once by itself
  _cheer(a) {
    const [W, H] = this._scene.size, swarm = new Swarm(), pl = this._scene.planes?.[a.region], P = pl?.c || [W / 2, H / 3], ribbons = [], balls = [], frame = (m) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => this._on(pl, u * (27.5 + m), v * (30.5 + m)));
    let begun = 0, thrown = 0;
    this._film([0, 0, W, H], (x, t, dt, px) => {
      const p = this._acting(a.name), [on] = p ? this._course(a.name) : [0], big = clamp(px, 1, 3.4);
      if (p && begun !== p.since) {
        begun = p.since; thrown = 0; ribbons.length = balls.length = 0;
        for (let i = 0; i < 30; i++) ribbons.push({ x: rnd(0.04, 0.96) * W, y: rnd(-900, -60), v: rnd(190, 330), l: rnd(150, 300), w: rnd(5, 9) * Math.sqrt(big), at: rnd(0, 7), dark: i % 2 });
        for (let i = 0; i < 4; i++) balls.push({ at: 0.5 + i * 2.1, from: i % 2 ? W * 1.04 : -W * 0.04, to: i % 2 ? -W * 0.05 : W * 1.05, high: rnd(0.3, 0.52) * H, base: rnd(0.62, 0.78) * H });
      }
      if (p && on < 9) for (thrown += dt * 34; thrown > 1; thrown--) swarm.add({ x: rnd(0, W), y: rnd(-30, 20), vy: rnd(130, 230), vx: rnd(-20, 20), sway: rnd(8, 26), spin: rnd(-6, 6), turn: rnd(0, 6), size: rnd(4, 7.5) * big, life: rnd(4, 6), color: pick(["#15161a", "#f7f6f1", "#15161a", "#f7f6f1", "#c9ccd2"]), shape: "dot" });
      if (p && pl) {      // the picture itself: rays behind it, a bright frame that beats with the words, a flash of light across it
        const up = smooth(on / 0.4) * smooth(((a.secs || 14) - on) / 1.2), beat = Math.abs(Math.sin(on * 4.2)), path = (q) => { x.beginPath(); q.forEach((c, i) => (i ? x.lineTo(...c) : x.moveTo(...c))); x.closePath(); }, reach = Math.min((150 + 40 * beat) * Math.sqrt(big), (P[1] - 4) / 1.5);      // faded out before the picture ends
        x.save();
        path(frame(0)); x.rect(W, 0, -W, H); x.clip("evenodd");
        for (let i = 0; i < 12; i++) { const w = (i / 12) * TAU + on * 0.35, g = x.createRadialGradient(...P, 30, ...P, reach * 1.5); g.addColorStop(0, `rgba(255,248,226,${0.5 * up})`); g.addColorStop(1, "rgba(255,248,226,0)"); x.fillStyle = g; x.beginPath(); x.moveTo(...P); x.arc(...P, reach * 1.5, w, w + 0.24); x.closePath(); x.fill(); }
        shine(x, "255,244,214", ...P, reach * 1.25, (0.6 + 0.4 * beat) * up);
        x.restore();
        x.save();
        path(frame(0)); x.clip(); x.fillStyle = `rgba(255,252,240,${(0.05 + 0.2 * beat) * up})`; x.fillRect(0, 0, W, H);
        const sweep = ((on % 1.9) / 0.9) * 2 - 1; if (sweep < 1.4) { const q = [[-9, 1], [9, 1], [1, -1], [-17, -1]].map(([d, v]) => this._on(pl, sweep * 42 + d, v * 32)); path(q); x.fillStyle = `rgba(255,255,255,${0.5 * up})`; x.fill(); }
        x.restore();
        path(frame(1.5)); x.lineJoin = "round"; x.strokeStyle = `rgba(255,250,232,${(0.55 + 0.45 * beat) * up})`; x.lineWidth = (2 + 2 * beat) * big; x.stroke();
        if (on < 1.4) for (let n = dt * 90; n > Math.random(); n--) { const w = rnd(0, TAU), s = rnd(120, 420); swarm.add({ x: P[0], y: P[1], vx: Math.cos(w) * s, vy: Math.sin(w) * s - 90, g: 260, spin: rnd(-6, 6), turn: rnd(0, 6), size: rnd(4, 7.5) * big, life: rnd(1.2, 2.4), color: pick(["#15161a", "#f7f6f1", "#c9ccd2"]), shape: "dot" }); }
        if (Math.random() < dt * 7) { const q = pick(frame(2)); swarm.add({ x: q[0], y: q[1], size: rnd(5, 9) * big, life: 0.7, spin: 1, color: "#fff", halo: "255,246,214" }); }
      }
      let live = swarm.draw(x, dt);
      x.lineCap = "round"; x.lineJoin = "round";
      for (const r of ribbons) {
        r.y += r.v * dt;
        if (r.y - r.l > H) continue;
        live = true;
        for (const [w, c] of [[r.w + 2.4, r.dark ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.4)"], [r.w, r.dark ? "#141519" : "#faf9f4"]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 18; i++) { const q = i / 18; x.lineTo(r.x + Math.sin(r.at + t * 2.4 - q * 9) * (12 + 22 * q), r.y - q * r.l); } x.stroke(); }
      }
      for (const b of balls) {
        const q = span(on, b.at, b.at + 2.3);
        if (!p || q <= 0 || q >= 1) continue;
        live = true;
        const s = 17 * big; x.save(); x.translate(lerp(b.from, b.to, q), b.base - 4 * b.high * q * (1 - q)); x.rotate(t * 9);
        x.fillStyle = "#b3301f"; x.strokeStyle = "#5e150d"; x.lineWidth = s * 0.09; x.beginPath(); x.ellipse(0, 0, s * 1.5, s, 0, 0, TAU); x.fill(); x.stroke();
        x.strokeStyle = "#fbf7ee"; x.lineWidth = s * 0.11; x.beginPath(); x.moveTo(-s * 0.62, -s * 0.42); x.lineTo(s * 0.62, -s * 0.42); for (const k of [-0.4, 0, 0.4]) { x.moveTo(k * s, -s * 0.62); x.lineTo(k * s, -s * 0.22); } x.stroke(); x.restore();
      }
      if (p && on < 6.5) {
        live = true;
        const size = clamp(W * 0.085, 60, 64 * big), k = smooth(on / 0.35) * smooth((6.5 - on) / 0.6), word = "GO PIES!", cx = clamp(P[0], size * 2.6, W - size * 2.6), cy = pl ? P[1] + 31 * Math.hypot(...pl.v) + size * 1.15 : P[1] + size * 0.3;      // under the picture
        x.save(); x.globalAlpha = k; x.font = `900 ${size}px Roboto, Arial, sans-serif`; x.textAlign = "left"; x.textBaseline = "middle"; x.lineJoin = "round";
        let u = cx - x.measureText(word).width / 2;
        [...word].forEach((c, i) => { const v = cy - Math.abs(Math.sin(on * 4.2 - i * 0.45)) * size * 0.34; x.lineWidth = size * 0.2; x.strokeStyle = i % 2 ? "#faf9f4" : "#131418"; x.strokeText(c, u, v); x.fillStyle = i % 2 ? "#131418" : "#faf9f4"; x.fillText(c, u, v); u += x.measureText(c).width; });
        x.restore();
      }
      return live || !!p;
    }, { name: "cheer" });
  }

  // The next event of a calendar is today
  _plays(id) { const s = this._st(id)?.attributes, t = s?.start_time && new Date(String(s.start_time).replace(" ", "T")); return !!t && t.toDateString() === new Date().toDateString(); }

  // A heater in the room itself: on or off, or its thermostat
  _askClimate(p) {
    const c = this._config.climate, name = c.name || "Heater", { s, on } = this._climate(), heat = list(s?.attributes.hvac_modes).find((m) => m !== "off") || "heat", to = on ? "off" : heat;
    if (GONE.includes(s?.state)) return this._toast(`${name} is offline`);
    this._menu(`${name}: ${this._climateText().replace(" → ", ", set to ").replace(" · ", ", ")}`, [["mdi:power", on ? "Turn it off" : "Turn it on", () => { this._wishFor(c.entity, { state: to }); this._call("climate", "set_hvac_mode", c.entity, { hvac_mode: to }); }], ["mdi:thermometer", "Set the temperature", () => this._more(c.entity)], ...this._noteHere(p, name)]);
  }

  // The remote control of a TV, over the room: what is on at the top, then what gets pressed most. Arrows and volume repeat while they are held, a finger can also swipe across the round field,
  // and on a PC the keyboard works: arrows, Enter, Backspace (back), Home, space (play or pause), + and -
  _remote(it) {
    const r = it.remote, d = this._dialog, name = it.name || "TV", tv = this._tvOf(it), say = () => this._watching(tv), on = () => ACTIVE.includes(this._st(it.entity)?.state);
    const send = (command, hold) => {
      this._haptic();
      const way = /^VOLUME/.test(command) ? list(r.volume).find((v) => { const s = this._st(v.entity || v); return s && ![...GONE, "off", "standby"].includes(s.state); }) : null;      // a player that turns the sound up and down itself, as long as it can be reached
      if (way?.entity) return this._call("remote", "send_command", way.entity, { command: way[command] });      // a remote of its own, with the names its keys have there
      if (way) return this._call("media_player", command.toLowerCase(), way, command === "VOLUME_MUTE" ? { is_volume_muted: !this._st(way).attributes.is_volume_muted } : {});
      if (!/^VOLUME/.test(command)) this._lookSoon(tv);
      return this._call("remote", "send_command", r.send, { command, ...(hold ? { hold_secs: hold } : {}) });
    };
    const key = (cls, icon, label, cmd, words = "") => `<button class="key ${cls}" type="button" title="${label}" aria-label="${label}" data-k="${cmd}"><ha-icon icon="${icon}"></ha-icon>${words ? `<span>${words}</span>` : ""}</button>`;
    d.className = "tv";
    d.innerHTML = `<div class="screen"><svg class="sign" viewBox="-80 -45 160 90" preserveAspectRatio="xMidYMid slice"></svg><img alt=""><div class="now"><img class="poster" alt=""><div><b></b><small></small></div></div><i></i><button class="key x" type="button" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button><div class="said" role="status"></div></div>
      <div class="keys"><button class="key power" type="button"><ha-icon icon="mdi:power"></ha-icon><span></span></button>${list(r.apps).map((a, i) => `<button class="key app" type="button" data-app="${i}" title="${esc(a.name)}" style="--c:${esc(a.color || "#5b6b86")}"><ha-icon icon="${esc(a.icon || "mdi:apps")}"></ha-icon><span>${esc(a.name)}</span></button>`).join("")}</div>
      <div class="field"><div class="col">${key("", "mdi:volume-plus", "Louder", "VOLUME_UP")}${key("", "mdi:volume-minus", "Quieter", "VOLUME_DOWN")}${key("", "mdi:volume-off", "Sound off or on", "VOLUME_MUTE")}</div>
        <div class="pad" tabindex="0" role="group" aria-label="Arrows and OK"><ha-icon icon="mdi:chevron-up"></ha-icon><ha-icon icon="mdi:chevron-right"></ha-icon><ha-icon icon="mdi:chevron-down"></ha-icon><ha-icon icon="mdi:chevron-left"></ha-icon><b>OK</b></div>
        <div class="col">${key("", "mdi:arrow-left", "Back", "BACK")}${key("", "mdi:home", "Home", "HOME")}${key("", "mdi:play-pause", "Play or pause", "MEDIA_PLAY_PAUSE")}</div></div>
      <div class="extras">${list(r.extras).map((e, i) => `<button class="key${e.hold ? " holds" : ""}" type="button" data-extra="${i}"><ha-icon icon="${esc(e.icon)}"></ha-icon><span>${esc(e.name)}</span>${e.hold ? `<small>${esc(e.hold.label)}</small>` : ""}</button>`).join("")}</div>`;
    const q = (s) => d.querySelector(s), adb = (command) => this._call("androidtv", "adb_command", r.screen, { command });
    let was;
    const show = () => {
      const w = say(), f = this._progress(tv);
      this._look(tv);
      d.classList.toggle("off", !on());
      q(".power span").textContent = on() ? "Off" : "On";
      q(".screen > i").style.width = `${(f || 0) * 100}%`;
      list(r.extras).forEach((e, i) => {
        const b = q(`[data-extra="${i}"]`), left = e.hold?.timer && this._left(e.hold.timer);
        if (e.entity) { const yes = this._st(e.entity)?.state === "on"; b.classList.toggle("on", yes); b.setAttribute("aria-pressed", yes); }
        if (e.hold?.timer) { b.classList.toggle("runs", !!left); b.querySelector("small").textContent = left ? `${left} left` : e.hold.label; }
      });
      if (was === (was = JSON.stringify([w, on()]))) return;
      const pic = q(".screen > img"), art = q(".poster"), head = !w ? (on() ? "On" : `${name} is off`) : w.title || (w.sign ? (w.plays ? "Playing" : w.rests ? "Paused" : "") : w.app);
      q(".sign").innerHTML = w?.sign ? signOf(w.sign) : "";
      pic.style.display = w?.url ? "" : "none"; if (w?.url) pic.src = w.url;
      art.style.display = w?.poster ? "" : "none"; if (w?.poster) art.src = w.poster;
      q(".now").classList.toggle("over", !!(w?.url || w?.sign)); q(".now").classList.toggle("bare", !!w?.sign); q(".now").style.display = head ? "" : "none";
      q(".now b").textContent = head; q(".now small").textContent = w?.title ? w.sub || w.app || "" : "";
      d.querySelectorAll(".app").forEach((b, i) => { const a = r.apps[i], here = !!w && (a.package === w.id || String(a.name).toLowerCase() === String(w.app).toLowerCase()); b.classList.toggle("here", here); b.toggleAttribute("aria-current", here); });
    };
    show();
    this._tiles.push(show);      // brought up to date like the list, as long as it is open
    const tick = setInterval(show, 1000), end = [];
    const over = () => { clearInterval(tick); stop(); this._tiles = this._tiles.filter((f) => f !== show); d.className = ""; for (const f of end) f(); };
    d.addEventListener("close", over, { once: true });
    // held: once, then again and again
    let again = 0;
    const stop = () => { clearTimeout(again); again = 0; }, repeat = (command) => { stop(); const next = () => { send(command); again = setTimeout(next, 170); }; send(command); again = setTimeout(next, 480); };
    for (const b of d.querySelectorAll("[data-k]")) {
      const k = b.dataset.k, more = /VOLUME_(UP|DOWN)/.test(k);
      b.addEventListener("pointerdown", (e) => { if (e.button > 0) return; if (more) repeat(k); });
      for (const n of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(n, stop);
      b.addEventListener("click", (e) => { if (!more || !e.detail) send(k); });
    }
    q(".x").addEventListener("click", () => d.close());
    q(".power").addEventListener("click", () => { const now = on(); this._haptic("medium"); this._wishFor(it.entity, { state: now ? "off" : "on" }, 9000); this._call("media_player", now ? "turn_off" : "turn_on", it.entity); });
    d.querySelectorAll("[data-app]").forEach((b) => b.addEventListener("click", async () => { const a = r.apps[b.dataset.app]; this._haptic(); if (!on()) { this._wishFor(it.entity, { state: "on" }, 9000); await this._call("media_player", "turn_on", it.entity); await new Promise((f) => setTimeout(f, 2500)); } if (a.key) send(a.key); else { adb(a.command); this._lookSoon(tv, 2500); } }));
    // how long to count down, over the lower half of the remote. While it runs it can also be stopped
    const ask = (h, down) => {
      q(".choose")?.remove();
      liftQuietly(down);
      const box = div("choose", d), left = this._left(h.timer), shut = () => { box.remove(); pad.focus({ preventScroll: true }); };
      box.innerHTML = `<p>${esc(h.title)}</p>${left ? `<button class="key stop" type="button"><span>Stop it</span></button>` : ""}<div>${list(h.minutes).map((m) => `<button class="key" type="button" data-min="${m}"><b>${m}</b><span>min</span></button>`).join("")}</div><button class="key no" type="button"><span>Not now</span></button>`;
      box.querySelector(".no").addEventListener("click", shut);
      box.querySelector(".stop")?.addEventListener("click", () => { shut(); this._haptic(); this._call("timer", "cancel", h.timer); this._toast("The countdown is off the TV"); });
      box.querySelectorAll("[data-min]").forEach((b) => b.addEventListener("click", () => { const m = +b.dataset.min; shut(); this._haptic("medium"); this._call("timer", "start", h.timer, { duration: `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00` }); this._toast(on() ? `Counting down ${m} minutes on ${name === "TV" ? "the TV" : name}` : `Counting down ${m} minutes. It shows once the TV is on`, 4000); }));
    };
    const does = (e, held, down) => {
      const h = e.hold;
      this._haptic(held ? "medium" : "light");
      if (held && h.timer) return ask(h, down);
      if (held) { if (!on()) return this._toast(h.off || `${name} is off. Switch it on first`, 4000); this._call("script", "turn_on", h.script); return h.said && this._toast(h.said, 4000); }
      if (e.command) { adb(e.command); return e.said && this._toast(e.said, 4000); }
      this._wishFor(e.entity, { state: this._st(e.entity)?.state === "on" ? "off" : "on" }); this._call("homeassistant", "toggle", e.entity);
    };
    d.querySelectorAll("[data-extra]").forEach((b) => {
      const e = r.extras[b.dataset.extra];
      let done = false, down = false, off;      // done: this press was a hold, so the click that ends it doesn't count
      const hold = () => { off?.(); if (done) return; done = true; does(e, true, down); };
      b.addEventListener("pointerdown", (ev) => { done = false; down = true; if (e.hold && !ev.button) off = after(550, hold); });
      for (const n of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(n, () => { down = false; off?.(); });
      b.addEventListener("contextmenu", (ev) => { ev.preventDefault(); if (e.hold) hold(); });      // on a PC the right button does the same
      b.addEventListener("click", (ev) => { if (!(ev.detail && done)) does(e); });
    });
    // the round field: a tap on one of its sides, in the middle, or a swipe
    const pad = q(".pad"), ARROW = ["RIGHT", "DOWN", "LEFT", "UP"], flash = (n) => { pad.dataset.on = n; clearTimeout(pad._t); pad._t = setTimeout(() => { delete pad.dataset.on; }, 160); };
    let p = null;
    const arrow = (dx, dy) => ARROW[(Math.round(Math.atan2(dy, dx) / (Math.PI / 2)) + 4) % 4];
    pad.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      e.preventDefault(); pad.focus({ preventScroll: true }); pad.setPointerCapture?.(e.pointerId);
      const b = pad.getBoundingClientRect(), x = e.clientX - b.x - b.width / 2, y = e.clientY - b.y - b.height / 2, ok = Math.hypot(x, y) < b.width * 0.2;
      p = { x: e.clientX, y: e.clientY, ok, dir: ok ? "CENTER" : arrow(x, y) };
      p.stop = after(ok ? 600 : 420, () => { p.held = true; flash(p.dir); if (ok) send("DPAD_CENTER", 0.6); else repeat(`DPAD_${p.dir}`); });      // holding OK opens the menu of what is chosen
    });
    pad.addEventListener("pointermove", (e) => {
      if (!p || p.held) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) < (p.swipe ? 38 : 24)) return;
      p.stop(); p.swipe = true; p.x = e.clientX; p.y = e.clientY;
      const a = arrow(dx, dy); flash(a); send(`DPAD_${a}`);
    });
    const up = (e) => { if (!p) return; const o = p; p = null; o.stop(); stop(); if (!o.held && !o.swipe && e.type === "pointerup") { flash(o.dir); send(`DPAD_${o.dir}`); } };
    for (const n of ["pointerup", "pointercancel"]) pad.addEventListener(n, up);
    const no = (e) => e.preventDefault();
    d.addEventListener("contextmenu", no); end.push(() => d.removeEventListener("contextmenu", no));
    const typed = (e) => {
      const k = { ArrowUp: "DPAD_UP", ArrowDown: "DPAD_DOWN", ArrowLeft: "DPAD_LEFT", ArrowRight: "DPAD_RIGHT", Enter: "DPAD_CENTER", Backspace: "BACK", Home: "HOME", " ": "MEDIA_PLAY_PAUSE", "+": "VOLUME_UP", "=": "VOLUME_UP", "-": "VOLUME_DOWN" }[e.key];
      e.stopPropagation();
      if (q(".choose")) { if (e.key === "Escape") { e.preventDefault(); q(".choose").remove(); } return; }
      if (!k || (["Enter", " "].includes(e.key) && e.composedPath()[0].tagName === "BUTTON")) return;
      e.preventDefault(); flash(k.replace("DPAD_", "")); send(k);
    };
    d.addEventListener("keydown", typed); end.push(() => d.removeEventListener("keydown", typed));
    const born = performance.now();
    d.onclick = (e) => { const b = d.getBoundingClientRect(); if (e.target === d && e.detail && performance.now() - born > 450 && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); };
    d.showModal();
    pad.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- a speaker: what plays, and with one tap music, a book, a few words or a sound
  // The stations and playlists of the Plex music library, as Home Assistant's own media browser knows them. Kept for ten minutes
  async _plexMusic(id, library = "Music") {
    if (shelf && Date.now() - shelf.at < 6e5) return shelf.list;
    const look = (o) => this._hass.callWS({ type: "media_player/browse_media", entity_id: id, media_content_type: o.media_content_type, media_content_id: o.media_content_id }).then((r) => list(r.children)), kind = (a, t) => a.filter((c) => c.media_content_type === t);
    let top = await look({ media_content_type: "plex", media_content_id: "" });
    if (!kind(top, "library").length) top = (await Promise.all(kind(top, "server").map(look))).flat();
    const music = kind(top, "library").find((c) => c.title === library), lists = kind(top, "playlists")[0], item = (what) => (c) => ({ what, title: c.title, type: c.media_content_type, id: c.media_content_id, pic: c.thumbnail });
    const stations = async () => { if (!music) return []; const hubs = await look({ ...music, media_content_id: `${music.media_content_id}/Recommended` }), found = await Promise.all(hubs.filter((h) => /station/i.test(h.title + h.media_content_id)).map(look)); return found.flat().filter((c) => c.media_content_type === "station").map(item("station")); };
    const [a, b] = await Promise.allSettled([stations(), lists ? look(lists) : []]);
    if (a.status === "rejected" && b.status === "rejected") throw a.reason;
    const all = [...(a.value || []), ...(b.value || []).filter((c) => c.can_play).map(item("playlist"))];
    if (a.value && b.value) shelf = { at: Date.now(), list: all };
    return all;
  }

  async _speaker(it) {
    let all_;
    try { all_ = await (booth ||= fetch(it.sound.from, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })); } catch { booth = null; return this._more(it.entity); }      // without its settings: Home Assistant's own window
    if (!cards.has(this) || this._dialog.open) return;
    const o = Object.fromEntries(Object.entries(all_).filter(([n]) => !list(it.sound.without).includes(n))), d = this._dialog, name = it.name && it.name !== "Speaker" ? it.name : this._config.title || this._st(it.entity)?.attributes.friendly_name || "Speaker", places = [{ entity: it.entity, name: "Here" }, ...list(o.also)], say = o.say, tongue = () => list(say?.languages).find((l) => l.code === memory.get("say language")) || list(say?.languages)[0];
    for (const x of [...places, ...list(o.books)]) if (!this._ids.includes(x.entity)) this._ids.push(x.entity);      // from now on their news counts as well
    let to = places[0], drags = 0, was;
    const k = (attrs, icon, text, small, cls = "") => `<button class="k ${cls}" type="button" ${attrs}>${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ""}${text ? `<span>${small == null ? esc(text) : `<b>${esc(text)}</b><small>${esc(small)}</small>`}</span>` : ""}</button>`;
    const own = () => { try { return JSON.parse(memory.get("said") || "[]").filter((t) => typeof t === "string").slice(0, 3); } catch { return []; } };
    d.className = "sp";
    d.innerHTML = `<div class="top"><div class="blur"></div><div class="art"><ha-icon icon="mdi:speaker"></ha-icon></div><div class="what"><b></b><small></small></div><button class="x" type="button" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button></div>
      <div class="body"><div class="line keys" hidden>${k('data-do="media_previous_track" title="Back" aria-label="Back"', "mdi:skip-previous")}${k('data-do="media_play_pause" title="Play or pause" aria-label="Play or pause"', "mdi:pause")}${k('data-do="media_next_track" title="Next" aria-label="Next"', "mdi:skip-next")}${k('data-do="turn_off" title="Stop" aria-label="Stop"', "mdi:stop")}</div>
        <div class="line loud">${k('data-vol="-1" title="Quieter" aria-label="Quieter"', "mdi:volume-minus")}<input type="range" min="0" max="100" step="1" aria-label="Volume">${k('data-vol="1" title="Louder" aria-label="Louder"', "mdi:volume-plus")}<output></output></div>
        ${places.length > 1 ? `<h4>Play it</h4><div class="chips where">${places.map((p, i) => k(`data-to="${i}"`, "", p.name)).join("")}</div>` : ""}
        ${list(o.books).length ? `<div class="book"><h4>Audiobook</h4><div class="two">${o.books.map((b, i) => k(`data-book="${i}"`, "mdi:book-play", `Continue ${b.name}'s`, "")).join("")}${k('data-books=""', "mdi:bookshelf", "Another book", null, "all")}</div><p class="none"></p></div>` : ""}
        ${list(o.music).length ? `<h4>Music</h4><div class="two music">${o.music.map((m, i) => k(`data-music="${i}"`, m.icon || "mdi:music", m.name)).join("")}${k('data-more=""', "mdi:playlist-music", "More from Plex", null, o.music.length % 2 ? "" : "all")}</div>` : ""}
        ${say ? `<div class="say"><h4>Say something</h4><div class="chips phrases"></div><form class="line"><input type="text" maxlength="250" placeholder="Type what it should say" aria-label="What it should say" enterkeyhint="send" autocomplete="off">${k('data-say="" title="Say it" aria-label="Say it"', "mdi:bullhorn", "", null, "go")}</form>${list(say.languages).length > 1 ? `<div class="chips lang">${say.languages.map((l, i) => k(`data-lang="${i}"`, "", l.name)).join("")}</div>` : ""}</div>` : ""}
        ${list(o.sounds).length ? `<h4>Sounds</h4><div class="chips">${o.sounds.map((s, i) => k(`data-sound="${i}"`, s.icon, s.name)).join("")}</div>` : ""}</div><div class="said" role="status"></div>`;
    const q = (s) => d.querySelector(s), all = (s, f) => d.querySelectorAll(s).forEach(f), st = () => this._st(to.entity), here = () => (to === places[0] ? name : to.name), range = q("input[type=range]"), input = q("input[type=text]");
    const gone = () => { if (!GONE.includes(st()?.state)) return false; this._toast(`${here()} is offline`); return true; };
    const play = (id, type, words) => { if (gone()) return; this._haptic("medium"); this._toast(words, 4000); return this._call("media_player", "play_media", to.entity, { media_content_id: id, media_content_type: type }); };
    const speak = (text) => {
      if (!text || gone()) return false;
      this._haptic("medium"); this._toast(`${here()} says: ${text}`, 4000);
      this._call(say.domain || "script", say.service || say.script, to.entity, { message: text, ...(tongue() ? { language: tongue().code } : {}) });
      return true;
    };
    const phrases = () => { const box = q(".phrases"); if (!box) return; const t = [...own(), ...list(say.phrases)]; box.innerHTML = [...new Set(t)].map((x) => k("", "", x)).join(""); box.querySelectorAll(".k").forEach((b) => b.addEventListener("click", () => speak(b.textContent))); };
    const book = (b, x) => { if (gone()) return; this._haptic("medium"); this._toast(`Fetching ${x.title}…`, 6000); this._call(o.book.domain, o.book.service, to.entity, { reader: b.reader, item: x.id }); };
    // everything else, over the window: [{title, small, pic, icon, tap}]
    const more = (title, get) => {
      const box = div("more-list", d, `<header>${k('title="Back" aria-label="Back"', "mdi:arrow-left")}<span>${esc(title)}</span></header><div><p>Loading…</p></div>`), into = box.lastChild;
      box.querySelector(".k").addEventListener("click", () => box.remove());
      Promise.resolve().then(get).then((rows) => {
        into.innerHTML = rows.length ? rows.map((r) => `<button class="k" type="button"><i>${r.pic ? "" : `<ha-icon icon="${esc(r.icon)}"></ha-icon>`}</i><span>${esc(r.title)}</span></button>`).join("") : "<p>Nothing found</p>";
        into.querySelectorAll(".k").forEach((b, i) => { if (rows[i].pic) b.firstChild.style.backgroundImage = `url(${JSON.stringify(rows[i].pic)})`; b.addEventListener("click", () => { box.remove(); rows[i].tap(); }); });
      }).catch((e) => { into.innerHTML = `<p>Plex doesn't answer: ${esc(e?.message || e)}</p>`; });
    };
    const show = () => {
      const s = st(), a = s?.attributes || {}, plays = ["playing", "paused", "buffering"].includes(s?.state);
      if (!drags) { const v = a.volume_level; range.value = v == null ? 0 : Math.round(v * 100); q("output").textContent = v == null ? "–" : `${range.value}%`; range.style.opacity = v == null ? 0.45 : ""; }
      list(o.books).forEach((b, i) => { const e = q(`[data-book="${i}"]`), x = list(this._st(b.entity)?.attributes.books); e.hidden = !x.length; if (x.length) e.querySelector("small").textContent = [x[0].title, x[0].left].filter(Boolean).join(" · "); });
      const box = q(".book"); if (box) { const idle = o.books.filter((b) => Array.isArray(this._st(b.entity)?.attributes.books) && !this._st(b.entity).attributes.books.length), some = box.querySelector("[data-book]:not([hidden])"), note = q(".book .none"); box.hidden = !some && !idle.length; note.hidden = !!some || !idle.length; note.textContent = idle.length ? `No book started yet by ${idle.map((b) => b.name).join(" or ")}. Start one once in Audiobookshelf, then it goes on from here.` : ""; const seen = box.querySelectorAll("[data-book]:not([hidden])"); seen.forEach((e) => e.classList.toggle("all", seen.length === 1)); q("[data-books]").hidden = !o.books.some((b) => list(this._st(b.entity)?.attributes.books).length > 1); }
      if (was === (was = JSON.stringify([to.entity, s?.state, a.media_title, a.media_artist, a.media_album_name, a.app_name, a.entity_picture]))) return;
      const pic = plays && a.entity_picture ? `url(${JSON.stringify(a.entity_picture)})` : "";
      d.classList.toggle("plays", !!pic); q(".blur").style.backgroundImage = pic; q(".art").style.backgroundImage = pic; q(".art ha-icon").style.display = pic ? "none" : "";
      q(".what b").textContent = plays ? a.media_title || a.app_name || "Playing" : here();
      q(".what small").textContent = plays ? [a.media_artist || a.media_album_name, here()].filter(Boolean).join(" · ") : GONE.includes(s?.state) ? "Offline" : "Nothing playing";
      q(".keys").hidden = !plays; q('[data-do="media_play_pause"] ha-icon').setAttribute("icon", s?.state === "paused" ? "mdi:play" : "mdi:pause");
      all("[data-to]", (b, i) => { const on = places[i] === to; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    };
    const langs = () => all("[data-lang]", (b, i) => { const on = say.languages[i] === tongue(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    show(); phrases(); langs();
    this._tiles.push(show);      // brought up to date like the list, as long as it is open
    const typed = (e) => { e.stopPropagation(); if (e.key === "Escape" && q(".more-list")) { e.preventDefault(); q(".more-list").remove(); } };      // letters are no shortcuts of Home Assistant here
    d.addEventListener("keydown", typed);
    d.addEventListener("close", () => { clearTimeout(drags); this._tiles = this._tiles.filter((f) => f !== show); d.removeEventListener("keydown", typed); d.className = ""; }, { once: true });
    q(".x").addEventListener("click", () => d.close());
    all("[data-do]", (b) => b.addEventListener("click", () => { this._haptic(); this._call("media_player", b.dataset.do, to.entity); }));
    const loud = (v) => { v = clamp(Math.round(v), 0, 100); range.value = v; q("output").textContent = `${v}%`; clearTimeout(drags); drags = setTimeout(() => { drags = 0; show(); }, 2500); return v; }, set = (v) => { if (!gone()) this._call("media_player", "volume_set", to.entity, { volume_level: loud(v) / 100 }); };
    range.addEventListener("input", () => loud(+range.value)); range.addEventListener("change", () => set(+range.value));
    all("[data-vol]", (b) => b.addEventListener("click", () => { this._haptic(); if (!drags && st()?.attributes.volume_level == null) { if (!gone()) this._call("media_player", b.dataset.vol > 0 ? "volume_up" : "volume_down", to.entity); } else set(+range.value + b.dataset.vol * 5); }));
    all("[data-to]", (b, i) => b.addEventListener("click", () => { to = places[i]; clearTimeout(drags); drags = 0; this._haptic(); show(); }));
    all("[data-music]", (b, i) => b.addEventListener("click", async () => {
      const m = o.music[i], words = `${m.name} on ${here()}`;
      if (m.id) return play(m.id, m.type || "music", words);
      if (m.title) return play(`plex://${JSON.stringify({ playlist_name: m.title, ...(m.shuffle ? { shuffle: 1 } : {}) })}`, "playlist", words);
      if (gone()) return;
      this._toast("Asking Plex…", 8000);
      try { const s = (await this._plexMusic(it.entity, o.library)).find((x) => x.what === "station" && x.title.toLowerCase() === m.station.toLowerCase()); if (s) play(s.id, s.type, words); else this._toast(`Plex has no station called ${m.station}`, 4000); } catch (e) { this._toast(`Plex doesn't answer: ${e?.message || e}`, 4000); }
    }));
    q("[data-more]")?.addEventListener("click", () => more("From Plex", async () => (await this._plexMusic(it.entity, o.library)).map((x) => ({ title: x.title, pic: x.pic, icon: x.what === "station" ? "mdi:radio" : "mdi:playlist-music", tap: () => play(x.id, x.type, `${x.title} on ${here()}`) }))));
    all("[data-book]", (b, i) => { const r = o.books[i], books = () => list(this._st(r.entity)?.attributes.books); b.addEventListener("click", () => { const x = books(); if (x.length) book(r, x[0]); }); });
    q("[data-books]")?.addEventListener("click", () => more("Books in progress", () => o.books.flatMap((r) => list(this._st(r.entity)?.attributes.books).map((x) => ({ title: `${r.name}: ${[x.title, x.left].filter(Boolean).join(" · ")}`, icon: "mdi:book-open-variant", tap: () => book(r, x) })))));
    all("[data-sound]", (b, i) => b.addEventListener("click", () => play(o.sounds[i].url, "music", `${o.sounds[i].name} on ${here()}`)));
    all("[data-lang]", (b, i) => b.addEventListener("click", () => { memory.set("say language", say.languages[i].code); this._haptic(); langs(); }));
    q("form")?.addEventListener("submit", (e) => { e.preventDefault(); });
    const send = () => { const t = input.value.trim(); if (!speak(t)) return; memory.set("said", JSON.stringify([t, ...own().filter((x) => x !== t)].slice(0, 3))); input.value = ""; input.blur(); phrases(); };
    q("[data-say]")?.addEventListener("click", send); input?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    this._opened = performance.now();
    d.onclick = (e) => { const b = d.getBoundingClientRect(); if (e.target === d && e.detail && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); };
    d.showModal();
  }

  // A window of its own for one thing of the house (the car, the air), put together from the settings file that several pages share.
  // {title, entity, words, film: {src, poster, away, charge} | map: {src, ratio, spots: [{entity, name, at}]} | board: {src, size, led, wires: [{entity, d, color}]}, sections: [{title, fold, tiles | toggles | choose | numbers | air | valves | rain | recent}]}
  async _about(it, seen) {
    let all_;
    try { all_ = await (panels ||= fetch(it.panel.from, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })); } catch { panels = null; }
    const p = all_?.[it.panel.name], first = list(it.entity)[0];
    if (!p) return this._more(first);      // without its settings: Home Assistant's own window
    if (!cards.has(this) || this._dialog.open) return;
    if (p.who) return this._whoIs(p, seen);
    const d = this._dialog, still = matchMedia("(prefers-reduced-motion: reduce)").matches, upd = [], ids = new Set([p.entity]), st = (id) => { ids.add(id); return this._st(id); }, gone = (id) => GONE.includes(st(id)?.state);
    const word = (x, s) => (GONE.includes(s?.state) ? "–" : x.words?.[s.state] ?? this._words(x.below && parseFloat(s.state) < 0 ? { ...s, state: String(-s.state) } : s));
    d.className = "sp pn";
    d.innerHTML = `${p.film ? `<div class="hero film"><video muted loop playsinline preload="auto" poster="${esc(p.film.poster)}" src="${esc(p.film.src)}"></video><div class="glow"></div></div>` : p.map ? `<div class="hero map" style="--r:${+p.map.ratio || 1.5}"><img alt="" draggable="false" src="${esc(p.map.src)}"></div>` : p.board ? `<div class="hero board"><svg viewBox="0 0 ${p.board.size.map(Number).join(" ")}" aria-hidden="true"><image href="${esc(p.board.src)}" width="${+p.board.size[0]}" height="${+p.board.size[1]}"></image><circle class="led" cx="${+p.board.led[0]}" cy="${+p.board.led[1]}" r="34"></circle>${list(p.board.wires).map((w) => `<g class="wire" style="--c:${esc(w.color)}"><path class="aura" d="${esc(w.d)}"></path><path class="core" d="${esc(w.d)}"></path><path class="drops" d="${esc(w.d)}"></path></g>`).join("")}</svg></div>` : p.dance ? `<div class="hero dance"><img alt="" draggable="false" src="${esc(p.dance.src)}"><canvas aria-hidden="true"></canvas></div>` : ""}<div class="what head"><b>${esc(p.title)}</b><small></small></div><button class="x" type="button" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button><div class="body"></div><div class="said" role="status"></div>`;
    const q = (s) => d.querySelector(s), body = q(".body"), hero = q(".hero"), film = q("video");
    upd.push(() => { q(".what small").textContent = p.chip ? ((c) => c?.head || c?.long || "")(this._chip(p.chip)) : word(p, st(p.entity)); });
    for (const id of p.chip ? [p.chip.entity, ...list(p.chip.zones)] : []) ids.add(id);
    const leave = (id) => { d.close(); this._more(id); };
    list(p.board?.wires).forEach((w, i) => { const g = d.querySelectorAll(".wire")[i]; upd.push(() => g.classList.toggle("on", st(w.entity)?.state === "on")); });
    let clock;      // what counts down is written anew every second
    for (const s of list(p.map?.spots)) {
      const b = document.createElement("button"); b.type = "button"; b.className = "spot"; b.style.left = `${s.at[0] * 100}%`; b.style.top = `${s.at[1] * 100}%`; hero.appendChild(b);
      b.addEventListener("click", () => { this._haptic(); leave(s.entity); });
      upd.push(() => { const e = st(s.entity), t = e?.attributes.current_temperature, on = !GONE.includes(e?.state) && e.state !== "off"; b.classList.toggle("on", on); b.innerHTML = `<b>${t == null ? "–" : `${Math.round(t * 10) / 10}°`}</b><small>${esc(s.name)}</small>`; b.style.setProperty("--t", t == null ? "#888" : `hsl(${Math.round(clamp(205 - (t - 15) * 14.5, 8, 205))} 80% 60%)`); b.setAttribute("aria-label", `${s.name}: ${t == null ? "no reading" : `${t}°`}, air ${on ? "on" : "off"}`); });
    }
    const flip = (x, on) => { this._wishFor(x.entity, { state: on ? "on" : "off" }); return this._call("homeassistant", on ? "turn_on" : "turn_off", x.entity); };
    // − 21.5° + : several taps are sent as one
    const stepper = (row, get, lim, send, show) => {
      let now = null, t;
      const out = row.querySelector("output"), keys = row.querySelectorAll(".k"), paint = () => { const v = now ?? get(), [lo, hi] = lim(); out.textContent = v == null || isNaN(v) ? "–" : show(v); const off = v == null || isNaN(v) || row.classList.contains("off"); keys[0].disabled = off || v <= lo; keys[1].disabled = off || v >= hi; };
      keys.forEach((k, i) => k.addEventListener("click", () => { const [lo, hi, step] = lim(), v = now ?? get(); this._haptic(); now = clamp(Math.round((v + (i ? step : -step)) * 100) / 100, lo, hi); paint(); clearTimeout(t); const go = () => { const n = now; t = 0; send(n); now = null; paint(); }; t = setTimeout(go, 700); d.addEventListener("close", () => { if (t) { clearTimeout(t); go(); } }, { once: true }); }));
      upd.push(paint);
    };
    const num = (icon, name, sub) => `${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ""}<span>${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</span><button class="k" type="button" title="Less" aria-label="${esc(name)}: less"><ha-icon icon="mdi:minus"></ha-icon></button><output></output><button class="k" type="button" title="More" aria-label="${esc(name)}: more"><ha-icon icon="mdi:plus"></ha-icon></button>`;
    const pick = (box, options, now, tap) => { for (const [v, words, icon] of options) { const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.innerHTML = `${icon ? `<ha-icon icon="${esc(icon)}"></ha-icon>` : ""}<span>${esc(words)}</span>`; box.appendChild(b); b.addEventListener("click", () => { this._haptic(); tap(v); }); upd.push(() => { const on = now() === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); } };
    for (const s of list(p.sections)) {
      const box = s.fold ? body.appendChild(document.createElement("details")) : body;
      if (s.title) { const h = document.createElement(s.fold ? "summary" : "h4"); h.textContent = s.title; box.appendChild(h); }
      if (s.tiles) {
        const g = div("tiles", box);
        for (const x of s.tiles) { const e = div("", g, `<small><ha-icon icon="${esc(x.icon)}"></ha-icon><span></span></small><b></b>`); upd.push(() => { const v = st(x.entity); e.querySelector("span").textContent = x.below && parseFloat(v?.state) < 0 ? x.below : x.name; e.querySelector("b").textContent = word(x, v); }); }
      }
      if (s.toggles) {
        const g = div("rows", box);
        for (const x of s.toggles) {
          const b = document.createElement("button"); b.type = "button"; b.className = "row"; b.setAttribute("role", "switch"); g.appendChild(b);
          b.innerHTML = `<ha-icon icon="${esc(x.icon)}"></ha-icon><span>${esc(x.name)}<small></small></span><i></i>`;
          b.addEventListener("click", () => { if (gone(x.entity)) return this._toast(`${x.name} is offline`); this._haptic(); flip(x, st(x.entity).state !== "on"); });
          upd.push(() => { const v = st(x.entity)?.state; b.setAttribute("aria-checked", v === "on"); b.classList.toggle("gone", gone(x.entity)); b.querySelector("small").textContent = gone(x.entity) ? "Offline" : list(x.sub)[v === "on" || !x.sub?.[1] ? 0 : 1] || ""; });
        }
      }
      if (s.choose) { const x = s.choose, n = list(st(x.entity)?.attributes.options).length, c = div(`chips${n === 5 || n === 6 ? " six" : ""}`, box); pick(c, list(st(x.entity)?.attributes.options).map((o) => [o, x.words?.[o] || o]), () => st(x.entity)?.state, (o) => { this._wishFor(x.entity, { state: o }); this._call("input_select", "select_option", x.entity, { option: o }); }); }
      if (s.acts) {      // buttons that start something: {name, icon, script, said, while: an entity that has to be on}
        const g = div("acts", box);
        for (const x of s.acts) {
          const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.innerHTML = `<ha-icon icon="${esc(x.icon)}"></ha-icon><span>${esc(x.name)}</span>`; g.appendChild(b);
          b.addEventListener("click", () => { this._haptic("medium"); this._call("script", "turn_on", x.script); if (x.said) this._toast(x.said); });
          if (x.while) upd.push(() => { b.disabled = st(x.while)?.state !== "on"; });
        }
      }
      if (s.numbers) {
        const g = div("rows", box);
        for (const x of s.numbers) stepper(div("row num", g, num(x.icon, x.name, x.sub)), () => parseFloat(st(x.entity)?.state), () => { const a = st(x.entity)?.attributes || {}; return [a.min ?? 0, a.max ?? 100, a.step || 1]; }, (v) => { this._wishFor(x.entity, { state: String(v) }); this._call("input_number", "set_value", x.entity, { value: v }); }, (v) => this._words({ state: String(v), attributes: st(x.entity)?.attributes || {} }));
      }
      if (s.air) {
        const x = s.air, a = () => st(x.entity)?.attributes || {}, mode = () => st(x.entity)?.state, c = div("chips", box), row = div("row num air", box, num("mdi:thermometer", "Set to"));
        pick(c, x.modes, mode, (m) => { if (gone(x.entity)) return this._toast("The air conditioner is offline"); this._wishFor(x.entity, { state: m }); this._call("climate", "set_hvac_mode", x.entity, { hvac_mode: m }); });
        upd.push(() => row.classList.toggle("off", ["off", "fan_only", ...GONE].includes(mode())));
        stepper(row, () => a().temperature, () => [a().min_temp ?? 15, a().max_temp ?? 30, a().target_temp_step || 0.5], (v) => { this._wishFor(x.entity, { attributes: { temperature: v } }); this._call("climate", "set_temperature", x.entity, { temperature: v }); }, (v) => `${v}°`);
      }
      if (s.valves) {      // one tap and the water runs, for as long as the number below says
        const x = s.valves, g = div("rows", box), say = (v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`, mins = div("row num", box, num("mdi:timer-outline", x.minutes.name || "For how long")), time = () => parseFloat(mins.querySelector("output").textContent);
        for (const v of x.of) {
          const r = div("row valve", g, `<ha-icon icon="${esc(v.icon)}"></ha-icon><span>${esc(v.name)}<small></small></span><button class="k" type="button"><ha-icon></ha-icon><span></span></button><em></em>`), b = r.querySelector(".k");
          let asked = 0;      // the valve has been told, but the controller hasn't answered yet
          r.style.setProperty("--c", v.color || "#7cc8ff");
          b.addEventListener("click", () => {
            if (gone(v.entity)) return this._toast(`${v.name}: offline`);
            const on = st(v.entity).state === "on", n = time();
            if (!on && !(n > 0)) return;
            this._haptic("medium"); asked = Date.now();
            this._wishFor(v.entity, { state: on ? "off" : "on" }, 12000);
            this._call("opensprinkler", on ? "stop" : "run", v.entity, on ? {} : { run_seconds: Math.round(n * 60) });
            this._toast(on ? `${v.name}: off` : `${v.name}: ${n} min`);
          });
          const write = () => {
            const on = st(v.entity)?.state === "on", a = st(v.status)?.attributes || {}, n = this._pours(v), all = a.start_time && a.end_time ? (new Date(a.end_time) - new Date(a.start_time)) / 1000 : 0, waits = st(v.status)?.state === "waiting";
            r.classList.toggle("on", on); r.classList.toggle("gone", gone(v.entity));
            r.querySelector("small").textContent = gone(v.entity) ? "Offline" : waits ? "Waits for its turn" : on ? (n ? `${say(n)} left` : Date.now() - asked < 12000 ? "Starting…" : "On") : v.sub || "Off";
            r.querySelector("em").style.width = on && n && all > 0 ? `${clamp(n / all, 0, 1) * 100}%` : "0";
            if (b.dataset.on !== String(on)) { b.dataset.on = on; b.querySelector("ha-icon").setAttribute("icon", on ? "mdi:stop" : "mdi:play"); b.querySelector("span").textContent = on ? "Stop" : "Start"; b.setAttribute("aria-label", `${v.name}: ${on ? "stop" : "start"}`); }
          };
          upd.push(write); st(v.status);
        }
        const lim = () => { const a = st(x.minutes.entity)?.attributes || {}; return [a.min ?? 1, a.max ?? 30, a.step || 1]; };
        stepper(mins, () => parseFloat(st(x.minutes.entity)?.state), lim, (v) => { this._wishFor(x.minutes.entity, { state: String(v) }); this._call("input_number", "set_value", x.minutes.entity, { value: v }); }, (v) => `${v} min`);
        const fast = div("chips", box);
        pick(fast, list(x.minutes.fast).map((n) => [n, `${n} min`]), () => parseFloat(st(x.minutes.entity)?.state), (n) => { this._wishFor(x.minutes.entity, { state: String(n) }); this._call("input_number", "set_value", x.minutes.entity, { value: n }); });
        clock = true;
      }
      if (s.rain) {      // what falls by itself: the drop fills up with the chance
        const g = div("rain", box);
        const x = s.rain, fell = x.fell && div("", g, `<small></small><ha-icon icon="mdi:weather-pouring"></ha-icon><b></b><small></small>`);
        if (fell) upd.push(() => { const v = st(x.fell); fell.children[0].textContent = x.since || "So far"; fell.children[2].textContent = GONE.includes(v?.state) ? "–" : this._words(v); fell.children[3].textContent = "fell"; });
        for (const y of x.days) {
          const e = div("", g, `<small></small><i><ha-icon icon="mdi:water"></ha-icon><ha-icon icon="mdi:water"></ha-icon></i><b></b><small></small>`);
          upd.push(() => {
            const c = st(y.chance), n = parseFloat(c?.state), at = c?.attributes.date && new Date(c.attributes.date), mm = st(y.amount)?.state, day = at && Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
            e.children[0].textContent = !at ? "" : day === 0 ? "Today" : at.toLocaleDateString([], { weekday: "short" });
            e.style.setProperty("--k", `${isNaN(n) ? 0 : n}%`);
            e.children[2].textContent = isNaN(n) ? "–" : `${Math.round(n)}%`;
            e.children[3].textContent = GONE.includes(mm) || mm == null ? "" : mm === "0" ? "dry" : `${mm.replace(/\s*-\s*/, "–")} mm`;
          });
        }
      }
      if (s.recent) this._past(div("past", box, "<p>Looking back…</p>"), s.recent, upd, st);
    }
    if (film) {
      upd.push(() => { const v = st(p.entity)?.state; hero.classList.toggle("away", list(p.film.away).includes(v)); hero.classList.toggle("charge", list(p.film.charge).includes(v)); });
      const play = () => { if (!still) film.play()?.catch(() => {}); };
      let from = null;
      hero.addEventListener("pointerdown", (e) => { if (e.button || !film.duration) return; from = [e.clientX, film.currentTime]; film.pause(); try { hero.setPointerCapture(e.pointerId); } catch {} });
      hero.addEventListener("pointermove", (e) => { if (!from || film.seeking) return; const n = film.duration; film.currentTime = (((from[1] + ((e.clientX - from[0]) / hero.clientWidth) * n * 0.6) % n) + n) % n; });      // the car turns with the finger
      for (const n of ["pointerup", "pointercancel"]) hero.addEventListener(n, () => { if (from) { from = null; play(); } });
      film.muted = true; play();
    }
    if (p.dance) this._dance(p, hero, upd, st, still);
    const show = () => upd.forEach((f) => f());
    show();
    for (const id of ids) if (id && !this._ids.includes(id)) this._ids.push(id);      // from now on their news counts as well
    this._tiles.push(show);
    const every = clock && setInterval(show, 1000);
    d.addEventListener("close", () => { clearInterval(every); this._tiles = this._tiles.filter((f) => f !== show); if (film) { film.pause(); film.removeAttribute("src"); film.load(); } d.className = ""; }, { once: true });
    q(".x").addEventListener("click", () => d.close());
    this._opened = performance.now();
    d.onclick = (e) => { const b = d.getBoundingClientRect(); if (e.target === d && e.detail && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); };
    d.showModal();
  }

  // The party's lights over the picture of the floor: a lamp for every room, in the chosen colours, and the specks of a mirror ball
  _dance(p, hero, upd, st, still) {
    const c = hero.querySelector("canvas"), x = c.getContext("2d"), lamps = list(p.dance.at), hues = { Fire: [4, 46], Ocean: [165, 235], Space: [225, 325] }, on = () => st(p.entity)?.state === "on";
    let asked = false, before = 0;
    const draw = (now) => {
      asked = false;
      if (!c.isConnected || !this._dialog.open || !on()) return;
      if (now - before >= 33) {
        before = now;
        const w = (c.width = Math.round(hero.clientWidth * Math.min(2, devicePixelRatio || 1))), h = (c.height = Math.round(w / 1.9)), t = now / 1000, look = st(p.dance.look)?.state, span = hues[look];
        // the picture is wider than the hero shows: the same cut as object-fit: cover at 50% 40%
        const high = w / p.dance.ratio, up = (h - high) * 0.4;
        lamps.forEach(([u, v, r = 0.17], i) => {
          const k = look === "Colour dance" ? (Math.floor(t / 1.4 + i * 0.37) * 77 + i * 53) % 360 : span ? span[0] + (span[1] - span[0]) * (0.5 + 0.5 * Math.sin(t * (look === "Fire" ? 5 : 0.9) + i * 2.1)) : (t * 46 + i * 41) % 360, beat = look === "Fire" ? 0.75 + 0.25 * Math.sin(t * 11 + i * 4) : 0.82 + 0.18 * Math.sin(t * 4.2 + i), X = u * w, Y = up + v * high, R = r * w, g = x.createRadialGradient(X, Y, 0, X, Y, R);
          g.addColorStop(0, `hsla(${k}, 100%, 62%, ${0.95 * beat})`); g.addColorStop(0.4, `hsla(${k}, 100%, 50%, ${0.5 * beat})`); g.addColorStop(1, `hsla(${k}, 100%, 45%, 0)`);
          x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.beginPath(); x.ellipse(X, Y, R, R * 0.66, 0, 0, TAU); x.fill();
        });
        for (let i = 0; i < 46; i++) { const a = i * 2.4 + t * 0.32, r = 0.1 + ((i * 0.618) % 1) * 0.46, X = (0.52 + Math.cos(a) * r) * w, Y = (0.5 + Math.sin(a) * r * 0.8) * h; x.fillStyle = `rgba(255,255,255,${0.28 + 0.5 * Math.abs(Math.sin(t * 1.9 + i * 1.7))})`; x.beginPath(); x.ellipse(X, Y, w * 0.0052, w * 0.0036, a, 0, TAU); x.fill(); }
      }
      if (!still) next();
    };
    const next = () => { if (!asked) { asked = true; requestAnimationFrame(draw); } };
    upd.push(() => { hero.classList.toggle("on", on()); st(p.dance.look); next(); });
  }

  // ---------------------------------------------------------------- who is it
  // The last people the camera saw. It follows one of them; a tap on one or more faces and on the button says who it was and whether they came or left
  async _whoIs(p, seen) {
    const d = this._dialog, w = p.who, still = matchMedia("(prefers-reduced-motion: reduce)").matches, cam = w.camera, name = (id) => this._st(id)?.attributes.friendly_name || id.slice(7), own = list(w.phones), clock = (s) => new Date(s * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const ago = (s) => { const m = Math.round(Date.now() / 6e4 - s / 60), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(s * 1000).setHours(0, 0, 0, 0)) / 864e5); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : days < 1 ? `at ${clock(s)}` : `${days === 1 ? "yesterday" : new Date(s * 1000).toLocaleDateString([], { weekday: "long" })} at ${clock(s)}`; };
    d.className = "sp pn who-cam";
    d.innerHTML = `<div class="hero cam"><img alt="" hidden><video muted playsinline preload="auto"></video><div class="shade"></div><p></p></div><div class="what head"><b>${esc(p.title)}</b><small></small></div><button class="x" type="button" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button><div class="body"><div class="seen"></div><div class="chips way"></div><div class="faces"></div><div class="line"><input type="text" maxlength="40" autocomplete="off" placeholder="Somebody new? Type the name" aria-label="Name of somebody new"></div></div><div class="foot"><button class="k go" type="button" disabled>Tap who it is</button></div><div class="said" role="status"></div>`;
    const q = (s) => d.querySelector(s), hero = q(".cam"), v = q("video"), pic = q(".cam img"), note = q(".cam p"), go = q(".go"), fresh = q("input"), picked = new Set();
    let events = [], at = null, way = "home", tries = 0, timer = 0, frame = 0, wide = false, eye = null;
    const base = (e) => `${w.base || "/api/frigate/notifications/"}${e.id}/`;

    // --- the film: as large as the one who walks through it. The path says where they were and when; the clip starts a moment before it
    const follow = () => {
      frame = d.open ? requestAnimationFrame(follow) : 0;
      if (!at || !v.videoWidth) return;
      const path = list(at.data?.path_data), box = at.data?.box, t = at.start_time + v.currentTime - 0.6;
      let to = { s: 1, x: 0.5, y: 0.5 };
      if (!wide && path.length && box) {
        const i = path.findIndex((e) => e[1] > t), a = path[i < 0 ? path.length - 1 : Math.max(0, i - 1)], b = path[i < 0 ? path.length - 1 : i], k = b[1] > a[1] ? clamp((t - a[1]) / (b[1] - a[1]), 0, 1) : 0, x = a[0][0] + (b[0][0] - a[0][0]) * k, y = a[0][1] + (b[0][1] - a[0][1]) * k;
        const tall = clamp((box[3] * (0.25 + y)) / (0.25 + box[1] + box[3]), 0.1, 0.9);      // further away is higher up in the picture, and smaller
        to = { s: clamp(0.72 / tall, 1, 3.4), x, y: y - tall / 2 };
        if (v.currentTime > path.at(-1)[1] - at.start_time + 2 && v.duration - v.currentTime > 0.5) v.currentTime = 0;      // nobody there any more: again
      }
      eye = eye && !still ? Object.fromEntries(["s", "x", "y"].map((n) => [n, eye[n] + (to[n] - eye[n]) * 0.09])) : to;
      const off = (c) => clamp(0.5 - c * eye.s, 1 - eye.s, 0);
      v.style.transform = `translate(${off(eye.x) * 100}%, ${off(eye.y) * 100}%) scale(${eye.s})`;
    };
    const load = () => { if (!d.open || !at) return; v.src = `${base(at)}clip.mp4${tries ? `?try=${tries}` : ""}`; v.play()?.catch(() => {}); };
    v.loop = true; v.muted = true;
    v.addEventListener("loadeddata", () => { v.classList.add("in"); note.textContent = ""; });
    v.addEventListener("error", () => { if (!v.getAttribute("src")) return; note.textContent = ++tries > 10 ? "The film isn't there (any more)" : "The film is still being made…"; if (tries <= 10) timer = setTimeout(load, 4000); });
    hero.addEventListener("click", () => { wide = !wide; hero.classList.toggle("wide", wide); });
    pic.addEventListener("error", () => { pic.hidden = true; });

    // Whether somebody came or left: towards the front door is to the right in this picture
    const guess = (e) => { const path = list(e.data?.path_data), dx = path.length > 1 ? path.at(-1)[0][0] - path[0][0][0] : 0; return dx < -0.12 ? "not_home" : "home"; };
    const choose = (e) => {
      at = e; tries = 0; clearTimeout(timer); eye = null; picked.clear(); fresh.value = ""; way = guess(e);
      v.classList.remove("in"); v.removeAttribute("src"); note.textContent = "";
      pic.hidden = false; pic.src = `${base(e)}thumbnail.jpg`;
      load(); write();
    };
    const row = q(".seen");
    const strip = () => {
      row.replaceChildren(...events.map((e) => {
        const b = document.createElement("button"), who = Array.isArray(e.sub_label) ? e.sub_label[0] : e.sub_label;
        b.type = "button"; b.classList.toggle("on", e === at); b.setAttribute("aria-pressed", e === at); b.setAttribute("aria-label", `${who || "Somebody"}, ${ago(e.start_time)}`);
        b.innerHTML = `<i style="background-image:url('${esc(`${base(e)}thumbnail.jpg`)}')"></i>${who ? `<b>${esc(who)}</b>` : ""}${esc(ago(e.start_time).replace(" at ", " "))}`;
        b.addEventListener("click", () => { this._haptic(); choose(e); strip(); });
        return b;
      }));
    };
    const ways = [["home", "Arrived", "mdi:home-import-outline"], ["not_home", "Left", "mdi:home-export-outline"], ["", "Only the name", "mdi:tag-outline"]].map(([k, text, icon]) => { const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.innerHTML = `<ha-icon icon="${icon}"></ha-icon><span>${text}</span>`; b.addEventListener("click", () => { this._haptic(); way = k; write(); }); q(".way").appendChild(b); return [k, b]; });
    const names = () => { const n = fresh.value.trim().replace(/\s+/g, " "); return [...[...picked].map(name), ...(n ? [n] : [])]; }, said = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0]);
    const does = () => (way && ![...picked].every((id) => own.includes(id)) ? way : way && fresh.value.trim() ? way : "");      // who is known by their phone only gets the name
    const write = () => {
      for (const [k, b] of ways) { b.classList.toggle("on", k === way); b.setAttribute("aria-pressed", k === way); }
      const n = names(), to = does();
      go.disabled = !n.length || (!to && !at); go.textContent = !n.length ? "Tap who it is" : to === "home" ? `${said(n)} arrived` : to ? `${said(n)} left` : `This is ${said(n)}`;
      go.classList.toggle("on", !go.disabled);
      q(".head small").textContent = at ? `Seen ${ago(at.start_time)}` : "";
      for (const b of q(".faces").children) { const yes = picked.has(b.dataset.id); b.classList.toggle("on", yes); b.setAttribute("aria-pressed", yes); }
    };
    let was;
    const faces = () => {
      const all = Object.keys(this._hass.states).filter((id) => id.startsWith("person.")).map((id) => ({ id, name: name(id), pic: this._st(id).attributes.entity_picture, home: this._st(id).state === "home", since: Date.parse(this._st(id).last_changed) || 0 }));
      if (was === (was = JSON.stringify(all.map((e) => [e.id, e.name, e.pic, e.home])))) return;
      all.sort((a, b) => !!b.pic - !!a.pic || a.name.localeCompare(b.name));
      q(".faces").replaceChildren(...all.map((e) => {
        const b = document.createElement("button"); b.type = "button"; b.dataset.id = e.id; b.classList.toggle("home", e.home); b.title = `${e.name}: ${e.home ? "at home" : "not here"}`; b.setAttribute("aria-label", b.title);
        b.innerHTML = `<i>${esc(e.name[0]?.toUpperCase() || "?")}</i><span>${esc(e.name)}</span>`;
        if (e.pic) { const img = new Image(); img.alt = ""; img.draggable = false; img.onerror = () => img.remove(); img.src = e.pic; b.firstChild.appendChild(img); }
        b.addEventListener("click", () => { this._haptic(); picked.has(e.id) ? picked.delete(e.id) : picked.add(e.id); write(); });
        return b;
      }));
      write();
    };
    fresh.addEventListener("input", write);
    fresh.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !go.disabled) go.click(); });
    go.addEventListener("click", async () => {
      const n = names(), to = does(), e = at;
      if (!n.length || go.disabled) return;
      this._haptic("medium"); go.disabled = true;
      for (const id of picked) if (to && !own.includes(id)) this._wishFor(id, { state: to }, 9000);
      try { await this._hass.callService("script", "turn_on", { entity_id: w.script, variables: { names: n, location: to, event: e?.id || "" } }); } catch (x) { write(); return this._toast(`That didn't work: ${x.message || x}`); }
      if (e) e.sub_label = n.join(", ");
      this._toast(go.textContent, 3200);
      picked.clear(); fresh.value = ""; strip(); write();
    });

    const show = () => { faces(); };
    this._tiles.push(show);
    d.addEventListener("close", () => { clearTimeout(timer); cancelAnimationFrame(frame); this._tiles = this._tiles.filter((f) => f !== show); v.pause(); v.removeAttribute("src"); v.load(); d.className = ""; d.innerHTML = ""; }, { once: true });
    q(".x").addEventListener("click", () => d.close());
    this._opened = performance.now();
    d.onclick = (e) => { const b = d.getBoundingClientRect(); if (e.target === d && e.detail && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); };
    d.showModal(); show(); follow();
    try {
      const got = await this._hass.callWS({ type: "frigate/events/get", instance_id: this._st(cam)?.attributes.client_id || "frigate", cameras: [cam.split(".")[1]], labels: ["person"], limit: 14 });
      events = (typeof got === "string" ? JSON.parse(got) : list(got)).filter((e) => /^[\w.-]{6,60}$/.test(e?.id) && e.start_time > 0);
    } catch { if (d.open) note.textContent = "The camera's recorder doesn't answer"; }
    if (!d.open || !row.isConnected) return;
    if (seen && !events.some((e) => e.id === seen)) events.unshift({ id: seen, start_time: parseFloat(seen) || Date.now() / 1000 });      // an older one, or one from this very moment
    const first = events.find((e) => e.id === seen) || events.find((e) => !e.sub_label) || events[0];
    if (first) choose(first); else { note.textContent ||= "The camera hasn't seen anybody lately"; write(); }
    strip();
    const mark = row.querySelector(".on"); if (mark) row.scrollLeft = mark.offsetLeft - 30;
  }

  // What plays: the window of that speaker (or the remote of that TV); in several rooms it asks which one first
  _askPlaying(it) {
    const on = list(it.entity).filter((id) => this._st(id)?.state === "playing"), name = (id) => it.names?.[id] || this._st(id).attributes.friendly_name || id;
    const show = (id) => { const tv = it.remotes?.[id]; if (!tv) return this._speaker({ entity: id, name: name(id), sound: { ...it.sound, without: list(it.books).includes(id) ? [] : ["books"] } }); for (const x of JSON.stringify(tv).match(/"(media_player|remote|timer|input_boolean)\.\w+"/g) || []) { const e = x.slice(1, -1); if (!this._ids.includes(e)) this._ids.push(e); } this._remote(tv); };
    if (on.length < 2) return on.length ? show(on[0]) : undefined;
    this._menu("Playing now", on.map((id) => [it.remotes?.[id] ? "mdi:television" : "mdi:speaker", name(id), () => setTimeout(() => show(id)), this._st(id).attributes.media_title || ""]));
  }

  // Somebody: photos from all the years on top (they open out from the face), then where they are, how full the phone is, and when they came and went
  _person(it, id) {
    if (this._dialog.open) return;
    const d = this._dialog, still = matchMedia("(prefers-reduced-motion: reduce)").matches, me = () => this._st(id), slug = id.slice(7), name = me()?.attributes.friendly_name || slug, hour = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const round = { url: me()?.attributes.entity_picture, face: [0.5, 0.5, 0.9], ratio: 1 }, found = it.photos ? list(this._st(it.photos.sensor + slug)?.attributes.photos).filter((p) => p?.file && p.ratio > 0) : [], pics = found.length ? found.map((p) => ({ ...p })) : [round];
    const upd = [], ids = new Set([id]), st = (e) => { ids.add(e); return this._st(e); }, place = (v) => (v === "home" ? "At home" : v === "not_home" ? "Out and about" : GONE.includes(v) ? "Nobody knows where" : `At ${v}`);
    d.className = "sp pn who-is";
    d.innerHTML = `<div class="hero"><div class="shade"></div><div class="cap"><b></b><small></small><div class="dots">${pics.length > 1 ? pics.map(() => "<i></i>").join("") : ""}</div></div>${pics.length > 1 ? `<button class="step b" type="button" title="Photo before" aria-label="Photo before"><ha-icon icon="mdi:chevron-left"></ha-icon></button><button class="step f" type="button" title="Next photo" aria-label="Next photo"><ha-icon icon="mdi:chevron-right"></ha-icon></button>` : ""}</div><div class="what head"><b>${esc(name)}</b><small></small></div><button class="x" type="button" title="Close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button><div class="body"></div><div class="said" role="status"></div>`;
    const q = (s) => d.querySelector(s), hero = q(".hero"), body = q(".body");

    // --- the photo. v: how wide it is drawn and which spot of it (0..1) is in the middle
    let at = -1, img = null, v = null, turn = 0;
    const box = () => [hero.clientWidth || 1, hero.clientHeight || 1], full = () => d.classList.contains("full"), whole = (p) => { const [w, h] = box(); return Math.min(w, h * p.ratio); }, cover = (p) => { const [w, h] = box(); return Math.max(w, h * p.ratio); };
    const put = (n) => {
      const p = pics[at], [w, h] = box(), width = clamp(n.w, whole(p), Math.max(cover(p), whole(p) * 7)), high = width / p.ratio, mid = (c, size, room) => (size <= room ? 0.5 : clamp(c, room / 2 / size, 1 - room / 2 / size));
      v = { w: width, x: mid(n.x, width, w), y: mid(n.y, high, h) };
      img.style.width = `${w}px`; img.style.height = `${w / p.ratio}px`;
      img.style.transform = `translate(${w / 2 - v.x * width}px, ${h / 2 - v.y * high}px) scale(${width / w})`;
      d.classList.toggle("near", full() && width > whole(p) * 1.03);
    };
    const rest = () => { const p = pics[at]; put(full() ? { w: whole(p), x: 0.5, y: 0.5 } : { w: cover(p), x: p.face[0], y: p.face[1] + 0.04 }); };
    const near = (p) => ({ w: Math.max(cover(p), Math.min((130 / p.face[2]) * Math.min(1, p.ratio), whole(p) * 7)), x: p.face[0], y: p.face[1] });
    const link = (p) => (p.link ||= p.url ? Promise.resolve(p.url) : this._hass.callWS({ type: "auth/sign_path", path: it.photos.folder + p.file, expires: 3600 }).then((r) => (this._hass.hassUrl ? this._hass.hassUrl(r.path) : r.path)));
    const load = (p) => (p.ready ||= link(p).then((url) => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = url; })));
    const ago = (date) => {
      const [y, m, day] = date.split("-").map(Number), now = new Date(), days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(y, m - 1, day)) / 864e5), months = (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m - (now.getDate() < day ? 1 : 0), years = Math.floor(months / 12);
      return days < 1 ? "today" : days === 1 ? "yesterday" : days < 60 ? `${days} days ago` : months < 24 ? `${months} months ago` : `${years} years ago${m === now.getMonth() + 1 && day === now.getDate() ? " today" : ""}`;
    };
    const words = (p) => {
      const date = p.date && new Date(`${p.date}T12:00`).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }), w = list(p.with);
      q(".cap b").textContent = [p.place, !p.place && date].filter(Boolean).join("");
      q(".cap small").textContent = [p.place && date, p.date && ago(p.date), p.age && `${p.age} old`.replace(/^(\d+) old$/, (_, n) => `${n} years old`), w.length && `with ${w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w.at(-1)}` : w[0]}`].filter(Boolean).join(" · ");
      d.querySelectorAll(".dots i").forEach((e, i) => e.classList.toggle("on", i === at));
    };
    const go = async (n) => {
      const mine = ++turn, to = (n + pics.length) % pics.length, p = pics[to];
      let i;
      try { i = await load(p); } catch {      // a photo that can't be had: the next one, and the round picture when there is none at all
        if (mine !== turn || !d.open) return;
        p.bad = true; const good = pics.findIndex((x, k) => !x.bad && k !== at);
        if (good >= 0) return go(good);
        if (at < 0 && round.url && p !== round) { pics.splice(0, pics.length, round); q(".dots").replaceChildren(); d.querySelectorAll(".step").forEach((b) => b.remove()); return go(0); }
        return;
      }
      if (mine !== turn || !d.open || to === at) return;
      const before = img, first = at < 0;
      at = to; img = i; img.className = "ph"; img.alt = ""; img.draggable = false;
      hero.insertBefore(img, q(".shade"));
      if (before) { before.classList.remove("in"); setTimeout(() => before.remove(), 480); }
      words(p);
      if (!still && !full()) { img.style.transition = "none"; put(near(p)); img.getBoundingClientRect(); img.style.transition = ""; if (first) { hero.classList.add("out"); hero.addEventListener("animationend", () => hero.classList.remove("out"), { once: true }); } }
      rest(); img.classList.add("in");
      if (pics.length > 1) load(pics[(at + 1) % pics.length]).catch(() => {});
    };
    const open = (yes) => { d.classList.toggle("full", yes); if (img) { hero.classList.add("held"); rest(); img.getBoundingClientRect(); hero.classList.remove("held"); } };
    q(".step.b")?.addEventListener("click", () => { this._haptic(); go(at - 1); });
    q(".step.f")?.addEventListener("click", () => { this._haptic(); go(at + 1); });

    // --- fingers: a tap shows all of it, a swipe the next one; then two fingers zoom and one moves it
    const down = new Map(); let from = null, moved = false;
    const begin = () => { const p = [...down.values()]; from = p.length ? { p, v: { ...v } } : null; };
    hero.addEventListener("pointerdown", (e) => { if (e.button || !img || e.target.closest(".step")) return; if (!down.size) moved = false; down.set(e.pointerId, [e.clientX, e.clientY]); try { hero.setPointerCapture(e.pointerId); } catch {} begin(); });
    hero.addEventListener("pointermove", (e) => {
      if (!down.has(e.pointerId) || !from) return;
      down.set(e.pointerId, [e.clientX, e.clientY]);
      const p = [...down.values()], a = from.p, high = (w) => w / pics[at].ratio;
      if (p.length === 1) {
        const dx = p[0][0] - a[0][0], dy = p[0][1] - a[0][1];
        if (!moved && Math.hypot(dx, dy) < 9) return;
        moved = true;
        if (d.classList.contains("near")) { hero.classList.add("held"); put({ w: from.v.w, x: from.v.x - dx / from.v.w, y: from.v.y - dy / high(from.v.w) }); }
      } else if (full()) {
        moved = true; hero.classList.add("held");
        const r = hero.getBoundingClientRect(), far = (x) => Math.max(20, Math.hypot(x[0][0] - x[1][0], x[0][1] - x[1][1])), mid = (x) => [(x[0][0] + x[1][0]) / 2 - r.x - r.width / 2, (x[0][1] + x[1][1]) / 2 - r.y - r.height / 2], m0 = mid(a), m1 = mid(p), w = clamp(from.v.w * (far(p) / far(a)), whole(pics[at]), whole(pics[at]) * 7);
        put({ w, x: from.v.x + m0[0] / from.v.w - m1[0] / w, y: from.v.y + m0[1] / high(from.v.w) - m1[1] / high(w) });
      }
    });
    const up = (e) => {
      if (!down.has(e.pointerId)) return;
      const n = down.size, a = from?.p[0], dx = e.clientX - (a?.[0] ?? e.clientX), dy = e.clientY - (a?.[1] ?? e.clientY);
      down.delete(e.pointerId); hero.classList.remove("held"); begin();
      if (e.type === "pointercancel" || n > 1) { if (n > 1) moved = "pinch"; return; }
      if (!moved) { this._haptic(); return open(!full()); }
      if (moved === true && !d.classList.contains("near") && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && pics.length > 1) { this._haptic(); go(at + (dx < 0 ? 1 : -1)); }
      else if (moved === true && !full() && Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) body.scrollBy({ top: -dy, behavior: still ? "auto" : "smooth" });
    };
    hero.addEventListener("pointerup", up); hero.addEventListener("pointercancel", up);
    hero.addEventListener("wheel", (e) => { if (!full() || !img) return; e.preventDefault(); const r = hero.getBoundingClientRect(), mx = e.clientX - r.x - r.width / 2, my = e.clientY - r.y - r.height / 2, p = pics[at], w = clamp(v.w * Math.exp(-e.deltaY / 400), whole(p), whole(p) * 7); put({ w, x: v.x + mx / v.w - mx / w, y: v.y + (my / v.w - my / w) * p.ratio }); }, { passive: false });
    const keys = (e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { if (pics.length > 1) go(at + (e.key === "ArrowLeft" ? -1 : 1)); } else if (e.key === "Escape" && full()) { e.preventDefault(); open(false); } else return; e.stopPropagation(); };
    const size = new ResizeObserver(() => { if (img && !down.size) rest(); });
    d.addEventListener("keydown", keys); size.observe(hero);

    // --- the rest
    upd.push(() => { const s = me(), t = s?.last_changed && new Date(s.last_changed), today = t && t.toDateString() === new Date().toDateString(); q(".head small").textContent = `${place(s?.state)}${t && !GONE.includes(s.state) ? ` since ${today ? hour(t) : `${t.toLocaleDateString([], { weekday: "long" })}`}` : ""}`; });
    const job = it.busy?.[id], phone = it.charge?.[id];
    if (job && list(it.choose).length) {
      const c = div("choose", body);
      for (const o of it.choose) { const b = document.createElement("button"); b.type = "button"; b.className = "k"; b.style.setProperty("--c", o.color || "#9cd0ff"); b.innerHTML = `<ha-icon icon="${esc(o.icon)}"></ha-icon><span>${esc(o.name || o.option)}</span><small>${esc(o.small || "")}</small>`; c.appendChild(b); b.addEventListener("click", () => { this._haptic(); this._wishFor(job, { state: o.option }); this._call("input_select", "select_option", job, { option: o.option }); }); upd.push(() => { const on = st(job)?.state === o.option; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
    }
    if (phone) { const e = div("tiles", body, `<div><small><ha-icon icon="mdi:cellphone"></ha-icon><span>Phone</span></small><b></b></div>`); upd.push(() => { const s = st(phone); e.querySelector("b").textContent = GONE.includes(s?.state) ? "–" : `${Math.round(s.state)}%`; }); }
    if (it.mark && !phone) {      // no phone tells where they are
      const b = document.createElement("button"); b.type = "button"; b.className = "k map gone"; body.appendChild(b);
      b.addEventListener("click", () => { const to = me()?.state === "home" ? "not_home" : "home"; this._haptic("medium"); this._wishFor(id, { state: to }, 9000); this._hass.callService("script", "turn_on", { entity_id: it.mark, variables: { names: [name], location: to } }).catch((e) => this._toast(`That didn't work: ${e.message || e}`)); this._toast(to === "home" ? `${name} is here` : `${name} has left`); });
      upd.push(() => { const home = me()?.state === "home"; b.innerHTML = `<ha-icon icon="mdi:home-${home ? "export" : "import"}-outline"></ha-icon><span>${esc(name)} ${home ? "has left" : "has arrived"}</span>`; });
    }
    const h = document.createElement("h4"); h.textContent = "Coming and going"; body.appendChild(h);
    this._past(div("past", body, "<p>Looking back…</p>"), { hours: 72, none: me()?.state === "home" ? "At home for the last three days" : "Nothing in the last three days", of: [{ entity: id, word: (x) => (x === "home" ? "Came home" : x === "not_home" ? "Out and about" : `At ${x}`) }] }, upd, st);
    const map = document.createElement("button"); map.type = "button"; map.className = "k map"; map.innerHTML = `<ha-icon icon="mdi:map-marker"></ha-icon><span>On the map</span>`; body.appendChild(map);
    map.addEventListener("click", () => { d.close(); this._more(id); });
    const show = () => upd.forEach((f) => f());
    show();
    for (const e of ids) if (!this._ids.includes(e)) this._ids.push(e);
    this._tiles.push(show);
    d.addEventListener("close", () => { turn++; size.disconnect(); d.removeEventListener("keydown", keys); this._tiles = this._tiles.filter((f) => f !== show); d.className = ""; }, { once: true });
    q(".x").addEventListener("click", () => (full() ? open(false) : d.close()));
    this._opened = performance.now();
    d.onclick = (e) => { const b = d.getBoundingClientRect(); if (e.target === d && e.detail && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close(); };
    d.showModal();
    go(0);
  }

  // What happened lately, from Home Assistant's history: {hours, of: [{entity, span: "Charger on"} | {entity, words: {on: "Came home"}}]}
  _past(box, r, upd, st) {
    let was, t;
    const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), day = (ms) => { const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5); return n === 0 ? "Today" : n === 1 ? "Yesterday" : new Date(ms).toLocaleDateString([], { weekday: "long" }); };
    const look = async () => {
      let h;
      try { h = await this._hass.callWS({ type: "history/history_during_period", start_time: new Date(Date.now() - r.hours * 36e5).toISOString(), end_time: new Date().toISOString(), entity_ids: r.of.map((x) => x.entity), minimal_response: true, no_attributes: true, significant_changes_only: false }); } catch { box.innerHTML = "<p>Home Assistant's history doesn't answer</p>"; return; }
      const rows = [];
      for (const x of r.of) {
        const steps = list(h?.[x.entity]).map((e) => ({ v: e.s, at: (e.lc ?? e.lu) * 1000 })).filter((e) => !GONE.includes(e.v)).filter((e, i, a) => !i || e.v !== a[i - 1].v);      // gone and back again with the same state is no news
        steps.forEach((e, i) => {
          if (x.span) { if (e.v !== "on") return; const end = steps[i + 1]?.at, m = Math.round(((end ?? Date.now()) - e.at) / 6e4); rows.push({ at: e.at, what: x.span, when: `${i ? clock(e.at) : "…"} – ${end ? clock(end) : "now"}`, long: !i ? "" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }); } else if (i && (x.word?.(e.v) ?? x.words?.[e.v])) rows.push({ at: e.at, what: x.word?.(e.v) ?? x.words[e.v], when: clock(e.at), long: "" });
        });
      }
      rows.sort((a, b) => b.at - a.at);
      let last_;
      box.innerHTML = rows.slice(0, 14).map((e) => `${last_ === (last_ = day(e.at)) ? "" : `<p>${last_}</p>`}<time>${esc(e.when)}</time><b>${esc(e.what)}</b><span>${e.long}</span>`).join("") || `<p>${esc(r.none || `Nothing in the last ${r.hours} hours`)}</p>`;
    };
    upd.push(() => { const n = r.of.map((x) => st(x.entity)?.state).join(); if (n === was) return; clearTimeout(t); t = setTimeout(() => box.isConnected && look(), was == null ? 0 : 1500); was = n; });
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

  // What is drawn across this way just now (the curtains in front of the glass door)
  _barred(d) { return this._acts().find((a) => a.blocks && list(d.region).includes(a.blocks) && this._acting(a.name)); }

  _through(d) {
    const a = this._barred(d);
    if (!a) return this._go(d.path, d.side);
    this._perform(a.name);
    this._toast(a.freed || "That was closed. Now you can go through", 3600);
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
    const el = (this._dialog.open && this._dialog.querySelector(".said")) || this._toastEl;      // on the remote while that is open: it covers the rest
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove("show"), ms);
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
    this._schedule();
  }

  _applies(v) {
    const d = new Date();
    if (v.cycle) {
      const q = (this._turns[v.name] ||= { on: false, at: +d });
      if (!still.matches && d - q.at >= v.cycle[q.on ? 1 : 0] * 1000) { q.on = !q.on; q.at = +d; }
      return q.on;
    }
    if (v.act) { const p = this._acting(v.act), on = !!p && (!v.beat || ((d - p.since) / 1000) % (v.beat[0] + v.beat[1]) < v.beat[0]); if (on || !v.entity) return on; }
    if (v.months && !list(v.months).includes(d.getMonth() + 1)) return false;
    if (v.days && !list(v.days).includes(d.getDay())) return false;
    if (v.today) return this._plays(v.entity);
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
    for (const g of this._extras("glows")) if (this._layers[g.layer]) t[`g ${g.layer}`] = this._acting(g.act) && this._has([g.layer]) ? 1 : 0;
    for (const v of this._extras("variants")) {
      if (!this._layers[`v_${v.name}_base_day`]) continue;
      const on = this._applies(v), pre = `v_${v.name}_`, need = [t.night < 1 && `v_${v.name}_base_day`, t.night > 0 && `v_${v.name}_base_night`, ...(on ? [...lamps(pre), ...glows(pre)] : [])].filter((n) => n && this._layers[n]);
      if (v.slide && !still.matches) need.push(...[`drape_${v.name}`, ...need.map((n) => n.replace("v_", "clean_"))].filter((n) => this._layers[n]));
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
    for (const a of this._acts()) if (a.shade && this._acting(a.name)) t.dim *= 1 - a.shade;      // curtains take a little of it too
    return t;
  }

  _animate(to) {
    cancelAnimationFrame(this._raf);
    this._aim = to;
    const from = this._cur, turn = Math.max(0, ...Object.keys(to).filter((k) => from && k.startsWith("c ")).map((k) => Math.abs(to[k] - (from[k] ?? to[k]))));
    if (!from || document.hidden || !this.isConnected || Object.values(this._wish).some((w) => w.live && w.attributes?.current_position != null)) { this._cur = to; return this._paint(); }   // nothing to glide from, nobody watching (no frames then either), or a shutter that hangs on a finger
    if (Object.keys(to).every((k) => from[k] === to[k])) { this._cur = to; return this._paint(); }
    const t0 = performance.now(), quick = Object.values(this._wish).some((w) => w.attributes?.brightness != null), slow = Object.keys(to).some((k) => /^(g |hush)/.test(k) && Math.abs((from[k] ?? 0) - to[k]) > 0.02), asked = (v) => Math.max(this._play[v.act]?.since || 0, this._play[v.act]?.end || 0) > Date.now() - 4000, own = this._extras("variants").find((v) => (v.beat || v.cycle || (v.slide && asked(v))) && (from[`v ${v.name}`] ?? 0) !== to[`v ${v.name}`]), dur = own ? (own.beat ? 150 : own.slide && still.matches ? 400 : own.slide ? 1700 : 1600) : slow ? 1500 : quick ? 90 : 420 + turn * 9;   // a shutter takes its time, two pictures that take turns even more
    this._slides = own?.slide ? own.name : "";      // curtains only run along their rail after a tap: what was drawn when the room is opened simply is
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
    for (const g of this._extras("glows")) if (cur[`g ${g.layer}`] > 0.004 && ok(g.layer)) room.push([L[g.layer], [1, 1, 1].map(() => cur[`g ${g.layer}`] * (g.gain ?? 1) * lerp(0.6, 1, n)), 0]);
    const groups = [{ k: 1, draws: room }];
    // cloth on its way: how far it is, and its hem comes a little behind
    const drape = (v, draws) => {
      const at = cur[`v ${v.name}`], pl = v.slide && sc.planes?.[v.slide.plane], own = new Map(Object.keys(L).filter((n) => n.startsWith(`clean_${v.name}_`) && ok(n)).map((n) => [L[n.replace("clean_", "v_")], L[n]]));
      if (!pl || at > 0.998 || still.matches || this._slides !== v.name || !ok(`drape_${v.name}`) || draws.some(([l]) => !own.has(l))) return null;
      return { ...v.slide, ...pl, mask: L[`drape_${v.name}`], clean: (l) => own.get(l), at, lag: v.slide.h * 0.075 * Math.sin(Math.PI * at) * Math.sign((this._aim?.[`v ${v.name}`] ?? at) - at) };
    };
    for (const v of this._extras("variants")) if (cur[`v ${v.name}`] > 0.004) {
      const draws = [...lit(`v_${v.name}_base_day`, `v_${v.name}_base_night`, lamps(`v_${v.name}_`)), ...shine(`v_${v.name}_`)];
      groups.push({ k: cur[`v ${v.name}`], drape: drape(v, draws), draws });
    }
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
