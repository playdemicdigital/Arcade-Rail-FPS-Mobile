// Sound. The recorded sounds, voices, loops and music were made with ElevenLabs and live in audio/ as base64 text files
// (the same trick as the models, so they are served everywhere). Every sound also has a synthesized stand-in from the first
// version of the game: it is what plays until a file has loaded, if a file is missing, and when recorded sounds are
// switched off in the developer panel.
import { save } from './store.js';
import { TUNE } from './tune.js';

let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null, meter = null, makeup = null, outNode = null;
const bus = {};                       // guns, fx, voice, steps, amb, mach: each with its own volume under the sound-effects switch
let musTimer = null, musStep = 0, musNext = 0, musKind = 'none';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- recorded sounds ----------
let INDEX = null, indexP = null;      // name -> seconds, for every file in audio/
const TAKES = {};                     // 'hurt' -> [1, 2, 3] when hurt_1, hurt_2 and hurt_3 exist. Your guns have one take each.
const BYTES = {}, BUF = {}, LOADING = {};
const LAST = {}, PICK = {};
const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0 };          // where the player is and which way is right

// gain, pitch wobble, shortest gap between plays (s), bus, distance at which a placed sound is at half strength (m)
const D = (g, o) => Object.assign({ g, jit: 0.04, gap: 0, bus: 'fx', ref: 16 }, o);
const SND = {
  revolver: D(0.95, { bus: 'guns', shot: true }), scatter: D(1, { bus: 'guns', shot: true }), rattler: D(0.72, { bus: 'guns', shot: true }),
  pistol: D(0.9, { bus: 'guns', shot: true }), shotgun: D(0.95, { bus: 'guns', shot: true }), smg: D(0.7, { bus: 'guns', shot: true }), pump: D(0.55, { bus: 'guns', jit: 0 }),
  reload_revolver: D(0.7, { bus: 'guns', jit: 0 }), reload_scatter: D(0.75, { bus: 'guns', jit: 0 }), reload_rattler: D(0.75, { bus: 'guns', jit: 0 }),
  reload_pistol: D(0.7, { bus: 'guns', jit: 0 }), reload_shotgun: D(0.75, { bus: 'guns', jit: 0 }), reload_smg: D(0.7, { bus: 'guns', jit: 0 }),
  empty: D(0.6, { bus: 'guns' }), swap: D(0.6, { bus: 'guns' }), shell: D(0.5, { gap: 0.16, jit: 0.1 }), shell_shot: D(0.5, { jit: 0.08 }),
  hit_metal: D(0.6, { gap: 0.035, jit: 0.08 }), hit_body: D(0.7, { gap: 0.035, jit: 0.08 }), crit: D(0.7, { gap: 0.05 }),
  wall_west: D(0.45, { gap: 0.05, jit: 0.1, ref: 22 }), wall_modern: D(0.45, { gap: 0.05, jit: 0.1, ref: 22 }), can: D(0.7, { jit: 0.08 }),
  boom: D(1, { gap: 0.08, jit: 0.08, ref: 34 }),
  enemy_shot_west: D(0.75, { gap: 0.04, jit: 0.06, ref: 26 }), enemy_shot_modern: D(0.75, { gap: 0.04, jit: 0.06, ref: 26 }), enemy_shot_heavy: D(0.85, { jit: 0.04, ref: 34 }),
  launch_grenade: D(0.8, { ref: 26 }), launch_rocket: D(0.85, { ref: 30 }), throw: D(0.7, { ref: 24 }),
  hurt: D(0.9, { bus: 'voice', jit: 0.05 }), armor: D(0.85),
  robot_spawn: D(0.7, { bus: 'voice', gap: 0.5, jit: 0.07, ref: 24 }), robot_hurt: D(0.55, { bus: 'voice', gap: 0.3, jit: 0.1, ref: 22 }), robot_die: D(0.85, { bus: 'voice', gap: 0.06, jit: 0.08, ref: 26 }),
  human_spawn: D(0.7, { bus: 'voice', gap: 0.5, jit: 0.05, ref: 24 }), human_hurt: D(0.6, { bus: 'voice', gap: 0.3, jit: 0.06, ref: 22 }), human_die: D(0.8, { bus: 'voice', gap: 0.06, jit: 0.05, ref: 26 }),
  heavy_west: D(0.9, { bus: 'voice', ref: 30 }), heavy_modern: D(0.9, { bus: 'voice', ref: 30 }), drone_die: D(0.8, { jit: 0.08, ref: 26 }),
  beep: D(0.5, { ref: 20 }), fuse: D(0.5, { ref: 20, jit: 0.1 }), warn: D(0.5, { gap: 0.06 }),
  roar_boilerbill: D(1, { bus: 'voice', jit: 0 }), roar_ironbaron: D(1, { bus: 'voice', jit: 0 }), roar_guntruck: D(1, { bus: 'voice', jit: 0 }), roar_gunship: D(1, { bus: 'voice', jit: 0 }),
  ui: D(0.55, { jit: 0.02 }), deny: D(0.6, { jit: 0 }), buy: D(0.7, { jit: 0 }), pickup_cash: D(0.75), pickup_hp: D(0.75), go: D(0.6, { jit: 0 }), star: D(0.6, { jit: 0 }),
  clear: D(0.8, { jit: 0 }), fail: D(0.8, { jit: 0 }),
  step_dirt: D(0.55, { bus: 'steps', jit: 0.07 }), step_gravel: D(0.55, { bus: 'steps', jit: 0.07 }), step_concrete: D(0.5, { bus: 'steps', jit: 0.07 }),
};
// What is fetched when: a few always, the rest with the campaign that uses them.
const CORE = ['ui', 'deny', 'buy', 'pickup_cash', 'pickup_hp', 'go', 'star', 'clear', 'fail', 'hurt', 'armor', 'boom', 'crit', 'can', 'warn', 'empty', 'swap', 'shell', 'shell_shot', 'hit_metal', 'drone_die', 'enemy_shot_heavy'];
const GROUP = {
  west: ['revolver', 'scatter', 'rattler', 'reload_revolver', 'reload_scatter', 'reload_rattler', 'wall_west', 'enemy_shot_west', 'robot_spawn', 'robot_hurt', 'robot_die', 'heavy_west',
    'throw', 'fuse', 'roar_boilerbill', 'roar_ironbaron', 'step_dirt', 'step_gravel', 'loop_buzzard', 'loop_rover', 'loop_steam'],
  modern: ['pistol', 'shotgun', 'smg', 'pump', 'reload_pistol', 'reload_shotgun', 'reload_smg', 'hit_body', 'wall_modern', 'enemy_shot_modern', 'human_spawn', 'human_hurt', 'human_die', 'heavy_modern',
    'launch_grenade', 'launch_rocket', 'beep', 'roar_guntruck', 'roar_gunship', 'step_concrete', 'loop_drone', 'loop_rover', 'loop_truck', 'loop_heli'],
};
const getIndex = () => indexP || (indexP = fetch('audio/index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((ix) => {
  INDEX = ix;
  for (const name of Object.keys(ix)) { const m = /^(.*)_(\d+)$/.exec(name); if (m && !/^(amb|loop|mus)_/.test(name)) (TAKES[m[1]] = TAKES[m[1]] || []).push(+m[2]); }
  for (const k in TAKES) TAKES[k].sort((a, b) => a - b);
  return ix;
}));
// Every file behind a sound key: its variants, or the one file of a loop, an ambience or a music track.
const filesOf = (key) => { if (!INDEX) return []; if (INDEX[key] != null) return [key]; return (TAKES[key] || []).map((i) => key + '_' + i); };
const DEC = {};
// Turn a fetched file into sound. Only possible once sound is allowed (after the first tap); until then the bytes wait.
function decode(name) {
  if (BUF[name]) return Promise.resolve(BUF[name]);
  if (!ctx || !BYTES[name]) return Promise.resolve(null);
  return DEC[name] || (DEC[name] = new Promise((res) => {
    const done = (b) => { delete DEC[name]; delete BYTES[name]; if (b) BUF[name] = b; else delete LOADING[name]; res(b || null); };
    try { ctx.decodeAudioData(BYTES[name], (b) => done(b), () => done(null)); } catch (e) { done(null); }
  }));
}
// Fetch one file without decoding it: small in memory, and ready the moment it is wanted.
function prefetch(name) {
  if (BUF[name] || BYTES[name]) return Promise.resolve(true);
  return LOADING[name] || (LOADING[name] = fetch('audio/' + name + '.mp3.txt').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then((t) => {
    const bin = atob(t.trim()), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    BYTES[name] = u8.buffer;
    return true;
  }).catch(() => { delete LOADING[name]; return false; }));
}
// Fetch and decode one file.
const load = (name) => (BUF[name] ? Promise.resolve(BUF[name]) : prefetch(name).then((ok) => (ok ? decode(name) : null)));
const loadKeys = (keys) => getIndex().then(() => Promise.all(keys.flatMap(filesOf).map(load)));
const ready = (name) => !!BUF[name];

