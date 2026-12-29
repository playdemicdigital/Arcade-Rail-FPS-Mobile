// The scene before the helicopter mission: you cross the rooftop pad to the waiting helicopter, climb in at its open door, and it
// lifts off into the mission. It tells the player where they are before the shooting starts. A tap skips it, and it is left out on
// a restart and when the helicopter's model has not loaded.
//
// Steps: walk (on foot, to the door) -> hop (up and in, fading to black) -> dark (a held beat, while the parked helicopter is swapped
// for the view from inside it) -> lift (the ordinary flying camera, risen from the pad to flying height and on to the start line).
import * as THREE from '../vendor/three.module.min.js';
import { G } from './ctx.js';
import { W } from './world.js';
import { P } from './player.js';
import { TUNE } from './tune.js';
import { HELI, CFG } from './config.js';
import { sfx } from './audio.js';
import { clamp, lerp } from './util.js';

const T = { walk: 2.8, hop: 0.62, dark: 0.18, lift: 3.0 };      // seconds
const SIDE = 1;                                                  // which door: +1 is the model's +Z side
const RAD = Math.PI / 180;
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3();
const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const $ = (id) => document.getElementById(id);
let el = null, skipAsked = false;

const local = (x, y, z) => W.heli.g.localToWorld(new THREE.Vector3(x, y, z));

export function initCutscene() {
  el = { cine: $('cine'), fade: $('cineFade'), line: $('cineLine') };
  el.cine.addEventListener('pointerdown', (e) => { e.preventDefault(); skipAsked = true; });
  window.addEventListener('keydown', (e) => { if (G.cut && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) skipAsked = true; });
}

// Start the scene. False when there is no helicopter to board (its model is missing) or the scene is switched off.
export function beginBoarding() {
  const h = W.heli;
  if (!h || !TUNE.heliIntro || !el) return false;
  h.g.visible = true; h.g.updateMatrixWorld(true);
  const len = HELI.len, dx = HELI.door * len, fy = HELI.floor * len;
  G.cut = {
    step: 'walk', t: 0, age: 0, bob: 0, walked: 0, vol: 0.18, pace: 0, sway: 0,
    eye: fy + 1.2, eye0: fy + 1.2, pitch: 0.1,             // read by the flying camera once aboard
    a: local(dx + 6.2, CFG.eye, SIDE * 10.8),              // where you start
    b: local(dx + 0.3, CFG.eye, SIDE * 2.75),              // at the door, outside the skid
    c: local(dx, fy + 1.2, SIDE * 0.7),                    // on the cabin floor
    look: local(dx - 0.5, 1.5, 0),                         // the cabin, which the eyes stay on
    ahead: local(dx + 30, fy + 0.6, 0),                    // past the nose
    lamp: local(dx, fy + 1.45, 0),                         // the cabin's own light
    s0: HELI.pad + dx,
  };
  W.cabin.visible = false; P.rig.visible = false;
  skipAsked = false;
  el.cine.hidden = false; el.fade.style.opacity = 0;
  el.line.innerHTML = '<small>Harbor City · rooftop pad</small>Board the helicopter';
  return true;
}

// Inside: the parked helicopter goes, the door frame and your gun come, and the flying camera takes over from the cabin floor.
function aboard() {
  const c = G.cut;
  W.heli.g.visible = false;
  W.cabin.visible = TUNE.heliFrame;
  P.rig.visible = true;
  G.railS = c.s0;
  const here = W.at(G.railS, 0, 0, _p), on = W.at(G.railS + 8, 0, 0, _t);
  P.yaw = Math.atan2(-(on.x - here.x), -(on.z - here.z));
  P.viewYaw = 0; P.viewPitch = 0; P.flyT = 0; P.bank = 0; P.speed = 0; P.beamSet = false;
  W.flashLight.intensity = 0; W.flashLight.color.set(0xffc27a);
  c.vol = 0.46;
  el.line.innerHTML = '<small>Skyline</small>Lifting off';
}

