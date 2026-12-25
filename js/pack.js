// Turns what happens in a match into plain data that can be sent to another computer, and back. People, walls, doors and so on
// become short names ("f3", "w12"), because the other side has its own; everything else is copied. No graphics, no network.
import { Wall } from './world.js';
import { Drone } from './drone.js';
import { Fighter } from './match.js';
import { load } from './acts.js';

const LISTS = ['thrown', 'placed', 'charges', 'clouds'], round = (n, k = 1e4) => Math.round(n * k) / k;
export class Packer {
  constructor(match) { this.m = match; this.uids = new WeakMap(); this.next = 1; this.things = new Map(); this.tags = new WeakMap(); this.last = 1; }
  /** Tells one kick, reload or job from the next. */
  tag(o) { let n = this.tags.get(o); if (!n) this.tags.set(o, (n = this.last++)); return n; }
  /** A number that stays with a grenade, a gnome or a cloud for as long as it exists. */
  uid(o) { let n = this.uids.get(o); if (!n) this.uids.set(o, (n = this.next++)); return n; }
  loose(o) { const { m } = this; return this.uids.has(o) || o === m.device || LISTS.some((l) => m[l].includes(o)); }
  name(o) {
    const { m } = this, w = m.world; if (o instanceof Fighter) return 'f' + o.id; if (o instanceof Wall) return 'w' + o.id; if (o instanceof Drone) return 'd' + o.n;
    if (w.openings[o.id] === o) return 'o' + o.id; if (w.panes[o.id] === o) return 'p' + o.id; if (o.what === 2 || o.what === 4) { const b = w.boxes.indexOf(o); return b < 0 ? 'l' + w.slabs.indexOf(o) : 'b' + b; }
    const s = m.sites.indexOf(o); if (s >= 0) return 's' + s; if ('pellets' in o) for (const f of m.fighters) { const g = f.guns.findIndex((q) => q.s === o); if (g >= 0) return 'g' + f.id + '.' + g; } return null;
  }
  pack(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? round(v) : { $: v > 0 ? 'inf' : 'zero' }; if (v === null || typeof v === 'string' || typeof v === 'boolean') return v; if (typeof v !== 'object') return undefined;
    if (Array.isArray(v)) return v.map((x) => this.pack(x) ?? null); const n = this.name(v); if (n) return { $: n };
    if (v.plan && v.rate) return { $: 'load', id: v.id, empty: v.empty, room: v.plan.marks.filter(([, s]) => s === 'in').length, rate: round(v.rate), time: round(v.time), t: round(v.t) }; // the plan of a reload can be worked out again
    const p = Object.getPrototypeOf(v); if (p !== Object.prototype && p !== null) return undefined;
    return this.loose(v) ? { $: 't' + this.uid(v), v: this.inside(v) } : this.inside(v);
  }
  inside(v) { const out = {}; for (const [k, x] of Object.entries(v)) { if (k === 'acting') continue; const q = this.pack(x); if (q !== undefined) out[k] = q; } return out; }
  open(v) {
    if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map((x) => this.open(x)); const { m } = this, w = m.world, n = v.$; if (!n) { const out = {}; for (const [k, x] of Object.entries(v)) if (k !== '__proto__') out[k] = this.open(x); return out; }
    if (n === 'inf') return Infinity; if (n === 'zero') return 0; if (n === 'load') return { ...load(v.id, 1, v.empty, v.room), rate: v.rate, time: v.time, t: v.t };
    const id = +n.slice(1); switch (n[0]) {
      case 'f': return m.fighters[id] ?? null; case 'w': return w.walls[id] ?? null; case 'd': return m.drones[id] ?? null; case 'o': return w.openings[id] ?? null; case 'p': return w.panes[id] ?? null; case 'b': return w.boxes[id] ?? null; case 'l': return w.slabs[id] ?? null; case 's': return m.sites[id] ?? null;
      case 'g': { const [f, g] = n.slice(1).split('.'); return m.fighters[f]?.guns[g]?.s ?? null; }
      case 't': { let o = this.things.get(id); if (!o) { this.things.set(id, (o = this.open(v.v))); this.uids.set(o, id); } return o; }
    }
    return null;
  }
}
