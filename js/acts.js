// How a kick and a blow with the gun go, second by second. match.js moves the body with it and hits when it says so;
// people.js, hands.js and bodycam.js pose the leg, the gun and the camera with the same numbers.
const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, clamp01 = (t) => Math.max(0, Math.min(1, t)), mix = (a, b, t) => a + (b - a) * t;
/** How badly somebody is hurt: 0 down to half their health, 1 when nearly dead. Their hands shake with it, and everything they do with them takes longer. */
export const weak = (f) => (f.alive ? Math.max(0, Math.min(1, (0.5 - f.hp / f.max) / 0.4)) : 0);
/** How fast shaking hands get on. */
export const pace = (f) => 1 - 0.28 * weak(f);
/** time: all of it. back: when they have stepped back. out: when it goes forward. hit: when it lands. */
export const BLOWS = { boot: { time: 1.05, back: 0.36, out: 0.4, hit: 0.54 }, butt: { time: 0.66, back: 0, out: 0.1, hit: 0.22 } };
/** How far they stand from the wall: after the step back, and with the leg out. */
export const BACK = 1.2, REACH = 0.8;
/** wind: the knee is up, or the gun is drawn back. thrust: it is out, 1 at the moment it lands. */
export function blow(k) {
  if (!k) return { wind: 0, thrust: 0 }; const { time, out, hit } = BLOWS[k.style], t = k.t, go = Math.max(0, Math.min(1, (t - out) / (hit - out))) ** 2.2, home = 1 - smooth((t - hit - 0.13) / (time - hit - 0.17));
  return { wind: smooth((t - (k.style === 'boot' ? 0.12 : 0)) / (out - (k.style === 'boot' ? 0.1 : 0))) * home, thrust: go * home };
}

