// Start-up, the frame loop, and the director that walks the player from fight to fight.
import { LEVELS, CFG } from './config.js';
import { G } from './ctx.js';
import { W, initWorld, resizeWorld, buildLevel, renderWorld } from './world.js';
import { FX } from './fx.js';
import { E, resetEntities, spawnEnemy, spawnTarget, updateEntities, enemiesLeft } from './entities.js';
import { P, initPlayer, resetPlayer, updateCamera, updateAim, updateWeapon, hurt, setWeapon } from './player.js';
import { input, initInput, resetInput } from './input.js';
import { initHud, resizeHud, showHud, setupHud, drawHud, callout, hint, markHit, markHurt, popMult } from './hud.js';
import { UI, initUI, toast, showError } from './ui.js';
import { save, loadSave, writeSave, glbAll } from './store.js';
import { Audio, sfx, music } from './audio.js';
import { loadShipped, setCustom, customInfo, makeModel } from './models.js';
import { clamp, lerp, money, rand } from './util.js';

const $ = (id) => document.getElementById(id);
const CODE = { g: 'grunt', d: 'drone', s: 'sniper', r: 'roller', h: 'heavy' };
let lastNow = 0, manual = false, frames = 0, frameAcc = 0, titleT = 0, pr = 1;

const mult = () => { const s = G.stats.streak; return s < 4 ? 1 : s < 8 ? 2 : s < 12 ? 3 : s < 16 ? 4 : 5; };
function setPhase(p) { G.phase = p; G.phaseT = 0; }

// ---------- hooks used by the other modules ----------
G.hooks.callout = callout;
G.hooks.bounty = (amount, pos, label) => {
  const m = mult(), total = Math.round(amount * m);
  G.stats.score += total;
  FX.popup(pos, (label ? label + ' ' : '') + money(total), label ? '#ff9a3a' : '#ffc247', label || amount >= 400 ? 1.4 : 1);
};
G.hooks.kill = (e, crit, pos) => {
  G.stats.kills++;
  G.hooks.bounty(e.bounty * (crit ? 1.5 : 1), pos, crit && !e.def.boss ? 'HEADSHOT' : '');
};
G.hooks.shot = (hit, crit, killed, weight) => {
  const st = G.stats, before = mult();
  st.shots += weight;
  if (hit) { st.hits += weight; st.streak++; if (st.streak > st.best) st.best = st.streak; markHit(killed ? 2 : crit ? 1 : 0); if (mult() > before) popMult(); }
  else if (weight === 1) st.streak = 0;
};
G.hooks.hurt = (n, from) => {
  if (G.mode !== 'play' || (G.phase !== 'walk' && G.phase !== 'fight' && G.phase !== 'clear')) return;
  if (!hurt(n)) return;
  G.stats.hurt += n; G.stats.streak = 0;
  markHurt(from);
  if (P.hp <= 0) { setPhase('dead'); input.enabled = false; resetInput(); music.stop(); sfx.fail(); FX.shake(1.4); }
};
G.hooks.give = (item, pos) => {
  sfx.pickup();
  if (item === 'hp') {
    if (P.hp >= CFG.maxHP) { G.stats.score += 300; FX.popup(pos, 'FULL HEALTH ' + money(300), '#39c5b0', 1.2); }
    else { P.hp = Math.min(CFG.maxHP, P.hp + 2); FX.popup(pos, 'HEALTH +2', '#39c5b0', 1.4); }
  } else { setWeapon(item === 'sg' ? 'scatter' : 'rattler'); callout(item === 'sg' ? 'Scattergun' : 'Rattler', 1.0, 'Picked up'); }
};
G.hooks.reinforce = (type, stop) => spawnEnemy(type, stop, { extra: true });

