// Start-up, the frame loop, and the director that walks the player from fight to fight.
import { LEVELS, CFG, SETS, WEAPONS, SHOP, THEMES, stageNo, SET_ORDER } from './config.js';
import { TUNE, loadTune } from './tune.js';
import { G } from './ctx.js';
import { W, initWorld, resizeWorld, buildLevel, renderWorld, setTorch, stageSurfaces } from './world.js';
import { loadSurfaces, loadSignBoard, setPhoto, SURFACE_FILES } from './build.js';
import { FX } from './fx.js';
import { E, resetEntities, spawnEnemy, spawnTarget, updateEntities, enemiesLeft, damage } from './entities.js';
import { P, initPlayer, resetPlayer, updateCamera, updateAim, updateWeapon, hurt, setWeapon, drawGun } from './player.js';
import * as Shop from './shop.js';
import { input, initInput, resetInput } from './input.js';
import { initHud, resizeHud, showHud, setupHud, drawHud, callout, hint, markHit, markHurt, markHeal, popMult } from './hud.js';
import { UI, initUI, toast, showError } from './ui.js';
import { initDev } from './dev.js';
import { save, loadSave, writeSave, glbAll } from './store.js';
import { Audio, sfx, music } from './audio.js';
import { loadSet, loadArea, setCustom, customInfo, makeModel, SLOT, warmSet, warmFiles } from './models.js';
import { clamp, lerp, money, rand } from './util.js';
import { initCutscene, beginBoarding, updateBoarding, endBoarding } from './cutscene.js';

const $ = (id) => document.getElementById(id);
const CODE = { g: 'grunt', d: 'drone', s: 'sniper', r: 'roller', h: 'heavy' };
let lastNow = 0, manual = false, frames = 0, frameAcc = 0, titleT = 0, pr = 1, devHeld = false, lookY = 1.45;

const mult = () => Math.min(5, 1 + Math.floor(G.stats.streak / TUNE.streakStep));
function setPhase(p) { G.phase = p; G.phaseT = 0; }
const setOf = (idx) => SETS[LEVELS[idx].set || 'west'];
// The kind of place a stage is set in, which decides the scenery models it needs: port, city, garage or metro. None for the west.
const areaOf = (idx) => { const th = THEMES[LEVELS[idx].theme]; return th.kind === 'indoor' ? th.style : th.kind === 'heli' ? 'roof' : th.kind === 'port' || th.kind === 'city' ? th.kind : null; };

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
  // A sprayed gun builds the streak a third of a hit at a time, and a miss with one only dents it.
  if (hit) { st.hits += weight; st.streak += weight; if (st.streak > st.best) st.best = st.streak; markHit(killed ? 2 : crit ? 1 : 0); if (mult() > before) popMult(); }
  else st.streak = weight === 1 ? 0 : Math.max(0, st.streak - 0.6);
};
G.hooks.hurt = (n, from) => {
  if (G.mode !== 'play' || (G.phase !== 'walk' && G.phase !== 'fight' && G.phase !== 'clear')) return;
  if (TUNE.enemyDmg <= 0) return;
  n = Math.max(1, Math.round(n * TUNE.enemyDmg));
  const lost = hurt(n);                    // hearts lost after armor; -1 if the hit did not land
  if (lost < 0) return;
  G.stats.hurt += lost; G.stats.streak = 0;
  markHurt(from, lost === 0);
  if (P.hp <= 0) { setPhase('dead'); input.enabled = false; resetInput(); music.stop(); sfx.fail(); FX.shake(1.4); }
};
G.hooks.give = (item, pos) => {
  sfx.pickup(item);
  if (item === 'hp') {
    if (P.hp >= TUNE.hearts) { G.stats.score += 300; FX.popup(pos, 'FULL HEALTH ' + money(300), '#39c5b0', 1.2); }
    else { P.hp = Math.min(TUNE.hearts, P.hp + TUNE.heal); FX.popup(pos, 'HEALTH +' + TUNE.heal, '#39c5b0', 1.4); }
  } else { const amt = SHOP.cashCrate[item] || 1500; G.stats.score += amt; FX.popup(pos, 'CASH ' + money(amt), '#ffc247', 1.4); }
};
G.hooks.reinforce = (type, stop) => spawnEnemy(type, stop, { extra: true });

