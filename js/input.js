// Touch controls: a joystick under one thumb to aim, a fire button under the other.
// A mouse and keyboard also work, which is handy for testing on a computer.
import { save } from './store.js';
import { Audio } from './audio.js';
import { TUNE } from './tune.js';
import { clamp } from './util.js';

export const input = {
  stick: { x: 0, y: 0, id: null, ox: 0, oy: 0 },
  fire: false, fireIds: new Set(), reload: false, swap: false, med: false, pause: false,
  mouse: { x: 0, y: 0, active: false }, keys: {}, enabled: false, touched: false,
};

let el = null;
const R = 52;       // glide aiming: how far the thumb travels for full speed, in pixels

function setKnob(dx, dy) { el.knob.style.transform = `translate(${dx}px, ${dy}px)`; }
function releaseStick(force) {
  const s = input.stick;
  s.id = null;
  // With "returns to centre" off, position aiming keeps the aim where the thumb let go.
  if (force || TUNE.recenter || save.settings.aimMode === 'glide') { s.x = 0; s.y = 0; }
  el.stick.classList.remove('live'); el.stick.style.transform = ''; setKnob(0, 0);
}
function inCircle(node, x, y, pad) {
  const r = node.getBoundingClientRect();
  return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) <= (r.width / 2) * pad;
}

export function resetInput() {
  input.fire = false; input.fireIds.clear(); input.reload = false; input.swap = false; input.med = false; input.pause = false; input.keys = {};
  if (el) { releaseStick(true); el.fire.classList.remove('down'); }
}

export function initInput(nodes) {
  el = nodes;
  const layer = document.body;
  const opt = { passive: false };

  layer.addEventListener('pointerdown', (e) => {
    if (!input.enabled) return;
    Audio.unlock();                 // phones pause sound when the app is put away; a touch brings it back
    if (e.target.closest && e.target.closest('#btnPause, #btnDev')) return;
    e.preventDefault();
    const x = e.clientX, y = e.clientY, w = window.innerWidth;
    if (e.pointerType === 'mouse') { input.mouse.x = x; input.mouse.y = y; input.mouse.active = true; if (e.button === 0) { input.fire = true; el.fire.classList.add('down'); } if (e.button === 2) input.reload = true; if (e.button === 1) input.swap = true; return; }
    input.touched = true;
    if (inCircle(el.reload, x, y, 1.25)) { input.reload = true; return; }
    if (el.swap && !el.swap.hidden && inCircle(el.swap, x, y, 1.2)) { input.swap = true; return; }
    if (el.med && !el.med.hidden && inCircle(el.med, x, y, 1.2)) { input.med = true; return; }
    const stickSide = save.settings.lefty ? x > w * 0.5 : x < w * 0.5;
    if (inCircle(el.fire, x, y, 1.5) || (!stickSide && (save.settings.lefty ? x < w * 0.42 : x > w * 0.58))) {
      input.fireIds.add(e.pointerId); input.fire = true; el.fire.classList.add('down');
      return;
    }
    if (stickSide && input.stick.id === null) {
      const s = input.stick, r = el.stick.getBoundingClientRect();
      s.id = e.pointerId;
      // The base jumps under the thumb, so there is no need to look down for it.
      const bx = r.left + r.width / 2 - (s.shiftX || 0), by = r.top + r.height / 2 - (s.shiftY || 0);
      s.shiftX = x - bx; s.shiftY = y - by; s.ox = x; s.oy = y;
      const carry = save.settings.aimMode !== 'glide' && !TUNE.recenter;      // carry on from the held aim
      s.bx = carry ? s.x : 0; s.by = carry ? s.y : 0;
      el.stick.style.transform = `translate(${s.shiftX}px, ${s.shiftY}px)`;
      el.stick.classList.add('live');
    }
  }, opt);

  layer.addEventListener('pointermove', (e) => {
    if (!input.enabled) return;
    if (e.pointerType === 'mouse') { input.mouse.x = e.clientX; input.mouse.y = e.clientY; input.mouse.active = true; return; }
    const s = input.stick;
    if (e.pointerId !== s.id) return;
    e.preventDefault();
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
    if (save.settings.aimMode !== 'glide') {
      // Position aiming: the stick has a fixed, invisible border around the spot where the thumb landed.
      // The offset inside that border is the aim: 30% of the way right points the gun 30% of the way right.
      const T = TUNE.stickRange;            // the aim boundary: thumb travel from the centre to the edge of the aim
      s.x = clamp((s.bx || 0) + dx / T, -1, 1); s.y = clamp((s.by || 0) + dy / T, -1, 1);
      const vis = Math.min(T, 60);
      setKnob(clamp(dx / T, -1, 1) * vis, clamp(dy / T, -1, 1) * vis);
      return;
    }
    const d = Math.hypot(dx, dy);
    if (d > R) {                // drag the base along so the thumb never runs out of room
      const k = (d - R) / d;
      s.ox += dx * k; s.oy += dy * k; s.shiftX += dx * k; s.shiftY += dy * k;
      el.stick.style.transform = `translate(${s.shiftX}px, ${s.shiftY}px)`;
      dx = e.clientX - s.ox; dy = e.clientY - s.oy;
    }
    s.x = clamp(dx / R, -1, 1); s.y = clamp(dy / R, -1, 1);
    setKnob(dx, dy);
  }, opt);

  const up = (e) => {
    if (e.pointerType === 'mouse') { if (e.button === 0 || e.type !== 'pointerup') { input.fire = input.fireIds.size > 0 || !!input.keys.fire; if (!input.fire) el.fire.classList.remove('down'); } return; }
    if (e.pointerId === input.stick.id) { releaseStick(); input.stick.shiftX = 0; input.stick.shiftY = 0; }
    if (input.fireIds.delete(e.pointerId) && input.fireIds.size === 0) { input.fire = !!input.keys.fire; if (!input.fire) el.fire.classList.remove('down'); }
  };
  layer.addEventListener('pointerup', up, opt);
  layer.addEventListener('pointercancel', up, opt);
  window.addEventListener('blur', () => resetInput());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  // Stop the page from scrolling, zooming or selecting while the thumbs are down.
  for (const ev of ['touchstart', 'touchmove', 'gesturestart', 'dblclick']) {
    document.addEventListener(ev, (e) => { if (input.enabled && !(e.target.closest && e.target.closest('.sheet, .screen, #btnPause, #btnDev, #dev'))) e.preventDefault(); }, opt);
  }

  const KEY = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' };
  const keySync = () => {
    const k = input.keys;
    if (input.stick.id === null) { input.stick.x = (k.r ? 1 : 0) - (k.l ? 1 : 0); input.stick.y = (k.d ? 1 : 0) - (k.u ? 1 : 0); }
    input.fire = input.fireIds.size > 0 || !!k.fire;
  };
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p') { input.pause = true; return; }
    if (!input.enabled) return;
    if (e.key === ' ') { input.keys.fire = true; e.preventDefault(); } else if (e.key === 'r') input.reload = true; else if (e.key === 'q' || e.key === 'e') input.swap = true; else if (e.key === 'h' || e.key === 'f') input.med = true; else if (KEY[e.key]) input.keys[KEY[e.key]] = true; else return;
    keySync();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') input.keys.fire = false; else if (KEY[e.key]) input.keys[KEY[e.key]] = false; else return;
    keySync();
  });
}