// ---------- Reloading ----------
// Each reload is a list of [second, place] for the left hand, and what happens on the way. match.js puts the rounds in at 'in',
// hands.js and people.js know where the places are on every gun and move everything between them.
// mag: 'gun' it is in the gun, 'old' and 'new' it is in the hand, 'none' it is out of sight. slide: how far the bolt is back.
const MAG = {
  kept: { T: 2.9, L: [[0, 'guard'], [0.36, 'well'], [0.54, 'well'], [0.76, 'below'], [1.12, 'pouch'], [1.4, 'pouch'], [1.84, 'below'], [2.06, 'well'], [2.17, 'tap'], [2.27, 'well'], [2.36, 'well'], [2.8, 'guard']], mag: [[0, 'gun'], [0.54, 'old'], [1.16, 'none'], [1.36, 'new'], [2.06, 'gun']], pose: [[0, 'ready'], [0.32, 'side'], [2.36, 'side'], [2.85, 'ready']], slide: [[0, 0]], marks: [[0.05, 'cloth'], [0.54, 'out'], [1.2, 'cloth'], [2.06, 'in']], jolts: [[0.54, -0.5], [2.06, 1], [2.27, 0.7]] },
  empty: { T: 3.15, L: [[0, 'guard'], [0.16, 'guard'], [0.66, 'pouch'], [0.94, 'pouch'], [1.4, 'below'], [1.62, 'well'], [1.74, 'tap'], [1.84, 'well'], [1.96, 'well'], [2.24, 'bolt'], [2.36, 'bolt'], [2.54, 'pull'], [2.6, 'pull'], [2.72, 'off'], [3.05, 'guard']], mag: [[0, 'gun'], [0.3, 'none'], [0.9, 'new'], [1.62, 'gun']], pose: [[0, 'ready'], [0.26, 'side'], [1.9, 'side'], [2.24, 'cant'], [2.7, 'cant'], [3.1, 'ready']], slide: [[0, 0], [2.36, 0], [2.54, 1], [2.6, 1], [2.64, 0]], marks: [[0.3, 'out'], [0.3, 'drop'], [0.7, 'cloth'], [1.62, 'in'], [2.44, 'bolt']], jolts: [[0.3, -0.3], [1.62, 1], [1.84, 0.7], [2.54, -0.6], [2.64, 1]] },
};
const GRIP = {
  kept: { T: 2.0, L: [[0, 'guard'], [0.26, 'well'], [0.38, 'well'], [0.54, 'below'], [0.82, 'pouch'], [1.02, 'pouch'], [1.34, 'below'], [1.5, 'well'], [1.62, 'well'], [1.92, 'guard']], mag: [[0, 'gun'], [0.38, 'old'], [0.84, 'none'], [1, 'new'], [1.5, 'gun']], pose: [[0, 'ready'], [0.24, 'side'], [1.6, 'side'], [1.95, 'ready']], slide: [[0, 0]], marks: [[0.38, 'out'], [0.86, 'cloth'], [1.5, 'in']], jolts: [[0.38, -0.4], [1.5, 1.2]] },
  empty: { T: 2.3, L: [[0, 'guard'], [0.1, 'guard'], [0.5, 'pouch'], [0.72, 'pouch'], [1.06, 'below'], [1.22, 'well'], [1.34, 'well'], [1.6, 'bolt'], [1.7, 'bolt'], [1.82, 'pull'], [1.92, 'off'], [2.22, 'guard']], mag: [[0, 'gun'], [0.18, 'none'], [0.7, 'new'], [1.22, 'gun']], pose: [[0, 'ready'], [0.2, 'side'], [1.3, 'side'], [1.6, 'cant'], [1.86, 'cant'], [2.25, 'ready']], slide: [[0, 0.8], [1.7, 0.8], [1.82, 1], [1.84, 1], [1.87, 0]], marks: [[0.18, 'out'], [0.18, 'drop'], [0.52, 'cloth'], [1.22, 'in'], [1.76, 'bolt']], jolts: [[0.18, -0.2], [1.22, 1.2], [1.87, 1]] },
};
const WHEEL = { T: 4.0, L: [[0, 'guard'], [0.32, 'wheel'], [0.62, 'wheel'], [0.86, 'rod'], [0.94, 'rodin'], [1.04, 'rod'], [1.14, 'rodin'], [1.26, 'rod'], [1.64, 'pouch'], [1.92, 'pouch'], [2.38, 'behind'], [2.6, 'load'], [2.8, 'load'], [2.98, 'behind'], [3.14, 'wheel'], [3.4, 'wheel'], [3.85, 'guard']], mag: [[0, 'gun'], [0.94, 'none'], [1.88, 'new'], [2.6, 'gun']], open: [[0, 0], [0.36, 0], [0.58, 1], [3.18, 1], [3.36, 0]], pose: [[0, 'ready'], [0.32, 'side'], [0.62, 'side'], [0.84, 'up'], [1.26, 'up'], [1.8, 'down'], [2.98, 'down'], [3.36, 'side'], [3.9, 'ready']], slide: [[0, 0]], marks: [[0.42, 'open'], [0.94, 'eject'], [1.66, 'cloth'], [2.6, 'in'], [3.34, 'close']], jolts: [[0.94, -0.6], [1.14, -0.4], [2.6, 0.7], [3.36, 0.9]] };
// Two barrels that break open at the hinge: down they go, the old shells jump out, two new ones go in, and it is snapped shut.
const BREAK = { T: 3.1, L: [[0, 'guard'], [0.56, 'guard'], [0.98, 'pouch'], [1.24, 'pouch'], [1.68, 'breech'], [1.84, 'breechin'], [1.92, 'breechin'], [2.04, 'breech'], [2.36, 'guard'], [3.1, 'guard']], mag: [[0, 'gun'], [0.52, 'none'], [1.2, 'new'], [1.86, 'gun']], open: [[0, 0], [0.24, 0], [0.48, 1], [2.42, 1], [2.6, 0]], pose: [[0, 'ready'], [0.3, 'broken'], [2.44, 'broken'], [2.95, 'ready']], slide: [[0, 0]], marks: [[0.26, 'open'], [0.52, 'eject'], [1.0, 'cloth'], [1.86, 'in'], [2.58, 'close']], jolts: [[0.48, -0.5], [1.86, 0.5], [2.6, 1.1]] };
// ---------- A bolt that is worked by hand ----------
export const BOLT = { time: 1.12 };
/** t: seconds since the shot. hand: the right hand is on the handle. turn: the handle is up. back: the bolt is back. */
export function cycling(t, out = {}) { out.hand = smooth((t - 0.1) / 0.24) * (1 - smooth((t - 0.88) / 0.22)); out.turn = smooth((t - 0.34) / 0.1) * (1 - smooth((t - 0.78) / 0.1)); out.back = smooth((t - 0.44) / 0.13) * (1 - smooth((t - 0.63) / 0.15)); out.on = t > 0.1 && t < BOLT.time; return out; }
/** What somebody's right hand does with the bolt of this gun now: after a shot, or at the end of a reload. */
export const bolting = (f, id, out) => (id !== 'bolt' ? null : cycling(f.load && f.reload > 0 ? (f.load.plan.cycle ? f.load.t - f.load.plan.cycle : 9) : f.wait > 0 ? f.stats.delay - f.wait : 9, out));
const HAND = { kept: MAG.kept, empty: { T: 3.15, cycle: 1.82, L: [...MAG.empty.L.slice(0, 9), [2.3, 'guard']], mag: MAG.empty.mag, pose: [[0, 'ready'], [0.26, 'side'], [1.84, 'side'], [2.2, 'ready']], slide: [[0, 0]], marks: [...MAG.empty.marks.slice(0, 4), [2.28, 'bolt']], jolts: [[0.3, -0.3], [1.62, 1], [1.84, 0.7], [2.45, -0.4], [2.62, 0.5]] } };
/** Shells go in one at a time, so how long it takes depends on how many. */
function shells(n, empty) {
  const L = [[0, 'guard'], [0.42, 'saddle']], mag = [[0, 'none'], [0.44, 'new']], marks = [[0.36, 'cloth']], jolts = []; let t = 0.46;
  for (let k = 0; k < n; k++) { L.push([t + 0.27, 'port'], [t + 0.4, 'portin'], [t + 0.46, 'portin'], [t + 0.7, k < n - 1 ? 'saddle' : 'guard']); mag.push([t + 0.42, 'none']); if (k < n - 1) mag.push([t + 0.68, 'new']); marks.push([t + 0.4, 'in']); jolts.push([t + 0.4, 0.45]); t += 0.72; }
  const pose = [[0, 'ready'], [0.36, 'port'], [t - 0.25, 'port'], [t + 0.12, 'ready']], slide = [[0, 0]], close = t - 0.26; if (empty) { slide.push([t + 0.14, 0], [t + 0.28, 1], [t + 0.34, 1], [t + 0.46, 0]); marks.push([t + 0.2, 'pump']); jolts.push([t + 0.28, -0.7], [t + 0.46, 1]); } return { T: t + (empty ? 0.6 : 0.16), L, mag, marks, jolts, pose, slide, close, open: null };
}
const KIND = { pistol: GRIP, autopistol: GRIP, hush: GRIP, bolt: HAND, revolver: { kept: WHEEL, empty: WHEEL }, sawnoff: { kept: BREAK, empty: BREAK } }, USUAL = { pistol: 2, autopistol: 2, hush: 2, revolver: 4, shotgun: 3, sawnoff: 3.1 };
/** What a reload is going to be. seconds: how long this gun takes, from its own numbers. */
export function load(id, seconds, empty, room) { const plan = id === 'shotgun' ? shells(room, empty) : (KIND[id] ?? MAG)[empty ? 'empty' : 'kept'], rate = (USUAL[id] ?? 2.9) / seconds; return { id, plan, rate, empty, t: 0, time: plan.T / rate }; }
const leg = (list, t) => { let n = 0; while (n < list.length - 1 && list[n + 1][0] <= t) n++; const a = list[n], b = list[n + 1] ?? a; return [a[1], b[1], b === a ? 1 : (t - a[0]) / (b[0] - a[0])]; };
/** Where everything is at this moment. hand and pose: [from, to, how far]. */
export function loading(l, out = {}) {
  const { plan: P, t } = l, h = leg(P.L, t), p = leg(P.pose, t), num = (list) => { const [a, b, k] = leg(list, t); return a + (b - a) * smooth(k); };
  h[2] = smooth(h[2]); p[2] = smooth(p[2]); out.hand = h; out.pose = p; out.mag = leg(P.mag, t)[0]; out.slide = num(P.slide); out.open = P.open ? num(P.open) : 0; out.jolt = 0; for (const [at, k] of P.jolts) if (t > at && t < at + 0.5) { const q = t - at; out.jolt += k * Math.exp(-q * 13) * Math.sin(Math.min(1, q / 0.035) * Math.PI * 0.5) * Math.cos(q * 24); } return out;
}

