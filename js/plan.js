// A small plan of the building for the screen before a round: the rooms seen from above, the two sites, and where you can start.
/** Drawn as SVG text. The floor shown is the one you start on. */
export function floorPlan(match, spot) {
  const { map, side } = match, { yard: Y, house: H } = map, at = match.places(side), me = at[spot], level = side === 'attack' ? map.below : map.levels.findIndex((l) => l.y === me.y), rooms = map.rooms.filter((r) => r.level === level);
  const [A, B] = map.sites, close = Math.hypot(A.x - B.x, A.z - B.z) < 5; // one above the other
  const box = (r, c) => `<rect class="${c}" x="${r.x0}" y="${r.z0}" width="${r.x1 - r.x0}" height="${r.z1 - r.z0}"/>`, dot = (p, k) => `<circle class="${k === spot ? 'me' : 'other'}" cx="${p.x}" cy="${p.z}" r="${k === spot ? 1.15 : 0.8}"/>`;
  return `<svg viewBox="${Y.x0} ${Y.z0} ${Y.x1 - Y.x0} ${Y.z1 - Y.z0}">${box(Y, 'yard')}${box(H, 'house')}${rooms.map((r) => box(r, 'room')).join('')}${(['take', 'clear'].includes(match.mission?.kind) ? [] : map.sites).map((s, k) => `<text class="${s.level === level ? '' : 'away'}" x="${s.x + (close ? k * 5 - 2.5 : 0)}" y="${s.z + 1.2}">${s.id}</text>`).join('')}${at.map((p, k) => (side === 'attack' || k === spot ? dot(p, k) : '')).join('')}</svg>`;
}
