// The Armory's rules: what the player owns, what each gun does after its upgrades, and buying things with cash.
// Screens live in ui.js; this file has no page elements in it.
import { WEAPONS, SETS, SHOP, GUN_KEYS } from './config.js';
import { save, writeSave } from './store.js';
import { TUNE } from './tune.js';

const price = (n) => Math.max(0, Math.round((n * TUNE.priceMul) / 100) * 100);

export const gunsOf = (set) => GUN_KEYS.map((k) => SETS[set].weapons[k]);
export const setOfGun = (id) => Object.keys(SETS).find((k) => gunsOf(k).includes(id)) || 'west';
export const isBase = (id) => Object.values(SETS).some((s) => s.weapons.base === id);
const state = (id) => save.guns[id] || (save.guns[id] = { own: false, dmg: 0, rel: 0, mag: 0 });

export const owns = (id) => isBase(id) || !!state(id).own || TUNE.ownAll;
export const ownedIn = (set) => gunsOf(set).filter(owns);
export const levelOf = (id, k) => state(id)[k] | 0;
// The gun a campaign starts a stage with: the equipped one if it is still owned, else the sidearm.
export const equipped = (set) => (owns(save.equip[set]) && gunsOf(set).includes(save.equip[set]) ? save.equip[set] : SETS[set].weapons.base);

// ---------- what a gun does at a given level (defaults to the level owned) ----------
const UP = Object.fromEntries(SHOP.ups.map((u) => [u.k, u]));
export const gunDamage = (id, lv = levelOf(id, 'dmg')) => WEAPONS[id].dmg * (1 + UP.dmg.step * lv);
export const gunReload = (id, lv = levelOf(id, 'rel')) => WEAPONS[id].reload / (1 + UP.rel.step * lv);
export const gunMag = (id, lv = levelOf(id, 'mag')) => WEAPONS[id].mag + WEAPONS[id].magStep * lv;
// For the Armory: the value now and after the next level, as text.
export function statText(id, k, lv) {
  const w = WEAPONS[id];
  if (k === 'dmg') { const d = gunDamage(id, lv) * w.pellets; return (w.pellets > 1 ? `${w.pellets} × ${gunDamage(id, lv).toFixed(2)}` : d.toFixed(2)); }
  if (k === 'rel') return gunReload(id, lv).toFixed(2) + ' s';
  return String(gunMag(id, lv));
}

// ---------- prices ----------
export const gunPrice = (id) => price(WEAPONS[id].price);
export const upCost = (id, k) => { const lv = levelOf(id, k); return lv >= SHOP.levels ? null : price(UP[k].cost[lv]); };
export const armorCost = () => (save.armor >= SHOP.armor.max ? null : price(SHOP.armor.cost[save.armor]));
export const medkitCost = () => ((save.medkits | 0) >= SHOP.medkit.max ? null : price(SHOP.medkit.cost));
// Medkits that can still be used in the stage being played: no more than are carried, and no more than the limit for one stage.
export const medkitsLeft = (used) => Math.max(0, Math.min(save.medkits | 0, SHOP.medkit.max - (used | 0)));

// ---------- buying. Each returns '' when it went through, or the reason it did not. ----------
function pay(cost) {
  if (cost == null) return 'Already at the top level.';
  if (save.cash < cost) return `You need $${(cost - save.cash).toLocaleString('en-US')} more.`;
  save.cash -= cost;
  return '';
}
export function buyGun(id) {
  if (owns(id)) return 'You already own it.';
  const no = pay(gunPrice(id));
  if (no) return no;
  state(id).own = true; save.equip[setOfGun(id)] = id;        // a new gun goes straight into your hands
  writeSave(); return '';
}
export function buyUp(id, k) {
  if (!owns(id)) return 'Buy the gun first.';
  const no = pay(upCost(id, k));
  if (no) return no;
  state(id)[k] = levelOf(id, k) + 1;
  writeSave(); return '';
}
export function buyArmor() {
  const no = pay(armorCost());
  if (no) return no;
  save.armor++;
  writeSave(); return '';
}
export function buyMedkit() {
  const cost = medkitCost();
  if (cost == null) return `You can carry ${SHOP.medkit.max} medkits at most.`;
  const no = pay(cost);
  if (no) return no;
  save.medkits = (save.medkits | 0) + 1;
  writeSave(); return '';
}
// One medkit is used up in a stage.
export function spendMedkit() { save.medkits = Math.max(0, (save.medkits | 0) - 1); writeSave(); }
export function equip(id) {
  if (!owns(id)) return 'Buy the gun first.';
  save.equip[setOfGun(id)] = id;
  writeSave(); return '';
}
export function earn(amount) { save.cash = Math.max(0, Math.round(save.cash + amount)); writeSave(); }
// Developer: wipe purchases and cash.
export function resetShop() { save.cash = 0; save.guns = {}; save.armor = 0; save.medkits = 0; save.equip = { west: 'revolver', modern: 'pistol' }; writeSave(); }
