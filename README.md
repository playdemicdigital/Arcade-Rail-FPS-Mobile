# Rivet Gulch

An arcade rail shooter for phones. You walk automatically through a wild west town, a mine and a canyon.
The left thumb aims with a joystick, the right thumb presses FIRE. Six stages, two bosses.

It is a plain web page: no build step. Open `index.html` from any web server.
On its own web address it installs as an app (Add to Home Screen) and plays offline through `sw.js`.
When you publish changed files, bump `VERSION` in `sw.js`.

## Files

| File | What it holds |
| --- | --- |
| `js/config.js` | Tuning: guns, robots, stages and their waves, the look of each stage, model slots and their Tripo prompts. |
| `js/main.js` | Start-up, the frame loop, and the director that walks you from fight to fight. |
| `js/world.js` | Renderer, the rail, and the scenery generators (town, mine, canyon). |
| `js/entities.js` | Robots, bosses, thrown dynamite, TNT, tin cans, supply crates, and hit detection. |
| `js/player.js` | Camera, aiming and aim assist, guns. |
| `js/models.js` | Built-in stand-in models and the GLB loader. |
| `js/hud.js`, `js/ui.js`, `js/input.js` | In-game display, menus, touch controls. |
| `js/fx.js`, `js/audio.js` | Particles and synthesized sound. |
| `models/` | The Tripo models, one base64 text file per slot, listed in `models/index.json`. |
| `posters/` | Portraits for the stage posters. |

## Models

Every robot, gun and prop is a slot: `gunslinger`, `sharpshooter`, `buzzard`, `roller`, `bruiser`, `boilerbill`,
`ironbaron`, `revolver`, `scattergun`, `rattler`, `tnt`, `crate`. A slot shows a built-in stand-in until it has a model.

The shipped models were generated with Tripo (text to model, P2 series). The gunslinger and sharpshooter are
rigged and carry three clips: `idle`, `walk` and `shoot`. Models are stored as base64 text (`name.glb.txt`)
because some hosts will not serve `.glb` files; a plain `.glb` in `models/index.json` also works where the host allows it.

    { "gunslinger": { "file": "gunslinger.glb.txt", "turn": 3 } }

`turn` is the number of quarter turns that makes the model face forward. Loaded models are scaled to the slot's
`fit` size from `config.js`, centred and set on the ground. Textures above 1024 px are scaled down on load.

A player can also load their own GLB into a slot from the Models screen. That copy stays in their browser only.

## Credits

Three.js (MIT, see `vendor/THREE-LICENSE.txt`). Fonts: Rye and Saira Condensed (OFL, see `fonts/LICENSE.txt`).
Models generated with Tripo.
