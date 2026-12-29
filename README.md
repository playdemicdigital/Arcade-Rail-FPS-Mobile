# Rivet Gulch

An arcade rail shooter for phones. You walk automatically, the left thumb aims with a joystick and the right
thumb presses FIRE. Two campaigns of six stages each, four bosses:

- **Rivet Gulch**: outlaw robots in a wild west town, a mine and a canyon. Revolver, scattergun, rattler.
- **Harbor City**: a masked mercenary cell in a port, a city at night, a parking garage and a subway.
  Pistol, shotgun, SMG. The group is fictional and stands for no real organisation or country.

It is a plain web page: no build step. Open `index.html` from any web server.
On its own web address it installs as an app (Add to Home Screen) and plays offline through `sw.js`.
When you publish changed files, bump `VERSION` in `sw.js`.

## Files

| File | What it holds |
| --- | --- |
| `js/config.js` | Guns, enemy behaviours, the two campaigns and their casts (`SETS`), stages and their waves, the look of each stage, model slots and their Tripo prompts. |
| `js/shop.js` | The Armory's rules: what is owned, what each gun does after upgrades, prices and buying. |
| `js/tune.js` | Every value the developer panel can change, with its range and default. |
| `js/dev.js` | The developer panel itself. |
| `js/main.js` | Start-up, the frame loop, and the director that walks you from fight to fight. |
| `js/world.js` | Renderer, the rail, and the scenery generators (town, mine, canyon, port, city, garage and subway). |
| `js/entities.js` | Enemies, bosses, thrown explosives, barrels, tin cans, supply crates, and hit detection. |
| `js/player.js` | Camera, aiming, aim zoom and aim assist, guns, switching, muzzle smoke and shell ejection, armor. |
| `js/models.js` | Built-in stand-in models and the GLB loader. |
| `js/build.js` | Geometry batching, the drawn stand-in textures, and the loader for the photo textures in `tex/`. |
| `js/hud.js`, `js/ui.js`, `js/input.js` | In-game display, menus, touch controls. |
| `js/fx.js` | Particles, shells and smoke. |
| `js/audio.js` | Sound: the player for the recorded sounds, loops and music, and the synthesized stand-ins. |
| `models/` | The Tripo models, one base64 text file per slot, listed in `models/index.json`. |
| `posters/` | Renders of the models, used for the gun pictures in the Armory. |
| `audio/` | Recorded sounds, voices, loops and music, one base64 text file each, listed in `audio/index.json`. |
| `tex/` | Photo textures for the ground, walls, building fronts and skies. |
| `ui/` | HUD and menu art: the icon sheet, button plates, logo, panel textures, mission pictures and gun silhouettes. |

## Cash, the Armory and guns

Clearing a stage pays its bounty as cash (a failed stage pays nothing). Cash is spent in the Armory, reached from
the title screen, the stage select and the result screen:

- **Guns.** Each campaign has three. The sidearm (Six-Shooter, Pistol) is free; the Scattergun and Shotgun cost
  $30,000 and the Rattler and SMG $75,000. Every owned gun comes into the stage: the gun marked Equipped is in your
  hands at the start, and the SWAP button (or Q on a keyboard) cycles through the rest. Each gun keeps its own magazine.
- **Upgrades**, per gun, five levels each: Damage (+20% a level), Reload speed (15% quicker a level) and Magazine size.
- **Armor**, up to four points, shared by both campaigns. Each point soaks up one hit before a heart is lost, and they
  are refilled at the start of every stage.
- **Medkits**, $2,500 each. Two can be carried and two used in one mission. The medkit button over the fire button
  (or H on a keyboard) gives half your health back; a used medkit is gone. They can also be bought with banked cash
  from the pause sheet during a mission. The price and limit are `SHOP.medkit` in `js/config.js`.

Supply crates hold health or a cash bonus. Prices, upgrade steps and gun numbers are in `WEAPONS` and `SHOP` in
`js/config.js`; the rules are in `js/shop.js`. Progress is kept in the browser's storage (`rivetgulch.v1`).

Every shot makes a burst of flame with a white-hot core and a few sparks, throws warm light on the ground, walls and
enemies near you, and leaves a flare in the lens: a long streak through the flash and a string of faint ghosts on the
line through the middle of the view (`FX.flare` in `js/fx.js`). The flare is stronger in dark stages, and a fast gun's
light is held back so it does not strobe. Flash size, light and flare each have a slider on the developer panel's Guns tab.

Firing also leaves a puff of smoke at the muzzle and throws a 3D spent case out of the right-hand side. The Six-Shooter and
the break-action Scattergun keep their empties until they are reloaded, then drop them all. The pump Shotgun ejects a
moment after the shot.

## Crosshair and flashlight

The crosshair is its normal size while the aim stick is held and opens up when the stick is let go.

Dark stages (the two mine stages, the canyon at night, the city at night, the garage, the subway and the container
yard) switch on a flashlight: a spot light at the gun's muzzle that points where the gun points, a moment behind it.
It lifts with recoil and dips while the gun is lowered to reload or switch. A stage is marked dark with `torch: 1` in
its entry in `THEMES` in `js/config.js`.

