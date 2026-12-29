// Renderer, the rail the player walks along, and the scenery for each stage.
import * as THREE from '../vendor/three.module.min.js';
import { Batch, TEX, makeTextures, surface, releaseSurfaces, photoOn } from './build.js';
import { THEMES, CFG, HELI } from './config.js';
import { TUNE } from './tune.js';
import { rng, clamp, lerp, smooth, pick } from './util.js';
import { sceneParts, releaseScene } from './models.js';

const V = THREE.Vector3;
const PI = Math.PI, H = PI / 2;
const _a = new V(), _b = new V(), _col = new THREE.Color();

export const W = {
  renderer: null, scene: null, camera: null, group: null,
  theme: null, layout: null, colliders: [],
  rail: { n: 0, step: 0.5, len: 0, px: null, pz: null, tx: null, tz: null },
  mats: {},
};

export function initWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  W.renderer = renderer;
  W.scene = new THREE.Scene();
  W.camera = new THREE.PerspectiveCamera(50, 1, 0.06, 900);
  W.camera.rotation.order = 'YXZ';
  W.scene.add(W.camera);

  makeTextures();
  W.mats.wood = new THREE.MeshLambertMaterial({ vertexColors: true, map: surface('wood') });
  W.mats.plain = new THREE.MeshLambertMaterial({ vertexColors: true });
  W.mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  W.mats.sign = new THREE.MeshLambertMaterial({ map: TEX.signs });
  W.mats.bldg = new THREE.MeshLambertMaterial({ vertexColors: true, map: TEX.windows, emissive: 0xffffff, emissiveMap: TEX.windowsLit, emissiveIntensity: 1 });
  W.mats.ground = new THREE.MeshLambertMaterial({ map: surface('dirt') });
  W.mats.far = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  W.mats.sky = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  W.mats.skyPhoto = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, depthWrite: false, side: THREE.DoubleSide });
  W.mats.haze = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, fog: false, depthWrite: false, side: THREE.DoubleSide });
  W.mats.lantern = new THREE.PointsMaterial({ map: TEX.glow, size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  W.mats.stars = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0.85 });

  W.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  W.sun = new THREE.DirectionalLight(0xffffff, 1);
  W.lamp = new THREE.PointLight(0xffb566, 0, 34, 1.2);       // the lantern you carry in the mine, held out ahead so it does not blow out the gun
  W.lamp.position.set(0.4, 1.0, -2.4);
  W.camera.add(W.lamp);
  W.flashLight = new THREE.PointLight(0xffc27a, 0, 44, 1.8);   // muzzle flashes and explosions
  // The flashlight on the gun. The player module aims it; it is only switched on for dark stages.
  W.torch = new THREE.SpotLight(0xfff0d8, 0, 46, 0.42, 0.55, 1);      // falls off gently, so it still reaches enemies across a fight
  W.torch.visible = false;
  W.scene.add(W.hemi, W.sun, W.sun.target, W.flashLight, W.torch, W.torch.target);
  W.scene.fog = new THREE.Fog(0x000000, 10, 100);
  W.cabin = new THREE.Group(); W.cabin.visible = false;      // the helicopter's door frame, around the edge of the view
  W.camera.add(W.cabin);
  W.mats.cabin = new THREE.MeshLambertMaterial({ color: 0x2b3038, fog: false });
  W.mats.cabinRim = new THREE.MeshLambertMaterial({ color: 0x59616d, fog: false });
  resizeWorld();
}

// The open door you fire from: a dark frame with rounded corners at the edge of the view. It is real geometry hung in front of the
// camera, so it catches the muzzle flash and slides outwards when the aim zooms in. Rebuilt whenever the screen changes shape.
function buildCabin() {
  const c = W.cabin, D = 0.9, hv = D * Math.tan((W.baseFov * PI) / 360), hh = hv * W.camera.aspect;
  for (const m of c.children.slice()) { c.remove(m); m.geometry.dispose(); }
  const port = W.camera.aspect < 1;
  // The opening, as fractions of the half-screen: left, right, bottom, top.
  const o = port ? [-0.9, 0.93, -0.985, 0.93] : [-0.925, 0.955, -0.9, 0.875];
  const ring = (grow, mat, z) => {
    const l = o[0] * hh - grow, r = o[1] * hh + grow, b = o[2] * hv - grow, t = o[3] * hv + grow, rad = Math.min(hh, hv) * 0.2 + grow;
    const sh = new THREE.Shape();
    sh.moveTo(-hh * 3, -hv * 3); sh.lineTo(hh * 3, -hv * 3); sh.lineTo(hh * 3, hv * 3); sh.lineTo(-hh * 3, hv * 3); sh.closePath();
    const h = new THREE.Path();
    h.moveTo(l + rad, b); h.lineTo(r - rad, b); h.quadraticCurveTo(r, b, r, b + rad); h.lineTo(r, t - rad); h.quadraticCurveTo(r, t, r - rad, t);
    h.lineTo(l + rad, t); h.quadraticCurveTo(l, t, l, t - rad); h.lineTo(l, b + rad); h.quadraticCurveTo(l, b, l + rad, b);
    sh.holes.push(h);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 10), mat);
    m.position.z = -D + z; m.frustumCulled = false; m.renderOrder = 2;
    c.add(m);
  };
  ring(0, W.mats.cabinRim, -0.004);          // a paler lip round the opening
  ring(hv * 0.022, W.mats.cabin, 0);
}

// Is the flashlight on for the stage that is built? Dark stages carry torch: 1 in their theme; the developer panel can force it either way.
export function setTorch(off) {
  W.torch.visible = !off && TUNE.torchOn && (TUNE.torchAll || !!(W.theme && W.theme.torch));
  // The mine's hand lantern is turned down while the flashlight does the work.
  const th = W.theme;
  W.lamp.intensity = th && th.lamp ? th.lamp[1] * (W.torch.visible ? 1 - TUNE.torchDim : 1) : 0;
  W.hemi.intensity = th ? th.hemi[2] * (W.torch.visible ? 1 - TUNE.torchDim * 0.5 : 1) : 1;
}

export function resizeWorld() {
  const w = window.innerWidth, h = window.innerHeight;
  W.renderer.setSize(w, h, false);
  const aspect = w / Math.max(1, h);
  W.camera.aspect = aspect;
  // Keep about 78 degrees side to side, within sane limits for very wide or very tall screens.
  // baseFov is the resting view; the player's aim zoom narrows it for a moment.
  W.baseFov = clamp(clamp((2 * Math.atan(Math.tan((78 * PI) / 360) / aspect) * 180) / PI, 50, 92) * TUNE.fov, 25, 120);
  W.camera.fov = W.baseFov;
  W.camera.updateProjectionMatrix();
  W.portrait = aspect < 1;
  if (W.cabin) buildCabin();
}

// ---------- the rail ----------
function buildRail(turns, need) {
  const pts = [new V(0, 0, 0)];
  let x = 0, z = 0, h = 0, len = 0, i = 0;
  while (len < need + 34) {
    if (i > 0) h += (turns[i % turns.length] * PI) / 180;
    x += Math.sin(h) * 22; z -= Math.cos(h) * 22; len += 22; i++;
    pts.push(new V(x, 0, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const total = curve.getLength();
  const n = Math.ceil(total / 0.5);
  const sp = curve.getSpacedPoints(n);
  const r = W.rail;
  r.n = n; r.step = total / n; r.len = total;
  r.px = new Float32Array(n + 1); r.pz = new Float32Array(n + 1); r.tx = new Float32Array(n + 1); r.tz = new Float32Array(n + 1);
  for (let k = 0; k <= n; k++) { r.px[k] = sp[k].x; r.pz[k] = sp[k].z; }
  for (let k = 0; k <= n; k++) {
    const a = Math.max(0, k - 1), b = Math.min(n, k + 1);
    const dx = r.px[b] - r.px[a], dz = r.pz[b] - r.pz[a], l = Math.hypot(dx, dz) || 1;
    r.tx[k] = dx / l; r.tz[k] = dz / l;
  }
}

const _rp = { x: 0, z: 0, tx: 0, tz: -1 };
function railPoint(s) {
  const r = W.rail, f = s / r.step;
  if (f <= 0) { _rp.tx = r.tx[0]; _rp.tz = r.tz[0]; _rp.x = r.px[0] + _rp.tx * s; _rp.z = r.pz[0] + _rp.tz * s; return _rp; }
  if (f >= r.n) { const e = s - r.len; _rp.tx = r.tx[r.n]; _rp.tz = r.tz[r.n]; _rp.x = r.px[r.n] + _rp.tx * e; _rp.z = r.pz[r.n] + _rp.tz * e; return _rp; }
  const i = f | 0, k = f - i;
  _rp.x = lerp(r.px[i], r.px[i + 1], k); _rp.z = lerp(r.pz[i], r.pz[i + 1], k);
  let tx = lerp(r.tx[i], r.tx[i + 1], k), tz = lerp(r.tz[i], r.tz[i + 1], k);
  const l = Math.hypot(tx, tz) || 1;
  _rp.tx = tx / l; _rp.tz = tz / l;
  return _rp;
}
// A point s metres along the rail, lat metres to the right of it, y metres up.
W.at = (s, lat, y, out) => { const p = railPoint(s); return (out || new V()).set(p.x - p.tz * (lat || 0), y || 0, p.z + p.tx * (lat || 0)); };
// Heading that lines an object's local X up with the rail (its local Z then points to the right).
W.ryAt = (s) => { const p = railPoint(s); return Math.atan2(-p.tz, p.tx); };

// ---------- shot blockers ----------
function addCol(x, y, z, hx, hy, hz, ry) { W.colliders.push({ x, y, z, hx, hy, hz, c: Math.cos(ry || 0), s: Math.sin(ry || 0) }); }
function rayBox(o, d, b) {
  const dx = o.x - b.x, dz = o.z - b.z;
  const l0 = dx * b.c - dz * b.s, l1 = o.y - b.y, l2 = dx * b.s + dz * b.c;
  const d0 = d.x * b.c - d.z * b.s, d1 = d.y, d2 = d.x * b.s + d.z * b.c;
  let tmin = 0, tmax = 1e9;
  const L = [l0, l1, l2], D = [d0, d1, d2], Hh = [b.hx, b.hy, b.hz];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-7) { if (Math.abs(L[i]) > Hh[i]) return Infinity; continue; }
    let t1 = (-Hh[i] - L[i]) / D[i], t2 = (Hh[i] - L[i]) / D[i];
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  return tmin;
}
// Distance to the first wall, prop or patch of ground along a ray.
W.rayWorld = (o, d) => {
  let best = d.y < -1e-5 ? ((W.groundY || 0) - o.y) / d.y : Infinity;
  const cols = W.colliders;
  for (let i = 0; i < cols.length; i++) { const t = rayBox(o, d, cols[i]); if (t < best) best = t; }
  return best;
};

// ---------- props ----------
let B = null;       // { w: wood, p: plain, g: glow, s: signs, b: office blocks }
const FR = new THREE.Matrix4();      // the frame that props are being placed in
const frameAll = (x, y, z, ry) => { B.w.frame(x, y, z, ry); B.p.frame(x, y, z, ry); B.g.frame(x, y, z, ry); B.s.frame(x, y, z, ry); B.b.frame(x, y, z, ry); FR.makeRotationY(ry || 0).setPosition(x, y, z); };

// ---------- photo-textured surfaces ----------
// T(name) is a batch drawn with one of the photo textures (see build.js). It is framed whenever the plain batch is.
const T = (name) => { if (GHOST) return NULLB; const b = B.x[name] || (B.x[name] = Object.assign(new Batch(), { gain: 1.18 })); b.hasFrame = B.p.hasFrame; return b; };
function surfMat(name) {
  const key = 's_' + name;
  if (W.mats[key]) return W.mats[key];
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: surface(name) });
  if (/^facade/.test(name)) { m.emissive.set(0xffffff); m.emissiveMap = surface(name + '_lit'); }
  return (W.mats[key] = m);
}
// The ground of each kind of place: its texture and how many metres one repeat covers.
const GROUND = { heli: ['asphalt', 6], town: ['dirt', 5], mine: ['cavefloor', 4.5], canyon: ['sand', 6], port: ['portground', 7], city: ['asphalt', 6], garage: ['concfloor', 6], metro: ['metrofloor', 2.4] };
const SURFSET = {
  town: ['wood', 'dirt', 'hay', 'canvas'], mine: ['wood', 'cavefloor', 'caverock'], canyon: ['wood', 'sand', 'rock'], port: ['portground', 'metal'],
  city: ['asphalt', 'pavement', 'shutter', 'concrete', 'facade1', 'facade1_lit', 'facade2', 'facade2_lit', 'facade3', 'facade3_lit'],
  garage: ['concfloor', 'concrete'], metro: ['metrofloor', 'tiles', 'concrete'],
  heli: ['asphalt', 'roof1', 'roof2', 'concrete', 'facade1', 'facade1_lit', 'facade2', 'facade2_lit', 'facade3', 'facade3_lit'],
};
const placeOf = (th) => th.style || th.kind;
// The photo textures a stage with this theme draws with, for loading them before it starts.
export const stageSurfaces = (themeName) => { const th = THEMES[themeName]; return (SURFSET[placeOf(th)] || []).concat(th.skyTex ? ['sky_' + th.skyTex] : []); };
const lighten = (hex, k) => new THREE.Color(hex).lerp(new THREE.Color(0xffffff), k);

