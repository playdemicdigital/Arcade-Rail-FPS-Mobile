// Menus: title, stage posters, results, pause and settings, and the model slots.
import { LEVELS, SLOTS, SETS, SET_ORDER, WEAPONS, SHOP, stageNo } from './config.js';
import * as Shop from './shop.js';
import { TUNE, saveTune } from './tune.js';
import { save, writeSave, glbPut, glbDel } from './store.js';
import { Audio, sfx } from './audio.js';
import { customInfo, setCustom, clearCustom, restoreShipped, loadSet } from './models.js';
import { money } from './util.js';

const $ = (id) => document.getElementById(id);
export const UI = { on: {}, open: 'title', sheet: null, set: null };
const setKey = (lv) => lv.set || 'west';
let toastTimer = 0, pendingSlot = null;

export function toast(text, secs) {
  const t = $('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), (secs || 2.6) * 1000);
}
export function showError(text) { const e = $('err'); e.hidden = false; e.textContent = text; }

UI.show = (name) => {
  for (const id of ['title', 'stages', 'result', 'armory']) $(id).classList.toggle('show', id === name);
  UI.open = name;
  if (name === 'stages') renderStages();
  if (name === 'armory') renderArmory();
};
UI.sheetOpen = (name, mode) => {
  for (const id of ['pause', 'models']) $(id).classList.toggle('show', id === name);
  UI.sheet = name;
  document.body.classList.toggle('sheet-models', name === 'models');
  if (name === 'pause') {
    const playing = mode === 'pause';
    $('pauseTitle').textContent = playing ? 'Paused' : 'Settings';
    $('pauseButtons').hidden = !playing; $('btnSettingsClose').hidden = playing;
    syncSettings();
  }
  if (name === 'models') renderModels();
};
UI.sheetClose = () => { for (const id of ['pause', 'models']) $(id).classList.remove('show'); UI.sheet = null; document.body.classList.remove('sheet-models'); };

// ---------- stage posters ----------
function renderStages() {
  if (!UI.set || !SETS[UI.set]) UI.set = SETS[save.lastSet] ? save.lastSet : 'west';
  const set = UI.set, info = SETS[set], row = $('posterRow');
  $('setTabs').innerHTML = SET_ORDER.map((k) => `<button data-set="${k}" class="${k === set ? 'on' : ''}">${SETS[k].label}</button>`).join('');
  $('stagesTitle').textContent = set === 'modern' ? 'Pick a target' : 'Pick a bounty';
  let stars = 0, total = 0;
  row.innerHTML = LEVELS.map((lv, i) => {
    if (setKey(lv) !== set) return '';
    const n = stageNo(i), b = save.best[i], open = TUNE.unlockAll || n < (save.unl[set] || 1);
    stars += b.stars; total += 3;
    const st = [0, 1, 2].map((k) => (k < b.stars ? '★' : '<b>★</b>')).join('');
    const pay = !open ? `Clear stage ${n} first` : b.score ? `Best ${money(b.score)}` : 'Not cleared yet';
    return `<button class="poster wanted${set === 'modern' ? ' dossier' : ''}${open ? '' : ' locked'}" data-i="${i}" data-n="${n}" style="--tilt:${((n * 37) % 5) * 0.5 - 1}deg"${open ? '' : ' aria-disabled="true"'}>
      <h3>${open ? info.head : 'Locked'}</h3>
      <div class="plate" style="background-image:url(posters/${lv.face}.webp)"></div>
      <div class="who">${lv.outlaw}</div>
      <div class="where">Stage ${n + 1} · ${lv.name}</div>
      <div class="st">${st}</div>
      <div class="pay">${pay}</div>
    </button>`;
  }).join('');
  $('totalStars').textContent = `★ ${stars} / ${total}`;
  $('cashStages').textContent = money(save.cash);
  const cur = row.children[Math.min(save.unl[set] || 1, row.children.length) - 1];
  if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* older browsers */ } }
}

