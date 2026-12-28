// Saved progress and settings (localStorage) and loaded GLB models (IndexedDB).
// Storage can be missing or blocked, so every call is guarded and the game runs without it.
import { SAVE_KEY, LEVELS, WEAPONS, SHOP } from './config.js';

const fresh = () => ({
  v: 1,
  unl: { west: 1, modern: 1 },                   // how many stages are open in each campaign
  lastSet: 'west',                               // the campaign played last
  best: LEVELS.map(() => ({ score: 0, stars: 0 })),
  cash: 0,                                       // money to spend in the Armory, paid when a stage is cleared
  guns: {},                                      // per gun: { own, dmg, rel, mag } — bought, and its three upgrade levels
  armor: 0,                                      // armor points bought
  medkits: 0,                                    // medkits carried: bought in the Armory, used up in a stage
  equip: { west: 'revolver', modern: 'pistol' }, // the gun each campaign starts a stage with
  settings: { sens: 1, assist: 1, sound: true, music: true, lefty: false, aimMode: 'pos' },   // aimMode: 'pos' stick position = aim position, 'glide' hold the stick to keep the aim moving
});

export const save = fresh();

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return;
    if (Number.isFinite(d.unlocked)) save.unl.west = Math.max(1, Math.min(6, d.unlocked | 0));        // saves from before the second campaign
    if (d.unl) for (const k of Object.keys(save.unl)) if (Number.isFinite(d.unl[k])) save.unl[k] = Math.max(1, Math.min(LEVELS.length, d.unl[k] | 0));
    if (typeof d.lastSet === 'string') save.lastSet = d.lastSet;
    if (d.turns && typeof d.turns === 'object') save.turns = d.turns;
    if (Array.isArray(d.best)) d.best.forEach((b, i) => { if (save.best[i] && b) { save.best[i].score = +b.score || 0; save.best[i].stars = Math.min(3, +b.stars || 0); } });
    if (Number.isFinite(d.cash)) save.cash = Math.max(0, Math.round(d.cash));
    else save.cash = save.best.reduce((n, b) => n + (b.score || 0), 0);        // a save from before the Armory: pay out the best bounty of every stage already cleared
    if (Number.isFinite(d.armor)) save.armor = Math.max(0, Math.min(SHOP.armor.max, d.armor | 0));
    if (d.guns && typeof d.guns === 'object') for (const id of Object.keys(WEAPONS)) {
      const g = d.guns[id]; if (!g || typeof g !== 'object') continue;
      const lv = (v) => Math.max(0, Math.min(SHOP.levels, v | 0));
      save.guns[id] = { own: !!g.own, dmg: lv(g.dmg), rel: lv(g.rel), mag: lv(g.mag) };
    }
    if (d.equip && typeof d.equip === 'object') for (const k of Object.keys(save.equip)) if (typeof d.equip[k] === 'string' && WEAPONS[d.equip[k]]) save.equip[k] = d.equip[k];
    if (d.settings) Object.assign(save.settings, d.settings);
    if (Number.isFinite(d.medkits)) save.medkits = Math.max(0, Math.min(SHOP.medkit.max, d.medkits | 0));
    // A campaign that has gained a stage since this save was made: every stage beaten in a row from the first opens the one after it.
    for (const k of Object.keys(save.unl)) {
      const mine = LEVELS.map((l, i) => i).filter((i) => (LEVELS[i].set || 'west') === k);
      let n = 0; while (n < mine.length && save.best[mine[n]].stars > 0) n++;
      save.unl[k] = Math.max(save.unl[k], Math.min(mine.length, n + 1));
    }
  } catch (e) { /* start fresh */ }
}

export function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* not saved */ }
}

// ---------- GLB files ----------
let dbP = null;
function db() {
  if (dbP) return dbP;
  dbP = new Promise((res, rej) => {
    try {
      const rq = indexedDB.open('rivetgulch-models', 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore('glb');
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => rej(rq.error);
    } catch (e) { rej(e); }
  });
  return dbP;
}
function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction('glb', mode);
    const rq = fn(t.objectStore('glb'));
    t.oncomplete = () => res(rq && rq.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}
export const glbPut = (slot, rec) => tx('readwrite', (s) => s.put(rec, slot));
export const glbDel = (slot) => tx('readwrite', (s) => s.delete(slot));
export async function glbAll() {
  const out = {};
  try {
    const keys = await tx('readonly', (s) => s.getAllKeys());
    const vals = await tx('readonly', (s) => s.getAll());
    keys.forEach((k, i) => { out[k] = vals[i]; });
  } catch (e) { /* none stored */ }
  return out;
}