// ---------- model props ----------
// Harbor City's props are Tripo models. Each prop below asks for one with put(); when its models are not loaded, put()
// returns null and the simple shapes are drawn instead. The copies are gathered here and drawn as instanced meshes.
let INST = null, RV = null, GHOST = 0;
const _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _pe = new THREE.Euler(), _ps = new V(), _pp = new V();
const NULLB = { add() { return this; }, frame() { return this; }, noFrame() { return this; }, quad() { return this; } };
const NOB = { w: NULLB, p: NULLB, g: NULLB, s: NULLB, b: NULLB };
// Run the simple-shape code for its random numbers only, so a stage is laid out the same with or without the models.
function ghost(fn) { const keep = B; B = NOB; GHOST++; try { fn(); } finally { GHOST--; B = keep; } }
const tint = (hex, shade) => { const c = new THREE.Color(hex); return shade == null ? c : c.multiplyScalar(shade); };
const M = {
  cars: ['p_car1', 'p_car2', 'p_car3', 'p_car4'], lowCars: ['p_car1', 'p_car2', 'p_car3'], drums: ['p_drum1', 'p_drum2', 'p_drum3'], crates: ['p_crate1', 'p_crate2', 'p_crate3', 'p_crate4'],
  jersey: ['p_jersey1', 'p_jersey2'], plastic: ['p_jersey3'], cone: ['p_cone'], dumps: ['p_dump1', 'p_dump2'], conts: ['p_cont1', 'p_cont2'],
  reel: ['p_reel'], pallets: ['p_pallet1', 'p_pallet2'], forklift: ['p_forklift'], racks: ['p_rack1', 'p_rack2'], vend: ['p_vend1', 'p_vend2'],
  cabinet: ['p_cabinet'], wall: ['p_blastwall'], kiosk: ['p_kiosk'], column: ['p_adcolumn'], bin: ['p_bin'], bench: ['p_bench'],
  scaffold: ['p_scaffold'], bags: ['p_sandbags'], train: ['p_train'],
  ac: ['p_ac1'], cond: ['p_ac2'], solar: ['p_solar'], vents: ['p_vent'], stair: ['p_stair'], tank: ['p_tank'], wtower: ['p_wtower'], mast: ['p_mast'],
};
const flip = () => (RV() < 0.5 ? 0 : PI), spin = () => RV() * PI * 2;

// Place one of the named models in the current frame. Returns { n: its name, w, h, d: its size as placed }, or null if none of them is loaded.
// fit says how big:  { h } this tall,  { l } this long,  { in: [w, h, d] } the biggest that fits inside,
//                    { box: [w, h, d] } stretched to exactly this (any: may be turned a quarter if that stretches it less).
// var: random size change for the uniform fits. col: a colour to tint it; untinted copies get a slight random shade.
function put(names, x, y, z, ry, fit, col) {
  if (!INST || GHOST) return null;
  let pool = [], best = 1e9;
  for (const n of names) {
    const T = sceneParts(n);
    if (!T) continue;
    let k = 1, turned = false;
    if (fit.box) {
      const a = fit.box[0] / T.size.x, b = fit.box[1] / T.size.y, c = fit.box[2] / T.size.z;
      k = Math.max(a, b, c) / Math.min(a, b, c);
      if (fit.any) { const a2 = fit.box[2] / T.size.x, c2 = fit.box[0] / T.size.z, k2 = Math.max(a2, b, c2) / Math.min(a2, b, c2); if (k2 < k) { k = k2; turned = true; } }
    }
    pool.push({ n, T, k, turned });
    best = Math.min(best, k);
  }
  if (!pool.length) return null;
  if (fit.box) pool = pool.filter((o) => o.k <= best * 1.35);          // of the variants, only those that stretch least to this size
  const { n, T, turned } = pool[(RV() * pool.length) | 0];
  let sx, sy, sz;
  if (fit.box) { sx = fit.box[turned ? 2 : 0] / T.size.x; sy = fit.box[1] / T.size.y; sz = fit.box[turned ? 0 : 2] / T.size.z; }
  else {
    const u = (fit.h ? fit.h / T.size.y : fit.l ? fit.l / T.size.x : Math.min(fit.in[0] / T.size.x, fit.in[1] / T.size.y, fit.in[2] / T.size.z)) * (1 + (RV() - 0.5) * 2 * (fit.var || 0));
    sx = sy = sz = u;
  }
  _pm.compose(_pp.set(x, y, z), _pq.setFromEuler(_pe.set(0, (ry || 0) + (turned ? H : 0), 0)), _ps.set(sx, sy, sz)).premultiply(FR);
  if (!col) { const v = 0.85 + RV() * 0.15; col = new THREE.Color(v, v, v); }
  (INST[n] || (INST[n] = [])).push({ m: _pm.clone(), c: col });
  return { n, w: T.size.x * sx, h: T.size.y * sy, d: T.size.z * sz };
}
// Turn the gathered copies into instanced meshes, split into blocks of ground so those behind the camera are skipped.
function flushProps(g) {
  let tris = 0, copies = 0;
  for (const [name, list] of Object.entries(INST)) {
    const T = sceneParts(name);
    if (!T) continue;
    const cells = new Map();
    for (const it of list) { const e = it.m.elements, key = Math.floor(e[12] / 64) + ':' + Math.floor(e[14] / 64); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(it); }
    for (const items of cells.values()) for (const part of T.parts) {
      const im = new THREE.InstancedMesh(part.geometry, part.material, items.length);
      items.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
      im.computeBoundingSphere(); im.userData.shared = true;
      g.add(im);
    }
    tris += T.tris * list.length; copies += list.length;
  }
  releaseScene(new Set([...Object.keys(INST), ...(W.heli ? ['p_helibody', 'p_helirotor'] : [])]));          // props this stage does not use give their graphics memory back
  W.propStats = { tris, copies, kinds: Object.keys(INST).length };
}
const WOOD = ['#9a6a40', '#86582f', '#a97a4c', '#7a5230'];
const PAINT = ['#b4473a', '#c9a24a', '#7f9a7a', '#d9c9a0', '#6a86a0', '#a0623a', '#8a5a80', '#c97a4a'];

function crate(R, x, z, size, y0) { B.w.add('box', size, size, size, x, (y0 || 0) + size / 2, z, pick(WOOD, R), { ry: R() * 0.5, tex: 1.2 }); }
function barrel(R, x, z, tint) {
  B.w.add('cyl', 0.72, 0.95, 0.72, x, 0.475, z, tint || pick(WOOD, R), { seg: 9, tex: 1.2 });
  B.p.add('cyl', 0.76, 0.05, 0.76, x, 0.22, z, '#3a3a40', { seg: 9 }).add('cyl', 0.76, 0.05, 0.76, x, 0.74, z, '#3a3a40', { seg: 9 });
}
function rock(R, x, y, z, sx, sy, sz, cols) { T(W.theme.kind === 'mine' ? 'caverock' : 'rock').add(R() < 0.5 ? 'dod' : 'ico', sx, sy, sz, x, y, z, pick(cols, R), { tex: 4.5, ry: R() * 6, rx: R() * 0.5, shade: 0.8 + R() * 0.35 }); }
function cactus(R, x, z) {
  const h = 2.2 + R() * 1.6, c = '#4f7a4a';
  B.p.add('cyl', 0.42, h, 0.42, x, h / 2, z, c, { seg: 7 });
  for (const sd of [-1, 1]) {
    if (R() < 0.25) continue;
    const ay = h * (0.35 + R() * 0.25), al = 0.6 + R() * 0.6;
    B.p.add('cyl', 0.26, 0.6, 0.26, x + sd * 0.38, ay, z, c, { rz: H, seg: 6 }).add('cyl', 0.26, al, 0.26, x + sd * 0.62, ay + al / 2, z, c, { seg: 6 });
  }
}
function lampPost(x, z, lit, glows) {
  B.w.add('box', 0.14, 3.4, 0.14, x, 1.7, z, '#4a3524').add('box', 0.7, 0.1, 0.1, x + 0.3, 3.3, z, '#4a3524');
  B.g.add('box', 0.22, 0.3, 0.22, x + 0.55, 3.05, z, lit ? '#ffd27a' : '#6a5a4a');
  if (lit && glows) glows.push(x + 0.55, 3.05, z, 1, 0.75, 0.4);
}

// Things robots hide behind. Built facing the player, around (0, 0, 0) of the current frame.
function coverProp(kind, tall, R, x, z, ry, th) {
  if (kind === 'heli') return coverRoof(tall, R, x, z, ry);
  if (kind === 'port' || kind === 'city' || kind === 'indoor') return coverModern(kind, tall, R, x, z, ry, th);
  frameAll(x, 0, z, ry);
  if (kind === 'town') {
    const t = (R() * 3) | 0;
    if (tall) {
      if (t === 0) {            // covered wagon
        B.w.add('box', 2.3, 0.5, 1.2, 0, 0.95, 0, pick(WOOD, R)).add('box', 2.3, 0.7, 0.08, 0, 1.4, 0.56, pick(WOOD, R));
        T('canvas').add('cyl', 1.3, 1.25, 2.2, 0, 1.75, 0, '#e3d6b8', { rz: H, seg: 8, tex: 1.4 });
        for (const wx of [-0.8, 0.8]) B.p.add('cyl', 1.0, 0.12, 1.0, wx, 0.5, 0.66, '#3a2a20', { rx: H, seg: 10 });
      } else if (t === 1) { crate(R, -0.4, 0, 1.15); crate(R, 0.72, 0.05, 1.0); crate(R, 0.1, 0, 1.0, 1.15); crate(R, -0.6, 0.05, 0.6, 1.15); }
      else { B.w.add('box', 1.5, 2.3, 1.3, 0, 1.15, 0, pick(WOOD, R)).add('box', 1.7, 0.12, 1.5, 0, 2.36, 0, '#5a4030', { rx: 0.12 }); B.p.add('box', 0.7, 1.7, 0.06, 0, 0.95, 0.66, '#3a2a20'); }
      addCol(x, 1.15, z, 1.0, 1.2, 0.6, ry);
    } else {
      if (t === 0) { crate(R, -0.45, 0, 1.1); barrel(R, 0.62, 0.05); }
      else if (t === 1) { B.w.add('box', 2.0, 0.7, 0.8, 0, 0.6, 0, pick(WOOD, R)); B.p.add('box', 1.8, 0.1, 0.6, 0, 0.92, 0, '#4a8fa0'); B.w.add('box', 0.14, 0.5, 0.8, -0.8, 0.25, 0, '#5a4030').add('box', 0.14, 0.5, 0.8, 0.8, 0.25, 0, '#5a4030'); }
      else { const hay = photoOn() ? ['#fff4dc', '#f2e4c4'] : ['#d2b25a', '#c9a84f']; T('hay').add('box', 1.5, 0.58, 0.8, -0.1, 0.29, 0, hay[0], { shade: 0.95, tex: 1.3 }).add('box', 1.4, 0.56, 0.8, 0.1, 0.86, 0, hay[1], { ry: 0.12, tex: 1.3 }); }
      addCol(x, 0.55, z, 1.0, 0.58, 0.5, ry);
    }
  } else if (kind === 'mine') {
    if (tall) {
      if (R() < 0.5) { rock(R, 0, 1.2, 0, 2.2, 2.9, 1.8, th.rock); rock(R, 0.7, 0.5, 0.2, 1.3, 1.2, 1.2, th.rock); }
      else { crate(R, -0.4, 0, 1.15); crate(R, 0.7, 0, 1.05); crate(R, 0.05, 0, 1.05, 1.15); B.w.add('box', 0.2, 2.6, 0.2, -1.1, 1.3, 0, '#5a4030'); }
      addCol(x, 1.15, z, 1.0, 1.25, 0.65, ry);
    } else {
      if (R() < 0.55) {         // mine cart
        B.p.add('box', 1.9, 0.75, 1.1, 0, 0.75, 0, '#55504c').add('box', 2.0, 0.08, 1.2, 0, 1.13, 0, '#3a3634').add('box', 1.6, 0.2, 0.9, 0, 1.12, 0, '#2a2422');
        for (const wx of [-0.6, 0.6]) B.p.add('cyl', 0.5, 0.1, 0.5, wx, 0.25, 0.5, '#2a2a2e', { rx: H, seg: 8 });
      } else { rock(R, -0.3, 0.5, 0, 1.5, 1.25, 1.1, th.rock); rock(R, 0.65, 0.4, 0.1, 1.1, 0.95, 1.0, th.rock); }
      addCol(x, 0.56, z, 1.0, 0.6, 0.55, ry);
    }
  } else {
    if (tall) {
      if (th.depot && R() < 0.5) { crate(R, -0.45, 0, 1.2); crate(R, 0.7, 0, 1.1); crate(R, 0.1, 0, 1.1, 1.2); barrel(R, -1.25, 0.1); }
      else { rock(R, 0, 1.25, 0, 2.3, 3.0, 1.9, th.rock); rock(R, -0.8, 0.5, 0.2, 1.3, 1.2, 1.2, th.rock); }
      addCol(x, 1.15, z, 1.05, 1.25, 0.65, ry);
    } else {
      if (th.depot && R() < 0.5) { crate(R, -0.45, 0, 1.1); barrel(R, 0.62, 0.05); }
      else { rock(R, -0.3, 0.5, 0, 1.6, 1.25, 1.15, th.rock); rock(R, 0.7, 0.4, 0.1, 1.1, 0.95, 1.0, th.rock); }
      addCol(x, 0.56, z, 1.0, 0.6, 0.55, ry);
    }
  }
}

