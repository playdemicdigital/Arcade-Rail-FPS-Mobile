// Tuning for the whole game lives here: speeds, weapons, enemies, stages, model slots.
export const SAVE_KEY = 'rivetgulch.v1';

export const CFG = {
  jog: 5.2,          // how fast the player moves along the rail, metres a second
  eye: 1.62,         // camera height
  maxHP: 6,
  firstStop: 15,     // distance to the first fight
  stopGap: 31,       // distance between fights
  tail: 7,           // walk-out after the last fight
};

// Guns. Every gun has a magazine and reloads from an endless reserve. A campaign's sidearm is free; the others are bought in the Armory.
// sfx: which sound it makes. weight: how much one shot counts towards accuracy and the streak (sprayed guns count less).
// price: cost to unlock. magStep: rounds added by each Magazine upgrade.
// shell: the spent case it throws out. kind brass | shot, len and r in metres, on fire | reload (revolvers and break-actions
// drop their empties when reloaded), delay in seconds after the shot (a pump is worked after firing).
export const WEAPONS = {
  revolver: { label: 'Six-Shooter', slot: 'revolver', price: 0, mag: 6, magStep: 1, delay: 0.23, reload: 0.8, pellets: 1, spread: 0, dmg: 1.25, kick: 1.0, assist: 1.0, sfx: 'shot',
              shell: { kind: 'brass', len: 0.03, r: 0.0058, on: 'reload' } },
  scatter:  { label: 'Scattergun',  slot: 'scattergun', price: 30000, mag: 4, magStep: 1, delay: 0.5, reload: 1.4, pellets: 8, spread: 0.05, dmg: 0.85, kick: 2.2, assist: 1.6, sfx: 'scatter', flash: 0.55, smoke: 2,
              shell: { kind: 'shot', len: 0.058, r: 0.0105, on: 'reload' } },
  rattler:  { label: 'Rattler',     slot: 'rattler', price: 75000, mag: 60, magStep: 10, delay: 0.075, reload: 2.0, pellets: 1, spread: 0.011, dmg: 0.8, kick: 0.45, assist: 1.2, sfx: 'rattler', weight: 0.34, spin: true,
              shell: { kind: 'brass', len: 0.034, r: 0.0062, on: 'fire' } },
  pistol:   { label: 'Pistol',      slot: 'pistol', price: 0, mag: 15, magStep: 3, delay: 0.15, reload: 1.0, pellets: 1, spread: 0.003, dmg: 1, kick: 0.8, assist: 1.0, sfx: 'pistol',
              shell: { kind: 'brass', len: 0.021, r: 0.0052, on: 'fire' } },
  shotgun:  { label: 'Shotgun',     slot: 'shotgun', price: 30000, mag: 6, magStep: 1, delay: 0.55, reload: 1.7, pellets: 8, spread: 0.045, dmg: 0.85, kick: 2.3, assist: 1.6, sfx: 'scatter', flash: 0.55, smoke: 2,
              shell: { kind: 'shot', len: 0.058, r: 0.0105, on: 'fire', delay: 0.24 } },
  smg:      { label: 'SMG',         slot: 'smg', price: 75000, mag: 40, magStep: 8, delay: 0.068, reload: 1.4, pellets: 1, spread: 0.011, dmg: 0.8, kick: 0.4, assist: 1.2, sfx: 'smg', weight: 0.34,
              shell: { kind: 'brass', len: 0.021, r: 0.0052, on: 'fire' } },
};

// The Armory. Upgrades are bought per gun, five levels each; cost is for the next level.
//   dmg  each level adds 20% damage        rel  each level makes reloading 15% quicker       mag  each level adds the gun's magStep rounds
// Armor is bought once for every gun: each point soaks up one hit, and they are refilled at the start of a stage.
export const SHOP = {
  levels: 5,
  ups: [
    { k: 'dmg', label: 'Damage', step: 0.2, cost: [4000, 8000, 13000, 19000, 26000] },
    { k: 'rel', label: 'Reload speed', step: 0.15, cost: [3000, 6000, 10000, 15000, 21000] },
    { k: 'mag', label: 'Magazine size', cost: [3000, 6000, 10000, 15000, 21000] },
  ],
  armor: { max: 4, cost: [8000, 16000, 26000, 40000] },
  cashCrate: { sg: 1500, gt: 2500 },        // the two kinds of cash crate, in dollars
  medkit: { max: 2, cost: 2500 },           // carried into a stage and used with the medkit button; at most max owned, and at most max used in one stage
};
export const GUN_KEYS = ['base', 'sg', 'gt'];        // order of a campaign's guns

// spheres: [x, y, z, radius, isWeakPoint]. y is measured from the feet (from the centre for the buzzard).
export const ENEMIES = {
  grunt:  { slot: 'gunslinger',   name: 'Gunslinger',   hp: 2,  bounty: 100, charge: 1.9, cool: 0.9, dmg: 1,
            spheres: [[0, 1.12, 0, 0.5], [0, 1.78, 0, 0.3, 1], [0, 0.45, 0, 0.38]], top: 2.1 },
  sniper: { slot: 'sharpshooter', name: 'Sharpshooter', hp: 2,  bounty: 200, charge: 2.6, cool: 1.3, dmg: 2,
            spheres: [[0, 1.15, 0, 0.45], [0, 1.86, 0, 0.28, 1], [0, 0.5, 0, 0.35]], top: 2.2 },
  drone:  { slot: 'buzzard',      name: 'Buzzard',      hp: 1,  bounty: 120, charge: 1.5, cool: 1.1, dmg: 1,
            spheres: [[0, 0, 0, 0.52]], top: 0.6 },
  roller: { slot: 'roller',       name: 'Fuse Roller',  hp: 2,  bounty: 150, speed: 5.0, dmg: 2,
            spheres: [[0, 0.5, 0, 0.5], [0, 1.2, 0, 0.36, 1]], top: 1.6 },
  heavy:  { slot: 'bruiser',      name: 'Bruiser',      hp: 9,  bounty: 400, charge: 2.4, cool: 1.2, dmg: 2,
            spheres: [[0, 1.35, 0, 0.82], [0, 2.3, 0, 0.34, 1], [0, 0.45, 0, 0.5]], top: 2.9 },
  boss1:  { slot: 'boilerbill',   name: 'Boiler Bill',  hp: 90, bounty: 5000, boss: true, scale: 1,
            volley: [3, 4], cannon: [2.9, 2.4], stagger: 7, gang: ['grunt', 'drone', 'roller'],
            spheres: [[0, 2.6, 0, 1.3], [0, 2.6, 1.0, 0.6, 1], [0, 3.95, 0, 0.5], [0, 0.9, 0, 0.9]], top: 5.2 },
  boss2:  { slot: 'ironbaron',    name: 'The Iron Baron', hp: 125, bounty: 9000, boss: true, scale: 1.15,
            volley: [3, 5], cannon: [2.8, 2.3], stagger: 9, gang: ['grunt', 'drone', 'roller', 'grunt', 'sniper'],
            spheres: [[0, 2.6, 0, 1.3], [0, 2.6, 1.0, 0.6, 1], [0, 3.95, 0, 0.5], [0, 0.9, 0, 0.9]], top: 5.2 },
};

