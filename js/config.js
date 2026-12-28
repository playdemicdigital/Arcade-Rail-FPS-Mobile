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

// Guns. The six-shooter never runs dry; the others are pickups with a fixed load.
export const WEAPONS = {
  revolver: { label: 'Six-Shooter', slot: 'revolver', mag: 6, delay: 0.23, reload: 0.85, pellets: 1, spread: 0, dmg: 1, kick: 1.0, assist: 1.0 },
  scatter:  { label: 'Scattergun',  slot: 'scattergun', ammo: 10, delay: 0.5, pellets: 8, spread: 0.055, dmg: 1, kick: 2.2, assist: 1.6 },
  rattler:  { label: 'Rattler',     slot: 'rattler', ammo: 70, delay: 0.075, pellets: 1, spread: 0.012, dmg: 1, kick: 0.45, assist: 1.2 },
};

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

// Look of each stage. kind picks the scenery generator.
export const THEMES = {
  townSunset: { kind: 'town', sky: ['#2b2a5c', '#d8576b', '#ffb347'], fog: ['#f0985e', 30, 150],
                hemi: ['#ffc79a', '#6a3b3b', 1.7], sun: ['#ffd2a0', 2.4, [-0.75, 0.42, 0.5]], orb: ['#fff1c9', [-0.72, 0.2, -0.66], 70],
                ground: '#c98b5a', lit: 0, mesa: '#7a3550' },
  townDusk:   { kind: 'town', sky: ['#11112e', '#5b2a6e', '#ff7a59'], fog: ['#7a3f66', 20, 120],
                hemi: ['#a98bd6', '#3a2638', 1.25], sun: ['#ff9c6b', 1.3, [0.7, 0.3, 0.6]], orb: ['#ffd0a8', [0.7, 0.1, -0.7], 55],
                ground: '#8f5f5a', lit: 1, mesa: '#3a1f4a' },
  mine:       { kind: 'mine', sky: ['#050303', '#050303', '#050303'], fog: ['#0b0706', 5, 44],
                hemi: ['#6a5140', '#1a1210', 0.6], lamp: ['#ffb566', 26, 36], ground: '#6a4d3a', rock: ['#5b4334', '#6d5140', '#4a362b'], crystal: 0 },
  mineDeep:   { kind: 'mine', sky: ['#04070a', '#04070a', '#04070a'], fog: ['#06090c', 5, 44],
                hemi: ['#3f7381', '#2a0f08', 0.7], lamp: ['#ffc98a', 26, 36], ground: '#4a4650', rock: ['#3d4450', '#4a505e', '#2f3540'], crystal: 1 },
  canyonNight:{ kind: 'canyon', sky: ['#060a22', '#1b2552', '#42529a'], fog: ['#1c2656', 25, 135],
                hemi: ['#93a8ff', '#2a1f33', 1.15], sun: ['#b9c8ff', 1.6, [0.5, 0.6, 0.4]], orb: ['#eef2ff', [0.45, 0.42, -0.78], 34],
                ground: '#a48a78', rock: ['#8a5a4e', '#9c6a55', '#6f4640'], stars: 1, mesa: '#141a40', depot: 0 },
  depotDawn:  { kind: 'canyon', sky: ['#2a1238', '#c43d4b', '#ffbf69'], fog: ['#c9594e', 25, 140],
                hemi: ['#ff9f80', '#40222a', 1.4], sun: ['#ffc08a', 2.0, [-0.6, 0.35, 0.6]], orb: ['#ffe9b8', [-0.55, 0.12, -0.82], 80],
                ground: '#a56a5a', rock: ['#8f4a45', '#a55a4a', '#70353a'], mesa: '#5a1f3a', depot: 1 },
};