// A raised deck for sharpshooters.
function perchProp(x, z, ry, h, modern) {
  frameAll(x, 0, z, ry);
  if (modern) {           // steel scaffold with a sandbag wall
    const tower = put(M.scaffold, 0, 0, 0, flip(), { box: [2.7, h, 1.9] }), bags = put(M.bags, 0, h, 0.78, flip(), { box: [2.66, 0.84, 0.46] });
    if (tower && bags) { addCol(x, h + 0.4, z, 1.3, 0.45, 0.95, ry); return; }
    if (!tower) B.p.add('box', 2.6, 0.1, 1.8, 0, h - 0.05, 0, '#7a8088');
    if (!tower) {
      for (const px of [-1.2, 1.2]) for (const pz of [-0.8, 0.8]) B.p.add('box', 0.1, h, 0.1, px, h / 2, pz, '#565c64');
      B.p.add('box', 2.9, 0.07, 0.07, 0, h * 0.5, 0.8, '#565c64', { rz: 0.5 }).add('box', 2.9, 0.07, 0.07, 0, h * 0.5, 0.8, '#565c64', { rz: -0.5 });
    }
    if (!bags) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) B.p.add('box', 0.66, 0.27, 0.36, -0.98 + c * 0.66 + (r % 2 ? 0.16 : 0), h + 0.14 + r * 0.27, 0.82, r % 2 ? '#b3a27a' : '#a8976f');
    addCol(x, h + 0.4, z, 1.3, 0.45, 0.95, ry);
    return;
  }
  B.w.add('box', 2.6, 0.14, 1.8, 0, h - 0.07, 0, '#8a6038');
  for (const px of [-1.2, 1.2]) for (const pz of [-0.8, 0.8]) B.w.add('box', 0.14, h, 0.14, px, h / 2, pz, '#5a4030');
  B.w.add('box', 2.9, 0.1, 0.1, 0, h * 0.5, 0.8, '#5a4030', { rz: 0.5 });
  B.w.add('box', 2.6, 0.8, 0.1, 0, h + 0.42, 0.85, '#7a5230');
  addCol(x, h + 0.4, z, 1.3, 0.45, 0.95, ry);
}

function building(R, sc, side, half, w, depth, th) {
  const ry0 = W.ryAt(sc), ry = side < 0 ? ry0 : ry0 + PI;
  const p = W.at(sc, side * (half + depth / 2), 0, _a);
  const two = R() < 0.5, h = two ? 6.3 + R() * 1.2 : 4.3 + R() * 0.8, fz = depth / 2;
  const paint = pick(PAINT, R), raw = pick(WOOD, R), trim = R() < 0.5 ? '#e9dcc0' : '#4a3020';
  frameAll(p.x, 0, p.z, ry);
  B.w.add('box', w, h, depth, 0, h / 2, 0, paint, { shade: 0.9 + R() * 0.2 });
  const ph = 1.0 + R() * 1.1;
  B.w.add('box', w + 0.3, ph, 0.35, 0, h + ph / 2, fz - 0.1, paint).add('box', w + 0.55, 0.22, 0.5, 0, h + ph + 0.1, fz - 0.1, trim);
  B.w.add('box', w, 0.3, 2.4, 0, 0.15, fz + 1.2, raw, { shade: 0.9 });
  B.w.add('box', w + 0.2, 0.14, 2.7, 0, 3.05, fz + 1.25, '#5f4532', { rx: 0.1 });
  const posts = Math.max(2, Math.round(w / 3.4));
  for (let i = 0; i <= posts; i++) B.w.add('box', 0.16, 2.75, 0.16, -w / 2 + 0.2 + (i * (w - 0.4)) / posts, 1.65, fz + 2.3, '#4a3524');
  const doorX = (R() - 0.5) * (w - 3.5);
  B.p.add('box', 1.15, 2.25, 0.1, doorX, 1.42, fz + 0.04, '#2f2019').add('box', 1.35, 0.14, 0.14, doorX, 2.6, fz + 0.06, trim);
  const lit = th.lit ? '#ffcf7a' : null;
  const win = (x, y, ww, hh) => {
    if (Math.abs(x - doorX) < 1.3 && y < 2.6) return;
    const on = lit && R() < 0.6;
    (on ? B.g : B.p).add('box', ww, hh, 0.08, x, y, fz + 0.03, on ? lit : '#2a3340');
    B.w.add('box', ww + 0.2, 0.1, 0.12, x, y + hh / 2 + 0.05, fz + 0.05, trim).add('box', ww + 0.2, 0.1, 0.12, x, y - hh / 2 - 0.05, fz + 0.05, trim).add('box', 0.07, hh, 0.12, x, y, fz + 0.06, trim);
  };
  const nw = Math.max(1, Math.floor(w / 3.6));
  for (let i = 0; i < nw; i++) { const x = -w / 2 + ((i + 0.5) * w) / nw; win(x, 1.75, 1.0, 1.2); if (two) win(x, 4.75, 0.9, 1.25); }
  if (R() < 0.8) { const si = (R() * TEX.signNames.length) | 0; B.s.quad(Math.min(w - 1, 4.2), Math.min(w - 1, 4.2) * 0.25, 0, h + ph / 2 + 0.02, fz + 0.09, 0, TEX.signRect(si)); }
  addCol(p.x, h / 2, p.z, w / 2, h / 2 + 1.2, depth / 2, ry);
}

function waterTower(R, x, z) {
  frameAll(x, 0, z, R() * 3);
  for (const px of [-1.4, 1.4]) for (const pz of [-1.4, 1.4]) B.w.add('box', 0.25, 9, 0.25, px, 4.5, pz, '#4a3524');
  B.w.add('cyl', 4.4, 3.4, 4.4, 0, 10.6, 0, '#8a5a34', { seg: 10 });
  B.p.add('cone', 5.0, 1.6, 5.0, 0, 13.1, 0, '#4a3020', { seg: 10 }).add('cyl', 4.5, 0.15, 4.5, 0, 9.6, 0, '#3a3a40', { seg: 10 }).add('cyl', 4.5, 0.15, 4.5, 0, 11.6, 0, '#3a3a40', { seg: 10 });
}

function boxcar(R, x, z, ry) {
  frameAll(x, 0, z, ry);
  const c = pick(['#7a2f2a', '#3f5a4a', '#5a4a3a', '#6a4a2a'], R);
  B.w.add('box', 9.2, 2.9, 2.7, 0, 2.25, 0, c, { tex: 2.4 });
  B.p.add('box', 9.5, 0.18, 3.0, 0, 3.78, 0, '#2c2a2e').add('box', 9.2, 0.35, 2.4, 0, 0.72, 0, '#2a2628');
  B.w.add('box', 2.2, 2.4, 0.1, 0.6, 2.15, 1.38, c, { shade: 0.7 });
  for (const wx of [-3.4, -2.2, 2.2, 3.4]) for (const wz of [-1.1, 1.1]) B.p.add('cyl', 0.95, 0.14, 0.95, wx, 0.48, wz, '#1f1d22', { rx: H, seg: 10 });
  addCol(x, 2.1, z, 4.6, 1.9, 1.4, ry);
}

// ---------- scenery generators ----------
function genTown(L, R, th, glows) {
  const half = 8.6;
  for (const side of [-1, 1]) {
    let s = -18;
    while (s < L.end + 30) {
      const w = 8 + R() * 6, depth = 7 + R() * 4, gap = R() < 0.22 ? 2.5 + R() * 2.5 : 0.4;
      building(R, s + w / 2, side, half, w, depth, th);
      s += w + gap;
    }
    for (let s2 = -8; s2 < L.end + 24; s2 += 6 + R() * 7) {
      const p = W.at(s2, side * (half - 2.75), 0, _a), ry = W.ryAt(s2);
      frameAll(p.x, 0, p.z, ry);
      const t = R();
      if (t < 0.34) { B.w.add('box', 0.14, 1.1, 0.14, -1, 0.55, 0, '#4a3524').add('box', 0.14, 1.1, 0.14, 1, 0.55, 0, '#4a3524').add('box', 2.4, 0.12, 0.12, 0, 1.0, 0, '#5a4030'); }
      else if (t < 0.62) { lampPost(0, 0, th.lit, null); if (th.lit) glows.push(p.x + Math.cos(ry) * 0.55, 3.05, p.z - Math.sin(ry) * 0.55, 1, 0.75, 0.4); }
      else if (t < 0.85) { barrel(R, 0, 0); if (R() < 0.5) barrel(R, 0.8, 0.2); }
      else cactus(R, 0, 0);
    }
  }
  for (let i = 0; i < 3; i++) { const p = W.at(20 + R() * (L.end - 10), (R() < 0.5 ? -1 : 1) * (half + 22 + R() * 14), 0, _a); waterTower(R, p.x, p.z); }
}

function genMine(L, R, th, glows) {
  const stops = L.stops;
  L.wallHalf = (s) => { let k = 0; for (const st of stops) k = Math.max(k, smooth((s - (st.s - 5)) / 5) * (1 - smooth((s - (st.s + 23)) / 5))); return 5.2 + 5.2 * k; };
  const dark = '#151010';
  for (let s = -16; s < L.end + 30; s += 2.2) {
    const wh = L.wallHalf(s);
    for (const side of [-1, 1]) {
      const p = W.at(s + R(), side * (wh + 1.7 + R() * 0.9), 0, _a);
      B.p.frame(0, 0, 0, 0).noFrame();
      rock(R, p.x, 2.4 + R(), p.z, 3.8 + R() * 1.8, 6.6 + R() * 2.4, 3.8 + R() * 1.8, th.rock);
      if (R() < 0.5) { const q = W.at(s, side * (wh + 0.5 + R() * 0.4), 0, _b); rock(R, q.x, 0.4, q.z, 1.2 + R(), 1 + R(), 1.2 + R(), th.rock); }
    }
  }
  for (let s = -16; s < L.end + 30; s += 3.4) {
    const wh = L.wallHalf(s), p = W.at(s, 0, 0, _a), ry = W.ryAt(s);
    B.p.frame(p.x, 0, p.z, ry);
    T('caverock').add('dod', 5.5, 2.6, wh * 2 + 7, 0, 6.5 + R() * 0.5, 0, pick(th.rock, R), { tex: 4.5, ry: R() * 0.3, shade: 0.55 + R() * 0.2 });
    B.p.add('box', 4, 12, 1.5, 0, 4, wh + 4.4, dark).add('box', 4, 12, 1.5, 0, 4, -(wh + 4.4), dark).add('box', 4, 1, wh * 2 + 10, 0, 8.2, 0, dark);
    B.p.noFrame();
    addCol(...W.at(s, wh + 2.4, 3, _b).toArray(), 1.8, 4, 1.4, ry);
    addCol(...W.at(s, -(wh + 2.4), 3, _b).toArray(), 1.8, 4, 1.4, ry);
  }
  let k = 0;
  for (let s = -10; s < L.end + 26; s += 7, k++) {      // timber frames with lanterns
    const wh = L.wallHalf(s) - 0.3, p = W.at(s, 0, 0, _a), ry = W.ryAt(s);
    frameAll(p.x, 0, p.z, ry);
    B.w.add('box', 0.32, 5.0, 0.32, 0, 2.5, wh, '#6a4a30').add('box', 0.32, 5.0, 0.32, 0, 2.5, -wh, '#6a4a30').add('box', 0.34, 0.34, wh * 2 + 0.8, 0, 5.05, 0, '#5a3f28');
    B.w.add('box', 0.2, 0.2, 1.6, 0, 4.5, wh - 0.6, '#5a3f28', { rx: 0.8 }).add('box', 0.2, 0.2, 1.6, 0, 4.5, -(wh - 0.6), '#5a3f28', { rx: -0.8 });
    const lz = (k % 2 ? 1 : -1) * (wh - 0.5), q = W.at(s, lz, 4.25, _b);
    B.g.add('box', 0.24, 0.32, 0.24, 0, 4.25, lz, '#ffc86a');
    glows.push(q.x, q.y, q.z, 1, 0.72, 0.36);
  }
  for (let s = -14; s < L.end + 28; s += 1) {             // cart track
    const p = W.at(s, 0, 0, _a), ry = W.ryAt(s);
    frameAll(p.x, 0, p.z, ry);
    B.w.add('box', 0.22, 0.07, 1.7, 0, 0.035, 0, '#4a3524');
    B.p.add('box', 1.02, 0.09, 0.08, 0, 0.11, 0.6, '#77706c').add('box', 1.02, 0.09, 0.08, 0, 0.11, -0.6, '#77706c');
  }
  if (th.crystal) {
    for (let s = 4; s < L.end + 20; s += 5 + R() * 5) {
      const side = R() < 0.5 ? -1 : 1, p = W.at(s, side * (L.wallHalf(s) - 0.2), 0, _a);
      const c = R() < 0.75 ? '#4fe6d0' : '#c77dff';
      for (let i = 0; i < 4; i++) B.g.noFrame().add('cone', 0.3 + R() * 0.3, 0.9 + R() * 1.5, 0.3 + R() * 0.3, p.x + (R() - 0.5) * 1.1, 0.5 + R() * 0.4, p.z + (R() - 0.5) * 1.1, c, { rx: (R() - 0.5) * 0.9, rz: (R() - 0.5) * 0.9, seg: 5, shade: 0.55 + R() * 0.4 });
      _col.set(c); glows.push(p.x, 1.0, p.z, _col.r * 0.6, _col.g * 0.6, _col.b * 0.6);
    }
  }
}

