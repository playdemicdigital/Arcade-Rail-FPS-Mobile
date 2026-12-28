// The player: walking the rail, aiming with the stick, the guns and taking hits.
import * as THREE from '../vendor/three.module.min.js';
import { CFG, WEAPONS } from './config.js';
import { makeModel, onModelsChanged } from './models.js';
import { W } from './world.js';
import { FX } from './fx.js';
import { sfx } from './audio.js';
import { G } from './ctx.js';
import { save } from './store.js';
import { castShot, nearestToRay, damage } from './entities.js';
import { clamp, damp, angDiff, rand, smooth } from './util.js';

const V = THREE.Vector3;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();

export const P = {
  hp: CFG.maxHP, weapon: 'revolver', ammo: 6, cd: 0, reloadT: 0, autoReload: 0,
  cx: 0, cy: 0, hold: 0,            // crosshair in screen units: -1..1 both ways
  ax: 0, ay: 0.05, sx: 0, sy: 0,    // where the aim is headed (the camera turns towards this), and the smoothed stick
  yaw: 0, viewYaw: 0, viewPitch: 0, bob: 0, speed: 0, kick: 0, inv: 0,
  hover: null, onTarget: false, spinV: 0, fired: 0,
  rig: null, aimer: null, kickG: null, gun: null, muzzle: null,
};

export function initPlayer() {
  P.rig = new THREE.Group(); P.aimer = new THREE.Group(); P.kickG = new THREE.Group(); P.muzzle = new THREE.Object3D();
  P.rig.add(P.aimer); P.aimer.add(P.kickG);
  W.camera.add(P.rig);
  onModelsChanged((slot) => { if (WEAPONS[P.weapon].slot === slot) setWeapon(P.weapon, true); });
  setWeapon('revolver');
}

export function setWeapon(name, keepAmmo) {
  const w = WEAPONS[name];
  if (P.gun) { P.kickG.remove(P.gun.root); P.gun.dispose(); }
  P.weapon = name;
  P.gun = makeModel(w.slot);
  P.kickG.add(P.gun.root);
  const mz = P.gun.muzzle || [0, 0.05, 0.5];
  P.muzzle.position.set(mz[0], mz[1], mz[2]);
  P.gun.root.add(P.muzzle);
  if (!keepAmmo) { P.ammo = w.mag || w.ammo; P.reloadT = 0; P.autoReload = 0; }
}

export function resetPlayer() {
  P.hp = CFG.maxHP; P.cx = 0; P.cy = 0.05; P.ax = 0; P.ay = 0.05; P.sx = 0; P.sy = 0; P.cd = 0; P.kick = 0; P.inv = 0; P.bob = 0; P.speed = 0; P.viewYaw = 0; P.viewPitch = 0; P.hold = 0;
  setWeapon('revolver');
  const p = W.at(1, 0, 0, _a), q = W.at(0, 0, 0, _b);
  P.yaw = Math.atan2(-(p.x - q.x), -(p.z - q.z));
}

// ---------- camera ----------
// lookS: how far along the rail to look; pace: 0 standing .. 1 jogging.
export function updateCamera(dt, lookS, lookY, pace) {
  const cam = W.camera;
  P.speed = damp(P.speed, pace, 5, dt);
  P.bob += dt * P.speed * 9.6;
  W.at(G.railS, 0, CFG.eye + Math.sin(P.bob * 2) * 0.045 * P.speed, cam.position);
  W.at(lookS, 0, lookY, _a);
  const want = Math.atan2(-(_a.x - cam.position.x), -(_a.z - cam.position.z));
  P.yaw += angDiff(P.yaw, want) * Math.min(1, dt * 3.2);
  const port = W.portrait;
  P.viewYaw = damp(P.viewYaw, -P.ax * (port ? YAW_P : YAW_L), 7, dt);
  P.viewPitch = damp(P.viewPitch, P.ay * (port ? PITCH_P : PITCH_L), 7, dt);
  P.kick = Math.max(0, P.kick - dt * 7);
  const sh = FX.shakeAmt;
  cam.rotation.set(
    -0.035 + P.viewPitch + P.kick * 0.012 + (Math.random() - 0.5) * sh * 0.035,
    P.yaw + P.viewYaw + (Math.random() - 0.5) * sh * 0.035,
    Math.sin(P.bob) * 0.006 * P.speed + (Math.random() - 0.5) * sh * 0.02,
  );
  cam.updateMatrixWorld(true);
  G.eye.copy(cam.position);
}

// ---------- aiming ----------
const YAW_L = 0.25, YAW_P = 0.38, PITCH_L = 0.12, PITCH_P = 0.16;     // how far the view turns with the aim, landscape and portrait
const REST_Y = 0.05;

