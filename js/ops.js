// Who you can be, what they carry, and the numbers behind it all.

// damage: to the body, up close. far: metres after which it drops, down to 60%. spread: radians, standing still from the hip. kick: how much it climbs.
// weight: how slowly it follows your hands. raise: seconds to get it up to your eye.
// hole: how big a hole one bullet leaves in a soft wall.
export const GUNS = {
  rifle: { name: 'Compliance 5.56', damage: 34, delay: 0.088, clip: 30, spare: 120, reload: 2.4, spread: 0.035, kick: 0.0105, auto: true, pellets: 1, far: 24, hole: 0.07, zoom: 1.7, move: 0.95, weight: 1, raise: 0.3, sound: 'rifle' },
  smg: { name: 'Quiet Word 9mm', damage: 25, delay: 0.068, clip: 32, spare: 128, reload: 2.0, spread: 0.03, kick: 0.007, auto: true, pellets: 1, far: 14, hole: 0.06, zoom: 1.45, move: 1.03, weight: 0.75, raise: 0.24, sound: 'smg' },
  shotgun: { name: 'Door Opener 12ga', damage: 17, delay: 0.62, clip: 6, spare: 30, reload: 2.9, spread: 0.062, kick: 0.045, auto: false, pellets: 9, far: 7, hole: 0.15, zoom: 1.2, move: 1.0, weight: 1.15, raise: 0.32, sound: 'shotgun' },
  pistol: { name: 'Plan B .45', damage: 38, delay: 0.17, clip: 11, spare: 44, reload: 1.5, spread: 0.022, kick: 0.018, auto: false, pellets: 1, far: 14, hole: 0.06, zoom: 1.3, move: 1.08, weight: 0.5, raise: 0.19, sound: 'pistol' },
};
export const OPS = {
  hinges: { side: 'attack', name: 'HINGES', role: 'Makes doorways', gun: 'rifle', gadget: 'charge', count: 2, gadgetName: 'Hard Knock', tip: 'Stick it on a wall and stand back. The only thing that gets through steel.' },
  foghorn: { side: 'attack', name: 'FOGHORN', role: 'Ruins concentration', gun: 'smg', gadget: 'horn', count: 3, gadgetName: 'Air Horn', tip: 'Throw it round a corner. Anyone who hears it up close sees nothing for a while.' },
  eavesdrop: { side: 'attack', name: 'EAVESDROP', role: 'Listens at walls', gun: 'shotgun', gadget: 'glass', count: 3, gadgetName: 'Glass to the Wall', tip: 'Hold still and listen. Marks where you hear people, not where they go next.' },
  landlord: { side: 'defend', name: 'LANDLORD', role: 'Discourages guests', gun: 'shotgun', gadget: 'bricks', count: 3, gadgetName: 'Loose Bricks', tip: 'Toy bricks for the floor. Hurts, slows, and makes them yell.' },
  plasters: { side: 'defend', name: 'PLASTERS', role: 'Patches people up', gun: 'smg', gadget: 'tin', count: 3, gadgetName: 'First Aid Tin', tip: 'Patches up you and anyone standing close. Takes a moment, so find cover.' },
  curtains: { side: 'defend', name: 'CURTAINS', role: 'Watches the street', gun: 'rifle', gadget: 'gnome', count: 3, gadgetName: 'Gnome Cam', tip: 'Put it down and it points out every attacker who walks past.' },
};
export const opsOf = (side) => Object.entries(OPS).filter(([, o]) => o.side === side).map(([id, o]) => ({ id, ...o }));
export const TEAM_NAMES = { attack: 'Attackers', defend: 'Defenders' };
export const NAMES = ['Gary', 'Denise', 'Colin', 'Maureen', 'Keith', 'Barb', 'Nigel', 'Linda', 'Trevor', 'Pam', 'Clive', 'Sandra'];

export const RULES = { size: 5, wins: 3, prep: 30, action: 180, end: 5.5, plant: 4, defuse: 6, fuse: 45, plates: 2, seal: 2.6, board: 1.7, unboard: 1.1, health: 100 };
export const PACE = { run: 4.5, walk: 2.85, creep: 1.45, crawl: 0.8, quiet: 1.7, aim: 1.75 };

// react: seconds before they shoot at someone they just saw. miss: how far off they aim, in radians. turn: radians per second.
export const SKILLS = {
  easy: { name: 'Relaxed', react: 0.85, miss: 0.075, turn: 3.4, head: 0.06, walls: 0 },
  normal: { name: 'Serious', react: 0.48, miss: 0.044, turn: 5.5, head: 0.16, walls: 0.25 },
  hard: { name: 'Deadly serious', react: 0.25, miss: 0.024, turn: 9, head: 0.32, walls: 0.6 },
};