## The helicopter mission

Skyline, the seventh Harbor City mission, is flown: you ride a helicopter over the rooftops at night and fire down on
them. It uses the same rail, waves, cover and enemies as the missions on foot, with these differences:

- The theme's `kind` is `heli`. `y = 0` is the level of the roofs the fights happen on; the streets are `drop` metres
  below, and the player flies `eye` metres above (`THEMES.skyNight` in `js/config.js`; the height is also a developer
  slider). `genHeli` in `js/world.js` builds the city: a roof ahead of every hover point, cross streets between them,
  lower blocks and rows of towers either side, and lamps and cars down in the streets.
- The view looks down on the roofs, drifts and banks, and is framed by the helicopter's open door (`buildCabin`).
  Your flashlight is the helicopter's searchlight. Your own rotor is the `loop_heli` sound.
- Enemies stand behind air-conditioning units, solar panels, stairwell huts, water tanks and crates. Drones come up to
  your height. There are no bomb rovers on the roofs.
- The rooftop props are Tripo models with `areas: ['roof']`; the roof surfaces `tex/roof1.webp` and `roof2.webp` and
  the mission picture are from Higgsfield.

### The boarding scene

Started from the mission list, Skyline opens with a short scene (`js/cutscene.js`): you cross the rooftop pad to the
waiting helicopter, climb in at its open door, the picture dips to black, and the helicopter lifts off and flies to the
start line, where the mission takes over. It is about six and a half seconds, a tap skips it, and a restart leaves it
out. "Helicopter: boarding scene" on the developer panel's Camera tab switches it off.

- The helicopter is one Tripo model. `tools/split_heli.py` cuts it into `p_helibody` and `p_helirotor` so the game can
  turn the rotor, and prints where the hub sits; that and the door's place are `HELI` in `js/config.js`.
- `parkHeli` in `js/world.js` stands it on the pad. It is hidden except during the scene.
- Once aboard, the scene drives the ordinary flying camera through `G.cut` (height, look-down and drift), so the
  hand-over to the mission has no jump.
- If the helicopter's model has not loaded, the scene is skipped and the mission starts in the air as before.

A stage added to a campaign later opens for anyone who had already beaten every stage before it (`loadSave` in
`js/store.js`).

## Developer panel

The DEV button in the top-right corner opens a panel of sliders and switches, in tabs: Aim, Camera, Light,
Guns, Enemies, Player, Audio and Debug. Changes apply at once and are kept in the browser's storage on that device
(`rivetgulch.dev.v1`). "Copy changed values" on the Debug tab gives the changed values as JSON; to make them the
defaults for everyone, put them in the `def` fields of `SCHEMA` in `js/tune.js`.

The button is visible to anyone who opens the game. To hide it before a public release, remove `#btnDev` from
`index.html` or hide it in `css/style.css`.

## Models

Every enemy, gun and prop is a slot. Rivet Gulch: `gunslinger`, `sharpshooter`, `buzzard`, `roller`, `bruiser`,
`boilerbill`, `ironbaron`, `revolver`, `scattergun`, `rattler`, `tnt`, `crate`. Harbor City: `gunman`, `marksman`,
`quadcopter`, `bombrover`, `juggernaut`, `guntruck`, `gunship`, `pistol`, `shotgun`, `smg`, `fuelbarrel`, `medcrate`.
A slot shows a built-in stand-in until it has a model. A campaign's models load the first time one of its stages starts.

### Harbor City scenery

The props in the modern stages are Tripo models too: 36 of them, with several variants of anything that repeats
(4 cars, 3 drums, 4 crates, 3 road barriers, 2 dumpsters, 2 shipping containers, 2 loaded pallets, 2 racks, 2 vending
machines, and one each of a cable reel, forklift, traffic cone, electrical cabinet, blast wall, kiosk, advertising
column, litter bin, bench, scaffold tower, sandbag wall and subway car). Their slots start with `p_` and have
`kind: 'scene'` in `SLOTS`.

- They load by the kind of place a stage is set in (`areas`: port, city, garage, metro), the first time such a stage
  starts, and props a stage does not use give their graphics memory back.
- `js/world.js` places them with `put()` and draws the copies as instanced meshes. Each copy gets a random variant,
  turn and slight shade; cars, drums and containers are white or grey models tinted per copy.
- Hit boxes and stage layouts are the same as with the simple shapes, which are still drawn for any model that is
  missing. "Realistic prop models in Harbor City" on the developer panel's Debug tab switches back to them.
- Each model was trimmed to a triangle budget (300 for a container up to 3,000 for the subway car), since a port
  stage holds several hundred copies.

The shipped models were generated with Tripo (text to model, P2 series). The gunslinger and sharpshooter are
rigged and carry three clips: `idle`, `walk` and `shoot`. The gunman, marksman and juggernaut carry a fourth, `fall`.
The guns are generic designs with no maker's names or markings. Models are stored as base64 text (`name.glb.txt`)
because some hosts will not serve `.glb` files; a plain `.glb` in `models/index.json` also works where the host allows it.

    { "gunslinger": { "file": "gunslinger.glb.txt", "turn": 3 } }