// Play one recorded sound. Returns false when it cannot (not loaded, switched off), so the caller can fall back to the synth.
//   o.pos: where it comes from (quieter with distance, panned left or right)   o.gain, o.rate, o.when (s from now), o.pan
function play(key, o) {
  if (!ctx || !TUNE.samples) return false;
  const t = TAKES[key]; if (!t) return false;
  const n = t.length;
  let k = (Math.random() * n) | 0;
  if (n > 1 && t[k] === PICK[key]) k = (k + 1) % n;              // never the same take twice running
  const i = t[k];
  const buf = BUF[key + '_' + i] || BUF[key + '_' + PICK[key]] || BUF[key + '_' + t[0]];
  if (!buf) return false;
  PICK[key] = i;
  const d = SND[key] || D(0.7), now = ctx.currentTime;
  if (d.gap && now - (LAST[key] || -9) < d.gap) return true;       // one is already sounding: enough
  LAST[key] = now;
  o = o || {};
  let gain = d.g * (o.gain == null ? 1 : o.gain), pan = o.pan || 0;
  if (o.pos) {
    const dx = o.pos.x - ear.x, dy = (o.pos.y || 0) - ear.y, dz = o.pos.z - ear.z, dist = Math.hypot(dx, dy, dz);
    gain *= 1 / (1 + dist / d.ref);
    pan = clamp((dx * ear.rx + dz * ear.rz) / Math.max(5, dist), -1, 1) * 0.75;
  }
  if (gain < 0.004) return true;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() * 2 - 1) * (d.shot ? TUNE.gunJit / 100 : d.jit));
  g.gain.value = gain; src.connect(g);
  let out = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
  out.connect(bus[d.bus] || sfxBus);
  src.start(now + (o.when || 0));
  return true;
}

