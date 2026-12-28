// Sparks, scrap, smoke, tracers, flashes and the floating bounty numbers. Everything is pooled.
import * as THREE from '../vendor/three.module.min.js';
import { TEX, Batch } from './build.js';
import { W } from './world.js';
import { G } from './ctx.js';
import { rand } from './util.js';

const V = THREE.Vector3;
const DN = 150, SN = 240, PN = 52, TN = 12, HN = 26;       // debris, sparks, puffs, tracers, shells of each kind
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V(), _c = new THREE.Color(), _v = new V();

export const FX = { shakeAmt: 0, popups: [] };
let debris, dData = [], dI = 0;
let sparks, sPos, sCol, sData = [], sI = 0;
let puffs = [], pI = 0, tracers = [], tI = 0, flings = [];
const shells = {};       // kind -> { mesh, data, i }

FX.init = () => {
  debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), DN);
  debris.frustumCulled = false;
  _m.makeScale(0, 0, 0);
  for (let i = 0; i < DN; i++) { debris.setMatrixAt(i, _m); debris.setColorAt(i, _c.set(0xffffff)); dData.push({ life: 0, p: new V(), v: new V(), r: new V(), w: new V(), size: 0.1 }); }
  W.scene.add(debris);

  const g = new THREE.BufferGeometry();
  sPos = new Float32Array(SN * 3).fill(-9999); sCol = new Float32Array(SN * 3);
  g.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); g.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  sparks = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: TEX.glow, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sparks.frustumCulled = false;
  for (let i = 0; i < SN; i++) sData.push({ life: 0, max: 1, v: new V(), c: new THREE.Color(), g: 1 });
  W.scene.add(sparks);

  for (let i = 0; i < PN; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.puff, transparent: true, depthWrite: false, opacity: 0 }));
    sp.visible = false; W.scene.add(sp);
    puffs.push({ sp, life: 0, max: 1, v: new V(), s0: 1, s1: 2, a: 1 });
  }
  const tg = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < TN; i++) {
    const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    m.visible = false; W.scene.add(m);
    tracers.push({ m, life: 0, max: 0.08 });
  }
  initShells();
  initFlare();
};

// ---------- lens flare ----------
// A muzzle flash seen through a lens: a glow, spikes and a long streak at the flash itself, and a string of faint ghosts on the line
// from the flash through the middle of the view. The pieces hang in front of the camera and are drawn over everything else.
//   texture, place on that line (0 the flash, 1 the middle, 2 the far side), size as a share of the view's height, colour, strength
const FLARE = [
  ['glow', 0, 1.25, 0xff9a48, 0.62], ['glow', 0, 0.36, 0xfff0d0, 0.9], ['flash', 0, 0.62, 0xffd9a0, 0.5],
  ['streak', 0, [3.2, 0.075], 0xffc890, 1], ['streak', 0, [5.2, 0.022], 0x9fc0ff, 0.75],
  ['halo', 0.28, 0.38, 0xff9a5a, 0.26], ['ghost', 0.55, 0.09, 0x7ad0ff, 0.34], ['glow', 0.82, 0.05, 0xffffff, 0.35],
  ['ghost', 1.3, 0.15, 0xb48aff, 0.22], ['halo', 1.75, 0.52, 0x6ac0a0, 0.11], ['ghost', 2.1, 0.075, 0xffc070, 0.26],
];
const flare = { sprites: [], life: 0, max: 0.1, k: 0 };
function initFlare() {
  for (const d of FLARE) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX[d[0]], color: d[3], blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 }));
    sp.visible = false; sp.renderOrder = 60; sp.frustumCulled = false;
    W.camera.add(sp); flare.sprites.push(sp);
  }
}
// pos: where the flash is, in the world. k: how strong, 1 is a pistol in the dark.
FX.flare = (pos, k) => {
  if (!(k > 0.01)) return;
  _v.copy(pos).project(W.camera);
  if (_v.z > 1 || Math.abs(_v.x) > 1.5 || Math.abs(_v.y) > 1.5) return;
  const tv = Math.tan((W.camera.fov * Math.PI) / 360), th = tv * W.camera.aspect, hgt = 2 * tv, nx = _v.x, ny = _v.y, tilt = rand(-0.04, 0.04);
  flare.life = flare.max = 0.12; flare.k = Math.min(1.8, k);
  FLARE.forEach((d, i) => {
    const sp = flare.sprites[i], f = 1 - d[1], jig = rand(0.85, 1.15);
    sp.position.set(nx * f * th, ny * f * tv, -1);
    if (Array.isArray(d[2])) { sp.scale.set(d[2][0] * hgt * jig, d[2][1] * hgt, 1); sp.material.rotation = tilt; }
    else { sp.scale.setScalar(d[2] * hgt * jig); sp.material.rotation = d[0] === 'flash' ? rand(6.28) : 0; }
    sp.material.opacity = Math.min(1, d[4] * flare.k); sp.visible = true;
  });
};

