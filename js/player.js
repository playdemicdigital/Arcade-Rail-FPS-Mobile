// The player: walking the rail, aiming with the stick, zooming in while aiming, the guns and taking hits.
import * as THREE from '../vendor/three.module.min.js';
import { CFG, WEAPONS, THEMES } from './config.js';
import { TUNE } from './tune.js';
import { makeModel, onModelsChanged } from './models.js';
import { W } from './world.js';
import { FX } from './fx.js';
import { sfx } from './audio.js';
import { G } from './ctx.js';
import { save } from './store.js';
import { equipped, ownedIn, gunDamage, gunReload, gunMag } from './shop.js';
import { castShot, nearestToRay, damage } from './entities.js';
import { clamp, damp, lerp, angDiff, rand, smooth } from './util.js';

const V = THREE.Vector3;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _e = new V(), _f = new V(), _ndc = new THREE.Vector2();
const ray = new THREE.Raycaster();
const RAD = Math.PI / 180;

export const P = {
  hp: 6, weapon: 'revolver', ammo: 6, cd: 0, reloadT: 0, autoReload: 0,
  cx: 0, cy: 0, hold: 0,            // crosshair in screen units: -1..1 both ways
  ax: 0, ay: 0.05, sx: 0, sy: 0,    // where the aim is headed (the camera turns towards this), and the smoothed stick
  ads: 0,                           // 0 hip, 1 fully zoomed in
  aimK: 0,                          // 0 not aiming, 1 the aim stick is held: closes the crosshair
  beam: new V(0, 0, -1), beamSet: false,      // where the flashlight points; it trails the aim a little
  yaw: 0, viewYaw: 0, viewPitch: 0, bob: 0, speed: 0, kick: 0, inv: 0, flyT: 0, bank: 0,
  hover: null, onTarget: false, spinV: 0, fired: 0,
  mags: {},                         // rounds left in each gun that has been put away
  armor: 0, armorMax: 0,            // armor points left, and how many the stage started with
  swapT: 0, swapTo: null,           // switching guns: time left, and the gun being drawn
  heat: 0, wispT: 0,                // a barrel that has just fired keeps smoking for a moment
  vel: new V(), smoke: new THREE.Color(0xd6d0c6),
  rig: null, aimer: null, kickG: null, gun: null, muzzle: null,
};

// A gun's magazine after its upgrades and the developer multiplier; the campaign being played; the guns owned in it.
export const magOf = (id) => Math.max(1, Math.round(gunMag(id) * TUNE.magSize));
const setKey = () => (G.def && G.def.set) || 'west';
// The gun the switch button would draw next, or null with only one gun owned.
export function nextGun() {
  const mine = ownedIn(setKey());
  if (mine.length < 2 && mine[0] === P.weapon) return null;
  return mine[(mine.indexOf(P.weapon) + 1) % mine.length];
}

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
  if (!keepAmmo) { P.ammo = magOf(name); P.reloadT = 0; P.autoReload = 0; }
}
// Put a gun in the player's hands with the rounds it had when it was put away.
export function drawGun(name) {
  if (!WEAPONS[name]) return;
  if (name !== P.weapon) P.mags[P.weapon] = P.ammo;
  const had = name === P.weapon ? P.ammo : P.mags[name];
  setWeapon(name, true);
  P.ammo = had == null ? magOf(name) : Math.min(had, magOf(name));
  P.reloadT = 0; P.autoReload = P.ammo <= 0 ? 0.2 : 0; P.cd = Math.max(P.cd, 0.08);
}

export function resetPlayer() {
  P.hp = TUNE.hearts; P.cx = 0; P.cy = 0.05; P.ax = 0; P.ay = 0.05; P.sx = 0; P.sy = 0; P.ads = 0; P.cd = 0; P.kick = 0; P.inv = 0; P.bob = 0; P.speed = 0; P.viewYaw = 0; P.viewPitch = 0; P.hold = 0;
  P.mags = {}; P.swapT = 0; P.swapTo = null; P.heat = 0; P.vel.set(0, 0, 0); P.aimK = 0; P.beamSet = false; P.bank = 0; P.medUsed = 0;
  P.armor = P.armorMax = save.armor | 0;
  setWeapon(equipped(setKey()));
  // Muzzle smoke is unlit, so it is toned down to suit a dark stage.
  const th = G.def && THEMES[G.def.theme];
  P.smoke.set(0xd6d0c6).multiplyScalar(clamp(0.3 + 0.45 * (th && th.hemi ? th.hemi[2] : 1.4), 0.5, 1));
  const p = W.at(1, 0, 0, _a), q = W.at(0, 0, 0, _b);
  P.yaw = Math.atan2(-(p.x - q.x), -(p.z - q.z));
}

