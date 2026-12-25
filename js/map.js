// The bungalow: every wall, doorway, window, stick of furniture and place to stand. Metres; x goes east, z goes south.
// Plain data and a few helpers, no graphics, so the tests can play on it too.

export const CELL = 0.1;          // walls break in pieces this big
export const HIGH = 2.7;          // ceiling
export const YARD = { x0: -10, x1: 34, z0: -9, z1: 25 };
export const HOUSE = { x0: 0, x1: 24, z0: 0, z1: 16 };

// finish: what its walls look like. lamp: colour and strength of the ceiling light.
export const ROOMS = [
  { id: 'kitchen', name: 'Kitchen', x0: 0, x1: 8, z0: 0, z1: 6, floor: 'tile', finish: 'mint', lamps: [[2.6, 3.2], [5.6, 3.2]], glow: [1, 0.86, 0.66], power: 5.2 },
  { id: 'dining', name: 'Dining Room', x0: 8, x1: 14, z0: 0, z1: 6, floor: 'wood', finish: 'stripe', lamps: [[11, 3]], glow: [1, 0.72, 0.42], power: 7 },
  { id: 'living', name: 'Living Room', x0: 14, x1: 24, z0: 0, z1: 6, floor: 'wood', finish: 'sand', lamps: [[16.6, 3], [21.4, 3]], glow: [1, 0.7, 0.42], power: 5.6 },
  { id: 'backhall', name: 'Back Hall', x0: 0, x1: 14, z0: 6, z1: 8.4, floor: 'wood', finish: 'cream', lamps: [[3.5, 7.2], [10.5, 7.2]], glow: [1, 0.8, 0.58], power: 3 },
  { id: 'fronthall', name: 'Front Hall', x0: 14, x1: 24, z0: 6, z1: 8.4, floor: 'wood', finish: 'cream', lamps: [[19, 7.2]], glow: [1, 0.8, 0.58], power: 4 },
  { id: 'garage', name: 'Garage', x0: 0, x1: 7, z0: 8.4, z1: 16, floor: 'concrete', finish: 'block', lamps: [[3.5, 12.2]], glow: [0.72, 0.88, 1], power: 7 },
  { id: 'bath', name: 'Bathroom', x0: 7, x1: 11, z0: 8.4, z1: 12, floor: 'tile', finish: 'tiles', lamps: [[9, 10.2]], glow: [0.86, 0.95, 1], power: 4.6 },
  { id: 'laundry', name: 'Laundry', x0: 7, x1: 11, z0: 12, z1: 16, floor: 'tile', finish: 'white', lamps: [[9, 14]], glow: [0.9, 0.97, 0.88], power: 3.4 },
  { id: 'bedroom', name: 'Master Bedroom', x0: 11, x1: 18, z0: 8.4, z1: 16, floor: 'carpet', finish: 'floral', lamps: [[14.5, 12.2]], glow: [1, 0.68, 0.44], power: 7 },
  { id: 'study', name: 'Study', x0: 18, x1: 24, z0: 8.4, z1: 16, floor: 'wood', finish: 'green', lamps: [[21, 12.2]], glow: [1, 0.74, 0.46], power: 6 },
];
export const roomAt = (x, z) => ROOMS.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) ?? null;
const SIDES = { n: 'Back Garden', s: 'Driveway', e: 'Front Garden', w: 'Side Garden' };
export const placeName = (x, z) => roomAt(x, z)?.name ?? (x > 24 ? SIDES.e : x < 0 ? SIDES.w : z < 0 ? SIDES.n : SIDES.s);

const door = (at, stuck = false, wide = 1) => ({ type: 'door', a: at - wide / 2, b: at + wide / 2, y0: 0, y1: 2.1, stuck });
const arch = (a, b) => ({ type: 'arch', a, b, y0: 0, y1: 2.3 });
const pane = (a, b, y0 = 0.9, y1 = 2.1) => ({ type: 'window', a, b, y0, y1 });