// Spent cases. Real 3D cylinders, kept in the camera's own space so they stay with the gun as you walk.
//   brass: a pistol or rifle case with a rim and a dark open mouth.   shot: a red shotgun hull on a brass base.
function shellGeo(kind) {
  const b = new Batch();
  if (kind === 'shot') {
    b.add('cyl', 1, 0.64, 1, 0, 0.18, 0, '#b3262b', { seg: 10 });
    b.add('cyl', 1.03, 0.32, 1.03, 0, -0.3, 0, '#d2a24a', { seg: 10 });
    b.add('cyl', 1.16, 0.06, 1.16, 0, -0.47, 0, '#b8862f', { seg: 10 });
    b.add('cyl', 0.8, 0.02, 0.8, 0, 0.5, 0, '#5a1114', { seg: 10 });
  } else {
    b.add('cyl', 1, 0.92, 1, 0, 0.04, 0, '#d9a441', { seg: 10 });
    b.add('cyl', 1.16, 0.08, 1.16, 0, -0.46, 0, '#b8862f', { seg: 10 });
    b.add('cyl', 0.78, 0.02, 0.78, 0, 0.5, 0, '#2a1c0c', { seg: 10 });
  }
  return b.geometry();
}
function initShells() {
  for (const kind of ['brass', 'shot']) {
    const mesh = new THREE.InstancedMesh(shellGeo(kind), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2a12 }), HN);
    mesh.frustumCulled = false;
    _m.makeScale(0, 0, 0);
    const data = [];
    for (let i = 0; i < HN; i++) { mesh.setMatrixAt(i, _m); data.push({ life: 0, wait: 0, p: new V(), v: new V(), r: new V(), w: new V(), s: new V() }); }
    W.camera.add(mesh);
    shells[kind] = { mesh, data, i: 0 };
  }
}
// pos and vel are in the camera's space (x right, y up, z towards the viewer). len and r are the case's size in metres.
FX.shell = (kind, pos, vel, len, r, wait) => {
  const S = shells[kind] || shells.brass, d = S.data[S.i = (S.i + 1) % HN];
  d.life = 1.1; d.wait = wait || 0;
  d.p.copy(pos); d.v.copy(vel); d.s.set(r * 2, len, r * 2);
  d.r.set(rand(6.28), rand(6.28), rand(6.28)); d.w.set(rand(-22, 22), rand(-8, 8), rand(-22, 22));
};

FX.reset = () => {
  FX.popups.length = 0; FX.shakeAmt = 0;
  for (const d of dData) d.life = 0;
  _m.makeScale(0, 0, 0);
  for (let i = 0; i < DN; i++) debris.setMatrixAt(i, _m);
  debris.instanceMatrix.needsUpdate = true;
  for (const s of sData) s.life = 0;
  sPos.fill(-9999); sparks.geometry.attributes.position.needsUpdate = true;
  for (const p of puffs) { p.life = 0; p.sp.visible = false; }
  for (const t of tracers) { t.life = 0; t.m.visible = false; }
  for (const f of flings) W.scene.remove(f.o);
  flings.length = 0;
  _m.makeScale(0, 0, 0);
  for (const S of Object.values(shells)) { for (let i = 0; i < HN; i++) { S.data[i].life = 0; S.mesh.setMatrixAt(i, _m); } S.mesh.instanceMatrix.needsUpdate = true; }
  W.flashLight.intensity = 0;
  flare.life = 0; for (const sp of flare.sprites) sp.visible = false;
};

FX.sparks = (pos, n, color, speed, up) => {
  for (let k = 0; k < n; k++) {
    const i = sI = (sI + 1) % SN, s = sData[i];
    s.life = s.max = rand(0.18, 0.5); s.c.set(color); s.g = 9;
    s.v.set(rand(-1, 1), rand(-0.6, 1) + (up || 0), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1));
    sPos[i * 3] = pos.x; sPos[i * 3 + 1] = pos.y; sPos[i * 3 + 2] = pos.z;
  }
};

