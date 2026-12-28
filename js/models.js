// Model slots. Every character, gun and prop is a slot with a built-in stand-in made of simple shapes.
// A GLB (for example a Tripo export) loaded into a slot replaces the stand-in everywhere.
import * as THREE from '../vendor/three.module.min.js';
import { Batch } from './build.js';
import { SLOTS } from './config.js';

const PI = Math.PI, H = PI / 2;
export const SLOT = Object.fromEntries(SLOTS.map((s) => [s.id, s]));

export const MAT = {
  lit: new THREE.MeshLambertMaterial({ vertexColors: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

const C = {
  rust: '#b5532a', rust2: '#8f3f22', tin: '#a9b2b6', iron: '#4a505a', dark: '#262a31', brass: '#c9973a', leather: '#6b4226',
  red: '#c2342e', bone: '#e9dcc0', navy: '#2b3854', black: '#1f1d24', amber: '#ffd35a', hot: '#ff5a3a', wood: '#8a5a34',
  steel: '#c9ced3', gun: '#8d949b', purple: '#6a3f8f', gold: '#f0c040', boiler: '#a8322a', glove: '#4a2f1e', sleeve: '#8a6a44',
  tnt: '#c0392b', baron: '#2f3240', rotor: '#d5dde0',
};

// ---------- stand-ins ----------
// Each returns { parts: {name: Batch}, pivots: {name: [x, y, z]}, spin: [part, axis] }.
// Characters face +Z and stand on y = 0. The arm part swings up to aim; the hat flies off when the robot is shot down.
const STANDIN = {
  gunslinger() {
    const b = new Batch(), g = new Batch(), hat = new Batch(), arm = new Batch();
    b.add('box', 0.16, 0.72, 0.18, -0.17, 0.4, 0, C.iron).add('box', 0.16, 0.72, 0.18, 0.17, 0.4, 0, C.iron);
    b.add('box', 0.2, 0.1, 0.32, -0.17, 0.05, 0.05, C.dark).add('box', 0.2, 0.1, 0.32, 0.17, 0.05, 0.05, C.dark);
    b.add('box', 0.54, 0.16, 0.34, 0, 0.84, 0, C.leather).add('box', 0.12, 0.12, 0.06, 0, 0.84, 0.18, C.brass);
    b.add('flare', 0.72, 0.62, 0.52, 0, 1.2, 0, C.rust, { seg: 8 });
    b.add('box', 0.78, 0.07, 0.05, 0, 1.22, 0.24, C.leather, { rz: 0.62 });
    b.add('cyl', 0.16, 0.1, 0.16, 0, 1.55, 0, C.iron).add('cyl', 0.4, 0.3, 0.4, 0, 1.75, 0, C.tin, { seg: 8 });
    b.add('box', 0.44, 0.16, 0.42, 0, 1.64, 0.02, C.red);
    g.add('box', 0.3, 0.07, 0.06, 0, 1.79, 0.19, C.amber);
    b.add('sph', 0.22, 0.22, 0.22, -0.43, 1.46, 0, C.iron).add('sph', 0.22, 0.22, 0.22, 0.43, 1.46, 0, C.iron);
    b.add('box', 0.13, 0.5, 0.13, -0.44, 1.2, 0, C.rust2).add('box', 0.15, 0.14, 0.15, -0.44, 0.9, 0, C.iron);
    arm.add('box', 0.13, 0.5, 0.13, 0.44, 1.2, 0, C.rust2).add('box', 0.15, 0.14, 0.15, 0.44, 0.9, 0, C.iron);
    arm.add('box', 0.07, 0.34, 0.1, 0.44, 0.72, 0.04, C.dark);
    hat.add('cyl', 0.88, 0.04, 0.88, 0, 1.91, 0, C.leather, { seg: 10 }).add('taper', 0.46, 0.24, 0.46, 0, 2.04, 0, C.leather, { seg: 8 });
    hat.add('cyl', 0.42, 0.05, 0.42, 0, 1.96, 0, C.red, { seg: 8 });
    return { parts: { body: b, glow: g, hat, arm }, pivots: { arm: [0.44, 1.46, 0], hat: [0, 1.91, 0] } };
  },
  sharpshooter() {
    const b = new Batch(), g = new Batch(), hat = new Batch(), arm = new Batch();
    b.add('box', 0.13, 0.8, 0.15, -0.14, 0.42, 0, C.black).add('box', 0.13, 0.8, 0.15, 0.14, 0.42, 0, C.black);
    b.add('box', 0.17, 0.1, 0.3, -0.14, 0.05, 0.05, C.dark).add('box', 0.17, 0.1, 0.3, 0.14, 0.05, 0.05, C.dark);
    b.add('taper', 0.76, 1.02, 0.56, 0, 1.06, 0, C.navy, { seg: 6 });
    b.add('box', 0.5, 0.12, 0.36, 0, 1.6, 0, C.black).add('box', 0.06, 0.6, 0.04, 0, 1.2, 0.2, C.brass);
    b.add('box', 0.3, 0.3, 0.3, 0, 1.82, 0, C.tin);
    g.add('box', 0.11, 0.11, 0.08, 0.06, 1.84, 0.16, C.hot);
    b.add('box', 0.11, 0.6, 0.11, -0.4, 1.24, 0, C.navy);
    arm.add('box', 0.11, 0.55, 0.11, 0.4, 1.26, 0, C.navy);
    arm.add('box', 0.06, 1.1, 0.08, 0.4, 0.64, 0.05, C.brass).add('box', 0.05, 0.3, 0.05, 0.4, 0.8, 0.12, C.dark);
    hat.add('cyl', 1.02, 0.04, 1.02, 0, 1.99, 0, C.black, { seg: 10 }).add('cyl', 0.4, 0.2, 0.4, 0, 2.1, 0, C.black, { seg: 8 });
    hat.add('cyl', 0.42, 0.05, 0.42, 0, 2.03, 0, C.brass, { seg: 8 });
    return { parts: { body: b, glow: g, hat, arm }, pivots: { arm: [0.4, 1.5, 0], hat: [0, 1.99, 0] } };
  },
  bruiser() {
    const b = new Batch(), g = new Batch(), hat = new Batch(), arm = new Batch();
    b.add('box', 0.32, 0.7, 0.36, -0.36, 0.38, 0, C.iron).add('box', 0.32, 0.7, 0.36, 0.36, 0.38, 0, C.iron);
    b.add('box', 0.4, 0.14, 0.5, -0.36, 0.07, 0.05, C.dark).add('box', 0.4, 0.14, 0.5, 0.36, 0.07, 0.05, C.dark);
    b.add('cyl', 1.4, 1.3, 1.3, 0, 1.4, 0, '#5a4a48', { seg: 10 });
    b.add('cyl', 1.45, 0.1, 1.35, 0, 0.98, 0, C.brass, { seg: 10 }).add('cyl', 1.45, 0.1, 1.35, 0, 1.82, 0, C.brass, { seg: 10 });
    g.add('box', 0.52, 0.34, 0.08, 0, 1.38, 0.64, C.hot);
    for (const x of [-0.16, 0, 0.16]) b.add('box', 0.05, 0.36, 0.1, x, 1.38, 0.67, C.dark);
    b.add('sph', 0.58, 0.58, 0.58, -0.86, 1.9, 0, C.iron).add('sph', 0.58, 0.58, 0.58, 0.86, 1.9, 0, C.iron);
    b.add('box', 0.3, 0.8, 0.3, -0.92, 1.38, 0, C.iron).add('box', 0.38, 0.3, 0.38, -0.92, 0.86, 0, C.dark);
    arm.add('cyl', 0.36, 1.0, 0.36, 0.92, 1.32, 0, C.dark, { seg: 8 });
    for (const a of [0, 2.1, 4.2]) arm.add('cyl', 0.1, 0.5, 0.1, 0.92 + Math.cos(a) * 0.1, 0.62, Math.sin(a) * 0.1, C.brass, { seg: 6 });
    b.add('box', 0.46, 0.36, 0.42, 0, 2.32, 0.05, C.tin).add('box', 0.3, 0.1, 0.3, 0, 2.12, 0.1, C.dark);
    g.add('box', 0.1, 0.08, 0.05, -0.11, 2.36, 0.27, C.amber).add('box', 0.1, 0.08, 0.05, 0.11, 2.36, 0.27, C.amber);
    b.add('cyl', 0.14, 0.7, 0.14, -0.45, 2.3, -0.45, C.iron);
    hat.add('cyl', 0.66, 0.04, 0.66, 0, 2.52, 0, C.black, { seg: 10 }).add('cyl', 0.4, 0.42, 0.4, 0, 2.74, 0, C.black, { seg: 8 });
    hat.add('cyl', 0.42, 0.07, 0.42, 0, 2.58, 0, C.red, { seg: 8 });
    return { parts: { body: b, glow: g, hat, arm }, pivots: { arm: [0.92, 1.9, 0], hat: [0, 2.52, 0] } };
  },
  roller() {
    const b = new Batch(), g = new Batch(), spin = new Batch();
    spin.add('cyl', 0.92, 0.22, 0.92, 0, 0.46, 0, C.dark, { rz: H, seg: 10 });
    spin.add('box', 0.26, 0.82, 0.1, 0, 0.46, 0, C.brass).add('box', 0.26, 0.1, 0.82, 0, 0.46, 0, C.brass);
    b.add('box', 0.07, 0.62, 0.09, -0.18, 0.76, 0, C.iron).add('box', 0.07, 0.62, 0.09, 0.18, 0.76, 0, C.iron);
    b.add('box', 0.46, 0.36, 0.42, 0, 1.17, 0, C.rust).add('cyl', 0.28, 0.2, 0.28, 0, 1.45, 0, C.tin);
    g.add('box', 0.13, 0.08, 0.05, 0, 1.46, 0.14, C.hot);
    for (const x of [-0.11, 0, 0.11]) b.add('cyl', 0.1, 0.46, 0.1, x, 1.24, -0.27, C.red, { seg: 6 });
    b.add('box', 0.4, 0.06, 0.14, 0, 1.24, -0.27, C.leather);
    g.add('sph', 0.1, 0.1, 0.1, 0, 1.55, -0.27, C.amber);
    return { parts: { body: b, glow: g, spin }, pivots: { spin: [0, 0.46, 0] }, spin: 'x' };
  },
  buzzard() {
    const b = new Batch(), g = new Batch(), spin = new Batch();
    b.add('ico', 0.72, 0.52, 0.88, 0, 0, 0, C.iron);
    b.add('cyl', 0.1, 0.42, 0.1, 0, -0.08, 0.52, C.dark, { rx: H });
    g.add('sph', 0.2, 0.2, 0.2, 0, 0.07, 0.36, C.hot);
    b.add('box', 0.7, 0.05, 0.3, -0.6, 0, -0.05, C.tin, { rz: 0.25 }).add('box', 0.7, 0.05, 0.3, 0.6, 0, -0.05, C.tin, { rz: -0.25 });
    b.add('box', 0.06, 0.3, 0.3, 0, 0.12, -0.5, C.tin).add('box', 0.52, 0.12, 0.5, 0, -0.2, 0.05, C.red);
    b.add('cyl', 0.06, 0.25, 0.06, 0, 0.36, 0, C.brass);
    spin.add('box', 1.15, 0.03, 0.12, 0, 0.5, 0, C.rotor).add('box', 0.12, 0.03, 1.15, 0, 0.5, 0, C.rotor);
    return { parts: { body: b, glow: g, spin }, pivots: { spin: [0, 0.5, 0] }, spin: 'y' };
  },
  boilerbill: () => boss(C.boiler, C.brass, false),
  ironbaron: () => boss(C.baron, C.gold, true),

  // Guns point along +Z with the grip at the origin.
  revolver() {
    const b = new Batch(), spin = new Batch();
    b.add('box', 0.045, 0.075, 0.17, 0, 0.03, 0.07, C.steel);
    b.add('cyl', 0.042, 0.27, 0.042, 0, 0.055, 0.285, C.steel, { rx: H }).add('box', 0.022, 0.026, 0.2, 0, 0.026, 0.25, C.gun);
    spin.add('cyl', 0.088, 0.085, 0.088, 0, 0.04, 0.09, C.gun, { rx: H, seg: 6 });
    b.add('box', 0.044, 0.14, 0.062, 0, -0.06, -0.012, C.wood, { rx: -0.32 });
    b.add('box', 0.014, 0.04, 0.03, 0, 0.085, -0.012, C.dark).add('box', 0.008, 0.022, 0.016, 0, 0.088, 0.4, C.dark);
    hand(b, 0, -0.075, 0);
    return { parts: { body: b, spin }, pivots: { spin: [0, 0.04, 0.09] }, spin: 'z', muzzle: [0, 0.055, 0.44] };
  },
  scattergun() {
    const b = new Batch();
    b.add('cyl', 0.046, 0.62, 0.046, -0.026, 0.05, 0.44, C.iron, { rx: H }).add('cyl', 0.046, 0.62, 0.046, 0.026, 0.05, 0.44, C.iron, { rx: H });
    b.add('box', 0.085, 0.095, 0.2, 0, 0.035, 0.05, C.steel).add('box', 0.09, 0.06, 0.26, 0, 0, 0.3, C.wood);
    b.add('box', 0.06, 0.1, 0.32, 0, -0.04, -0.2, C.wood, { rx: -0.2 });
    b.add('box', 0.02, 0.02, 0.02, -0.035, 0, -0.1, C.brass).add('box', 0.02, 0.02, 0.02, -0.035, -0.02, -0.2, C.brass);
    hand(b, 0, -0.07, 0);
    b.add('box', 0.1, 0.07, 0.1, 0, -0.05, 0.3, C.glove);
    return { parts: { body: b }, pivots: {}, muzzle: [0, 0.05, 0.78] };
  },
  rattler() {
    const b = new Batch(), spin = new Batch();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; spin.add('cyl', 0.03, 0.5, 0.03, Math.cos(a) * 0.046, 0.03 + Math.sin(a) * 0.046, 0.47, C.brass, { rx: H, seg: 6 }); }
    spin.add('cyl', 0.15, 0.03, 0.15, 0, 0.03, 0.68, C.dark, { rx: H }).add('cyl', 0.15, 0.03, 0.15, 0, 0.03, 0.42, C.dark, { rx: H });
    b.add('cyl', 0.17, 0.24, 0.17, 0, 0.03, 0.14, C.dark, { rx: H }).add('box', 0.12, 0.14, 0.2, 0, 0, -0.02, C.steel);
    b.add('cyl', 0.2, 0.1, 0.2, 0, -0.14, 0.12, C.brass, { rz: H }).add('box', 0.04, 0.05, 0.16, 0, 0.12, 0.1, C.wood);
    hand(b, 0, -0.08, -0.04);
    return { parts: { body: b, spin }, pivots: { spin: [0, 0.03, 0.4] }, spin: 'z', muzzle: [0, 0.03, 0.74] };
  },

  tnt() {
    const b = new Batch(), g = new Batch();
    b.add('cyl', 0.72, 0.95, 0.72, 0, 0.475, 0, C.tnt, { seg: 10 });
    b.add('cyl', 0.76, 0.06, 0.76, 0, 0.2, 0, C.dark, { seg: 10 }).add('cyl', 0.76, 0.06, 0.76, 0, 0.76, 0, C.dark, { seg: 10 });
    b.add('cyl', 0.74, 0.2, 0.74, 0, 0.48, 0, C.bone, { seg: 10 }).add('cyl', 0.04, 0.16, 0.04, 0.1, 1.02, 0, C.leather);
    g.add('sph', 0.09, 0.09, 0.09, 0.1, 1.12, 0, C.amber);
    return { parts: { body: b, glow: g }, pivots: {} };
  },
  crate() {
    const b = new Batch(), g = new Batch();
    b.add('box', 0.7, 0.7, 0.7, 0, 0.35, 0, C.wood);
    b.add('box', 0.75, 0.08, 0.75, 0, 0.05, 0, C.leather).add('box', 0.75, 0.08, 0.75, 0, 0.66, 0, C.leather);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('box', 0.09, 0.7, 0.09, x * 0.33, 0.35, z * 0.33, C.dark);
    g.add('box', 0.22, 0.22, 0.04, 0, 0.36, 0.36, C.gold, { rz: PI / 4 });
    return { parts: { body: b, glow: g }, pivots: {} };
  },
};

function hand(b, x, y, z) {
  b.add('box', 0.08, 0.1, 0.11, x, y, z, C.glove);
  b.add('box', 0.1, 0.1, 0.55, x + 0.035, y - 0.12, z - 0.3, C.sleeve, { rx: -0.38, ry: -0.12 });
}

function boss(main, trim, baron) {
  const b = new Batch(), g = new Batch(), hat = new Batch(), arm = new Batch();
  b.add('box', 0.6, 1.3, 0.7, -0.6, 0.65, 0, C.dark).add('box', 0.6, 1.3, 0.7, 0.6, 0.65, 0, C.dark);
  b.add('box', 0.8, 0.25, 1.0, -0.6, 0.12, 0.1, C.iron).add('box', 0.8, 0.25, 1.0, 0.6, 0.12, 0.1, C.iron);
  b.add('taper', 2.6, 0.6, 2.3, 0, 1.5, 0, trim, { seg: 10 });
  b.add('cyl', 2.3, 2.0, 2.1, 0, 2.7, 0, main, { seg: 12 });
  b.add('cyl', 2.36, 0.14, 2.16, 0, 2.0, 0, trim, { seg: 12 }).add('cyl', 2.36, 0.14, 2.16, 0, 3.4, 0, trim, { seg: 12 });
  b.add('cyl', 1.14, 0.16, 1.14, 0, 2.6, 1.03, C.dark, { rx: H, seg: 10 });
  g.add('cyl', 0.88, 0.18, 0.88, 0, 2.6, 1.06, C.hot, { rx: H, seg: 10 });
  b.add('box', 0.06, 0.9, 0.06, 0, 2.6, 1.16, C.dark).add('box', 0.9, 0.06, 0.06, 0, 2.6, 1.16, C.dark);
  b.add('sph', 1.0, 1.0, 1.0, -1.45, 3.4, 0, C.dark).add('sph', 1.0, 1.0, 1.0, 1.45, 3.4, 0, C.dark);
  b.add('box', 0.5, 1.5, 0.5, -1.6, 2.5, 0, main).add('box', 0.62, 0.5, 0.62, -1.6, 1.6, 0, C.dark);
  arm.add('cyl', 0.6, 1.7, 0.6, 1.6, 2.45, 0, C.dark, { seg: 8 }).add('cyl', 0.74, 0.2, 0.74, 1.6, 1.6, 0, trim, { seg: 8 });
  b.add('box', 0.8, 0.62, 0.72, 0, 4.0, 0.1, C.tin);
  g.add('box', 0.16, 0.12, 0.06, -0.2, 4.08, 0.47, C.amber).add('box', 0.16, 0.12, 0.06, 0.2, 4.08, 0.47, C.amber);
  b.add('box', 0.56, 0.1, 0.1, 0, 3.86, 0.48, trim);
  if (baron) {
    b.add('box', 2.8, 2.7, 0.12, 0, 2.6, -1.15, C.purple);
    for (const x of [-1.45, 1.45]) b.add('cyl', 0.42, 1.3, 0.42, x, 4.15, 0.25, C.dark, { rx: H, seg: 8 }).add('cyl', 0.5, 0.16, 0.5, x, 4.15, 0.9, trim, { rx: H, seg: 8 });
    for (const [x, h] of [[-0.3, 0.8], [0, 1.1], [0.3, 0.8]]) hat.add('cyl', 0.26, h, 0.26, x, 4.35 + h / 2, -0.05, C.dark, { seg: 8 }).add('cyl', 0.32, 0.1, 0.32, x, 4.35 + h, -0.05, trim, { seg: 8 });
  } else {
    hat.add('cyl', 1.4, 0.07, 1.4, 0, 4.35, 0, C.black, { seg: 12 }).add('cyl', 0.86, 0.9, 0.86, 0, 4.83, 0, C.black, { seg: 10 });
    hat.add('cyl', 0.9, 0.14, 0.9, 0, 4.5, 0, C.red, { seg: 10 });
    b.add('cyl', 0.26, 1.1, 0.26, -0.7, 4.1, -0.8, C.dark).add('cyl', 0.26, 1.1, 0.26, 0.7, 4.1, -0.8, C.dark);
  }
  return { parts: { body: b, glow: g, hat, arm }, pivots: { arm: [1.5, 3.4, 0], hat: [0, 4.35, 0] } };
}

const built = {};
function standin(slot) {
  if (!STANDIN[slot] && SLOT[slot] && SLOT[slot].standin) slot = SLOT[slot].standin;      // borrowed stand-in
  if (built[slot]) return built[slot];
  const d = STANDIN[slot]();
  d.geo = {};
  for (const [k, batch] of Object.entries(d.parts)) if (!batch.empty) d.geo[k] = batch.geometry();
  built[slot] = d;
  return d;
}

function standinInst(slot) {
  const d = standin(slot);
  const root = new THREE.Group();
  const mat = MAT.lit.clone();
  const parts = {};
  for (const [name, geo] of Object.entries(d.geo)) {
    const mesh = new THREE.Mesh(geo, name === 'glow' ? MAT.glow : mat);
    const pv = d.pivots[name];
    if (pv) {
      const g = new THREE.Group();
      g.position.set(pv[0], pv[1], pv[2]);
      mesh.position.set(-pv[0], -pv[1], -pv[2]);
      g.add(mesh); root.add(g); parts[name] = g;
    } else { root.add(mesh); parts[name] = mesh; }
  }
  return {
    root, parts, custom: false, muzzle: d.muzzle || null,
    flash(v) { mat.emissive.setScalar(v); },
    // o: { aim 0..1, spin radians/second, t seconds }
    pose(dt, o) {
      if (parts.arm) parts.arm.rotation.x = -(o.aim || 0) * 1.45;
      if (parts.spin && o.spin) parts.spin.rotation[d.spin] += o.spin * dt;
    },
    dispose() {},      // the hat may still be tumbling with this material; it is tiny, so let the browser reclaim it
  };
}

// ---------- loaded GLB models ----------
const custom = {};          // slot -> { scene, clips, skinned, name, turn }
const listeners = [];
let SU = null, loaderP = null;
export const onModelsChanged = (fn) => listeners.push(fn);
export const hasCustom = (slot) => !!custom[slot];
export const customName = (slot) => (custom[slot] ? custom[slot].name : '');

// The loader is fetched only when there is a GLB to read, so the game never waits on it.
function getLoader() {
  if (loaderP) return loaderP;
  loaderP = (async () => {
    const [gl, mo, su] = await Promise.all([
      import('../vendor/addons/GLTFLoader.js'),
      import('../vendor/addons/meshopt_decoder.module.js'),
      import('../vendor/addons/SkeletonUtils.js'),
    ]);
    SU = su;
    const loader = new gl.GLTFLoader();
    loader.setMeshoptDecoder(mo.MeshoptDecoder);
    // Read embedded textures through plain image elements. The default path fetches blob: addresses,
    // which strict hosts (the Claude app's viewer among them) block.
    loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'RG_image_textures' }; });
    try {
      const dr = await import('../vendor/addons/DRACOLoader.js');
      const draco = new dr.DRACOLoader();
      draco.setDecoderPath(new URL('../vendor/draco/', import.meta.url).href);
      loader.setDRACOLoader(draco);
    } catch (e) { /* Draco-compressed files will fail with a clear message */ }
    return loader;
  })();
  loaderP.catch(() => { loaderP = null; });
  return loaderP;
}