// ---------- results ----------
UI.showResult = (r) => {
  const lv = LEVELS[r.idx];
  const mine = LEVELS.filter((l) => setKey(l) === setKey(lv)).length, modern = setKey(lv) === 'modern';
  $('resStage').textContent = `${SETS[setKey(lv)].label} · Stage ${stageNo(r.idx) + 1} · ${lv.name}`;
  document.querySelector('.result-card').classList.toggle('dossier', modern);
  $('resTitle').textContent = r.won ? (modern ? 'Target down' : 'Bounty paid') : 'Shot down';
  document.querySelector('.result-card').classList.toggle('lost', !r.won);
  $('resBounty').textContent = money(r.score);
  $('resBest').textContent = r.won ? (r.newBest ? (modern ? 'New best score for this stage.' : 'New best bounty for this stage.') : `Your best here is ${money(r.best)}.`) : modern ? `${lv.outlaw} got away. Go again.` : `${lv.outlaw} got away, and the bounty is forfeit.`;
  $('resStars').innerHTML = r.won ? [['Stage cleared', r.stars[0]], ['Accuracy 65% or better', r.stars[1]], ['Lost 2 hearts or fewer', r.stars[2]]].map(([t, ok]) => `<span class="${ok ? 'got' : ''}">${t}</span>`).join('') : '';
  $('resCash').innerHTML = r.won ? `Cash earned <b>+${money(r.pay)}</b> · you have <b>${money(r.cash)}</b>` : `No cash for a failed stage · you have <b>${money(r.cash)}</b>`;
  const s = r.stats, mm = Math.floor(s.time / 60), ss = String(Math.floor(s.time % 60)).padStart(2, '0');
  $('resStats').innerHTML = [['Accuracy', s.acc + '%'], [modern ? 'Enemies down' : 'Robots scrapped', s.kills], ['Best streak', s.best], ['Hearts lost', s.hurt], ['Time', `${mm}:${ss}`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const last = stageNo(r.idx) >= mine - 1;
  $('btnNext').hidden = !r.won || last;
  $('btnAgain').textContent = r.won ? 'Play again' : 'Try again';
  $('btnAgain').classList.toggle('primary', !r.won || last);
  UI.show('result');
};

// ---------- armory ----------
const pips = (n, max) => { let h = ''; for (let i = 0; i < max; i++) h += `<i class="${i < n ? 'on' : ''}"></i>`; return h; };
function gunCard(id, set) {
  const w = WEAPONS[id], own = Shop.owns(id), eq = Shop.equipped(set) === id, base = Shop.isBase(id);
  const rows = SHOP.ups.map((u) => {
    const lv = Shop.levelOf(id, u.k), cost = Shop.upCost(id, u.k), top = lv >= SHOP.levels;
    const val = top || !own ? Shop.statText(id, u.k, lv) : `${Shop.statText(id, u.k, lv)} <em>→ ${Shop.statText(id, u.k, lv + 1)}</em>`;
    const buy = !own ? '' : top ? '<span class="upmax">MAX</span>' : `<button class="btn small upbuy${save.cash < cost ? ' cant' : ''}" data-act="up" data-k="${u.k}" aria-label="Upgrade ${u.label} for ${money(cost)}">${money(cost)}</button>`;
    return `<div class="uprow"><span class="uplabel">${u.label}<small>${val}</small></span><span class="uppips" aria-label="Level ${lv} of ${SHOP.levels}">${pips(lv, SHOP.levels)}</span>${buy}</div>`;
  }).join('');
  const price = Shop.gunPrice(id);
  const act = !own ? `<button class="btn gact buy${save.cash < price ? ' cant' : ''}" data-act="buy">Buy · ${money(price)}</button>`
    : eq ? '<button class="btn gact" disabled>Equipped</button>' : '<button class="btn gact" data-act="equip">Equip</button>';
  const tag = !own ? 'Locked' : eq ? 'Equipped' : 'Owned';
  return `<article class="gcard${own ? '' : ' locked'}${eq ? ' equipped' : ''}" data-gun="${id}">
    <div class="ghead"><div class="gpic" style="background-image:url(posters/thumb-${w.slot}.webp)"></div><div class="gname"><h3>${w.label}</h3><p>${base ? 'Sidearm · ' : ''}${tag}</p></div></div>
    ${rows}${act}
  </article>`;
}
function renderArmory() {
  if (!UI.set || !SETS[UI.set]) UI.set = SETS[save.lastSet] ? save.lastSet : 'west';
  const set = UI.set;
  $('armoryTabs').innerHTML = SET_ORDER.map((k) => `<button data-set="${k}" class="${k === set ? 'on' : ''}">${SETS[k].label}</button>`).join('');
  $('armoryCash').textContent = money(save.cash);
  const cost = Shop.armorCost(), max = SHOP.armor.max;
  const armor = `<article class="gcard armorcard">
    <div class="ghead"><div class="gpic shield"></div><div class="gname"><h3>Armor</h3><p>${save.armor} of ${max} points · both campaigns</p></div></div>
    <p class="gnote">Each point soaks up one hit before you lose a heart. They are refilled at the start of every stage.</p>
    <div class="uppips big" aria-label="${save.armor} of ${max}">${pips(save.armor, max)}</div>
    ${cost == null ? '<button class="btn gact" disabled>Fully armored</button>' : `<button class="btn gact buy${save.cash < cost ? ' cant' : ''}" data-act="armor">Add a point · ${money(cost)}</button>`}
  </article>`;
  $('armoryList').innerHTML = Shop.gunsOf(set).map((id) => gunCard(id, set)).join('') + armor;
}
function armoryAction(btn) {
  const card = btn.closest('.gcard'), id = card && card.dataset.gun, act = btn.dataset.act;
  const no = act === 'buy' ? Shop.buyGun(id) : act === 'up' ? Shop.buyUp(id, btn.dataset.k) : act === 'armor' ? Shop.buyArmor() : act === 'equip' ? Shop.equip(id) : 'x';
  if (no) { sfx.deny(); toast(no); return; }
  if (act === 'equip') sfx.ui(); else sfx.buy();
  if (act === 'buy') toast(`${WEAPONS[id].label} bought and equipped. Use SWAP in a stage to change guns.`, 3.5);
  renderArmory();
}
UI.openArmory = () => { if (UI.open !== 'armory') UI.back = UI.open || 'title'; UI.show('armory'); };

// ---------- settings ----------
function syncSettings() {
  const s = save.settings;
  const glide = s.aimMode === 'glide';
  $('rowRange').hidden = glide; $('rowSens').hidden = !glide;
  $('setRange').value = TUNE.stickRange; $('setRangeVal').textContent = Math.round(TUNE.stickRange) + ' px';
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
  const groups = SET_ORDER.map((set) => [SETS[set].label, set, SLOTS.filter((s) => (s.set || 'west') === set && s.kind !== 'scene')]);
  groups.push(['Harbor City scenery', 'modern', SLOTS.filter((s) => s.kind === 'scene')]);
  $('modelList').innerHTML = groups.map(([head, set, list]) => `<h3 class="slot-head">${head}</h3>` + list.map((s) => {
    const c = customInfo(s.id);
    const state = !c ? (s.kind === 'scene' ? 'Loads with the first stage that uses it' : modelsReady[set] ? 'Built-in stand-in' : 'Loading…') : c.source === 'shipped' ? 'Tripo model' : `Your file: ${c.name.replace(/[<>&]/g, '')}`;
    return `<div class="slot" data-slot="${s.id}">
      <h3>${s.label}</h3>
      <div class="acts"><button class="btn" data-act="load">Load GLB</button><button class="btn" data-act="prompt">Prompt</button>${c ? '<button class="btn" data-act="turn">Turn</button>' : ''}${c && c.source !== 'shipped' ? '<button class="btn" data-act="reset">Remove</button>' : ''}</div>
      <div class="role">${s.role}</div>
      <div class="state${c && c.source === 'shipped' ? ' tripo' : ''}">${state}</div>
      <textarea readonly hidden aria-label="Tripo prompt for ${s.label}">${s.prompt}</textarea>
    </div>`;
  }).join('')).join('');
  // Opening this screen fetches both campaigns' models, so every slot can show what it holds.
  for (const set of SET_ORDER) if (!modelsReady[set]) loadSet(set).then(() => { modelsReady[set] = true; if (UI.sheet === 'models') renderModels(); });
}
const modelsReady = {};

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
  for (const id of ['btnArmory', 'btnArmoryStages', 'btnArmoryResult']) click(id, () => UI.openArmory());
  click('btnArmoryBack', () => UI.show(UI.back || 'title'));
  $('armoryTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-set]'); if (!b) return; Audio.unlock(); sfx.ui(); UI.set = b.dataset.set; renderArmory(); $('armoryList').scrollLeft = 0; $('armoryList').scrollTop = 0; });
  $('armoryList').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (!b) return; Audio.unlock(); armoryAction(b); });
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
    if (b.classList.contains('locked')) { toast(`Clear stage ${b.dataset.n} to unlock this one.`); return; }
    sfx.ui(); UI.on.play(+b.dataset.i);
  });
  $('setTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-set]'); if (!b) return; Audio.unlock(); sfx.ui(); UI.set = b.dataset.set; renderStages(); });
  $('modelList').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (btn) modelAction(btn.closest('.slot').dataset.slot, btn.dataset.act, btn.closest('.slot'));
  });
  $('fileGlb').addEventListener('change', onFile);

  $('setSens').addEventListener('input', (e) => { save.settings.sens = +e.target.value; applySettings(); });
  $('setRange').addEventListener('input', (e) => { TUNE.stickRange = +e.target.value; $('setRangeVal').textContent = Math.round(TUNE.stickRange) + ' px'; saveTune(); });
  $('setAssist').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save.settings.assist = +b.dataset.v; applySettings(); syncSettings(); });
  $('setAimMode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; save.settings.aimMode = b.dataset.v; applySettings(); syncSettings(); });
  $('setSound').addEventListener('change', (e) => { save.settings.sound = e.target.checked; applySettings(); if (e.target.checked) sfx.ui(); });
  $('setMusic').addEventListener('change', (e) => { save.settings.music = e.target.checked; applySettings(); });
  $('setLefty').addEventListener('change', (e) => { save.settings.lefty = e.target.checked; applySettings(); });
  document.body.classList.toggle('lefty', !!save.settings.lefty);
}

