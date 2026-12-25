// GNOME & SONS. A garden gnome factory: a warehouse as high as the building with a walkway round it, and offices beside it.
export default {
  id: 'gnomes', name: 'Gnome & Sons', about: 'A garden gnome factory. High warehouse, walkways and offices.', outer: 'siding2', below: 0,
  x0: 0, x1: 36, z0: 0, z1: 20, yard: { x0: -13, x1: 48, z0: -11, z1: 31 }, sides: { n: 'Clay Yard', s: 'Visitor Parking', e: 'Staff Parking', w: 'Loading Bay' },
  sites: [{ id: 'A', rooms: ['boss'] }, { id: 'B', rooms: ['assembly'] }],
  spawns: [{ name: 'Loading Bay', x: -9.5, z: 12, yaw: -Math.PI / 2, cover: [['container', 0, 2.2]] }, { name: 'Clay Yard', x: 14, z: -8.5, yaw: Math.PI, cover: [['container', 0, 2.2]] }, { name: 'Visitor Parking', x: 24, z: 28, yaw: 0, cover: [['truck', 0, 2.2], ['gardenwall', -3.65, 0.6, 1]] }, { name: 'Staff Parking', x: 45, z: 9, yaw: Math.PI / 2, cover: [['truck', 0, 2.2]] }],
  levels: [
    {
      rooms: [
        { id: 'warehouse', name: 'Warehouse', style: 'works', x0: 0, x1: 18, z0: 0, z1: 20, power: 7, lamps: [[1.6, 5], [1.6, 15], [9, 1.3], [9, 18.7], [16.6, 5], [16.6, 15]], put: [[5, 4, 'rack', 1], [5, 6.7, 'rack', 1], [9, 4, 'rack', 1], [9, 6.7, 'rack', 1], [13, 4, 'rack', 1], [13, 6.7, 'rack', 1], [10, 12, 'rack'], [12.7, 12, 'rack'], [3.4, 11, 'pallet'], [4.8, 11.2, 'pallet'], [14.6, 15.4, 'crate'], [13.4, 15.2, 'crate'], [14.2, 16.8, 'pallet', 1], [10, 15.4, 'pallet'], ['w', 'junk', 16], ['n', 'locker', 16.4], [2.4, 2.2, 'pillar'], [15.6, 2.2, 'pillar'], [2.4, 17.7, 'pillar'], [15.6, 17.7, 'pillar']] },
        { id: 'assembly', name: 'Painting Hall', style: 'works', finish: 'mint', x0: 18, x1: 28, z0: 0, z1: 9, put: [[3.4, 3, 'worktop', 0, { size: [3.6, 0.92, 0.8] }], [3.4, 6, 'worktop', 0, { size: [3.6, 0.92, 0.8] }], [7.6, 4.4, 'worktop', 1, { size: [3.2, 0.92, 0.8] }], ['n', 'shelf', 1.4], ['n', 'junk', 7.4], ['w', 'boiler', 1.4], ['e', 'locker', 1.2], [5.8, 1.6, 'gnome'], [6.2, 7.2, 'gnome', 1], [6.6, 7.4, 'gnome', 2], [4, 8.2, 'crate']] },
        { id: 'packing', name: 'Packing Room', style: 'garage', x0: 28, x1: 36, z0: 0, z1: 9, put: [[3.6, 4.4, 'worktop'], ['n', 'pallet', 1.4], ['n', 'pallet', 3], ['e', 'rack', 6.4], ['w', 'junk', 5.4], [5.8, 2.2, 'crate']] },
        { id: 'hall', name: 'Works Corridor', style: 'corridor', x0: 18, x1: 36, z0: 9, z1: 12, put: [['s', 'vending', 10.8], ['n', 'locker', 14.4]] },
        { id: 'showroom', name: 'Gnome Showroom', style: 'lobby', x0: 18, x1: 28, z0: 12, z1: 20, rugs: [[5, 4, 4, 4]], put: [[5, 4, 'plinth', 0, { size: [1.4, 0.34, 1.4] }], [5, 4, 'biggnome', 0, { y: 0.34 }], ['w', 'shelf', 5.4], ['w', 'shelf', 7], ['s', 'shelf', 8.4], [2.2, 2.4, 'plinth'], [2.2, 2.4, 'gnome', 0, { y: 0.5 }], [7.8, 5.6, 'plinth'], [7.8, 5.6, 'gnome', 3, { y: 0.5 }], [7.8, 2.4, 'plinth'], [7.8, 2.4, 'gnome', 3, { y: 0.5 }]] },
        { id: 'reception', name: 'Reception', style: 'lobby', finish: 'green', x0: 28, x1: 36, z0: 12, z1: 20, rugs: [[4, 4.4, 3, 3]], pictures: [['w', 1.2]], put: [['n', 'reception', 5.8, { off: 1.1 }], ['e', 'sofa', 4.6], ['s', 'plant', 0.7], ['s', 'plant', 7.2], [4.2, 5.4, 'coffee'], ['w', 'armchair', 5.8]] },
      ],
      open: [['slot', 'z', 0, 4.9], ['slot', 'x', 20, 6.5], ['slot', 'x', 0, 4.9], ['slot', 'x', 20, 19.3], ['slot', 'z', 36, 14.5], ['slot', 'z', 18, 5.1], ['slot', 'z', 18, 13.3], ['slot', 'z', 28, 2.4], ['slot', 'x', 9, 20.4], ['slot', 'x', 9, 31],
        ['garage', 'z', 0, 8.4], ['stuck', 'z', 0, 13.6], ['stuck', 'x', 0, 7], ['window', 'x', 0, 23], ['garage', 'x', 0, 33.6, { wide: 3 }], ['stuck', 'z', 36, 10.5], ['stuck', 'x', 20, 32, { wide: 1.4 }], ['window', 'x', 20, 21], ['window', 'x', 20, 24.4], ['window', 'z', 36, 18.6, { wide: 1.4 }], ['window', 'x', 20, 9],
        ['arch', 'z', 18, 3.6], ['door', 'z', 18, 10.8], ['stuck', 'z', 18, 14.4], ['door', 'x', 9, 19.4], ['stuck', 'x', 9, 27], ['door', 'z', 28, 7.6], ['stuck', 'x', 9, 30], ['door', 'x', 12, 19.6], ['arch', 'x', 12, 26.4], ['door', 'x', 12, 30], ['arch', 'z', 28, 14.6]],
      weak: [['x', 0, 24.5, 27.5], ['x', 20, 14, 18]],
      stairs: [{ x0: 6, x1: 7.5, z0: 13, z1: 17.5, up: 's' }, { x0: 21, x1: 25.5, z0: 9, z1: 10.4, up: 'e' }, { x0: 36, x1: 37.5, z0: 2, z1: 6.5, up: 's', outside: true }, { x0: 21, x1: 25.5, z0: -1.5, z1: 0, up: 'e', outside: true }],
    },
    {
      rooms: [
        { id: 'walkway', name: 'Warehouse Walkway', style: 'works', x0: 0, x1: 18, z0: 0, z1: 20, power: 9, lamps: [[4.6, 5.5], [13.4, 5.5], [4.6, 14], [13.4, 14]], put: [['n', 'junk', 4], ['w', 'locker', 5], ['s', 'pallet', 16.6]] },
        { id: 'design', name: 'Beard Design', style: 'office', x0: 18, x1: 27, z0: 0, z1: 9, put: [[2.6, 3, 'desk', 1], [1.7, 3, 'officechair', 1], [2.6, 5.6, 'desk', 1], [1.7, 5.6, 'officechair', 1], [3.7, 4.3, 'screen', 1], [6.2, 3, 'desk', 3], [7.1, 3, 'officechair', 3], [6.2, 5.6, 'desk', 3], [7.1, 5.6, 'officechair', 3], ['n', 'locker', 7.4]] },
        { id: 'accounts', name: 'Accounts', style: 'office', x0: 27, x1: 36, z0: 0, z1: 9, put: [[3, 3, 'desk'], [3, 2.1, 'officechair'], [6, 3, 'desk'], [6, 2.1, 'officechair'], [4.5, 4.2, 'screen'], [3, 6, 'desk', 2], [3, 6.9, 'officechair', 2], ['e', 'shelf', 6.6], ['w', 'shelf', 6.8], ['s', 'plant', 7]] },
        { id: 'hall1', name: 'Office Corridor', style: 'corridor', x0: 18, x1: 36, z0: 9, z1: 12, rugs: [[13, 1.5, 6, 1.2]], put: [['s', 'console', 12.4], ['n', 'vending', 13.4]] },
        { id: 'board', name: 'Boardroom', style: 'study', x0: 18, x1: 27, z0: 12, z1: 20, rugs: [[4.5, 4, 6, 3.4]], pictures: [['s', 7.6]], put: [[4.5, 4, 'table', 0, { size: [4.6, 0.76, 1.4] }], [3, 2.9, 'officechair'], [4.5, 2.9, 'officechair'], [6, 2.9, 'officechair'], [3, 5.1, 'officechair', 2], [6, 5.1, 'officechair', 2], ['w', 'shelf', 6.6], ['s', 'console', 1.4]] },
        { id: 'boss', name: "The Son's Office", style: 'study', finish: 'stripe', x0: 27, x1: 36, z0: 12, z1: 20, rugs: [[4.6, 4.2, 4, 3]], pictures: [['n', 6.4], ['w', 2]], put: [[5, 4.2, 'desk', 3, { size: [2.2, 0.76, 0.9] }], [6, 4.2, 'officechair', 3], ['s', 'shelf', 2], ['s', 'shelf', 3.6], ['w', 'sofa', 4.4], ['e', 'dresser', 1.6], ['n', 'armchair', 4], [7.6, 6.8, 'plinth', 0, { size: [0.8, 0.6, 0.8] }], [7.6, 6.8, 'gnome', 3, { y: 0.6 }], [2.6, 5.4, 'coffee', 1]] },
      ],
      open: [['slot', 'x', 12, 29.2], ['slot', 'z', 27, 13.3], ['slot', 'z', 18, 2], ['slot', 'x', 9, 30], ['slot', 'x', 12, 20.6],
        ['window', 'x', 20, 4], ['window', 'x', 20, 14], ['window', 'z', 0, 10], ['window', 'x', 0, 9], ['window', 'x', 0, 28.6], ['stuck', 'x', 0, 31.4], ['window', 'x', 0, 20.4, { wide: 1.4 }], ['stuck', 'z', 36, 8.2], ['window', 'z', 36, 10.6], ['window', 'z', 36, 15.6], ['window', 'x', 20, 22.6], ['window', 'x', 20, 33],
        ['door', 'z', 18, 11], ['stuck', 'z', 18, 4], ['door', 'z', 18, 14], ['door', 'x', 9, 19.6], ['door', 'x', 9, 26.4], ['stuck', 'x', 9, 29], ['door', 'z', 27, 4], ['stuck', 'x', 12, 19.6], ['door', 'x', 12, 25], ['door', 'x', 12, 28.2], ['stuck', 'z', 27, 18.6]],
      voids: [{ x0: 2.5, x1: 15.5, z0: 2.5, z1: 17.5 }],
      decks: [{ name: 'Outside Walkway', x0: 25.5, x1: 34, z0: -1.5, z1: 0 }, { name: 'Smoking Balcony', x0: 36, x1: 37.5, z0: 6.5, z1: 17.5 }],
    },
  ],
  garden: [[-8.6, 5, 'van'], [41.6, 14.6, 'car'], [44.2, 14.8, 'car'], [41.6, 21, 'car'], [17, 25, 'car', 1], [30, 26.4, 'planter'], [34.4, 21.6, 'planter'], [29.4, 21.6, 'planter'], [6, -6, 'pallet'], [7.4, -6.2, 'pallet'], [9, -5.8, 'crate'], [28, -7, 'pallet'], [29.6, -7, 'pallet'], [18.5, -6.3, 'shed'], [-5, 17.6, 'pallet'], [-5.2, 19.4, 'crate'], [-3, -5, 'bins'], [8, 27, 'tree'], [-9, 25, 'tree'], [43, -6, 'tree'], [38, 26.4, 'hedge'], [12, 23, 'hedge'],
    [31, 22.8, 'biggnome'], [33.2, 22.8, 'gnome'], [28.9, 23.2, 'gnome'], [35.4, 24, 'gnome']],
  paths: [[-13, -4, -0.15, 24], [38.6, -11, 48, 31], [30.4, 20.15, 33.6, 31], [2, -9, 36, -0.15], [14, 22.4, 28, 31]], street: { x: 27, z: 30, arm: [0, -2.8] }, porch: [[30.8, 20.15, 's'], [36.15, 11.4, 'e'], [-0.15, 12.7, 'w'], [8.2, -0.15, 'n'], [36.15, 9, 'e', 1]], roof: { kind: 'flat', x0: 0, x1: 36, z0: 0, z1: 20 }, sign: ['GNOME & SONS', 27, 20.17, 5.6, 's'],
  views: [[17, 4.8, 18.8, 0.78, -0.3, 0.05], [27, 1.5, 19, 0.7, -0.05, 0.05], [27.2, 1.5, 8.2, 0.95, -0.1, -0.04], [34.8, 4.5, 13, 2.25, -0.1, 0.05], [25, 2, 29.4, -0.4, 0.1, 0.05], [1, 1.6, 19, -0.6, 0.02, 0.05]],
};
