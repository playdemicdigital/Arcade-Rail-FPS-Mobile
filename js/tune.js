// Developer tuning. Every value the developer panel can change lives here, with the schema the panel is built from.
// Game code reads TUNE.<key> where the value is used, so a change in the panel takes effect at once.
// Values are kept in this browser only (localStorage). "Copy values" in the panel exports them as text.
const KEY = 'rivetgulch.dev.v1';

export const TABS = ['Aim', 'Camera', 'Light', 'Guns', 'Enemies', 'Player', 'Audio', 'Debug'];

// type: range (default) or bool. unit is only shown next to the number.
export const SCHEMA = [
  { k: 'stickRange', tab: 'Aim', label: 'Aim boundary size', unit: 'px', min: 50, max: 280, step: 2, def: 120, help: 'How far the thumb travels from where it lands to the edge of the aim. Bigger is slower and finer.' },
  { k: 'aimSmooth', tab: 'Aim', label: 'Aim smoothing', min: 4, max: 60, step: 1, def: 26, help: 'Lower is floatier, higher follows the thumb more tightly.' },
  { k: 'recenter', tab: 'Aim', label: 'Aim returns to centre on release', type: 'bool', def: true, help: 'Off: the aim stays where you let go, and the next touch carries on from there.' },
  { k: 'viewTurn', tab: 'Aim', label: 'View turns with the aim', unit: 'x', min: 0, max: 2, step: 0.05, def: 1 },
  { k: 'assistLean', tab: 'Aim', label: 'Aim assist pull', min: 0, max: 1, step: 0.05, def: 0.6, help: 'How strongly the crosshair leans onto a nearby enemy (Normal assist).' },
  { k: 'assistReach', tab: 'Aim', label: 'Aim assist reach', unit: '°', min: 0, max: 6, step: 0.1, def: 2.3 },
  { k: 'shotSnap', tab: 'Aim', label: 'Shot snaps to enemies within', unit: '°', min: 0, max: 5, step: 0.1, def: 1.7 },
  { k: 'glideSpeed', tab: 'Aim', label: 'Glide aiming speed', unit: 'x', min: 0.3, max: 3, step: 0.05, def: 1.2 },
  { k: 'hipCross', tab: 'Aim', label: 'Crosshair size when not aiming', unit: 'x', min: 1, max: 4, step: 0.05, def: 2.2, help: 'It closes to its normal size while the aim stick is held. 1 keeps it the same all the time.' },
  { k: 'crossTime', tab: 'Aim', label: 'Crosshair open and close time', unit: 's', min: 0.02, max: 0.6, step: 0.01, def: 0.14 },

  { k: 'fov', tab: 'Camera', label: 'Field of view', unit: 'x', min: 0.7, max: 1.4, step: 0.01, def: 1, help: 'Wider than 1 shows more; the aim zoom below is applied on top.' },
  { k: 'adsOn', tab: 'Camera', label: 'Zoom in while aiming', type: 'bool', def: true },
  { k: 'adsZoom', tab: 'Camera', label: 'Aim zoom amount', unit: 'x', min: 1, max: 2, step: 0.01, def: 1.18 },
  { k: 'adsIn', tab: 'Camera', label: 'Zoom-in time', unit: 's', min: 0.02, max: 0.8, step: 0.01, def: 0.16 },
  { k: 'adsOut', tab: 'Camera', label: 'Zoom-out time', unit: 's', min: 0.02, max: 0.8, step: 0.01, def: 0.22 },
  { k: 'adsGun', tab: 'Camera', label: 'Gun moves to centre while aiming', min: 0, max: 1, step: 0.05, def: 0.35 },
  { k: 'headBob', tab: 'Camera', label: 'Head bob', unit: 'x', min: 0, max: 2.5, step: 0.05, def: 1 },
  { k: 'shake', tab: 'Camera', label: 'Screen shake', unit: 'x', min: 0, max: 2.5, step: 0.05, def: 1 },
  { k: 'jog', tab: 'Camera', label: 'Walking speed', unit: 'm/s', min: 2, max: 12, step: 0.1, def: 5.2 },
  { k: 'heliAlt', tab: 'Camera', label: 'Helicopter: height over the roofs', unit: 'm', min: 4, max: 14, step: 0.5, def: 7, help: 'Takes effect when the helicopter mission starts.' },
  { k: 'heliPitch', tab: 'Camera', label: 'Helicopter: how far the view looks down', unit: '°', min: 8, max: 40, step: 1, def: 20 },
  { k: 'heliSpeed', tab: 'Camera', label: 'Helicopter: flying speed', unit: 'x', min: 0.6, max: 3, step: 0.05, def: 1.5, help: 'Times the walking speed.' },
  { k: 'heliSway', tab: 'Camera', label: 'Helicopter: drift and bank', unit: 'x', min: 0, max: 2.5, step: 0.05, def: 1 },
  { k: 'heliFrame', tab: 'Camera', label: 'Helicopter: door frame round the view', type: 'bool', def: true },
  { k: 'heliIntro', tab: 'Camera', label: 'Helicopter: boarding scene before the mission', type: 'bool', def: true, help: 'You walk to the helicopter and climb in. A tap skips it; a restart leaves it out.' },

  { k: 'torchOn', tab: 'Light', label: 'Flashlight in dark stages', type: 'bool', def: true, help: 'The mine, the canyon at night, the city at night, the garage, the subway and the container yard.' },
  { k: 'torchAll', tab: 'Light', label: 'Flashlight in every stage', type: 'bool', def: false },
  { k: 'torchPower', tab: 'Light', label: 'Brightness', unit: 'x', min: 0, max: 4, step: 0.05, def: 1 },
  { k: 'torchAngle', tab: 'Light', label: 'Beam width', unit: '°', min: 8, max: 50, step: 1, def: 26, help: 'Half the angle of the cone.' },
  { k: 'torchSoft', tab: 'Light', label: 'Soft edge', min: 0, max: 1, step: 0.05, def: 0.55, help: '0 is a hard-edged circle, 1 fades from the very centre.' },
  { k: 'torchReach', tab: 'Light', label: 'Reach', unit: 'm', min: 10, max: 90, step: 1, def: 46 },
  { k: 'torchLag', tab: 'Light', label: 'How far the beam lags behind the aim', unit: 's', min: 0, max: 0.6, step: 0.01, def: 0.09, help: '0 locks the beam to the crosshair.' },
  { k: 'torchKick', tab: 'Light', label: 'Beam jolts with recoil', unit: 'x', min: 0, max: 3, step: 0.1, def: 1 },
  { k: 'torchDip', tab: 'Light', label: 'Beam dips while reloading or switching', unit: 'x', min: 0, max: 2, step: 0.1, def: 1 },
  { k: 'torchWarm', tab: 'Light', label: 'Colour: cool to warm', min: 0, max: 1, step: 0.05, def: 0.35 },
  { k: 'torchDim', tab: 'Light', label: 'Darken the stage while it is on', min: 0, max: 0.9, step: 0.05, def: 0, help: 'Turns the stage\'s own light down, so the beam matters more.' },

  { k: 'fireRate', tab: 'Guns', label: 'Fire rate', unit: 'x', min: 0.4, max: 3, step: 0.05, def: 1 },
  { k: 'reloadTime', tab: 'Guns', label: 'Reload time', unit: 'x', min: 0.2, max: 2.5, step: 0.05, def: 1 },
  { k: 'damage', tab: 'Guns', label: 'Bullet damage', unit: 'x', min: 0.5, max: 5, step: 0.1, def: 1 },
  { k: 'magSize', tab: 'Guns', label: 'Magazine size', unit: 'x', min: 0.5, max: 3, step: 0.1, def: 1 },
  { k: 'swapTime', tab: 'Guns', label: 'Time to switch guns', unit: 's', min: 0.1, max: 1, step: 0.02, def: 0.32 },
  { k: 'spread', tab: 'Guns', label: 'Bullet spread', unit: 'x', min: 0, max: 3, step: 0.05, def: 1 },
  { k: 'recoil', tab: 'Guns', label: 'Recoil kick', unit: 'x', min: 0, max: 3, step: 0.05, def: 1 },
  { k: 'infAmmo', tab: 'Guns', label: 'Never run out of ammo', type: 'bool', def: false },
  { k: 'muzzleFlash', tab: 'Guns', label: 'Muzzle flash size', unit: 'x', min: 0, max: 3, step: 0.05, def: 1.35, help: '0 hides the flame and sparks.' },
  { k: 'muzzleLight', tab: 'Guns', label: 'Light thrown by the muzzle flash', unit: 'x', min: 0, max: 8, step: 0.1, def: 3, help: 'How brightly each shot lights the ground, walls and enemies near you.' },
  { k: 'lensFlare', tab: 'Guns', label: 'Lens flare on each shot', unit: 'x', min: 0, max: 2.5, step: 0.05, def: 1, help: 'The streak and ghosts across the view. Stronger in dark stages. 0 turns it off.' },
  { k: 'muzzleSmoke', tab: 'Guns', label: 'Muzzle smoke', unit: 'x', min: 0, max: 3, step: 0.1, def: 1, help: '0 turns it off.' },
  { k: 'shells', tab: 'Guns', label: 'Spent shells fly out', type: 'bool', def: true },
  { k: 'shellSize', tab: 'Guns', label: 'Shell size', unit: 'x', min: 0.5, max: 3, step: 0.1, def: 1.5, help: 'Real size is 1. A little bigger reads better on a phone.' },
  { k: 'shellKick', tab: 'Guns', label: 'How hard shells are thrown', unit: 'x', min: 0.3, max: 2.5, step: 0.05, def: 1 },

  { k: 'windup', tab: 'Enemies', label: 'Wind-up before they shoot', unit: 'x', min: 0.25, max: 3, step: 0.05, def: 1, help: 'Lower makes every enemy fire sooner.' },
  { k: 'cooldown', tab: 'Enemies', label: 'Pause between their shots', unit: 'x', min: 0.1, max: 3, step: 0.05, def: 1 },
  { k: 'shooters', tab: 'Enemies', label: 'How many may shoot at once', min: 0, max: 6, step: 1, def: 0, help: '0 uses each stage\'s own number.' },
  { k: 'enemyHp', tab: 'Enemies', label: 'Enemy health', unit: 'x', min: 0.5, max: 5, step: 0.1, def: 1 },
  { k: 'bossHp', tab: 'Enemies', label: 'Boss health', unit: 'x', min: 0.2, max: 4, step: 0.1, def: 1 },
  { k: 'enemyDmg', tab: 'Enemies', label: 'Enemy damage', unit: 'x', min: 0, max: 3, step: 0.5, def: 1 },
  { k: 'spawnPace', tab: 'Enemies', label: 'Time between enemies appearing', unit: 'x', min: 0.2, max: 3, step: 0.05, def: 1 },
  { k: 'passive', tab: 'Enemies', label: 'Enemies hold their fire', type: 'bool', def: false },

  { k: 'hearts', tab: 'Player', label: 'Hearts', min: 1, max: 12, step: 1, def: 6 },
  { k: 'god', tab: 'Player', label: 'Take no damage', type: 'bool', def: false },
  { k: 'mercy', tab: 'Player', label: 'Safe time after a hit', unit: 's', min: 0, max: 3, step: 0.05, def: 0.9 },
  { k: 'heal', tab: 'Player', label: 'Health pickup restores', unit: 'hearts', min: 1, max: 6, step: 1, def: 2 },
  { k: 'medHeal', tab: 'Player', label: 'A medkit restores', unit: 'hearts', min: 1, max: 12, step: 1, def: 3, help: 'Medkits are bought in the Armory. Two can be carried and two used in one mission.' },
  { k: 'padAlpha', tab: 'Player', label: 'Touch controls: how solid', min: 0.15, max: 1, step: 0.05, def: 0.6, help: 'Lower lets more of the fight show through the stick and buttons. They brighten while touched.' },
  { k: 'streakStep', tab: 'Player', label: 'Hits in a row per bounty multiplier', min: 2, max: 12, step: 1, def: 4 },
  { k: 'cashRate', tab: 'Player', label: 'Cash paid for a cleared stage', unit: 'x', min: 0, max: 5, step: 0.1, def: 1, help: 'Times the stage bounty.' },
  { k: 'priceMul', tab: 'Player', label: 'Armory prices', unit: 'x', min: 0.1, max: 3, step: 0.1, def: 1 },

  { k: 'timeScale', tab: 'Debug', label: 'Game speed', unit: 'x', min: 0.1, max: 2, step: 0.05, def: 1 },
  { k: 'showFps', tab: 'Debug', label: 'Show frames per second', type: 'bool', def: false },
  { k: 'showHits', tab: 'Debug', label: 'Show hit zones', type: 'bool', def: false },
  { k: 'unlockAll', tab: 'Debug', label: 'Unlock every stage', type: 'bool', def: false },
  { k: 'ownAll', tab: 'Debug', label: 'Own every gun', type: 'bool', def: false },
  { k: 'samples', tab: 'Audio', label: 'Recorded sounds and music', type: 'bool', def: true, help: 'Off plays the old synthesized sounds and tune instead.' },
  { k: 'volMaster', tab: 'Audio', label: 'Overall loudness', unit: 'x', min: 0.3, max: 2, step: 0.05, def: 1, help: 'Everything together, after the sound-effect and music switches.' },
  { k: 'volGuns', tab: 'Audio', label: 'Your guns', unit: 'x', min: 0, max: 2, step: 0.05, def: 1 },
  { k: 'gunJit', tab: 'Audio', label: 'Gunshot pitch variation', unit: '%', min: 0, max: 6, step: 0.5, def: 0, help: 'Each gun has one shot sound. Above 0, every shot is played very slightly higher or lower.' },
  { k: 'volFx', tab: 'Audio', label: 'Hits, explosions and enemy fire', unit: 'x', min: 0, max: 2, step: 0.05, def: 1 },
  { k: 'volVoice', tab: 'Audio', label: 'Voices', unit: 'x', min: 0, max: 2, step: 0.05, def: 0.9, help: 'Enemy shouts, cries and boss roars, and your own grunt when hit.' },
  { k: 'volSteps', tab: 'Audio', label: 'Your footsteps', unit: 'x', min: 0, max: 2, step: 0.05, def: 0.7 },
  { k: 'stride', tab: 'Audio', label: 'Footstep spacing', unit: 'm', min: 0.8, max: 3, step: 0.05, def: 1.8, help: 'Metres covered between footsteps while you move.' },
  { k: 'volMach', tab: 'Audio', label: 'Drones, engines and rotors', unit: 'x', min: 0, max: 2, step: 0.05, def: 0.8 },
  { k: 'volAmb', tab: 'Audio', label: 'Background of the place', unit: 'x', min: 0, max: 2, step: 0.05, def: 0.6 },
  { k: 'volMusic', tab: 'Audio', label: 'Music', unit: 'x', min: 0, max: 2, step: 0.05, def: 1 },
  { k: 'photoTex', tab: 'Debug', label: 'Realistic surface textures', type: 'bool', def: true, help: 'Off shows the old drawn textures. Building colours follow when a stage starts.' },
  { k: 'propModels', tab: 'Debug', label: 'Realistic prop models in Harbor City', type: 'bool', def: true, help: 'Off draws the simple shapes instead. Takes effect when a stage starts.' },
];

export const TUNE = {};
for (const s of SCHEMA) TUNE[s.k] = s.def;

export function loadTune() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const s of SCHEMA) {
      const v = d[s.k];
      if (s.type === 'bool') { if (typeof v === 'boolean') TUNE[s.k] = v; } else if (Number.isFinite(v)) TUNE[s.k] = Math.min(s.max, Math.max(s.min, v));
    }
  } catch (e) { /* defaults */ }
}
export function saveTune() { try { localStorage.setItem(KEY, JSON.stringify(TUNE)); } catch (e) { /* not kept */ } }
export function resetTune() { for (const s of SCHEMA) TUNE[s.k] = s.def; saveTune(); }
// Only the values that differ from the defaults, for sharing.
export function changedTune() { const o = {}; for (const s of SCHEMA) if (TUNE[s.k] !== s.def) o[s.k] = TUNE[s.k]; return o; }