FX.debris = (pos, n, colors, speed, size) => {
  for (let k = 0; k < n; k++) {
    const i = dI = (dI + 1) % DN, d = dData[i];
    d.life = rand(0.8, 1.6); d.size = (size || 0.14) * rand(0.6, 1.5);
    d.p.copy(pos).add(_v.set(rand(-0.3, 0.3), rand(-0.3, 0.4), rand(-0.3, 0.3)));
    d.v.set(rand(-1, 1), rand(0.3, 1.5), rand(-1, 1)).multiplyScalar(speed * rand(0.5, 1));
    d.r.set(rand(6), rand(6), rand(6)); d.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
    debris.setColorAt(i, _c.set(colors[(Math.random() * colors.length) | 0]));
  }
  if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
};

// o: { color, size, grow, life, add (glowing), flash (starburst), vel, alpha }
FX.puff = (pos, o) => {
  const p = puffs[pI = (pI + 1) % PN], m = p.sp.material;
  m.map = o.flash ? TEX.flash : o.add ? TEX.glow : TEX.puff;
  m.blending = o.add || o.flash ? THREE.AdditiveBlending : THREE.NormalBlending;
  m.color.set(o.color || 0xffffff); m.rotation = rand(6.28); m.needsUpdate = true;
  p.life = p.max = o.life || 0.5; p.s0 = o.size || 1; p.s1 = p.s0 * (o.grow || 1.8); p.a = o.alpha == null ? 1 : o.alpha;
  p.v.copy(o.vel || _v.set(0, 0, 0));
  p.sp.position.copy(pos); p.sp.scale.setScalar(p.s0); p.sp.visible = true; m.opacity = p.a;
};

FX.tracer = (from, to, color) => {
  const t = tracers[tI = (tI + 1) % TN];
  const len = from.distanceTo(to);
  t.m.position.copy(from).lerp(to, 0.5); t.m.lookAt(to); t.m.scale.set(0.035, 0.035, len);
  t.m.material.color.set(color || 0xffe2a0); t.m.material.opacity = 0.9;
  t.life = t.max = 0.09; t.m.visible = true;
};

FX.light = (pos, color, intensity) => { W.flashLight.position.copy(pos); W.flashLight.color.set(color); W.flashLight.intensity = intensity; };
FX.shake = (a) => { if (a > FX.shakeAmt) FX.shakeAmt = Math.min(1.6, a); };

FX.explosion = (pos, k) => {
  k = k || 1;
  const close = pos.distanceTo(G.eye) < 4;          // a blast in your face: keep the flash, skip the smoke that would hide the screen
  FX.puff(pos, { flash: true, color: 0xffb040, size: 3.2 * k, grow: 1.5, life: 0.16 });
  FX.puff(pos, { add: true, color: 0xff7a20, size: 4.5 * k, grow: 1.2, life: close ? 0.16 : 0.28, alpha: close ? 0.5 : 0.9 });
  if (!close) for (let i = 0; i < 4; i++) FX.puff(_v.copy(pos).add(_s.set(rand(-0.6, 0.6) * k, rand(0, 0.8) * k, rand(-0.6, 0.6) * k)), { color: 0x3a3230, size: 1.4 * k, grow: 2.6, life: rand(0.7, 1.2), alpha: 0.75, vel: new V(rand(-0.4, 0.4), rand(0.8, 1.6), rand(-0.4, 0.4)) });
  FX.sparks(pos, 26, 0xffc060, 9 * k, 0.4);
  FX.debris(pos, 8, ['#2a2a2e', '#5a4030', '#8a4a2a'], 6 * k, 0.16);
  FX.light(pos, 0xff9a40, 260 * k);
  const d = pos.distanceTo(G.eye);
  FX.shake(Math.max(0.15, 1.1 * k - d * 0.045));
};

// Scrap burst when a robot is shot down.
FX.scrap = (pos, colors, k) => {
  FX.puff(pos, { flash: true, color: 0xffd080, size: 1.8 * k, grow: 1.4, life: 0.12 });
  FX.puff(pos, { color: 0x4a4340, size: 1.1 * k, grow: 2.4, life: 0.7, alpha: 0.7, vel: new V(0, 1.2, 0) });
  FX.sparks(pos, 14, 0xffd070, 6, 0.3);
  FX.debris(pos, Math.round(9 * k), colors, 4.5, 0.15 * k);
};

// Send a loose part (a hat) tumbling.
FX.fling = (obj, vel) => {
  obj.updateWorldMatrix(true, false);
  const p = new V(), q = new THREE.Quaternion(), s = new V();
  obj.matrixWorld.decompose(p, q, s);
  if (obj.parent) obj.parent.remove(obj);
  obj.position.copy(p); obj.quaternion.copy(q); obj.scale.copy(s);
  W.scene.add(obj);
  flings.push({ o: obj, v: vel, w: new V(rand(-5, 5), rand(-3, 3), rand(-5, 5)), life: 1.5, y0: p.y });
};

