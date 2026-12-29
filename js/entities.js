// Everything that can be shot: enemies, bosses, the things bosses lob, explosive barrels, tin cans and supply crates.
import * as THREE from '../vendor/three.module.min.js';
import { ENEMIES, CFG } from './config.js';
import { TUNE } from './tune.js';
import { makeModel } from './models.js';
import { TEX } from './build.js';
import { W } from './world.js';
import { FX } from './fx.js';
import { sfx, Audio } from './audio.js';
import { G } from './ctx.js';
import { clamp, lerp, damp, smooth, rand, pick, angDiff } from './util.js';

const V = THREE.Vector3;
const _a = new V(), _b = new V(), _c = new V(), _d = new V();
const SCRAP = { grunt: ['#b5532a', '#a9b2b6', '#4a505a', '#6b4226'], sniper: ['#2b3854', '#a9b2b6', '#c9973a', '#1f1d24'], drone: ['#4a505a', '#a9b2b6', '#c2342e'],
  roller: ['#b5532a', '#262a31', '#c2342e'], heavy: ['#5a4a48', '#c9973a', '#4a505a', '#262a31'], boss1: ['#a8322a', '#c9973a', '#262a31'], boss2: ['#2f3240', '#f0c040', '#6a3f8f'],
  quadcopter: ['#5a5f66', '#8a9096', '#2a2d32'], bombrover: ['#4a5058', '#2a2d32', '#d2622a'], guntruck: ['#2a2c30', '#6a4a3a', '#8a9096'], gunship: ['#22252b', '#5a5f66', '#b03a34'] };

export const E = {
  list: [],            // every live shootable
  chargers: 0,         // robots winding up a shot right now
  rest: 0,             // no robot starts winding up before this time
  boss: null,
  corpses: [],         // beaten human enemies, still falling over
};

let shadowGeo = null, shadowMat = null;
function shadow(size) {
  if (!shadowGeo) { shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2); shadowMat = new THREE.MeshBasicMaterial({ map: TEX.shadow, transparent: true, depthWrite: false, opacity: 0.55 }); }
  const m = new THREE.Mesh(shadowGeo, shadowMat);
  m.scale.set(size, 1, size); m.renderOrder = 1;
  W.group.add(m);
  return m;
}

export function resetEntities() {
  for (const e of E.list) drop(e);
  for (const c of E.corpses) removeCorpse(c);
  E.list.length = 0; E.corpses.length = 0; E.chargers = 0; E.boss = null; E.rest = 0;
}
function drop(e) {
  if (e.corpse) { if (e.cover) e.cover.busy = null; if (e.token) { e.token = false; E.chargers = Math.max(0, E.chargers - 1); } return; }
  if (e.m) { if (e.m.root.parent) e.m.root.parent.remove(e.m.root); e.m.dispose(); }
  if (e.sh && e.sh.parent) e.sh.parent.remove(e.sh);
  if (e.cover) e.cover.busy = null;
  if (e.token) { e.token = false; E.chargers = Math.max(0, E.chargers - 1); }
}

const chargeMul = () => (G.def ? G.def.chargeMul : 1) * TUNE.windup;
const maxChargers = () => (TUNE.shooters > 0 ? TUNE.shooters : G.def ? G.def.maxChargers : 2);
function takeToken(e) { if (e.token) return true; if (TUNE.passive || E.chargers >= maxChargers() || G.t < E.rest) return false; e.token = true; E.chargers++; return true; }
function giveToken(e, fired) { if (e.token) { e.token = false; E.chargers = Math.max(0, E.chargers - 1); } if (fired) E.rest = G.t + (G.def && G.def.breather != null ? G.def.breather : 0.5) * TUNE.cooldown; }

function base(kind, pos, spheres) {
  const e = { kind, pos: pos.clone(), yaw: 0, alive: true, hittable: true, t: 0, charge: -1, isEnemy: false, counts: false,
    spheres: spheres.map((s) => ({ o: s, c: new V(), r: s[3], crit: !!s[4] })) };
  E.list.push(e);
  return e;
}
function placeSpheres(e, scale) {
  const yw = e.yaw + (e.yawBias || 0), cs = Math.cos(yw), sn = Math.sin(yw), k = scale || 1;
  for (const s of e.spheres) {
    const o = s.o;
    s.c.set(e.pos.x + (o[0] * cs + o[2] * sn) * k, e.pos.y + o[1] * k * (e.squash || 1), e.pos.z + (-o[0] * sn + o[2] * cs) * k);
  }
}
function face(e, dt, k) {
  const want = Math.atan2(G.eye.x - e.pos.x, G.eye.z - e.pos.z);
  let d = want - e.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  e.yaw += d * (dt == null ? 1 : Math.min(1, dt * (k || 8)));
}