// axis: which way it runs. at: where it stands. a / b: finish on the low and the high side. soft: can be shot through and broken.
const wall = (axis, at, from, to, a, b, soft, holes = [], ext = false) => ({ axis, at, from, to, a, b, soft, holes, t: ext ? 0.3 : 0.14, ext });
export const WALLS = [
  // outside, north
  wall('x', 0, 0, 8, 'brick', 'mint', false, [pane(2.6, 4.4, 1.1)], true),
  wall('x', 0, 8, 14, 'brick', 'stripe', false, [pane(10, 12)], true),
  wall('x', 0, 14, 21, 'brick', 'sand', false, [pane(16.4, 18.4)], true),
  wall('x', 0, 21, 24, 'siding', 'sand', true, [], true),
  // south
  wall('x', 16, 0, 7, 'block', 'brick', false, [{ type: 'garage', a: 1.5, b: 5.5, y0: 0, y1: 1.3 }], true),
  wall('x', 16, 7, 11, 'white', 'siding', true, [], true),
  wall('x', 16, 11, 18, 'floral', 'brick', false, [pane(13.4, 15.4)], true),
  wall('x', 16, 18, 24, 'green', 'brick', false, [pane(20, 21.6)], true),
  // west
  wall('z', 0, 0, 6, 'brick', 'mint', false, [door(4.6, true)], true),
  wall('z', 0, 6, 8.4, 'brick', 'cream', false, [], true),
  wall('z', 0, 8.4, 16, 'brick', 'block', false, [], true),
  // east
  wall('z', 24, 0, 6, 'sand', 'brick', false, [pane(2.2, 4)], true),
  wall('z', 24, 6, 8.4, 'cream', 'brick', false, [door(7.2, true)], true),
  wall('z', 24, 8.4, 16, 'green', 'brick', false, [pane(11.4, 13)], true),
  // inside, along the hall
  wall('x', 6, 0, 8, 'mint', 'cream', true, [door(5)]),
  wall('x', 6, 8, 14, 'stripe', 'cream', true, [door(11, true)]),
  wall('x', 6, 14, 24, 'sand', 'cream', true, [arch(17, 19)]),
  wall('x', 8.4, 0, 7, 'cream', 'block', false, [door(4)]),
  wall('x', 8.4, 7, 11, 'cream', 'tiles', true, [door(8.4)]),
  wall('x', 8.4, 11, 18, 'cream', 'floral', true, [door(15.5, true)]),
  wall('x', 8.4, 18, 24, 'cream', 'green', true, [door(21)]),
  // inside, between rooms
  wall('z', 8, 0, 6, 'mint', 'stripe', true, [arch(1.8, 3.6)]),
  wall('z', 14, 0, 6, 'stripe', 'sand', true, [door(4.4, true)]),
  wall('z', 14, 6, 8.4, 'cream', 'cream', true, [door(7.2)]),
  wall('z', 7, 8.4, 12, 'block', 'tiles', false),
  wall('z', 7, 12, 16, 'block', 'white', false, [door(14)]),
  wall('z', 11, 8.4, 12, 'tiles', 'floral', true),
  wall('z', 11, 12, 16, 'white', 'floral', true),
  wall('x', 12, 7, 11, 'tiles', 'white', true, [door(10)]),
  wall('z', 18, 8.4, 16, 'floral', 'green', true, [door(14)]),
];

