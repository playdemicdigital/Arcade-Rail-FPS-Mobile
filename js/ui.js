// Menus: title, stage posters, results, pause and settings, and the model slots.
import { LEVELS, SLOTS } from './config.js';
import { save, writeSave, glbPut, glbDel } from './store.js';
import { Audio, sfx } from './audio.js';
import { customInfo, setCustom, clearCustom, restoreShipped, shipped } from './models.js';
import { money } from './util.js';

const $ = (id) => document.getElementById(id);
const PORTRAIT = ['gunslinger', 'sharpshooter', 'boilerbill', 'bruiser', 'buzzard', 'ironbaron'];
export const UI = { on: {}, open: 'title', sheet: null };
let toastTimer = 0, pendingSlot = null;

export function toast(text, secs) {
  const t = $('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), (secs || 2.6) * 1000);
}
export function showError(text) { const e = $('err'); e.hidden = false; e.textContent = text; }

UI.show = (name) => {
  for (const id of ['title', 'stages', 'result']) $(id).classList.toggle('show', id === name);
  UI.open = name;
  if (name === 'stages') renderStages();
};
UI.sheetOpen = (name, mode) => {
  for (const id of ['pause', 'models']) $(id).classList.toggle('show', id === name);
  UI.sheet = name;
  if (name === 'pause') {
    const playing = mode === 'pause';
    $('pauseTitle').textContent = playing ? 'Paused' : 'Settings';
    $('pauseButtons').hidden = !playing; $('btnSettingsClose').hidden = playing;
    syncSettings();
  }
  if (name === 'models') renderModels();
};
UI.sheetClose = () => { for (const id of ['pause', 'models']) $(id).classList.remove('show'); UI.sheet = null; };

// ---------- stage posters ----------
function renderStages() {
  const row = $('posterRow');
  let stars = 0;
  row.innerHTML = LEVELS.map((lv, i) => {
    const b = save.best[i], open = i < save.unlocked;
    stars += b.stars;
    const st = [0, 1, 2].map((k) => (k < b.stars ? '★' : '<b>★</b>')).join('');
    const pay = !open ? `Clear stage ${i} first` : b.score ? `Best ${money(b.score)}` : 'Not cleared yet';
    return `<button class="poster wanted${open ? '' : ' locked'}" data-i="${i}" style="--tilt:${((i * 37) % 5) * 0.5 - 1}deg"${open ? '' : ' aria-disabled="true"'}>
      <h3>${open ? 'Wanted' : 'Locked'}</h3>
      <div class="plate" style="background-image:url(posters/${PORTRAIT[i]}.webp)"></div>
      <div class="who">${lv.outlaw}</div>
      <div class="where">Stage ${i + 1} · ${lv.name}</div>
      <div class="st">${st}</div>
      <div class="pay">${pay}</div>
    </button>`;
  }).join('');
  $('totalStars').textContent = `★ ${stars} / ${LEVELS.length * 3}`;
  const cur = row.children[Math.min(save.unlocked, LEVELS.length) - 1];
  if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* older browsers */ } }
}