// ---------- robots ----------
export function spawnEnemy(type, stop, opt) {
  // The behaviour comes from ENEMIES; the look, name and hit zones come from the campaign's cast.
  const def = Object.assign({}, ENEMIES[type], (G.set && G.set.cast[type]) || {});
  const hp = def.hp * (def.boss ? TUNE.bossHp : TUNE.enemyHp);
  const e = base(type, _a.set(0, 0, 0), def.spheres);
  Object.assign(e, { isEnemy: true, counts: !(opt && opt.extra), def, type, hp, hp0: hp, bounty: def.bounty, stop, state: 'in', st: 0, aim: 0, flash: 0, squash: 1, scale: def.scale || 1, yawBias: def.yawBias || 0, wait: rand(0.15, 0.6), token: false });
  e.m = makeModel(def.slot);
  if (def.lift && e.m.lift) e.m.lift(def.lift);
  if (e.scale !== 1) e.m.root.scale.setScalar(e.scale);
  W.group.add(e.m.root);
  if (def.slot === 'gunship') {        // a blurred rotor disc, so the helicopter does not hang on still blades
    const disc = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24), new THREE.MeshBasicMaterial({ color: 0x15171c, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 1.25; e.m.root.add(disc); e.rotor = disc;
  }
  for (const l of def.lights || []) {    // headlights
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: 0xfff2c8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.set(l[0], l[1], l[2]); sp.scale.setScalar(l[3] || 1.5); e.m.root.add(sp);
  }
  e.sh = shadow(type === 'heavy' ? 2.2 : def.boss ? (def.hover ? 7 : 5) : 1.4);
  INIT[def.boss ? 'boss' : type](e, stop, opt || {});
  face(e);
  sync(e, 0);
  sfx.spawn(e);
  return e;
}

const INIT = {
  grunt(e, stop) {
    const free = stop.cover.filter((c) => !c.busy);
    const cv = (e.cover = free.length ? pick(free) : pick(stop.cover));
    cv.busy = e;
    e.tall = cv.tall; e.hide = cv.hide; e.out = cv.out; e.k = 0; e.hittable = false;
    e.pos.copy(e.hide);
  },
  sniper(e, stop) {
    const free = stop.perch.filter((c) => !c.busy);
    if (free.length) { const p = (e.cover = pick(free)); p.busy = e; e.pos.copy(p.pos); e.tall = false; }
    else { INIT.grunt(e, stop); return; }
    e.hide = e.out = e.pos.clone(); e.k = 0; e.hittable = false;
  },
  drone(e, stop, opt) {
    // From the helicopter they come up to meet you: a little below your own height, where the view looks.
    const lift = ((G.layout && G.layout.eyeY) || CFG.eye) - CFG.eye;
    e.dd = rand(7, 13.5) + (lift ? 3 : 0); e.lat = rand(-1, 1) * Math.min(5.5, e.dd * 0.42); e.h = rand(2.3, Math.min(4.6, 1.6 + e.dd * 0.33)) + lift * 0.27; e.ph = rand(6.28);
    e.pos.copy(W.at(G.railS + 34, (e.lat > 0 ? 1 : -1) * rand(8, 14), rand(7, 11) + lift, _a));
    if (lift) e.sh.visible = false;          // too high over the roofs to throw a shadow on them
    e.wait = rand(0.5, 1.1); e.follow = !!opt.follow;
  },
  roller(e, stop) {
    e.rs = stop.s + rand(26, 30); e.lat = rand(-2, 2); e.ph = rand(6.28); e.rs0 = e.rs - stop.s;
    e.pos.copy(W.at(e.rs, e.lat, 0, _a)); e.beep = 0;
  },
  heavy(e, stop) {
    e.rs = stop.s + rand(25, 28); e.lat = rand(-3, 3); e.stand = 12; e.lat1 = 0;
    for (let i = 0; i < 10; i++) {          // stand somewhere in plain view
      const d = rand(10.5, 13.5), l = (Math.random() < 0.5 ? -1 : 1) * rand(1.2, 3.8), p = W.at(stop.s + d, l, 0, _a);
      if (W.seen(stop.eye, p, 1.35) && W.seen(stop.eye, p, 2.3)) { e.stand = d; e.lat1 = l; break; }
    }
    e.pos.copy(W.at(e.rs, e.lat, 0, _a)); e.wait = 1.6;
  },
  boss(e, stop) {
    e.rs = stop.s + (e.def.hover ? 46 : 30); e.lat = 0; e.stand = e.def.stand || 15.5; e.sway = 0;
    e.pos.copy(W.at(e.rs, 0, e.def.hover || 0, _a));
    e.plan = 0; e.act = 'enter'; e.at = 0; e.rage = false; e.cannonDmg = 0; e.volleyLeft = 0; e.gang = 0; e.drops = [0.66, 0.33];
    E.boss = e;
    sfx.bossRoar(e);
  },
};

function sync(e, dt) {
  const r = e.m.root;
  r.position.copy(e.pos); r.rotation.y = e.yaw + e.yawBias;
  if (e.squash !== 1 || r.scale.y !== e.scale) r.scale.set(e.scale, e.scale * e.squash, e.scale);
  if (e.flash > 0) { e.flash = Math.max(0, e.flash - dt * 7); e.m.flash(e.flash); }
  e.sh.position.set(e.pos.x, 0.03, e.pos.z);
  placeSpheres(e, e.scale);
}

// One robot fires: tracer, bang, and the player takes the hit.
function shoot(e, dmg, muzzleY) {
  _a.copy(e.pos); _a.y += muzzleY * e.scale;
  _b.copy(G.eye); _b.y -= 0.25; _b.x += rand(-0.2, 0.2);
  FX.tracer(_a, _b, 0xff6a4a);
  FX.puff(_a, { flash: true, color: 0xffa060, size: 1.1, life: 0.09 });
  sfx.enemyShot(e);
  G.hooks.hurt(dmg, e.pos);
}

// Shared wind-up: wait for a turn, charge with a visible ring, then fire.
function attackCycle(e, dt, chargeT, coolT, dmg, muzzleY) {
  if (e.state === 'ready') {
    e.wait -= dt;
    if (e.wait <= 0 && takeToken(e)) { e.state = 'charge'; e.charge = 0; e.warned = false; }
  } else if (e.state === 'charge') {
    e.charge += dt / (chargeT * chargeMul());
    e.aim = Math.min(1, e.aim + dt * 4);
    if (e.charge > 0.72 && !e.warned) { e.warned = true; sfx.warn(); }
    if (e.charge >= 1) { shoot(e, dmg, muzzleY); giveToken(e, true); e.charge = -1; e.state = 'cool'; e.wait = coolT * TUNE.cooldown * rand(0.8, 1.3); return true; }
  } else if (e.state === 'cool') {
    e.aim = Math.max(0, e.aim - dt * 3);
    e.wait -= dt;
    if (e.wait <= 0) { e.state = 'ready'; e.wait = rand(0.1, 0.45); }
  }
  return false;
}

const UPDATE = {
  grunt(e, dt) {
    if (e.state === 'in') {
      e.k = Math.min(1, e.k + dt / 0.45);
      if (e.k >= 1) e.state = 'ready';
    } else if (e.state === 'duck') {
      e.k = Math.max(0, e.k - dt / 0.3);
      e.wait -= dt;
      if (e.wait <= 0) e.state = 'in';
    } else if (attackCycle(e, dt, e.def.charge, e.def.cool, e.def.dmg, 1.4)) {
      if (Math.random() < 0.35 && e.type === 'grunt') { e.state = 'duck'; e.wait = rand(0.7, 1.3); }
    }
    const k = smooth(e.k);
    if (e.tall) { e.pos.lerpVectors(e.hide, e.out, k); e.squash = 1; } else { e.squash = 0.4 + 0.6 * k; }
    e.hittable = e.k > 0.5;
    face(e, dt);
    e.m.pose(dt, { aim: e.aim, t: e.t, moving: e.state === 'in' && e.tall });
  },
  drone(e, dt) {
    const s = G.railS + e.dd;
    W.at(s, e.lat + Math.sin(e.t * 1.25 + e.ph) * 1.5, e.h + Math.sin(e.t * 2.1 + e.ph) * 0.45, _a);
    e.pos.x = damp(e.pos.x, _a.x, 2.4, dt); e.pos.y = damp(e.pos.y, _a.y, 2.4, dt); e.pos.z = damp(e.pos.z, _a.z, 2.4, dt);
    if (e.state === 'in') { if (e.pos.distanceTo(_a) < 2) e.state = 'ready'; }
    else attackCycle(e, dt, e.def.charge, e.def.cool, e.def.dmg, -0.1);
    face(e, dt);
    e.m.root.rotation.z = Math.sin(e.t * 1.25 + e.ph) * 0.18;
    e.m.pose(dt, { aim: e.aim, t: e.t, spin: 38, moving: true });
  },
  roller(e, dt) {
    const d = e.rs - G.railS;
    e.rs -= e.def.speed * dt * (e.t < 0.4 ? 0.3 : 1);
    W.at(e.rs, e.lat * clamp(d / 10, 0, 1) + Math.sin(e.t * 2.3 + e.ph) * 1.7 * clamp((d - 3) / 8, 0, 1), 0, e.pos);
    e.charge = clamp(1 - (d - 2) / (e.rs0 - 2), 0, 1);
    e.beep -= dt;
    if (e.beep <= 0) { e.beep = lerp(0.55, 0.09, e.charge); sfx.fuse(e.pos); FX.sparks(_a.copy(e.pos).setY(e.def.sparkY || 1.55), 2, 0xffd060, 2, 0.5); }
    face(e, dt);
    e.m.pose(dt, { t: e.t, spin: 11, moving: true });
    if (d < 2) {            // reached the player
      e.alive = false; e.silent = true;
      FX.explosion(_a.copy(e.pos).setY(0.9), 1.1); sfx.boom(e.pos);
      G.hooks.hurt(e.def.dmg, e.pos);
    }
  },
  heavy(e, dt) {
    const d = e.rs - G.railS;
    if (d > e.stand) { e.rs -= 1.7 * dt; e.lat = damp(e.lat, e.lat1, 0.8, dt); e.walk = true; } else e.walk = false;
    W.at(e.rs, e.lat, e.walk ? Math.abs(Math.sin(e.t * 4)) * 0.06 : 0, e.pos);
    if (e.state === 'in') { e.wait -= dt; if (e.wait <= 0) e.state = 'ready'; }
    else attackCycle(e, dt, e.def.charge, e.def.cool, e.def.dmg, 1.7);
    face(e, dt, 4);
    e.m.root.rotation.z = e.walk ? Math.sin(e.t * 4) * 0.05 : 0;
    e.m.pose(dt, { aim: e.aim, t: e.t, moving: e.walk });
  },
  boss(e, dt) {
    const def = e.def, rage = (e.rage = e.hp < e.hp0 * 0.5), ph = rage ? 1 : 0;
    const d = e.rs - G.railS;
    const top = e.pos.y + def.top * e.scale;
    if (e.act === 'enter') {
      e.rs -= (def.hover ? 8 : 4.2) * dt;
      if (d <= e.stand) { e.act = 'idle'; e.at = 1.2; }
    } else {
      e.sway += dt * (rage ? 0.75 : 0.5);
      e.lat = Math.sin(e.sway) * (def.sway || 3.6);
    }
    _c.copy(e.pos);
    W.at(e.rs, e.lat, def.hover ? def.hover + Math.sin(e.t * 1.3) * 0.4 : def.drive ? 0 : Math.abs(Math.sin(e.t * 2.6)) * 0.1, e.pos);
    face(e, dt, 3);
    if (def.drive && dt > 0) {                 // a vehicle points its nose (local -X) the way it is travelling
      const vx = e.pos.x - _c.x, vz = e.pos.z - _c.z, sp = Math.hypot(vx, vz) / dt;
      if (sp > 0.5) e.yawBias += angDiff(e.yawBias, Math.atan2(vz, -vx) - e.yaw) * Math.min(1, dt * 3.5);
      e.m.root.rotation.z = Math.sin(e.t * 9) * 0.006 * Math.min(1, sp / 2);
    }
    if (e.rotor) e.rotor.rotation.z += dt * 30;
    if (def.hover) e.m.root.rotation.z = Math.cos(e.sway) * 0.12;
    if (e.drops.length && e.hp < e.hp0 * e.drops[0]) {        // an oil can rolls in at two-thirds and one-third health
      e.drops.shift();
      spawnTarget('crate', W.at(e.stop.s + rand(5.2, 7.5), (Math.random() < 0.5 ? -1 : 1) * rand(2.6, 4), 0), { item: 'hp' });
      G.hooks.callout((G.set ? G.set.hp : 'Health') + '!', 0.9, 'Supply drop');
    }
    e.at -= dt;
    if (e.act === 'idle' && e.at <= 0) {
      const seq = ['volley', 'gang', 'cannon', 'volley', 'cannon', 'gang'];
      e.act = seq[e.plan++ % seq.length];
      if (e.act === 'gang' && E.list.filter((o) => o.isEnemy && o.alive && o !== e).length >= 3) e.act = 'volley';
      if (e.act === 'volley') { e.volleyLeft = def.volley[ph]; e.at = 0.3; }
      else if (e.act === 'cannon') { e.charge = 0; e.cannonDmg = 0; e.warned = false; }
      else { e.at = 0.9; e.gangLeft = rage ? 3 : 2; }
    }
    if (e.act === 'volley' && e.at <= 0) {
      if (e.volleyLeft-- > 0) { lob(_a.copy(e.pos).add(_b.set(rand(-1.6, 1.6), (def.throwY != null ? def.throwY : 3.6) * e.scale, 0.6)), def.proj || 'dyn'); e.at = rage ? 0.36 : 0.5; e.aim = 1; }
      else { e.act = 'idle'; e.at = rage ? 1.0 : 1.5; }
    }
    if (e.act === 'gang' && e.at <= 0) {
      if (e.gangLeft-- > 0) { G.hooks.reinforce(pick(def.gang), e.stop); e.at = 0.45; }
      else { e.act = 'idle'; e.at = rage ? 1.0 : 1.6; }
    }
    if (e.act === 'cannon') {
      e.charge += dt / def.cannon[ph];
      e.aim = Math.min(1, e.aim + dt * 2);
      if (e.charge > 0.75 && !e.warned) { e.warned = true; sfx.warn(); }
      if (e.cannonDmg >= def.stagger) {              // enough hits during the wind-up knock the shot away
        e.charge = -1; e.act = 'stun'; e.at = 2.2; e.flash = 1;
        G.hooks.bounty(500, _a.copy(e.pos).setY(top * 0.9), 'INTERRUPTED');
        G.hooks.callout('INTERRUPTED!', 0.9);
        FX.explosion(_a.copy(e.pos).setY(def.hover ? e.pos.y : top * 0.6), 0.8); sfx.boom(e.pos);
      } else if (e.charge >= 1) {
        e.charge = -1;
        _a.copy(e.pos); _a.y += (def.muzzleY != null ? def.muzzleY : 2.6) * e.scale;
        FX.puff(_a, { flash: true, color: 0xffa040, size: 4, life: 0.14 }); FX.tracer(_a, _b.copy(G.eye).setY(G.eye.y - 0.3), 0xff5030);
        sfx.boom(e.pos); G.hooks.hurt(2, e.pos);
        e.act = 'idle'; e.at = rage ? 0.9 : 1.4;
      }
    }
    if (e.act === 'stun') { e.aim = Math.max(0, e.aim - dt * 2); e.m.root.rotation.x = Math.sin(e.t * 20) * 0.03; if (e.at <= 0) { e.act = 'idle'; e.at = 0.8; e.m.root.rotation.x = 0; } }
    if (e.act === 'idle') e.aim = Math.max(0, e.aim - dt * 1.5);
    if (def.smokeY !== null && Math.random() < dt * 5) FX.puff(_a.copy(e.pos).add(_b.set(rand(-0.7, 0.7), (def.smokeY || 5) * e.scale, -0.6)), { color: rage ? 0x5a3028 : 0x555055, size: 0.8, grow: 2.6, life: 1.1, alpha: 0.55, vel: new V(rand(-0.2, 0.2), 1.6, rand(-0.2, 0.2)) });
    e.m.pose(dt, { aim: e.aim, t: e.t, moving: e.act === 'enter' });
  },
};
UPDATE.sniper = UPDATE.grunt;

// ---------- other shootables ----------
// Something a boss lobs at the player: a dynamite stick, a grenade or a rocket. All can be shot out of the air.
function lob(from, kind) {
  const e = base('dyn', from, [[0, 0, 0, 0.6]]);
  const rocket = kind === 'rocket';
  e.from = from.clone(); e.T = rocket ? rand(2.7, 3.3) : rand(2.8, 3.4); e.arc = rocket ? rand(0.4, 1.4) : rand(2.6, 4.2); e.side = rand(-1.6, 1.6); e.rocket = rocket;
  if (G.layout.ceil) e.arc = Math.min(e.arc, Math.max(0.6, G.layout.ceil - 1.1 - (from.y + G.eye.y) / 2));       // stay under an indoor ceiling
  const g = new THREE.Group();
  const geo = kind === 'grenade' ? new THREE.SphereGeometry(0.17, 8, 6) : rocket ? new THREE.CylinderGeometry(0.1, 0.13, 0.95, 7) : new THREE.CylinderGeometry(0.09, 0.09, 0.55, 6);
  if (rocket) geo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: kind === 'grenade' ? 0x4c5a3a : rocket ? 0x9aa0a6 : 0xc2342e }));
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color: rocket ? 0xff8a30 : 0xffc050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  if (rocket) { spark.position.z = -0.6; spark.scale.setScalar(1.3); } else { spark.position.y = 0.34; spark.scale.setScalar(0.7); }
  g.add(body, spark); W.group.add(g);
  e.m = { root: g, dispose() { geo.dispose(); body.material.dispose(); spark.material.dispose(); }, flash() {}, pose() {} };
  sfx.launch(kind, from);
}