// ---------- camera ----------
const YAW_L = 0.25, YAW_P = 0.38, PITCH_L = 0.12, PITCH_P = 0.16;     // how far the view turns with the aim, landscape and portrait
const REST_Y = 0.05;
const turnYaw = () => (W.portrait ? YAW_P : YAW_L) * TUNE.viewTurn;
const turnPitch = () => (W.portrait ? PITCH_P : PITCH_L) * TUNE.viewTurn;

// lookS: how far along the rail to look; pace: 0 standing .. 1 jogging; aiming: the aim stick is held.
export function updateCamera(dt, lookS, lookY, pace, aiming) {
  // G.cut: the boarding scene has the helicopter rising from its pad, so it sets the height, the look-down and how much it drifts.
  const cam = W.camera, L = G.layout, fly = !!(L && L.heli), cut = fly ? G.cut : null, eyeY = cut ? cut.eye : (L && L.eyeY) || CFG.eye;
  P.speed = damp(P.speed, pace, fly ? 2.2 : 5, dt);
  P.bob += dt * P.speed * 9.6;
  _e.copy(cam.position);
  if (fly) {            // a helicopter never hangs quite still: it drifts a little on the spot
    const t = (P.flyT += dt), k = TUNE.heliSway * (cut ? cut.sway : 1);
    W.at(G.railS, (Math.sin(t * 0.53) * 0.34 + Math.sin(t * 1.31) * 0.11) * k, eyeY + (Math.sin(t * 0.71) * 0.2 + Math.sin(t * 1.9) * 0.05) * k, cam.position);
  } else W.at(G.railS, 0, eyeY + Math.sin(P.bob * 2) * 0.045 * P.speed * TUNE.headBob, cam.position);
  if (dt > 0) { P.vel.copy(cam.position).sub(_e).divideScalar(dt); P.vel.y = 0; if (P.vel.lengthSq() > 144) P.vel.set(0, 0, 0); }      // how fast the player is moving, for smoke
  W.at(lookS, 0, lookY, _a);
  const want = Math.atan2(-(_a.x - cam.position.x), -(_a.z - cam.position.z));
  const turn = angDiff(P.yaw, want) * Math.min(1, dt * (fly ? 1.6 : 3.2));
  P.yaw += turn;
  P.bank = fly && dt > 0 ? damp(P.bank, clamp((-turn / dt) * 0.3, -0.07, 0.07) * TUNE.heliSway, 2.5, dt) : 0;      // it leans into its turns
  P.viewYaw = damp(P.viewYaw, -P.ax * turnYaw(), 7, dt);
  P.viewPitch = damp(P.viewPitch, P.ay * turnPitch(), 7, dt);
  P.kick = Math.max(0, P.kick - dt * 7);

  // Zoom in a little while the aim stick is held, and ease back out on release.
  const zoomTo = aiming && TUNE.adsOn ? 1 : 0;
  P.ads = zoomTo ? Math.min(1, P.ads + dt / Math.max(0.01, TUNE.adsIn)) : Math.max(0, P.ads - dt / Math.max(0.01, TUNE.adsOut));
  const fov = 2 * Math.atan(Math.tan((W.baseFov * RAD) / 2) / lerp(1, TUNE.adsZoom, smooth(P.ads))) / RAD;
  if (Math.abs(fov - cam.fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  P.aimK = aiming ? Math.min(1, P.aimK + dt / Math.max(0.01, TUNE.crossTime)) : Math.max(0, P.aimK - dt / Math.max(0.01, TUNE.crossTime));

  const sh = FX.shakeAmt * TUNE.shake;
  // On foot the view is level and looks up at a flying boss. From the helicopter it looks down on the roofs, nose dipping as it moves off.
  const buzz = fly ? 0.0011 * TUNE.heliSway : 0;
  cam.rotation.set(
    (fly ? -(cut ? cut.pitch : TUNE.heliPitch * RAD) - P.speed * 0.025 : -0.035 + Math.atan2(lookY - 1.45, 14)) + P.viewPitch + P.kick * 0.012 * TUNE.recoil + (Math.random() - 0.5) * (sh * 0.035 + buzz),
    P.yaw + P.viewYaw + (Math.random() - 0.5) * (sh * 0.035 + buzz),
    (fly ? Math.sin(P.flyT * 0.62) * 0.012 * TUNE.heliSway + P.bank : Math.sin(P.bob) * 0.006 * P.speed * TUNE.headBob) + (Math.random() - 0.5) * sh * 0.02,
  );
  if (fly) W.cabin.position.set(-Math.sin(P.flyT * 0.53) * 0.006 - P.bank * 0.1, -Math.sin(P.flyT * 0.71) * 0.005, 0);        // the door frame lags the drift a touch
  cam.updateMatrixWorld(true);
  G.eye.copy(cam.position);
}

// ---------- aiming ----------
// Position aiming: the stick's offset is the aim. Centre is straight ahead, the border is the edge of the screen.
// The aim is held as a direction in the world, so an enemy stays under the crosshair while the view catches up.
function aimByPosition(dt, input, set) {
  const port = W.portrait, yMin = port ? -0.3 : -0.7, yMax = port ? 0.8 : 0.78;
  P.sx = damp(P.sx, clamp(input.stick.x, -1, 1), TUNE.aimSmooth, dt);
  P.sy = damp(P.sy, clamp(input.stick.y, -1, 1), TUNE.aimSmooth, dt);
  P.ax = P.sx * 0.95;
  P.ay = P.sy < 0 ? REST_Y - P.sy * (yMax - REST_Y) : REST_Y - P.sy * (REST_Y - yMin);
  const tV = Math.tan((W.camera.fov * Math.PI) / 360), tH = tV * W.camera.aspect;
  const yaw = P.ax * turnYaw() + Math.atan(P.ax * tH), pitch = P.ay * turnPitch() + Math.atan(P.ay * tV);
  let cx = clamp(Math.tan(yaw + P.viewYaw) / tH, -0.98, 0.98), cy = clamp(Math.tan(pitch - P.viewPitch) / tV, -0.9, 0.95);
  if (set.assist && TUNE.assistReach > 0) {            // the crosshair leans onto an enemy it is close to
    ray.setFromCamera(_ndc.set(cx, cy), W.camera);
    const reach = TUNE.assistReach * RAD * (set.assist === 2 ? 1.5 : 1);
    const near = nearestToRay(ray.ray.origin, ray.ray.direction, reach);
    if (near && (near.e.isEnemy || near.e.kind === 'dyn')) {
      _a.copy(near.point).project(W.camera);
      const k = Math.min(0.95, TUNE.assistLean * (set.assist === 2 ? 1.33 : 1)) * smooth(1 - Math.max(0, near.angle) / reach);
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
    if (foe && foe.angle < 0.006) f *= set.assist === 2 ? 0.55 : 0.72;     // the crosshair drags a little over an enemy
    const px = set.sens * TUNE.glideSpeed * Math.sqrt(w * h) * f * dt;
    P.cx += ((sx / mag) * px) / (w / 2);
    P.cy -= ((sy / mag) * px) / (h / 2);
  } else P.hold = 0;
  // Aim assist. It only ever helps: it steers the crosshair sideways onto an enemy you are already moving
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
  // The gun points where the crosshair points, and slides towards the middle of the screen while zoomed in.
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  const port = W.portrait, a = smooth(P.ads) * TUNE.adsGun, bob = TUNE.headBob;
  P.rig.position.set(
    (port ? 0.17 : 0.3) * (1 - a * 0.6) + Math.cos(P.bob) * 0.008 * P.speed * bob,
    (port ? -0.22 : -0.27) + a * 0.035 + Math.sin(P.bob * 2) * 0.012 * P.speed * bob,
    (port ? -0.62 : -0.66) + a * 0.05,
  );
  _a.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 14);
  P.aimer.lookAt(_a);
}

// ---------- guns ----------
export const reloadSpan = () => gunReload(P.weapon) * TUNE.reloadTime;

// Where a spent case leaves the gun, in the camera's space.
function portPos(out) {
  const mz = P.gun.muzzle || [0, 0.05, 0.5];
  P.gun.root.localToWorld(out.set(-0.02, mz[1] + 0.012, mz[2] * 0.36));
  return W.camera.worldToLocal(out);
}
// Throw one case out of the right-hand side: right and up, a little back towards the shooter.
function ejectShell(w, wait) {
  const sh = w.shell;
  if (!sh || !TUNE.shells) return;
  const k = TUNE.shellKick, z = TUNE.shellSize;
  portPos(_e);
  _f.set(rand(0.7, 1.3) * k, rand(1.7, 2.5) * k, rand(0.05, 0.35) * k);       // up and over, so it clears the gun before it drops
  FX.shell(sh.kind, _e, _f, sh.len * z, sh.r * z, wait || 0);
  sfx.shell(sh.kind);
}
// A revolver or a break-action keeps its empties until it is reloaded, then drops them all at once.
function dumpShells(w, n) {
  const sh = w.shell;
  if (!sh || !TUNE.shells) return;
  for (let i = 0; i < Math.min(n, 3); i++) setTimeout(() => sfx.shell(sh.kind), 90 * i);
  const z = TUNE.shellSize;
  for (let i = 0; i < n; i++) {
    portPos(_e); _e.x += rand(-0.012, 0.012); _e.y += rand(-0.01, 0.01);
    _f.set(rand(-0.25, 0.6), rand(0.2, 0.9), rand(0.1, 0.6)).multiplyScalar(TUNE.shellKick);
    FX.shell(sh.kind, _e, _f, sh.len * z, sh.r * z, 0.1 + i * 0.035);
  }
}

// Smoke at the muzzle. It carries the player's own speed, so it hangs by the barrel instead of rushing past the camera.
function muzzleSmoke(w, at, dir) {
  const k = TUNE.muzzleSmoke;
  if (k <= 0) return;
  const n = w.smoke || (w.delay < 0.1 ? 1 : 2), big = w.flash ? 1.6 : 1;
  for (let i = 0; i < n; i++) {
    _f.copy(P.vel).addScaledVector(dir, rand(0.5, 1.3) * (1 + i * 0.7));
    _f.x += rand(-0.2, 0.2); _f.y += rand(0.25, 0.6); _f.z += rand(-0.2, 0.2);
    FX.puff(_c.copy(at).addScaledVector(dir, 0.04 + i * 0.07), { color: P.smoke, size: rand(0.07, 0.11) * big, grow: rand(3.6, 5.2), life: rand(0.45, 0.85), alpha: Math.min(0.75, 0.34 * k), vel: _f });
  }
}

function startReload() {
  const w = WEAPONS[P.weapon], mag = magOf(P.weapon);
  if (P.reloadT > 0 || P.swapT > 0 || P.ammo >= mag) return;
  P.reloadT = reloadSpan(); P.autoReload = 0;
  sfx.reload(P.weapon, P.reloadT);
  if (w.shell && w.shell.on === 'reload') dumpShells(w, Math.min(mag - P.ammo, 12));
}

// Switch to the next gun owned. The gun in hand drops out of view, and the next one comes up with the rounds it had.
function startSwap() {
  const to = nextGun();
  if (!to || P.swapT > 0) return;
  P.swapTo = to; P.swapT = Math.max(0.05, TUNE.swapTime); P.reloadT = 0; P.autoReload = 0;
  sfx.swap();
}

export function updateWeapon(dt, input, canShoot) {
  P.cd -= dt; P.inv -= dt; P.fired = Math.max(0, P.fired - dt);
  if (input.swap) { input.swap = false; if (canShoot) startSwap(); }
  let lower = 0;                      // 0 gun up .. 1 gun down out of view
  if (P.swapT > 0) {
    const span = Math.max(0.05, TUNE.swapTime);
    P.swapT -= dt;
    if (P.swapTo && P.swapT <= span / 2) { drawGun(P.swapTo); P.swapTo = null; }
    lower = Math.sin(Math.PI * clamp(1 - P.swapT / span, 0, 1));
  }
  const w = WEAPONS[P.weapon];
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) P.ammo = magOf(P.weapon); }
  if (P.autoReload > 0) { P.autoReload -= dt; if (P.autoReload <= 0) startReload(); }
  if (input.reload) { input.reload = false; if (canShoot) startReload(); }
  if (input.fire && canShoot && P.cd <= 0 && P.reloadT <= 0 && P.swapT <= 0) {
    if (P.ammo > 0) fire(w); else startReload();
  }
  // A barrel that has just been fired trails a thin wisp of smoke once the shooting stops.
  P.heat = Math.max(0, P.heat - dt * 0.8);
  if (P.heat > 0.22 && P.fired <= 0 && TUNE.muzzleSmoke > 0 && !lower) {
    P.wispT -= dt;
    if (P.wispT <= 0) {
      P.wispT = 0.07;
      P.muzzle.getWorldPosition(_b);
      _f.copy(P.vel); _f.x += rand(-0.08, 0.08); _f.y += rand(0.35, 0.6); _f.z += rand(-0.08, 0.08);
      FX.puff(_b, { color: P.smoke, size: 0.035, grow: 4, life: 0.6, alpha: Math.min(0.5, 0.2 * TUNE.muzzleSmoke * Math.min(1, P.heat)), vel: _f });
    }
  }
  // Recoil, reload flourish, switching and spinning barrels.
  const span = reloadSpan(), rl = P.reloadT > 0 ? 1 - P.reloadT / span : 0, kick = w.kick * TUNE.recoil;
  P.kickG.rotation.x = -P.kick * 0.2 * kick + (rl ? -Math.sin(rl * Math.PI) * 0.9 : 0) + lower * 0.9;
  P.kickG.rotation.z = rl ? Math.sin(rl * Math.PI) * 0.5 : 0;
  P.kickG.position.z = -P.kick * 0.05 * kick;
  P.kickG.position.y = (rl ? -Math.sin(rl * Math.PI) * 0.06 : 0) - lower * 0.34;
  P.spinV = w.spin ? damp(P.spinV, P.fired > 0 ? 32 : 0, 6, dt) : rl ? 26 : 0;
  P.gun.pose(dt, { spin: P.spinV, t: G.t });
  updateTorch(dt, Math.max(lower, rl ? Math.sin(rl * Math.PI) : 0), kick);
}