// A sound that goes round and round: each pass fades into the next, so the join never clicks whatever the file is.
class Looper {
  constructor(to, xfade) { this.g = ctx.createGain(); this.g.gain.value = 0; this.g.connect(to); this.x = xfade; this.srcs = []; this.on = false; this.next = 0; this.buf = null; }
  start(buf, level, tc) { this.buf = buf; this.on = true; this.next = ctx.currentTime + 0.03; this.first = true; this.level(level, tc); this.pump(); }
  pump() {
    if (!this.on) return;
    const now = ctx.currentTime;
    while (this.next < now + 0.7) {
      const s = ctx.createBufferSource(), e = ctx.createGain(), t0 = Math.max(this.next, now), d = this.buf.duration, x = Math.min(this.x, d * 0.3);
      s.buffer = this.buf;
      e.gain.setValueAtTime(this.first ? 1 : 0.0001, t0); if (!this.first) e.gain.linearRampToValueAtTime(1, t0 + x);
      e.gain.setValueAtTime(1, t0 + d - x); e.gain.linearRampToValueAtTime(0.0001, t0 + d);
      s.connect(e); e.connect(this.g); s.start(t0); s.stop(t0 + d + 0.05);
      this.srcs.push(s); s.onended = () => { const k = this.srcs.indexOf(s); if (k >= 0) this.srcs.splice(k, 1); try { e.disconnect(); } catch (err) { /* gone */ } };
      this.next = t0 + d - x; this.first = false;
    }
  }
  level(v, tc) { this.vol = v; this.g.gain.setTargetAtTime(v, ctx.currentTime, tc || 0.12); }
  stop(fade) {
    if (!this.on) return;
    this.on = false; this.vol = 0;
    const f = fade || 0.4, g = this.g, srcs = this.srcs; this.srcs = [];
    g.gain.setTargetAtTime(0, ctx.currentTime, f / 3);
    setTimeout(() => { for (const s of srcs) { try { s.stop(); } catch (e) { /* ended */ } } try { g.disconnect(); } catch (e) { /* gone */ } }, f * 1000 + 250);
  }
}
const loopers = new Set();
const machine = {}, machineWant = {}; let machineAt = 0;        // engines, rotors and drone motors by loop name
let amb = null, ambKey = null, ambWant = null;
let track = null, trackKey = null;