/** How the gun is held for each part of a reload, as changes from the ready position: right, up, back, muzzle up, muzzle left, top left. */
export const HELD = {
  long: { ready: [0, 0, 0, 0, 0, 0], side: [0.126, -0.113, -0.082, 0.5, 0.55, -0.55], cant: [0.095, -0.13, -0.023, 0.32, 0.42, 0.18], port: [0.144, -0.099, -0.101, 0.4, 0.5, -1] },
  small: { ready: [0, 0, 0, 0, 0, 0], side: [-0.03, 0.055, 0.05, 0.42, 0.1, -0.42], cant: [0.07, -0.019, 0.034, 0.2, 0.35, 0.05], up: [0.055, -0.222, -0.039, 0.85, 0.35, -0.25], down: [0.108, 0.051, -0.017, -0.3, 0.4, -0.1], broken: [-0.01, -0.035, -0.07, 0.12, 0.3, -0.3] },
};
export const heldAt = (small, [a, b, k]) => { const H = HELD[small ? 'small' : 'long'], p = H[a] ?? H.ready, q = H[b] ?? H.ready; return p.map((v, i) => v + (q[i] - v) * k); };
/** Places on the body, as the camera on the chest sees them: palm, fingers, thumb. people.js turns them round for everybody else. */
export const BODY = {
  pouch: [[-0.13, -0.36, -0.14], [0.35, -0.75, -0.55], [0.75, 0.35, -0.3]], hip: [[0.24, -0.5, -0.02], [-0.05, -0.9, -0.4], [-0.3, 0.3, -0.9]],
  show: [[-0.03, -0.13, -0.36], [0.72, 0.35, -0.6], [-0.3, 0.9, 0.15]], pin: [[0.045, -0.1, -0.36], [-0.75, 0.25, -0.6], [0.2, 0.95, 0.1]], pull: [[0.2, -0.13, -0.3], [-0.75, 0.2, -0.6], [0.2, 0.95, 0.1]],
  wind: [[-0.4, 0.12, 0.02], [-0.3, 0.75, 0.55], [0.75, 0.5, -0.3]], fling: [[-0.1, 0.06, -0.62], [0.1, -0.15, -1], [0.85, 0.5, 0]], after: [[0.04, -0.3, -0.45], [0.3, -0.75, -0.6], [0.8, 0.3, -0.3]],
};

