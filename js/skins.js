// Finishes for guns: what they look like and what you have to do for them. Looks only, never numbers. No graphics in here:
// paint.js does the painting, career.js knows what somebody has done.

// Colours are linear light, from 0 to 1. kind: which pattern (the list is in paint.js). size: metres of one piece of the pattern. rough, metal: how it shines.
// wear: how much of the paint has come off. metal: the steel parts. rest: plastic and wood; left out, it gets the same as the metal, and null leaves it as it came.
const solid = (c, rough = 0.55, wear = 0.25, metal = 0) => ({ kind: 'solid', c: [c], rough, wear, metal }), many = (kind, size, c, rough = 0.6, wear = 0.2, metal = 0) => ({ kind, size, c, rough, wear, metal });
const BLACK = solid([0.012, 0.012, 0.013], 0.6, 0.1), WOOD = null;

/** need: { level } or { of: something career.js counts, n, say }. */
export const SKINS = {
  factory: { name: 'Factory black', tip: 'How it left the factory.', need: { level: 1 } },
  olive: { name: 'Olive drab', tip: 'Army paint, one even coat.', need: { level: 2 }, metal: solid([0.07, 0.078, 0.036]) },
  sand: { name: 'Sand', tip: 'Desert paint with some use on it.', need: { level: 3 }, metal: solid([0.3, 0.21, 0.115], 0.6, 0.4) },
  primer: { name: 'Primer grey', tip: 'Somebody was going to paint it later.', need: { level: 5 }, metal: solid([0.17, 0.175, 0.18], 0.75, 0.35), rest: BLACK },
  rattle: { name: 'Rattle can', tip: 'Three spray cans and a windy car park.', need: { level: 7 }, metal: many('spray', 0.05, [[0.25, 0.18, 0.1], [0.055, 0.065, 0.03], [0.09, 0.05, 0.025]], 0.7, 0.45) },
  woodland: { name: 'Woodland', tip: 'Four colours for a forest.', need: { level: 9 }, metal: many('camo', 0.06, [[0.075, 0.1, 0.04], [0.13, 0.075, 0.035], [0.27, 0.215, 0.12], [0.012, 0.013, 0.011]]) },
  nickel: { name: 'Brushed nickel', tip: 'Bare, bright and easy to see.', need: { level: 11 }, metal: many('brushed', 0.05, [[0.62, 0.59, 0.54], [0.42, 0.4, 0.37]], 0.3, 0, 1), rest: BLACK },
  winter: { name: 'Winter wash', tip: 'White over black, already coming off.', need: { level: 13 }, metal: many('spray', 0.045, [[0.68, 0.7, 0.72], [0.35, 0.38, 0.41], [0.06, 0.065, 0.07]], 0.75, 0.6) },
  tiger: { name: 'Tiger stripe', tip: 'Long dark stripes over green.', need: { level: 16 }, metal: many('tiger', 0.045, [[0.13, 0.145, 0.06], [0.012, 0.013, 0.011], [0.09, 0.055, 0.025]]) },
  urban: { name: 'Urban digital', tip: 'Grey squares, for grey places.', need: { level: 19 }, metal: many('digital', 0.045, [[0.24, 0.25, 0.26], [0.09, 0.095, 0.1], [0.47, 0.48, 0.48], [0.02, 0.021, 0.023]]) },
  bronze: { name: 'Burnt bronze', tip: 'Baked on, and still a little warm to look at.', need: { level: 22 }, metal: solid([0.235, 0.12, 0.05], 0.4, 0.12, 0.75), rest: BLACK },
  hardened: { name: 'Case-hardened', tip: 'Steel cooked in bone and charcoal. No two are alike.', need: { level: 26 }, metal: many('heat', 0.055, [[0.09, 0.17, 0.42], [0.5, 0.3, 0.1], [0.27, 0.1, 0.27], [0.45, 0.45, 0.42]], 0.27, 0, 1), rest: WOOD },
  damascus: { name: 'Folded steel', tip: 'Two kinds of steel, folded a few hundred times.', need: { level: 30 }, metal: many('folded', 0.085, [[0.56, 0.56, 0.55], [0.1, 0.1, 0.105]], 0.33, 0, 1), rest: BLACK },
  gold: { name: 'Gold plate', tip: 'For whoever has been at this the longest.', need: { level: 36 }, metal: many('brushed', 0.05, [[0.9, 0.56, 0.16], [0.72, 0.42, 0.1]], 0.2, 0, 1), rest: BLACK },

  door: { name: 'Front door', tip: 'Green gloss, the same tin as number 14.', need: { of: 'doors', n: 40, say: 'Get 40 doors open the hard way' }, metal: solid([0.012, 0.075, 0.045], 0.22, 0.2), rest: many('brushed', 0.05, [[0.62, 0.41, 0.15], [0.45, 0.28, 0.09]], 0.32, 0, 1) },
  tape: { name: 'Taped up', tip: 'More sports tape than gun.', need: { of: 'revives', n: 15, say: 'Patch up 15 teammates' }, metal: many('wrap', 0.03, [[0.6, 0.56, 0.47], [0.36, 0.32, 0.25]], 0.95, 0) },
  hazard: { name: 'Hazard stripes', tip: 'Fair warning.', need: { of: 'drones', n: 20, say: 'Shoot down 20 drones' }, metal: many('hazard', 0.045, [[0.62, 0.36, 0.012], [0.012, 0.012, 0.013]], 0.5, 0.4) },
  copper: { name: 'Fresh battery', tip: 'Black, with a copper end.', need: { of: 'defuses', n: 8, say: 'Take the battery out 8 times' }, metal: many('split', 0.42, [[0.014, 0.014, 0.015], [0.62, 0.29, 0.13]], 0.33, 0.1, 0.6), rest: BLACK },
  brick: { name: 'Brickwork', tip: 'Holds up better than most walls in here.', need: { of: 'plants', n: 10, say: 'Leave the smoke alarm 10 times' }, metal: many('brick', 0.036, [[0.23, 0.065, 0.035], [0.13, 0.04, 0.026], [0.34, 0.32, 0.28]], 0.9, 0.1) },
  cloth: { name: 'Tablecloth', tip: 'Red checks, wipes clean.', need: { of: 'held', n: 15, say: 'Win 15 rounds as a defender' }, metal: many('check', 0.024, [[0.66, 0.63, 0.57], [0.4, 0.02, 0.018]], 0.6, 0.12) },
  paper: { name: 'Hallway wallpaper', tip: 'There was half a roll left.', need: { of: 'wins', n: 10, say: 'Win 10 matches' }, metal: many('paper', 0.03, [[0.42, 0.45, 0.35], [0.3, 0.35, 0.25], [0.5, 0.13, 0.11]], 0.8, 0.15) },
  gnome: { name: 'Garden red', tip: 'Glazed and fired, like the hat.', need: { of: 'heads', n: 50, say: 'Take out 50 with a shot to the head' }, metal: solid([0.4, 0.02, 0.013], 0.16, 0.12), rest: solid([0.018, 0.055, 0.2], 0.18, 0.1) },
  blackout: { name: 'Blackout', tip: 'Black on black. It hardly shows in the dark.', need: { of: 'yeezy', n: 1, say: 'Win a match against Yeezy bots' }, metal: many('tiger', 0.05, [[0.006, 0.006, 0.007], [0.0018, 0.0018, 0.002], [0.01, 0.01, 0.011]], 0.38, 0) },
};
/** A finish that exists, whatever was asked for. */
export const skinOf = (id) => (typeof id === 'string' && Object.hasOwn(SKINS, id) ? id : 'factory');
