# THE DOOR IS STUCK

A first-person tactical shooter for the browser. Five attackers want to leave a smoke alarm with a dying battery somewhere in a building at night. Five defenders would rather not listen to it. You play one of the ten; bots play the rest. Each team can also be smaller, from one to five, and they don't have to be equal.

**Play:** https://ladiswashahahaha.github.io/THE-DOOR-IS-STUCK/ (once GitHub Pages is on: Settings, Pages, Deploy from a branch, this branch, `/ (root)`).

## How it plays

- First to three rounds. The sides swap every round. Attackers hold **F** at site A or B to leave the alarm (4 seconds), then keep everyone off it for 45 seconds; or they take out every defender. Defenders win when time runs out, when no attackers are left, or by taking the battery out (6 seconds).
- Four buildings, each with two or three floors and two sites: 14 Larch Close (a house), The Adequate Hotel, Gnome & Sons (a gnome factory) and Whisper Street Library. Pick one, or *Any*, when you start a match.
- Every round starts with 30 seconds of setup that nobody can skip. Attackers drive a drone in through steel slots low in the walls, which only a drone fits through, and click to mark defenders. Defenders get ready and shoot drones.
- You see everything through a camera on your chest. There is no crosshair: the gun has weight, lags behind your hands and shoots where the barrel points (`Arms` in `js/bodycam.js`).
- Z lies down, X walks quietly, holding F at an open doorway or window as a defender boards it up. Boards take three kicks, or bullets.
- You pick where you start: one of four places outside, or site A, site B or the middle. Attackers start behind something tall (`cover` in `js/maps/`); a test checks that no window or door has a line of sight to them.
- The power is mostly out: about one lamp in seven still works. Every gun has a flashlight (**T**). It lights up the room and gives you away; bots see worse in the dark, notice beams, and switch theirs on and off (`shine`, `seenFrom` in `js/match.js`, `js/torches.js`).
- Shut doors are stuck: kick them (**V**) until they give. Thin walls can be shot through, kicked in and blown open. Defenders can bolt steel over two of them; only a breaching charge gets through that.
- Four kinds of bots (`SKILLS` in `js/ops.js`): *Relaxed* are slow, miss a lot and aim at the body; *Serious* mostly aim at the body; *Deadly serious* often go for the head; *Yeezy* always know where you are and lock onto your head, and only smoke, flashbangs and walls help. Your own team is as good as theirs, but never knows where the enemy is without seeing or hearing them.
- Loadouts: three for each side, made of a main gun with a sight, muzzle and grip, a sidearm, one of six abilities, and twelve points spread over six stats. Ten ready-made ones to start from; bots use those.
- Ranks, a service record and gun finishes: finished rounds give experience (more against better bots), which gives ranks, and ranks and feats give 23 finishes for your guns. They only change how a gun looks. Friends in a room see each other's finishes and ranks. It is all kept in the browser (`stuck-record` in its local storage), so another browser or computer starts from nothing.
- A bullet to the head kills at once and your picture goes black. Anything else that takes the last of your health puts you on the floor, out of the fight, and you bleed out in 25 seconds (**F** lets go). Any more damage finishes you. Teammates, bots too, can drag you out of sight (**V**) and patch you up (hold **F**, 4 seconds, faster with a first aid kit). Once you are dead you see the last seconds again from the camera of whoever got you. Bots die the same way.
- WASD to move, Shift to sprint, C to crouch (Ctrl works too, but only in full screen in Chrome and Edge: anywhere else Ctrl+W would close the tab), Q/E to lean, hold F at an outside wall to go up it on a rope (attackers; W and S to climb, Space to climb in), Space to climb through windows and over low things (slowly and quietly when crouched or walking quietly), right mouse to aim, G for your gadget. The full list, with controller buttons, is under *How to play* in the game.
- Rooms with friends: a five-letter code or a link, one to five people a side, bots in the free places. The browsers talk to each other directly; the free PeerJS matchmaker only introduces them. There is no relay, so some networks can't reach each other. The host's computer runs the match, and the room ends when the host leaves.

## For whoever works on it

No build step: it is plain files, and `npm start` serves them at http://localhost:8000. `npm test` plays rounds without a screen.

