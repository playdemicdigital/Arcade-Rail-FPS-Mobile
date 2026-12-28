// All sound is synthesized with the Web Audio API, so the game ships no audio files.
import { save } from './store.js';

let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
let musTimer = null, musStep = 0, musNext = 0, musKind = 'none';

export const Audio = {
  // Browsers only allow sound after a tap, so this is called from the first button press.
  unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.9;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6;
        master.connect(comp); comp.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.connect(master);
        musBus = ctx.createGain(); musBus.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        Audio.apply();
      }
      if (ctx.state === 'suspended') ctx.resume();
      music.resumeIfNeeded();
    } catch (e) { ctx = null; }
  },
  apply() {
    if (!ctx) return;
    sfxBus.gain.value = save.settings.sound ? 1 : 0;
    musBus.gain.value = save.settings.music ? 0.5 : 0;
  },
  suspend(on) { if (ctx) { try { on ? ctx.suspend() : ctx.resume(); } catch (e) { /* ignore */ } } },
};

function tone(type, f0, f1, dur, vol, when, bus) {
  if (!ctx) return;
  const t = ctx.currentTime + (when || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol, type, f0, f1, q, when, bus) {
  if (!ctx) return;
  const t = ctx.currentTime + (when || 0), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = type; f.Q.value = q || 0.7; f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.03);
}

export const sfx = {
  shot() { noise(0.16, 0.7, 'lowpass', 5200, 500, 0.6); tone('square', 210, 55, 0.12, 0.35); tone('sine', 120, 40, 0.2, 0.5); },
  pistol() { noise(0.1, 0.6, 'lowpass', 6500, 900, 0.6); tone('square', 320, 90, 0.07, 0.3); tone('sine', 150, 55, 0.12, 0.4); },
  smg() { noise(0.06, 0.5, 'bandpass', 3000, 1200, 0.7); tone('square', 230, 90, 0.05, 0.22); },
  down() { tone('sine', 140, 50, 0.22, 0.35); noise(0.14, 0.25, 'lowpass', 700, 200, 0.7); },
  scatter() { noise(0.3, 0.95, 'lowpass', 3600, 260, 0.5); tone('sine', 110, 32, 0.32, 0.7); tone('square', 150, 50, 0.14, 0.3); },
  rattler() { noise(0.07, 0.5, 'bandpass', 2400, 900, 0.8); tone('square', 170, 70, 0.06, 0.25); },
  empty() { tone('square', 900, 700, 0.03, 0.15); },
  swap() { noise(0.07, 0.3, 'bandpass', 1800, 900, 1.2); tone('square', 520, 380, 0.05, 0.14, 0.09); tone('square', 760, 620, 0.04, 0.14, 0.17); },
  armor() { tone('triangle', 880, 420, 0.16, 0.4); noise(0.1, 0.4, 'bandpass', 2600, 1400, 2); },
  buy() { [784, 988, 1319, 1568].forEach((f, i) => tone('triangle', f, f, 0.1, 0.22, i * 0.055)); },
  deny() { tone('square', 220, 180, 0.12, 0.2); tone('square', 180, 150, 0.14, 0.2, 0.1); },
  reload() { for (let i = 0; i < 3; i++) tone('square', 1400 + i * 250, 900, 0.03, 0.12, i * 0.09); noise(0.05, 0.25, 'highpass', 3000, 3000, 1, 0.36); tone('square', 520, 380, 0.05, 0.2, 0.4); },
  hit() { tone('triangle', 1250, 620, 0.08, 0.3); noise(0.05, 0.3, 'bandpass', 3400, 2200, 3); },
  crit() { tone('triangle', 1900, 900, 0.12, 0.35); tone('sine', 2600, 2400, 0.14, 0.18, 0.03); noise(0.06, 0.3, 'bandpass', 4200, 2600, 3); },
  wall() { noise(0.06, 0.18, 'bandpass', 1500, 600, 1.5); },
  kill() { noise(0.28, 0.55, 'lowpass', 2600, 200, 0.6); tone('sawtooth', 380, 60, 0.26, 0.28); tone('triangle', 900, 300, 0.1, 0.2, 0.02); },
  boom() { noise(0.7, 1.0, 'lowpass', 1800, 70, 0.5); tone('sine', 95, 28, 0.6, 0.9); noise(0.12, 0.5, 'highpass', 2500, 1200, 0.7); },
  can() { tone('triangle', 2100, 1500, 0.09, 0.3); tone('sine', 3150, 2800, 0.16, 0.14, 0.02); },
  enemyShot() { noise(0.12, 0.4, 'bandpass', 1700, 600, 1); tone('square', 300, 90, 0.1, 0.2); },
  hurt() { tone('sawtooth', 190, 70, 0.28, 0.45); noise(0.18, 0.5, 'lowpass', 900, 200, 0.7); },
  warn() { tone('square', 980, 980, 0.05, 0.1); },
  fuse() { tone('square', 1500, 1300, 0.035, 0.09); },
  pickup() { [660, 880, 1320].forEach((f, i) => tone('triangle', f, f, 0.12, 0.22, i * 0.07)); },
  ui() { tone('triangle', 620, 760, 0.06, 0.18); },
  go() { tone('triangle', 520, 780, 0.1, 0.2); tone('triangle', 780, 1040, 0.14, 0.2, 0.1); },
  bossRoar() { tone('sawtooth', 90, 45, 0.9, 0.6); noise(0.9, 0.5, 'lowpass', 600, 120, 0.8); tone('square', 70, 50, 0.9, 0.25); },
  clear() { [392, 494, 587, 784, 988].forEach((f, i) => { tone('triangle', f, f, 0.26, 0.26, i * 0.11); tone('sawtooth', f / 2, f / 2, 0.2, 0.07, i * 0.11); }); },
  fail() { [392, 349, 294, 196].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.34, 0.18, i * 0.2)); },
  star() { tone('triangle', 1320, 1760, 0.18, 0.25); tone('sine', 2640, 2640, 0.25, 0.12, 0.05); },
};