export function spawnTarget(kind, pos, extra) {
  const S = { tnt: [[0, 0.5, 0, 0.55]], can: [[0, 0, 0, 0.26]], crate: [[0, 0.38, 0, 0.55]] }[kind];
  const e = base(kind, pos, S);
  Object.assign(e, extra || {});
  if (kind === 'can') {
    const c = pick(['#a9b2b6', '#7fa06a', '#c98a4a', '#6a86a0']);
    const mesh = new THREE.Mesh(canGeo || (canGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.22, 7)), new THREE.MeshLambertMaterial({ color: c }));
    mesh.position.copy(pos); W.group.add(mesh);
    e.m = { root: mesh, dispose() { mesh.material.dispose(); }, flash() {}, pose() {} }; e.col = c;
  } else {
    const props = (G.set && G.set.props) || { tnt: 'tnt', crate: 'crate' };
    e.m = makeModel(kind === 'tnt' ? props.tnt : props.crate);
    e.m.root.position.copy(pos); e.m.root.rotation.y = rand(6.28);
    W.group.add(e.m.root);
    e.sh = shadow(1.2); e.sh.position.set(pos.x, 0.03, pos.z);
  }
  placeSpheres(e, 1);
  return e;
}
let canGeo = null;

// ---------- frame update ----------
// Which engines, rotors and motors can be heard, and how loud: the nearest of each kind sets it, more of them add a little.
const BOSSLOOP = { guntruck: 'loop_truck', gunship: 'loop_heli', boilerbill: 'loop_steam', ironbaron: 'loop_steam' };
const _mach = {};
function machines() {
  for (const k of Object.keys(_mach)) _mach[k] = 0;
  for (const e of E.list) {
    if (!e.alive || !e.isEnemy) continue;
    const key = e.def.boss ? BOSSLOOP[e.def.slot] : e.type === 'drone' ? (e.def.slot === 'quadcopter' ? 'loop_drone' : 'loop_buzzard') : e.type === 'roller' ? 'loop_rover' : null;
    if (!key) continue;
    const near = 1 / (1 + e.pos.distanceTo(G.eye) / (e.def.boss ? 34 : 13));
    _mach[key] = Math.min(1, Math.max(_mach[key] || 0, near) + (_mach[key] ? 0.08 : 0));
  }
  if (G.layout && G.layout.heli) _mach.loop_heli = Math.max(_mach.loop_heli || 0, G.cut ? G.cut.vol : 0.46);       // your own rotor; in the boarding scene it grows as you near it
  Audio.machines(_mach);
}

