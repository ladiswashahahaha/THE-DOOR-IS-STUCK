# THE DOOR IS STUCK

A first-person tactical shooter for the browser. Five attackers want to turn down the thermostat in a bungalow at night. Five defenders would rather they didn't. You play one of the ten; bots play the rest.

**Play:** https://ladiswashahahaha.github.io/THE-DOOR-IS-STUCK/ (once GitHub Pages is on: Settings, Pages, Deploy from a branch, this branch, `/ (root)`).

## How it plays

- First to three rounds. The sides swap every round. Attackers win by holding **F** on the thermostat for six seconds or by taking out every defender. Defenders win when time runs out or no attackers are left.
- Every round starts with 30 seconds of setup that nobody can skip. Attackers drive a drone through the house (doors have a flap at the bottom) and click to mark defenders. Defenders get ready and shoot drones.
- You see everything through a camera on your chest. There is no crosshair: the gun has weight, lags behind your hands and shoots where the barrel points (`Arms` in `js/bodycam.js`).
- Z lies down, X walks quietly, holding F at an open doorway or window as a defender boards it up. Boards take three kicks, or bullets.
- Shut doors are stuck: kick them (**V**) until they give. Thin walls can be shot through, kicked in and blown open. Defenders can bolt steel over two of them; only a breaching charge gets through that.
- Loadouts: three for each side, made of a main gun with a sight, muzzle and grip, a sidearm, one of six abilities, and twelve points spread over six stats. Ten ready-made ones to start from; bots use those.
- WASD to move, Shift to sprint, C to crouch (Ctrl works too, but only in full screen in Chrome and Edge: anywhere else Ctrl+W would close the tab), Q/E to lean, Space to climb through windows, right mouse to aim, G for your gadget. The full list, with controller buttons, is under *How to play* in the game.

## For whoever works on it

No build step: it is plain files, and `npm start` serves them at http://localhost:8000. `npm test` plays rounds without a screen.

| File | What it is |
| --- | --- |
| `js/map.js`, `js/world.js` | The house: rooms, walls as 10 cm squares that break, doors, routes. No graphics. |
| `js/ops.js`, `js/loadout.js`, `js/match.js`, `js/bots.js`, `js/drone.js` | Guns, parts, abilities, stats and every number to tune; what a loadout does; the rules; what bots do. No graphics. |
| `js/view.js` and `house`, `people`, `hands`, `drones`, `bodycam`, `effects`, `light`, `materials`, `post` | Everything you see. |
| `js/kitscreen.js`, `js/gear.js` | The loadout screen; putting guns together from their parts and taking their pictures. |
| `js/hud.js`, `js/main.js`, `js/pad.js`, `js/assist.js`, `js/sound.js` | On-screen info, menus and controls, controller, sound (made in code, no recordings). |
| `tools/` | The Blender and Python scripts that made the models and textures. `gear.py` makes `assets/gear.glb` (guns, parts and gear), `people.py` makes `assets/people.glb` (packed with `pack2.mjs`). Not needed to play. |

`index.html?test` exposes the running match as `window.game`.

three.js (MIT) is in `vendor/`. Barlow Condensed (OFL) is in `assets/`. Models, textures and sounds were made for this game.
