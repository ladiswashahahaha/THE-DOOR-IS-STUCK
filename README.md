# THE DOOR IS STUCK

A first-person tactical shooter for the browser. Five attackers want to leave a smoke alarm with a dying battery somewhere in a building at night. Five defenders would rather not listen to it. You play one of the ten; bots play the rest.

**Play:** https://ladiswashahahaha.github.io/THE-DOOR-IS-STUCK/ (once GitHub Pages is on: Settings, Pages, Deploy from a branch, this branch, `/ (root)`).

## How it plays

- First to three rounds. The sides swap every round. Attackers hold **F** at site A or B to leave the alarm (4 seconds), then keep everyone off it for 45 seconds; or they take out every defender. Defenders win when time runs out, when no attackers are left, or by taking the battery out (6 seconds).
- Four buildings, each with two or three floors and two sites: 14 Larch Close (a house), The Adequate Hotel, Gnome & Sons (a gnome factory) and Whisper Street Library. Pick one, or *Any*, when you start a match.
- Every round starts with 30 seconds of setup that nobody can skip. Attackers drive a drone in through steel slots low in the walls, which only a drone fits through, and click to mark defenders. Defenders get ready and shoot drones.
- You see everything through a camera on your chest. There is no crosshair: the gun has weight, lags behind your hands and shoots where the barrel points (`Arms` in `js/bodycam.js`).
- Z lies down, X walks quietly, holding F at an open doorway or window as a defender boards it up. Boards take three kicks, or bullets.
- Shut doors are stuck: kick them (**V**) until they give. Thin walls can be shot through, kicked in and blown open. Defenders can bolt steel over two of them; only a breaching charge gets through that.
- Six operators: HINGES, FOGHORN and EAVESDROP attack; LANDLORD, PLASTERS and CURTAINS defend.
- WASD to move, Shift to sprint, C to crouch (Ctrl works too, but only in full screen in Chrome and Edge: anywhere else Ctrl+W would close the tab), Q/E to lean, Space to climb through windows, right mouse to aim, G for your gadget. The full list, with controller buttons, is under *How to play* in the game.

## For whoever works on it

No build step: it is plain files, and `npm start` serves them at http://localhost:8000. `npm test` plays rounds without a screen.

| File | What it is |
| --- | --- |
| `js/maps/` | The buildings: one file each with rooms, doors, drone slots, stairs and furniture. `build.js` turns that into walls, floors, railings and lamps. To add one, write a file and list it in `js/map.js`; the tests check that every room can be reached, by people and by drones. |
| `js/map.js`, `js/world.js`, `js/brief.js` | The building in use; walls as 10 cm squares that break, floors, doors and routes over all storeys; where the bots stand, breach and go in. No graphics. |
| `js/ops.js`, `js/match.js`, `js/bots.js`, `js/drone.js` | Guns, operators and every number to tune; the rules; what bots do. No graphics. |
| `js/view.js` and `house`, `shell`, `people`, `hands`, `drones`, `bodycam`, `effects`, `light`, `materials`, `post` | Everything you see. |
| `js/hud.js`, `js/main.js`, `js/pad.js`, `js/assist.js`, `js/sound.js` | On-screen info, menus and controls, controller, sound (made in code, no recordings). |
| `tools/` | The Blender and Python scripts that made the models and textures. `people.py` makes `assets/people.glb` (packed with `pack2.mjs`). Not needed to play. |

`index.html?test` exposes the running match as `window.game`.

three.js (MIT) is in `vendor/`. Barlow Condensed (OFL) is in `assets/`. Models, textures and sounds were made for this game.