export function updateEntities(dt) {
  machines();
  for (let i = E.list.length - 1; i >= 0; i--) {
    const e = E.list[i];
    e.t += dt;
    if (e.isEnemy) { UPDATE[e.def.boss ? 'boss' : e.type](e, dt); if (e.alive) sync(e, dt); }
    else if (e.kind === 'dyn') {
      const k = e.t / e.T;
      _a.copy(G.eye); _a.y -= 0.35;
      e.pos.lerpVectors(e.from, _a, k);
      e.pos.y += Math.sin(k * Math.PI) * e.arc;
      e.pos.x += Math.sin(k * Math.PI) * e.side * 0.6;
      e.m.root.position.copy(e.pos);
      if (e.rocket) e.m.root.lookAt(G.eye); else { e.m.root.rotation.x += dt * 9; e.m.root.rotation.z += dt * 5; }
      e.charge = k;
      placeSpheres(e, 1);
      if (k >= 1) { e.alive = false; FX.explosion(e.pos, 0.8); sfx.boom(e.pos); G.hooks.hurt(1, e.pos); }
    } else if (e.kind === 'crate') { e.m.root.rotation.y += dt * 0.8; }
    if (!e.alive) { drop(e); E.list.splice(i, 1); }
  }
  // Beaten human enemies fall, lie a moment, then sink away.
  for (let i = E.corpses.length - 1; i >= 0; i--) {
    const c = E.corpses[i];
    c.t += dt;
    c.m.pose(dt, { t: c.t });
    if (!c.clip) { const k = smooth(c.t / 0.5); c.m.root.rotation.x = -k * 1.45; c.m.root.position.y = c.y0 + k * 0.12; }
    if (c.t > c.lie) { c.m.root.position.y -= dt * 0.9; c.sh.scale.multiplyScalar(Math.max(0, 1 - dt * 2)); }
    if (c.t > c.lie + 1.2) { removeCorpse(c); E.corpses.splice(i, 1); }
  }
}
function removeCorpse(c) { if (c.m.root.parent) c.m.root.parent.remove(c.m.root); c.m.dispose(); if (c.sh && c.sh.parent) c.sh.parent.remove(c.sh); }
function fall(e) {
  e.corpse = true; e.m.flash(0);
  const clip = e.m.die ? e.m.die() : 0;
  e.m.root.scale.set(e.scale, e.scale, e.scale);
  E.corpses.push({ m: e.m, sh: e.sh, t: 0, clip, lie: (clip || 0.5) + 1.3, y0: e.pos.y });
  if (E.corpses.length > 10) removeCorpse(E.corpses.shift());
}

