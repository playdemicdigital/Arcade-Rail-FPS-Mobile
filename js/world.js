// Renderer, the rail the player walks along, and the scenery for each stage.
import * as THREE from '../vendor/three.module.min.js';
import { Batch, TEX, makeTextures } from './build.js';
import { THEMES, CFG } from './config.js';
import { rng, clamp, lerp, smooth, pick } from './util.js';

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
  W.mats.wood = new THREE.MeshLambertMaterial({ vertexColors: true, map: TEX.planks });
  W.mats.plain = new THREE.MeshLambertMaterial({ vertexColors: true });
  W.mats.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  W.mats.sign = new THREE.MeshLambertMaterial({ map: TEX.signs });
  W.mats.ground = new THREE.MeshLambertMaterial({ map: TEX.dirt });
  W.mats.far = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  W.mats.sky = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  W.mats.lantern = new THREE.PointsMaterial({ map: TEX.glow, size: 2.4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  W.mats.stars = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffffff, fog: false, depthWrite: false, transparent: true, opacity: 0.85 });

  W.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  W.sun = new THREE.DirectionalLight(0xffffff, 1);
  W.lamp = new THREE.PointLight(0xffb566, 0, 34, 1.2);       // the lantern you carry in the mine, held out ahead so it does not blow out the gun
  W.lamp.position.set(0.4, 1.0, -2.4);
  W.camera.add(W.lamp);
  W.flashLight = new THREE.PointLight(0xffc27a, 0, 30, 1.8);   // muzzle flashes and explosions
  W.scene.add(W.hemi, W.sun, W.sun.target, W.flashLight);
  W.scene.fog = new THREE.Fog(0x000000, 10, 100);
  resizeWorld();
}

export function resizeWorld() {
  const w = window.innerWidth, h = window.innerHeight;
  W.renderer.setSize(w, h, false);
  const aspect = w / Math.max(1, h);
  W.camera.aspect = aspect;
  // Keep about 78 degrees side to side, within sane limits for very wide or very tall screens.
  W.camera.fov = clamp((2 * Math.atan(Math.tan((78 * PI) / 360) / aspect) * 180) / PI, 50, 92);
  W.camera.updateProjectionMatrix();
  W.portrait = aspect < 1;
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
  let best = d.y < -1e-5 ? -o.y / d.y : Infinity;
  const cols = W.colliders;
  for (let i = 0; i < cols.length; i++) { const t = rayBox(o, d, cols[i]); if (t < best) best = t; }
  return best;
};

// ---------- props ----------
let B = null;       // { w: wood, p: plain, g: glow, s: signs }
const frameAll = (x, y, z, ry) => { B.w.frame(x, y, z, ry); B.p.frame(x, y, z, ry); B.g.frame(x, y, z, ry); B.s.frame(x, y, z, ry); };
const WOOD = ['#9a6a40', '#86582f', '#a97a4c', '#7a5230'];
const PAINT = ['#b4473a', '#c9a24a', '#7f9a7a', '#d9c9a0', '#6a86a0', '#a0623a', '#8a5a80', '#c97a4a'];

