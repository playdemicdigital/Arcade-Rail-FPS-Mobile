// Saved progress and settings (localStorage) and loaded GLB models (IndexedDB).
// Storage can be missing or blocked, so every call is guarded and the game runs without it.
import { SAVE_KEY, LEVELS } from './config.js';

const fresh = () => ({
  v: 1,
  unl: { west: 1, modern: 1 },                   // how many stages are open in each campaign
  lastSet: 'west',                               // the campaign played last
  best: LEVELS.map(() => ({ score: 0, stars: 0 })),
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
    if (d.settings) Object.assign(save.settings, d.settings);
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