// Use a medkit: bought in the Armory, at most SHOP.medkit.max carried and the same number used in one stage.
function useMedkit() {
  if (P.hp <= 0) return;
  if (Shop.medkitsLeft(P.medUsed) <= 0) { sfx.deny(); hint(P.medUsed >= SHOP.medkit.max ? `Only ${SHOP.medkit.max} medkits a mission` : 'No medkits left · buy more in the Armory', 2.2); return; }
  if (P.hp >= TUNE.hearts) { sfx.deny(); hint('Health is already full', 1.6); return; }
  const before = P.hp;
  P.hp = Math.min(TUNE.hearts, P.hp + TUNE.medHeal); P.medUsed++;
  Shop.spendMedkit();
  sfx.pickup('hp'); markHeal();
  hint(`Medkit used · +${Math.round(((P.hp - before) / TUNE.hearts) * 100)} health`, 2);
}

// ---------- stage flow ----------
// fresh: come from the mission list, not a restart. Only then does the helicopter mission open with its boarding scene.
function startStage(idx, fresh) {
  G.idx = idx; G.def = LEVELS[idx]; G.set = setOf(idx);
  save.lastSet = G.def.set || 'west';
  resetEntities(); FX.reset();
  G.layout = buildLevel(G.def);
  G.railS = 0; G.stopIdx = 0; G.t = 0; lookY = 1.45;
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
  document.body.classList.toggle('modern', G.def.set === 'modern');
  setupHud(G.def, G.layout, idx);
  UI.show(null); UI.sheetClose(); showHud(true);
  G.mode = 'play'; setPhase('intro'); devHeld = false; G.cut = null;
  resetInput(); input.enabled = true;
  music.style(G.set.music); Audio.ambience(placeOf(G.def)); G.stepD = 0;
  if (fresh && beginBoarding()) { setPhase('board'); showHud(false); input.enabled = false; music.play('calm'); return; }
  endBoarding();          // a restart in the middle of the scene
  callout(G.def.name, 2.0, `Mission ${String(stageNo(idx) + 1).padStart(2, '0')}`);
  music.play('ride');
  if (stageNo(idx) === 0) hint(input.touched || 'ontouchstart' in window ? 'Left thumb aims · right thumb fires' : 'Move the mouse to aim · click to fire', 6);
}

// The boarding scene has run out or been skipped: hand over to the mission.
function boarded() {
  endBoarding();
  showHud(true); resetInput(); input.enabled = true;
  callout(G.def.name, 2.0, `Mission ${String(stageNo(G.idx) + 1).padStart(2, '0')}`);
  hint('You are the door gunner · fire down on the rooftops', 4.5);
  music.play('ride'); setPhase('walk');
}

// What the player's boots land on in each kind of place.
const SURFACE = { town: 'dirt', canyon: 'dirt', mine: 'gravel', port: 'concrete', city: 'concrete', garage: 'concrete', metro: 'concrete' };
const placeOf = (def) => { const th = THEMES[def.theme]; return th.amb || th.style || th.kind; };