function tick() {
  if (!ctx) return;
  const stale = performance.now() - machineAt > 1000;         // nobody is updating them: the stage is paused or over
  for (const key of Object.keys(machineWant)) {
    const want = stale || !TUNE.samples ? 0 : machineWant[key] || 0;
    let m = machine[key];
    if (want > 0.01 && !m && BUF[key]) { m = machine[key] = new Looper(bus.mach, 0.25); loopers.add(m); m.start(BUF[key], 0, 0.1); }
    if (m) { m.level(want, 0.15); if (want <= 0.01 && (m.quiet = (m.quiet || 0) + 1) > 8) { m.stop(0.3); loopers.delete(m); delete machine[key]; } else if (want > 0.01) m.quiet = 0; }
  }
  for (const l of loopers) l.pump();
}

export const Audio = {
  // Browsers only allow sound after a tap, so this is called from the first button press.
  unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        // Everything meets here: a compressor holds the loud moments together, the level is brought back up, and a limiter stops it clipping.
        master = ctx.createGain(); master.gain.value = 0.9;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
        makeup = ctx.createGain();
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -5; limit.ratio.value = 20; limit.knee.value = 3; limit.attack.value = 0.001; limit.release.value = 0.08;
        master.connect(comp); comp.connect(makeup); makeup.connect(limit); limit.connect(ctx.destination);
        outNode = limit;
        meter = ctx.createAnalyser(); meter.fftSize = 1024; limit.connect(meter);
        sfxBus = ctx.createGain(); sfxBus.connect(master);
        musBus = ctx.createGain(); musBus.connect(master);
        for (const k of ['guns', 'fx', 'voice', 'steps', 'amb', 'mach']) { bus[k] = ctx.createGain(); bus[k].connect(sfxBus); }
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        Audio.apply();
        setInterval(tick, 120);
        for (const name of Object.keys(BYTES)) if (!/^mus_/.test(name)) decode(name);          // whatever was fetched before the first tap
        loadKeys(CORE);
      }
      if (ctx.state === 'suspended') ctx.resume();
      music.resumeIfNeeded();
      if (ambWant) Audio.ambience(ambWant);
    } catch (e) { ctx = null; }
  },
  apply() {
    if (!ctx) return;
    makeup.gain.value = 1.3 * TUNE.volMaster;
    sfxBus.gain.value = save.settings.sound ? 1 : 0;
    musBus.gain.value = save.settings.music ? 0.5 * TUNE.volMusic : 0;
    bus.guns.gain.value = TUNE.volGuns; bus.fx.gain.value = TUNE.volFx; bus.voice.gain.value = TUNE.volVoice;
    bus.steps.gain.value = TUNE.volSteps; bus.amb.gain.value = TUNE.volAmb; bus.mach.gain.value = TUNE.volMach;
    if (!TUNE.samples) { if (amb) { amb.stop(0.3); loopers.delete(amb); amb = null; ambKey = null; } if (track) music.play(musKind); }
    else { if (ambWant && !amb) Audio.ambience(ambWant); if (!track && musKind !== 'none') music.play(musKind); }
  },
  suspend(on) { if (ctx) { try { on ? ctx.suspend() : ctx.resume(); } catch (e) { /* ignore */ } } },
  // Fetch the sounds a campaign and a place need, ahead of the stage. Resolves when they have arrived (or failed).
  prepare(set, place) {
    getIndex().then((ix) => { for (const k of ['ride', 'boss', 'calm']) { const n = 'mus_' + set + '_' + k; if (ix[n] != null) prefetch(n); } });        // music waits undecoded
    return loadKeys(CORE.concat(GROUP[set] || [], place ? ['amb_' + place] : [])).catch(() => {});
  },
  // Where the player's ears are: the camera's position and its right-hand direction.
  listen(cam) { const m = cam.matrixWorld.elements; ear.x = m[12]; ear.y = m[13]; ear.z = m[14]; const l = Math.hypot(m[0], m[2]) || 1; ear.rx = m[0] / l; ear.rz = m[2] / l; },
  // How loud each engine, rotor or drone motor should be right now (0 to 1). Called every frame of a stage; they fade out when it stops.
  machines(levels) { machineAt = performance.now(); for (const k of Object.keys(machineWant)) machineWant[k] = 0; for (const k of Object.keys(levels)) machineWant[k] = levels[k]; },
  // The background sound of a place (town, mine, canyon, port, city, garage, metro), or null for none.
  ambience(place) {
    ambWant = place || null;
    const key = place ? 'amb_' + place : null;
    if (!ctx || key === ambKey) return;
    if (amb) { amb.stop(1.2); loopers.delete(amb); amb = null; }
    ambKey = null;
    if (!key || !TUNE.samples) return;
    getIndex().then(() => load(key)).then((buf) => {
      if (!buf || ambWant !== place || ambKey === key || !TUNE.samples) return;
      for (const k of Object.keys(BUF)) if (/^amb_/.test(k) && k !== key) { delete BUF[k]; delete LOADING[k]; }        // one place at a time in memory
      amb = new Looper(bus.amb, 1.5); loopers.add(amb); ambKey = key; amb.start(buf, 1, 0.8);
    });
  },
  // For tests and the developer panel: which recorded sounds are in memory.
  loaded: () => Object.keys(BUF),
  has: (key) => filesOf(key).some(ready),
  files: () => getIndex().then((ix) => Object.keys(ix).map((n) => 'audio/' + n + '.mp3.txt')),
  state: () => (ctx ? ctx.state : 'none'),
  // How loud the output is right now (0 to 1), for tests.
  level() { if (!meter) return 0; const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return m; },
  ambient: () => ambKey, machinesOn: () => Object.keys(machine),
  // The game's sound as a stream, for recording it (used by the tests).
  stream() { if (!ctx) return null; const d = ctx.createMediaStreamDestination(); outNode.connect(d); return d.stream; },
  stats: { played: 0, synth: 0 },
};