// ---------- stage flow ----------
function startStage(idx) {
  G.idx = idx; G.def = LEVELS[idx];
  resetEntities(); FX.reset();
  G.layout = buildLevel(G.def);
  G.railS = 0; G.stopIdx = 0; G.t = 0;
  G.stats = { score: 0, shots: 0, hits: 0, kills: 0, hurt: 0, streak: 0, best: 0, time: 0 };
  for (const st of G.layout.stops) {
    st.wi = -1; st.queue = []; st.gap = 0; st.preDone = false; st.bossUp = false;
    for (const c of st.cans) spawnTarget('can', c);
    for (const it of st.items) spawnTarget(it.kind === 'tnt' ? 'tnt' : 'crate', it.pos, { item: it.kind });
    for (const c of st.cover) c.busy = null;
    for (const c of st.perch) c.busy = null;
  }
  resetPlayer();
  P.rig.visible = true;
  setupHud(G.def, G.layout, idx);
  UI.show(null); UI.sheetClose(); showHud(true);
  G.mode = 'play'; setPhase('intro');
  resetInput(); input.enabled = true;
  callout(G.def.name, 2.0, `Stage ${idx + 1}`);
  music.play('ride');
  if (idx === 0) hint(input.touched || 'ontouchstart' in window ? 'Left thumb aims · right thumb fires' : 'Move the mouse to aim · click to fire', 6);
}

function queueWave(st, text) {
  let t = 0.15;
  const list = [];
  text.replace(/([gdsrh])(\d)/g, (m, c, n) => { for (let i = 0; i < +n; i++) list.push(CODE[c]); return m; });
  list.sort(() => Math.random() - 0.5);
  for (const type of list) { st.queue.push({ type, t }); t += rand(0.3, 0.6); }
}

function beginFight(st) {
  setPhase('fight');
  for (const e of E.list) if (e.isEnemy) e.counts = true;          // anything that chased you in joins the fight
  if (st.def.boss) {
    const b = spawnEnemy(st.def.boss, st);
    st.bossUp = true;
    callout(b.def.name, 2.4, 'Wanted');
    music.play('boss');
  } else {
    st.wi = 0; queueWave(st, st.def.w[0]);
    callout('Draw!', 0.7);
    if (G.idx === 0 && G.stopIdx === 0) hint('Shoot each robot before its ring closes', 6);
  }
}

function clearStop(st) {
  const last = G.stopIdx >= G.layout.stops.length - 1;
  setPhase('clear');
  sfx.go();
  callout(last ? 'Stage clear' : 'Clear!', last ? 1.6 : 0.9, last ? '' : 'Move out');
  if (st.def.boss) music.play('ride');
}

function finish(won) {
  const st = G.stats, idx = G.idx;
  G.mode = 'result'; setPhase('done');
  input.enabled = false; resetInput(); showHud(false);
  P.rig.visible = false;
  const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
  const stars = [won, won && acc >= 65, won && st.hurt <= 2];
  const b = save.best[idx], prev = b.score;
  let newBest = false;
  if (won) {
    if (st.score > b.score) { b.score = Math.round(st.score); newBest = true; }
    b.stars = Math.max(b.stars, stars.filter(Boolean).length);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, idx + 2));
    writeSave();
    sfx.clear();
  }
  music.play('calm');
  UI.showResult({ won, idx, score: Math.round(st.score), best: Math.max(prev, Math.round(st.score)), newBest, stars,
    stats: { acc, kills: st.kills, best: st.best, hurt: st.hurt, time: st.time } });
}

