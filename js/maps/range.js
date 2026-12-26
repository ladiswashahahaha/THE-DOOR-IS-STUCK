// THE RANGE. Not a building anybody defends: lanes to shoot down, a house of plywood people to clear against the clock, and
// rooms whose only job is to be broken into. `hidden` keeps it out of the list of buildings, `lit` leaves every lamp on.
// `lanes` and `course` say where the targets stand (see js/range.js). turn: which way they look, 0 south, 1 east, 2 north, 3 west.
const spot = (x, z, turn, level = 0) => ({ x, z, turn, y: level * 3 });
export default {
  id: 'range', name: 'The Range', about: 'Lanes, three courses, and walls to break.', outer: 'brick', hidden: true, lit: true,
  x0: 0, x1: 44, z0: 0, z1: 24, yard: { x0: -9, x1: 53, z0: -8, z1: 36 }, sides: { n: 'Behind the Range', s: 'Car Park', e: 'Side Lot', w: 'Side Lot' },
  sites: [{ id: 'A', rooms: ['loft'] }], spawns: [{ name: 'Car Park', x: 20, z: 31, yaw: 0 }], // the loft is only a site in the defense course
  levels: [
    {
      rooms: [
        { id: 'line', name: 'Firing Line', style: 'works', hard: true, x0: 0, x1: 6, z0: 0, z1: 10, put: [['w', 'locker', 1.4], ['w', 'locker', 2.7], ['w', 'worktop', 5.4], ['n', 'crate', 1.2]] },
        { id: 'lanes', name: 'The Lanes', style: 'works', finish: 'block', hard: true, power: 13, x0: 6, x1: 44, z0: 0, z1: 10, lamps: [[2.6, 5], [8.2, 5], [13.8, 5], [19.4, 5], [25, 5], [30.6, 5], [36.2, 5]] },
        { id: 'lobby', name: 'Start', style: 'office', x0: 0, x1: 8, z0: 10, z1: 18, put: [['w', 'reception', 2.6], ['s', 'vending', 1.2], ['n', 'locker', 6.6]] },
        { id: 'lockers', name: 'Locker Room', style: 'utility', x0: 0, x1: 8, z0: 18, z1: 24, put: [['w', 'locker', 1.6], ['w', 'locker', 2.9], ['e', 'locker', 2], ['e', 'locker', 3.3], [2, 3.2, 'bleacher', 1]] },
        // the house of the course, two floors of it
        { id: 'hall', name: 'Hallway', style: 'hall', x0: 8, x1: 30, z0: 15, z1: 17 },
        { id: 'kitchen', name: 'Kitchen', style: 'kitchen', x0: 8, x1: 15, z0: 10, z1: 15, put: [['n', 'counter', 1.6], ['n', 'fridge', 3.4], [3.8, 2.7, 'island']] },
        { id: 'living', name: 'Living Room', style: 'living', x0: 15, x1: 23, z0: 10, z1: 15, rugs: [[4, 2.4, 3.6, 2.4]], put: [['n', 'sofa', 2.4], ['e', 'tv', 2.4], [4, 2.5, 'coffee'], ['n', 'shelf', 6.4]] },
        { id: 'bed', name: 'Bedroom', style: 'bedroom', x0: 23, x1: 30, z0: 10, z1: 15, put: [['n', 'bed', 3.6], ['n', 'night', 2.3], ['w', 'wardrobe', 1.6]] },
        { id: 'study', name: 'Study', style: 'study', x0: 8, x1: 14, z0: 17, z1: 24, put: [[3, 3.6, 'desk'], ['w', 'shelf', 2], ['w', 'shelf', 5]] },
        { id: 'dining', name: 'Dining Room', style: 'dining', x0: 14, x1: 22, z0: 17, z1: 24, put: [[4, 3.4, 'table'], ['e', 'dresser', 3.4]] },
        { id: 'steps', name: 'Stairs', style: 'hall', x0: 22, x1: 30, z0: 17, z1: 24, put: [['w', 'console', 5.4]] },
        // and three rooms to practise getting in
        { id: 'one', name: 'Breaching, Room 1', style: 'cellar', finish: 'white', x0: 30, x1: 37, z0: 10, z1: 17, put: [[1.4, 1.4, 'crate']] },
        { id: 'two', name: 'Breaching, Room 2', style: 'cellar', finish: 'white', x0: 37, x1: 44, z0: 10, z1: 17, put: [[5.4, 1.4, 'crate']] },
        { id: 'three', name: 'Breaching, Room 3', style: 'cellar', finish: 'white', x0: 30, x1: 44, z0: 17, z1: 24, put: [[7, 3.4, 'crate'], [8.2, 3.4, 'crate', 0, { size: [1.1, 0.7, 1.1] }]] },
      ],
      open: [...[1.2, 3.1, 5, 6.9, 8.8].map((z) => ['arch', 'z', 6, z, { wide: 1.6 }]), ['arch', 'x', 10, 3], ['arch', 'x', 18, 4, { wide: 1.5 }], ['door', 'x', 24, 4], ['window', 'x', 24, 1.6],
        ['stuck', 'z', 8, 16], ['door', 'x', 15, 11], ['arch', 'x', 15, 18.6], ['stuck', 'x', 15, 27], ['stuck', 'x', 17, 12], ['door', 'x', 17, 17], ['door', 'z', 14, 21.6], ['arch', 'x', 17, 25], ['window', 'x', 24, 11], ['window', 'x', 24, 18], ['door', 'x', 24, 24],
        ['door', 'z', 30, 16], ['stuck', 'x', 17, 33.5], ['stuck', 'x', 17, 40.5], ['stuck', 'z', 37, 13.5], ['window', 'x', 24, 32.6], ['window', 'z', 44, 13.4], ['stuck', 'z', 44, 20.5]],
      stairs: [{ x0: 28.5, x1: 30, z0: 18.5, z1: 23, up: 'n' }], weak: [['x', 24, 36, 41]],
    },
    {
      rooms: [
        { id: 'landing', name: 'Landing', style: 'hall', x0: 22, x1: 30, z0: 15, z1: 24, put: [['w', 'console', 6.6]] },
        { id: 'child', name: 'Back Bedroom', style: 'bedroom', finish: 'mint', x0: 22, x1: 30, z0: 10, z1: 15, put: [['n', 'bed', 2], ['n', 'wardrobe', 5.4]] },
        { id: 'loft', name: 'Loft', style: 'living', finish: 'stripe', x0: 15, x1: 22, z0: 10, z1: 24, rugs: [[3.4, 9, 3, 2.4]], put: [['n', 'sofa', 3.4], [3.4, 4.6, 'pool'], ['w', 'shelf', 12], ['w', 'plant', 1]] },
        { id: 'office', name: 'Office', style: 'office', x0: 8, x1: 15, z0: 10, z1: 24, put: [[3.4, 3, 'desk'], [3.4, 8.4, 'desk', 2], ['w', 'locker', 5.6], ['w', 'locker', 6.9]] },
      ],
      open: [['stuck', 'x', 15, 24], ['door', 'z', 22, 17], ['stuck', 'z', 15, 20], ['window', 'x', 24, 11.5], ['window', 'x', 24, 18.5], ['window', 'x', 24, 25]],
    },
  ],
  garden: [[27, 33, 'car', 1], [36, 32.6, 'van', 1], [-5, 20, 'tree'], [49, 6, 'tree'], [12, 28, 'pallet'], [33, 27.4, 'crate'], [-4, 6, 'hedge', 1], [6.4, 27, 'wheelie']],
  paths: [[-60, 27, 90, 36], [2, 24.15, 6, 27], [22, 24.15, 26, 27]], street: { x: 16, z: 29, arm: [0, -2.8] }, porch: [[4, 24.15, 's'], [24, 24.15, 's'], [44.15, 20.5, 'e']], roof: { kind: 'flat', x0: 8, x1: 30, z0: 10, z1: 24 },
  notices: [['COURSE\nENEMIES', 7.92, 1.75, 14.5, 3, 0.9], ['COURSE\nTARGETS', 7.92, 1.75, 13, 3, 0.9], ['COURSE\nDEFENSE', 7.92, 1.75, 11.5, 3, 0.9], ['FIRING LINE', 3, 2.48, 10.09, 0, 1.0], ['BREACHING\nROOMS', 29.9, 1.75, 15.0 + 0.4, 3, 0.5], ...['7 m', '10 m', '15 m', '20 m', '36 m'].map((t, k) => [t, 5.9, 2.5, [1.2, 3.1, 5, 6.9, 8.8][k], 3, 0.34])],
  views: [[4, 1.6, 5, -1.57, 0, 0.05]],
  start: { x: 6.7, z: 16, y: 0, yaw: -Math.PI / 2 }, first: { x: 3.4, z: 5, y: 0, yaw: -Math.PI / 2 },
  // where the three courses are started, where you end up afterwards, where you defend, and where the attackers come from (js/courses.js)
  signs: [{ id: 'live', x: 7.1, z: 14.9 }, { id: 'paper', x: 7.1, z: 13 }, { id: 'hold', x: 7.1, z: 11.4 }], home: { x: 5.6, z: 13.6, y: 0, yaw: -Math.PI / 2 }, hold: { x: 18.4, z: 19.6, y: 3, yaw: 0 }, inside: [{ x0: 8, x1: 30, z0: 10, z1: 24 }],
  gates: [{ x: 20, z: 31, yaw: 0 }, { x: -4, z: 27, yaw: -1.57 }, { x: 40, z: 30, yaw: 0.6 }, { x: 48, z: 14, yaw: 1.57 }],
  lanes: [{ kind: 'paper', x: 13, z: 1.2 }, { kind: 'steel', x: 16, z: 3.1 }, { kind: 'paper', x: 21, z: 5 }, { kind: 'paper', x: 26, z: 6.9 }, { kind: 'steel', x: 42, z: 8.8 }, { kind: 'paper', x: 33, z: 5, run: [0.9, 8] }],
  course: [spot(13.6, 11, 0), spot(9.2, 12.4, 0), spot(16.2, 11.6, 0), spot(21.8, 13.6, 3), spot(24.4, 13.6, 0), spot(29.2, 11.2, 0), spot(9.4, 22.8, 1), spot(13.2, 23.2, 2), spot(15, 23, 2), spot(20.8, 22.8, 2), spot(23, 19.2, 1), spot(27.4, 23.2, 2), spot(29.2, 15.9, 3),
    spot(23, 23, 1, 1), spot(26.6, 16.2, 0, 1), spot(23, 14, 0, 1), spot(29.2, 11, 0, 1), spot(21.2, 11.2, 0, 1), spot(16, 13, 1, 1), spot(20.8, 23, 2, 1), spot(9.4, 11.4, 0, 1), spot(9.4, 23, 2, 1), spot(13.8, 17, 0, 1)],
};