// Campaigns. Each has its own guns, props and cast: the same seven enemy behaviours, dressed differently.
// A cast entry overrides fields of the behaviour in ENEMIES. human: falls over when beaten, where robots burst into scrap.
// Boss extras: hover (flying height), stand (distance), sway (side-to-side travel), yawBias (turned side-on), drive (a vehicle: nose leads),
// throwY / muzzleY (where its attacks come from), proj (what it lobs), smokeY (smokestack height, null for none).
export const SETS = {
  west: {
    label: 'Rivet Gulch', sub: 'Wild west', head: 'Wanted', hp: 'Oil can', music: 'west',
    weapons: { base: 'revolver', sg: 'scatter', gt: 'rattler' }, props: { tnt: 'tnt', crate: 'crate' },
    cast: {
      grunt: { slot: 'gunslinger', name: 'Gunslinger' }, sniper: { slot: 'sharpshooter', name: 'Sharpshooter' }, drone: { slot: 'buzzard', name: 'Buzzard' },
      roller: { slot: 'roller', name: 'Fuse Roller' }, heavy: { slot: 'bruiser', name: 'Bruiser' },
      boss1: { slot: 'boilerbill', name: 'Boiler Bill' }, boss2: { slot: 'ironbaron', name: 'The Iron Baron' },
    },
  },
  modern: {
    label: 'Harbor City', sub: 'Modern', head: 'Target', hp: 'Medkit', music: 'modern',
    weapons: { base: 'pistol', sg: 'shotgun', gt: 'smg' }, props: { tnt: 'fuelbarrel', crate: 'medcrate' },
    cast: {
      grunt:  { slot: 'gunman', name: 'Gunman', human: true, spheres: [[0, 1.05, 0, 0.46], [0, 1.62, 0, 0.27, 1], [0, 0.42, 0, 0.36]], top: 1.9 },
      sniper: { slot: 'marksman', name: 'Marksman', human: true, spheres: [[0, 1.05, 0, 0.46], [0, 1.62, 0, 0.27, 1], [0, 0.42, 0, 0.36]], top: 1.9 },
      drone:  { slot: 'quadcopter', name: 'Attack drone', spheres: [[0, 0, 0, 0.55]], top: 0.5 },
      roller: { slot: 'bombrover', name: 'Bomb rover', spheres: [[0, 0.38, 0, 0.52], [0, 0.78, 0, 0.3, 1]], top: 0.95, sparkY: 0.9 },
      heavy:  { slot: 'juggernaut', name: 'Juggernaut', human: true, lift: 0.3, spheres: [[0, 1.25, 0, 0.7], [0, 1.98, 0, 0.3, 1], [0, 0.45, 0, 0.46]], top: 2.35 },
      boss1:  { slot: 'guntruck', name: 'The War Wagon', scale: 1, drive: true, yawBias: Math.PI / 2, stand: 13.5, sway: 4.4, throwY: 2.5, muzzleY: 2.4, smokeY: null, proj: 'grenade',
                spheres: [[-1.7, 1.15, 0, 1.1], [1.5, 1.15, 0, 1.1], [-0.1, 1.15, 0, 1.1], [-0.3, 2.45, 0, 0.62, 1]], top: 2.9,
                lights: [[-2.42, 1.05, 0.8], [-2.42, 1.05, -0.8]], lift: 0.42 },
      boss2:  { slot: 'gunship', name: 'Black Kite', scale: 1, hover: 5.6, stand: 20, sway: 5.5, yawBias: 0.6, throwY: -0.7, muzzleY: -0.8, smokeY: null, proj: 'rocket', lookY: 3.2,
                gang: ['grunt', 'drone', 'grunt', 'sniper'], spheres: [[0, 0, 0, 1.45], [0, -0.15, 2.5, 0.95, 1], [0, 0.3, -3.0, 0.9]], top: 1.7, lift: 0.3 },
    },
  },
};
export const SET_ORDER = ['west', 'modern'];