// The flashlight shines from the muzzle, so the gun itself stays out of its beam, and points where the gun points, a moment behind it.
// dip: 0..1 while the gun is lowered to reload or switch. kick: the gun's recoil strength.
const COOL = new THREE.Color(0xdfe9ff), WARM = new THREE.Color(0xffdca6);
function updateTorch(dt, dip, kick) {
  const t = W.torch;
  if (!t.visible) return;
  t.intensity = 65 * TUNE.torchPower;
  t.angle = clamp(TUNE.torchAngle, 4, 60) * RAD; t.penumbra = TUNE.torchSoft; t.distance = TUNE.torchReach;
  t.color.copy(COOL).lerp(WARM, TUNE.torchWarm);
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  _e.copy(ray.ray.direction);
  P.muzzle.getWorldPosition(t.position).addScaledVector(_e, 0.06);
  _e.y += P.kick * 0.035 * kick * TUNE.torchKick - dip * 0.42 * TUNE.torchDip;      // recoil lifts it, lowering the gun drops it
  _e.normalize();
  if (!P.beamSet) { P.beam.copy(_e); P.beamSet = true; }
  else P.beam.lerp(_e, TUNE.torchLag <= 0.001 ? 1 : 1 - Math.exp(-dt / TUNE.torchLag)).normalize();
  t.target.position.copy(t.position).addScaledVector(P.beam, 12);
  t.target.updateMatrixWorld();
}