// Robots still to beat in the current fight.
export const enemiesLeft = () => { let n = 0; for (const e of E.list) if (e.isEnemy && e.alive && e.counts) n++; return n; };

// ---------- shooting ----------
const RANGE = 55;        // nothing farther than this can be hit or locked on to
function raySphere(o, d, c, r) {
  const ox = c.x - o.x, oy = c.y - o.y, oz = c.z - o.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  if (b < 0) return Infinity;
  const q = ox * ox + oy * oy + oz * oz - b * b;
  if (q > r * r) return Infinity;
  return b - Math.sqrt(r * r - q);
}

// What a bullet along this ray hits: { e, crit, t } or { t } for scenery, or null for open sky.
export function castShot(o, d) {
  let bestT = W.rayWorld(o, d), best = null, crit = false;
  for (const e of E.list) {
    if (!e.alive || !e.hittable) continue;
    let t = Infinity, c = false;
    for (const s of e.spheres) { const ts = raySphere(o, d, s.c, s.r); if (ts < Infinity) { if (ts < t) t = ts; if (s.crit) c = true; } }
    if (t < bestT && t < RANGE) { bestT = t; best = e; crit = c; }
  }
  if (best) return { e: best, crit, t: bestT };
  return bestT < 400 ? { e: null, t: bestT } : null;
}