// Look of each stage. kind picks the scenery generator. torch: a dark stage, where the gun's flashlight is switched on.
export const THEMES = {
  townSunset: { kind: 'town', skyTex: 'sunset', sky: ['#2b2a5c', '#d8576b', '#ffb347'], fog: ['#f0985e', 30, 150],
                hemi: ['#ffc79a', '#6a3b3b', 1.7], sun: ['#ffd2a0', 2.4, [-0.75, 0.42, 0.5]], orb: ['#fff1c9', [-0.72, 0.2, -0.66], 70],
                ground: '#c98b5a', lit: 0, mesa: '#7a3550' },
  townDusk:   { kind: 'town', skyTex: 'dusk', sky: ['#11112e', '#5b2a6e', '#ff7a59'], fog: ['#7a3f66', 20, 120],
                hemi: ['#a98bd6', '#3a2638', 1.25], sun: ['#ff9c6b', 1.3, [0.7, 0.3, 0.6]], orb: ['#ffd0a8', [0.7, 0.1, -0.7], 55],
                ground: '#8f5f5a', lit: 1, mesa: '#3a1f4a' },
  mine:       { kind: 'mine', sky: ['#050303', '#050303', '#050303'], fog: ['#0b0706', 5, 44],
                hemi: ['#6a5140', '#1a1210', 0.6], lamp: ['#ffb566', 26, 36], torch: 1, ground: '#6a4d3a', rock: ['#5b4334', '#6d5140', '#4a362b'], crystal: 0 },
  mineDeep:   { kind: 'mine', sky: ['#04070a', '#04070a', '#04070a'], fog: ['#06090c', 5, 44],
                hemi: ['#3f7381', '#2a0f08', 0.7], lamp: ['#ffc98a', 26, 36], torch: 1, ground: '#4a4650', rock: ['#3d4450', '#4a505e', '#2f3540'], crystal: 1 },
  canyonNight:{ kind: 'canyon', skyTex: 'night', sky: ['#060a22', '#1b2552', '#42529a'], fog: ['#1c2656', 25, 135],
                hemi: ['#93a8ff', '#2a1f33', 1.15], sun: ['#b9c8ff', 1.6, [0.5, 0.6, 0.4]], orb: ['#eef2ff', [0.45, 0.42, -0.78], 34],
                ground: '#a48a78', rock: ['#8a5a4e', '#9c6a55', '#6f4640'], stars: 1, mesa: '#141a40', depot: 0, torch: 1 },
  depotDawn:  { kind: 'canyon', skyTex: 'dawn', sky: ['#2a1238', '#c43d4b', '#ffbf69'], fog: ['#c9594e', 25, 140],
                hemi: ['#ff9f80', '#40222a', 1.4], sun: ['#ffc08a', 2.0, [-0.6, 0.35, 0.6]], orb: ['#ffe9b8', [-0.55, 0.12, -0.82], 80],
                ground: '#a56a5a', rock: ['#8f4a45', '#a55a4a', '#70353a'], mesa: '#5a1f3a', depot: 1 },
  // Harbor City
  portDusk:   { kind: 'port', skyTex: 'sunset', sky: ['#1e2a4d', '#c9655f', '#ffb074'], fog: ['#b9756a', 30, 160],
                hemi: ['#ffc4a6', '#3a3f4c', 1.55], sun: ['#ffc79a', 2.1, [-0.7, 0.38, 0.5]], orb: ['#ffe8c4', [-0.7, 0.13, -0.7], 70],
                ground: '#8c8c90', lit: 1, mesa: '#2a2f48', towers: 1 },
  cityNight:  { kind: 'city', skyTex: 'city', sky: ['#05060f', '#131a3c', '#3b3160'], fog: ['#161c38', 22, 125],
                hemi: ['#93a4dc', '#2c2c3a', 1.15], sun: ['#a6b6ff', 1.0, [0.5, 0.6, 0.4]], orb: ['#eef2ff', [0.42, 0.5, -0.76], 26],
                ground: '#5c5d66', lit: 1, stars: 1, mesa: '#0c0f22', towers: 1, torch: 1 },
  garage:     { kind: 'indoor', sky: ['#0a0b0e', '#0a0b0e', '#0a0b0e'], fog: ['#0c0e12', 8, 62],
                hemi: ['#aab4c2', '#2a2d33', 1.05], lamp: ['#fff0d2', 16, 34], ground: '#74777c', wall: ['#7e838b', '#70757d', '#8a8f96'], style: 'garage', stripe: '#e0b02a', torch: 1 },
  metro:      { kind: 'indoor', sky: ['#07080c', '#07080c', '#07080c'], fog: ['#080a0f', 6, 56],
                hemi: ['#8ea2c2', '#1c1e24', 0.95], lamp: ['#eaf2ff', 16, 34], ground: '#5a5d64', wall: ['#c9c4b4', '#bdb8a8', '#d3cebe'], style: 'metro', stripe: '#2f7fb8', torch: 1 },
  portNight:  { kind: 'port', skyTex: 'night', sky: ['#04060f', '#0f1a34', '#2c3c5e'], fog: ['#101b32', 25, 135],
                hemi: ['#8ea4d6', '#20252f', 1.05], sun: ['#aebcff', 1.3, [0.5, 0.6, 0.4]], orb: ['#eef2ff', [0.45, 0.42, -0.78], 30],
                ground: '#6c6e75', lit: 1, stars: 1, mesa: '#0b1020', towers: 1, torch: 1 },
  // The helicopter mission: flown over the rooftops. eye: how high above the roofs the helicopter flies; drop: how far below them the streets are.
  skyNight:   { kind: 'heli', amb: 'city', skyTex: 'city', sky: ['#05060f', '#141b3e', '#40356a'], fog: ['#171d3a', 45, 260],
                hemi: ['#9db0e8', '#30303e', 1.3], sun: ['#a6b6ff', 1.15, [0.5, 0.6, 0.4]], orb: ['#eef2ff', [0.42, 0.5, -0.76], 26],
                ground: '#55565f', lit: 1, stars: 1, mesa: '#0c0f22', towers: 1, torch: 1, eye: 7, drop: 17 },
  portDawn:   { kind: 'port', skyTex: 'dawn', sky: ['#1f2233', '#8a5a6a', '#ffc48a'], fog: ['#a8767a', 28, 150],
                hemi: ['#ffc0a0', '#3a3040', 1.4], sun: ['#ffcf9a', 1.9, [-0.6, 0.33, 0.6]], orb: ['#ffecc0', [-0.55, 0.1, -0.82], 80],
                ground: '#8a8587', lit: 1, mesa: '#3a2a44', towers: 1 },
};