// Furniture. at: middle of its footprint. size: w (its own left-right), h, d. turn: quarter turns; at 0 its front faces south (+z).
// Everything stops bullets, so a sofa is cover.
const put = (kind, x, z, w, h, d, turn = 0, more = {}) => ({ kind, x, z, w, h, d, turn, ...more });
export const PROPS = [
  // kitchen
  put('counter', 1.6, 0.46, 2.4, 0.92, 0.62), put('counter', 6.0, 0.46, 2.6, 0.92, 0.62, 0, { hob: true }),
  put('counter', 3.45, 0.46, 1.3, 0.92, 0.62, 0, { sink: true }), put('fridge', 7.5, 0.5, 0.75, 1.9, 0.68),
  put('island', 3.7, 3.3, 2.2, 0.94, 0.95), put('bin', 0.5, 5.6, 0.36, 0.65, 0.36), put('stool', 3.1, 4.25, 0.36, 0.68, 0.36), put('stool', 4.3, 4.25, 0.36, 0.68, 0.36),
  // dining
  put('table', 11, 2.8, 2.4, 0.76, 1.1), put('chair', 10.3, 1.9, 0.46, 0.95, 0.46, 0), put('chair', 11.6, 1.9, 0.46, 0.95, 0.46, 0),
  put('chair', 10.4, 3.75, 0.46, 0.95, 0.46, 2), put('chair', 11.9, 4.0, 0.46, 0.95, 0.46, 2), put('dresser', 8.42, 4.95, 1.3, 1.05, 0.45, 1),
  // living
  put('sofa', 19.4, 3.9, 2.3, 0.86, 0.95, 2), put('armchair', 16.0, 1.5, 0.95, 0.9, 0.9, 1), put('coffee', 19.4, 2.4, 1.3, 0.42, 0.65),
  put('tv', 19.6, 0.44, 2.0, 0.5, 0.45), put('shelf', 23.6, 5.1, 1.3, 2.0, 0.36, 3), put('shelf', 14.35, 1.2, 1.4, 2.0, 0.36, 1), put('lamp', 22.9, 0.75, 0.34, 1.6, 0.34), put('plant', 14.6, 5.5, 0.45, 1.3, 0.45),
  // halls
  put('console', 12.6, 6.3, 1.1, 0.82, 0.32), put('coats', 22.5, 8.15, 1.1, 1.8, 0.3, 2), put('plant', 0.55, 7.2, 0.45, 1.3, 0.45), put('console', 16.0, 6.3, 0.9, 0.82, 0.32),
  // garage
  put('car', 2.6, 12.1, 1.75, 1.42, 4.2, 0), put('shelf', 6.68, 10.6, 1.9, 2.0, 0.42, 3, { junk: true }), put('box', 5.9, 15.3, 0.8, 0.7, 0.6), put('box', 6.4, 9.0, 0.6, 0.6, 0.6), put('bench', 0.5, 9.1, 0.9, 0.95, 0.6, 1),
  // bathroom
  put('bath', 8.15, 11.5, 1.75, 0.58, 0.75, 2), put('toilet', 10.55, 9.2, 0.4, 0.8, 0.62, 3), put('basin', 7.35, 9.9, 0.7, 0.86, 0.45, 1),
  // laundry
  put('washer', 7.45, 12.55, 0.62, 0.87, 0.62, 1), put('washer', 9.2, 15.5, 0.62, 0.87, 0.62, 2), put('washer', 8.5, 15.5, 0.62, 0.87, 0.62, 2), put('basket', 10.5, 15.4, 0.5, 0.6, 0.4),
  // bedroom
  put('bed', 12.2, 11.6, 1.7, 0.62, 2.1, 1), put('night', 11.35, 13.0, 0.45, 0.55, 0.42, 1), put('night', 11.35, 10.2, 0.45, 0.55, 0.42, 1), put('wardrobe', 17.62, 10.6, 1.8, 2.1, 0.58, 3), put('dresser', 16.7, 15.62, 1.3, 1.0, 0.45, 2), put('ottoman', 13.9, 14.1, 0.8, 0.45, 0.5, 1),
  // study
  put('desk', 21.8, 12.2, 1.6, 0.76, 0.75, 3), put('officechair', 22.75, 12.2, 0.5, 1.05, 0.5, 3), put('shelf', 18.35, 10.4, 1.7, 2.0, 0.36, 1), put('shelf', 19.4, 15.65, 1.5, 2.0, 0.36, 2), put('armchair', 23.2, 15.1, 0.95, 0.9, 0.9, 2),
  // outside
  put('van', 30.2, 10.6, 2.0, 2.1, 4.9, 0), put('planter', 25.0, 5.1, 0.5, 0.5, 1.2), put('planter', 25.0, 9.3, 0.5, 0.5, 1.2), put('hedge', 28.0, 1.2, 0.8, 1.15, 4.6), put('hedge', 28.0, 15.6, 0.8, 1.15, 4.6),
  put('tree', -5.6, 2.2, 0.5, 5, 0.5), put('tree', 12.4, -6.4, 0.5, 5, 0.5), put('tree', 27.8, 21.4, 0.5, 5, 0.5), put('tree', 30.5, -4.5, 0.5, 5, 0.5),
  put('shed', -6.8, -5.6, 2.6, 2.2, 2.2), put('bins', -1.0, 9.6, 0.7, 1.1, 1.5), put('grill', 7.0, -4.2, 1.0, 1.05, 0.55), put('hedge', 17.5, -4.2, 4.6, 1.15, 0.8), put('hedge', 11.4, 20.2, 4.2, 1.15, 0.8), put('wheelie', 6.9, 17.2, 0.6, 1.1, 0.7),
  put('gnome', 25.5, 8.6, 0.24, 0.5, 0.24), put('gnome', 25.4, 5.95, 0.24, 0.5, 0.24), put('gnome', 1.4, -1.0, 0.24, 0.5, 0.24), put('gnome', 15.9, 17.4, 0.24, 0.5, 0.24),
];
/** Footprint of a prop as a box. */
export function boxOf(p) {
  const w = p.turn % 2 ? p.d : p.w, d = p.turn % 2 ? p.w : p.d;
  return { x0: p.x - w / 2, x1: p.x + w / 2, z0: p.z - d / 2, z1: p.z + d / 2, y0: 0, y1: p.h, prop: p };
}