// Nearest visible target to the ray, by angle. Used for aim assist and the crosshair's lock colour.
// A robot half behind a crate still counts if the top of the part is in view.
const _cand = [];
export function nearestToRay(o, d, maxAngle) {
  _cand.length = 0;
  for (const e of E.list) {
    if (!e.alive || !e.hittable) continue;
    for (const s of e.spheres) {
      const ox = s.c.x - o.x, oy = s.c.y - o.y, oz = s.c.z - o.z;
      const b = ox * d.x + oy * d.y + oz * d.z;
      if (b < 1 || b > RANGE) continue;
      const miss = Math.sqrt(Math.max(0, ox * ox + oy * oy + oz * oz - b * b)) - s.r;
      const a = miss / b - (s.crit ? 0.004 : 0);
      if (a < maxAngle) _cand.push({ e, s, a });
    }
  }
  _cand.sort((p, q) => p.a - q.a);
  for (let i = 0; i < _cand.length && i < 4; i++) {
    const c = _cand[i];
    for (const lift of [0, 0.7]) {
      _d.copy(c.s.c); _d.y += c.s.r * lift; _d.sub(o);
      const dist = _d.length(); _d.multiplyScalar(1 / dist);
      if (W.rayWorld(o, _d) >= dist - c.s.r) return { e: c.e, angle: c.a, dir: _d, point: _c.copy(c.s.c).setY(c.s.c.y + c.s.r * lift) };
    }
  }
  return null;
}

