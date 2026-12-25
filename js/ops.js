// What people carry, what they are good at, and the numbers behind it all.

// damage: to the body, up close. far: metres after which it drops, down to 60%. spread: radians, standing still from the hip. kick: how much it climbs.
// burst: rounds from one pull of the trigger, gap: seconds before the next. pierce: how much of a bullet is left after a soft wall, 0.68 for most.
// hole: how big a hole one bullet leaves in a soft wall. weight: how slowly it follows your hands. raise: seconds to get it up to your eye. loud: metres a shot can be heard.
export const GUNS = {
  rifle: { slot: 'main', type: 'Assault rifle', name: 'Kessler K5', damage: 34, delay: 0.088, clip: 30, spare: 120, reload: 2.9, spread: 0.035, kick: 0.0105, auto: true, pellets: 1, far: 24, hole: 0.07, zoom: 1.7, move: 0.95, weight: 1, raise: 0.3, loud: 30, tip: 'Good at everything, best at nothing.' },
  smg: { slot: 'main', type: 'Submachine gun', name: 'Varga 9', damage: 25, delay: 0.068, clip: 32, spare: 128, reload: 2.6, spread: 0.03, kick: 0.007, auto: true, pellets: 1, far: 14, hole: 0.06, zoom: 1.45, move: 1.03, weight: 0.75, raise: 0.24, loud: 26, tip: 'Fast and easy to hold. Weak across a big room.' },
  shotgun: { slot: 'main', type: 'Shotgun', name: 'Dunmore 12', damage: 17, delay: 0.62, clip: 6, spare: 30, reload: 3, spread: 0.062, kick: 0.045, auto: false, pellets: 9, far: 7, hole: 0.15, zoom: 1.2, move: 1.0, weight: 1.15, raise: 0.32, loud: 32, tip: 'One shot in a doorway. Also opens thin walls.' },
  marksman: { slot: 'main', type: 'Marksman rifle', name: 'Halden 308', damage: 62, delay: 0.24, clip: 10, spare: 50, reload: 3.1, spread: 0.055, kick: 0.027, auto: false, pellets: 1, far: 40, hole: 0.1, zoom: 1.9, move: 0.91, weight: 1.3, raise: 0.4, loud: 34, tip: 'One shot per pull and two hits to finish. Heavy, so it turns slowly.' },
  lmg: { slot: 'main', type: 'Machine gun', name: 'Kessler K5-L', damage: 31, delay: 0.082, clip: 80, spare: 160, reload: 4.8, spread: 0.052, kick: 0.0125, auto: true, pellets: 1, far: 26, hole: 0.08, zoom: 1.6, move: 0.85, weight: 1.6, raise: 0.48, loud: 34, tip: 'Eighty rounds for shooting through walls. Slow to carry, raise and reload.' },
  carbine: { slot: 'main', type: 'Burst rifle', name: 'Kessler K3', damage: 32, delay: 0.062, burst: 3, gap: 0.3, clip: 30, spare: 120, reload: 2.8, spread: 0.032, kick: 0.0088, auto: false, pellets: 1, far: 27, hole: 0.07, zoom: 1.7, move: 0.96, weight: 1, raise: 0.29, loud: 30, tip: 'Three rounds for every pull. All three finish almost anyone.' },
  pdw: { slot: 'main', type: 'Compact SMG', name: 'Varga PD', damage: 23, delay: 0.063, pierce: 0.92, clip: 40, spare: 120, reload: 2.7, spread: 0.033, kick: 0.0062, auto: true, pellets: 1, far: 17, hole: 0.045, zoom: 1.4, move: 1.02, weight: 0.7, raise: 0.23, loud: 26, tip: 'Small, sharp rounds that hardly slow down in a wall. Forty of them.' },
  autoshotgun: { slot: 'main', type: 'Automatic shotgun', name: 'Dunmore 12M', damage: 13, delay: 0.27, clip: 8, spare: 32, reload: 3.1, spread: 0.075, kick: 0.036, auto: false, pellets: 9, far: 6, hole: 0.13, zoom: 1.2, move: 0.96, weight: 1.3, raise: 0.36, loud: 32, tip: 'Eight shells as fast as you can pull. Useless past the end of the hall.' },
  bolt: { slot: 'main', type: 'Hunting rifle', name: 'Halden 6', damage: 106, delay: 1.3, pierce: 0.86, clip: 5, spare: 25, reload: 3.1, spread: 0.06, kick: 0.04, auto: false, pellets: 1, far: 46, hole: 0.11, zoom: 2, move: 0.94, weight: 1.35, raise: 0.42, loud: 36, tip: 'One hit to the body is enough for most. Then you work the bolt.' },
  pistol: { slot: 'side', type: 'Pistol', name: 'Varga P45', damage: 38, delay: 0.17, clip: 11, spare: 44, reload: 2, spread: 0.022, kick: 0.018, auto: false, pellets: 1, far: 14, hole: 0.06, zoom: 1.3, move: 1.08, weight: 0.5, raise: 0.19, loud: 26, tip: 'Steady and quick to reload.' },
  revolver: { slot: 'side', type: 'Revolver', name: 'Dunmore .357', damage: 68, delay: 0.42, clip: 6, spare: 24, reload: 4, spread: 0.028, kick: 0.05, auto: false, pellets: 1, far: 18, hole: 0.09, zoom: 1.35, move: 1.05, weight: 0.65, raise: 0.25, loud: 32, tip: 'Six heavy rounds. Two hits finish almost anyone.' },
  autopistol: { slot: 'side', type: 'Machine pistol', name: 'Varga 9S', damage: 20, delay: 0.055, clip: 20, spare: 80, reload: 2.1, spread: 0.042, kick: 0.013, auto: true, pellets: 1, far: 9, hole: 0.05, zoom: 1.25, move: 1.07, weight: 0.55, raise: 0.2, loud: 24, tip: 'Empties itself in a second. Stay close.' },
  hush: { slot: 'side', type: 'Silenced pistol', name: 'Halden .22', damage: 30, delay: 0.16, clip: 10, spare: 40, reload: 2, spread: 0.017, kick: 0.007, auto: false, pellets: 1, far: 10, hole: 0.035, zoom: 1.35, move: 1.07, weight: 0.6, raise: 0.21, loud: 6, quiet: true, tip: 'Nobody in the next room hears it. Aim for the head.' },
  sawnoff: { slot: 'side', type: 'Sawn-off shotgun', name: 'Dunmore Short', damage: 16, delay: 0.26, clip: 2, spare: 14, reload: 3.1, spread: 0.11, kick: 0.07, auto: false, pellets: 9, far: 3.5, hole: 0.14, zoom: 1.1, move: 1.05, weight: 0.7, raise: 0.25, loud: 34, tip: 'Two shells, one room. Knocks holes in thin walls too.' },
};
/** What goes on the main gun. Each one multiplies some of the gun's numbers; zoom sets it. */
export const PARTS = {
  sight: {
    dot: { name: 'Red dot', tip: 'Clear and simple.', by: {} },
    holo: { name: 'Holographic', tip: 'Up faster and a wider view, but less zoom.', by: { raise: 0.78, zoom: 0.88, weight: 1.04 } },
    scope: { name: '2.5x scope', tip: 'For long rooms. Heavier, and slower to raise.', by: { raise: 1.4, weight: 1.15 }, zoom: 2.5 },
  },
  muzzle: {
    none: { name: 'Bare barrel', tip: 'Nothing gained, nothing lost.', by: {} },
    suppressor: { name: 'Suppressor', tip: 'Heard only from close by, and hardly any flash. Hits softer, and adds weight.', by: { loud: 0.32, weight: 1.1, damage: 0.88, far: 0.85 }, quiet: true },
    brake: { name: 'Muzzle brake', tip: 'Climbs much less. Even louder.', by: { kick: 0.72, loud: 1.2 } },
  },
  grip: {
    none: { name: 'No grip', tip: 'Lightest.', by: {} },
    vertical: { name: 'Vertical grip', tip: 'Steadier when you keep firing.', by: { kick: 0.85, climb: 0.7, move: 0.985, weight: 1.05 } },
    stop: { name: 'Hand stop', tip: 'Gun comes up faster.', by: { raise: 0.8 } },
    laser: { name: 'Laser', tip: 'A dot where the barrel points, so you can shoot from the hip. Everyone sees it.', by: { spread: 0.6 }, laser: true },
  },
};
/** One per person. count: how many you carry. */
export const ABILITIES = {
  charge: { side: 'attack', name: 'Breaching Charge', count: 2, tip: 'Stick it on a wall or door and stand back. Makes a doorway, even through steel.' },
  flash: { side: 'attack', name: 'Flashbang', count: 3, tip: 'Blinds and deafens anyone who sees it go off, you included.' },
  smoke: { side: 'attack', name: 'Smoke Grenade', count: 2, tip: 'Fourteen seconds of cover nobody can see through, bots included.' },
  frag: { side: 'attack', name: 'Frag Grenade', count: 2, tip: 'Goes off after three seconds. Hurts everyone near it and holes thin walls.' },
  ram: { side: 'attack', name: 'Battering Ram', count: 5, tip: 'Opens any door in one hit, and knocks a hole in thin walls.' },
  mic: { side: 'attack', name: 'Wall Microphone', count: 3, tip: 'Hold still and listen. Marks where people are now, not where they go next.' },
  shield: { side: 'attack', name: 'Ballistic Shield', count: 1, tip: 'Stops bullets from the front while you use your sidearm. Your legs show unless you crouch, and it cracks in the end.' },
  cutter: { side: 'attack', name: 'Cutting Torch', count: 3, tip: 'Burns a hole to look and shoot through, in thin walls, doors and steel. Hardly makes a sound.' },
  spreader: { side: 'attack', name: 'Door Spreader', count: 4, tip: 'Pumps any shut door or boards open, wedged or not. Slow, but the next room won\'t hear it.' },
  snake: { side: 'attack', name: 'Fibre-Optic Camera', count: 4, tip: 'Look into the next room from under the door or through a thin wall. Marks whoever you see for your team.' },
  spikes: { side: 'defend', name: 'Caltrops', count: 3, tip: 'Steel spikes for the floor. They hurt, slow people down and give them away.' },
  firstaid: { side: 'defend', name: 'First Aid Kit', count: 3, tip: 'Patches up you and anyone standing close. Takes a moment, so find cover.' },
  camera: { side: 'defend', name: 'Hidden Camera', count: 3, tip: 'A camera inside a garden gnome. Points out attackers who walk past until they shoot it.' },
  extinguisher: { side: 'defend', name: 'Fire Extinguisher', count: 3, tip: 'Fills a doorway with white powder for nine seconds. Nobody sees through it.' },
  wedge: { side: 'defend', name: 'Door Wedge', count: 3, tip: 'Jams a shut door. It takes three more kicks to open.' },
  wire: { side: 'defend', name: 'Barbed Wire', count: 3, tip: 'A roll for the floor. Attackers wade through at half speed, and it rattles. Two blows flatten it.' },
  satchel: { side: 'defend', name: 'Remote Charge', count: 2, tip: 'Throw it, wait, and press again to set it off. It breaks thin walls, and they can shoot it.' },
  mantlet: { side: 'defend', name: 'Folding Screen', count: 2, tip: 'A steel plate on feet, waist high. Stops every bullet, but explosions knock it flat and people climb over.' },
  floodlight: { side: 'defend', name: 'Motion Floodlight', count: 2, tip: 'Comes on when an attacker moves in front of it, and marks them. Creeping past works, and so does shooting it.' },
  tripwire: { side: 'defend', name: 'Tripwire Flash', count: 2, tip: 'Put it across a doorway. Whoever walks into it goes blind.' },
};
/** Six things to be good at. Two points in each is an ordinary person. */
export const STATS = {
  tough: { name: 'Toughness', tip: 'More health' },
  speed: { name: 'Speed', tip: 'Move faster' },
  aim: { name: 'Steady aim', tip: 'Less recoil and sway' },
  hands: { name: 'Quick hands', tip: 'Reload, swap and raise faster' },
  quiet: { name: 'Light feet', tip: 'Footsteps carry less' },
  tools: { name: 'Tools', tip: 'Gear, steel and objectives go faster' },
};
export const POINTS = { all: 12, most: 5, usual: 2 };