| File | What it is |
| --- | --- |
| `js/maps/` | The buildings: one file each with rooms, doors, drone slots, stairs and furniture. `build.js` turns that into walls, floors, railings and lamps. To add one, write a file and list it in `js/map.js`; the tests check that every room can be reached, by people and by drones. |
| `js/map.js`, `js/world.js`, `js/brief.js` | The building in use; walls as 10 cm squares that break, floors, doors and routes over all storeys; where the bots stand, breach and go in. No graphics. |
| `js/ops.js`, `js/loadout.js`, `js/match.js`, `js/bots.js`, `js/drone.js` | Guns, parts, abilities, stats and every number to tune; what a loadout does; the rules; what bots do. No graphics. |
| `js/view.js` and `house`, `shell`, `people`, `body`, `moves`, `hands`, `arms`, `torches`, `drones`, `bodycam`, `effects`, `light`, `materials`, `post` | Everything you see. |
| `js/net.js`, `js/friends.js`, `js/rooms.js` | Playing online: the connection and the code (from OOPSIE DAISIES); who is in the room, the settings and the rounds; the screens for it. |
| `js/relay.js`, `js/mirror.js`, `js/online.js`, `js/pack.js` | The host runs the real match and tells the others what changed; the others show it and work out only their own person ahead of the answer; what both sides agree on; writing things down small. Change the building only through the methods of `World`, or the others won't see it. Raise `TALK` in `js/friends.js` when the messages change. No graphics. |
| `js/bleed.js`, `js/replay.js`, `js/ending.js`, `js/blood.js` | Dying: headshots, bleeding out, dragging and patching up, and when bots do it (rules, no graphics); recording the last seconds and playing them back (no graphics); what you see when it happens to you; the pools and smears on the floor. |
| `js/kitscreen.js`, `js/plan.js`, `js/gear.js` | The loadout screen; the small plan where you pick your start; putting guns together from their parts and taking their pictures. |
| `js/career.js`, `js/skins.js` | What you have done so far: experience, ranks and statistics, counted from the events of a match (`hear`, once per step) and kept when a round ends; every finish and what it takes. No graphics. A new finish is one line in `SKINS`. |
| `js/record.js`, `js/paint.js` | The service record, what a match was worth, the rank signs; and the paint on the guns, a pattern worked out in the shader without any pictures. A new gun gets painted by itself if its steel is called `gunmetal` and the rest `polymer` or `walnut`. |
| `js/flair.js` | Menus with some life in them: the front door that gets kicked in (`#door`), the score between rounds, the results, small sounds. Pictures in `assets/ui/`; the door is made by `tools/door.py`, the buildings are screenshots. Everything respects the "reduce motion" setting. |
| `js/hud.js`, `js/main.js`, `js/pad.js`, `js/assist.js`, `js/sound.js` | On-screen info, menus and controls, controller, sound (real recordings, muffled by walls and led round through doorways). `js/takes.js` is the list of recordings, written by `tools/sounds.py`. |
| `tools/` | The Blender and Python scripts that made the models and textures. `gear.py` makes `assets/gear.glb` (guns, parts and gear), `people.py` makes `assets/people.glb` (packed with `pack2.mjs`). `soldiers.py` makes the people. `furniture.py` makes `assets/furniture.glb` (furniture, hedges, trees and plants) from downloaded scans. Not needed to play. |

`index.html?test` exposes the running match as `window.game`.

three.js (MIT) is in `vendor/`. Barlow Condensed (OFL) is in `assets/`. The people and their recorded movements come from the [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, see `assets/men/LICENSE.txt`), changed for this game. Brick, wood, plaster, concrete, tiles, roof, carpet and grass are scans from [Poly Haven](https://polyhaven.com) (CC0), recoloured by `tools/scans.py`. The Ultra picture setting loads a sharper set from `assets/tex/fine/` (13 MB), made by the same script with `2k` after it. Most of the furniture, the garden gnome, the covered car, the hedges, trees and plants are also Poly Haven scans (CC0), slimmed down by `tools/furniture.py`. The sounds are real recordings, all CC0, mostly from the Free Firearm Sound Library and OpenGameArt (see `assets/sound/LICENSE.txt`), cut by `tools/sounds.py`. All other models and textures were made for it.