`turn` is the number of quarter turns that makes the model face forward. Loaded models are scaled to the slot's
`fit` size from `config.js`, centred and set on the ground. Textures above 1024 px are scaled down on load.

A player can also load their own GLB into a slot from the Models screen. That copy stays in their browser only.

## Textures

The ground, walls, rock, wood, building fronts and skies are photo textures made with Higgsfield (its Muse Image 2.0
model) and processed by `tools/make_tex.py` (not in this folder) so they repeat without a seam.

- `SURFACES` in `js/build.js` lists them. Each is one texture object for the whole game with a drawn stand-in, and its
  picture is swapped in place when the file arrives. A stage waits for its own textures before it starts
  (`stageSurfaces()` in `js/world.js`) and lets go of the ones it does not use.
- Most are pale and nearly colourless on purpose: the stage code multiplies them by a paint colour, so one plank
  texture serves every building. Building fronts, hay and skies keep their own colour.
- Building fronts repeat mirrored and are four windows by four floors, 12 m square; city buildings are sized in whole
  3 m bays to match. Each front has a lit-window map (`facadeN_lit.webp`, two by two repeats) built by
  `tools/make_lit.py` from where the glass is in the picture.
- Skies are a band round the horizon (`skyTex` in a stage's theme), centred on the sun or moon, fading into the painted
  dome above and into a band of haze in the fog colour below.
- The western shop signs are painted onto `tex/signboard.webp` when it has loaded.
- Developer panel, Debug tab: "Realistic surface textures" switches back to the drawn textures.

## HUD and menus

The look is a tactical shooter HUD: dark panels, white type, an orange accent. The art in `ui/` was made with
Higgsfield as white shapes on black and turned into white-on-clear files (`tools/make_ui.py`), so the stylesheet can
tint any of it with a CSS mask.

- `ui/icons.webp` is one sheet of 40 icons, 8 across. `<i class="ic ic-NAME">` shows one in the text colour; the names
  are listed at the top of `css/style.css`.
- `ui/bar.webp` and `brush.webp` are the underline and callout stroke, and `ui/logo.webp` the title.
- The touch controls (aim stick, fire, reload, switch gun, medkit) and the pause button are thin rings with line icons
  drawn as SVG in `index.html`, over a faint tint so the fight shows through. `--pad` in the stylesheet is how solid
  they are; "Touch controls: how solid" on the developer panel's Player tab sets it.
- `ui/gun-SLOT.webp` are side-on silhouettes rendered from the game's own gun models, shown in the ammo panel.
- `ui/stage-N.webp` are the mission pictures, in the order of `LEVELS`.
- Health is shown as a percentage with one segment per hit you can take; armor is the blue row under it.
- A file address inside a CSS variable is always given whole (`asset()` in `js/util.js`), because browsers do not agree
  on what a relative one is relative to.

## Sound

The sound effects, footsteps, enemy voices, machine loops, place ambiences and music were generated with ElevenLabs
(sound effects models v3 and v2, Music v2.5) and prepared by `tools/make_audio.py` (not in this folder): trimmed to the
sound itself, levelled, faded out and saved as mono MP3 (ambience and music in stereo), then stored as base64 text so
every host serves them. `audio/index.json` maps each file to its length in seconds.

- A sound key such as `hurt` has numbered takes (`hurt_1`, `hurt_2`); one is picked at random, never the same
  twice running, with a slight change of pitch. `SND` in `js/audio.js` sets each key's level, mixing bus and spacing.
- Your own guns are the exception: each has one shot recording, played at the same pitch every time, so a gun always
  sounds like itself. "Gunshot pitch variation" in the developer panel's Audio tab adds a little movement back.
- Sounds with a position (enemy fire, voices, explosions, impacts) get quieter with distance and pan left or right.
- `sfx.*` is one function per game event. It plays the recorded sound when its file is loaded and the old synthesized
  one when it is not, so the game is never silent while files arrive or if they are missing.
- Loops (drone motors, the truck, the helicopter, steam, ambience, music) are played by `Looper`, which fades each pass
  into the next, so no file needs perfect loop points.
- Files are fetched with the campaign that uses them (`CORE` and `GROUP`), ambience and music one at a time, and
  decoded after the first tap, which is when browsers allow sound.
- Footsteps play while the rail carries you along, on dirt, gravel or concrete depending on the place.
- Developer panel, Audio tab: a volume for each group, footstep spacing, overall loudness, and a switch back to the
  synthesized sounds and tune.

## Credits

Three.js (MIT, see `vendor/THREE-LICENSE.txt`). Fonts: Rye, Saira Condensed and Saira Stencil One (OFL, see
`fonts/LICENSE.txt`). Models generated with Tripo. Textures, skies and UI art generated with Higgsfield. Sound effects, voices and music
generated with ElevenLabs.