function genCanyon(L, R, th, glows) {
  const seed = R() * 10;
  L.wallHalf = (s) => 11.5 + 2 * Math.sin(s * 0.07 + seed);
  for (let s = -24; s < L.end + 40; s += 4.6) {
    for (const side of [-1, 1]) {
      const wh = L.wallHalf(s), hh = 10 + R() * 9;
      const p = W.at(s + R() * 2, side * (wh + 4.5 + R() * 2.5), 0, _a);
      B.p.noFrame();
      rock(R, p.x, hh * 0.34, p.z, 9 + R() * 5, hh, 9 + R() * 5, th.rock);
      const q = W.at(s + R() * 3, side * (wh + 11 + R() * 5), 0, _b);
      rock(R, q.x, hh * 0.7, q.z, 12 + R() * 6, hh * 1.5, 12 + R() * 6, th.rock);
      if (R() < 0.6) { const r2 = W.at(s + R() * 4, side * (wh - 0.5 - R() * 1.5), 0, _b); rock(R, r2.x, 0.5, r2.z, 1.4 + R() * 1.6, 1.2 + R() * 1.3, 1.4 + R() * 1.6, th.rock); }
      addCol(p.x, 5, p.z, 4.2, 8, 4.2, W.ryAt(s));
    }
  }
  for (let s = -6; s < L.end + 26; s += 5 + R() * 6) {
    const side = R() < 0.5 ? -1 : 1, p = W.at(s, side * (L.wallHalf(s) - 1.5 - R() * 2.5), 0, _a);
    frameAll(p.x, 0, p.z, R() * 3);
    cactus(R, 0, 0);
  }
  if (th.depot) {
    for (let s = -14; s < L.end + 30; s += 1) {
      const p = W.at(s, -9.2, 0, _a), ry = W.ryAt(s);
      frameAll(p.x, 0, p.z, ry);
      B.w.add('box', 0.24, 0.1, 2.2, 0, 0.05, 0, '#3a2a20');
      B.p.add('box', 1.02, 0.11, 0.09, 0, 0.15, 0.72, '#8a8480').add('box', 1.02, 0.11, 0.09, 0, 0.15, -0.72, '#8a8480');
    }
    for (let s = -8; s < L.end + 24; s += 10.2) { if (R() < 0.28) continue; const p = W.at(s, -9.2, 0, _a); boxcar(R, p.x, p.z, W.ryAt(s)); }
    for (let s = 2; s < L.end + 20; s += 13 + R() * 6) {
      const p = W.at(s, 9.6, 0, _a), ry = W.ryAt(s);
      frameAll(p.x, 0, p.z, ry);
      lampPost(0, 0, true, null);
      glows.push(p.x + Math.cos(ry) * 0.55, 3.05, p.z - Math.sin(ry) * 0.55, 1, 0.7, 0.38);
      if (R() < 0.6) { crate(R, 1.2, 0.3, 1.1); crate(R, 2.2, 0.1, 0.9); }
    }
  } else {
    for (let s = 10; s < L.end + 10; s += 24 + R() * 12) {      // campfires
      const p = W.at(s, (R() < 0.5 ? -1 : 1) * (7.5 + R() * 1.5), 0, _a);
      B.p.noFrame(); B.g.noFrame();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; B.p.add('ico', 0.35, 0.28, 0.35, p.x + Math.cos(a) * 0.5, 0.1, p.z + Math.sin(a) * 0.5, '#5a5560'); }
      B.g.add('cone', 0.4, 0.7, 0.4, p.x, 0.4, p.z, '#ff9a3a', { seg: 5 }).add('cone', 0.22, 0.5, 0.22, p.x + 0.1, 0.35, p.z + 0.05, '#ffd86a', { seg: 5 });
      glows.push(p.x, 0.7, p.z, 1, 0.55, 0.2);
    }
  }
}

// ---------- Harbor City scenery: port, city and indoor ----------
const CONT = ['#a8432f', '#2f5f8a', '#3f7a4a', '#c8792a', '#8a8f96', '#b33a3a', '#2a6a70', '#d0c8b0'];
const CARS = ['#b03a34', '#2f5f8a', '#d8d4c8', '#2a2c30', '#7a8088', '#3f7a4a', '#c8a02a'];
const CONC = '#b4b1a8';
const SHUT = ['#b8bcc2', '#9aa3ad', '#8d99a6', '#a8a08e', '#7f8a80', '#a3927f'];

// A shipping container. Its long side runs along the frame's X.
function container(R, x, y, z, ry, col) {
  frameAll(x, y, z, ry);
  const c = col || pick(CONT, R), shade = 0.82 + R() * 0.28;
  if (put(M.conts, 0, 0, 0, flip(), { box: [6.06, 2.59, 2.44] }, tint(c, shade))) return;
  B.w.add('box', 6.06, 2.59, 2.44, 0, 1.295, 0, c, { tex: 3.4, shade });
  B.p.add('box', 0.1, 2.3, 0.08, 3.04, 1.3, 0.55, '#2a2c30').add('box', 0.1, 2.3, 0.08, 3.04, 1.3, -0.55, '#2a2c30');
}
// A parked car in the current frame, long side along X. Returns how tall it is.
// low: it is cover that enemies crouch behind and fire over, so no vans and nothing over 1.5 m.
function carParts(R, col, low) {
  const car = put(low ? M.lowCars : M.cars, 0, 0, 0, flip(), { in: low ? [4.3, 1.5, 1.95] : [4.5, 2.1, 2.0] }, tint(col));
  if (car) return car.h;
  B.p.add('box', 4.2, 0.62, 1.8, 0, 0.64, 0, col).add('box', 2.2, 0.56, 1.6, -0.2, 1.22, 0, col, { shade: 0.9 });
  B.p.add('box', 2.26, 0.36, 1.64, -0.2, 1.2, 0, '#1a222e');
  for (const wx of [-1.3, 1.3]) for (const wz of [-0.86, 0.86]) B.p.add('cyl', 0.68, 0.22, 0.68, wx, 0.34, wz, '#1b1c20', { rx: H, seg: 10 });
  B.g.add('box', 0.06, 0.14, 0.34, 2.11, 0.72, 0.6, '#fff2c0').add('box', 0.06, 0.14, 0.34, 2.11, 0.72, -0.6, '#fff2c0');
  B.g.add('box', 0.06, 0.12, 0.3, -2.11, 0.74, 0.62, '#c8302a').add('box', 0.06, 0.12, 0.3, -2.11, 0.74, -0.62, '#c8302a');
  return 1.44;
}
function jersey(x, z, col) {
  if (put(col ? M.plastic : M.jersey, x, 0, z, flip(), { box: [2.0, 0.92, 0.62] })) return;
  B.p.add('box', 2.0, 0.34, 0.62, x, 0.17, z, col || CONC, { shade: 0.92 }).add('box', 2.0, 0.6, 0.3, x, 0.62, z, col || CONC);
  B.p.add('box', 2.0, 0.12, 0.32, x, 0.5, z, '#d8b84a');
}
function drum(R, x, y, z, col) {
  const c = col || pick(['#2f5f8a', '#b03a34', '#3f7a4a', '#5a5f66'], R);
  if (put(M.drums, x, y, z, spin(), { box: [0.6, 0.9, 0.6] }, tint(c).lerp(WHITE, 0.25))) return;
  B.p.add('cyl', 0.6, 0.9, 0.6, x, y + 0.45, z, c, { seg: 9 });
  B.p.add('cyl', 0.63, 0.04, 0.63, x, y + 0.3, z, '#2a2c30', { seg: 9 }).add('cyl', 0.63, 0.04, 0.63, x, y + 0.62, z, '#2a2c30', { seg: 9 });
}
function cases(R, x, z, w, h, d, y0) {
  const c = pick(['#4c5a3a', '#5a6248', '#3a3f46', '#6a5a3a', '#b08a5a'], R), ry = R() * 0.2, shade = 0.9 + R() * 0.2;
  if (put(M.crates, x, y0 || 0, z, ry + flip(), { box: [w, h, d], any: true })) return;
  B.p.add('box', w, h, d, x, (y0 || 0) + h / 2, z, c, { ry, shade });
}
const WHITE = new THREE.Color(1, 1, 1);