// Fetch the campaign's models if they are not here yet, then start. Stand-ins cover anything that fails to load.
let starting = false;
async function playStage(idx) {
  if (starting) return;
  starting = true;
  const set = LEVELS[idx].set || 'west';
  try {
    let shown = false;
    const timer = setTimeout(() => { shown = true; toast('Loading models…', 30); }, 250);
    const textures = loadTextures(idx);          // fetched alongside the models
    const sounds = Promise.race([Audio.prepare(set, placeOf(LEVELS[idx])), new Promise((r) => setTimeout(r, 6000))]);       // a stage never waits long for its sounds
    await Promise.race([ensureSet(set, (d, t) => { if (shown) toast(`Loading models ${d}/${t}…`, 30); }).then(() => loadArea(areaOf(idx), (d, t) => { if (shown) toast(`Loading scenery ${d}/${t}…`, 30); })).then(() => textures).then(() => sounds), new Promise((r) => setTimeout(r, 30000))]);
    clearTimeout(timer);
    if (shown) toast('Ready.', 0.6);
  } catch (e) { console.warn(e); }
  starting = false;
  startStage(idx, true);
}
// The photo textures for a stage's kind of place. A picture that fails leaves the drawn stand-in.
function loadTextures(idx) {
  const th = LEVELS[idx].theme;
  return Promise.all([loadSurfaces(stageSurfaces(th)), THEMES[th].kind === 'town' ? loadSignBoard() : null]).catch(() => {});
}
async function ensureSet(set, onProgress) {
  await loadSet(set, onProgress);
  for (const [slot, turn] of Object.entries(save.turns || {})) {        // quarter turns the developer saved for shipped models
    const c = customInfo(slot);
    if (c && c.source === 'shipped' && c.turn !== turn && SLOT[slot] && (SLOT[slot].set || 'west') === set) await setCustom(slot, c.buffer, c.name, turn, 'shipped').catch(() => {});
  }
}

function queueWave(st, text) {
  let t = 0.15;
  const list = [];
  text.replace(/([gdsrh])(\d)/g, (m, c, n) => { for (let i = 0; i < +n; i++) list.push(CODE[c]); return m; });
  list.sort(() => Math.random() - 0.5);
  for (const type of list) { st.queue.push({ type, t }); t += rand(0.3, 0.6) * TUNE.spawnPace; }
}

