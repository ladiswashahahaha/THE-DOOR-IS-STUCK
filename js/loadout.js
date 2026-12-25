// Loadouts: checking them, and working out what they do to a gun and to the person carrying it. No graphics.
import { skinOf } from './skins.js';
import { ABILITIES, GUNS, OPS, PARTS, POINTS, STATS, opsOf } from './ops.js';

const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
export const gunsFor = (slot) => Object.keys(GUNS).filter((g) => GUNS[g].slot === slot);
export const abilitiesOf = (side) => Object.keys(ABILITIES).filter((a) => ABILITIES[a].side === side);
export const spent = (stats) => Object.keys(STATS).reduce((n, k) => n + stats[k], 0);

/** Makes a proper loadout out of anything: an operator's name, an old save, or something a stranger sent. */
export function clean(raw, side) {
  if (typeof raw === 'string') raw = OPS[raw];
  const k = raw ?? {}, base = opsOf(side)[0], out = { name: String(k.name ?? 'Custom').slice(0, 18) };
  out.gun = has(GUNS, k.gun) && GUNS[k.gun].slot === 'main' ? k.gun : base.gun;
  out.arm = has(GUNS, k.arm) && GUNS[k.arm].slot === 'side' ? k.arm : base.arm;
  for (const p of Object.keys(PARTS)) out[p] = has(PARTS[p], k[p]) ? k[p] : Object.keys(PARTS[p])[0];
  out.ability = has(ABILITIES, k.ability) && ABILITIES[k.ability].side === side ? k.ability : base.ability;
  out.skin = skinOf(k.skin); out.armskin = skinOf(k.armskin); // looks only
  out.stats = {}; for (const s of Object.keys(STATS)) { const n = Math.floor(Number(k.stats?.[s] ?? POINTS.usual)); out.stats[s] = Number.isFinite(n) ? Math.max(0, Math.min(POINTS.most, n)) : POINTS.usual; }
  if (spent(out.stats) > POINTS.all) for (const s of Object.keys(STATS)) out.stats[s] = POINTS.usual;
  return out;
}
/** The gun's own numbers after its parts and the hands that hold it. */
export function tune(id, parts, stats) {
  const g = { ...GUNS[id], id, climb: 1, sway: 1, quiet: !!GUNS[id].quiet, laser: false }, aim = stats.aim - POINTS.usual, quick = stats.hands - POINTS.usual;
  if (parts) for (const p of Object.keys(PARTS)) { const x = PARTS[p][parts[p]]; for (const [k, v] of Object.entries(x.by)) g[k] *= v; if (x.zoom) g.zoom = x.zoom; g.quiet ||= !!x.quiet; g.laser ||= !!x.laser; }
  g.kick *= 1 - 0.08 * aim; g.climb *= 1 - 0.07 * aim; g.spread *= 1 - 0.06 * aim; g.sway *= 1 - 0.1 * aim;
  g.reload *= 1 - 0.07 * quick; g.raise *= 1 - 0.08 * quick; g.swap = 1 * (1 - 0.09 * quick);
  return g;
}
/** What the points do to the person. */
export function body(stats) {
  const d = (k) => stats[k] - POINTS.usual;
  return { max: 100 + 6 * d('tough'), pace: 1 + 0.03 * d('speed'), tread: 1 - 0.18 * d('quiet'), work: 1 + 0.12 * d('tools') };
}