// ---------- One gun away, the other out ----------
export const SWAP = { time: 1.0, change: 0.42 };
/** away: how far the old gun is down. out: how far the new one is up. */
export const swapping = (c) => (c ? { away: smooth(c.t / c.time / SWAP.change), out: smooth((c.t / c.time - SWAP.change) / (0.9 - SWAP.change)) } : { away: 0, out: 1 });

// ---------- Throwing ----------
export const TOSS = { time: 1.45, pin: 0.52, out: 0.98 };
/** fetch: the hand at the vest. show: both hands at the pin. wind: the arm goes back. fling: the arm goes over, 1 at the moment it lets go. home: 1 while it lasts, 0 when it is over. */
export function tossing(s) {
  if (!s) return null; const { t } = s, U = TOSS; return { fetch: smooth(t / 0.24) * (1 - smooth((t - 0.26) / 0.18)), show: smooth((t - 0.26) / 0.16) * (1 - smooth((t - U.pin - 0.04) / 0.16)), pulled: t > U.pin, pull: smooth((t - U.pin + 0.06) / 0.16) * (1 - smooth((t - U.pin - 0.16) / 0.2)), wind: smooth((t - U.pin - 0.04) / 0.26) * (1 - smooth((t - U.out + 0.13) / 0.12)), fling: smooth((t - U.out + 0.13) / 0.15), home: smooth(t / 0.2) * (1 - smooth((t - U.out - 0.14) / (U.time - U.out - 0.16))), held: t > 0.22 && t < U.out };
}

