// The in-game display: hearts, bounty, ammo and stage progress as page elements,
// plus a 2D canvas over the 3D view for the crosshair, attack warnings and floating bounty numbers.
import { WEAPONS, SHOP, stageNo } from './config.js';
import { TUNE } from './tune.js';
import { G } from './ctx.js';
import { P, toScreen, magOf, reloadSpan, nextGun } from './player.js';
import { E } from './entities.js';
import { medkitsLeft } from './shop.js';
import { FX } from './fx.js';
import { W } from './world.js';
import { money, clamp, smooth, asset } from './util.js';
import * as THREE from '../vendor/three.module.min.js';

const $ = (id) => document.getElementById(id);
let cv, g, dpr = 1, vw = 0, vh = 0;
const el = {};
const last = { hp: -1, hearts: -1, armor: -1, armorMax: -1, score: -1, mult: -1, ammo: -1, mag: -1, weapon: '', next: '', reloading: null, stop: -2, boss: -1, pct: -1, obj: '', med: -1, medShow: -1 };
const BIG = "'Saira Stencil One', 'Saira Condensed', sans-serif", SMALL = "'Saira Condensed', sans-serif";
let objT = 0;
const sp = { x: 0, y: 0 }, _t = new THREE.Vector3();
let hitMark = 0, hitKind = 0, hurtT = 0, hurtAng = 0, calloutTimer = 0, hintTimer = 0;

export function initHud() {
  cv = $('fx'); g = cv.getContext('2d');
  for (const id of ['hud', 'hearts', 'wName', 'ammo', 'stageName', 'railFill', 'railPips', 'score', 'mult', 'bossBar', 'bossName', 'bossFill', 'callout', 'hint', 'vignette', 'btnReload', 'btnSwap', 'swapName', 'armor',
    'hpNum', 'hpRow', 'armorRow', 'railPct', 'objective', 'weapon', 'ammoMax', 'ammoFill', 'wPic', 'btnMed', 'medCount']) el[id] = $(id);
  resizeHud();
}

export function resizeHud() {
  vw = window.innerWidth; vh = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
}

export function showHud(on) { el.hud.hidden = !on; document.body.classList.toggle('inplay', !!on); if (!on) { g.clearRect(0, 0, cv.width, cv.height); el.vignette.className = ''; } }

// Stage name and one pip per fight on the progress bar.
export function setupHud(def, layout, idx) {
  el.stageName.textContent = `${String(stageNo(idx) + 1).padStart(2, '0')} · ${def.name}`;
  el.railPips.innerHTML = layout.stops.map((s) => `<i style="left:${(s.s / layout.end) * 100}%" class="${s.def.boss ? 'boss' : ''}"></i>`).join('');
  for (const k of Object.keys(last)) last[k] = k === 'weapon' || k === 'next' || k === 'obj' ? '' : -3;
  last.reloading = null;
  el.callout.className = ''; el.hint.className = '';
  hitMark = 0; hurtT = 0;
}

export function callout(text, secs, small) {
  el.callout.innerHTML = (small ? `<small>${small}</small>` : '') + text;
  el.callout.className = 'show';
  calloutTimer = secs || 1.2;
}
export function hint(text, secs) { el.hint.textContent = text; el.hint.className = 'show'; hintTimer = secs || 4; }
export function markHit(kind) { hitMark = 0.16; hitKind = kind; }
export function markHurt(from, guarded) {
  el.vignette.className = guarded ? 'guard' : 'hit';
  requestAnimationFrame(() => requestAnimationFrame(() => { el.vignette.className = P.hp <= 2 ? 'low' : ''; }));
  hurtT = 0.9;
  if (from) { const s = toScreen(from, sp); hurtAng = s ? Math.atan2(s.y - vh / 2, s.x - vw / 2) : Math.PI / 2; }
}
// A medkit went in: a green flash at the edge of the view, and the button jumps.
export function markHeal() {
  el.vignette.className = 'heal';
  requestAnimationFrame(() => requestAnimationFrame(() => { el.vignette.className = P.hp <= 2 ? 'low' : ''; }));
  el.btnMed.classList.remove('used'); void el.btnMed.offsetWidth; el.btnMed.classList.add('used');
}
export function popMult() { el.mult.classList.remove('pop'); void el.mult.offsetWidth; el.mult.classList.add('pop'); }