// ---------- synthesized stand-ins ----------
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

const synth = {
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


// One name per game event. Each plays the recorded sound when it is ready and the synthesized one when it is not.
const P = (key, o) => { const ok = play(key, o); if (ok) Audio.stats.played++; return ok; };
const or = (ok, name) => { if (!ok && synth[name]) { Audio.stats.synth++; synth[name](); } };
const modern = () => musStyle === 'modern';
const GUN = { revolver: 'shot', scatter: 'scatter', rattler: 'rattler', pistol: 'pistol', shotgun: 'scatter', smg: 'smg' };
export const sfx = {
  // The player's gun, by weapon id.
  gun(id) { or(P(id), GUN[id] || 'shot'); if (id === 'shotgun') P('pump', { when: 0.22 }); },
  // span: how long the reload takes; the sound is played a little faster or slower to end with it.
  reload(id, span) { const key = 'reload_' + id, f = filesOf(key)[0], d = f && BUF[f] ? BUF[f].duration : 0; or(d && P(key, { rate: span ? clamp(d / span, 0.75, 1.5) : 1 }), 'reload'); },
  empty() { or(P('empty'), 'empty'); },
  swap() { or(P('swap'), 'swap'); },
  // A spent case landing a moment after it leaves the gun.
  shell(kind) { P(kind === 'shot' ? 'shell_shot' : 'shell', { when: 0.32 + Math.random() * 0.12, pan: 0.35 }); },
  wall(pos) { or(P(modern() ? 'wall_modern' : 'wall_west', { pos }), 'wall'); },
  // A hit that did not kill: what the enemy is made of, a ping for a head shot, and now and then a yelp.
  hit(e, crit) {
    const human = e && e.def && e.def.human;
    const ok = P(human ? 'hit_body' : 'hit_metal', { pos: e && e.pos, gain: 1.6 });
    if (crit) or(P('crit') || ok, 'crit'); else or(ok, 'hit');
    if (e && e.type !== 'drone' && e.type !== 'roller' && !e.def.boss && Math.random() < 0.4) P(human ? 'human_hurt' : 'robot_hurt', { pos: e.pos, rate: e.type === 'heavy' ? 0.8 : 1 });
  },
  crit() { or(P('crit'), 'crit'); },
  kill(e) { const drone = e && e.type === 'drone'; or(P(drone ? 'drone_die' : 'robot_die', { pos: e && e.pos, gain: 1.5, rate: e && e.type === 'heavy' ? 0.78 : 1 }), 'kill'); },
  down(e) { or(P('human_die', { pos: e && e.pos, gain: 1.5, rate: e && e.type === 'heavy' ? 0.82 : 1 }), 'down'); },
  // An enemy steps out: a shout from people, a bark from robots, a roar from the big ones. Drones and rollers have their motors.
  spawn(e) {
    if (!e || e.def.boss || e.type === 'drone' || e.type === 'roller') return;
    if (e.type === 'heavy') { P(e.def.human ? 'heavy_modern' : 'heavy_west', { pos: e.pos, gain: 1.5 }); return; }
    if (Math.random() < 0.65) P(e.def.human ? 'human_spawn' : 'robot_spawn', { pos: e.pos, gain: 1.4, rate: e.type === 'sniper' ? 0.94 : 1 });
  },
  enemyShot(e) { or(P(e && (e.type === 'sniper' || e.type === 'heavy') ? 'enemy_shot_heavy' : modern() ? 'enemy_shot_modern' : 'enemy_shot_west', { pos: e && e.pos, gain: 1.5 }), 'enemyShot'); },
  launch(kind, pos) { or(P(kind === 'grenade' ? 'launch_grenade' : kind === 'rocket' ? 'launch_rocket' : 'throw', { pos, gain: 1.5 }), 'fuse'); },
  boom(pos) { or(P('boom', { pos, gain: 1.4 }), 'boom'); },
  can(pos) { or(P('can', { pos, gain: 1.5 }), 'can'); },
  hurt() { or(P('hurt'), 'hurt'); },
  armor() { or(P('armor'), 'armor'); },
  warn() { or(P('warn'), 'warn'); },
  // The tick of a bomb on its way: a spark in the west, a beep in the city.
  fuse(pos) { or(P(modern() ? 'beep' : 'fuse', { pos, gain: 1.5 }), 'fuse'); },
  pickup(item) { or(P(item === 'hp' ? 'pickup_hp' : 'pickup_cash'), 'pickup'); },
  buy() { or(P('buy'), 'buy'); },
  deny() { or(P('deny'), 'deny'); },
  ui() { or(P('ui'), 'ui'); },
  go() { or(P('go'), 'go'); },
  star() { or(P('star'), 'star'); },
  clear() { or(P('clear'), 'clear'); },
  fail() { or(P('fail'), 'fail'); },
  bossRoar(e) { or(P('roar_' + (e && e.def ? e.def.slot : ''), { gain: 1 }), 'bossRoar'); },
  // One footstep of the player's own. surface: dirt, gravel or concrete.
  step(surface, k) { stepFoot = -stepFoot; P('step_' + surface, { pan: stepFoot * 0.18, gain: k == null ? 1 : k }); },
};
let stepFoot = 1;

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
function stopTrack(fade) { if (track) { track.stop(fade); loopers.delete(track); track = null; } trackKey = null; }
function stopSynthMusic() { if (musTimer) clearInterval(musTimer); musTimer = null; }
function startSynthMusic() { stopSynthMusic(); musPlaying = musStyle; musStep = 0; musNext = ctx.currentTime + 0.08; musTimer = setInterval(schedule, 80); }
export const music = {
  // Which campaign's music to play. Takes effect at the next play().
  style(name) { musStyle = name === 'modern' ? 'modern' : 'west'; },
  // kind: calm (menus), ride (a stage), boss, none. A recorded track is used when there is one; the synthesized tune covers for it otherwise.
  play(kind) {
    musKind = kind;
    if (!ctx) return;
    if (kind === 'none') { stopTrack(0.4); stopSynthMusic(); return; }
    const key = 'mus_' + musStyle + '_' + kind;
    if (!TUNE.samples) { stopTrack(0.3); if (!musTimer || musPlaying !== musStyle) startSynthMusic(); return; }
    if (key === trackKey && track) return;
    const want = key; trackKey = key;
    getIndex().then((ix) => {
      if (ix[want] == null) { if (trackKey === want) { trackKey = null; stopTrack(0.3); if (!musTimer || musPlaying !== musStyle) startSynthMusic(); } return null; }
      return load(want);
    }).then((buf) => {
      if (trackKey !== want || musKind === 'none' || !TUNE.samples) return;
      if (!buf) { trackKey = null; if (!musTimer) startSynthMusic(); return; }
      if (track && track.key === want) return;          // asked for twice while it loaded
      stopSynthMusic();
      if (track) { track.stop(0.9); loopers.delete(track); }
      track = new Looper(musBus, 1.2); track.key = want; loopers.add(track); track.start(buf, 1, 0.25);
      for (const k of Object.keys(BUF)) if (/^mus_/.test(k) && k.indexOf('mus_' + musStyle + '_') !== 0) { delete BUF[k]; delete LOADING[k]; }       // the other campaign's tracks leave memory
    });
  },
  stop() { musKind = 'none'; if (ctx) stopTrack(0.35); else trackKey = null; stopSynthMusic(); },
  resumeIfNeeded() { if (ctx && musKind !== 'none' && !musTimer && !track) { const k = musKind; trackKey = null; music.play(k); } },
  playing: () => (track ? trackKey : musTimer ? 'synth' : 'none'),
};