// ---------- The battering ram ----------
// Sixteen kilos on two handles. It swings from the shoulders like a pendulum, the legs bring it up to speed, the door stops it
// dead, and when the door is gone it pulls whoever holds it along.
export const RAM = { time: 2.35, back: 0.42, go: 1.06, hit: 1.36, size: [1.25, 1.25, 1.75], far: 1.24, near: 0.86, through: 0.66 };
/** back: how far it is drawn back. go: how far into the swing, 1 at the moment it lands. hit: the shock of that, dying away.
    after: how far it has pulled them on. down: it is put away. body: how far they stand from what they hit. off, y, side, tip:
    where the ram is: metres from the wall, above the floor and to the right, and how far its nose points down. */
export function ramming(t) {
  const B = RAM, up = smooth(t / 0.4), back = smooth((t - B.back) / (B.go - B.back - 0.04)), go = clamp01((t - B.go) / (B.hit - B.go)) ** 2, past = t - B.hit, after = smooth((past - 0.07) / 0.3), down = smooth((past - 0.42) / 0.5), hit = past > 0 ? Math.exp(-past * 9) : 0;
  const step = clamp01((t - B.go + 0.1) / (B.hit - B.go + 0.1)) ** 1.6, body = mix(B.far + 0.05 * back, B.near, step) - (B.near - B.through) * after;
  const nose = 0.26 * B.size[2], reach = mix(mix(0.36, 0.0, back), B.near - nose + 0.015, go) + after * 0.17 - down * 0.32 - (past > 0 && past < 0.2 ? Math.sin((past / 0.2) * Math.PI) * 0.05 : 0); // a little bounce before it goes through
  return { back: back * (1 - go), go, hit, after: after * (1 - down), down, up, body, off: body - reach, side: mix(mix(0.25, 0.31, back), 0.15, go) + after * 0.04 + down * 0.1, y: 0.55 + up * 0.25 + (back * 0.1 + 0.02) * (1 - go) - Math.sin(go * Math.PI) * 0.03 + go * 0.14 - after * 0.1 - down * 0.4, tip: (1 - up) * 0.3 + back * (1 - go) * 0.2 - go * 0.05 * (1 - after) + after * 0.22 };
}