FX.popup = (pos, text, color, size) => { FX.popups.push({ p: pos.clone(), text, color: color || '#ffc247', size: size || 1, t: 0, life: 1.0 }); if (FX.popups.length > 14) FX.popups.shift(); };

FX.update = (dt) => {
  FX.shakeAmt = Math.max(0, FX.shakeAmt - dt * 3.2);
  W.flashLight.intensity *= Math.exp(-dt * 16);
  if (W.flashLight.intensity < 0.5) W.flashLight.intensity = 0;
  if (flare.life > 0) {
    flare.life -= dt;
    const f = Math.max(0, flare.life / flare.max), a = f * f * flare.k;
    FLARE.forEach((d, i) => { const sp = flare.sprites[i]; sp.material.opacity = Math.min(1, d[4] * a); if (flare.life <= 0) sp.visible = false; });
  }

  let any = false;
  for (let i = 0; i < DN; i++) {
    const d = dData[i];
    if (d.life <= 0) continue;
    any = true; d.life -= dt;
    d.v.y -= 16 * dt; d.p.addScaledVector(d.v, dt);
    if (d.p.y < d.size * 0.5) { d.p.y = d.size * 0.5; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.5); }
    d.r.addScaledVector(d.w, dt);
    const k = d.life <= 0 ? 0 : Math.min(1, d.life * 3) * d.size;
    _m.compose(d.p, _q.setFromEuler(_e.set(d.r.x, d.r.y, d.r.z)), _s.set(k, k, k));
    debris.setMatrixAt(i, _m);
  }
  if (any) debris.instanceMatrix.needsUpdate = true;

  any = false;
  for (let i = 0; i < SN; i++) {
    const s = sData[i];
    if (s.life <= 0) continue;
    any = true; s.life -= dt;
    if (s.life <= 0) { sPos[i * 3 + 1] = -9999; continue; }
    s.v.y -= s.g * dt;
    sPos[i * 3] += s.v.x * dt; sPos[i * 3 + 1] += s.v.y * dt; sPos[i * 3 + 2] += s.v.z * dt;
    const f = s.life / s.max;
    sCol[i * 3] = s.c.r * f; sCol[i * 3 + 1] = s.c.g * f; sCol[i * 3 + 2] = s.c.b * f;
  }
  if (any) { sparks.geometry.attributes.position.needsUpdate = true; sparks.geometry.attributes.color.needsUpdate = true; }

  for (const p of puffs) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) { p.sp.visible = false; continue; }
    const f = 1 - p.life / p.max;
    p.sp.position.addScaledVector(p.v, dt);
    p.sp.scale.setScalar(p.s0 + (p.s1 - p.s0) * f);
    p.sp.material.opacity = p.a * (1 - f) * (1 - f * 0.3);
  }
  for (const t of tracers) {
    if (t.life <= 0) continue;
    t.life -= dt;
    if (t.life <= 0) { t.m.visible = false; continue; }
    t.m.material.opacity = 0.9 * (t.life / t.max);
  }
  for (let i = flings.length - 1; i >= 0; i--) {
    const f = flings[i];
    f.life -= dt; f.v.y -= 14 * dt;
    f.o.position.addScaledVector(f.v, dt);
    if (f.o.position.y < 0.05) { f.o.position.y = 0.05; f.v.set(0, 0, 0); f.w.set(0, 0, 0); }
    f.o.rotation.x += f.w.x * dt; f.o.rotation.y += f.w.y * dt; f.o.rotation.z += f.w.z * dt;
    if (f.life <= 0) { W.scene.remove(f.o); flings.splice(i, 1); }
  }
  for (const S of Object.values(shells)) {
    let moved = false;
    for (let i = 0; i < HN; i++) {
      const d = S.data[i];
      if (d.life <= 0) continue;
      moved = true;
      if (d.wait > 0) { d.wait -= dt; if (d.wait > 0) continue; }       // a pump is worked a moment after the shot
      d.life -= dt;
      d.v.y -= 9.8 * dt; d.v.multiplyScalar(1 - 0.6 * dt); d.p.addScaledVector(d.v, dt);
      d.r.addScaledVector(d.w, dt);
      if (d.life <= 0 || d.p.y < -1.7) { d.life = 0; _m.makeScale(0, 0, 0); }
      else _m.compose(d.p, _q.setFromEuler(_e.set(d.r.x, d.r.y, d.r.z)), d.s);
      S.mesh.setMatrixAt(i, _m);
    }
    if (moved) S.mesh.instanceMatrix.needsUpdate = true;
  }
  for (let i = FX.popups.length - 1; i >= 0; i--) { const p = FX.popups[i]; p.t += dt; if (p.t >= p.life) FX.popups.splice(i, 1); }
};
