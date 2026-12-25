// WHISPER STREET LIBRARY. Please be quiet. A reading hall two floors high with a gallery, and an archive underneath.
const stack = (x, z, turn = 1) => [x, z, 'stack', turn];
export default {
  id: 'library', name: 'Whisper Street Library', about: 'Reading hall, gallery and an archive below. Please be quiet.', outer: 'brick', below: 1,
  x0: 0, x1: 30, z0: 0, z1: 18, yard: { x0: -12, x1: 42, z0: -12, z1: 29 }, sides: { n: 'Staff Garden', s: 'Whisper Street', e: 'Bicycle Yard', w: 'Church Lane' },
  sites: [{ id: 'A', rooms: ['reading'] }, { id: 'B', rooms: ['vault'] }],
  spawns: [{ name: 'Whisper Street', x: 21, z: 26, yaw: 0 }, { name: 'Staff Garden', x: 18, z: -9, yaw: Math.PI }, { name: 'Church Lane', x: -9, z: 5, yaw: -Math.PI / 2 }, { name: 'Bicycle Yard', x: 38.5, z: 13, yaw: Math.PI / 2 }],
  levels: [
    { outer: 'block',
      rooms: [
        { id: 'archive', name: 'Archive', style: 'cellar', finish: 'white', x0: 0, x1: 12, z0: 0, z1: 11, put: [stack(3.4, 4.2), stack(3.4, 6.6), stack(5.6, 4.2), stack(5.6, 6.6), stack(7.8, 4.2), stack(7.8, 6.6), stack(10, 5.4), ['s', 'junk', 2.4], [10.2, 9.2, 'crate'], ['n', 'locker', 8]] },
        { id: 'vault', name: 'Rare Books', style: 'study', x0: 12, x1: 21, z0: 0, z1: 8, rugs: [[4.4, 4, 3, 3]], put: [[4.4, 4, 'desk', 0, { size: [2.2, 0.76, 1] }], [4.4, 2.9, 'officechair'], ['n', 'stack', 2.9], ['n', 'stack', 7], ['e', 'shelf', 2], ['e', 'shelf', 3.6], [1.9, 4.6, 'plinth', 0, { size: [0.9, 1.0, 0.9] }], [7, 5.8, 'plinth', 0, { size: [0.9, 1.0, 0.9] }], ['w', 'armchair', 1.0]] },
        { id: 'lower', name: 'Archive Passage', style: 'cellar', x0: 12, x1: 21, z0: 8, z1: 11, put: [['s', 'box', 3.4], ['n', 'locker', 6.4]] },
        { id: 'plantroom', name: 'Plant Room', style: 'cellar', x0: 0, x1: 10, z0: 11, z1: 18, put: [['w', 'boiler', 2], ['w', 'boiler', 3.2], [5, 3.6, 'pillar'], ['s', 'junk', 4], ['s', 'junk', 6.4], [7.4, 2, 'crate']] },
        { id: 'lost', name: 'Lost Property', style: 'cellar', finish: 'cream', x0: 10, x1: 21, z0: 11, z1: 18, put: [['s', 'junk', 4], ['s', 'junk', 6.4], [5, 3.2, 'table'], ['e', 'coats', 4.4], [8.4, 3.2, 'box'], [8.4, 4.2, 'basket']] },
        { id: 'steps', name: 'Book Chute Steps', style: 'cellar', lamp: null, hard: true, x0: 5, x1: 7, z0: -6, z1: 0 },
      ],
      open: [['stuck', 'x', 0, 6], ['door', 'z', 12, 9.6], ['stuck', 'z', 12, 6], ['door', 'x', 11, 8.6], ['stuck', 'x', 8, 13.2], ['door', 'x', 8, 20], ['door', 'x', 11, 13.6], ['stuck', 'z', 10, 17.4, { wide: 0.9 }], ['door', 'x', 11, 19.6]],
      stairs: [{ x0: 10, x1: 11.5, z0: 12.3, z1: 16.8, up: 'n' }, { x0: 0, x1: 1.5, z0: 3, z1: 7.5, up: 's' }, { x0: 5, x1: 7, z0: -6, z1: -1.5, up: 'n', pit: true }],
    },
    {
      rooms: [
        { id: 'children', name: "Children's Corner", style: 'living', finish: 'mint', x0: 0, x1: 6, z0: 0, z1: 11, rugs: [[3.4, 7.4, 3, 3]], put: [['n', 'shelf', 3.6], ['e', 'shelf', 1.6], [3.4, 7.4, 'coffee'], [3.4, 8.5, 'stool'], [4.5, 7.4, 'stool'], [2.4, 6.4, 'ottoman'], ['s', 'shelf', 3], ['w', 'plant', 10.4]] },
        { id: 'reading', name: 'Reading Hall', style: 'study', x0: 6, x1: 24, z0: 0, z1: 11, power: 6.5, lamps: [[1.0, 5.5], [17, 5.5], [5, 1.2], [13, 1.2], [5, 9.8], [13, 9.8]], rugs: [[10.6, 5.2, 5, 3.4]], put: [stack(3.2, 3), stack(5.2, 3), stack(13.8, 3), stack(15.8, 3), stack(13.8, 8), stack(15.8, 8), [10.2, 3.4, 'table'], [9.6, 2.5, 'chair'], [10.8, 4.3, 'chair', 2], [10.2, 6.6, 'table'], [9.6, 7.5, 'chair', 2], [10.9, 5.7, 'chair'], ['n', 'shelf', 9.4], ['n', 'shelf', 11], ['w', 'shelf', 7.8], [6.2, 9.8, 'plinth', 0, { size: [0.8, 1, 0.8] }]] },
        { id: 'cafe', name: 'Quiet Cafe', style: 'kitchen', x0: 24, x1: 30, z0: 0, z1: 11, put: [['n', 'counter', 2], ['n', 'fridge', 4.2], ['w', 'reception', 3.4, { off: 1.2 }], [3.8, 5.8, 'table', 1, { size: [1.2, 0.76, 1] }], [2.9, 5.8, 'chair', 1], [4.7, 5.8, 'chair', 3], [3.8, 8.6, 'table', 1, { size: [1.2, 0.76, 1] }], [2.9, 8.6, 'chair', 1], ['e', 'vending', 1.4]] },
        { id: 'office', name: 'Staff Room', style: 'office', x0: 0, x1: 10, z0: 11, z1: 18, put: [[3, 3, 'desk'], [3, 2.1, 'officechair'], [6, 4, 'desk', 2], [6, 4.9, 'officechair', 2], ['s', 'locker', 1.6], ['s', 'sofa', 7.4], ['w', 'shelf', 1.6], ['n', 'counter', 7.6]] },
        { id: 'foyer', name: 'Foyer', style: 'lobby', x0: 10, x1: 20, z0: 11, z1: 18, rugs: [[5, 5, 3, 3]], pictures: [['n', 8.6]], put: [[5, 3.2, 'reception'], [5, 2.2, 'officechair'], ['s', 'plant', 2.6], ['s', 'plant', 7.6]] },
        { id: 'computers', name: 'Computer Room', style: 'office', x0: 20, x1: 30, z0: 11, z1: 18, put: [[3, 2.6, 'desk'], [3, 1.7, 'officechair'], [5, 2.6, 'desk'], [5, 1.7, 'officechair'], [3, 5, 'desk', 2], [3, 5.9, 'officechair', 2], [5, 5, 'desk', 2], [5, 5.9, 'officechair', 2], [4, 3.8, 'screen'], ['e', 'locker', 3.4], ['s', 'shelf', 8.6]] },
      ],
      open: [['window', 'z', 0, 9.2], ['stuck', 'x', 0, 1.8], ['window', 'x', 0, 13.6], ['window', 'x', 0, 19.0], ['stuck', 'x', 0, 7.2], ['window', 'z', 30, 8], ['stuck', 'z', 30, 3], ['window', 'z', 30, 16], ['stuck', 'x', 18, 15, { wide: 1.4 }], ['window', 'x', 18, 4.4], ['window', 'x', 18, 25],
        ['arch', 'z', 6, 4.4], ['door', 'z', 6, 9.6], ['arch', 'z', 24, 5.4], ['door', 'x', 11, 4.6], ['arch', 'x', 11, 15.2, { wide: 3 }], ['stuck', 'x', 11, 22], ['door', 'x', 11, 27], ['stuck', 'z', 10, 17.4, { wide: 0.9 }], ['door', 'z', 20, 11.8, { wide: 0.9 }]],
      weak: [['x', 18, 26.5, 30], ['x', 0, 24, 27]],
      stairs: [{ x0: 18.5, x1: 20, z0: 12.5, z1: 17, up: 'n' }, { x0: 8, x1: 12.5, z0: 7.1, z1: 8.5, up: 'w' }, { x0: 30, x1: 31.5, z0: 4.5, z1: 9, up: 'n', outside: true }, { x0: -1.5, x1: 0, z0: 7.5, z1: 12, up: 's', outside: true }],
    },
    {
      rooms: [
        { id: 'history', name: 'Local History', style: 'study', finish: 'sand', x0: 0, x1: 6, z0: 0, z1: 11, put: [['n', 'shelf', 1.2], ['n', 'shelf', 2.8], [3, 4.6, 'table', 1], [2, 4.6, 'chair', 1], ['w', 'shelf', 7.4], ['e', 'shelf', 6.6]] },
        { id: 'gallery', name: 'Gallery', style: 'study', x0: 6, x1: 24, z0: 0, z1: 11, power: 7, lamps: [[4.6, 5], [9, 5], [13.4, 5], [9, 1.2], [9, 9.8]], put: [['n', 'shelf', 3], ['n', 'shelf', 8.4], ['n', 'shelf', 14.4], ['s', 'shelf', 5.4], ['s', 'shelf', 13], ['s', 'armchair', 15.4]] },
        { id: 'microfilm', name: 'Microfilm', style: 'office', x0: 24, x1: 30, z0: 0, z1: 11, put: [[2.6, 4.4, 'desk', 1], [1.7, 4.4, 'officechair', 1], [2.6, 7, 'desk', 1], [1.7, 7, 'officechair', 1], ['e', 'locker', 6], ['e', 'locker', 7.3], ['s', 'shelf', 1.6]] },
        { id: 'club', name: 'Book Club', style: 'living', x0: 0, x1: 10, z0: 11, z1: 18, rugs: [[5, 3.4, 4, 3]], put: [[5, 4.8, 'sofa', 2], [3, 3.2, 'armchair', 1], [7, 3.2, 'armchair', 3], [5, 3.2, 'coffee'], ['s', 'shelf', 1.6], ['s', 'shelf', 8.6]] },
        { id: 'upfoyer', name: 'Upper Foyer', style: 'lobby', x0: 10, x1: 20, z0: 11, z1: 18, rugs: [[4, 3.4, 3, 3]], put: [['w', 'plant', 6.4], ['s', 'console', 5], ['w', 'vending', 4.4]] },
        { id: 'head', name: "Head Librarian's Office", style: 'study', finish: 'stripe', x0: 20, x1: 30, z0: 11, z1: 18, rugs: [[5.4, 3.6, 4, 3]], put: [[6, 3.6, 'desk', 3], [7, 3.6, 'officechair', 3], ['s', 'shelf', 2], ['s', 'shelf', 3.6], ['w', 'sofa', 4.8], ['e', 'dresser', 5]] },
      ],
      open: [['window', 'z', 0, 4], ['window', 'x', 0, 11.2, { wide: 1.6 }], ['window', 'x', 0, 17.6, { wide: 1.6 }], ['stuck', 'z', 30, 3.6], ['window', 'z', 30, 14], ['stuck', 'z', 0, 13], ['window', 'z', 0, 15.4], ['window', 'x', 18, 5], ['window', 'x', 18, 15], ['window', 'x', 18, 26],
        ['door', 'z', 6, 1.2], ['door', 'z', 6, 9.8], ['stuck', 'z', 24, 1.4], ['door', 'z', 24, 9.8], ['door', 'x', 11, 3], ['arch', 'x', 11, 15.2, { wide: 3 }], ['stuck', 'x', 11, 27], ['door', 'z', 10, 13], ['door', 'z', 20, 11.8, { wide: 0.9 }]],
      voids: [{ x0: 8, x1: 22, z0: 2.5, z1: 8.5 }],
      decks: [{ name: 'Fire Stairs', x0: 30, x1: 31.5, z0: 2, z1: 4.5 }, { name: 'Side Balcony', x0: -1.5, x1: 0, z0: 12, z1: 17 }],
    },
  ],
  garden: [[15, 24.6, 'biggnome', 0, { size: [0.96, 2, 0.96] }], [10.6, 20.4, 'planter'], [19.4, 20.4, 'planter'], [5, 21.6, 'hedge'], [26, 22, 'hedge'], [35.6, 5, 'shed'], [36, 20.6, 'car', 0], [-6, 1, 'tree'], [-7, 20, 'tree'], [11, -8, 'tree'], [27, -8, 'tree'], [22, -5, 'hedge'], [-4.6, 7, 'bins'], [12, -4.6, 'grill'], [33.4, 14, 'wheelie'], [12.6, 19.2, 'gnome'], [17.4, 19.2, 'gnome'], [4.2, -6.4, 'gnome', 1]],
  paths: [[-60, 27, 90, 34], [13, 18.15, 17, 27], [32, 1, 42, 26], [-5, 4, -0.15, 9]], street: { x: 9, z: 28, arm: [0, -2.8] }, porch: [[13.9, 18.15, 's'], [30.15, 2.2, 'e'], [8.1, -0.15, 'n'], [-0.15, 12.2, 'w', 1]], roof: { kind: 'hip', x0: 0, x1: 30, z0: 0, z1: 18, high: 4, chimney: [6, 12] }, sign: ['LIBRARY', 15, 18.17, 2.85, 's'],
  views: [[23.2, 4.8, 10.3, 0.95, -0.28, 0.05], [7, 1.5, 10.2, -0.85, -0.03, 0.05], [15, 1.7, 26, 0.1, 0.16, 0.05], [12.7, -1.5, 7.3, -0.8, -0.08, 0.04], [19, 1.5, 17.2, 0.9, -0.03, 0.04], [11.4, -1.5, 1, 2.2, -0.04, 0.05]],
};