function syncDom(mult) {
  if (TUNE.hearts !== last.hearts) { last.hearts = TUNE.hearts; last.hp = -1; let h = ''; for (let i = 0; i < TUNE.hearts; i++) h += '<i></i>'; el.hearts.innerHTML = h; }
  if (P.hp !== last.hp) {
    last.hp = P.hp; [...el.hearts.children].forEach((n, i) => n.classList.toggle('off', i >= P.hp));
    el.hpNum.textContent = Math.max(0, Math.round((P.hp / TUNE.hearts) * 100));
    el.hpRow.classList.toggle('low', P.hp <= 2);
  }
  if (P.armor !== last.armor || P.armorMax !== last.armorMax) {
    last.armor = P.armor; last.armorMax = P.armorMax;
    let h = ''; for (let i = 0; i < P.armorMax; i++) h += `<i class="${i < P.armor ? '' : 'off'}"></i>`;
    el.armor.innerHTML = h; el.armorRow.hidden = !P.armorMax;
  }
  const sc = Math.round(G.stats.score);
  if (sc !== last.score) { last.score = sc; el.score.textContent = money(sc); }
  if (mult !== last.mult) { last.mult = mult; el.mult.textContent = 'x' + mult; el.mult.classList.toggle('hot', mult > 1); }
  const w = WEAPONS[P.weapon], reloading = P.reloadT > 0, mag = magOf(P.weapon);
  // The medkit button is there once you carry one, and stays, greyed out, after the last is used.
  const med = medkitsLeft(P.medUsed), medShow = med > 0 || P.medUsed > 0 ? 1 : 0;
  if (medShow !== last.medShow) { last.medShow = medShow; el.btnMed.hidden = !medShow; }
  if (med !== last.med) { last.med = med; el.medCount.textContent = med; el.btnMed.classList.toggle('none', med === 0); }
  const nx = nextGun() || '';
  if (nx !== last.next) { last.next = nx; el.btnSwap.hidden = !nx; el.swapName.textContent = nx ? WEAPONS[nx].label : ''; }
  if (P.weapon !== last.weapon || P.ammo !== last.ammo || reloading !== last.reloading || mag !== last.mag) {
    last.weapon = P.weapon; last.ammo = P.ammo; last.reloading = reloading; last.mag = mag;
    el.wName.textContent = w.label;
    el.wPic.style.setProperty('--gun', `url(${asset(`ui/gun-${w.slot}.webp`)})`);
    el.ammo.textContent = P.ammo; el.ammoMax.textContent = '/' + mag;
    el.ammoFill.style.width = (mag ? (P.ammo / mag) * 100 : 0) + '%';
    el.weapon.classList.toggle('reloading', reloading);
    el.weapon.classList.toggle('empty', P.ammo === 0 && !reloading);
    el.weapon.classList.toggle('low', P.ammo > 0 && P.ammo <= Math.max(1, Math.floor(mag * 0.25)));
    el.btnReload.classList.toggle('need', P.ammo === 0 && !reloading);
  }
  if (G.stopIdx !== last.stop) { last.stop = G.stopIdx; [...el.railPips.children].forEach((n, i) => n.classList.toggle('done', i < G.stopIdx || G.phase === 'outro' || G.phase === 'done')); }
  const pct = Math.round(clamp((G.railS / G.layout.end) * 100, 0, 100));
  el.railFill.style.width = clamp((G.railS / G.layout.end) * 100, 0, 100) + '%';
  if (pct !== last.pct) { last.pct = pct; el.railPct.textContent = pct + '%'; }
  // What to do right now, under the progress bar. Worked out a few times a second.
  if ((objT -= 1) <= 0) {
    objT = 10;
    const st = G.layout.stops[G.stopIdx];
    let obj = '';
    if (G.phase === 'fight' && st) {
      if (st.def.boss) obj = `Eliminate <b>${E.boss ? E.boss.def.name : 'the target'}</b>`;
      else { let n = st.queue ? st.queue.length : 0; for (const e of E.list) if (e.isEnemy && e.alive) n++; obj = `Wave ${Math.min((st.wi || 0) + 1, st.def.w.length)}/${st.def.w.length} · <b>${n}</b> hostile${n === 1 ? '' : 's'}`; }
    } else if (G.phase === 'clear') obj = 'Area clear';
    else if (G.phase === 'walk' || G.phase === 'intro') obj = G.stopIdx >= G.layout.stops.length ? 'Extract' : `Advance · fight ${Math.min(G.stopIdx + 1, G.layout.stops.length)}/${G.layout.stops.length}`;
    if (obj !== last.obj) { last.obj = obj; el.objective.innerHTML = obj; }
  }
  const b = E.boss;
  if (b && b.act !== 'enter') {
    if (last.boss < 0) { el.bossBar.hidden = false; el.bossName.textContent = b.def.name; }
    const f = Math.max(0, Math.round((b.hp / b.hp0) * 100));
    if (f !== last.boss) { last.boss = f; el.bossFill.style.width = f + '%'; }
  } else if (last.boss !== -1) { last.boss = -1; el.bossBar.hidden = true; }
}