function updatePlay(dt) {
  const L = G.layout, st = L.stops[G.stopIdx];
  let pace = 0, lookS = G.railS + 8;
  G.t += dt; G.phaseT += dt;
  if (G.phase === 'intro') {
    if (G.phaseT > 1.5) setPhase('walk');
  } else if (G.phase === 'walk') {
    G.stats.time += dt;
    const target = st ? st.s : L.end, remain = target - G.railS;
    const sp = CFG.jog * clamp(remain / 2.4 + 0.2, 0.2, 1);
    G.railS = Math.min(target, G.railS + sp * dt); pace = sp / CFG.jog;
    if (st && remain < 7) lookS = lerp(G.railS + 8, st.s + 12, 1 - Math.max(0, remain) / 7);
    if (st && !st.preDone && G.railS > st.s - 19) {       // buzzards that swoop in while you walk
      st.preDone = true;
      const m = /d(\d)/.exec(st.def.pre || '');
      if (m) for (let i = 0; i < +m[1]; i++) spawnEnemy('drone', st, { extra: true });
    }
    if (remain <= 0.02) { if (st) beginFight(st); else { finish(true); return; } }
  } else if (G.phase === 'fight') {
    G.stats.time += dt;
    lookS = st.s + 12;
    for (let i = st.queue.length - 1; i >= 0; i--) { const q = st.queue[i]; q.t -= dt; if (q.t <= 0) { spawnEnemy(q.type, st); st.queue.splice(i, 1); } }
    if (st.def.boss) {
      if (st.bossUp && !E.boss) { st.gap += dt; if (st.gap > 1.6) clearStop(st); }
    } else if (!st.queue.length && enemiesLeft() === 0) {
      st.gap += dt;
      if (st.gap > 0.65) {
        st.gap = 0; st.wi++;
        if (st.wi >= st.def.w.length) clearStop(st); else queueWave(st, st.def.w[st.wi]);
      }
    }
  } else if (G.phase === 'clear') {
    lookS = st.s + 12;
    if (G.phaseT > (st.def.boss ? 2.2 : 1.0)) { G.stopIdx++; setPhase('walk'); }
  } else if (G.phase === 'dead') {
    lookS = G.railS + 8;
    W.camera.position.y = Math.max(0.5, W.camera.position.y - dt * 0.9);
    if (G.phaseT > 1.7) { finish(false); return; }
  }
  if (G.phase !== 'dead') updateCamera(dt, lookS, 1.45, pace);
  updateAim(dt, input);
  updateWeapon(dt, input, G.phase === 'walk' || G.phase === 'fight' || G.phase === 'clear');
  updateEntities(dt);
  FX.update(dt);
}

// ---------- title backdrop ----------
function showTitleScene() {
  G.idx = Math.min(save.unlocked, LEVELS.length) - 1; G.def = LEVELS[G.idx];
  resetEntities(); FX.reset();
  G.layout = buildLevel(G.def);
  P.rig.visible = false;
  G.mode = 'title';
}
function titleCam(dt) {
  titleT += dt;
  G.railS = 6 + Math.sin(titleT * 0.12) * 4;
  P.cx = Math.sin(titleT * 0.21) * 0.5; P.cy = 0.1;
  updateCamera(dt, G.railS + 9, 1.8, 0);
}

// ---------- pause ----------
function pause() {
  if (G.mode !== 'play' || G.phase === 'dead') return;
  G.mode = 'paused'; input.enabled = false; resetInput();
  music.stop();
  UI.sheetOpen('pause', 'pause');
}
function resume() {
  if (G.mode !== 'paused') return;
  UI.sheetClose(); G.mode = 'play'; input.enabled = true; resetInput();
  music.play(E.boss ? 'boss' : 'ride');
}

// ---------- frame loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (manual) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  if (input.pause) { input.pause = false; if (G.mode === 'play') pause(); else if (G.mode === 'paused' && UI.sheet === 'pause') resume(); }
  if (G.mode === 'play') { updatePlay(dt); if (G.mode === 'play') drawHud(dt, mult()); }
  else if (G.mode === 'title') titleCam(dt);
  else if (G.mode === 'result') FX.update(dt);
  renderWorld();
  // Drop the resolution a step if the phone cannot keep up.
  frames++; frameAcc += dt;
  if (frames >= 120) { const avg = frameAcc / frames; frames = 0; frameAcc = 0; if (avg > 0.027 && pr > 1) { pr = Math.max(1, pr - 0.25); W.renderer.setPixelRatio(pr); resizeWorld(); } }
}