// Where the thermostat can be. stand: where you stand to turn it. n: which way it faces. charge: good walls for a breaching charge, as [axis, at, along, side].
// anchors: where defenders hold; roam: further out. seal: walls worth reinforcing.
export const SITES = [
  { id: 'living', name: 'Living Room', x: 14.09, y: 1.5, z: 3.0, n: [1, 0], stand: [14.62, 3.0],
    anchors: [[22.6, 2.2], [15.4, 4.6], [20.6, 5.2], [18.6, 1.4]], roam: [[12.8, 7.2], [9.6, 4.9], [20.0, 7.3], [16.5, 13.5]],
    charge: [['x', 0, 22.5, -1], ['x', 6, 21.4, 1], ['z', 14, 2.6, -1]], seal: [['x', 0, 22], ['x', 6, 21], ['z', 14, 2]] },
  { id: 'bedroom', name: 'Master Bedroom', x: 17.91, y: 1.5, z: 12.6, n: [-1, 0], stand: [17.38, 12.6],
    anchors: [[11.7, 15.3], [16.9, 9.2], [13.8, 9.3], [15.6, 14.8]], roam: [[9.6, 13.2], [12.8, 7.2], [20.0, 14.6], [19.6, 9.6]],
    charge: [['x', 8.4, 13, -1], ['z', 11, 14.2, -1], ['z', 18, 11.6, 1]], seal: [['z', 11, 14], ['x', 8.4, 13], ['z', 18, 12]] },
  { id: 'kitchen', name: 'Kitchen', x: 7.91, y: 1.5, z: 4.8, n: [-1, 0], stand: [7.38, 4.8],
    anchors: [[1.0, 1.4], [6.9, 1.6], [1.1, 4.9], [6.2, 5.3]], roam: [[9.2, 1.0], [12.6, 5.2], [6.0, 7.2], [5.6, 9.6]],
    charge: [['x', 6, 2.6, 1], ['z', 8, 5.0, 1]], seal: [['x', 6, 2], ['z', 8, 5]] },
];
// Where attackers start, and how they may get in: the hole they go through first.
export const SPAWNS = [
  { name: 'Front Garden', x: 31.8, z: 7, yaw: Math.PI / 2 },
  { name: 'Back Garden', x: 20.5, z: -7, yaw: Math.PI },
  { name: 'Driveway', x: 7.5, z: 22.5, yaw: 0 },
  { name: 'Side Garden', x: -7.5, z: 6.5, yaw: -Math.PI / 2 },
];