// ---------- Jobs that keep both hands busy ----------
const BEAT = 0.42; // one blow of the hammer, as match.js counts them
/** Where the hands are during a job, in metres from the spot being worked on: [right, up, out towards the worker]. tool: what the right hand holds, way: which way it points. */
export function work(b, out) {
  out ??= { L: [0, 0, 0], R: [0, 0, 0], way: [0, 1, 0], tool: null, rise: 0, item: null, put: null, size: 1, tip: 0 }; const n = b.t / BEAT, p = n - Math.floor(n), lift = p < 0.62 ? smooth(p / 0.62) : 1 - ((p - 0.62) / 0.38) ** 2, k = Math.min(1, b.t / b.time), set = (L, R, way = [0, 1, 0], tool = null) => { out.L = L; out.R = R; out.way = way; out.tool = tool; };
  out.rise = 0; out.item = null; out.put = null; out.size = 1; out.carry = false; out.flame = null; out.tip = 0; out.roll = 0; const at = Math.floor(n) % 2 ? 0.17 : -0.12, next = (Math.floor(n) + 1) % 2 ? 0.17 : -0.12, side = at + (next - at) * smooth(p / 0.62), hum = Math.sin(b.t * 90) * 0.0025, push = Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.5);
  switch (b.kind) {
    case 'board': out.rise = -0.45 + k * 0.85; set([side - 0.27, 0.05, 0.05], [side + 0.03, -0.2 + lift * 0.16, 0.09 + lift * 0.2], [0, 1, -0.25 + lift * 1.3], 'hammer'); break;
    case 'unboard': out.rise = 0.35 - k * 0.7; { const pull = Math.max(0, Math.sin(n * Math.PI)); set([side - 0.1, 0.1 - pull * 0.1, 0.16 + pull * 0.12], [side + 0.12, -0.12 - pull * 0.14, 0.2 + pull * 0.17], [-0.6, 0.55 + pull * 0.3, -0.7 + pull * 0.7], 'bar'); } break;
    case 'seal': { const spot = Math.floor(k * 3.99), go = smooth((k * 4 - spot) / 0.25), hole = [[-0.18, 0.28], [0.2, 0.28], [0.2, -0.2], [-0.18, -0.2]], a = hole[Math.max(0, spot - 1)], c = hole[spot], x = a[0] + (c[0] - a[0]) * go, y = a[1] + (c[1] - a[1]) * go; set([x - 0.05, y - 0.045, 0.2 + hum], [x + 0.015, y - 0.05, 0.27 + hum], [0, 0, -1], 'drill'); } break;
    case 'charge': { // up against the wall, then pressed down along the edges with the flat of the hand, then the wires
      const up = 1 - smooth(k / 0.3), press = smooth((k - 0.3) / 0.08) * (1 - smooth((k - 0.74) / 0.08)), s = Math.sin((k - 0.3) * 26), wire = smooth((k - 0.76) / 0.1); out.item = 'charge'; out.put = [0, -up * 0.22, up * 0.24];
      set([-0.15 + press * 0.02, 0.03 - up * 0.22 + press * s * 0.13, 0.055 + up * 0.24], [0.15 - wire * 0.11, -0.04 - up * 0.22 - press * s * 0.13 + wire * 0.05, 0.055 + up * 0.24 + wire * 0.03 + Math.sin(b.t * 22) * 0.006 * wire]); break; }
    case 'plant': { // out of the pouch and down, a twist so it stands, and the button on top
      const up = 1 - smooth(k / 0.3), turn = Math.sin(smooth((k - 0.32) / 0.3) * Math.PI * 3) * 0.035, on = smooth((k - 0.7) / 0.12), down = on * Math.max(0, Math.sin((k - 0.8) * 30)) * 0.012; out.item = 'alarm'; out.put = [0, up * 0.3, up * 0.12];
      set([-0.09, 0.05 + up * 0.3, 0.02 + up * 0.12 + turn], [0.09 - on * 0.07, 0.05 + up * 0.3 + on * 0.05 - down, 0.03 + up * 0.12 - turn]); break; }
    case 'defuse': set([-0.1, 0.05, 0.03], [0.05 + Math.cos(b.t * 7) * 0.02, 0.085 + Math.sin(b.t * 7) * 0.015, 0.02]); break;
    case 'cutter': { // the flame goes round once, slowly, and then the piece is pushed out with the nozzle
      const up = 1 - smooth(k / 0.14), a = smooth((k - 0.16) / 0.7) * 6.283 + 1.57, r = 0.165 * (1 - up) * (1 - smooth((k - 0.87) / 0.03)), shove = smooth((k - 0.87) / 0.03) * (1 - smooth((k - 0.93) / 0.05)), down = smooth((k - 0.94) / 0.06), x = Math.cos(a) * r, y = Math.sin(a) * r - (up + down) * 0.3 - 0.0, T = 0.45 - (up + down) * 0.2, C = Math.cos(T), S = Math.sin(T), oy = y - 0.265 * S, z = 0.03 + 0.265 * C - shove * 0.07 + (up + down) * 0.12 + hum, on = (s) => [x, oy - s * S, z + s * C]; out.item = 'cutter'; out.put = [x, oy, z]; out.tip = -T;
      set(on(-0.03), on(0.13)); out.carry = true; out.flame = k > 0.15 && k < 0.87 ? [x, y] : null; break; }
    case 'spreader': { // the tips go into the crack, and then it is pumping until the frame gives
      const up = 1 - smooth(k / 0.16), pump = k > 0.16 && k < 0.8 ? (1 - Math.cos(b.t * 11.42)) / 2 : 0, wide = smooth((k - 0.18) / 0.64), down = smooth((k - 0.86) / 0.14); out.item = 'spreader'; out.size = [1 + wide * 0.75, 1, 1]; out.put = [0, -(up + down) * 0.32, 0.06 + up * 0.22 + down * 0.16]; out.tip = up * 0.4 + down * 0.5;
      const Z = out.put[2], Y = out.put[1]; set([-0.045, Y - 0.02, Z + 0.14], [0.03, Y + 0.11 + (1 - pump) * 0.09, Z + 0.33 + pump * 0.03]); out.carry = true; break; }
    case 'snake': { // the cable is fed in with one hand while the other holds the screen; it comes out the same way
      const up = 1 - smooth(k / 0.1), feed = smooth((k - 0.04) / 0.1) * (1 - smooth((k - 0.93) / 0.06)), push = feed > 0 && feed < 1 ? Math.sin(b.t * 9) * 0.03 : 0; out.item = 'snake'; out.put = [0, up * 0.15, 0.16 * (1 - feed)];
      set([-0.105, 0.33 + up * 0.15, 0.25 + 0.16 * (1 - feed)], [0.03, 0.07 + up * 0.2, 0.12 + push + 0.12 * (1 - feed)]); break; }
    case 'wedge': out.item = 'wedge'; out.put = [0, -0.03, 0.06 + (1 - push) * 0.15]; set([-0.07, 0.03, 0.1 + (1 - push) * 0.15], [0.05, 0.05 + lift * 0.14, 0.14]); break;
    case 'rope': { const a = Math.sin(b.t * 5.2) * 0.13; set([-0.03, 0.02 + a, 0.2], [0.05, -0.12 - a, 0.22]); break; } // hand over hand, until the hook bites
    case 'firstaid': { // one hand presses, the other goes round and round with the bandage
      const round = smooth((k - 0.12) / 0.1) * (1 - smooth((k - 0.86) / 0.08)), a = b.t * 5; out.item = 'bandage'; const R = [0.05 + Math.cos(a) * 0.12 * round, -0.03 + Math.sin(a) * 0.1 * round, 0.06 + (1 - round) * 0.08]; out.put = [R[0], R[1], R[2] - 0.045]; set([-0.1, 0.02, 0.04 + (1 - smooth(k / 0.1)) * 0.15], R); break; }
    case 'spikes': { // a handful, let go in a sweep
      const s = smooth((k - 0.3) / 0.6), up = 1 - smooth(k / 0.28); out.item = 'spikes'; out.size = 0.14 + s * 0.86; out.put = [0, 0.14 * (1 - s) + up * 0.3, up * 0.15]; const w = Math.sin(s * Math.PI * 2.5) * 0.12 * (1 - s * 0.4); set([-0.09 - s * 0.14 + w, 0.17 + up * 0.3, 0.06 + up * 0.15], [0.09 + s * 0.14 + w, 0.17 + up * 0.3, 0.08 + up * 0.15]); break; }
    case 'wire': { // the roll goes down closed, and is pulled apart with both hands
      const up = 1 - smooth(k / 0.22), n = smooth((k - 0.26) / 0.62), jerk = Math.sin(b.t * 7.5) * 0.02 * n * (1 - n) * 4, w = 0.2 + n * 0.8 + jerk; out.item = 'wire'; out.size = [w, 1, 1]; out.put = [0, up * 0.32, up * 0.12]; const h = Math.min(0.5, 0.74 * w); set([-h, 0.4 + up * 0.32, 0.12 + up * 0.12], [h, 0.4 + up * 0.32, 0.12 + up * 0.12]); break; }
    case 'floodlight': { // set down on its feet, the head tipped back into place, and the switch behind it
      const up = 1 - smooth(k / 0.3), turn = Math.sin(smooth((k - 0.34) / 0.34) * Math.PI) * 0.12, on = smooth((k - 0.72) / 0.12), push = on * Math.max(0, Math.sin((k - 0.8) * 24)) * 0.015; out.item = 'floodlight'; out.tip = turn - up * 0.15; out.put = [0, up * 0.3, up * 0.14]; set([-0.16, 0.42 + up * 0.3, 0.05 + up * 0.14 + turn * 0.3], [0.16 - on * 0.14, 0.42 + up * 0.3 - on * 0.3, 0.05 + up * 0.14 + turn * 0.3 + on * 0.12 - push]); break; }
    case 'mantlet': { // folded, down on its edge, opened to both sides, and stood up against its feet
      const up = 1 - smooth(k / 0.2), open = smooth((k - 0.24) / 0.3), stand = smooth((k - 0.58) / 0.26), lean = (1 - stand) * 0.42, w = 0.34 + open * 0.66; out.item = 'mantlet'; out.size = [w, 1, 1]; out.tip = -lean; out.put = [0, up * 0.18 - 0.61, up * 0.16]; const top = 0.78, y = top * Math.cos(lean) - 0.61, z = 0.03 + top * Math.sin(lean), h = Math.min(0.42, 0.56 * w); set([-h, y + up * 0.18, z + up * 0.16], [h, y + up * 0.18, z + up * 0.16]); break; }
    case 'satchel': { // the handle comes up in both hands, the guard is flipped off, and then it is squeezed
      const up = 1 - smooth(k / 0.3), press = smooth((k - 0.5) / 0.06) * (1 - smooth((k - 0.7) / 0.1)), down = smooth((k - 0.76) / 0.24), y = -(up + down) * 0.32 - press * 0.006; out.item = 'clacker'; out.put = [0.02, y, 0.05]; out.tip = 0.25 + press * 0.05; set([-0.05, y - 0.075, 0.08], [0.055 - press * 0.004, y - 0.06, 0.075]); out.carry = true; break; }
    case 'camera': { // the gnome goes down on its feet and is turned to face the right way
      const up = 1 - smooth(k / 0.45), turn = Math.sin(smooth((k - 0.5) / 0.35) * Math.PI * 2) * 0.05; out.item = 'gnomecam'; out.put = [0, up * 0.32 - 0.04, up * 0.12]; set([-0.1, 0.16 + up * 0.32, 0.01 + up * 0.12 + turn], [0.1, 0.12 + up * 0.32, 0.01 + up * 0.12 - turn]); break; }
    case 'tripwire': { // a peg in each hand, the wire between them: one is pushed in, then the other
      const one = smooth((k - 0.16) / 0.2), two = smooth((k - 0.52) / 0.2), up = 1 - smooth(k / 0.18), a = Math.max(0, Math.sin(b.t * 15)) * 0.045; out.item = 'tripwire'; out.put = [0, -0.02 + up * 0.22 + (1 - one) * 0.05 + (1 - two) * 0.05, 0]; out.roll = (two - one) * 0.12; set([-0.4 + up * 0.15, 0.16 + up * 0.2 + (1 - one) * 0.1 + (k > 0.2 && k < 0.5 ? a : 0), 0.03], [0.4 - up * 0.15, 0.16 + up * 0.2 + (1 - two) * 0.12 + (k > 0.56 && k < 0.88 ? a : 0), 0.03]); break; }
    case 'ram': { // hanging from both hands: the right one on the handle at the back, the left one on the handle in front
      const R = ramming(b.t), tip = Math.sin(R.tip); out.item = 'ram'; out.size = RAM.size; out.tip = R.tip; out.carry = true; out.put = [R.side, R.y - 1.2, R.off]; const grip = (h) => [R.side, R.y - 1.2 + 0.158 * RAM.size[1] - tip * h, R.off - h]; set(grip(0.1 * RAM.size[2]), grip(-0.15 * RAM.size[2])); break; }
    case 'extinguisher': { // up on the arm, squeeze, and sweep it across
      const up = 1 - smooth(k / 0.3), w = Math.sin(smooth((k - 0.35) / 0.5) * Math.PI * 2) * 0.09, down = smooth((k - 0.86) / 0.14); out.item = 'extinguisher'; out.tip = -0.35 * (1 - up); out.put = [w, -0.26 - (up + down) * 0.35, 0.1]; set([w - 0.03, -0.16 - (up + down) * 0.35, 0.02], [w + 0.02, 0.12 - (up + down) * 0.35, 0.12]); break; }
    case 'mic': { const up = 1 - smooth(k / 0.25), m = Math.sin(smooth((k - 0.4) / 0.3) * Math.PI) * 0.1; out.item = 'mic'; out.put = [m, -0.03 - up * 0.3, 0.09 + up * 0.2]; set([m - 0.05, -0.02 - up * 0.3, 0.13 + up * 0.2], [m + 0.09, -0.05 - up * 0.3, 0.12 + up * 0.2]); break; }
    case 'revive': { const wrap = b.t * 5; set([-0.09 + Math.sin(wrap) * 0.02, 0.03, 0.02], [0.07 + Math.cos(wrap) * 0.07, 0.03 + Math.max(0, Math.sin(wrap)) * 0.09, 0.03]); } break;
    case 'drag': set([-0.17, 0.02 + Math.sin(b.t * 6) * 0.01, 0.03], [0.17, 0.02 - Math.sin(b.t * 6) * 0.01, 0.03]); break;
    default: set([-0.06, 0.05, 0.04], [0.1, -0.05, 0.06]);
  }
  return out;
}

/** Lying down or getting up: how much the free hand is on the floor, taking the weight. */
export const propped = (flat) => (flat > 0 && flat < 1 ? smooth((flat - 0.08) / 0.26) * smooth((0.96 - flat) / 0.22) : 0);
