// The developer settings panel: a DEV button in the top-right corner opens an overlay of tabs,
// each a list of sliders and switches built from the schema in tune.js. Changes apply at once.
import { TABS, SCHEMA, TUNE, saveTune, resetTune, changedTune } from './tune.js';
import { toast } from './ui.js';
import { Audio, sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
let api = null, tab = TABS[0];

const decimals = (s) => (String(s.step).split('.')[1] || '').length;
const show = (s, v) => (s.type === 'bool' ? '' : v.toFixed(decimals(s)) + (s.unit ? (s.unit === '°' || s.unit === 'x' ? s.unit : ' ' + s.unit) : ''));

function render() {
  $('devTabs').innerHTML = TABS.map((t) => `<button data-tab="${t}" class="${t === tab ? 'on' : ''}">${t}</button>`).join('');
  let html = SCHEMA.filter((s) => s.tab === tab).map((s) => {
    const changed = TUNE[s.k] !== s.def ? ' changed' : '';
    const help = s.help ? `<small>${s.help}</small>` : '';
    if (s.type === 'bool') return `<label class="devrow${changed}" for="dev_${s.k}"><span>${s.label}${help}</span><input id="dev_${s.k}" data-k="${s.k}" type="checkbox" class="switch"${TUNE[s.k] ? ' checked' : ''}></label>`;
    return `<label class="devrow${changed}" for="dev_${s.k}"><span>${s.label}${help}</span><output id="devv_${s.k}">${show(s, TUNE[s.k])}</output>
      <input id="dev_${s.k}" data-k="${s.k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${TUNE[s.k]}"></label>`;
  }).join('');
  if (tab === 'Debug') {
    const on = api.inStage() ? '' : ' disabled';
    html += `<div class="devacts">
      <button class="btn small" data-act="clearFight"${on}>Clear this fight</button>
      <button class="btn small" data-act="skipFight"${on}>Skip to the next fight</button>
      <button class="btn small" data-act="heal"${on}>Refill health</button>
      <button class="btn small" data-act="gt"${on}>Give rapid-fire gun</button>
      <button class="btn small" data-act="sg"${on}>Give shotgun</button>
      <button class="btn small" data-act="win"${on}>Win this stage</button>
    </div>
    <div class="devacts">
      <button class="btn small" data-act="cash">Give $50,000</button>
      <button class="btn small" data-act="resetShop">Reset cash and purchases</button>
    </div>
    <div class="devacts">
      <button class="btn small" data-act="copy">Copy changed values</button>
      <button class="btn small" data-act="resetTab">Reset this tab</button>
      <button class="btn small" data-act="resetAll">Reset everything</button>
    </div>
    <textarea id="devOut" readonly hidden aria-label="Changed values"></textarea>`;
  } else html += `<div class="devacts"><button class="btn small" data-act="resetTab">Reset this tab</button></div>`;
  $('devBody').innerHTML = html;
  const n = Object.keys(changedTune()).length;
  $('devNote').textContent = n ? `${n} value${n === 1 ? '' : 's'} changed from the defaults. Kept on this device only.` : 'Everything is at its default. Changes apply at once and are kept on this device only.';
}

function set(k, v) {
  TUNE[k] = v; saveTune(); api.changed(k);
  const s = SCHEMA.find((o) => o.k === k), out = $('devv_' + k), row = $('dev_' + k) && $('dev_' + k).closest('.devrow');
  if (out) out.textContent = show(s, v);
  if (row) row.classList.toggle('changed', v !== s.def);
  const n = Object.keys(changedTune()).length;
  $('devNote').textContent = n ? `${n} value${n === 1 ? '' : 's'} changed from the defaults. Kept on this device only.` : 'Everything is at its default. Changes apply at once and are kept on this device only.';
}

async function act(name) {
  if (name === 'copy') {
    const text = JSON.stringify(changedTune(), null, 1), out = $('devOut');
    out.hidden = false; out.value = text;
    try { await navigator.clipboard.writeText(text); toast('Changed values copied.'); } catch (e) { out.focus(); out.select(); toast('Select the text and copy it.'); }
    return;
  }
  if (name === 'resetAll') { resetTune(); for (const s of SCHEMA) api.changed(s.k); render(); toast('Every value is back to its default.'); return; }
  if (name === 'resetTab') { for (const s of SCHEMA) if (s.tab === tab) { TUNE[s.k] = s.def; api.changed(s.k); } saveTune(); render(); toast(`${tab} is back to its defaults.`); return; }
  if (name === 'gt' || name === 'sg') { api.give(name); toast('Gun handed over.'); return; }
  if (name === 'cash') { api.cash(50000); toast('$50,000 added.'); return; }
  if (name === 'resetShop') { api.resetShop(); toast('Cash, guns, upgrades and armor are back to the start.'); return; }
  if (name === 'win') { close(); api.win(); return; }
  api[name](); toast({ clearFight: 'Fight cleared.', skipFight: 'Skipped ahead.', heal: 'Health refilled.' }[name] || 'Done.');
}

function open() { Audio.unlock(); sfx.ui(); api.open(); render(); $('dev').classList.add('show'); }
function close() { $('dev').classList.remove('show'); api.close(); }

export function initDev(hooks) {
  api = hooks;
  $('btnDev').addEventListener('click', () => ($('dev').classList.contains('show') ? close() : open()));
  $('devClose').addEventListener('click', () => { sfx.ui(); close(); });
  $('devTabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (!b) return; sfx.ui(); tab = b.dataset.tab; render(); $('devBody').scrollTop = 0; });
  $('devBody').addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.k; if (!k) return; set(k, e.target.type === 'checkbox' ? e.target.checked : +e.target.value); });
  $('devBody').addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) { sfx.ui(); act(b.dataset.act); } });
}