// One frame of the scene. Returns true on the frame it ends. While c.step is 'dark' or 'lift' the caller runs the flying camera.
export function updateBoarding(dt) {
  const c = G.cut, h = W.heli, cam = W.camera;
  c.t += dt; c.age += dt;
  if (skipAsked && c.age > 0.4) return true;
  skipAsked = false;
  h.spin.rotation.y -= dt * 12;                                               // the rotor is already turning
  h.beacon.material.opacity = c.age % 1.1 < 0.14 ? 1 : 0.1;
  if (c.step === 'walk' || c.step === 'hop') {
    let roll = 0, fade = 0;
    if (c.step === 'walk') {
      const u = Math.min(1, c.t / T.walk), e = 1 - Math.pow(1 - u, 1.7);      // a walk that slows as you reach the door
      const speed = (1.7 * Math.pow(1 - u, 0.7) * c.a.distanceTo(c.b)) / T.walk, k = Math.min(1, speed / 2.4);
      _p.lerpVectors(c.a, c.b, e); _t.copy(c.look);
      c.bob += speed * dt * 4.2; _p.y += Math.sin(c.bob * 2) * 0.04 * k; roll = Math.sin(c.bob) * 0.007 * k;
      if ((c.walked += speed * dt) > 0.82) { c.walked = 0; sfx.step('concrete', 0.5 + 0.3 * k); }
      c.vol = lerp(0.18, 0.42, e);                                            // the rotor gets louder as you near it
      if (u >= 1) { c.step = 'hop'; c.t = 0; sfx.step('concrete', 1); }
    } else {
      const u = Math.min(1, c.t / T.hop), e = ease(u);
      _p.lerpVectors(c.b, c.c, e); _p.y += Math.sin(u * Math.PI) * 0.2;       // up and in
      _t.lerpVectors(c.look, c.ahead, e * 0.12);                              // eyes stay on the cabin; the turn to the nose happens in the dark
      fade = clamp((u - 0.12) / 0.62, 0, 1);
      c.vol = 0.44;
      if (u >= 1) { c.step = 'dark'; c.t = 0; fade = 1; sfx.step('concrete', 0.9); aboard(); }
    }
    el.fade.style.opacity = fade;
    if (c.step === 'dark') return false;
    cam.position.copy(_p); G.eye.copy(_p);
    _d.subVectors(_t, _p);
    cam.rotation.set(Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), Math.atan2(-_d.x, -_d.z), roll);
    // The flashlight in your hand on the way over, and the lamp in the cabin.
    const t = W.torch;
    if (t.visible) {
      t.intensity = 65 * TUNE.torchPower; t.angle = clamp(TUNE.torchAngle, 4, 60) * RAD; t.penumbra = TUNE.torchSoft; t.distance = TUNE.torchReach;
      t.position.copy(_p); t.position.y -= 0.3; t.target.position.copy(_t); t.target.updateMatrixWorld();
    }
    W.flashLight.color.set(0xffd9a0); W.flashLight.position.copy(c.lamp); W.flashLight.intensity = 14;
    return false;
  }
  if (c.step === 'dark') {
    el.fade.style.opacity = 1;
    if (c.t >= T.dark) { c.step = 'lift'; c.t = 0; }
    return false;
  }
  // lift: straight up at first, then forward and up to the start line, the view tipping down onto the roofs
  const u = Math.min(1, c.t / T.lift), up = ease(clamp(u / 0.85, 0, 1)), go = ease(clamp((u - 0.12) / 0.88, 0, 1));
  G.railS = lerp(c.s0, 0, go);
  c.eye = lerp(c.eye0, G.layout.eyeY, up); c.pitch = lerp(0.1, TUNE.heliPitch * RAD, ease(u)); c.sway = up;
  c.pace = Math.sin(Math.PI * go) * 0.9; c.vol = 0.46 + 0.1 * Math.sin(Math.PI * u);
  el.fade.style.opacity = 1 - clamp(c.t / 0.5, 0, 1);
  return u >= 1;
}

// The scene is over, whether it ran out or was skipped: leave everything as the mission expects to find it.
export function endBoarding() {
  if (!G.cut) return;
  if (G.cut.step === 'walk' || G.cut.step === 'hop') aboard();
  G.railS = 0; G.cut = null; skipAsked = false;
  el.cine.hidden = true; el.fade.style.opacity = 0;
}