function ring(x, y, r, k, col, lw) { g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }

// Label over a supply crate: what is inside.
const crateLabel = (item) => (item === 'hp' ? [(G.set ? G.set.hp : 'Health').toUpperCase(), '#39c5b0'] : ['CASH ' + money(SHOP.cashCrate[item] || 0), '#ffc247']);

export function drawHud(dt, mult) {
  syncDom(mult);
  if (calloutTimer > 0) { calloutTimer -= dt; if (calloutTimer <= 0) el.callout.className = 'out'; }
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) el.hint.className = ''; }

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, vw, vh);
  g.lineCap = 'round';
  const unit = Math.min(vw, vh) / 390;        // sizes are tuned for a 390 px short side

  // Attack warnings: a ring closes on a robot as it winds up. Shoot it before the ring shuts.
  for (const e of E.list) {
    if (!e.alive) continue;
    if (e.kind === 'crate') {
      if (e.pos.distanceTo(G.eye) > 30) continue;
      _t.copy(e.pos).setY(1.25);
      const p = toScreen(_t, sp);
      if (p) { const ic = crateLabel(e.item || 'hp'); g.font = `700 ${12 * unit}px ${SMALL}`; g.textAlign = 'center'; const tw = g.measureText(ic[0]).width + 14 * unit;
        g.fillStyle = 'rgba(8,10,14,0.78)'; g.fillRect(p.x - tw / 2, p.y - 10 * unit, tw, 19 * unit); g.fillStyle = ic[1]; g.fillRect(p.x - tw / 2, p.y - 10 * unit, 2.5 * unit, 19 * unit); g.fillText(ic[0], p.x + unit, p.y + 4 * unit); }
      continue;
    }
    if (e.charge == null || e.charge < 0) continue;
    const top = e.isEnemy ? (e.type === 'drone' ? 0 : e.def.top * 0.62 * e.scale * (e.squash || 1)) : 0;
    _t.copy(e.pos); _t.y += top;
    const p = toScreen(_t, sp);
    const k = clamp(e.charge, 0, 1), hot = k > 0.72;
    const col = hot ? (Math.floor(G.t * 12) % 2 ? '#ff3a30' : '#ffd9c0') : k > 0.4 ? '#ff9a3a' : '#ffd35a';
    if (!p || p.x < 8 || p.x > vw - 8 || p.y < 8 || p.y > vh - 8) {     // off screen: an arrow on the edge points at it
      const q = p || { x: vw / 2, y: vh / 2 };
      let ax = clamp(q.x, 26, vw - 26), ay = clamp(q.y, 26, vh - 26);
      if (!p) { ax = vw / 2; ay = vh - 40; }
      const a = Math.atan2(q.y - vh / 2, q.x - vw / 2);
      g.save(); g.translate(ax, ay); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, -10); g.lineTo(-8, 10); g.fill(); g.restore();
      continue;
    }
    const dist = e.pos.distanceTo(G.eye);
    const base = clamp(((e.isEnemy ? (e.def.boss ? 1.6 : 0.9) : 0.6) / dist) * vh * 0.9, 15 * unit, 90 * unit);
    const r = base * (1 + (1 - k) * 1.5);
    g.globalAlpha = 0.35 + 0.65 * k;
    ring(p.x, p.y, r, 1, col, (hot ? 4 : 3) * unit);
    g.globalAlpha = 0.5; ring(p.x, p.y, base, 1, col, 1.5 * unit);
    g.globalAlpha = 1;
    if (hot) { g.fillStyle = col; g.font = `${26 * unit}px ${BIG}`; g.textAlign = 'center'; g.fillText('!', p.x, p.y - base - 8 * unit); }
    if (e.type === 'sniper') { g.globalAlpha = 0.25 + 0.6 * k; g.strokeStyle = '#ff3a30'; g.lineWidth = 1.5 * unit; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(vw / 2, vh * 0.98); g.stroke(); g.globalAlpha = 1; }
  }

  // Floating bounty numbers.
  for (const pp of FX.popups) {
    const p = toScreen(pp.p, sp);
    if (!p) continue;
    const f = pp.t / pp.life;
    g.globalAlpha = f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3;
    g.font = `${(16 + 6 * pp.size) * unit * (f < 0.12 ? 0.6 + f * 3.3 : 1)}px ${BIG}`;
    g.textAlign = 'center';
    g.lineWidth = 4 * unit; g.strokeStyle = 'rgba(8,10,14,0.9)'; g.strokeText(pp.text, p.x, p.y - f * 46 * unit);
    g.fillStyle = pp.color; g.fillText(pp.text, p.x, p.y - f * 46 * unit);
  }
  g.globalAlpha = 1;

  // Where the last hit came from.
  if (hurtT > 0) {
    hurtT -= dt;
    g.globalAlpha = clamp(hurtT / 0.9, 0, 1);
    g.strokeStyle = '#e5323a'; g.lineWidth = 9 * unit;
    g.beginPath(); g.arc(vw / 2, vh / 2, Math.min(vw, vh) * 0.4, hurtAng - 0.4, hurtAng + 0.4); g.stroke();
    g.globalAlpha = 1;
  }

  // Crosshair.
  if (G.phase !== 'dead' && G.phase !== 'done') {
    const x = (P.cx * 0.5 + 0.5) * vw, y = (-P.cy * 0.5 + 0.5) * vh;
    const lock = P.onTarget, col = lock ? '#ff5a1f' : '#ffffff';
    // The crosshair is its normal size while the aim stick is held and opens up when it is let go.
    const open = 1 + (TUNE.hipCross - 1) * (1 - smooth(P.aimK)), grow = (7 * open + 9 * (1 + (open - 1) * 0.3)) / 16;
    const gap = (7 * open + P.kick * 7 + (lock ? 0 : 2)) * unit, len = 9 * (1 + (open - 1) * 0.3) * unit;
    g.lineWidth = 5 * unit; g.strokeStyle = 'rgba(8,10,14,0.8)';
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      g.moveTo(x - gap - len, y); g.lineTo(x - gap, y); g.moveTo(x + gap, y); g.lineTo(x + gap + len, y);
      g.moveTo(x, y - gap - len); g.lineTo(x, y - gap); g.moveTo(x, y + gap); g.lineTo(x, y + gap + len);
      g.stroke();
      g.lineWidth = 2.5 * unit; g.strokeStyle = col;
    }
    g.fillStyle = col; g.beginPath(); g.arc(x, y, 2.2 * unit, 0, 7); g.fill();
    if (lock) ring(x, y, 19 * grow * unit, 1, 'rgba(255,90,31,0.75)', 1.5 * unit);
    const w = WEAPONS[P.weapon];
    if (P.reloadT > 0) ring(x, y, 24 * grow * unit, 1 - P.reloadT / reloadSpan(), '#ffc247', 3.5 * unit);
    if (hitMark > 0) {
      hitMark -= dt;
      const s = (hitKind ? 15 : 11) * unit, o = 6 * unit;
      g.strokeStyle = hitKind === 2 ? '#ffc247' : hitKind === 1 ? '#ff9a3a' : '#ffffff'; g.lineWidth = (hitKind ? 3.5 : 2.5) * unit;
      g.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.moveTo(x + sx * o, y + sy * o); g.lineTo(x + sx * s, y + sy * s); }
      g.stroke();
    }
  }
  // Developer overlays.
  if (TUNE.showHits) {
    g.lineWidth = 1.5;
    for (const e of E.list) {
      if (!e.alive) continue;
      for (const sp3 of e.spheres) {
        const p = toScreen(sp3.c, sp);
        if (!p) continue;
        const r = (sp3.r / Math.max(0.5, sp3.c.distanceTo(G.eye))) * (vh / 2) / Math.tan((W.camera.fov * Math.PI) / 360);
        g.strokeStyle = !e.hittable ? 'rgba(160,160,160,0.7)' : sp3.crit ? '#ff3a30' : '#39c5b0';
        g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke();
      }
    }
  }
  if (TUNE.showFps) {
    g.font = `700 ${13 * unit}px ${SMALL}`; g.textAlign = 'left';
    const txt = `${Math.round(G.fps || 0)} fps · ${W.renderer.info.render.calls} draws · ${Math.round(W.renderer.info.render.triangles / 1000)}k tris · zoom ${(Math.tan((W.baseFov * Math.PI) / 360) / Math.tan((W.camera.fov * Math.PI) / 360)).toFixed(2)}x`;
    g.fillStyle = 'rgba(8,10,14,0.7)'; g.fillRect(8, vh * 0.5 - 12 * unit, g.measureText(txt).width + 12, 20 * unit);
    g.fillStyle = '#ffffff'; g.fillText(txt, 14, vh * 0.5 + 2 * unit);
  }
}