export function damage(e, dmg, crit, point) {
  if (!e.alive) return false;
  if (!e.isEnemy) {
    e.alive = false;
    if (e.kind === 'can') { sfx.can(e.pos); FX.sparks(e.pos, 8, 0xfff0c0, 5, 0.6); FX.debris(e.pos, 3, [e.col], 5, 0.09); G.hooks.bounty(50, e.pos, ''); }
    else if (e.kind === 'tnt') explode(_a.copy(e.pos).setY(0.6), 5, 7, true);
    else if (e.kind === 'dyn') { G.hooks.bounty(60, e.pos, ''); explode(e.pos, 2.6, 3, true, 0.7); }
    else if (e.kind === 'crate') { FX.debris(_a.copy(e.pos).setY(0.4), 7, ['#8a5a34', '#6b4226'], 4, 0.14); FX.sparks(_a, 12, 0xffe090, 5, 0.8); G.hooks.give(e.item, e.pos); }
    return true;
  }
  const d = dmg * (crit ? (e.def.boss ? 2 : 2.5) : 1);
  e.hp -= d; e.flash = 1;
  if (e.def.boss && e.act === 'cannon') e.cannonDmg += d;
  if (e.charge >= 0 && !e.def.boss && e.type !== 'roller') e.charge = Math.max(0, e.charge - (e.type === 'heavy' ? 0.1 : 0.3));   // a hit throws off its aim
  if (e.def.human) { FX.puff(point, { color: 0x77726a, size: 0.22, grow: 2.2, life: 0.22, alpha: 0.55 }); FX.sparks(point, crit ? 4 : 2, 0xffe6b0, 3, 0.3); }
  else FX.sparks(point, crit ? 9 : 5, crit ? 0xffe890 : 0xffb060, 5, 0.3);
  if (e.hp <= 0) { kill(e, crit); return true; }
  sfx.hit(e, crit);
  return true;
}