function shrinkTextures(scene, max) {
  const seen = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
        const t = m[key];
        if (!t || seen.has(t) || !t.image) continue;
        seen.add(t);
        const w = t.image.width, h = t.image.height;
        if (!w || Math.max(w, h) <= max) continue;
        const k = max / Math.max(w, h);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        try { c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true; } catch (e) { /* keep the original */ }
      }
    }
  });
}

// Read a GLB and fit it to its slot: scaled to the slot's size, centred, feet on the ground.
export async function setCustom(slot, buffer, name, turn, source) {
  const s = SLOT[slot];
  if (!s) throw new Error('Unknown model slot: ' + slot);
  const loader = await getLoader();
  const gltf = await loader.parseAsync(buffer, '');
  const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
  if (!scene) throw new Error('This GLB has no scene in it.');
  let skinned = false, meshes = 0;
  scene.traverse((o) => { if (o.isMesh) { meshes++; o.frustumCulled = !o.isSkinnedMesh; } if (o.isSkinnedMesh) skinned = true; });
  if (!meshes) throw new Error('This GLB has no meshes in it.');
  shrinkTextures(scene, 1024);
  // Swap the PBR materials for simple lit ones: cheaper on a phone and they match the rest of the scene.
  // A little of the texture is added as glow so robots stay readable in the dark mine.
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const conv = (m) => new THREE.MeshLambertMaterial({ map: m.map || null, color: m.color ? m.color.clone() : 0xffffff, vertexColors: !!m.vertexColors, side: m.side,
      transparent: m.transparent, alphaTest: m.alphaTest, emissive: m.map ? 0x262626 : 0x000000, emissiveMap: m.map || null });
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  if (!(size.y > 0)) throw new Error('This GLB is empty.');
  const holder = new THREE.Group(), outer = new THREE.Group();
  holder.add(scene); outer.add(holder);
  let scale;
  if (s.kind === 'scene') {
    // Scenery keeps the size it was made at: the level scales each copy as it places it. Long things are laid along X.
    scale = 1;
    scene.position.set(-ctr.x, -box.min.y, -ctr.z);
    holder.rotation.y = (s.long !== false && size.z > size.x * 1.08 ? H : 0) + (turn || 0) * H;
  } else if (s.kind === 'gun') {
    const alongX = size.x > size.z;
    scale = s.fit / Math.max(size.x, size.z);
    scene.position.set(-ctr.x, -ctr.y, -ctr.z);
    holder.rotation.y = (alongX ? -H : 0) + (turn || 0) * H;
    outer.position.set(0, 0.03, s.fit * 0.32);
  } else {
    scale = s.fit / size.y;
    scene.position.set(-ctr.x, s.kind === 'fly' ? -ctr.y : -box.min.y, -ctr.z);
    holder.rotation.y = (turn || 0) * H;
  }
  holder.scale.setScalar(scale);
  custom[slot] = { scene: outer, clips: gltf.animations || [], skinned, name: name || 'model.glb', turn: turn || 0, buffer, source: source || 'device' };
  listeners.forEach((fn) => fn(slot));
}

