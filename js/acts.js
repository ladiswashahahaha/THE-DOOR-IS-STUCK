// How a kick and a blow with the gun go, second by second. match.js moves the body with it and hits when it says so;
// people.js, hands.js and bodycam.js pose the leg, the gun and the camera with the same numbers.
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** time: all of it. back: when they have stepped back. out: when it goes forward. hit: when it lands. */
export const BLOWS = { boot: { time: 1.05, back: 0.36, out: 0.4, hit: 0.54 }, butt: { time: 0.66, back: 0, out: 0.1, hit: 0.22 } };
/** How far they stand from the wall: after the step back, and with the leg out. */
export const BACK = 1.2, REACH = 0.8;
/** wind: the knee is up, or the gun is drawn back. thrust: it is out, 1 at the moment it lands. */
export function blow(k) {
  if (!k) return { wind: 0, thrust: 0 }; const { time, out, hit } = BLOWS[k.style], t = k.t, go = Math.max(0, Math.min(1, (t - out) / (hit - out))) ** 2.2, home = 1 - smooth((t - hit - 0.13) / (time - hit - 0.17));
  return { wind: smooth((t - (k.style === 'boot' ? 0.12 : 0)) / (out - (k.style === 'boot' ? 0.1 : 0))) * home, thrust: go * home };
}

// ---------- Jobs that keep both hands busy ----------
const BEAT = 0.42; // one blow of the hammer, as match.js counts them
/** Where the hands are during a job, in metres from the spot being worked on: [right, up, out towards the worker]. tool: what the right hand holds, way: which way it points. */
export function work(b, out) {
  out ??= { L: [0, 0, 0], R: [0, 0, 0], way: [0, 1, 0], tool: null, rise: 0, item: null }; const n = b.t / BEAT, p = n - Math.floor(n), lift = p < 0.62 ? smooth(p / 0.62) : 1 - ((p - 0.62) / 0.38) ** 2, k = Math.min(1, b.t / b.time), set = (L, R, way = [0, 1, 0], tool = null) => { out.L = L; out.R = R; out.way = way; out.tool = tool; };
  out.rise = 0; out.item = null; const at = Math.floor(n) % 2 ? 0.17 : -0.12, next = (Math.floor(n) + 1) % 2 ? 0.17 : -0.12, side = at + (next - at) * smooth(p / 0.62), hum = Math.sin(b.t * 90) * 0.0025, push = Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.5);
  switch (b.kind) {
    case 'board': out.rise = -0.45 + k * 0.85; set([side - 0.27, 0.05, 0.05], [side + 0.03, -0.2 + lift * 0.16, 0.09 + lift * 0.2], [0, 1, -0.25 + lift * 1.3], 'hammer'); break;
    case 'unboard': out.rise = 0.35 - k * 0.7; { const pull = Math.max(0, Math.sin(n * Math.PI)); set([side - 0.1, 0.1 - pull * 0.1, 0.16 + pull * 0.12], [side + 0.12, -0.12 - pull * 0.14, 0.2 + pull * 0.17], [-0.6, 0.55 + pull * 0.3, -0.7 + pull * 0.7], 'bar'); } break;
    case 'seal': { const spot = Math.floor(k * 3.99), go = smooth((k * 4 - spot) / 0.25), hole = [[-0.18, 0.28], [0.2, 0.28], [0.2, -0.2], [-0.18, -0.2]], a = hole[Math.max(0, spot - 1)], c = hole[spot], x = a[0] + (c[0] - a[0]) * go, y = a[1] + (c[1] - a[1]) * go; set([x - 0.05, y - 0.045, 0.2 + hum], [x + 0.015, y - 0.05, 0.27 + hum], [0, 0, -1], 'drill'); } break;
    case 'charge': out.item = 'charge'; set([-0.1, 0.03, 0.05 + (1 - push) * 0.2], [0.1, -0.05, 0.05 + (1 - push) * 0.2 + hum * 3]); break;
    case 'plant': out.item = 'alarm'; set([-0.09, 0.05 + (1 - push) * 0.3, 0.02], [0.09, 0.05 + (1 - push) * 0.3 + Math.sin(b.t * 9) * 0.012, 0.03]); break;
    case 'defuse': set([-0.1, 0.05, 0.03], [0.05 + Math.cos(b.t * 7) * 0.02, 0.085 + Math.sin(b.t * 7) * 0.015, 0.02]); break;
    case 'wedge': out.item = 'wedge'; set([-0.07, 0.03, 0.1 + (1 - push) * 0.15], [0.05, 0.05 + lift * 0.14, 0.14]); break;
    case 'rope': set([-0.06, 0.02 + Math.sin(b.t * 8) * 0.05, 0.12], [0.07, -0.16 - Math.sin(b.t * 8) * 0.05, 0.16]); break;
    case 'revive': { const wrap = b.t * 5; set([-0.09 + Math.sin(wrap) * 0.02, 0.03, 0.02], [0.07 + Math.cos(wrap) * 0.07, 0.03 + Math.max(0, Math.sin(wrap)) * 0.09, 0.03]); } break;
    case 'drag': set([-0.17, 0.02 + Math.sin(b.t * 6) * 0.01, 0.03], [0.17, 0.02 - Math.sin(b.t * 6) * 0.01, 0.03]); break;
    case 'firstaid': set([-0.08, 0.02, 0.05], [0.07 + Math.cos(b.t * 6) * 0.05, -0.04 + Math.sin(b.t * 6) * 0.06, 0.05]); break;
    default: set([-0.06, 0.05, 0.04], [0.1, -0.05, 0.06]);
  }
  return out;
}