function coverModern(kind, tall, R, x, z, ry, th) {
  frameAll(x, 0, z, ry);
  const t = (R() * 3) | 0;
  if (tall) {
    if (kind === 'city') {
      if (t === 0) { if (!put(M.wall, 0, 0, 0, flip(), { box: [2.0, 2.4, 0.95] })) B.p.add('box', 2.0, 2.4, 0.45, 0, 1.2, 0, CONC).add('box', 2.1, 0.5, 0.9, 0, 0.25, 0, '#a5a29a').add('box', 1.2, 0.22, 0.47, 0.1, 1.55, 0, '#c8442a'); }
      else if (t === 1) {
        if (!put(M.kiosk, 0, 0, 0, 0, { box: [2.1, 2.5, 1.5] })) { B.p.add('box', 2.0, 2.3, 1.3, 0, 1.15, 0, '#3f6f8f').add('box', 2.3, 0.14, 1.7, 0, 2.38, 0.1, '#2a3038').add('box', 1.5, 0.8, 0.06, 0, 1.5, 0.66, '#1a2029'); B.g.add('box', 1.5, 0.22, 0.06, 0, 2.08, 0.67, '#ffd35a'); }
      } else {
        if (!put(M.column, -0.25, 0, 0, spin(), { h: 3.0, var: 0.04 })) B.p.add('cyl', 1.3, 2.6, 1.3, -0.25, 1.3, 0, '#c9c2a8', { seg: 10 }).add('cone', 1.5, 0.4, 1.5, -0.25, 2.8, 0, '#3a3f46', { seg: 10 });
        if (!put(M.bin, 0.85, 0, 0.1, spin(), { h: 1.0 })) B.p.add('box', 0.62, 1.0, 0.62, 0.8, 0.5, 0.1, '#2f5f3f');
      }
    } else if (kind === 'port') {
      if (t === 0) { for (const dx of [-0.42, 0.42]) { drum(R, dx, 0, 0); drum(R, dx, 0.92, 0); } drum(R, 1.1, 0, 0.1); }
      else if (t === 1) { if (!put(M.reel, 0, 0, 0, flip(), { in: [2.2, 2.15, 1.2] })) { B.w.add('cyl', 2.1, 1.0, 2.1, 0, 1.05, 0, '#a07a4a', { rx: H, seg: 12 }); B.p.add('cyl', 0.8, 1.2, 0.8, 0, 1.05, 0, '#3a3f46', { rx: H, seg: 8 }); } }
      else { cases(R, 0, 0, 2.0, 0.8, 1.1); cases(R, 0.05, 0, 1.8, 0.75, 1.0, 0.8); cases(R, -0.1, 0, 1.5, 0.7, 0.95, 1.55); }
    } else {
      if (t === 0) {         // shelving rack
        const old = () => {
          for (const px of [-0.95, 0.95]) B.p.add('box', 0.08, 2.4, 0.8, px, 1.2, 0, '#c8642a');
          for (const sy of [0.12, 0.92, 1.72]) { B.p.add('box', 1.9, 0.06, 0.8, 0, sy, 0, '#5a5f66'); cases(R, -0.45, 0, 0.8, 0.55, 0.7, sy + 0.03); cases(R, 0.45, 0, 0.75, 0.62, 0.7, sy + 0.03); }
        };
        if (put(M.racks, 0, 0, 0, 0, { box: [2.0, 2.4, 0.85] })) ghost(old); else old();
      } else if (t === 1) {   // a pair of vending machines on a platform, switchgear cabinets in the garage
        const metro = th.style === 'metro', pair = metro ? M.vend : M.cabinet;
        const fit = { box: [0.95, 1.95, 0.75] }, a = put(pair, -0.5, 0, 0, 0, fit);
        const b = a && (put(pair.filter((n) => n !== a.n), 0.5, 0, 0, 0, fit) || put([a.n], 0.5, 0, 0, 0, fit));      // two different machines where there are two
        if (!a || !b) { B.p.add('box', 0.95, 1.95, 0.75, -0.5, 0.98, 0, metro ? '#b03a34' : '#8a8f96').add('box', 0.95, 1.95, 0.75, 0.5, 0.98, 0, metro ? '#2f5f8a' : '#70757d'); B.g.add('box', 0.6, 0.8, 0.04, -0.5, 1.3, 0.38, '#cfe6ff').add('box', 0.6, 0.8, 0.04, 0.5, 1.3, 0.38, '#ffe6b0'); }
      }
      else { cases(R, -0.45, 0, 1.1, 1.1, 1.0); cases(R, 0.62, 0, 1.0, 1.0, 1.0); cases(R, 0.05, 0, 1.0, 1.0, 0.95, 1.1); }
    }
    addCol(x, 1.15, z, 1.0, 1.2, 0.6, ry);
  } else {
    let wide = false;
    if (kind === 'city' || (kind === 'indoor' && th.style === 'garage')) {
      if (t === 0) { carParts(R, pick(CARS, R), true); wide = true; }
      else if (t === 1) { jersey(0, 0); if (!put(M.cone, 1.25, 0, 0.2, spin(), { h: 0.62 })) B.p.add('cone', 0.34, 0.6, 0.34, 1.25, 0.3, 0.2, '#e0662a', { seg: 8 }); }
      else if (!put(M.dumps, 0, 0, 0, flip(), { box: [2.0, 1.25, 1.1] })) { B.p.add('box', 1.9, 1.0, 1.0, 0, 0.62, 0, '#2f5f3f').add('box', 2.0, 0.1, 1.1, 0, 1.17, 0, '#24482f', { rx: 0.06 }); for (const wx of [-0.8, 0.8]) B.p.add('cyl', 0.2, 0.1, 0.2, wx, 0.1, 0.45, '#1b1c20', { rx: H }); }
    } else if (kind === 'port') {
      if (t === 0) jersey(0, 0);
      else if (t === 1) {
        const old = () => { B.w.add('box', 1.3, 0.14, 1.1, -0.3, 0.07, 0, '#9a7a4a'); cases(R, -0.3, 0, 1.15, 0.95, 0.95, 0.14); };
        if (put(M.pallets, -0.3, 0, 0, flip(), { in: [1.35, 1.2, 1.15] })) ghost(old); else old();
        drum(R, 0.78, 0, 0.05);
      }
      else { for (const dx of [-0.66, 0, 0.66]) drum(R, dx, 0, 0); B.p.add('box', 2.0, 0.16, 0.7, 0, 0.98, 0, '#9a7a4a'); }
    } else {
      if (t === 0) {          // platform bench and a litter bin
        if (!put(M.bench, 0, 0, 0, 0, { box: [2.0, 0.95, 0.62] })) { B.p.add('box', 2.0, 0.1, 0.5, 0, 0.48, 0, '#5a6a7a').add('box', 2.0, 0.6, 0.08, 0, 0.82, -0.22, '#5a6a7a'); for (const px of [-0.85, 0.85]) B.p.add('box', 0.1, 0.48, 0.44, px, 0.24, 0, '#3a3f46'); }
        if (!put(M.bin, 1.35, 0, 0, spin(), { h: 0.95 })) B.p.add('cyl', 0.5, 0.95, 0.5, 1.35, 0.48, 0, '#3a3f46');
      }
      else if (t === 1) jersey(0, 0, '#d8662a');
      else { cases(R, -0.45, 0, 1.1, 1.1, 1.0); cases(R, 0.6, 0.05, 0.95, 0.9, 0.9); }
    }
    addCol(x, wide ? 0.7 : 0.55, z, wide ? 2.05 : 1.0, wide ? 0.72 : 0.58, wide ? 0.9 : 0.5, ry);
  }
}

function genPort(L, R, th, glows) {
  L.wallHalf = () => 11.5;
  for (const side of [-1, 1]) {
    let s = -24;
    while (s < L.end + 44) {
      const gap = R() < 0.18 ? 2.5 + R() * 3 : 0.25, ry = W.ryAt(s + 3);
      const p = W.at(s + 3.03, side * (12.7 + R() * 1.1), 0, _a), n = 1 + ((R() * 3) | 0);
      for (let k = 0; k < n; k++) container(R, p.x, k * 2.59, p.z, ry + (R() - 0.5) * 0.04);
      addCol(p.x, n * 1.3, p.z, 3.03, n * 1.3, 1.22, ry);
      const q = W.at(s + 3.03 + R() * 2, side * (15.7 + R() * 1.2), 0, _b), m = 2 + ((R() * 3) | 0);
      for (let k = 0; k < m; k++) container(R, q.x, k * 2.59, q.z, ry);
      if (R() < 0.55) { const r3 = W.at(s + 3.03, side * (18.9 + R()), 0, _b), m3 = 3 + ((R() * 3) | 0); for (let k = 0; k < m3; k++) container(R, r3.x, k * 2.59, r3.z, ry); }
      s += 6.06 + gap;
    }
  }
  for (let s = -6; s < L.end + 28; s += 5 + R() * 7) {          // yard clutter along the stacks
    const side = R() < 0.5 ? -1 : 1, p = W.at(s, side * (8.6 + R() * 1.8), 0, _a);
    frameAll(p.x, 0, p.z, W.ryAt(s) + (R() - 0.5) * 0.5);
    const t = R();
    if (t < 0.35) { drum(R, 0, 0, 0); drum(R, 0.7, 0, 0.2); if (R() < 0.5) drum(R, 0.3, 0, 0.75); }
    else if (t < 0.65) {
      const old = () => { B.w.add('box', 1.3, 0.14, 1.1, 0, 0.07, 0, '#9a7a4a'); cases(R, 0, 0, 1.15, 0.9, 0.95, 0.14); };
      if (put(M.pallets, 0, 0, 0, flip(), { in: [1.35, 1.2, 1.15] })) ghost(old); else old();
    }
    else if (t < 0.85) jersey(0, 0);
    else if (!put(M.forklift, 0, 0, 0.3, H + flip(), { l: 3.3 })) {                 // forklift
      B.p.add('box', 1.2, 0.9, 2.0, 0, 0.75, 0, '#d8a02a').add('box', 1.1, 1.1, 0.1, 0, 1.7, -0.5, '#2a2c30').add('box', 1.1, 0.08, 1.2, 0, 2.25, 0, '#2a2c30');
      B.p.add('box', 0.1, 2.3, 0.1, -0.4, 1.15, 1.05, '#3a3f46').add('box', 0.1, 2.3, 0.1, 0.4, 1.15, 1.05, '#3a3f46').add('box', 0.12, 0.06, 1.1, -0.3, 0.2, 1.6, '#3a3f46').add('box', 0.12, 0.06, 1.1, 0.3, 0.2, 1.6, '#3a3f46');
      for (const wz of [-0.6, 0.65]) for (const wx of [-0.62, 0.62]) B.p.add('cyl', 0.6, 0.2, 0.6, wx, 0.3, wz, '#1b1c20', { rz: H, seg: 8 });
    }
  }
  for (let s = 4, k = 0; s < L.end + 24; s += 26, k++) {        // flood lights
    const side = k % 2 ? 1 : -1, p = W.at(s, side * 10.6, 0, _a);
    frameAll(p.x, 0, p.z, W.ryAt(s));
    B.p.add('cyl', 0.24, 10, 0.24, 0, 5, 0, '#565c64', { seg: 6 }).add('box', 0.5, 0.3, 1.4, 0, 10.1, 0, '#2a2c30');
    B.g.add('box', 0.4, 0.1, 1.2, 0, 9.92, 0, th.lit ? '#fff2c8' : '#8a8a80');
    if (th.lit) glows.push(p.x, 9.8, p.z, 1, 0.9, 0.68);
  }
  for (let s = -10; s < L.end + 26; s += 4) for (const lat of [-3.4, 3.4]) {      // painted lane dashes
    const p = W.at(s, lat, 0, _a);
    frameAll(p.x, 0, p.z, W.ryAt(s));
    B.p.add('box', 1.8, 0.02, 0.16, 0, 0.012, 0, '#d8b84a');
  }
  for (let i = 0; i < 4; i++) {                                 // gantry cranes far off
    const sc = 10 + R() * L.end, p = W.at(sc, (i % 2 ? 1 : -1) * (40 + R() * 30), 0, _a), c = pick(['#c8572a', '#2f6f8f', '#c8a02a'], R);
    frameAll(p.x, 0, p.z, W.ryAt(sc) + H);
    for (const px of [-9, 9]) for (const pz of [-6, 6]) T('metal').add('box', 1.2, 34, 1.2, px, 17, pz, c, { tex: 5 });
    T('metal').add('box', 42, 2.4, 3, 5, 35, 0, c, { tex: 5 }).add('box', 20, 1.2, 14, 0, 22, 0, c, { shade: 0.8, tex: 5 });
    B.p.add('box', 3, 3, 3, 2, 32.5, 0, '#2a2c30');
  }
}

function genCity(L, R, th, glows) {
  const half = 10;
  L.wallHalf = () => half;
  const TINT = ['#9aa0aa', '#7d8794', '#a89c8c', '#6c7480', '#b0aaa0', '#8a7f8f'];
  for (const side of [-1, 1]) {
    let s = -28;
    while (s < L.end + 44) {
      // Sizes are whole numbers of the 3 m window bay, so the window grid of a building front meets its corners cleanly.
      const w = Math.round((12 + R() * 10) / 3) * 3, depth = Math.round((12 + R() * 6) / 3) * 3, h = Math.round((13 + R() * 26) / 3) * 3, gap = R() < 0.15 ? 4 + R() * 2 : 0.3;
      const sc = s + w / 2, ry0 = W.ryAt(sc), ry = side < 0 ? ry0 : ry0 + PI, fz = depth / 2;
      const p = W.at(sc, side * (half + depth / 2), 0, _a);
      frameAll(p.x, 0, p.z, ry);
      const wall = pick(TINT, R), sh = 0.8 + R() * 0.35, kind = 1 + ((RV() * 3) | 0);
      // A photo front has its own colour, so its paint is pulled most of the way to white; the drawn stand-in keeps the old greys.
      T('facade' + kind).add('box', w, h, depth, 0, h / 2, 0, photoOn() ? lighten(wall, 0.72) : wall, { tex: 12, shade: photoOn() ? 0.86 + (sh - 0.8) * 0.5 : sh });
      // Street level: a bay every 3 m between concrete piers, each a rolled-down shutter or a dark shop window.
      for (let k = 0; k * 3 < w - 0.1; k++) {
        const bx = -w / 2 + 1.5 + k * 3;
        if (RV() < 0.62) T('shutter').add('box', 2.62, 2.75, 0.3, bx, 1.5, fz + 0.05, pick(SHUT, RV), { tex: 2.4, shade: 0.85 + RV() * 0.2 });
        else { B.p.add('box', 2.62, 2.75, 0.3, bx, 1.5, fz + 0.05, '#10151c'); if (th.lit && RV() < 0.45) B.g.add('box', 2.3, 1.5, 0.06, bx, 1.55, fz + 0.2, pick(['#ffe2a8', '#cfe6ff', '#ffd0a0'], RV), { shade: 0.32 + RV() * 0.2 }); }
      }
      for (let k = 0; k * 3 <= w + 0.1; k++) T('concrete').add('box', 0.42, 3.1, 0.42, -w / 2 + k * 3, 1.55, fz + 0.02, '#8a8d92', { tex: 2.5 });
      B.p.add('box', w, 0.3, 0.5, 0, 3.3, fz + 0.1, '#3a3f46');
      if (R() < 0.7) B.p.add('box', w * 0.55, 0.16, 1.5, (R() - 0.5) * w * 0.3, 3.0, fz + 0.75, pick(['#b33a3a', '#2f6f8f', '#3f7a4a', '#c8a02a'], R), { rx: 0.2 });
      if (th.lit && R() < 0.7) B.g.add('box', w * (0.25 + R() * 0.3), 0.6, 0.12, (R() - 0.5) * w * 0.3, 3.95, fz + 0.14, pick(['#ff5a6a', '#5ad0ff', '#ffd35a', '#8aff9a', '#ff9a3a'], R));
      if (th.lit && R() < 0.5) B.g.add('box', 2.2, 2.0, 0.08, (R() - 0.5) * (w - 3), 1.7, fz + 0.22, '#ffe2a8', { shade: 0.6 });
      if (R() < 0.6) B.p.add('box', 2.4, 1.6, 2.4, (R() - 0.5) * (w - 3), h + 0.8, (R() - 0.5) * (depth - 3), '#5a5f66');
      addCol(p.x, h / 2, p.z, w / 2, h / 2, depth / 2, ry);
      s += w + gap;
    }
    for (let s2 = -24; s2 < L.end + 38; s2 += 2) {               // pavement
      const p = W.at(s2 + 1, side * (half - 1.1), 0, _a);
      frameAll(p.x, 0, p.z, W.ryAt(s2 + 1));
      T('pavement').add('box', 2.06, 0.16, 2.2, 0, 0.08, 0, '#9a9ca1', { shade: 0.9 + R() * 0.14, tex: 2 });
    }
    for (let s2 = -8; s2 < L.end + 28; s2 += 7 + R() * 9) {      // parked cars
      const ry = W.ryAt(s2) + (side > 0 ? PI : 0), p = W.at(s2, side * (half - 3.25), 0, _a);
      frameAll(p.x, 0, p.z, ry);
      const ch = carParts(R, pick(CARS, R)) / 2;
      addCol(p.x, ch, p.z, 2.1, ch, 0.9, ry);
    }
  }
  for (let s = -10; s < L.end + 26; s += 4) { const p = W.at(s, 0, 0, _a); frameAll(p.x, 0, p.z, W.ryAt(s)); B.p.add('box', 1.8, 0.02, 0.14, 0, 0.012, 0, '#d8d2b0'); }
  for (let s = 2, k = 0; s < L.end + 28; s += 15, k++) {        // street lamps
    const side = k % 2 ? 1 : -1, p = W.at(s, side * (half - 2.05), 0, _a), ry = W.ryAt(s);
    frameAll(p.x, 0, p.z, ry);
    B.p.add('cyl', 0.16, 6.4, 0.16, 0, 3.2, 0, '#3a3f46', { seg: 6 }).add('box', 0.1, 0.1, 1.5, 0, 6.35, -side * 0.7, '#3a3f46');
    B.g.add('box', 0.3, 0.1, 0.5, 0, 6.25, -side * 1.3, th.lit ? '#ffe2a8' : '#8a8a80');
    if (th.lit) { const q = W.at(s, side * (half - 3.35), 6.15, _b); glows.push(q.x, q.y, q.z, 1, 0.78, 0.45); }
  }
}