function beginFight(st) {
  setPhase('fight');
  for (const e of E.list) if (e.isEnemy) e.counts = true;          // anything that chased you in joins the fight
  if (st.def.boss) {
    const b = spawnEnemy(st.def.boss, st);
    st.bossUp = true;
    callout(b.def.name, 2.4, G.set.head);
    music.play('boss');
  } else {
    st.wi = 0; queueWave(st, st.def.w[0]);
    callout(G.def.set === 'modern' ? 'Contact!' : 'Draw!', 0.7);
    if (stageNo(G.idx) === 0 && G.stopIdx === 0) hint('Shoot each enemy before its ring closes', 6);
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
  const st = G.stats, idx = G.idx, set = G.def.set || 'west';
  G.mode = 'result'; setPhase('done');
  input.enabled = false; resetInput(); showHud(false);
  P.rig.visible = false;
  const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
  const stars = [won, won && acc >= 65, won && st.hurt <= 2];
  const b = save.best[idx], prev = b.score;
  let newBest = false, pay = 0;
  if (won) {
    pay = Math.round(st.score * TUNE.cashRate);          // the stage's bounty becomes cash for the Armory
    Shop.earn(pay);
    if (st.score > b.score) { b.score = Math.round(st.score); newBest = true; }
    b.stars = Math.max(b.stars, stars.filter(Boolean).length);
    const count = LEVELS.filter((l) => (l.set || 'west') === set).length;
    save.unl[set] = Math.max(save.unl[set] || 1, Math.min(count, stageNo(idx) + 2));
    sfx.clear();
  }
  writeSave();
  music.play('calm');
  UI.showResult({ won, idx, score: Math.round(st.score), best: Math.max(prev, Math.round(st.score)), newBest, stars, pay, cash: save.cash,
    stats: { acc, kills: st.kills, best: Math.floor(st.best), hurt: st.hurt, time: st.time } });
}

function updatePlay(dt) {
  const L = G.layout, st = L.stops[G.stopIdx];
  let pace = 0, lookS = G.railS + 8;
  const live = G.phase === 'walk' || G.phase === 'fight' || G.phase === 'clear';
  G.t += dt; G.phaseT += dt;
  if (G.phase === 'board') {
    const done = updateBoarding(dt), c = G.cut;
    if (!done && (c.step === 'dark' || c.step === 'lift')) { updateCamera(dt, G.railS + 8, lookY, c.pace, false); updateAim(dt, input); updateWeapon(dt, input, false); }
    updateEntities(dt); FX.update(dt);
    if (done) boarded();
    return;
  }
  if (G.phase === 'intro') {
    if (G.phaseT > 1.5) setPhase('walk');
  } else if (G.phase === 'walk') {
    G.stats.time += dt;
    const target = st ? st.s : L.end, remain = target - G.railS;
    const jog = TUNE.jog * (L.heli ? TUNE.heliSpeed : 1);
    const sp = jog * clamp(remain / (L.heli ? 5 : 2.4) + 0.2, 0.2, 1);
    G.railS = Math.min(target, G.railS + sp * dt); pace = sp / jog;
    if (!L.heli && (G.stepD = (G.stepD || 0) + sp * dt) >= TUNE.stride) { G.stepD = 0; sfx.step(SURFACE[placeOf(G.def)] || 'dirt', 0.55 + 0.45 * pace); }
    if (st && remain < 7) lookS = lerp(G.railS + 8, st.s + 12, 1 - Math.max(0, remain) / 7);
    if (st && !st.preDone && G.railS > st.s - 19) {       // drones that swoop in while you walk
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
    if (L.heli) { W.camera.position.y = Math.max(1.2, W.camera.position.y - dt * 3.4); W.camera.rotation.y += dt * 1.1; W.camera.rotation.z += dt * 0.25; W.camera.updateMatrixWorld(true); }       // shot down: it spins as it drops
    else W.camera.position.y = Math.max(0.5, W.camera.position.y - dt * 0.9);
    if (G.phaseT > 1.7) { finish(false); return; }
  }
  // A flying boss lifts the gaze; everything else is fought at eye level.
  lookY += ((E.boss && E.boss.def.lookY ? E.boss.def.lookY : 1.45) - lookY) * Math.min(1, dt * 1.5);
  if (input.med) { input.med = false; if (live) useMedkit(); }
  const aiming = live && input.stick.id !== null;          // the thumb is on the aim stick
  if (G.phase !== 'dead') updateCamera(dt, lookS, lookY, pace, aiming);
  updateAim(dt, input);
  updateWeapon(dt, input, live);
  updateEntities(dt);
  FX.update(dt);
}

// ---------- title backdrop ----------
function showTitleScene() {
  endBoarding();          // left for the menus in the middle of the boarding scene
  const set = SETS[save.lastSet] ? save.lastSet : 'west';
  const mine = LEVELS.map((l, i) => i).filter((i) => (LEVELS[i].set || 'west') === set);
  G.idx = mine[Math.min(save.unl[set] || 1, mine.length) - 1]; G.def = LEVELS[G.idx]; G.set = setOf(G.idx);
  resetEntities(); FX.reset();
  G.layout = buildLevel(G.def);
  setTorch(true);                 // no flashlight on the menu backdrop
  W.cabin.visible = false;        // nor the helicopter's door frame
  Audio.ambience(placeOf(G.def));
  P.rig.visible = false;
  G.mode = 'title';
}
function titleCam(dt) {
  titleT += dt;
  G.railS = 6 + Math.sin(titleT * 0.12) * 4;
  P.ax = Math.sin(titleT * 0.21) * 0.5; P.ay = 0.1; P.cx = P.ax; P.cy = P.ay;
  updateCamera(dt, G.railS + 9, 1.8, 0, false);
}

// ---------- pause ----------
function pause() {
  if (G.mode !== 'play' || G.phase === 'dead') return;
  G.mode = 'paused'; input.enabled = false; resetInput();
  music.stop();
  UI.sheetOpen('pause', 'pause');
}
function resume() {
  if (G.mode !== 'paused' || devHeld) return;
  UI.sheetClose(); G.mode = 'play'; input.enabled = G.phase !== 'board'; resetInput();
  music.play(G.phase === 'board' ? 'calm' : E.boss ? 'boss' : 'ride');
}

// ---------- developer panel ----------
const dev = {
  // The panel freezes a stage in progress while it is open.
  open() { if (G.mode === 'play' && G.phase !== 'dead') { G.mode = 'paused'; devHeld = true; input.enabled = false; resetInput(); music.stop(); } },
  close() { if (devHeld) { devHeld = false; G.mode = 'play'; input.enabled = true; resetInput(); music.play(E.boss ? 'boss' : 'ride'); } },
  changed(key) {
    if (key === 'fov') resizeWorld();
    if (key === 'hearts') P.hp = Math.min(P.hp, TUNE.hearts);
    if (key === 'unlockAll' && UI.open === 'stages') UI.show('stages');
    if (key === 'magSize') setWeapon(P.weapon);
    if (key === 'torchOn' || key === 'torchAll' || key === 'torchDim') setTorch(G.mode === 'title');
    if (key === 'heliFrame') W.cabin.visible = TUNE.heliFrame && !!(G.layout && G.layout.heli);
    if (key === 'photoTex') setPhoto(TUNE.photoTex);
    if (key === 'padAlpha') document.documentElement.style.setProperty('--pad', TUNE.padAlpha);
    if (key === 'samples' || /^vol/.test(key)) Audio.apply();
    if ((key === 'ownAll' || key === 'priceMul') && UI.open === 'armory') UI.show('armory');
  },
  inStage: () => (G.mode === 'play' || G.mode === 'paused') && G.layout && G.phase !== 'done',
  clearFight() { for (const e of E.list.slice()) if (e.isEnemy && e.alive) { e.hittable = true; damage(e, 1e6, false, e.pos.clone().setY(e.pos.y + 1)); } },
  skipFight() {
    const st = G.layout.stops[G.stopIdx];
    if (!st) return;
    st.queue.length = 0; if (!st.def.boss) st.wi = st.def.w.length - 1;
    if (G.phase === 'walk') G.railS = st.s - 0.5;
    dev.clearFight();
  },
  heal() { P.hp = TUNE.hearts; },
  give(item) { if (G.set) drawGun(G.set.weapons[item]); },
  cash(n) { Shop.earn(n); if (UI.open === 'armory') UI.show('armory'); if (UI.open === 'stages') UI.show('stages'); },
  resetShop() { Shop.resetShop(); if (UI.open === 'armory') UI.show('armory'); if (UI.open === 'stages') UI.show('stages'); },
  win() { if (dev.inStage()) { devHeld = false; finish(true); } },
};

// ---------- frame loop ----------
function frame(now) {
  requestAnimationFrame(frame);
  if (manual) return;
  const real = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000)), dt = real * TUNE.timeScale;
  lastNow = now;
  G.fps = G.fps ? G.fps + (1 / real - G.fps) * 0.05 : 1 / real;
  if (input.pause) { input.pause = false; if (G.mode === 'play') pause(); else if (G.mode === 'paused' && UI.sheet === 'pause') resume(); }
  if (G.mode === 'play') { updatePlay(dt); if (G.mode === 'play' && G.phase !== 'board') drawHud(dt, mult()); }
  else if (G.mode === 'title') titleCam(real);
  else if (G.mode === 'result') FX.update(dt);
  renderWorld();
  Audio.listen(W.camera);
  // Drop the resolution a step if the phone cannot keep up.
  frames++; frameAcc += real;
  if (frames >= 120) { const avg = frameAcc / frames; frames = 0; frameAcc = 0; if (avg > 0.027 && pr > 1) { pr = Math.max(1, pr - 0.25); W.renderer.setPixelRatio(pr); resizeWorld(); } }
}