// Position aiming: the stick's offset is the aim. Centre is straight ahead, the border is the edge of the screen.
// The aim is held as a direction in the world, so a robot stays under the crosshair while the view catches up.
function aimByPosition(dt, input, set) {
  const port = W.portrait, yMin = port ? -0.3 : -0.7, yMax = port ? 0.8 : 0.78;
  P.sx = damp(P.sx, clamp(input.stick.x, -1, 1), 26, dt);
  P.sy = damp(P.sy, clamp(input.stick.y, -1, 1), 26, dt);
  P.ax = P.sx * 0.95;
  P.ay = P.sy < 0 ? REST_Y - P.sy * (yMax - REST_Y) : REST_Y - P.sy * (REST_Y - yMin);
  const tV = Math.tan((W.camera.fov * Math.PI) / 360), tH = tV * W.camera.aspect;
  const yaw = P.ax * (port ? YAW_P : YAW_L) + Math.atan(P.ax * tH), pitch = P.ay * (port ? PITCH_P : PITCH_L) + Math.atan(P.ay * tV);
  let cx = clamp(Math.tan(yaw + P.viewYaw) / tH, -0.98, 0.98), cy = clamp(Math.tan(pitch - P.viewPitch) / tV, -0.9, 0.95);
  if (set.assist) {            // the crosshair leans onto a robot it is close to
    ray.setFromCamera(_ndc.set(cx, cy), W.camera);
    const reach = set.assist === 2 ? 0.06 : 0.04;
    const near = nearestToRay(ray.ray.origin, ray.ray.direction, reach);
    if (near && (near.e.isEnemy || near.e.kind === 'dyn')) {
      _a.copy(near.point).project(W.camera);
      const k = (set.assist === 2 ? 0.8 : 0.6) * smooth(1 - Math.max(0, near.angle) / reach);
      cx += (_a.x - cx) * k; cy += (_a.y - cy) * k;
    }
  }
  P.cx = damp(P.cx, cx, 34, dt); P.cy = damp(P.cy, cy, 34, dt);
}

export function updateAim(dt, input) {
  const w = window.innerWidth, h = window.innerHeight, set = save.settings;
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  P.hover = nearestToRay(o, d, 0.09);
  P.onTarget = !!(P.hover && P.hover.angle <= 0.002);

  if (input.mouse.active) {              // mouse points directly
    P.cx = clamp((input.mouse.x / w) * 2 - 1, -0.96, 0.96); P.cy = clamp(1 - (input.mouse.y / h) * 2, -0.9, 0.92);
  }
  const sx = input.stick.x, sy = input.stick.y, mag = Math.hypot(sx, sy);
  if (mag > 0.08 || input.stick.id !== null) input.mouse.active = false;
  if (set.aimMode !== 'glide' && !input.mouse.active) { aimByPosition(dt, input, set); return finishAim(); }
  const foe = set.assist && P.hover && (P.hover.e.isEnemy || P.hover.e.kind === 'dyn') ? P.hover : null;
  if (mag > 0.08) {
    input.mouse.active = false;
    let f = Math.pow((Math.min(1, mag) - 0.08) / 0.92, 1.55);
    P.hold = mag > 0.92 ? Math.min(1, P.hold + dt * 2.5) : 0;
    f *= 0.8 + 0.35 * P.hold;
    if (foe && foe.angle < 0.006) f *= set.assist === 2 ? 0.55 : 0.72;     // the crosshair drags a little over a robot
    const px = set.sens * 1.2 * Math.sqrt(w * h) * f * dt;
    P.cx += ((sx / mag) * px) / (w / 2);
    P.cy -= ((sy / mag) * px) / (h / 2);
  } else P.hold = 0;
  // Aim assist. It only ever helps: it steers the crosshair sideways onto a robot you are already moving
  // towards, and holds it on one you have stopped on. It never pulls against the stick.
  if (foe && foe.angle < 0.05 && !input.mouse.active) {
    _a.copy(foe.point).project(W.camera);
    let dx = ((_a.x - P.cx) * w) / 2, dy = ((_a.y - P.cy) * h) / 2;           // in pixels
    const reach = (set.assist === 2 ? 0.7 : 0.4) * Math.sqrt(w * h) * dt;
    if (mag > 0.08) {
      const ux = sx / mag, uy = -sy / mag, along = dx * ux + dy * uy;
      if (along > 0) { dx -= along * ux; dy -= along * uy; } else { dx = 0; dy = 0; }
    } else if (foe.angle > 0.02) { dx = 0; dy = 0; }
    const dl = Math.hypot(dx, dy);
    if (dl > 0.5) { const k = Math.min(1, reach / dl); P.cx += (dx * k) / (w / 2); P.cy += (dy * k) / (h / 2); }
  }
  P.cx = clamp(P.cx, -0.95, 0.95);
  P.cy = clamp(P.cy, W.portrait ? -0.3 : -0.7, W.portrait ? 0.8 : 0.78);
  P.ax = P.cx; P.ay = P.cy; P.sx = 0; P.sy = 0;
  finishAim();
}