// A scenery model ready for instancing: its meshes baked into one frame (centred, standing on y = 0) and its size.
// Returns null until the slot has a model. Shared by every copy in a level, so nothing here is disposed with a level.
export function sceneParts(slot) {
  const c = custom[slot];
  if (!c) return null;
  if (c.parts) return c.parts;
  c.scene.updateMatrixWorld(true);
  const parts = [], box = new THREE.Box3();
  c.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry.clone();
    for (const k of ['skinIndex', 'skinWeight']) if (g.attributes[k]) g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld);
    g.computeBoundingBox(); box.union(g.boundingBox);
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    const map = (src && src.map) || null;
    parts.push({ geometry: g, material: new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : (src && src.color ? src.color.clone() : 0xffffff), emissive: map ? 0x141414 : 0x000000, emissiveMap: map }) });
  });
  if (!parts.length) return null;
  const ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  for (const p of parts) { p.geometry.translate(-ctr.x, -box.min.y, -ctr.z); p.geometry.computeBoundingBox(); p.geometry.computeBoundingSphere(); }
  let tris = 0; for (const p of parts) tris += (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3;
  return (c.parts = { parts, size, tris: Math.round(tris) });
}

// Hand back the graphics memory of scenery models that the stage just built does not use. They stay loaded, and are
// sent to the graphics card again the next time a stage needs them.
export function releaseScene(keep) {
  for (const [slot, c] of Object.entries(custom)) {
    if (!c.parts || keep.has(slot)) continue;
    for (const p of c.parts.parts) { p.geometry.dispose(); if (p.material.map) p.material.map.dispose(); }
  }
}