function genIndoor(L, R, th, glows) {
  const stops = L.stops, metro = th.style === 'metro', H0 = 5.4;
  L.wallHalf = (s) => { let k = 0; for (const st of stops) k = Math.max(k, smooth((s - (st.s - 6)) / 5) * (1 - smooth((s - (st.s + 24)) / 5))); return 6.2 + 5.3 * k; };
  for (let s = -18; s < L.end + 32; s += 3) {                   // walls and ceiling, a slab at a time
    const wh = L.wallHalf(s + 1.5), p = W.at(s + 1.5, 0, 0, _a), ry = W.ryAt(s + 1.5);
    frameAll(p.x, 0, p.z, ry);
    for (const side of [-1, 1]) {
      T(metro ? 'tiles' : 'concrete').add('box', 3.25, H0, 0.7, 0, H0 / 2, side * (wh + 0.35), pick(th.wall, R), { shade: 0.88 + R() * 0.2, tex: metro ? 1.5 : 3 });
      B.p.add('box', 3.25, 0.3, 0.74, 0, 1.3, side * (wh + 0.34), th.stripe);
      if (metro) B.p.add('box', 3.25, 0.9, 0.74, 0, 0.45, side * (wh + 0.34), '#3a4654');
      addCol(...W.at(s + 1.5, side * (wh + 0.35), H0 / 2, _b).toArray(), 1.65, H0 / 2, 0.4, ry);
    }
    T('concrete').add('box', 3.25, 0.5, wh * 2 + 2, 0, H0 + 0.25, 0, '#4a4d52', { shade: 0.75 + R() * 0.2, tex: 4 });
  }
  for (let s = -12, k = 0; s < L.end + 28; s += 6, k++) {       // beams, pillars, strip lights and pipes
    const wh = L.wallHalf(s), p = W.at(s, 0, 0, _a), ry = W.ryAt(s);
    frameAll(p.x, 0, p.z, ry);
    T('concrete').add('box', 0.5, 0.45, wh * 2, 0, H0 - 0.22, 0, '#5a5d62', { tex: 3 });
    for (const side of [-1, 1]) { T('concrete').add('box', 0.6, H0, 0.6, 0, H0 / 2, side * (wh - 0.3), '#8a8d92', { tex: 2.5 }); B.p.add('box', 0.64, 0.9, 0.64, 0, 0.45, side * (wh - 0.3), th.stripe); }
    const lz = (k % 2 ? 1 : -1) * Math.min(2.6, wh * 0.4), q = W.at(s, lz, H0 - 0.6, _b);
    B.g.add('box', 0.22, 0.1, 2.4, 0, H0 - 0.5, lz, '#f2f6ff');
    glows.push(q.x, q.y, q.z, 0.72, 0.8, 1.0);
    B.p.add('cyl', 0.2, 6.1, 0.2, 3, H0 - 0.8, -(wh - 1.0), metro ? '#5a6a7a' : '#8a4a3a', { rz: H, seg: 6 });
  }
  if (metro) {
    for (let s = -14; s < L.end + 28; s += 1) {                 // track down the middle, platform edges either side
      const p = W.at(s, 0, 0, _a), ry = W.ryAt(s);
      frameAll(p.x, 0, p.z, ry);
      B.p.add('box', 0.26, 0.08, 2.0, 0, 0.04, 0, '#8a8780').add('box', 1.02, 0.1, 0.08, 0, 0.13, 0.72, '#9aa0a6').add('box', 1.02, 0.1, 0.08, 0, 0.13, -0.72, '#9aa0a6');
      B.p.add('box', 1.02, 0.02, 0.22, 0, 0.012, 2.4, '#e0c02a').add('box', 1.02, 0.02, 0.22, 0, 0.012, -2.4, '#e0c02a');
    }
    stops.forEach((st, i) => {                                  // a parked train in some stations
      if (R() < 0.35) return;
      const side = i % 2 ? 1 : -1, sc = st.s + 15, p = W.at(sc, side * (L.wallHalf(sc) - 1.9), 0, _a), ry = W.ryAt(sc);
      frameAll(p.x, 0, p.z, ry);
      if (!put(M.train, 0, 0.02, 0, flip(), { box: [14, 3.5, 2.75] }, WHITE)) B.p.add('box', 14, 2.9, 2.7, 0, 2.0, 0, '#c9ced3').add('box', 14.05, 0.9, 2.74, 0, 2.4, 0, '#1a222e').add('box', 14.05, 0.3, 2.74, 0, 1.2, 0, th.stripe).add('box', 14, 0.5, 2.3, 0, 0.35, 0, '#2a2c30');
      addCol(p.x, 1.9, p.z, 7, 1.9, 1.4, ry);
    });
  } else {
    for (let s = -10; s < L.end + 26; s += 2.7) {               // parking bays where the hall is wide enough
      const wh = L.wallHalf(s);
      if (wh < 9.5) continue;
      for (const side of [-1, 1]) {
        const p = W.at(s, side * (wh - 2.3), 0, _a), ry = W.ryAt(s);
        frameAll(p.x, 0, p.z, ry);
        B.p.add('box', 0.12, 0.02, 4.2, 1.35, 0.012, 0, '#e8e6dc');
        if (R() < 0.3) { frameAll(p.x, 0, p.z, ry + H); const ch = carParts(R, pick(CARS, R)) / 2; addCol(p.x, ch, p.z, 2.1, ch, 0.9, ry + H); }
      }
    }
    for (let s = -10; s < L.end + 26; s += 4) { const p = W.at(s, 0, 0, _a); frameAll(p.x, 0, p.z, W.ryAt(s)); B.p.add('box', 1.8, 0.02, 0.14, 0, 0.012, 0, '#e0b02a'); }
  }
}


// ---------- the helicopter mission: the city from the air ----------
// y = 0 is the level of the roofs the fights happen on. The streets are th.drop metres below, and the player flies th.eye above.
function coverRoof(tall, R, x, z, ry) {
  frameAll(x, 0, z, ry);
  const t = (R() * 3) | 0;
  if (tall) {
    if (t === 0) {            // stairwell hut, its door towards the player
      if (!put(M.stair, 0, 0, -0.1, 0, { box: [2.1, 2.5, 1.5] })) { T('concrete').add('box', 2.1, 2.4, 1.4, 0, 1.2, -0.1, '#9a9ca1', { tex: 2.5 }); B.p.add('box', 2.3, 0.14, 1.6, 0, 2.47, -0.1, '#4a4d52').add('box', 0.8, 1.8, 0.06, 0, 0.9, 0.62, '#5a6068'); }
    } else if (t === 1) {     // water tank
      if (!put(M.tank, 0, 0, 0, spin(), { in: [2.1, 2.5, 1.7] })) B.p.add('cyl', 1.5, 1.9, 1.5, 0, 1.45, 0, '#9aa0a6', { seg: 10 }).add('box', 1.6, 0.5, 1.6, 0, 0.25, 0, '#565c64');
    } else { cases(R, 0, 0, 2.0, 0.8, 1.1); cases(R, 0.05, 0, 1.8, 0.75, 1.0, 0.8); cases(R, -0.1, 0, 1.5, 0.7, 0.95, 1.55); }
    addCol(x, 1.15, z, 1.0, 1.2, 0.6, ry);
  } else {
    if (t === 0) { if (!put(M.ac, 0, 0, 0, flip(), { box: [2.0, 1.12, 1.0] })) B.p.add('box', 2.0, 1.05, 1.0, 0, 0.53, 0, '#8a8f96').add('cyl', 0.7, 0.06, 0.7, -0.5, 1.08, 0, '#3a3f46', { seg: 10 }).add('cyl', 0.7, 0.06, 0.7, 0.5, 1.08, 0, '#3a3f46', { seg: 10 }); }
    else if (t === 1) {       // a pair of condenser units, fans towards the player
      const a = put(M.cond, -0.52, 0, 0, 0, { box: [0.98, 1.12, 0.62] }), b = a && put(M.cond, 0.52, 0, 0, 0, { box: [0.98, 1.12, 0.62] });
      if (!a || !b) B.p.add('box', 0.98, 1.1, 0.6, -0.52, 0.55, 0, '#b3b0a6').add('box', 0.98, 1.1, 0.6, 0.52, 0.55, 0, '#a8a59c');
    }
    else if (!put(M.solar, 0, 0, 0, flip(), { box: [2.0, 1.15, 1.0] })) B.p.add('box', 2.0, 0.06, 1.25, 0, 0.62, 0, '#1c2a4a', { rx: 0.7 }).add('box', 0.08, 1.0, 0.08, -0.9, 0.5, -0.3, '#8a8f96').add('box', 0.08, 1.0, 0.08, 0.9, 0.5, -0.3, '#8a8f96');
    addCol(x, 0.55, z, 1.0, 0.58, 0.5, ry);
  }
}

