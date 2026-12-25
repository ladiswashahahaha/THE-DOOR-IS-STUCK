// What people carry, what they are good at, and the numbers behind it all.

// damage: to the body, up close. far: metres after which it drops, down to 60%. spread: radians, standing still from the hip. kick: how much it climbs.
// hole: how big a hole one bullet leaves in a soft wall. weight: how slowly it follows your hands. raise: seconds to get it up to your eye. loud: metres a shot can be heard.
export const GUNS = {
  rifle: { slot: 'main', type: 'Assault rifle', name: 'Kessler K5', damage: 34, delay: 0.088, clip: 30, spare: 120, reload: 2.4, spread: 0.035, kick: 0.0105, auto: true, pellets: 1, far: 24, hole: 0.07, zoom: 1.7, move: 0.95, weight: 1, raise: 0.3, loud: 30, sound: 'rifle', tip: 'Good at everything, best at nothing.' },
  smg: { slot: 'main', type: 'Submachine gun', name: 'Varga 9', damage: 25, delay: 0.068, clip: 32, spare: 128, reload: 2.0, spread: 0.03, kick: 0.007, auto: true, pellets: 1, far: 14, hole: 0.06, zoom: 1.45, move: 1.03, weight: 0.75, raise: 0.24, loud: 26, sound: 'smg', tip: 'Fast and easy to hold. Weak across a big room.' },
  shotgun: { slot: 'main', type: 'Shotgun', name: 'Dunmore 12', damage: 17, delay: 0.62, clip: 6, spare: 30, reload: 2.9, spread: 0.062, kick: 0.045, auto: false, pellets: 9, far: 7, hole: 0.15, zoom: 1.2, move: 1.0, weight: 1.15, raise: 0.32, loud: 32, sound: 'shotgun', tip: 'One shot in a doorway. Also opens thin walls.' },
  marksman: { slot: 'main', type: 'Marksman rifle', name: 'Halden 308', damage: 62, delay: 0.24, clip: 10, spare: 50, reload: 2.7, spread: 0.055, kick: 0.027, auto: false, pellets: 1, far: 40, hole: 0.1, zoom: 1.9, move: 0.91, weight: 1.3, raise: 0.4, loud: 34, sound: 'heavy', tip: 'One shot per pull and two hits to finish. Heavy, so it turns slowly.' },
  lmg: { slot: 'main', type: 'Machine gun', name: 'Kessler K5-L', damage: 31, delay: 0.082, clip: 80, spare: 160, reload: 4.6, spread: 0.052, kick: 0.0125, auto: true, pellets: 1, far: 26, hole: 0.08, zoom: 1.6, move: 0.85, weight: 1.6, raise: 0.48, loud: 34, sound: 'rifle', tip: 'Eighty rounds for shooting through walls. Slow to carry, raise and reload.' },
  pistol: { slot: 'side', type: 'Pistol', name: 'Varga P45', damage: 38, delay: 0.17, clip: 11, spare: 44, reload: 1.5, spread: 0.022, kick: 0.018, auto: false, pellets: 1, far: 14, hole: 0.06, zoom: 1.3, move: 1.08, weight: 0.5, raise: 0.19, loud: 26, sound: 'pistol', tip: 'Steady and quick to reload.' },
  revolver: { slot: 'side', type: 'Revolver', name: 'Dunmore .357', damage: 68, delay: 0.42, clip: 6, spare: 24, reload: 2.8, spread: 0.028, kick: 0.05, auto: false, pellets: 1, far: 18, hole: 0.09, zoom: 1.35, move: 1.05, weight: 0.65, raise: 0.25, loud: 32, sound: 'heavy', tip: 'Six heavy rounds. Two hits finish almost anyone.' },
  autopistol: { slot: 'side', type: 'Machine pistol', name: 'Varga 9S', damage: 20, delay: 0.055, clip: 20, spare: 80, reload: 1.8, spread: 0.042, kick: 0.013, auto: true, pellets: 1, far: 9, hole: 0.05, zoom: 1.25, move: 1.07, weight: 0.55, raise: 0.2, loud: 24, sound: 'smg', tip: 'Empties itself in a second. Stay close.' },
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
  charge: { side: 'attack', name: 'Breaching Charge', count: 2, tip: 'Stick it on a wall or door and stand back. The only thing that gets through steel.' },
  flash: { side: 'attack', name: 'Flashbang', count: 3, tip: 'Blinds and deafens anyone who sees it go off, you included.' },
  smoke: { side: 'attack', name: 'Smoke Grenade', count: 2, tip: 'Fourteen seconds of cover nobody can see through, bots included.' },
  frag: { side: 'attack', name: 'Frag Grenade', count: 2, tip: 'Goes off after three seconds. Hurts everyone near it and holes thin walls.' },
  ram: { side: 'attack', name: 'Battering Ram', count: 5, tip: 'Opens any door in one hit, and knocks a hole in thin walls.' },
  mic: { side: 'attack', name: 'Wall Microphone', count: 3, tip: 'Hold still and listen. Marks where people are now, not where they go next.' },
  spikes: { side: 'defend', name: 'Caltrops', count: 3, tip: 'Steel spikes for the floor. They hurt, slow people down and give them away.' },
  firstaid: { side: 'defend', name: 'First Aid Kit', count: 3, tip: 'Patches up you and anyone standing close. Takes a moment, so find cover.' },
  camera: { side: 'defend', name: 'Hidden Camera', count: 3, tip: 'A camera inside a garden gnome. Points out attackers who walk past until they shoot it.' },
  extinguisher: { side: 'defend', name: 'Fire Extinguisher', count: 3, tip: 'Fills a doorway with white powder for nine seconds. Nobody sees through it.' },
  wedge: { side: 'defend', name: 'Door Wedge', count: 3, tip: 'Jams a shut door. It takes three more kicks to open.' },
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
  landlord: { side: 'defend', name: 'LANDLORD', role: 'Discourages guests', ...kit('shotgun', 'dot none laser', 'revolver', 'spikes', [4, 1, 1, 2, 1, 3]) },
  plasters: { side: 'defend', name: 'PLASTERS', role: 'Patches people up', ...kit('smg', 'dot none vertical', 'pistol', 'firstaid', [2, 2, 2, 2, 2, 2]) },
  curtains: { side: 'defend', name: 'CURTAINS', role: 'Watches the street', ...kit('rifle', 'scope suppressor none', 'pistol', 'camera', [1, 2, 3, 2, 3, 1]) },
  doorstop: { side: 'defend', name: 'DOORSTOP', role: 'Keeps it shut', ...kit('lmg', 'dot none vertical', 'pistol', 'wedge', [3, 0, 3, 1, 1, 4]) },
  doormat: { side: 'defend', name: 'DOORMAT', role: 'Waits for you to step on it', ...kit('smg', 'holo suppressor stop', 'autopistol', 'tripwire', [1, 3, 1, 3, 3, 1]) },
};
export const opsOf = (side) => Object.entries(OPS).filter(([, o]) => o.side === side).map(([id, o]) => ({ id, ...o }));
export const TEAM_NAMES = { attack: 'Attackers', defend: 'Defenders' };
export const NAMES = ['Gary', 'Denise', 'Colin', 'Maureen', 'Keith', 'Barb', 'Nigel', 'Linda', 'Trevor', 'Pam', 'Clive', 'Sandra'];

export const RULES = { size: 5, wins: 3, prep: 30, action: 180, calm: 8, end: 5.5, plant: 4, defuse: 6, fuse: 45, plates: 2, seal: 2.6, board: 1.7, rope: 1.1, unboard: 1.1, health: 100 };
export const PACE = { run: 4.5, walk: 2.85, creep: 1.45, crawl: 0.8, quiet: 1.7, aim: 1.75 };

// react: seconds before they shoot at someone they just saw. miss: how far off they aim, in radians. turn: radians per second.
export const SKILLS = {
  easy: { name: 'Relaxed', react: 0.85, miss: 0.075, turn: 3.4, head: 0.06, walls: 0 },
  normal: { name: 'Serious', react: 0.48, miss: 0.044, turn: 5.5, head: 0.16, walls: 0.25 },
  hard: { name: 'Deadly serious', react: 0.25, miss: 0.024, turn: 9, head: 0.32, walls: 0.6 },
};