// Stages. Each stop is one fight.
//   w     waves, cleared in order: g gunslinger, d buzzard, s sharpshooter, r fuse roller, h bruiser
//   pre   what you pass on the walk in: c tin cans to shoot, d buzzards that chase you
//   items tnt barrel, hp oil can (health), sg small cash crate, gt big cash crate
//   turns bend of the path, in degrees, one per 22 m
//   chargeMul stretches every robot's wind-up; maxChargers is how many may wind up at once; breather is the pause after any robot fires
export const LEVELS = [
  { set: 'west', face: 'gunslinger', name: 'Main Street', breather: 0.7, outlaw: 'The Tin Pan Gang', theme: 'townSunset', seed: 11, chargeMul: 1.2, maxChargers: 2,
    turns: [0, 12, -18, 10, -8, 14, -10],
    stops: [
      { pre: 'c3', w: ['g2', 'g2'] },
      { pre: 'c3', w: ['g3', 'g2 d1'], items: ['tnt'] },
      { pre: 'c2 d2', w: ['d3', 'g3 d1'], items: ['hp'] },
      { pre: 'c3', w: ['g3', 'g3 d2', 'g2 r1'], items: ['tnt', 'sg'] },
    ] },
  { set: 'west', face: 'sharpshooter', name: 'Rooftop Row', breather: 0.45, outlaw: 'The Shingle Sisters', theme: 'townDusk', seed: 23, chargeMul: 1.05, maxChargers: 2,
    turns: [0, -16, 22, -12, 18, -20, 10, -8],
    stops: [
      { pre: 'c3', w: ['g3', 's1 g2'] },
      { pre: 'c2 d2', w: ['r2', 'g3 s1'], items: ['tnt'] },
      { pre: 'c3', w: ['d4', 'g2 r2', 's2'], items: ['hp'] },
      { pre: 'd2', w: ['s2 g2', 'g4 d2'], items: ['gt'] },
      { pre: 'c4', w: ['r3', 's2 g3', 'g3 d3'], items: ['tnt', 'hp'] },
    ] },
  { set: 'west', face: 'boilerbill', name: 'Copperhead Mine', breather: 0.35, outlaw: 'Boiler Bill', theme: 'mine', seed: 37, chargeMul: 0.95, maxChargers: 2,
    turns: [0, 14, -22, 16, -12, 20, -14, 8],
    stops: [
      { pre: 'c2', w: ['g3', 'h1'], items: ['sg'] },
      { pre: 'd2', w: ['r3', 'g3 d2'], items: ['tnt'] },
      { pre: 'c3', w: ['h1 g2', 'd4'], items: ['hp'] },
      { pre: 'c2', w: ['g3 s1', 'h1 r2'], items: ['tnt', 'gt'] },
      { pre: '', boss: 'boss1', items: ['hp', 'sg'] },
    ] },
  { set: 'west', face: 'bruiser', name: 'The Deep Shaft', breather: 0.3, outlaw: 'The Lamplighters', theme: 'mineDeep', seed: 41, chargeMul: 0.9, maxChargers: 3,
    turns: [0, -18, 14, 20, -24, 12, -10, 16],
    stops: [
      { pre: 'c3', w: ['g4', 'd3 r2'] },
      { pre: 'd3', w: ['h1 s1', 'g3 r2'], items: ['tnt', 'sg'] },
      { pre: 'c3', w: ['s2 d3', 'h1 g3'], items: ['hp'] },
      { pre: 'c2 d2', w: ['r4', 'h2'], items: ['tnt', 'gt'] },
      { pre: 'c4', w: ['g4 s2', 'd4 r2', 'h1 g2 s1'], items: ['hp', 'tnt'] },
    ] },
  { set: 'west', face: 'buzzard', name: "Dead Man's Pass", breather: 0.25, outlaw: 'The Buzzard Flock', theme: 'canyonNight', seed: 53, chargeMul: 0.85, maxChargers: 3,
    turns: [0, 20, -14, -18, 24, -10, 16, -20, 12],
    stops: [
      { pre: 'c3 d2', w: ['g4', 's2 d2'] },
      { pre: 'c2', w: ['r4', 'g3 h1'], items: ['tnt', 'sg'] },
      { pre: 'd3', w: ['d5', 's2 g3'], items: ['hp'] },
      { pre: 'c3', w: ['h1 r3', 'g4 d3'], items: ['tnt', 'gt'] },
      { pre: 'd3', w: ['s3 g2', 'h2'], items: ['hp'] },
      { pre: 'c4', w: ['g4 r2', 'd4 s2', 'h1 g3 r2'], items: ['tnt', 'sg', 'hp'] },
    ] },
  { set: 'west', face: 'ironbaron', name: 'The Iron Depot', breather: 0.2, outlaw: 'The Iron Baron', theme: 'depotDawn', seed: 67, chargeMul: 0.8, maxChargers: 3,
    turns: [0, -12, 18, -16, 10, 14, -18, 8],
    stops: [
      { pre: 'c3', w: ['g4 s1', 'r3 d3'], items: ['sg'] },
      { pre: 'd3', w: ['h1 g3', 's2 r3'], items: ['tnt', 'hp'] },
      { pre: 'c3', w: ['d5 g2', 'h2'], items: ['gt'] },
      { pre: 'c2 d2', w: ['s3 g3', 'r4 h1'], items: ['tnt', 'hp'] },
      { pre: '', boss: 'boss2', items: ['hp', 'gt', 'sg'] },
    ] },

  // ---- Harbor City: g gunman, d attack drone, s marksman, r bomb rover, h juggernaut ----
  { set: 'modern', face: 'gunman', name: 'Pier 9', breather: 0.7, outlaw: 'The Viper Cell', theme: 'portDusk', seed: 71, chargeMul: 1.2, maxChargers: 2,
    turns: [0, 10, -16, 12, -10, 14, -8],
    stops: [
      { pre: 'c3', w: ['g2', 'g3'] },
      { pre: 'c3', w: ['g3', 'g2 d2'], items: ['tnt'] },
      { pre: 'c2 d2', w: ['d3', 'g3 d2'], items: ['hp'] },
      { pre: 'c3', w: ['g3', 'g3 d2', 'g3 r1'], items: ['tnt', 'gt'] },
    ] },
  { set: 'modern', face: 'marksman', name: 'Downtown', breather: 0.45, outlaw: 'The Rooftop Crew', theme: 'cityNight', seed: 83, chargeMul: 1.05, maxChargers: 2,
    turns: [0, -14, 20, -12, 16, -18, 10, -8],
    stops: [
      { pre: 'c3', w: ['g3', 's1 g2'] },
      { pre: 'c2 d2', w: ['r2', 'g3 s1'], items: ['tnt'] },
      { pre: 'c3', w: ['d4', 'g3 r2', 's2'], items: ['hp'] },
      { pre: 'd2', w: ['s2 g2', 'g4 d2'], items: ['sg'] },
      { pre: 'c4', w: ['r3', 's2 g3', 'g3 d3'], items: ['tnt', 'hp'] },
    ] },
  { set: 'modern', face: 'guntruck', name: 'Parking Level B2', breather: 0.35, outlaw: 'The War Wagon', theme: 'garage', seed: 97, chargeMul: 0.95, maxChargers: 2,
    turns: [0, 16, -20, 14, -12, 18, -14, 8],
    stops: [
      { pre: 'c2', w: ['g3', 'h1'], items: ['gt'] },
      { pre: 'd2', w: ['r3', 'g3 d2'], items: ['tnt'] },
      { pre: 'c3', w: ['h1 g2', 'd4'], items: ['hp'] },
      { pre: 'c2', w: ['g3 s1', 'h1 r2'], items: ['tnt', 'sg'] },
      { pre: '', boss: 'boss1', items: ['hp', 'gt'] },
    ] },
  { set: 'modern', face: 'juggernaut', name: 'Metro Line 4', breather: 0.3, outlaw: 'The Tunnel Rats', theme: 'metro', seed: 101, chargeMul: 0.9, maxChargers: 3,
    turns: [0, -16, 12, 18, -22, 12, -10, 14],
    stops: [
      { pre: 'c3', w: ['g4', 'd3 r2'] },
      { pre: 'd3', w: ['h1 s1', 'g3 r2'], items: ['tnt', 'sg'] },
      { pre: 'c3', w: ['s2 d3', 'h1 g3'], items: ['hp'] },
      { pre: 'c2 d2', w: ['r4', 'h2'], items: ['tnt', 'gt'] },
      { pre: 'c4', w: ['g4 s2', 'd4 r2', 'h1 g2 s1'], items: ['hp', 'tnt'] },
    ] },
  { set: 'modern', face: 'quadcopter', name: 'Container Yard', breather: 0.25, outlaw: 'The Drone Swarm', theme: 'portNight', seed: 113, chargeMul: 0.85, maxChargers: 3,
    turns: [0, 18, -14, -16, 22, -10, 14, -18, 12],
    stops: [
      { pre: 'c3 d2', w: ['g4', 's2 d2'] },
      { pre: 'c2', w: ['r4', 'g3 h1'], items: ['tnt', 'sg'] },
      { pre: 'd3', w: ['d5', 's2 g3'], items: ['hp'] },
      { pre: 'c3', w: ['h1 r3', 'g4 d3'], items: ['tnt', 'gt'] },
      { pre: 'd3', w: ['s3 g2', 'h2'], items: ['hp'] },
      { pre: 'c4', w: ['g4 r2', 'd4 s2', 'h1 g3 r2'], items: ['tnt', 'sg', 'hp'] },
    ] },
  { set: 'modern', face: 'gunship', name: 'Breakwater', breather: 0.2, outlaw: 'Black Kite', theme: 'portDawn', seed: 127, chargeMul: 0.8, maxChargers: 3,
    turns: [0, -12, 16, -14, 10, 12, -16, 8],
    stops: [
      { pre: 'c3', w: ['g4 s1', 'r3 d3'], items: ['sg'] },
      { pre: 'd3', w: ['h1 g3', 's2 r3'], items: ['tnt', 'hp'] },
      { pre: 'c3', w: ['d5 g2', 'h2'], items: ['gt'] },
      { pre: 'c2 d2', w: ['s3 g3', 'r4 h1'], items: ['tnt', 'hp'] },
      { pre: '', boss: 'boss2', items: ['hp', 'gt', 'sg'] },
    ] },
  // Flown, not walked: you ride a helicopter over the rooftops and fire down on them. No bomb rovers up here.
  { set: 'modern', face: 'marksman', name: 'Skyline', breather: 0.3, outlaw: 'The Rooftop Cell', theme: 'skyNight', seed: 139, chargeMul: 0.9, maxChargers: 3,
    turns: [0, 8, -10, 6, -9, 10, -6, 8],
    stops: [
      { pre: 'c2', w: ['g3', 'g3 s1'] },
      { pre: 'd2', w: ['g3 d2', 's2 g3'], items: ['tnt'] },
      { pre: 'c3', w: ['d4', 'g4 s1', 'h1 g2'], items: ['hp'] },
      { pre: 'd3', w: ['s2 g3', 'g4 d3'], items: ['tnt', 'gt'] },
      { pre: 'c2 d2', w: ['h1 g3', 'd5 s1', 'h1 s2 g3'], items: ['hp', 'sg'] },
    ] },
];
// Position of a stage inside its own campaign, from 0.
export const stageNo = (idx) => LEVELS.slice(0, idx).filter((l) => l.set === LEVELS[idx].set).length;

