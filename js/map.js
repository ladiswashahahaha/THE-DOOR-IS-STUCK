// The building being played in. Every plan is in js/maps; useMap() picks one, and everything exported here is about that one.
// Metres; x goes east, z goes south, y goes up. The street is at 0, floors are 3 metres apart. No graphics.
import { build, boxOf, rampAt, CELL, HIGH, STOREY, STEPS } from './maps/build.js';
import house from './maps/house.js';
import hotel from './maps/hotel.js';
import gnomes from './maps/gnomes.js';
import library from './maps/library.js';
import baths from './maps/baths.js';
import range from './maps/range.js';

export { CELL, HIGH, STOREY, STEPS, boxOf, rampAt };
export const PLANS = [house, hotel, gnomes, library, baths, range];
/** The ones a match can be played in. */
export const MAPS = PLANS.filter((p) => !p.hidden).map(({ id, name, about, levels }) => ({ id, name, about, floors: levels.length }));

export let MAP = null, HOUSE = null, YARD = null, ROOMS = null, PROPS = null, WALLS = null, SITES = null, SPAWNS = null;
const built = {};
/** Switches to another building. Costs nothing if it is already the one in use. */
export function useMap(id) {
  const plan = PLANS.find((p) => p.id === id) ?? PLANS[0], m = (built[plan.id] ??= build(plan));
  if (m !== MAP) { MAP = m; HOUSE = m.house; YARD = m.yard; ROOMS = m.rooms; PROPS = m.props; WALLS = m.walls; SITES = m.sites; SPAWNS = m.spawns; }
  return m;
}
useMap(PLANS[0].id);

/** Which floor a height belongs to: 0 is the lowest one. Stairs count as the floor they start from until just before the top. */
export const levelAt = (y) => Math.max(0, Math.min(MAP.levels.length - 1, Math.floor((y + 0.4 - MAP.base) / STOREY)));
export function roomAt(x, z, y = 0) { const l = levelAt(y); return ROOMS.find((r) => r.level === l && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) ?? null; }
export const deckAt = (x, z, y = 0) => { const l = levelAt(y); return MAP.decks.find((d) => d.level === l && x >= d.x0 && x < d.x1 && z >= d.z0 && z < d.z1) ?? null; };
export function placeName(x, z, y = 0) {
  const r = roomAt(x, z, y) ?? deckAt(x, z, y); if (r) return r.name;
  const h = HOUSE, off = [[z - h.z1, 's'], [h.z0 - z, 'n'], [x - h.x1, 'e'], [h.x0 - x, 'w']].sort((a, b) => b[0] - a[0])[0][1];
  return MAP.sides[off];
}
/** The site somebody is standing in, if any. */
export const siteAt = (x, z, y = 0) => { const r = roomAt(x, z, y); return r ? (SITES.find((s) => s.zone.includes(r)) ?? null) : null; };