function onResize() { resizeWorld(); resizeHud(); }

async function loadModels() {
  let settled = false;
  const giveUp = setTimeout(() => { if (!settled) UI.loading(1, 1); }, 25000);
  try {
    const n = await loadShipped((d, t) => { if (!settled) UI.loading(d, t); });
    for (const [slot, turn] of Object.entries(save.turns || {})) { const c = customInfo(slot); if (c && c.source === 'shipped' && c.turn !== turn) await setCustom(slot, c.buffer, c.name, turn, 'shipped').catch(() => {}); }
    const mine = await glbAll();
    for (const [slot, rec] of Object.entries(mine)) { try { await setCustom(slot, rec.buf, rec.name, rec.turn || 0, 'device'); } catch (e) { console.warn('Stored GLB for ' + slot + ' did not load', e); } }
    if (!n) UI.loading(1, 1);
  } catch (e) { console.warn(e); }
  settled = true; clearTimeout(giveUp);
  UI.loading(1, 1);
}

async function boot(hot) {
  window.addEventListener('error', (e) => { if (e && e.message && !/ResizeObserver/.test(e.message)) showError('Something went wrong: ' + e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  window.addEventListener('unhandledrejection', (e) => console.warn('Unhandled promise', e.reason));
  loadSave();
  try { await Promise.race([document.fonts.load('40px Rye'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fall back to a serif */ }
  try { initWorld($('gl')); } catch (e) { showError('This device could not start 3D graphics (WebGL). Close other apps or tabs and open the game again.'); return; }
  pr = W.renderer.getPixelRatio();
  FX.init(); initPlayer(); initHud(); initUI();
  initInput({ stick: $('stick'), knob: $('stickKnob'), fire: $('btnFire'), reload: $('btnReload') });

  UI.on.openStages = () => UI.show('stages');
  UI.on.play = (i) => startStage(i);
  UI.on.next = () => startStage(Math.min(LEVELS.length - 1, G.idx + 1));
  UI.on.again = () => startStage(G.idx);
  UI.on.restart = () => startStage(G.idx);
  UI.on.stages = () => { UI.sheetClose(); showHud(false); input.enabled = false; music.play('calm'); showTitleScene(); UI.show('stages'); };
  UI.on.pause = pause;
  UI.on.resume = resume;
  UI.on.isPaused = () => G.mode === 'paused';

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Audio.suspend(true); } else Audio.suspend(false); });
  $('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); showError('The graphics were reset by the device. Reload the game to carry on; your progress is saved.'); });

  showTitleScene();
  UI.show(hot && hot.screen === 'stages' ? 'stages' : 'title');
  music.play('calm');
  UI.loading(0, 1);
  loadModels();
  lastNow = performance.now();
  requestAnimationFrame(frame);

  // Offline play once the game has its own web address. Refused inside previews, which is fine.
  try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* no offline cache */ }
  try { window.claude?.hot?.snapshot(() => ({ screen: G.mode === 'title' && UI.open === 'title' ? 'title' : 'stages' })); } catch (e) { /* not in a preview */ }

  // Hooks for automated play-tests.
  window.__rg = {
    G, P, E, W, FX, input, save, UI, startStage, mult, spawnEnemy, makeModel,
    manual(on) { manual = on; lastNow = performance.now(); },
    step(dt, n) { for (let i = 0; i < (n || 1); i++) { if (G.mode === 'play') updatePlay(dt); else if (G.mode === 'title') titleCam(dt); } },
    draw() { if (G.mode === 'play') drawHud(0.016, mult()); renderWorld(); },
  };
}

if (window.claude?.hot?.ready) window.claude.hot.ready((d) => boot(d || {})); else boot(window.claude?.hot?.data ?? {});