const kit = (gun, parts, arm, ability, stats) => { const [sight, muzzle, grip] = parts.split(' '), [tough, speed, aim, hands, quiet, tools] = stats; return { gun, sight, muzzle, grip, arm, ability, stats: { tough, speed, aim, hands, quiet, tools } }; };
/** Ready-made loadouts. Bots pick from these, and they are where yours start. */
export const OPS = {
  hinges: { side: 'attack', name: 'HINGES', role: 'Makes doorways', ...kit('rifle', 'dot brake vertical', 'pistol', 'charge', [2, 1, 3, 2, 1, 3]) },
  foghorn: { side: 'attack', name: 'FOGHORN', role: 'First through the door', ...kit('smg', 'holo none laser', 'pistol', 'flash', [3, 3, 1, 3, 1, 1]) },
  eavesdrop: { side: 'attack', name: 'EAVESDROP', role: 'Listens at walls', ...kit('shotgun', 'dot none none', 'autopistol', 'mic', [2, 2, 1, 1, 4, 2]) },
  chimney: { side: 'attack', name: 'CHIMNEY', role: 'Covers the way across', ...kit('marksman', 'scope brake none', 'autopistol', 'smoke', [1, 2, 4, 2, 2, 1]) },
  knocker: { side: 'attack', name: 'KNOCKER', role: 'Doesn\'t wait to be let in', ...kit('lmg', 'dot none vertical', 'pistol', 'ram', [4, 1, 3, 1, 0, 3]) },
  keyhole: { side: 'attack', name: 'KEYHOLE', role: 'Knows who is behind the wall', ...kit('pdw', 'holo suppressor stop', 'hush', 'snake', [1, 3, 2, 2, 3, 1]) },
  plumber: { side: 'attack', name: 'PLUMBER', role: 'Comes in where there was no way in', ...kit('carbine', 'dot none stop', 'sawnoff', 'cutter', [2, 2, 2, 2, 1, 3]) },
  tortoise: { side: 'attack', name: 'TORTOISE', role: 'Slowly, but from the front', ...kit('smg', 'dot none none', 'autopistol', 'shield', [4, 2, 1, 3, 0, 2]) },
  locksmith: { side: 'attack', name: 'LOCKSMITH', role: 'Lets everybody in, quietly', ...kit('shotgun', 'dot suppressor stop', 'hush', 'spreader', [2, 2, 1, 1, 3, 3]) },
  pothole: { side: 'attack', name: 'POTHOLE', role: 'Leaves a mark', ...kit('autoshotgun', 'holo none vertical', 'revolver', 'frag', [3, 2, 1, 2, 1, 3]) },
  landlord: { side: 'defend', name: 'LANDLORD', role: 'Discourages guests', ...kit('shotgun', 'dot none laser', 'revolver', 'spikes', [4, 1, 1, 2, 1, 3]) },
  plasters: { side: 'defend', name: 'PLASTERS', role: 'Patches people up', ...kit('smg', 'dot none vertical', 'pistol', 'firstaid', [2, 2, 2, 2, 2, 2]) },
  curtains: { side: 'defend', name: 'CURTAINS', role: 'Watches the street', ...kit('rifle', 'scope suppressor none', 'pistol', 'camera', [1, 2, 3, 2, 3, 1]) },
  doorstop: { side: 'defend', name: 'DOORSTOP', role: 'Keeps it shut', ...kit('lmg', 'dot none vertical', 'pistol', 'wedge', [3, 0, 3, 1, 1, 4]) },
  doormat: { side: 'defend', name: 'DOORMAT', role: 'Waits for you to step on it', ...kit('smg', 'holo suppressor stop', 'autopistol', 'tripwire', [1, 3, 1, 3, 3, 1]) },
  kitchen: { side: 'defend', name: 'KITCHEN', role: 'Something is always on fire', ...kit('carbine', 'dot none vertical', 'revolver', 'extinguisher', [2, 2, 2, 2, 2, 2]) },
  neighbour: { side: 'defend', name: 'NEIGHBOUR', role: 'Sees everything, says nothing', ...kit('bolt', 'scope none none', 'hush', 'floodlight', [1, 2, 4, 2, 2, 1]) },
  hedge: { side: 'defend', name: 'HEDGE', role: 'Hard to get through', ...kit('autoshotgun', 'holo none stop', 'sawnoff', 'wire', [3, 1, 1, 3, 1, 3]) },
  postman: { side: 'defend', name: 'POSTMAN', role: 'Leaves a parcel in the hall', ...kit('pdw', 'dot none laser', 'autopistol', 'satchel', [2, 2, 1, 3, 2, 2]) },
  carpenter: { side: 'defend', name: 'CARPENTER', role: 'Brings a wall along', ...kit('marksman', 'dot brake vertical', 'revolver', 'mantlet', [2, 1, 4, 2, 0, 3]) },
};
export const opsOf = (side) => Object.entries(OPS).filter(([, o]) => o.side === side).map(([id, o]) => ({ id, ...o }));
export const TEAM_NAMES = { attack: 'Attackers', defend: 'Defenders' };
export const NAMES = ['Gary', 'Denise', 'Colin', 'Maureen', 'Keith', 'Barb', 'Nigel', 'Linda', 'Trevor', 'Pam', 'Clive', 'Sandra'];