// ---------- results ----------
UI.showResult = (r) => {
  const lv = LEVELS[r.idx];
  $('resStage').textContent = `Stage ${r.idx + 1} · ${lv.name}`;
  $('resTitle').textContent = r.won ? 'Bounty paid' : 'Shot down';
  document.querySelector('.result-card').classList.toggle('lost', !r.won);
  $('resBounty').textContent = money(r.score);
  $('resBest').textContent = r.won ? (r.newBest ? 'New best bounty for this stage.' : `Your best here is ${money(r.best)}.`) : `${lv.outlaw} got away, and the bounty is forfeit.`;
  $('resStars').innerHTML = r.won ? [['Stage cleared', r.stars[0]], ['Accuracy 65% or better', r.stars[1]], ['Lost 2 hearts or fewer', r.stars[2]]].map(([t, ok]) => `<span class="${ok ? 'got' : ''}">${t}</span>`).join('') : '';
  const s = r.stats, mm = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  $('resStats').innerHTML = [['Accuracy', s.acc + '%'], ['Robots scrapped', s.kills], ['Best streak', s.best], ['Hearts lost', s.hurt], ['Time', `${mm}:${ss}`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const last = r.idx >= LEVELS.length - 1;
  $('btnNext').hidden = !r.won || last;
  $('btnAgain').textContent = r.won ? 'Play again' : 'Try again';
  $('btnAgain').classList.toggle('primary', !r.won || last);
  UI.show('result');
};

// ---------- settings ----------
function syncSettings() {
  const s = save.settings;
  $('setSens').value = s.sens; $('setSound').checked = s.sound; $('setMusic').checked = s.music; $('setLefty').checked = s.lefty;
  for (const b of $('setAssist').children) b.classList.toggle('on', +b.dataset.v === s.assist);
  for (const b of $('setAimMode').children) b.classList.toggle('on', b.dataset.v === (s.aimMode === 'glide' ? 'glide' : 'pos'));
}
function applySettings() {
  document.body.classList.toggle('lefty', !!save.settings.lefty);
  Audio.apply(); writeSave();
}

// ---------- model slots ----------
function renderModels() {
  $('modelList').innerHTML = SLOTS.map((s) => {
    const c = customInfo(s.id);
    const state = !c ? 'Built-in stand-in' : c.source === 'shipped' ? 'Tripo model' : `Your file: ${c.name.replace(/[<>&]/g, '')}`;
    return `<div class="slot" data-slot="${s.id}">
      <h3>${s.label}</h3>
      <div class="acts"><button class="btn" data-act="load">Load GLB</button><button class="btn" data-act="prompt">Prompt</button>${c ? '<button class="btn" data-act="turn">Turn</button>' : ''}${c && c.source !== 'shipped' ? '<button class="btn" data-act="reset">Remove</button>' : ''}</div>
      <div class="role">${s.role}</div>
      <div class="state${c && c.source === 'shipped' ? ' tripo' : ''}">${state}</div>
      <textarea readonly hidden aria-label="Tripo prompt for ${s.label}">${s.prompt}</textarea>
    </div>`;
  }).join('');
}

async function modelAction(slot, act, node) {
  const s = SLOTS.find((o) => o.id === slot);
  if (act === 'load') { pendingSlot = slot; $('fileGlb').value = ''; $('fileGlb').click(); return; }
  if (act === 'prompt') {
    const ta = node.querySelector('textarea');
    ta.hidden = !ta.hidden;
    if (!ta.hidden) { try { await navigator.clipboard.writeText(s.prompt); toast('Prompt copied.'); } catch (e) { ta.focus(); ta.select(); toast('Select the text and copy it.'); } }
    return;
  }
  const c = customInfo(slot);
  if (act === 'turn' && c) {
    const turn = (c.turn + 1) % 4;
    try {
      await setCustom(slot, c.buffer, c.name, turn, c.source);
      if (c.source === 'device') await glbPut(slot, { name: c.name, buf: c.buffer, turn }).catch(() => {});
      else { save.turns = save.turns || {}; save.turns[slot] = turn; writeSave(); }
      toast(`${s.label} turned a quarter.`);
    } catch (e) { toast('Could not turn that model.'); }
  }
  if (act === 'reset') {
    await glbDel(slot).catch(() => {});
    const back = await restoreShipped(slot).catch(() => false);
    if (!back) clearCustom(slot);
    toast(back ? `${s.label} is back to the Tripo model.` : `${s.label} is back to the stand-in.`);
  }
  renderModels();
}

async function onFile(ev) {
  const f = ev.target.files && ev.target.files[0], slot = pendingSlot;
  if (!f || !slot) return;
  const s = SLOTS.find((o) => o.id === slot);
  toast('Reading ' + f.name + '…', 8);
  try {
    const buf = await f.arrayBuffer();
    await setCustom(slot, buf, f.name, 0, 'device');
    let kept = true;
    try { await glbPut(slot, { name: f.name, buf, turn: 0 }); } catch (e) { kept = false; }
    toast(kept ? `${s.label} now uses ${f.name}.` : `${s.label} uses ${f.name} until you close the game. This browser would not store it.`, 4);
  } catch (e) {
    toast(`That file did not load: ${e && e.message ? e.message : 'not a readable GLB'}. Export it from Tripo as GLB and try again.`, 6);
  }
  renderModels();
}

export function initUI() {
  const click = (id, fn) => $(id).addEventListener('click', () => { Audio.unlock(); sfx.ui(); fn(); });
  click('btnPlay', () => UI.on.openStages());
  click('btnModels', () => UI.sheetOpen('models'));
  click('btnSettings', () => UI.sheetOpen('pause', 'settings'));
  click('btnBackTitle', () => UI.show('title'));
  click('btnNext', () => UI.on.next());
  click('btnAgain', () => UI.on.again());
  click('btnStages', () => UI.on.stages());
  click('btnResume', () => UI.on.resume());
  click('btnRestart', () => UI.on.restart());
  click('btnQuit', () => UI.on.stages());
  click('btnSettingsClose', () => UI.sheetClose());
  click('btnPauseModels', () => UI.sheetOpen('models'));
  click('btnModelsClose', () => { if (UI.on.isPaused()) UI.sheetOpen('pause', 'pause'); else UI.sheetClose(); });
  click('btnPause', () => UI.on.pause());

  $('posterRow').addEventListener('click', (e) => {
    const b = e.target.closest('.wanted');
    if (!b) return;
    Audio.unlock();
    if (b.classList.contains('locked')) { toast(`Clear stage ${b.dataset.i} to unlock this one.`); return; }
    sfx.ui(); UI.on.play(+b.dataset.i);
  });
  $('modelList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (btn) modelAction(btn.closest('.slot').dataset.slot, btn.dataset.act, btn.closest('.slot'));
  });
  $('fileGlb').addEventListener('change', onFile);

  $('setSens').addEventListener('input', (e) => { save.settings.sens = +e.target.value; applySettings(); });
  $('setAssist').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save.settings.assist = +b.dataset.v; applySettings(); syncSettings(); });
  $('setAimMode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save.settings.aimMode = b.dataset.v; applySettings(); syncSettings(); });
  $('setSound').addEventListener('change', (e) => { save.settings.sound = e.target.checked; applySettings(); if (e.target.checked) sfx.ui(); });
  $('setMusic').addEventListener('change', (e) => { save.settings.music = e.target.checked; applySettings(); });
  $('setLefty').addEventListener('change', (e) => { save.settings.lefty = e.target.checked; applySettings(); });
  document.body.classList.toggle('lefty', !!save.settings.lefty);
}

// Label on the Play button while the models are still arriving.
UI.loading = (done, total) => {
  const b = $('btnPlay');
  if (done >= total) { b.textContent = 'Play'; b.disabled = false; } else { b.textContent = `Loading ${done}/${total}`; b.disabled = true; }
};
export { shipped };
