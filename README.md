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
| `js/hud.js`, `js/ui.js`, `js/input.js` | In-game display, menus, touch controls. |
| `js/fx.js`, `js/audio.js` | Particles and synthesized sound. |
| `models/` | The Tripo models, one base64 text file per slot, listed in `models/index.json`. |
| `posters/` | Portraits for the stage posters. |

## Cash, the Armory and guns

Clearing a stage pays its bounty as cash (a failed stage pays nothing). Cash is spent in the Armory, reached from
the title screen, the stage select and the result screen:

- **Guns.** Each campaign has three. The sidearm (Six-Shooter, Pistol) is free; the Scattergun and Shotgun cost
  $30,000 and the Rattler and SMG $75,000. Every owned gun comes into the stage: the gun marked Equipped is in your
  hands at the start, and the SWAP button (or Q on a keyboard) cycles through the rest. Each gun keeps its own magazine.
- **Upgrades**, per gun, five levels each: Damage (+20% a level), Reload speed (15% quicker a level) and Magazine size.
- **Armor**, up to four points, shared by both campaigns. Each point soaks up one hit before a heart is lost, and they
  are refilled at the start of every stage.

Supply crates hold health or a cash bonus. Prices, upgrade steps and gun numbers are in `WEAPONS` and `SHOP` in
`js/config.js`; the rules are in `js/shop.js`. Progress is kept in the browser's storage (`rivetgulch.v1`).

Firing leaves a puff of smoke at the muzzle and throws a 3D spent case out of the right-hand side. The Six-Shooter and
the break-action Scattergun keep their empties until they are reloaded, then drop them all. The pump Shotgun ejects a
moment after the shot.

## Crosshair and flashlight

The crosshair is its normal size while the aim stick is held and opens up when the stick is let go.

Dark stages (the two mine stages, the canyon at night, the city at night, the garage, the subway and the container
yard) switch on a flashlight: a spot light at the gun's muzzle that points where the gun points, a moment behind it.
It lifts with recoil and dips while the gun is lowered to reload or switch. A stage is marked dark with `torch: 1` in
its entry in `THEMES` in `js/config.js`.

## Developer panel

The DEV button in the top-right corner opens a panel of sliders and switches, in tabs: Aim, Camera, Light,
Guns, Enemies, Player and Debug. Changes apply at once and are kept in the browser's storage on that device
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

## Credits

Three.js (MIT, see `vendor/THREE-LICENSE.txt`). Fonts: Rye and Saira Condensed (OFL, see `fonts/LICENSE.txt`).
Models generated with Tripo.