function fire(w) {
  P.cd = w.delay / TUNE.fireRate; P.kick = 1; P.fired = 0.15;
  P.heat = Math.min(1.6, P.heat + 0.16 + w.delay * 1.5);
  if (!TUNE.infAmmo) P.ammo--;
  ray.setFromCamera(_ndc.set(P.cx, P.cy), W.camera);
  const o = ray.ray.origin;
  _d.copy(ray.ray.direction);
  const lv = save.settings.assist, near = lv ? nearestToRay(o, _d, TUNE.shotSnap * RAD * (lv === 2 ? 1.8 : 1) * w.assist) : null;
  if (near) _d.copy(near.dir);
  P.muzzle.getWorldPosition(_b);
  const spread = w.spread * TUNE.spread, dmg = gunDamage(P.weapon) * TUNE.damage;
  let hit = false, crit = false, killed = false;
  for (let i = 0; i < w.pellets; i++) {
    _c.copy(_d);
    if (spread && (i > 0 || w.pellets === 1)) { _c.x += rand(-1, 1) * spread; _c.y += rand(-1, 1) * spread; _c.z += rand(-1, 1) * spread; _c.normalize(); }
    const res = castShot(o, _c);
    if (res) _a.copy(o).addScaledVector(_c, res.t); else _a.copy(o).addScaledVector(_c, 140);
    if (i < 3) FX.tracer(_b, _a, 0xffe2a0);
    if (res && res.e) {
      const wasAlive = res.e.alive;
      if (damage(res.e, dmg, res.crit, _a)) { hit = true; crit = crit || res.crit; if (wasAlive && !res.e.alive) killed = true; }
    } else if (res) {
      FX.sparks(_a, 3, 0xffd9a0, 3, 0.4);
      if (i === 0) { FX.puff(_a, { color: 0x9a8570, size: 0.35, grow: 2.4, life: 0.35, alpha: 0.6 }); sfx.wall(_a); }
    }
  }
  // The flash: a burst of flame and a white-hot core, a few sparks, light thrown on everything near, and a flare in the lens.
  // A scattergun's is bigger; a fast gun's light is held back so it does not strobe. Darker stages show more flare.
  const big = w.flash ? 1.5 : 1, fz = TUNE.muzzleFlash, th = W.theme, dark = clamp((1.6 - (th ? th.hemi[2] : 1.4)) / 0.9, 0, 1);
  if (fz > 0) {
    FX.puff(_b, { flash: true, color: 0xffc070, size: (w.flash || 0.34) * fz, grow: 1.35, life: 0.055 });
    FX.puff(_c.copy(_b).addScaledVector(_d, 0.04), { add: true, color: 0xfff0d2, size: 0.13 * big * fz, grow: 1.6, life: 0.045, alpha: 0.95 });
    FX.sparks(_b, big > 1 ? 4 : 2, 0xffc878, 5, 0.1);
  }
  muzzleSmoke(w, _b, _d);
  if (w.shell && w.shell.on === 'fire') ejectShell(w, w.shell.delay);
  FX.light(_c.copy(_b).addScaledVector(_d, 0.35), 0xffc27a, 55 * TUNE.muzzleLight * big * (w.delay < 0.1 ? 0.6 : 1));
  FX.flare(_b, TUNE.lensFlare * (0.5 + 0.5 * dark) * (big > 1 ? 1.3 : 1) * rand(0.8, 1.1));
  FX.shake(0.05 * w.kick * TUNE.recoil);
  sfx.gun(P.weapon);
  G.hooks.shot(hit, crit, killed, w.weight || 1);
  if (P.ammo <= 0) P.autoReload = 0.12;
}

// A hit on the player. Armor soaks it up first. Returns the hearts lost, or -1 if the hit did not land.
export function hurt(n) {
  if (P.inv > 0 || P.hp <= 0 || TUNE.god) return -1;
  const soak = Math.min(P.armor, n);
  P.armor -= soak; n -= soak;
  P.hp = Math.max(0, P.hp - n); P.inv = TUNE.mercy;
  FX.shake(n ? 0.9 : 0.5); (n ? sfx.hurt : sfx.armor)();
  return n;
}

// A point in the world as screen pixels, for the 2D overlay. Returns null when it is behind the camera.
export function toScreen(p, out) {
  _a.copy(p).project(W.camera);
  if (_a.z > 1 || _a.z < -1) return null;
  out.x = (_a.x * 0.5 + 0.5) * window.innerWidth; out.y = (-_a.y * 0.5 + 0.5) * window.innerHeight;
  return out;
}