export function clearCustom(slot) {
  delete custom[slot];
  listeners.forEach((fn) => fn(slot));
}
export const customInfo = (slot) => custom[slot] || null;

// Models that ship with the game are listed in models/index.json: { "slot": { "file": "name.glb.txt", "turn": 0 } }.
// A .txt file holds the GLB as base64 text, which every host will serve; a plain .glb works too where the host allows it.
export const shipped = {};
async function fetchModel(file) {
  const r = await fetch('models/' + file);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!/\.txt$/.test(file)) return r.arrayBuffer();
  const bin = atob((await r.text()).trim()), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8.buffer;
}
let indexP = null;
const setLoads = {};
const getIndex = () => indexP || (indexP = fetch('models/index.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
// Load one campaign's models. Asked for twice, it loads once. A model that fails leaves its stand-in in place.
export function loadSet(set, onProgress) {
  if (setLoads[set]) return setLoads[set];
  return (setLoads[set] = (async () => {
    const index = await getIndex();
    const slots = Object.keys(index).filter((k) => SLOT[k] && SLOT[k].kind !== 'scene' && (SLOT[k].set || 'west') === set && index[k] && index[k].file && !custom[k]);
    const n = await loadSlots(index, slots, onProgress);
    if (slots.some((k) => !custom[k])) delete setLoads[set];          // something did not arrive: try again the next time it is asked for
    return n;
  })());
}
async function loadSlots(index, slots, onProgress) {
  let done = 0;
  await Promise.all(slots.map(async (slot) => {
    shipped[slot] = index[slot];
    try {
      const buf = await fetchModel(index[slot].file);
      if (!custom[slot] || custom[slot].source !== 'device') await setCustom(slot, buf, index[slot].file, index[slot].turn || 0, 'shipped');
    } catch (e) { console.warn('Model ' + slot + ' did not load; using the stand-in.', e); }
    done++; if (onProgress) onProgress(done, slots.length);
  }));
  return slots.length;
}
// Scenery props are loaded by the kind of place a stage is set in (port, city, garage, metro), the first time one is played.
const areaLoads = {};
export function loadArea(area, onProgress) {
  if (!area) return Promise.resolve(0);
  if (areaLoads[area]) return areaLoads[area];
  return (areaLoads[area] = (async () => {
    const index = await getIndex();
    const slots = Object.keys(index).filter((k) => SLOT[k] && SLOT[k].kind === 'scene' && (SLOT[k].areas || []).includes(area) && index[k] && index[k].file && !custom[k]);
    const n = await loadSlots(index, slots, onProgress);
    if (slots.some((k) => !custom[k])) delete areaLoads[area];
    return n;
  })());
}
export const setLoaded = (set) => !!setLoads[set];
// Fetch a campaign's model files without building them, so the offline cache holds them before they are needed.
// Files the cache already holds are skipped; that covers scenery for places not visited yet as well.
export async function warmSet(set) {
  const index = await getIndex();
  for (const k of Object.keys(index)) {
    if (!(SLOT[k] && (SLOT[k].set || 'west') === set && index[k] && index[k].file)) continue;
    const url = 'models/' + index[k].file;
    try { if (self.caches && await caches.match(url)) continue; } catch (e) { /* no cache storage here */ }
    await fetch(url).then((r) => r.arrayBuffer()).catch(() => {});
  }
}
// The same for any other files (textures, mission pictures): fetched one at a time unless the offline cache already holds them.
export async function warmFiles(list) {
  for (const url of list) {
    try { if (self.caches && await caches.match(url)) continue; } catch (e) { /* no cache storage here */ }
    await fetch(url).then((r) => r.arrayBuffer()).catch(() => {});
  }
}
export async function restoreShipped(slot) {
  const s = shipped[slot] || (await getIndex())[slot];
  if (!s) { clearCustom(slot); return false; }
  await setCustom(slot, await fetchModel(s.file), s.file, s.turn || 0, 'shipped');
  return true;
}

function glbInst(slot) {
  const c = custom[slot];
  const obj = c.skinned && SU ? SU.clone(c.scene) : c.scene.clone(true);
  const mats = [];
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const own = (m) => { const n = m.clone(); n.userData.em = n.emissive ? n.emissive.clone() : null; mats.push(n); return n; };
    o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
  });
  const root = new THREE.Group();
  root.add(obj);
  let mixer = null; const acts = {};
  if (c.clips.length) {
    mixer = new THREE.AnimationMixer(obj);
    const find = (re) => c.clips.find((cl) => re.test(cl.name));
    acts.idle = find(/idle|stand|breath/i) || c.clips[0];
    acts.move = find(/walk|run|move|fly/i) || acts.idle;
    acts.attack = find(/attack|shoot|fire|aim/i) || null;
    acts.fall = find(/fall|death|die|dead/i) || null;
    for (const k of Object.keys(acts)) if (acts[k]) acts[k] = mixer.clipAction(acts[k]);
    acts.cur = acts.idle; acts.cur.play();
  }
  const s = SLOT[slot];
  let dead = false;
  return {
    // Play the falling clip once and hold its last frame. Returns its length in seconds, or 0 if the model has none.
    die() {
      if (!mixer || !acts.fall) return 0;
      dead = true;
      acts.fall.reset(); acts.fall.setLoop(THREE.LoopOnce, 1); acts.fall.clampWhenFinished = true; acts.fall.timeScale = 1.5; acts.fall.play();
      acts.cur.crossFadeTo(acts.fall, 0.12, false); acts.cur = acts.fall;
      return acts.fall.getClip().duration / 1.5;
    },
    root, parts: {}, custom: true, muzzle: s.kind === 'gun' ? [0, 0.04, s.fit * 0.8] : null,
    flash(v) { for (const m of mats) if (m.userData.em) m.emissive.copy(m.userData.em).addScalar(v * 0.8); },
    lift(v) { for (const m of mats) if (m.userData.em) { m.userData.em.setScalar(v); m.emissive.setScalar(v); } },       // self-lit level, for dark models in dark places
    pose(dt, o) {
      if (mixer) {
        const want = dead ? acts.cur : o.aim > 0.05 && acts.attack ? acts.attack : (o.moving ? acts.move : acts.idle);
        if (want && want !== acts.cur) { want.reset().play(); acts.cur.crossFadeTo(want, 0.2, false); acts.cur = want; }
        mixer.update(dt);
      } else if (s.kind !== 'gun') {
        obj.rotation.x = (o.aim || 0) * 0.14;            // lean in while winding up a shot
        obj.position.y = Math.sin((o.t || 0) * 5) * 0.02;
      }
    },
    dispose() {},
  };
}

export function makeModel(slot) {
  if (custom[slot]) { try { return glbInst(slot); } catch (e) { console.warn('GLB instance failed, using stand-in', e); } }
  return standinInst(slot);
}