// Model slots. Each one shows a built-in stand-in until a GLB is loaded into it.
// fit: target height in metres (length for guns). kind: char stands on the ground, fly is centred, gun is held, prop sits on the ground.
const STYLE = 'Stylized low-poly game model, chunky shapes, hand-painted flat colors, rusty wild-west robot, single object on a plain background';
const STYLE_M = 'Stylized low-poly game model, chunky shapes, hand-painted flat colors, modern military action game, matte materials, single object on a plain background';
const STYLE_R = 'Realistic video game prop, photorealistic materials and textures, natural wear and dirt, accurate real-world proportions, one single isolated object, even neutral lighting.';
export const SLOTS = [
  { id: 'gunslinger', label: 'Gunslinger', role: 'Common outlaw', kind: 'char', fit: 2.05,
    prompt: `Robot cowboy outlaw, full body, standing A-pose, facing front. Tin-can torso painted rust orange, red bandana over the mouth, brown cowboy hat, one glowing amber visor, small pistol in the right hand. ${STYLE}.` },
  { id: 'sharpshooter', label: 'Sharpshooter', role: 'Sniper on the rooftops', kind: 'char', fit: 2.15,
    prompt: `Tall thin robot sniper, full body, standing A-pose, facing front. Long dark navy duster coat, wide flat black hat, one red scope eye, long brass rifle. ${STYLE}.` },
  { id: 'buzzard', label: 'Buzzard', role: 'Flying drone', kind: 'fly', fit: 0.85,
    prompt: `Small flying robot vulture drone with one rotor on top, stubby metal wings, a single red eye, a short gun barrel for a beak and a tiny red bandana. Dark iron body with brass trim. ${STYLE}.` },
  { id: 'roller', label: 'Fuse Roller', role: 'Rolls at you and explodes', kind: 'char', fit: 1.55,
    prompt: `One-wheeled robot on a big iron wheel, small rusty body, single glowing eye, a bundle of red dynamite sticks strapped to its back with a lit fuse. ${STYLE}.` },
  { id: 'bruiser', label: 'Bruiser', role: 'Heavy with a gatling arm', kind: 'char', fit: 2.75,
    prompt: `Huge heavy robot outlaw, full body, standing A-pose, facing front. Round boiler belly with a glowing furnace grill, short legs, thick arms, gatling gun for a right arm, small head with a stovepipe hat. Dark iron and brass. ${STYLE}.` },
  { id: 'boilerbill', label: 'Boiler Bill', role: 'Boss of the mine', kind: 'char', fit: 5.2,
    prompt: `Giant steam-engine robot boss, full body, standing, facing front. Red locomotive boiler for a torso with a round glowing furnace door in the chest, brass cowcatcher skirt, cannon for a left arm, tall black top hat like a smokestack, brass moustache. ${STYLE}.` },
  { id: 'ironbaron', label: 'The Iron Baron', role: 'Final boss', kind: 'char', fit: 5.9,
    prompt: `Giant armored railroad-baron robot boss, full body, standing, facing front. Black steel boiler torso with gold trim and a round glowing furnace door in the chest, twin shoulder cannons, three smokestacks like a crown, purple cape. ${STYLE}.` },
  { id: 'revolver', label: 'Six-Shooter', role: 'Your starting gun', kind: 'gun', fit: 0.5,
    prompt: `Old west six-shooter revolver, polished steel with a walnut grip, long barrel, side view. ${STYLE}.` },
  { id: 'scattergun', label: 'Scattergun', role: 'Armory: wide blast', kind: 'gun', fit: 0.95,
    prompt: `Short double-barrel coach shotgun, blued steel barrels, wooden stock with brass tacks, side view. ${STYLE}.` },
  { id: 'rattler', label: 'Rattler', role: 'Armory: rapid fire', kind: 'gun', fit: 0.9,
    prompt: `Hand-held gatling gun with six brass barrels, drum magazine underneath and a wooden handle, side view. ${STYLE}.` },
  { id: 'tnt', label: 'TNT barrel', role: 'Shoot it to blast robots', kind: 'prop', fit: 1.0,
    prompt: `Red wooden barrel with iron bands and TNT painted in white on the side, a short fuse on top. ${STYLE}.` },
  { id: 'crate', label: 'Supply crate', role: 'Holds health or cash', kind: 'prop', fit: 0.75,
    prompt: `Small wooden supply crate with iron corners and a rope handle, a brass star badge on the front. ${STYLE}.` },

  // Harbor City. standin names the built-in model used if the GLB cannot load.
  { id: 'gunman', set: 'modern', standin: 'gunslinger', label: 'Gunman', role: 'Common enemy', kind: 'char', fit: 1.85,
    prompt: `Masked mercenary gunman, full body, standing A-pose, facing front. Black balaclava, olive tactical vest over a grey hoodie, cargo trousers, combat boots, red armband, assault rifle slung across the chest. ${STYLE_M}.` },
  { id: 'marksman', set: 'modern', standin: 'sharpshooter', label: 'Marksman', role: 'Sniper on the high ground', kind: 'char', fit: 1.85,
    prompt: `Masked mercenary sniper, full body, standing A-pose, facing front. Hooded dark green camouflage cloak, black face mask with goggles, long scoped rifle slung across the chest. ${STYLE_M}.` },
  { id: 'quadcopter', set: 'modern', standin: 'buzzard', label: 'Attack drone', role: 'Flying drone', kind: 'fly', fit: 0.62,
    prompt: `Military quadcopter attack drone, matte dark grey, four rotors, short gun barrel and a glowing red camera eye underneath, yellow hazard stripe. ${STYLE_M}.` },
  { id: 'bombrover', set: 'modern', standin: 'roller', label: 'Bomb rover', role: 'Drives at you and explodes', kind: 'char', fit: 0.85,
    prompt: `Small remote-controlled bomb rover, low dark chassis on four chunky rubber wheels, antenna, blinking red light, bundles of explosives with coloured wires on top. ${STYLE_M}.` },
  { id: 'juggernaut', set: 'modern', standin: 'bruiser', label: 'Juggernaut', role: 'Heavy in blast armor', kind: 'char', fit: 2.25,
    prompt: `Heavily armored mercenary in a bulky black bomb-disposal suit, full body, standing A-pose, facing front. Ballistic helmet with dark visor, red stripe on the chest plate, light machine gun slung across the chest. ${STYLE_M}.` },
  { id: 'guntruck', set: 'modern', standin: 'boilerbill', label: 'The War Wagon', role: 'Boss of the garage', kind: 'char', fit: 2.7,
    prompt: `Armored pickup truck, matte black with welded rusty steel plates, bull bar, armored windows, heavy machine gun turret with a gun shield in the cargo bed, side view. ${STYLE_M}.` },
  { id: 'gunship', set: 'modern', standin: 'ironbaron', label: 'Black Kite', role: 'Final boss', kind: 'fly', fit: 3.0,
    prompt: `Black attack helicopter gunship in flight, tinted cockpit glass, stub wings with rocket pods, chin-mounted minigun, main rotor and tail rotor, red stripe on the tail. ${STYLE_M}.` },
  { id: 'pistol', set: 'modern', standin: 'revolver', label: 'Pistol', role: 'Your starting gun', kind: 'gun', fit: 0.42,
    prompt: `Modern semi-automatic 9mm pistol, matte black polymer frame, squared steel slide, textured grip, no markings, side view. ${STYLE_M}.` },
  { id: 'shotgun', set: 'modern', standin: 'scattergun', label: 'Shotgun', role: 'Armory: wide blast', kind: 'gun', fit: 0.95,
    prompt: `Modern tactical pump-action shotgun, matte black, pistol grip, ribbed pump forend, short stock, no markings, side view. ${STYLE_M}.` },
  { id: 'smg', set: 'modern', standin: 'rattler', label: 'SMG', role: 'Armory: rapid fire', kind: 'gun', fit: 0.7,
    prompt: `Compact modern submachine gun, matte black, short barrel, straight magazine, folding stock, small red-dot sight, no markings, side view. ${STYLE_M}.` },
  { id: 'fuelbarrel', set: 'modern', standin: 'tnt', label: 'Fuel drum', role: 'Shoot it to blast enemies', kind: 'prop', fit: 1.0,
    prompt: `Red steel fuel drum with a yellow flammable hazard stripe and a black cap, slightly dented. ${STYLE_M}.` },
  { id: 'medcrate', set: 'modern', standin: 'crate', label: 'Supply crate', role: 'Holds health or cash', kind: 'prop', fit: 0.7,
    prompt: `Military olive-green supply crate with metal latches, rope handles and a white medical cross on the front. ${STYLE_M}.` },
  // Harbor City scenery. kind 'scene': placed many times over by the level builder, which scales and tints each copy.
  // areas: which kinds of place use it (they are loaded with the first stage set there). front: has a face that is turned to the player.
  { id: 'p_car1', set: 'modern', kind: 'scene', label: 'Sedan', role: 'Parked car', areas: ['city', 'garage', 'roof'],
    prompt: `A modern four-door sedan car, plain glossy white paint, dark tinted windows, black tyres with silver wheels, no badges or number plates, parked, doors closed. ${STYLE_R}` },
  { id: 'p_car2', set: 'modern', kind: 'scene', label: 'Hatchback', role: 'Parked car', areas: ['city', 'garage', 'roof'],
    prompt: `A compact five-door hatchback city car, plain glossy white paint, dark tinted windows, black tyres with silver wheels, no badges or number plates, parked, doors closed. ${STYLE_R}` },
  { id: 'p_car3', set: 'modern', kind: 'scene', label: 'SUV', role: 'Parked car', areas: ['city', 'garage', 'roof'],
    prompt: `A modern mid-size SUV, plain glossy white paint, dark tinted windows, black roof rails, black tyres with silver wheels, no badges or number plates, parked, doors closed. ${STYLE_R}` },
  { id: 'p_car4', set: 'modern', kind: 'scene', label: 'Van', role: 'Parked car', areas: ['city', 'garage', 'roof'],
    prompt: `A delivery panel van with no side windows, plain white paint, black bumpers, black tyres with steel wheels, no lettering, no badges, parked, doors closed. ${STYLE_R}` },
  { id: 'p_drum1', set: 'modern', kind: 'scene', label: 'Oil drum', role: 'Drum', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `A 200 litre steel oil drum, plain light grey paint, two rolled ribs around the body, flat lid with two bungs, lightly scuffed. ${STYLE_R}` },
  { id: 'p_drum2', set: 'modern', kind: 'scene', label: 'Rusty oil drum', role: 'Drum', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `An old 200 litre steel oil drum, light grey paint with rust patches, streaks and dents, a faded diamond hazard sticker, flat lid. ${STYLE_R}` },
  { id: 'p_drum3', set: 'modern', kind: 'scene', label: 'Plastic barrel', role: 'Drum', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `A 200 litre plastic chemical barrel, light grey, moulded ribs, a black screw ring lid, scratched and dusty. ${STYLE_R}` },
  { id: 'p_crate1', set: 'modern', kind: 'scene', label: 'Wooden crate', role: 'Crate', areas: ['port', 'garage', 'metro', 'roof'],
    prompt: `A cube-shaped wooden shipping crate, pine planks with reinforcing battens on every face, nails, stencilled arrows, weathered. ${STYLE_R}` },
  { id: 'p_crate2', set: 'modern', kind: 'scene', label: 'Military crate', role: 'Crate', areas: ['port', 'garage', 'metro', 'roof'],
    prompt: `A rectangular olive green military supply crate, steel latches, rope handles on the ends, stencilled white numbers, scuffed paint. ${STYLE_R}` },
  { id: 'p_crate3', set: 'modern', kind: 'scene', label: 'Flight case', role: 'Crate', areas: ['port', 'garage', 'metro', 'roof'],
    prompt: `A black hard plastic equipment flight case, aluminium edges, steel ball corners, butterfly latches, a carry handle, scratched. ${STYLE_R}` },
  { id: 'p_crate4', set: 'modern', kind: 'scene', label: 'Cardboard box', role: 'Crate', areas: ['port', 'garage', 'metro', 'roof'],
    prompt: `A large cardboard shipping box, sealed with brown packing tape, a blank white shipping label, slightly crushed corners. ${STYLE_R}` },
  { id: 'p_jersey1', set: 'modern', kind: 'scene', label: 'Concrete barrier', role: 'Road barrier', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `One straight segment of a concrete jersey highway barrier, grey weathered concrete, chipped edges, a faded yellow reflector strip along the side. ${STYLE_R}` },
  { id: 'p_jersey2', set: 'modern', kind: 'scene', label: 'Striped barrier', role: 'Road barrier', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `One straight segment of a concrete jersey barrier painted with black and yellow diagonal hazard stripes, stained and chipped. ${STYLE_R}` },
  { id: 'p_jersey3', set: 'modern', kind: 'scene', label: 'Plastic barrier', role: 'Road barrier', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `One segment of an orange plastic water-filled traffic barrier, sun-faded, with a white reflective band, scuffed. ${STYLE_R}` },
  { id: 'p_cone', set: 'modern', kind: 'scene', label: 'Traffic cone', role: 'Street clutter', areas: ['city', 'garage'],
    prompt: `An orange traffic cone with two white reflective bands and a square black rubber base, scuffed and dirty. ${STYLE_R}` },
  { id: 'p_dump1', set: 'modern', kind: 'scene', label: 'Green dumpster', role: 'Dumpster', areas: ['city', 'garage'],
    prompt: `A green steel commercial dumpster skip, closed black plastic lids, lifting pockets on the sides, four small caster wheels, rust and grime. ${STYLE_R}` },
  { id: 'p_dump2', set: 'modern', kind: 'scene', label: 'Blue dumpster', role: 'Dumpster', areas: ['city', 'garage'],
    prompt: `A blue steel commercial dumpster with one lid open and black rubbish bags piled inside, dented sides, four small caster wheels, grime. ${STYLE_R}` },
  { id: 'p_cont1', set: 'modern', kind: 'scene', label: 'Shipping container', role: 'Container stacks', areas: ['port'],
    prompt: `A 20 foot ISO shipping container, corrugated steel walls, plain white paint, closed double doors with locking bars at one end, corner castings, light rust streaks, no markings. ${STYLE_R}` },
  { id: 'p_cont2', set: 'modern', kind: 'scene', label: 'Weathered container', role: 'Container stacks', areas: ['port'],
    prompt: `A 20 foot ISO shipping container, corrugated steel walls, plain light grey paint, heavily weathered with rust patches, scrapes and dents, closed double doors at one end, no markings. ${STYLE_R}` },
  { id: 'p_reel', set: 'modern', kind: 'scene', label: 'Cable reel', role: 'Tall cover on the docks', areas: ['port'],
    prompt: `A large wooden industrial cable drum spool standing upright on its round rims, partly wound with thick black cable, weathered planks, steel bolts around the centre hole. ${STYLE_R}` },
  { id: 'p_pallet1', set: 'modern', kind: 'scene', label: 'Pallet of boxes', role: 'Loaded pallet', areas: ['port'],
    prompt: `A wooden pallet stacked with cardboard boxes, wrapped in clear plastic shrink film and held with black straps. ${STYLE_R}` },
  { id: 'p_pallet2', set: 'modern', kind: 'scene', label: 'Pallet of sacks', role: 'Loaded pallet', areas: ['port'],
    prompt: `A wooden pallet stacked with grey paper cement sacks in neat layers, one sack torn, dusty. ${STYLE_R}` },
  { id: 'p_forklift', set: 'modern', kind: 'scene', label: 'Forklift', role: 'Yard clutter', areas: ['port'],
    prompt: `A yellow warehouse forklift truck, black mast with the forks lowered, overhead guard cage, black seat, worn paint, no markings. ${STYLE_R}` },
  { id: 'p_rack1', set: 'modern', kind: 'scene', label: 'Pallet rack', role: 'Storage rack', areas: ['garage', 'metro'], front: true,
    prompt: `An industrial steel pallet rack shelving unit, blue uprights and orange beams, three levels loaded with cardboard boxes and plastic crates. ${STYLE_R}` },
  { id: 'p_rack2', set: 'modern', kind: 'scene', label: 'Tool shelves', role: 'Storage rack', areas: ['garage', 'metro'], front: true,
    prompt: `A grey steel storage shelving unit, three shelves loaded with tool boxes, paint cans, jerry cans and coiled rope. ${STYLE_R}` },
  { id: 'p_vend1', set: 'modern', kind: 'scene', label: 'Drinks machine', role: 'Vending machine', areas: ['metro'], front: true,
    prompt: `A drinks vending machine, red body, lit glass front showing rows of drink cans, a coin slot and keypad on the right, dispenser tray at the bottom, no brand names. ${STYLE_R}` },
  { id: 'p_vend2', set: 'modern', kind: 'scene', label: 'Snack machine', role: 'Vending machine', areas: ['metro'], front: true,
    prompt: `A snack vending machine, dark blue body, glass front showing spiral racks of snack packets, keypad on the right, dispenser flap at the bottom, no brand names. ${STYLE_R}` },
  { id: 'p_cabinet', set: 'modern', kind: 'scene', label: 'Electrical cabinet', role: 'Tall cover in the garage', areas: ['garage'], front: true,
    prompt: `A tall grey steel electrical switchgear cabinet, double doors with handles, ventilation louvres, a yellow triangular high-voltage warning sign, a padlock, dusty. ${STYLE_R}` },
  { id: 'p_blastwall', set: 'modern', kind: 'scene', label: 'Blast wall', role: 'Tall cover in the street', areas: ['city'],
    prompt: `One tall precast concrete blast wall segment with a wide foot at the base (T-wall), grey weathered concrete, two steel lifting hooks on top, water stains. ${STYLE_R}` },
  { id: 'p_kiosk', set: 'modern', kind: 'scene', label: 'Kiosk', role: 'Tall cover in the street', areas: ['city'], front: true,
    prompt: `A small street newspaper kiosk booth, dark green painted metal, closed grey roller shutters on the front, a short awning, a flat roof, no signs. ${STYLE_R}` },
  { id: 'p_adcolumn', set: 'modern', kind: 'scene', label: 'Advertising column', role: 'Tall cover in the street', areas: ['city'],
    prompt: `A cylindrical street advertising column with a domed dark green metal roof, its drum covered in torn, faded, blank paper posters. ${STYLE_R}` },
  { id: 'p_bin', set: 'modern', kind: 'scene', label: 'Litter bin', role: 'Street clutter', areas: ['city', 'metro'],
    prompt: `A public street litter bin, dark green cylindrical steel with a domed top and round openings, scuffed and dirty. ${STYLE_R}` },
  { id: 'p_bench', set: 'modern', kind: 'scene', label: 'Platform bench', role: 'Low cover in the subway', areas: ['metro'], front: true,
    prompt: `A subway platform bench with four seats, perforated brushed steel seats and backrests, armrests, steel legs bolted down. ${STYLE_R}` },
  { id: 'p_scaffold', set: 'modern', kind: 'scene', label: 'Scaffold tower', role: 'Sniper perch', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `A steel tube scaffolding tower with a square footprint, diagonal cross braces on all four sides, a flat deck of wooden planks on the very top, no guard rails, no ladder. ${STYLE_R}` },
  { id: 'p_sandbags', set: 'modern', kind: 'scene', label: 'Sandbag wall', role: 'Sniper perch', areas: ['port', 'city', 'garage', 'metro', 'roof'],
    prompt: `A straight wall of stacked sandbags, three rows high and five bags long, tan burlap sacks tied at the neck, dirty and sagging. ${STYLE_R}` },
  { id: 'p_train', set: 'modern', kind: 'scene', label: 'Subway car', role: 'Parked train', areas: ['metro'],
    prompt: `One modern subway train carriage, brushed stainless steel body, a blue stripe under a row of dark windows, three pairs of sliding doors on the side, grey roof with vents, no text. ${STYLE_R}` },
  // Rooftops, for the helicopter mission.
  { id: 'p_ac1', set: 'modern', kind: 'scene', label: 'Air handling unit', role: 'Low cover on the rooftops', areas: ['roof'],
    prompt: `A large commercial rooftop air handling unit: a long low rectangular cabinet of galvanised grey sheet metal with louvred vent panels along the sides and two round fan grilles on its flat top, sitting on a low steel frame, weathered, streaked with rust and grime. ${STYLE_R}` },
  { id: 'p_ac2', set: 'modern', kind: 'scene', label: 'Condenser unit', role: 'Low cover on the rooftops', areas: ['roof'], front: true,
    prompt: `A rooftop air conditioning condenser unit: a boxy beige-grey painted steel cabinet with one large round fan grille on the front, cooling fins on the back, a short pipe and a cable, standing on a low concrete plinth, sun-faded and dirty. ${STYLE_R}` },
  { id: 'p_solar', set: 'modern', kind: 'scene', label: 'Solar panels', role: 'Low cover on the rooftops', areas: ['roof'],
    prompt: `A row of three blue-black solar panels mounted side by side on one tilted aluminium ground frame with concrete ballast blocks at its feet, dusty glass, cables underneath. ${STYLE_R}` },
  { id: 'p_vent', set: 'modern', kind: 'scene', label: 'Roof vents', role: 'Rooftop clutter', areas: ['roof'],
    prompt: `A group of rooftop ventilation outlets on one square sheet-metal base: a round spinning turbine ventilator, a mushroom-shaped exhaust cap and a short bent rectangular duct, galvanised steel, stained and weathered. ${STYLE_R}` },
  { id: 'p_stair', set: 'modern', kind: 'scene', label: 'Stairwell hut', role: 'Tall cover on the rooftops', areas: ['roof'], front: true,
    prompt: `A small rooftop stairwell access hut: a plain box of rendered grey concrete blocks with a slightly overhanging flat roof slab, one closed grey steel door on the front with a small lamp above it, water-stained walls, no windows, no signs. ${STYLE_R}` },
  { id: 'p_tank', set: 'modern', kind: 'scene', label: 'Water tank', role: 'Tall cover on the rooftops', areas: ['roof'],
    prompt: `A rooftop water storage tank: an upright cylindrical stainless steel tank with a shallow domed lid, an inspection hatch, one pipe with a valve running down its side, standing on a short square steel frame, weathered and stained. ${STYLE_R}` },
  { id: 'p_wtower', set: 'modern', kind: 'scene', label: 'Water tower', role: 'Rooftop skyline', areas: ['roof'],
    prompt: `An old city rooftop water tower: a round wooden barrel tank made of vertical cedar staves bound with steel hoops, with a low conical roof, raised high on a braced frame of four steel legs, weathered grey-brown wood. ${STYLE_R}` },
  { id: 'p_mast', set: 'modern', kind: 'scene', label: 'Antenna mast', role: 'Rooftop skyline', areas: ['roof'],
    prompt: `A rooftop telecom antenna mast: a short lattice steel tower on a concrete base carrying two round white microwave dishes, three long white panel antennas and bundled black cables, a small red warning lamp on top. ${STYLE_R}` },
  // Your own helicopter, seen in the boarding scene. One Tripo model, cut into body and main rotor by tools/split_heli.py so the rotor can turn.
  { id: 'p_helibody', set: 'modern', kind: 'scene', long: false, label: 'Your helicopter', role: 'Boarding scene', areas: ['roof'],
    prompt: `A twin-engine utility transport helicopter parked on its two landing skids, painted matte dark navy grey, the large sliding doors on both sides of the cabin wide open showing an empty cabin with bench seats, glazed cockpit nose, long tail boom with a small tail rotor. No markings, no numbers, no text, no weapons. ${STYLE_R}` },
  { id: 'p_helirotor', set: 'modern', kind: 'scene', long: false, label: 'Its main rotor', role: 'Boarding scene', areas: ['roof'],
    prompt: 'Not generated on its own: the four blades and hub cap cut from the helicopter model by tools/split_heli.py.' },
];

// The helicopter in the boarding scene. len: its length in metres. pad: where on the flight line the pad is (behind the start).
// hub: where the rotor sits, as fractions of the body's length from the middle of its footprint (printed by tools/split_heli.py).
// door: the middle of the cabin door along the body, the same way. Its nose is along the model's +X.
export const HELI = { len: 10.5, pad: -14, hub: [0.1002, 0.3799, -0.0201], door: 0.06, floor: 0.085 };