function genHeli(L, R, th, glows) {
  const drop = th.drop, HALF = 15, stops = L.stops, last = stops[stops.length - 1];
  const TINT = ['#9aa0aa', '#7d8794', '#a89c8c', '#6c7480', '#b0aaa0', '#8a7f8f'], ROOF = ['roof1', 'roof2'];
  const bay = (v) => Math.round(v / 3) * 3;         // whole window bays, as in the streets below
  L.wallHalf = () => HALF;
  // A block of flats or offices: w metres along the flight, d across, its roof at y = top. Leaves the frame on its roof.
  const tower = (sc, lat, w, d, top) => {
    const p = W.at(sc, lat, 0, _a), ry = W.ryAt(sc), h = top + drop;
    frameAll(p.x, -drop, p.z, ry);
    const wall = pick(TINT, R), sh = 0.8 + R() * 0.35, kind = 1 + ((RV() * 3) | 0), roof = ROOF[(RV() * 2) | 0];
    T('facade' + kind).add('box', w, h - 0.5, d, 0, (h - 0.5) / 2, 0, photoOn() ? lighten(wall, 0.72) : wall, { tex: 12, shade: photoOn() ? 0.86 + (sh - 0.8) * 0.5 : sh });
    T(roof).add('box', w + 0.3, 0.5, d + 0.3, 0, h - 0.25, 0, '#8f8d89', { tex: 6, shade: 0.8 + R() * 0.22 });
    for (const k of [-1, 1]) {                       // parapet
      T('concrete').add('box', w + 0.3, 0.55, 0.3, 0, h + 0.27, (k * d) / 2, '#9a9ca1', { tex: 3 });
      T('concrete').add('box', 0.3, 0.55, d - 0.3, (k * w) / 2, h + 0.27, 0, '#9a9ca1', { tex: 3 });
    }
    addCol(p.x, top - h / 2, p.z, w / 2, h / 2, d / 2, ry);
    frameAll(p.x, top, p.z, ry);
  };
  // Plant and tanks on the roof in the current frame. ok(x, z): may something stand here?
  const clutter = (w, d, n, ok) => {
    for (let i = 0; i < n; i++) {
      const x = (R() - 0.5) * (w - 4), z = (R() - 0.5) * (d - 4), t = R(), big = R();
      if (ok && !ok(x, z)) continue;
      if (t < 0.28) { if (!put(M.ac, x, 0, z, flip() + (R() < 0.5 ? H : 0), { l: 2.4, var: 0.12 })) B.p.add('box', 2.2, 1.0, 1.1, x, 0.5, z, '#8a8f96'); }
      else if (t < 0.46) { if (!put(M.vents, x, 0, z, spin(), { in: [1.7, 1.5, 1.7], var: 0.1 })) B.p.add('cyl', 0.6, 0.9, 0.6, x, 0.45, z, '#9aa0a6', { seg: 8 }); }
      else if (t < 0.6) { for (let k = 0; k < 2; k++) if (!put(M.solar, x, 0, z + k * 1.7, 0, { l: 2.6 })) B.p.add('box', 2.4, 0.06, 1.3, x, 0.6, z + k * 1.7, '#1c2a4a', { rx: 0.6 }); }
      else if (t < 0.76) { if (!put(M.stair, x, 0, z, flip() + (R() < 0.5 ? H : 0), { h: 2.6 })) T('concrete').add('box', 2.4, 2.5, 2.0, x, 1.25, z, '#9a9ca1', { tex: 2.5 }); }
      else if (t < 0.9) { if (!put(M.wtower, x, 0, z, spin(), { h: 5.5 + big * 2.5 })) B.w.add('cyl', 2.4, 2.6, 2.4, x, 4.3, z, '#8a7a66', { seg: 10 }).add('cone', 2.7, 0.9, 2.7, x, 6.0, z, '#5a5048', { seg: 10 }); }
      else {
        const mh = 7 + big * 4;
        if (!put(M.mast, x, 0, z, spin(), { h: mh })) B.p.add('box', 0.25, mh, 0.25, x, mh / 2, z, '#8a8f96');
        _b.set(x, mh + 0.1, z).applyMatrix4(FR); glows.push(_b.x, _b.y, _b.z, 1, 0.16, 0.12);
      }
    }
  };

  // The roofs you fight over. One before the first fight, one ahead of every hover point; narrow streets cross between them.
  const segs = [[-26, stops[0].s - 1.5]];
  stops.forEach((st) => segs.push([st.s + 5, st === last ? st.s + 54 : st.s + 29.5]));
  segs.forEach(([s0, s1], i) => {
    const len = s1 - s0, sc = (s0 + s1) / 2;
    tower(sc, 0, len, HALF * 2, 0);
    const st = stops[i - 1];
    // Plant only along the two long edges, clear of where enemies stand and perch.
    // The first roof also keeps the pad and the way across to it clear.
    clutter(len, HALF * 2, 5 + ((R() * 3) | 0), (x, z) => Math.abs(z) > 12.4 || (i === 0 && Math.abs(z) > 6 && x + sc > HELI.pad + 12) || (st === last && x > 8));
    if (i === 0) {            // the pad your helicopter stands on in the boarding scene
      const px = HELI.pad - sc;
      for (const k of [-1, 1]) B.g.add('box', 7, 0.02, 0.22, px, 0.02, k * 3.5, '#d8b84a', { shade: 0.55 }).add('box', 0.22, 0.02, 7, px + k * 3.5, 0.02, 0, '#d8b84a', { shade: 0.55 });
      B.g.add('box', 0.3, 0.02, 3.2, px - 1.1, 0.02, 0, '#e8e6dc', { shade: 0.5 }).add('box', 0.3, 0.02, 3.2, px + 1.1, 0.02, 0, '#e8e6dc', { shade: 0.5 }).add('box', 2.2, 0.02, 0.3, px, 0.02, 0, '#e8e6dc', { shade: 0.5 });
    }
  });
  // Beyond the last roof, more of the city straight ahead.
  for (let k = 0; k < 2; k++) for (const lat of [-34, 0, 34]) {
    const w = bay(24 + R() * 9), d = bay(27 + R() * 5), top = k ? 4 + R() * 22 : -6 + R() * 9;
    tower(last.s + 54 + 9 + 16 + k * 44, lat + (R() - 0.5) * 4, w, d, top);
    clutter(w, d, 3, null);
  }
  // Either side: a street running with the flight, a row of lower blocks, then two rows of towers that stand over you.
  for (const side of [-1, 1]) {
    let s = -44;
    while (s < L.end + 130) {
      const w = bay(13 + R() * 12), d = bay(16 + R() * 9), top = -10 + R() * 13;
      tower(s + w / 2, side * (HALF + 9 + d / 2), w, d, top);
      clutter(w, d, 2 + ((R() * 3) | 0), null);
      s += w + (R() < 0.2 ? 7 : 0.4);
    }
    s = -64;
    while (s < L.end + 170) {
      const w = bay(16 + R() * 14), d = bay(18 + R() * 12), top = 5 + R() * R() * 44;
      tower(s + w / 2, side * (HALF + 9 + 26 + 9 + d / 2 + R() * 4), w, d, top);
      if (top < 16) clutter(w, d, 2, null);
      s += w + (R() < 0.3 ? 8 : 0.5);
    }
    s = -90;
    while (s < L.end + 210) {
      const w = bay(22 + R() * 20), d = bay(24 + R() * 14), top = 16 + R() * 70;
      tower(s + w / 2, side * (HALF + 9 + 26 + 9 + 32 + 12 + d / 2 + R() * 12), w, d, top);
      s += w + 3 + R() * 16;
    }
    // Down in the street: lamps and parked cars.
    for (let s2 = -30, k = 0; s2 < L.end + 120; s2 += 14, k++) { const q = W.at(s2, side * (HALF + (k % 2 ? 1.6 : 7.4)), 6.2 - drop, _b); glows.push(q.x, q.y, q.z, 1, 0.78, 0.45); }
    for (let s2 = -20; s2 < L.end + 100; s2 += 11 + R() * 15) {
      const near = R() < 0.5, p = W.at(s2, side * (HALF + (near ? 2.3 : 6.7)), 0, _a);
      frameAll(p.x, -drop, p.z, W.ryAt(s2) + (near ? 0 : PI));
      carParts(R, pick(CARS, R));
    }
  }
}

// Your own helicopter, standing on the pad for the boarding scene. It is one of a kind, so it is not instanced: it is hidden once you
// are aboard, and its rotor turns. Left out when its model has not loaded; the scene is then skipped.
function parkHeli(g) {
  W.heli = null;
  const body = sceneParts('p_helibody'), rotor = sceneParts('p_helirotor');
  if (!body || !rotor) return;
  const k = HELI.len / body.size.x, at = W.at(HELI.pad, 0, 0, _a), fwd = W.at(HELI.pad + 1, 0, 0, _b).sub(at).setY(0).normalize();
  const h = new THREE.Group(), spin = new THREE.Group();
  h.position.set(at.x, 0.03, at.z); h.rotation.y = Math.atan2(-fwd.z, fwd.x);          // the model's nose is along its +X
  const add = (to, T) => { for (const p of T.parts) { const m = new THREE.Mesh(p.geometry, p.material); m.scale.setScalar(k); m.userData.shared = true; to.add(m); } };
  add(h, body); add(spin, rotor);
  spin.position.set(HELI.hub[0] * HELI.len, HELI.hub[1] * HELI.len, HELI.hub[2] * HELI.len);
  // Turning blades smear into a disc.
  const disc = new THREE.Mesh(new THREE.CircleGeometry(rotor.size.x * k * 0.5, 40), new THREE.MeshBasicMaterial({ color: 0x9aa3b0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -H; disc.position.y = rotor.size.y * k * 0.55; spin.add(disc);
  h.add(spin);
  // Lights: a red beacon on the fin that blinks, and red and green at the sides.
  const lamp = (x, y, z, col, size) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); sp.position.set(x * HELI.len, y * HELI.len, z * HELI.len); sp.scale.setScalar(size); h.add(sp); return sp; };
  const beacon = lamp(-0.47, 0.45, 0.06, 0xff3a2a, 1.5);
  lamp(0.4, 0.15, 0.085, 0x3aff7a, 0.4); lamp(0.4, 0.15, -0.085, 0xff4030, 0.4);          // on the nose, clear of the doors
  h.visible = false;
  g.add(h);
  W.heli = { g: h, spin, beacon, disc };
}

// ---------- sky ----------
function buildSky(th, g) {
  const geo = new THREE.SphereGeometry(700, 20, 12);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const top = new THREE.Color(th.sky[0]), mid = new THREE.Color(th.sky[1]), hor = new THREE.Color(th.sky[2]);
  for (let i = 0; i < pos.count; i++) {
    const y = clamp(pos.getY(i) / 700, -0.05, 1);
    if (y < 0.22) _col.copy(hor).lerp(mid, smooth(Math.max(0, y) / 0.22)); else _col.copy(mid).lerp(top, smooth((y - 0.22) / 0.55));
    col[i * 3] = _col.r; col[i * 3 + 1] = _col.g; col[i * 3 + 2] = _col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dome = new THREE.Mesh(geo, W.mats.sky);
  dome.renderOrder = -10; dome.frustumCulled = false;
  const follow = new THREE.Group();
  follow.add(dome);
  if (th.skyTex) {
    // A photographed sky wrapped round the horizon. The picture spans half the circle and is mirrored for the other half, centred on
    // where the sun or moon sits. It fades into the painted dome overhead, and a band of haze in the fog colour joins it to the ground.
    const ring = (e0, e1, rows, rgb, alpha) => {
      const segs = 48, p = [], u = [], c = [], idx = [];
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, e = e0 + (e1 - e0) * t, a1 = alpha(t);
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * PI * 2;
          p.push(Math.cos(e) * Math.cos(a) * 690, Math.sin(e) * 690, Math.cos(e) * Math.sin(a) * 690);
          u.push((i / segs) * 2, t); c.push(rgb.r, rgb.g, rgb.b, a1);
        }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const k = j * (segs + 1) + i; idx.push(k, k + 1, k + segs + 1, k + 1, k + segs + 2, k + segs + 1); }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      bg.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); bg.setIndex(idx);
      return bg;
    };
    const gain = th.skyGain || 1;
    W.mats.skyPhoto.map = surface('sky_' + th.skyTex);
    const band = new THREE.Mesh(ring(-0.07, 1.13, 10, new THREE.Color(gain, gain, gain), (t) => 1 - smooth((t - 0.6) / 0.4)), W.mats.skyPhoto);
    const o = th.orb ? th.orb[1] : [0, 0, -1];
    band.rotation.y = Math.atan2(o[0], o[2]); band.renderOrder = -9.8; band.frustumCulled = false;
    const haze = new THREE.Mesh(ring(-0.07, 0.16, 4, new THREE.Color(th.fog[0]), (t) => 0.95 * (1 - smooth(t))), W.mats.haze);
    haze.renderOrder = -9.7; haze.frustumCulled = false;
    follow.add(band, haze);
  }
  if (th.orb) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: th.orb[0], fog: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true }));
    sp.position.fromArray(th.orb[1]).normalize().multiplyScalar(600); sp.scale.setScalar(th.orb[2] * 2); sp.renderOrder = -9;
    follow.add(sp);
    if (th.orb[2] < 45) { const disc = new THREE.Mesh(new THREE.CircleGeometry(th.orb[2] * 0.36, 20), new THREE.MeshBasicMaterial({ color: th.orb[0], fog: false, depthWrite: false })); disc.position.copy(sp.position); disc.lookAt(0, 0, 0); disc.renderOrder = -8; follow.add(disc); }
  }
  if (th.mesa) {
    const R = rng(99), b = new Batch();
    for (let i = 0; i < (th.towers ? 46 : 22); i++) {
      const n = th.towers ? 46 : 22, a = (i / n) * PI * 2 + R() * 0.2, r = 430 + R() * 90;
      const w = th.towers ? 18 + R() * 34 : 50 + R() * 110, h = th.towers ? 30 + R() * R() * 170 : 24 + R() * 60;
      b.add('box', w, h, 40, Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r, th.mesa, { ry: -a + H, shade: 0.85 + R() * 0.3 });
      if (R() < 0.6) b.add('box', w * 0.4, h * 0.5, 30, Math.cos(a + 0.05) * r, h * 1.1, Math.sin(a + 0.05) * r, th.mesa, { ry: -a + H, shade: 0.85 });
    }
    const m = b.mesh(W.mats.far); m.renderOrder = -7; m.frustumCulled = false;
    follow.add(m);
  }
  if (th.stars && !(th.skyTex && photoOn())) {          // a photographed night sky has its own stars
    const R = rng(5), p = [];
    for (let i = 0; i < 420; i++) { const a = R() * PI * 2, y = 0.08 + R() * 0.9, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 650, y * 650, Math.sin(a) * r * 650); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const st = new THREE.Points(sg, W.mats.stars); st.renderOrder = -9; st.frustumCulled = false;
    follow.add(st);
  }
  g.add(follow);
  W.sky = follow;
}