// ---------- music: a short original gallop in E minor ----------
const N = (semi) => 82.41 * Math.pow(2, semi / 12);            // from low E
const CH = [[0, 3, 7], [0, 3, 7], [8, 12, 15], [10, 14, 17], [0, 3, 7], [3, 7, 10], [10, 14, 17], [7, 11, 14]];   // Em Em C D Em G D B
const LEAD = [24, -1, 27, 24, 22, -1, 19, -1, 20, -1, 24, 20, 22, 19, 17, -1, 24, -1, 27, 31, 29, -1, 27, -1, 26, 24, 22, 26, 23, -1, -1, -1];
function pluck(f, when, vol, dur) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = f;
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(400, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.02);
}
function whistle(f, when, dur) {
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
  o.type = 'sine'; o.frequency.value = f; l.frequency.value = 5.5; lg.gain.value = f * 0.012;
  l.connect(lg); lg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.05); g.gain.linearRampToValueAtTime(0.09, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musBus); o.start(t); l.start(t); o.stop(t + dur + 0.02); l.stop(t + dur + 0.02);
}
// Harbor City: a driving minor-key pulse in D, four on the floor.
const CH2 = [[0, 3, 7], [0, 3, 7], [-2, 2, 5], [-4, 0, 3], [0, 3, 7], [5, 8, 12], [-2, 2, 5], [-5, -1, 2]];
const LEAD2 = [12, -1, 15, 12, 10, 12, -1, 7, 8, -1, 12, 15, 14, -1, 10, -1, 12, -1, 15, 19, 17, 15, -1, 12, 10, 12, 14, 10, 7, -1, -1, -1];
const N2 = (semi) => 73.42 * Math.pow(2, semi / 12);           // from low D
function scheduleModern() {
  const boss = musKind === 'boss', stepLen = boss ? 0.112 : 0.125;
  while (musNext < ctx.currentTime + 0.25) {
    const when = Math.max(0, musNext - ctx.currentTime), bar = ((musStep / 16) | 0) % 8, s = musStep % 16, ch = CH2[bar];
    if (s % 2 === 0) pluck(N2(ch[0] + (s % 8 === 6 ? 12 : 0)), when, s % 4 === 0 ? 0.26 : 0.16, 0.11);
    if (s % 4 === 0) tone('sine', 130, 42, 0.13, boss ? 0.6 : musKind === 'calm' ? 0.25 : 0.45, when, musBus);
    if (s % 4 === 2) noise(0.03, boss ? 0.14 : 0.09, 'highpass', 7000, 7000, 1, when, musBus);
    if (s % 8 === 4 && musKind !== 'calm') noise(0.09, boss ? 0.3 : 0.2, 'bandpass', 1800, 1800, 0.9, when, musBus);
    if (s % 8 === 3 || s % 8 === 6) pluck(N2(ch[1] + 12), when, 0.07, 0.18), pluck(N2(ch[2] + 12), when, 0.07, 0.18);
    if (s % 4 === 0 && musKind !== 'calm') { const n = LEAD2[(bar * 4 + s / 4) % LEAD2.length]; if (n >= 0 && (bar >= 4 || boss)) tone('square', N2(n + 12), N2(n + 12), stepLen * 3.2, 0.045, when, musBus); }
    musNext += stepLen; musStep++;
  }
}
function schedule() {
  if (!ctx || musKind === 'none') return;
  if (musStyle === 'modern') return scheduleModern();
  const boss = musKind === 'boss', stepLen = boss ? 0.118 : 0.142;
  while (musNext < ctx.currentTime + 0.25) {
    const when = Math.max(0, musNext - ctx.currentTime), bar = ((musStep / 16) | 0) % 8, s = musStep % 16, ch = CH[bar];
    const gallop = s % 4 === 0 || s % 4 === 2 || s % 4 === 3;
    if (gallop) pluck(N(ch[0] - (s % 8 === 0 ? 12 : 0)) , when, s % 4 === 0 ? 0.3 : 0.17, 0.16);
    if (s % 4 === 2) pluck(N(ch[1] + 12), when, 0.1, 0.22), pluck(N(ch[2] + 12), when, 0.1, 0.22);
    if (s % 8 === 4) noise(0.07, boss ? 0.3 : 0.16, 'highpass', 2600, 2600, 0.8, when, musBus);
    if (s % 8 === 0) tone('sine', 120, 45, 0.14, boss ? 0.6 : 0.4, when, musBus);
    if (boss && s % 2 === 1) noise(0.03, 0.1, 'highpass', 6000, 6000, 1, when, musBus);
    if (s % 4 === 0 && musKind !== 'calm') { const n = LEAD[(bar * 4 + s / 4) % LEAD.length]; if (n >= 0 && (bar >= 4 || boss || ((musStep / 128) | 0) % 2 === 1)) whistle(N(n + 12), when, stepLen * 3.6); }
    musNext += stepLen; musStep++;
  }
}
let musStyle = 'west', musPlaying = 'west';
export const music = {
  // Which campaign's tune to play. Takes effect at the next play().
  style(name) { musStyle = name === 'modern' ? 'modern' : 'west'; },
  play(kind) {
    if (!ctx) { musKind = kind; return; }
    if (kind === musKind && musTimer && musPlaying === musStyle) return;
    musPlaying = musStyle;
    musKind = kind; musStep = 0; musNext = ctx.currentTime + 0.08;
    if (musTimer) clearInterval(musTimer);
    musTimer = kind === 'none' ? null : setInterval(schedule, 80);
  },
  stop() { musKind = 'none'; if (musTimer) clearInterval(musTimer); musTimer = null; },
  resumeIfNeeded() { if (ctx && musKind !== 'none' && !musTimer) { musNext = ctx.currentTime + 0.08; musTimer = setInterval(schedule, 80); } },
};