function finishAim() {
  // The gun points where the crosshair points.
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  const port = W.portrait;
  P.rig.position.set((port ? 0.17 : 0.3) + Math.cos(P.bob) * 0.008 * P.speed, (port ? -0.22 : -0.27) + Math.sin(P.bob * 2) * 0.012 * P.speed, port ? -0.62 : -0.66);
  _a.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 14);
  P.aimer.lookAt(_a);
}

// ---------- guns ----------
function startReload() {
  const w = WEAPONS[P.weapon];
  if (!w.mag || P.reloadT > 0 || P.ammo >= w.mag) return;
  P.reloadT = w.reload; P.autoReload = 0;
  sfx.reload();
}

export function updateWeapon(dt, input, canShoot) {
  const w = WEAPONS[P.weapon];
  P.cd -= dt; P.inv -= dt; P.fired = Math.max(0, P.fired - dt);
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) P.ammo = w.mag; }
  if (P.autoReload > 0) { P.autoReload -= dt; if (P.autoReload <= 0) startReload(); }
  if (input.reload) { input.reload = false; if (canShoot) startReload(); }
  if (input.fire && canShoot && P.cd <= 0 && P.reloadT <= 0) {
    if (P.ammo > 0) fire(w); else if (w.mag) startReload();
  }
  // Recoil, reload flourish and spinning barrels.
  const rl = w.mag && P.reloadT > 0 ? 1 - P.reloadT / w.reload : 0;
  P.kickG.rotation.x = -P.kick * 0.2 * w.kick + (rl ? -Math.sin(rl * Math.PI) * 0.9 : 0);
  P.kickG.rotation.z = rl ? Math.sin(rl * Math.PI) * 0.5 : 0;
  P.kickG.position.z = -P.kick * 0.05 * w.kick;
  P.kickG.position.y = rl ? -Math.sin(rl * Math.PI) * 0.06 : 0;
  P.spinV = P.weapon === 'rattler' ? damp(P.spinV, P.fired > 0 ? 32 : 0, 6, dt) : rl ? 26 : 0;
  P.gun.pose(dt, { spin: P.spinV, t: G.t });
}

function fire(w) {
  P.cd = w.delay; P.ammo--; P.kick = 1; P.fired = 0.15;
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  const o = ray.ray.origin;
  _d.copy(ray.ray.direction);
  const lv = save.settings.assist, near = lv ? nearestToRay(o, _d, [0, 0.03, 0.055][lv] * w.assist) : null;
  if (near) _d.copy(near.dir);
  P.muzzle.getWorldPosition(_b);
  let hit = false, crit = false, killed = false;
  for (let i = 0; i < w.pellets; i++) {
    _c.copy(_d);
    if (w.spread && (i > 0 || w.pellets === 1)) { _c.x += rand(-1, 1) * w.spread; _c.y += rand(-1, 1) * w.spread; _c.z += rand(-1, 1) * w.spread; _c.normalize(); }
    const res = castShot(o, _c);
    if (res) _a.copy(o).addScaledVector(_c, res.t); else _a.copy(o).addScaledVector(_c, 140);
    if (i < 3) FX.tracer(_b, _a, 0xffe2a0);
    if (res && res.e) {
      const wasAlive = res.e.alive;
      if (damage(res.e, w.dmg, res.crit, _a)) { hit = true; crit = crit || res.crit; if (wasAlive && !res.e.alive) killed = true; }
    } else if (res) {
      FX.sparks(_a, 3, 0xffd9a0, 3, 0.4);
      if (i === 0) { FX.puff(_a, { color: 0x9a8570, size: 0.35, grow: 2.4, life: 0.35, alpha: 0.6 }); sfx.wall(); }
    }
  }
  FX.puff(_b, { flash: true, color: 0xffd28a, size: P.weapon === 'scatter' ? 0.55 : 0.34, grow: 1.3, life: 0.05 });
  FX.light(_b, 0xffc27a, 55);
  FX.shake(0.05 * w.kick);
  P.weapon === 'scatter' ? sfx.scatter() : P.weapon === 'rattler' ? sfx.rattler() : sfx.shot();
  G.hooks.shot(hit, crit, killed, P.weapon === 'rattler' ? 0.34 : 1);
  if (P.ammo <= 0) {
    if (w.mag) P.autoReload = 0.12;
    else { setWeapon('revolver'); G.hooks.callout('OUT OF AMMO', 0.8); }
  }
}

export function hurt(n) {
  if (P.inv > 0 || P.hp <= 0) return false;
  P.hp = Math.max(0, P.hp - n); P.inv = 0.9;
  FX.shake(0.9); sfx.hurt();
  return true;
}

// A point in the world as screen pixels, for the 2D overlay. Returns null when it is behind the camera.
export function toScreen(p, out) {
  _a.copy(p).project(W.camera);
  if (_a.z > 1 || _a.z < -1) return null;
  out.x = (_a.x * 0.5 + 0.5) * window.innerWidth; out.y = (-_a.y * 0.5 + 0.5) * window.innerHeight;
  return out;
}