export const RULES = { size: 5, wins: 3, prep: 30, action: 180, calm: 8, end: 5.5, plant: 4, defuse: 6, fuse: 45, plates: 2, seal: 3.4, board: 2.6, rope: 1.7, unboard: 1.8, health: 100 };
export const PACE = { run: 4.5, walk: 2.85, creep: 1.45, crawl: 0.8, quiet: 1.7, aim: 1.75 };

// How good the bots are. react: seconds before they shoot at someone they just saw. miss: how far off they aim, in radians.
// settle: how quickly that gets better while they keep looking at you. turn: radians per second. head: how often they go for the
// head; otherwise they aim at the body, low metres under the chest. rest: how long they wait between bursts. keep: seconds before
// they lose track of someone who is out of sight. hears: how far they hear, as a share of how far a sound goes. walls: how often
// they shoot on at someone who just went behind one. knows: they always know where the people on the other team are, in the dark too
// (smoke and flashbangs still work). Bots on both teams are equally good.
export const SKILLS = {
  easy: { name: 'Relaxed', about: 'Slow to react, they miss a lot, and they lose track of you.', react: 1.25, miss: 0.13, settle: 0.25, turn: 2.8, head: 0, low: 0.22, rest: 2.4, keep: 0.5, hears: 0.65, walls: 0 },
  normal: { name: 'Serious', about: 'A fair fight. They mostly aim at the body.', react: 0.65, miss: 0.075, settle: 0.5, turn: 4.8, head: 0.06, low: 0.16, rest: 1.5, keep: 0.9, hears: 0.85, walls: 0.15 },
  hard: { name: 'Deadly serious', about: 'Fast, accurate, and they often go for the head.', react: 0.25, miss: 0.024, settle: 0.9, turn: 9, head: 0.64, low: 0, rest: 1, keep: 1.2, hears: 1, walls: 0.6 },
  yeezy: { name: 'Yeezy', about: 'They know where you are, and they lock onto your head. Smoke and flashbangs still work.', react: 0.1, miss: 0.006, settle: 0.9, turn: 16, head: 1, low: 0, rest: 0.6, keep: 1.2, hears: 1, walls: 0.8, knows: true },
};
