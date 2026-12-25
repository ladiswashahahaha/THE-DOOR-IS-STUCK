// THE ADEQUATE. A three-storey hotel that has never once been called good. Gallery over the lobby, fire escapes on both ends.
const bedroom = (id, name, x0, x1, z0, z1, side, more = {}) => ({ id, name, style: 'bedroom', x0, x1, z0, z1, ...more, put: more.put ?? [[side, 'bed', 2.4], [side, 'night', 1.1], [side, 'night', 3.7], ['s', 'drawers', 3.6], ['e', 'wardrobe', 1.6]], rugs: [[2.4, (z1 - z0) / 2, 2.6, 2.6]] });
export default {
  id: 'hotel', name: 'The Adequate Hotel', about: 'Three floors, a gallery over the lobby and two fire escapes.', outer: 'brick', below: 0,
  x0: 0, x1: 32, z0: 0, z1: 16, yard: { x0: -13, x1: 44, z0: -11, z1: 27 }, sides: { n: 'Delivery Yard', s: 'Front Steps', e: 'Car Park', w: 'Bin Alley' },
  sites: [{ id: 'A', rooms: ['suite'] }, { id: 'B', rooms: ['restaurant'] }],
  spawns: [{ name: 'Front Steps', x: 12, z: 24.5, yaw: 0 }, { name: 'Delivery Yard', x: 15, z: -8.5, yaw: Math.PI }, { name: 'Bin Alley', x: -9.5, z: 12, yaw: -Math.PI / 2 }, { name: 'Car Park', x: 41, z: 13, yaw: Math.PI / 2 }],
  levels: [
    {
      rooms: [
        { id: 'toilets', name: 'Toilets', style: 'bath', x0: 0, x1: 5, z0: 0, z1: 4, put: [['n', 'toilet', 0.8], ['n', 'toilet', 2.2], ['e', 'basin', 1.2]] },
        { id: 'pantry', name: 'Pantry', style: 'utility', x0: 5, x1: 10, z0: 0, z1: 4, put: [['n', 'junk', 1.4], ['n', 'junk', 3.6], ['w', 'fridge', 2.6]] },
        { id: 'restaurant', name: 'Restaurant', style: 'dining', x0: 0, x1: 10, z0: 4, z1: 16, rugs: [[5, 6, 5, 8]], pictures: [['e', 10.6]], put: [[3, 3.2, 'table'], [2.4, 2.3, 'chair'], [3.6, 4.1, 'chair', 2], [7, 4.4, 'table', 1], [6.1, 4, 'chair', 1], [7.9, 4.9, 'chair', 3], [3, 7.2, 'table'], [2.3, 8.1, 'chair', 2], [3.7, 6.3, 'chair'], [6.8, 9, 'table'], [6.2, 9.9, 'chair', 2], [7.4, 8.1, 'chair'], ['w', 'dresser', 9.8], ['s', 'plant', 0.6], ['s', 'plant', 9.4], ['w', 'piano', 1.4]] },
        { id: 'kitchen', name: 'Hotel Kitchen', style: 'kitchen', x0: 10, x1: 20, z0: 0, z1: 5, put: [['n', 'counter_hob', 4.4], ['n', 'counter_sink', 6.6, { size: [1.3, 0.92, 0.62] }], [3.6, 2.8, 'island'], [6.6, 2.8, 'island'], ['e', 'fridge', 0.8], ['e', 'fridge', 1.6], ['w', 'shelf', 1.1]] },
        { id: 'manager', name: "Manager's Office", style: 'office', x0: 20, x1: 27, z0: 0, z1: 5, put: [[3.4, 2.5, 'desk'], [3.4, 1.5, 'officechair'], ['w', 'locker', 1.2], ['e', 'shelf', 1.4], ['e', 'shelf', 3.0]] },
        { id: 'service', name: 'Service Stairs', style: 'utility', x0: 27, x1: 32, z0: 0, z1: 8 },
        { id: 'staffhall', name: 'Staff Corridor', style: 'corridor', x0: 10, x1: 27, z0: 5, z1: 8, put: [['n', 'console', 6], ['s', 'basket', 5.5], ['s', 'junk', 8]] },
        { id: 'lobby', name: 'Lobby', style: 'lobby', x0: 10, x1: 20, z0: 8, z1: 16, rugs: [[5, 5.2, 3, 4]], put: [['w', 'reception', 3.6, { off: 1.0 }], ['w', 'shelf', 0.9], [8.4, 5.6, 'sofa', 3], ['s', 'plant', 0.6], ['s', 'plant', 9.4], [3.4, 6.6, 'armchair', 1]] },
        { id: 'bar', name: 'The Adequate Bar', style: 'dining', finish: 'green', x0: 20, x1: 32, z0: 8, z1: 16, rugs: [[8.4, 4.4, 4, 3]], pictures: [['n', 9.6]], put: [['n', 'shelf', 2.6], ['n', 'shelf', 4.2], [2.4, 2.1, 'reception'], [5.2, 2.1, 'reception'], [2, 3, 'stool'], [3.4, 3, 'stool'], [5, 3, 'stool'], [8.4, 4.6, 'pool'], ['s', 'sofa', 2], ['s', 'coffee', 2, { off: 1.4 }], ['s', 'armchair', 10.8], ['e', 'vending', 1.2]] },
      ],
      open: [['window', 'z', 0, 7.4], ['window', 'z', 0, 11.6], ['window', 'x', 16, 3.2], ['window', 'x', 16, 7], ['stuck', 'x', 16, 15, { wide: 1.4 }], ['window', 'x', 16, 23.8], ['window', 'x', 16, 28.4], ['stuck', 'z', 32, 13], ['stuck', 'x', 0, 11.6], ['window', 'x', 0, 18, { y0: 1.1 }], ['window', 'x', 0, 23.6], ['stuck', 'x', 0, 29.5], ['window', 'z', 0, 2, { wide: 1.2, y0: 1.1 }],
        ['door', 'x', 4, 4], ['stuck', 'x', 4, 8.6], ['door', 'z', 10, 6.5], ['arch', 'z', 10, 14.2], ['door', 'z', 10, 3.2], ['door', 'x', 5, 12], ['stuck', 'x', 5, 19], ['door', 'x', 5, 25.8], ['stuck', 'z', 20, 3.6], ['door', 'z', 27, 6.6], ['door', 'x', 8, 12.6], ['door', 'x', 8, 26.2], ['arch', 'z', 20, 13.4]],
      weak: [['z', 0, 4, 6]],
      stairs: [{ x0: 14.5, x1: 19, z0: 8, z1: 9.4, up: 'e' }, { x0: 30.5, x1: 32, z0: 1.2, z1: 5.7, up: 's' }, { x0: -1.5, x1: 0, z0: -1.5, z1: 3, up: 's', outside: true }, { x0: 32, x1: 33.5, z0: 3.5, z1: 8, up: 's', outside: true }],
    },
    {
      rooms: [
        bedroom('r101', 'Room 101', 0, 7, 0, 5, 'n'), bedroom('r102', 'Room 102', 7, 14, 0, 5, 'n'), bedroom('r103', 'Room 103', 14, 20, 0, 5, 'n'), bedroom('r104', 'Room 104', 20, 27, 0, 5, 'n'),
        { id: 'service1', name: 'Service Stairs', style: 'utility', x0: 27, x1: 32, z0: 0, z1: 8 },
        { id: 'hall1', name: 'First Floor Corridor', style: 'corridor', x0: 0, x1: 27, z0: 5, z1: 8, rugs: [[15, 1.6, 10, 1.2]], pictures: [['s', 16.4]], put: [['s', 'console', 8.4], ['s', 'plant', 18.4], ['n', 'vending', 12.4]] },
        { id: 'family', name: 'Family Room', style: 'bedroom', finish: 'mint', x0: 0, x1: 10, z0: 8, z1: 16, rugs: [[5, 4, 4, 3]], put: [['s', 'bed', 2.2], ['s', 'bed', 6.6], ['s', 'night', 4.4], ['e', 'wardrobe', 5.4], ['n', 'drawers', 6.2], [5, 3.4, 'coffee'], ['n', 'armchair', 1.2]] },
        { id: 'gallery', name: 'Lobby Gallery', style: 'corridor', finish: 'sand', x0: 10, x1: 20, z0: 8, z1: 16, put: [['w', 'plant', 7.4], ['e', 'plant', 7.4], ['w', 'console', 5]] },
        { id: 'suite', name: 'Honeymoon Suite', style: 'living', finish: 'stripe', x0: 20, x1: 32, z0: 8, z1: 16, rugs: [[3.4, 4.6, 4, 3], [9, 5, 3, 3]], pictures: [['n', 3.4], ['w', 1.2]], put: [['s', 'bed', 8.6], ['s', 'night', 7.3], ['s', 'night', 9.9], [3.4, 4.8, 'sofa', 2], [3.4, 3.4, 'coffee'], ['n', 'wardrobe', 7.6], ['n', 'tv', 3.6], ['w', 'shelf', 6.8], [6.2, 3.4, 'screen', 1], ['e', 'bath', 2.4], [5.6, 6.6, 'armchair', 3]] },
      ],
      open: [['window', 'z', 0, 1.4, { wide: 1.4 }], ['stuck', 'z', 0, 3.8], ['window', 'x', 0, 10], ['window', 'x', 0, 17], ['window', 'x', 0, 24.6], ['window', 'z', 0, 12], ['window', 'x', 16, 4.4], ['window', 'x', 16, 15], ['window', 'x', 16, 24], ['window', 'z', 32, 13.6], ['stuck', 'z', 32, 8.9, { wide: 0.9 }],
        ['door', 'x', 5, 1.2], ['door', 'x', 5, 8.6], ['stuck', 'x', 5, 15.2], ['door', 'x', 5, 22], ['door', 'z', 7, 4.2, { wide: 0.9 }], ['stuck', 'z', 20, 4.2, { wide: 0.9 }], ['door', 'z', 27, 6.6], ['door', 'x', 8, 5], ['arch', 'x', 8, 12], ['stuck', 'x', 8, 25.6], ['door', 'z', 10, 10], ['stuck', 'z', 20, 11.8]],
      voids: [{ x0: 12, x1: 18, z0: 11, z1: 14.5 }],
      stairs: [{ x0: 2, x1: 6.5, z0: 5, z1: 6.4, up: 'e' }, { x0: 27, x1: 28.5, z0: 1.2, z1: 5.7, up: 's' }, { x0: -3, x1: -1.5, z0: -1.5, z1: 3, up: 'n', outside: true, thin: true }],
      decks: [{ name: 'Fire Escape', x0: -3, x1: 0, z0: 3, z1: 5 }, { name: 'Fire Escape', x0: 32, x1: 33.5, z0: 8, z1: 15 }],
    },
    {
      rooms: [
        bedroom('r201', 'Room 201', 0, 7, 0, 5, 'n'), bedroom('r202', 'Room 202', 7, 14, 0, 5, 'n', { finish: 'mint' }), bedroom('r203', 'Room 203', 14, 20, 0, 5, 'n'), bedroom('r204', 'Room 204', 20, 27, 0, 5, 'n', { finish: 'stripe' }),
        { id: 'service2', name: 'Service Stairs', style: 'utility', x0: 27, x1: 32, z0: 0, z1: 8 },
        { id: 'hall2', name: 'Second Floor Corridor', style: 'corridor', x0: 0, x1: 27, z0: 5, z1: 8, rugs: [[15, 1.6, 10, 1.2]], put: [['s', 'console', 10], ['s', 'plant', 20]] },
        { id: 'linen', name: 'Linen Room', style: 'utility', x0: 0, x1: 6, z0: 8, z1: 16, put: [['w', 'washer', 2], ['w', 'washer', 2.7], ['w', 'washer', 3.4], ['s', 'junk', 1.6], ['e', 'shelf', 5.4], [3, 4.6, 'basket'], [3, 5.6, 'basket']] },
        { id: 'flat', name: "Manager's Flat", style: 'living', x0: 6, x1: 16, z0: 8, z1: 16, rugs: [[5, 4, 4, 3]], put: [[5, 4.6, 'sofa', 2], [5, 3.2, 'coffee'], ['n', 'tv', 5.2], ['w', 'bed', 5.8], ['e', 'counter', 4.4], ['e', 'fridge', 2.4], ['s', 'table', 6]] },
        { id: 'conference', name: 'Meeting Room', style: 'office', x0: 16, x1: 24, z0: 8, z1: 16, put: [[4, 4, 'table', 0, { size: [4.2, 0.76, 1.3] }], [2.7, 3, 'officechair'], [4, 3, 'officechair'], [5.3, 3, 'officechair'], [2.9, 5, 'officechair', 2], [4.7, 5, 'officechair', 2], ['s', 'console', 6]] },
        { id: 'gym', name: 'Gym', style: 'works', x0: 24, x1: 32, z0: 8, z1: 16, put: [[2.4, 3.2, 'bench'], [2.4, 5.2, 'bench'], [5.4, 4, 'crate', 0, { size: [1.6, 0.6, 1.6] }], ['s', 'locker', 0.9], ['s', 'locker', 2.2], ['e', 'vending', 6.6]] },
      ],
      open: [['stuck', 'z', 0, 2.6], ['window', 'x', 0, 3.6], ['window', 'x', 0, 10], ['window', 'x', 0, 24.6], ['window', 'z', 0, 12], ['window', 'x', 16, 11], ['window', 'x', 16, 20], ['window', 'x', 16, 28], ['window', 'z', 32, 12],
        ['door', 'x', 5, 1.2], ['door', 'x', 5, 8.6], ['door', 'x', 5, 19.3, { wide: 0.9 }], ['stuck', 'x', 5, 22], ['stuck', 'z', 14, 3.6], ['door', 'z', 27, 6.6], ['door', 'x', 8, 3], ['stuck', 'x', 8, 13.4], ['door', 'x', 8, 18.4], ['door', 'x', 8, 25.6], ['door', 'z', 6, 9.6], ['stuck', 'z', 16, 14.6], ['arch', 'z', 24, 12]],
      decks: [{ name: 'Fire Escape', x0: -3, x1: 0, z0: -3, z1: -1.5 }, { name: 'Fire Escape', x0: -1.5, x1: 0, z0: -1.5, z1: 5 }],
    },
  ],
  garden: [[36.6, 21, 'van', 1], [38.6, 4, 'car'], [41.2, 4.4, 'car'], [-7, 4.4, 'bins'], [-7, 6.4, 'bins'], [6, -6, 'pallet'], [7.6, -6.2, 'pallet'], [20, -5, 'crate'], [21.2, -4.8, 'crate'], [22.4, 18.2, 'planter'], [8, 18.2, 'planter'], [19, 18.4, 'planter'], [4.6, 22, 'hedge'], [25, 22, 'hedge'], [-9, 22, 'tree'], [30, -7.4, 'tree'], [-9.4, -6, 'tree'], [12.6, 17.2, 'gnome'], [17.4, 17.2, 'gnome'], [-5.4, 16.4, 'wheelie']],
  paths: [[12.4, 16.15, 17.6, 80], [34, -11, 44, 27], [-60, 29, 90, 36], [2, -9, 32, -0.15], [-7.6, -4, -0.15, 16]], street: { x: 30, z: 28.4, arm: [0, -2.6] }, porch: [[13.9, 16.15, 's'], [32.15, 12.1, 'e'], [28.6, -0.15, 'n'], [10.7, -0.15, 'n']], roof: { kind: 'flat', x0: 0, x1: 32, z0: 0, z1: 16 }, sign: ['THE ADEQUATE', 15, 16.17, 6.1, 's'],
  views: [[19.2, 4.7, 15.3, 0.6, -0.3, -0.04], [9.2, 1.5, 15.2, 0.62, -0.08, 0.05], [12, 1.8, 25, -0.2, 0.17, 0.05], [31.2, 4.5, 15.2, 0.95, -0.1, -0.05], [21, 1.5, 15.2, -0.72, -0.05, 0.05], [1.4, 4.5, 7.4, -1.5, -0.03, 0.02]],
};