function kill(e, crit) {
  e.alive = false;
  const k = e.def.boss ? 3 : e.type === 'heavy' ? 1.7 : 1;
  const mid = _b.copy(e.pos); mid.y += (e.type === 'drone' ? 0 : e.def.top * 0.5) * e.scale;
  e.m.flash(0);
  if (e.m.parts && e.m.parts.hat) FX.fling(e.m.parts.hat, new V(rand(-1.5, 1.5), rand(5, 7.5), rand(-1.5, 1.5)));
  const scrap = SCRAP[e.def.slot] || SCRAP[e.type] || SCRAP.grunt;
  if (e.type === 'roller') { explode(mid, 3.4, 4, true); }
  else if (e.def.boss) {
    for (let i = 0; i < 6; i++) setTimeout(() => { if (G.mode === 'play') { FX.explosion(_a.copy(mid).add(_c.set(rand(-1.5, 1.5), rand(-1.5, 2), rand(-1, 1))), 1.2); sfx.boom(_a); } }, i * 170);
    FX.debris(mid, 40, scrap, 9, 0.3);
    for (const o of E.list) if (o !== e && o.alive && (o.isEnemy || o.kind === 'dyn')) { o.alive = false; o.silent = true; if (o.isEnemy && o.def.human) fall(o); else FX.scrap(o.pos, ['#4a505a', '#a9b2b6'], 1); }
    E.boss = null;
  } else if (e.def.human) { fall(e); sfx.down(e); if (crit) sfx.crit(); }
  else { FX.scrap(mid, scrap, k); sfx.kill(e); if (crit) sfx.crit(); }
  G.hooks.kill(e, crit, mid);
}

// Blast: hurts everything shootable nearby, and the player if it is close and not their own doing.
export function explode(pos, radius, dmg, byPlayer, k) {
  const p = pos.clone();
  FX.explosion(p, k || (radius > 4 ? 1.5 : 1)); sfx.boom(p);
  for (const e of E.list.slice()) {
    if (!e.alive || !e.hittable || e.kind === 'can' || e.kind === 'crate') continue;
    _c.copy(e.pos); if (e.isEnemy && e.type !== 'drone') _c.y += 1;
    if (_c.distanceTo(p) < radius + (e.def && e.def.boss ? 1.5 : 0)) damage(e, dmg, false, _c.clone());
  }
  if (!byPlayer && p.distanceTo(G.eye) < radius) G.hooks.hurt(1, p);
}