function crate(R, x, z, size, y0) { B.w.add('box', size, size, size, x, (y0 || 0) + size / 2, z, pick(WOOD, R), { ry: R() * 0.5, tex: 1.2 }); }
function barrel(R, x, z, tint) {
  B.w.add('cyl', 0.72, 0.95, 0.72, x, 0.475, z, tint || pick(WOOD, R), { seg: 9, tex: 1.2 });
  B.p.add('cyl', 0.76, 0.05, 0.76, x, 0.22, z, '#3a3a40', { seg: 9 }).add('cyl', 0.76, 0.05, 0.76, x, 0.74, z, '#3a3a40', { seg: 9 });
}
function rock(R, x, y, z, sx, sy, sz, cols) { B.p.add(R() < 0.5 ? 'dod' : 'ico', sx, sy, sz, x, y, z, pick(cols, R), { ry: R() * 6, rx: R() * 0.5, shade: 0.8 + R() * 0.35 }); }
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
  frameAll(x, 0, z, ry);
  if (kind === 'town') {
    const t = (R() * 3) | 0;
    if (tall) {
      if (t === 0) {            // covered wagon
        B.w.add('box', 2.3, 0.5, 1.2, 0, 0.95, 0, pick(WOOD, R)).add('box', 2.3, 0.7, 0.08, 0, 1.4, 0.56, pick(WOOD, R));
        B.p.add('cyl', 1.3, 1.25, 2.2, 0, 1.75, 0, '#e3d6b8', { rz: H, seg: 8 });
        for (const wx of [-0.8, 0.8]) B.p.add('cyl', 1.0, 0.12, 1.0, wx, 0.5, 0.66, '#3a2a20', { rx: H, seg: 10 });
      } else if (t === 1) { crate(R, -0.4, 0, 1.15); crate(R, 0.72, 0.05, 1.0); crate(R, 0.1, 0, 1.0, 1.15); crate(R, -0.6, 0.05, 0.6, 1.15); }
      else { B.w.add('box', 1.5, 2.3, 1.3, 0, 1.15, 0, pick(WOOD, R)).add('box', 1.7, 0.12, 1.5, 0, 2.36, 0, '#5a4030', { rx: 0.12 }); B.p.add('box', 0.7, 1.7, 0.06, 0, 0.95, 0.66, '#3a2a20'); }
      addCol(x, 1.15, z, 1.0, 1.2, 0.6, ry);
    } else {
      if (t === 0) { crate(R, -0.45, 0, 1.1); barrel(R, 0.62, 0.05); }
      else if (t === 1) { B.w.add('box', 2.0, 0.7, 0.8, 0, 0.6, 0, pick(WOOD, R)); B.p.add('box', 1.8, 0.1, 0.6, 0, 0.92, 0, '#4a8fa0'); B.w.add('box', 0.14, 0.5, 0.8, -0.8, 0.25, 0, '#5a4030').add('box', 0.14, 0.5, 0.8, 0.8, 0.25, 0, '#5a4030'); }
      else { B.p.add('box', 1.5, 0.58, 0.8, -0.1, 0.29, 0, '#d2b25a', { shade: 0.95 }).add('box', 1.4, 0.56, 0.8, 0.1, 0.86, 0, '#c9a84f', { ry: 0.12 }); }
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
function perchProp(x, z, ry, h) {
  frameAll(x, 0, z, ry);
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
    B.p.add('dod', 5.5, 2.6, wh * 2 + 7, 0, 6.5 + R() * 0.5, 0, pick(th.rock, R), { ry: R() * 0.3, shade: 0.55 + R() * 0.2 });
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
  if (th.orb) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: th.orb[0], fog: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true }));
    sp.position.fromArray(th.orb[1]).normalize().multiplyScalar(600); sp.scale.setScalar(th.orb[2] * 2); sp.renderOrder = -9;
    follow.add(sp);
    if (th.orb[2] < 45) { const disc = new THREE.Mesh(new THREE.CircleGeometry(th.orb[2] * 0.36, 20), new THREE.MeshBasicMaterial({ color: th.orb[0], fog: false, depthWrite: false })); disc.position.copy(sp.position); disc.lookAt(0, 0, 0); disc.renderOrder = -8; follow.add(disc); }
  }
  if (th.mesa) {
    const R = rng(99), b = new Batch();
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2 + R() * 0.2, r = 430 + R() * 90, w = 50 + R() * 110, h = 24 + R() * 60;
      b.add('box', w, h, 40, Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r, th.mesa, { ry: -a + H, shade: 0.85 + R() * 0.3 });
      if (R() < 0.6) b.add('box', w * 0.4, h * 0.5, 30, Math.cos(a + 0.05) * r, h * 1.1, Math.sin(a + 0.05) * r, th.mesa, { ry: -a + H, shade: 0.85 });
    }
    const m = b.mesh(W.mats.far); m.renderOrder = -7; m.frustumCulled = false;
    follow.add(m);
  }
  if (th.stars) {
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
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSprite && o.material) o.material.dispose(); });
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
  const L = (W.layout = { end: lastS + CFG.tail, stops: [], wallHalf: () => 8.6, kind: th.kind });
  B = { w: new Batch(), p: new Batch(), g: new Batch(), s: new Batch() };
  const glows = [];

  // Lights and air.
  W.hemi.color.set(th.hemi[0]); W.hemi.groundColor.set(th.hemi[1]); W.hemi.intensity = th.hemi[2];
  if (th.sun) { W.sun.visible = true; W.sun.color.set(th.sun[0]); W.sun.intensity = th.sun[1]; W.sun.position.fromArray(th.sun[2]).multiplyScalar(100); } else W.sun.visible = false;
  if (th.lamp) { W.lamp.color.set(th.lamp[0]); W.lamp.intensity = th.lamp[1]; W.lamp.distance = th.lamp[2]; } else W.lamp.intensity = 0;
  W.scene.fog.color.set(th.fog[0]); W.scene.fog.near = th.fog[1]; W.scene.fog.far = th.fog[2];
  W.renderer.setClearColor(th.fog[0]);

  // Fight layouts: where robots hide, perch and where the supplies sit.
  const maxLat = th.kind === 'town' ? 5.4 : th.kind === 'mine' ? 6.4 : 7.2;
  const perchLat = th.kind === 'town' ? 7.25 : th.kind === 'mine' ? 8.3 : 8.6;
  const perchH = th.kind === 'town' ? 3.15 : th.kind === 'mine' ? 2.3 : 3.3;
  def.stops.forEach((sd, i) => {
    const s = CFG.firstStop + i * CFG.stopGap;
    const st = { s, def: sd, cover: [], perch: [], items: [], cans: [], eye: W.at(s, 0, CFG.eye) };
    L.stops.push(st);
  });
  if (th.kind === 'mine') genMine(L, R, th, glows);       // sets the chamber widths first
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
      perchProp(pos.x, pos.z, Math.atan2(-away.x, -away.z), perchH);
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
      const from = i === 0 ? 5 : st.s - CFG.stopGap + 21, to = st.s - 1.5;
      let left = +m[1], guard = 0;
      while (left > 0 && guard++ < 20) {
        const side = R() < 0.5 ? -1 : 1, s0 = from + R() * (to - from), lat = side * (3.3 + R() * (Math.min(maxLat, 5.6) - 3.3));
        const p = W.at(s0, lat, 0);
        if (L.stops.some((o) => o.cans.some((cn) => cn.distanceTo(p) < 2.2) || o.cover.some((cv) => cv.pos.distanceTo(p) < 2))) continue;
        frameAll(p.x, 0, p.z, W.ryAt(s0));
        const k = Math.min(left, 1 + ((R() * 2) | 0));
        if (R() < 0.5) { barrel(R, 0, 0); st.cans.push(p.clone().setY(1.06)); left--; }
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
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * gw) / 7, (uv.getY(k) * gd) / 7);
  const ground = new THREE.Mesh(gg, W.mats.ground);
  W.mats.ground.color.set(th.ground);
  ground.rotation.x = -H; ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  g.add(ground);

  if (!B.w.empty) g.add(B.w.mesh(W.mats.wood));
  if (!B.p.empty) g.add(B.p.mesh(W.mats.plain));
  if (!B.g.empty) g.add(B.g.mesh(W.mats.glow));
  if (!B.s.empty) g.add(B.s.mesh(W.mats.sign));
  if (glows.length) {
    const p = [], c = [];
    for (let k = 0; k < glows.length; k += 6) { p.push(glows[k], glows[k + 1], glows[k + 2]); c.push(glows[k + 3], glows[k + 4], glows[k + 5]); }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.add(new THREE.Points(lg, W.mats.lantern));
  }
  buildSky(th, g);
  B = null;
  return L;
}

export function renderWorld() {
  if (W.sky) W.sky.position.copy(W.camera.position).setY(0);
  W.renderer.render(W.scene, W.camera);
}