function onResize() { resizeWorld(); resizeHud(); }

// GLB files the player loaded into slots on this device.
async function loadDeviceModels() {
  try {
    const mine = await glbAll();
    for (const [slot, rec] of Object.entries(mine)) { try { await setCustom(slot, rec.buf, rec.name, rec.turn || 0, 'device'); } catch (e) { console.warn('Stored GLB for ' + slot + ' did not load', e); } }
  } catch (e) { console.warn(e); }
}

async function boot(hot) {
  window.addEventListener('error', (e) => { if (e && e.message && !/ResizeObserver/.test(e.message)) showError('Something went wrong: ' + e.message + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : '')); });
  window.addEventListener('unhandledrejection', (e) => console.warn('Unhandled promise', e.reason));
  loadSave(); loadTune();
  try { await Promise.race([document.fonts.load('40px Rye'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* fall back to a serif */ }
  try { initWorld($('gl')); } catch (e) { showError('This device could not start 3D graphics (WebGL). Close other apps or tabs and open the game again.'); return; }
  pr = W.renderer.getPixelRatio();
  FX.init(); initPlayer(); initHud(); initUI(); initDev(dev);
  initCutscene();
  initInput({ stick: $('stick'), knob: $('stickKnob'), fire: $('btnFire'), reload: $('btnReload'), swap: $('btnSwap'), med: $('btnMed') });
  document.documentElement.style.setProperty('--pad', TUNE.padAlpha);

  UI.on.openStages = () => UI.show('stages');
  UI.on.play = (i) => playStage(i);
  UI.on.next = () => { const n = LEVELS.findIndex((l, i) => i > G.idx && (l.set || 'west') === (G.def.set || 'west')); playStage(n < 0 ? G.idx : n); };
  UI.on.again = () => startStage(G.idx);
  UI.on.restart = () => startStage(G.idx);
  UI.on.stages = () => { UI.sheetClose(); showHud(false); input.enabled = false; devHeld = false; music.play('calm'); showTitleScene(); UI.show('stages'); };
  UI.on.pause = pause;
  UI.on.resume = resume;
  UI.on.isPaused = () => G.mode === 'paused';

  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); Audio.suspend(true); } else Audio.suspend(false); });
  $('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); showError('The graphics were reset by the device. Reload the game to carry on; your progress is saved.'); });

  showTitleScene();
  UI.show(hot && hot.screen === 'stages' ? 'stages' : 'title');
  music.style(G.set.music); music.play('calm');
  // Warm up the campaign played last, so its first stage starts at once.
  setPhoto(TUNE.photoTex); loadTextures(G.idx);          // the backdrop's textures swap in as they arrive
  Audio.prepare(G.def.set || 'west', placeOf(G.def));     // sounds are fetched now and decoded at the first tap
  ensureSet(SETS[save.lastSet] ? save.lastSet : 'west').then(loadDeviceModels)
    .then(() => loadArea(areaOf(G.idx))).then((n) => { if (n && G.mode === 'title') showTitleScene(); });      // the menu backdrop gets its real props once they arrive
  lastNow = performance.now();
  requestAnimationFrame(frame);

  // Offline play once the game has its own web address. Refused inside previews, which is fine.
  try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* no offline cache */ }
  // Once installed for offline play, quietly fetch the other campaign's models too, so both work with no signal.
  setTimeout(() => { try { if (navigator.serviceWorker && navigator.serviceWorker.controller) { for (const k of SET_ORDER) warmSet(k); warmFiles(LEVELS.map((l, i) => `ui/stage-${i}.webp`).concat(SURFACE_FILES)); Audio.files().then(warmFiles); } } catch (e) { /* not installed */ } }, 9000);
  try { window.claude?.hot?.snapshot(() => ({ screen: G.mode === 'title' && UI.open === 'title' ? 'title' : 'stages' })); } catch (e) { /* not in a preview */ }

  // Hooks for automated play-tests.
  window.__rg = {
    G, P, E, W, FX, TUNE, input, save, UI, dev, Shop, startStage, playStage, ensureSet, mult, spawnEnemy, makeModel, damage, drawGun, loadArea, areaOf,
    ensureStage: (i) => ensureSet(LEVELS[i].set || 'west').then(() => loadArea(areaOf(i))).then(() => loadTextures(i)), loadTextures,
    manual(on) { manual = on; lastNow = performance.now(); },
    step(dt, n) { for (let i = 0; i < (n || 1); i++) { if (G.mode === 'play') updatePlay(dt); else if (G.mode === 'title') titleCam(dt); } },
    draw() { if (G.mode === 'play' && G.phase !== 'board') drawHud(0.016, mult()); renderWorld(); },
  };
}

if (window.claude?.hot?.ready) window.claude.hot.ready((d) => boot(d || {})); else boot(window.claude?.hot?.data ?? {});