// ---------- build a stage ----------
function disposeGroup(g) {
  g.traverse((o) => { if (o.userData.shared) { if (o.dispose) o.dispose(); return; } if (o.geometry) o.geometry.dispose(); if (o.isSprite && o.material) o.material.dispose(); });        // prop models are shared between stages
  if (g.parent) g.parent.remove(g);
}

export function buildLevel(def) {
  if (W.group) disposeGroup(W.group);
  const g = (W.group = new THREE.Group());
  W.scene.add(g);
  W.colliders.length = 0;
  const th = (W.theme = THEMES[def.theme]);
  const R = rng(def.seed * 7919 + 13);
  const n = def.stops.length;
  const lastS = CFG.firstStop + (n - 1) * CFG.stopGap;
  buildRail(def.turns, lastS + 4);
  const heli = th.kind === 'heli';
  // eyeY: how high the player's eyes are. On foot that is head height; in the helicopter mission it is the flying height over the roofs.
  const L = (W.layout = { end: lastS + CFG.tail, stops: [], wallHalf: () => 8.6, kind: th.kind, heli, eyeY: heli ? TUNE.heliAlt : CFG.eye });
  W.groundY = heli ? -th.drop : 0;
  W.heli = null;
  B = { w: new Batch(), p: new Batch(), g: new Batch(), s: new Batch(), b: new Batch(), x: {} };
  const modern = th.kind === 'port' || th.kind === 'city' || th.kind === 'indoor' || heli;
  INST = modern && TUNE.propModels ? {} : null; RV = rng(def.seed * 131 + 7); GHOST = 0; W.propStats = null;
  if (!INST) releaseScene(new Set());
  W.mats.bldg.emissiveIntensity = th.stars ? 1 : 0.55;
  for (const n of ['facade1', 'facade2', 'facade3']) surfMat(n).emissiveIntensity = th.stars ? 1 : 0.55;
  const glows = [];

  // Lights and air.
  W.hemi.color.set(th.hemi[0]); W.hemi.groundColor.set(th.hemi[1]); W.hemi.intensity = th.hemi[2];
  if (th.sun) { W.sun.visible = true; W.sun.color.set(th.sun[0]); W.sun.intensity = th.sun[1]; W.sun.position.fromArray(th.sun[2]).multiplyScalar(100); } else W.sun.visible = false;
  if (th.lamp) { W.lamp.color.set(th.lamp[0]); W.lamp.intensity = th.lamp[1]; W.lamp.distance = th.lamp[2]; } else W.lamp.intensity = 0;
  W.theme = th; setTorch();
  W.cabin.visible = heli && TUNE.heliFrame;
  W.scene.fog.color.set(th.fog[0]); W.scene.fog.near = th.fog[1]; W.scene.fog.far = th.fog[2];
  W.renderer.setClearColor(th.fog[0]);

  // Fight layouts: where robots hide, perch and where the supplies sit.
  const K = { town: [5.4, 7.25, 3.15], mine: [6.4, 8.3, 2.3], canyon: [7.2, 8.6, 3.3], port: [7.0, 8.9, 3.2], city: [4.9, 8.75, 3.2], indoor: [6.2, 8.6, 2.2], heli: [7.5, 10.4, 3.2] }[th.kind];
  const maxLat = K[0], perchLat = K[1], perchH = K[2];
  def.stops.forEach((sd, i) => {
    const s = CFG.firstStop + i * CFG.stopGap;
    const st = { s, def: sd, cover: [], perch: [], items: [], cans: [], eye: W.at(s, 0, L.eyeY) };
    L.stops.push(st);
  });
  if (th.kind === 'mine') genMine(L, R, th, glows);       // sets the chamber widths first
  else if (th.kind === 'indoor') { genIndoor(L, R, th, glows); L.ceil = 5.4; }
  L.stops.forEach((st, i) => {
    const sd = st.def, boss = !!sd.boss;
    const count = boss ? 5 : 6;
    for (let c = 0; c < count; c++) {
      for (let tries = 0; tries < 12; tries++) {
        const d = boss ? 6.5 + c * 1.6 + R() * 1.2 : 7.5 + c * 2.3 + R() * 1.4;
        const side = (c % 2 ? 1 : -1) * (R() < 0.14 ? -1 : 1);
        const lo = boss ? 3.6 : 2.3, hi = Math.max(lo + 0.4, Math.min(maxLat, 0.5 * d));
        const lat = side * (lo + R() * (hi - lo));
        const pos = W.at(st.s + d, lat, 0);
        if (st.cover.some((o) => o.pos.distanceTo(pos) < 2.7)) continue;
        const away = pos.clone().sub(st.eye).setY(0).normalize();
        const tall = R() < 0.45;
        const hide = pos.clone().addScaledVector(away, 1.05);
        const perp = new V(-away.z, 0, away.x).multiplyScalar(lat > 0 ? -1 : 1);
        const out = tall ? hide.clone().addScaledVector(perp, 1.55).addScaledVector(away, -0.55) : hide.clone();
        coverProp(th.kind, tall, R, pos.x, pos.z, Math.atan2(-away.x, -away.z), th);
        st.cover.push({ pos, hide, out, tall, busy: null });
        break;
      }
    }
    for (const side of [-1, 1]) {
      const d = 13 + R() * 9, pos = W.at(st.s + d, side * perchLat, 0);
      const away = pos.clone().sub(st.eye).setY(0).normalize();
      perchProp(pos.x, pos.z, Math.atan2(-away.x, -away.z), perchH, modern);
      st.perch.push({ pos: pos.clone().setY(perchH), busy: null });
    }
    // Supplies and TNT.
    let sideFlip = R() < 0.5 ? 1 : -1;
    for (const it of sd.items || []) {
      if (it === 'tnt') {
        const cv = st.cover[1 + ((R() * (st.cover.length - 1)) | 0)] || st.cover[0];
        const lat = cv.pos.clone().sub(st.eye);
        const p = cv.pos.clone().add(new V(-lat.z, 0, lat.x).normalize().multiplyScalar((R() < 0.5 ? -1 : 1) * 1.7));
        st.items.push({ kind: 'tnt', pos: p });
      } else {
        sideFlip = -sideFlip;
        st.items.push({ kind: it, pos: W.at(st.s + 5.2 + R() * 2.6, sideFlip * (2.6 + R() * 1.4), 0) });
      }
    }
    // Tin cans on the walk in.
    const m = /c(\d)/.exec(sd.pre || '');
    if (m) {
      const from = i === 0 ? (heli ? 1 : 5) : st.s - CFG.stopGap + 21, to = st.s - (heli ? 3 : 1.5);       // from the air, only on the roof behind the street you hover over
      let left = +m[1], guard = 0;
      while (left > 0 && guard++ < 20) {
        const side = R() < 0.5 ? -1 : 1, s0 = from + R() * (to - from), lat = side * (3.3 + R() * (Math.min(maxLat, 5.6) - 3.3));
        const p = W.at(s0, lat, 0);
        if (L.stops.some((o) => o.cans.some((cn) => cn.distanceTo(p) < 2.2) || o.cover.some((cv) => cv.pos.distanceTo(p) < 2))) continue;
        frameAll(p.x, 0, p.z, W.ryAt(s0));
        const k = Math.min(left, 1 + ((R() * 2) | 0));
        if (modern) {       // cans on an oil drum or along a concrete barrier
          if (R() < 0.5) { drum(R, 0, 0, 0); st.cans.push(p.clone().setY(1.01)); left--; }
          else { jersey(0, 0); for (let q = 0; q < k; q++) st.cans.push(W.at(s0 + (q - (k - 1) / 2) * 0.7, lat, 1.03)); left -= k; }
        }
        else if (R() < 0.5) { barrel(R, 0, 0); st.cans.push(p.clone().setY(1.06)); left--; }
        else {
          B.w.add('box', 0.14, 1.15, 0.14, -0.9, 0.57, 0, '#4a3524').add('box', 0.14, 1.15, 0.14, 0.9, 0.57, 0, '#4a3524').add('box', 2.1, 0.12, 0.16, 0, 1.1, 0, '#6a4a30');
          for (let q = 0; q < k; q++) st.cans.push(W.at(s0 + (q - (k - 1) / 2) * 0.7, lat, 1.27));
          left -= k;
        }
      }
    }
  });

  if (th.kind === 'town') genTown(L, R, th, glows);
  else if (th.kind === 'canyon') genCanyon(L, R, th, glows);
  else if (th.kind === 'port') genPort(L, R, th, glows);
  else if (th.kind === 'city') genCity(L, R, th, glows);
  else if (heli) { genHeli(L, R, th, glows); parkHeli(g); }

  // Every hiding place must be in plain view from where the player stands, or a robot there could shoot
  // without ever being shot. Drop the ones another prop hides, and top up with spots in the open.
  const seen = (eye, p, y) => { _a.set(p.x, p.y + y, p.z).sub(eye); const d = _a.length(); _a.multiplyScalar(1 / d); return W.rayWorld(eye, _a) >= d - 0.05; };
  W.seen = seen;
  for (const st of L.stops) {
    st.cover = st.cover.filter((c) => seen(st.eye, c.out, 1.78) && seen(st.eye, c.out, 1.25));
    st.perch = st.perch.filter((c) => seen(st.eye, c.pos, 1.86) && seen(st.eye, c.pos, 1.2));
    for (let tries = 0; st.cover.length < 5 && tries < 40; tries++) {
      const d = 8.5 + R() * 9, pos = W.at(st.s + d, (R() < 0.5 ? -1 : 1) * (1.7 + R() * Math.min(3.4, d * 0.3)), 0);
      if (st.cover.some((o) => o.pos.distanceTo(pos) < 2.3 || o.out.distanceTo(pos) < 1.6)) continue;
      if (!seen(st.eye, pos, 1.78) || !seen(st.eye, pos, 0.9)) continue;
      st.cover.push({ pos, hide: pos.clone(), out: pos.clone(), tall: false, open: true, busy: null });
    }
  }

  // Ground.
  const r = W.rail;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (let k = 0; k <= r.n; k += 8) { minX = Math.min(minX, r.px[k]); maxX = Math.max(maxX, r.px[k]); minZ = Math.min(minZ, r.pz[k]); maxZ = Math.max(maxZ, r.pz[k]); }
  const gw = maxX - minX + 1400, gd = maxZ - minZ + 1400;
  const gg = new THREE.PlaneGeometry(gw, gd);
  const uv = gg.attributes.uv;
  const gt = GROUND[placeOf(th)];
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * gw) / gt[1], (uv.getY(k) * gd) / gt[1]);
  W.mats.ground.map = surface(gt[0]);
  const ground = new THREE.Mesh(gg, W.mats.ground);
  W.mats.ground.color.set(th.ground);
  ground.rotation.x = -H; ground.position.set((minX + maxX) / 2, W.groundY, (minZ + maxZ) / 2);
  g.add(ground);

  if (!B.w.empty) g.add(B.w.mesh(W.mats.wood));
  if (!B.p.empty) g.add(B.p.mesh(W.mats.plain));
  if (!B.g.empty) g.add(B.g.mesh(W.mats.glow));
  if (!B.s.empty) g.add(B.s.mesh(W.mats.sign));
  if (!B.b.empty) g.add(B.b.mesh(W.mats.bldg));
  for (const n of Object.keys(B.x)) if (!B.x[n].empty) g.add(B.x[n].mesh(surfMat(n)));
  releaseSurfaces(new Set(stageSurfaces(def.theme)));
  if (glows.length) {
    const p = [], c = [];
    for (let k = 0; k < glows.length; k += 6) { p.push(glows[k], glows[k + 1], glows[k + 2]); c.push(glows[k + 3], glows[k + 4], glows[k + 5]); }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.add(new THREE.Points(lg, W.mats.lantern));
  }
  buildSky(th, g);
  if (INST) flushProps(g);
  B = null; INST = null;
  return L;
}

export function renderWorld() {
  if (W.sky) W.sky.position.copy(W.camera.position).setY(W.groundY || 0);
  W.renderer.render(W.scene, W.camera);
}