// Stages. Each stop is one fight.
//   w     waves, cleared in order: g gunslinger, d buzzard, s sharpshooter, r fuse roller, h bruiser
//   pre   what you pass on the walk in: c tin cans to shoot, d buzzards that chase you
//   items tnt barrel, hp oil can (health), sg scattergun, gt rattler
//   turns bend of the path, in degrees, one per 22 m
//   chargeMul stretches every robot's wind-up; maxChargers is how many may wind up at once; breather is the pause after any robot fires
export const LEVELS = [
  { name: 'Main Street', breather: 0.7, outlaw: 'The Tin Pan Gang', theme: 'townSunset', seed: 11, chargeMul: 1.2, maxChargers: 2,
    turns: [0, 12, -18, 10, -8, 14, -10],
    stops: [
      { pre: 'c3', w: ['g2', 'g2'] },
      { pre: 'c3', w: ['g3', 'g2 d1'], items: ['tnt'] },
      { pre: 'c2 d2', w: ['d3', 'g3 d1'], items: ['hp'] },
      { pre: 'c3', w: ['g3', 'g3 d2', 'g2 r1'], items: ['tnt', 'sg'] },
    ] },
  { name: 'Rooftop Row', breather: 0.45, outlaw: 'The Shingle Sisters', theme: 'townDusk', seed: 23, chargeMul: 1.05, maxChargers: 2,
    turns: [0, -16, 22, -12, 18, -20, 10, -8],
    stops: [
      { pre: 'c3', w: ['g3', 's1 g2'] },
      { pre: 'c2 d2', w: ['r2', 'g3 s1'], items: ['tnt'] },
      { pre: 'c3', w: ['d4', 'g2 r2', 's2'], items: ['hp'] },
      { pre: 'd2', w: ['s2 g2', 'g4 d2'], items: ['gt'] },
      { pre: 'c4', w: ['r3', 's2 g3', 'g3 d3'], items: ['tnt', 'hp'] },
    ] },
  { name: 'Copperhead Mine', breather: 0.35, outlaw: 'Boiler Bill', theme: 'mine', seed: 37, chargeMul: 0.95, maxChargers: 2,
    turns: [0, 14, -22, 16, -12, 20, -14, 8],
    stops: [
      { pre: 'c2', w: ['g3', 'h1'], items: ['sg'] },
      { pre: 'd2', w: ['r3', 'g3 d2'], items: ['tnt'] },
      { pre: 'c3', w: ['h1 g2', 'd4'], items: ['hp'] },
      { pre: 'c2', w: ['g3 s1', 'h1 r2'], items: ['tnt', 'gt'] },
      { pre: '', boss: 'boss1', items: ['hp', 'sg'] },
    ] },
  { name: 'The Deep Shaft', breather: 0.3, outlaw: 'The Lamplighters', theme: 'mineDeep', seed: 41, chargeMul: 0.9, maxChargers: 3,
    turns: [0, -18, 14, 20, -24, 12, -10, 16],
    stops: [
      { pre: 'c3', w: ['g4', 'd3 r2'] },
      { pre: 'd3', w: ['h1 s1', 'g3 r2'], items: ['tnt', 'sg'] },
      { pre: 'c3', w: ['s2 d3', 'h1 g3'], items: ['hp'] },
      { pre: 'c2 d2', w: ['r4', 'h2'], items: ['tnt', 'gt'] },
      { pre: 'c4', w: ['g4 s2', 'd4 r2', 'h1 g2 s1'], items: ['hp', 'tnt'] },
    ] },
  { name: "Dead Man's Pass", breather: 0.25, outlaw: 'The Buzzard Flock', theme: 'canyonNight', seed: 53, chargeMul: 0.85, maxChargers: 3,
    turns: [0, 20, -14, -18, 24, -10, 16, -20, 12],
    stops: [
      { pre: 'c3 d2', w: ['g4', 's2 d2'] },
      { pre: 'c2', w: ['r4', 'g3 h1'], items: ['tnt', 'sg'] },
      { pre: 'd3', w: ['d5', 's2 g3'], items: ['hp'] },
      { pre: 'c3', w: ['h1 r3', 'g4 d3'], items: ['tnt', 'gt'] },
      { pre: 'd3', w: ['s3 g2', 'h2'], items: ['hp'] },
      { pre: 'c4', w: ['g4 r2', 'd4 s2', 'h1 g3 r2'], items: ['tnt', 'sg', 'hp'] },
    ] },
  { name: 'The Iron Depot', breather: 0.2, outlaw: 'The Iron Baron', theme: 'depotDawn', seed: 67, chargeMul: 0.8, maxChargers: 3,
    turns: [0, -12, 18, -16, 10, 14, -18, 8],
    stops: [
      { pre: 'c3', w: ['g4 s1', 'r3 d3'], items: ['sg'] },
      { pre: 'd3', w: ['h1 g3', 's2 r3'], items: ['tnt', 'hp'] },
      { pre: 'c3', w: ['d5 g2', 'h2'], items: ['gt'] },
      { pre: 'c2 d2', w: ['s3 g3', 'r4 h1'], items: ['tnt', 'hp'] },
      { pre: '', boss: 'boss2', items: ['hp', 'gt', 'sg'] },
    ] },
];

// Model slots. Each one shows a built-in stand-in until a GLB is loaded into it.
// fit: target height in metres (length for guns). kind: char stands on the ground, fly is centred, gun is held, prop sits on the ground.
const STYLE = 'Stylized low-poly game model, chunky shapes, hand-painted flat colors, rusty wild-west robot, single object on a plain background';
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
  { id: 'scattergun', label: 'Scattergun', role: 'Pickup: wide blast', kind: 'gun', fit: 0.95,
    prompt: `Short double-barrel coach shotgun, blued steel barrels, wooden stock with brass tacks, side view. ${STYLE}.` },
  { id: 'rattler', label: 'Rattler', role: 'Pickup: rapid fire', kind: 'gun', fit: 0.9,
    prompt: `Hand-held gatling gun with six brass barrels, drum magazine underneath and a wooden handle, side view. ${STYLE}.` },
  { id: 'tnt', label: 'TNT barrel', role: 'Shoot it to blast robots', kind: 'prop', fit: 1.0,
    prompt: `Red wooden barrel with iron bands and TNT painted in white on the side, a short fuse on top. ${STYLE}.` },
  { id: 'crate', label: 'Supply crate', role: 'Holds health or a gun', kind: 'prop', fit: 0.75,
    prompt: `Small wooden supply crate with iron corners and a rope handle, a brass star badge on the front. ${STYLE}.` },
];
