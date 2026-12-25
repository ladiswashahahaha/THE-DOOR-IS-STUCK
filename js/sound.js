// What you hear: real recordings (assets/sound, cut by tools/sounds.py), placed in the building and picked up by the
// microphone of the camera on your chest. A sound comes straight at you, duller for every wall in between, and also
// round through doorways and windows, from the side of the opening. Rooms echo by their size; outdoors the street does.
import { TAKES } from './takes.js';
import { SKY_TAKES } from './skytakes.js';
import { strikeAt } from './weather.js';
import { roomAt, STOREY } from './map.js';

let ctx = null, out = null, soft = null, bang = null, flat = null, duck = null, volume = 0.84, night = null, ring = null;
const ear = { x: 0, y: 1.6, z: 0, yaw: 0, world: null, stun: 0, space: 'mid', low: null };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), vary = (k) => 1 + (Math.random() - 0.5) * 2 * k;

// ---------- The recordings ----------
const banks = {}, where = {};
const ALL = { ...TAKES, sky: SKY_TAKES }; for (const [bank, all] of Object.entries(ALL)) for (const name of Object.keys(all)) where[name] = bank;
/** Fetches and unpacks everything while the menu is up. An mp3 starts late by a little, so each begins with a click to count from. */
const loading = (async () => {
  const A = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!A) return;
  await Promise.all(Object.keys(TAKES).map((bank) => unpack(bank, A)));
})().catch((e) => console.warn('Some sounds did not load', e));
async function unpack(bank, A) {
    const got = await fetch(new URL(`../assets/sound/${bank}.mp3`, import.meta.url)); if (!got.ok) throw new Error(`${bank}: ${got.status}`);
    const data = await got.arrayBuffer(), buffer = await new Promise((yes, no) => new A(1, 1, 48000).decodeAudioData(data, yes, no)), d = buffer.getChannelData(0), n = Math.round(buffer.sampleRate * 0.18);
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i])); let i = 0; while (i < n && Math.abs(d[i]) < peak * 0.5) i++;
    banks[bank] = { buffer, zero: i / buffer.sampleRate };
}
const last = {};
/** One take of a sound, never the same one twice in a row. */
function pick(name) { const all = ALL[where[name]]?.[name], bank = banks[where[name]]; if (!all || !bank) return null; let i = Math.floor(Math.random() * all.length); if (i === last[name]) i = (i + 1) % all.length; last[name] = i; return { buffer: bank.buffer, from: bank.zero + all[i][0], length: all[i][1] }; }
/** Plays one take into a node. */
function start(to, name, t, gain, rate) {
  const k = pick(name); if (!k) return 0; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = k.buffer; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(to); s.start(t, k.from, k.length); return k.length / rate;
}

// ---------- The microphone and the rooms ----------
/** The echo of a box-shaped room: every wall mirrors the sound, again and again, until it is only a tail. back: how much a wall gives back. */
function echo(w, d, h, back, tail) {
  const rate = ctx.sampleRate, len = Math.round(rate * tail), ir = ctx.createBuffer(2, len, rate), C = 343, early = 0.055, src = [w * 0.31, h * 0.45, d * 0.62], me = [w * 0.64, h * 0.52, d * 0.36], N = [Math.ceil((C * early) / w / 2), Math.ceil((C * early) / h / 2), Math.ceil((C * early) / d / 2)], size = [w, h, d];
  for (let ch = 0; ch < 2; ch++) {
    const q = ir.getChannelData(ch), side = ch ? 0.09 : -0.09;
    for (let a = -N[0]; a <= N[0]; a++) for (let b = -N[1]; b <= N[1]; b++) for (let c = -N[2]; c <= N[2]; c++) for (let m = 0; m < 8; m++) {
      const n = [a, b, c], flip = [m & 1, (m >> 1) & 1, m >> 2], p = n.map((k, i) => 2 * k * size[i] + (flip[i] ? -src[i] : src[i])), r = Math.hypot(p[0] - me[0] - side, p[1] - me[1], p[2] - me[2]), hits = n.reduce((s, k, i) => s + Math.abs(2 * k - flip[i]), 0); if (!hits || r > C * early) continue;
      const i = Math.round((r / C) * rate), v = back ** hits / r; for (let s = 0; s < 3 + hits * 2 && i + s < len; s++) q[i + s] += (v * (s ? 0.5 : 1)) / (1 + s); // duller with every wall
    }
    let level = 0; const from = Math.round(rate * 0.03), to = Math.round(rate * early); for (let i = from; i < to; i++) level += q[i] * q[i]; level = Math.sqrt(level / (to - from)) * 2.2;
    let soft = 0; for (let i = from; i < len; i++) { const t = (i - from) / (len - from); soft += (Math.random() * 2 - 1 - soft) * (0.62 - 0.5 * t); q[i] += soft * level * Math.min(1, (i - from) / (to - from)) * 10 ** (-3 * t); }
  }
  return ir;
}
/** Outdoors: the houses across the street answer, one after another, and then the neighbourhood. */
function street() {
  const rate = ctx.sampleRate, len = Math.round(rate * 1.7), ir = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const q = ir.getChannelData(ch); for (const [t, v] of [[0.047, 0.5], [0.083, 0.62], [0.121, 0.4], [0.176, 0.46], [0.243, 0.3], [0.331, 0.22], [0.47, 0.13]]) { let soft = 0; const at = Math.round((t + (ch ? 0.004 : -0.003) * (1 + t * 6)) * rate), wide = Math.round(rate * (0.004 + t * 0.05)); for (let i = 0; i < wide && at + i < len; i++) { soft += (Math.random() * 2 - 1 - soft) * (0.5 - t * 0.7); q[at + i] += soft * v * Math.exp((-4 * i) / wide); } }
    let soft = 0; for (let i = Math.round(rate * 0.05); i < len; i++) { const t = i / len; soft += (Math.random() * 2 - 1 - soft) * (0.22 - 0.17 * t); q[i] += soft * 0.1 * 10 ** (-2.6 * t); }
  }
  return ir;
}
const spaceAt = (x, y, z) => { const r = roomAt(x, z, y); if (!r) return 'yard'; const a = (r.x1 - r.x0) * (r.z1 - r.z0); return a < 26 ? 'small' : a < 85 ? 'mid' : 'big'; };

export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A({ latencyHint: 'interactive' }); const eq = (type, f, gain = 0, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n; };
    const bend = (k) => Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 4 * k) / k), level = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, press = (from, knee, ratio, attack, release) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = from; c.knee.value = knee; c.ratio.value = ratio; c.attack.value = attack; c.release.value = release; return c; };
    // the last step only touches what would be too loud for the speakers
    const last = ctx.createWaveShaper(); last.curve = Float32Array.from({ length: 4097 }, (_, i) => { const v = (i / 2048 - 1) * 2, a = Math.abs(v); return Math.sign(v) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); });
    out = level(volume); last.connect(out).connect(ctx.destination); const half = level(0.5); half.connect(last); flat = level(0.5); flat.connect(half); ear.low = eq('lowpass', 20000); ear.low.connect(half);
    // a small microphone under a clip: no deep bass, a bit sharp, easily overloaded, and turned down by a gun going off
    const air = level(1), drive = ctx.createWaveShaper(), clip = ctx.createWaveShaper(); drive.curve = bend(1.1); drive.oversample = '2x'; clip.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.5) * 0.95); duck = level(1);
    air.connect(eq('highpass', 70)).connect(eq('peaking', 2700, 2.5, 0.8)).connect(eq('lowpass', 13000)).connect(level(0.25)).connect(drive).connect(press(-12, 8, 4, 0.003, 0.32)).connect(level(1.15)).connect(clip).connect(level(0.5)).connect(duck).connect(ear.low);
    // gunfire and explosions have a way of their own, with their full weight and nothing that distorts, however many go off at once
    const blast = level(0.42); blast.connect(eq('highpass', 36)).connect(eq('lowshelf', 130, 4)).connect(eq('peaking', 2400, 2, 0.8)).connect(press(-12, 10, 4, 0.001, 0.25)).connect(level(2.6)).connect(ear.low);
    soft = { to: air, rooms: {} }; bang = { to: blast, rooms: {} };
    for (const [name, ir, gain] of [['small', echo(3, 3.4, 2.7, 0.78, 0.42), 0.8], ['mid', echo(7.5, 7, 2.8, 0.76, 0.6), 0.75], ['big', echo(15, 9, 2.9, 0.82, 1.05), 0.8], ['yard', street(), 0.6]]) for (const bus of [soft, bang]) { const c = ctx.createConvolver(); c.buffer = ir; c.connect(level(gain)).connect(bus.to); bus.rooms[name] = c; }
    loading.then(nightfall);
  }
  ctx.resume?.();
}
/** Crickets and wind, behind the walls when you are indoors. */
function nightfall() {
  if (!banks.night || night) return; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0; f.connect(g).connect(soft.to);
  night = { f, g, loops: {}, id: null };
}
// The weather. What you hear all the time outdoors, and the rain against the windows and the roof when you are inside.
const AIR = { clear: { crickets: 0.1, wind: 0.5 }, rain: { rain: 1.2, wind: 0.35, pane: 0.5 }, storm: { downpour: 1.3, wind: 0.8, pane: 0.85 }, fog: { crickets: 0.05, wind: 0.25 }, snow: { wind: 0.75 }, dusk: { crickets: 0.13, wind: 0.35, birds: 0.05 }, dawn: { birds: 0.3, wind: 0.25 } };
let fetching = null, struck = null, rolling = [];
/** Call it every frame of a match. sky: from js/weather.js. time: the match's, which says when there is thunder. */
export function weather(sky, time) {
  if (!ctx || !night) return; const want = AIR[sky.id] ?? AIR.clear, now = ctx.currentTime;
  if (!banks.sky && (sky.id === 'snow' || Object.keys(want).some((n) => where[n] === 'sky'))) { fetching ??= unpack('sky', window.OfflineAudioContext || window.webkitOfflineAudioContext).catch((e) => console.warn('The weather did not load', e)); return; } // only when there is some
  if (night.id !== sky.id) {
    night.id = sky.id; struck = null; for (const [name, l] of Object.entries(night.loops)) if (!want[name]) { l.g.gain.setTargetAtTime(0, now, 0.4); l.s.stop(now + 3); delete night.loops[name]; }
    for (const [name, gain] of Object.entries(want)) { let l = night.loops[name]; if (!l) { const s = round(name), g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(name === 'pane' ? (night.in ??= (() => { const n = ctx.createGain(); n.gain.value = 0; n.connect(soft.to); return n; })()) : night.f); s.start(0, s.loopStart); l = night.loops[name] = { s, g }; } l.g.gain.setTargetAtTime(gain, now, 0.4); }
  }
  if (sky.id !== 'storm' || !ready()) return; const s = strikeAt(time); if (!s || s.n === struck || time < s.at) return; struck = s.n; if (time - s.at > 0.6) return;
  // light is there at once, sound takes three seconds a kilometre
  const near = s.far < 700, k = pick('thunder'), all = SKY_TAKES.thunder, t = all[near ? 0 : 1 + (s.n % 3)], src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), at = now + s.far / 343; if (!k) return;
  src.buffer = k.buffer; src.playbackRate.value = vary(0.06); g.gain.value = (near ? 0.75 : 0.5) / (1 + s.far / 1600); f.type = 'lowpass'; f.frequency.value = (ear.space === 'yard' ? 7000 : 900) / (1 + s.far / 2500); src.connect(f).connect(g).connect(bang.to); src.start(at, banks.sky.zero + t[0], t[1]); rolling = [...rolling.filter((r) => r.until > now), { g, src, until: at + t[1] }];
}
function round(name) { const k = pick(name), s = ctx.createBufferSource(); s.buffer = k.buffer; s.loop = true; s.loopStart = k.from; s.loopEnd = k.from + k.length; return s; }
/** v: the slider, 0 to 1. Ears count in steps, so half the slider is not half the power. */
export const setVolume = (v) => { volume = Math.sqrt(v); if (out) out.gain.value = volume; };
/** Where the microphone is. stun: ears ringing, seconds left. */
export function listen(x, y, z, yaw, world, stun) {
  Object.assign(ear, { x, y, z, yaw, world }); if (!ctx) return; const now = ctx.currentTime; ear.space = spaceAt(x, y - 0.3, z);
  if (night) { const outside = ear.space === 'yard'; night.g.gain.setTargetAtTime(outside ? 0.2 : 0.09, now, 0.35); night.f.frequency.setTargetAtTime(outside ? 9000 : 520, now, 0.35); night.in?.gain.setTargetAtTime(outside ? 0 : 0.16, now, 0.35); }
  if (Math.abs(stun - ear.stun) > 0.02) {
    ear.stun = stun; ear.low.frequency.setTargetAtTime(stun > 0.1 ? 420 : 20000, now, stun > 0.1 ? 0.03 : 0.5);
    if (!ring) { ring = ctx.createGain(); ring.gain.value = 0; for (const [f, v] of [[4130, 1], [6270, 0.4]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = v; o.connect(g).connect(ring); o.start(); } ring.connect(out); }
    ring.gain.setTargetAtTime(Math.min(0.05, stun * 0.03), now, 0.08);
  }
}
/** Nobody is playing: the night goes quiet. */
export function rest() { if (night) { night.g.gain.setTargetAtTime(0, ctx.currentTime, 0.2); night.in?.gain.setTargetAtTime(0, ctx.currentTime, 0.2); } for (const r of rolling) { r.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); r.src.stop(ctx.currentTime + 2); } rolling = []; if (ring) { ring.gain.setTargetAtTime(0, ctx.currentTime, 0.1); ear.stun = 0; ear.low.frequency.setTargetAtTime(20000, ctx.currentTime, 0.1); } }

// ---------- How a sound gets to you ----------
const maps = new WeakMap();
/** Every opening and staircase, and which two rooms it joins ('out' for outdoors). */
function plan(world) {
  let p = maps.get(world); if (p) return p; const id = (x, z, y) => roomAt(x, z, y)?.id ?? 'out'; p = { gaps: [], at: -9, x: NaN, y: 0, z: 0 };
  for (const o of world.openings) { const y = o.y + 0.5, s = 0.45, x = o.axis === 'x'; p.gaps.push({ o, x: o.x, z: o.z, y: o.y + (o.y0 + o.y1) / 2, a: x ? id(o.x, o.at - s, y) : id(o.at - s, o.z, y), b: x ? id(o.x, o.at + s, y) : id(o.at + s, o.z, y) }); }
  for (const s of world.stairs) { const mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2, foot = { e: [s.x0 - 0.3, mz], w: [s.x1 + 0.3, mz], s: [mx, s.z0 - 0.3], n: [mx, s.z1 + 0.3] }[s.up], head = { e: [s.x1 + 0.3, mz], w: [s.x0 - 0.3, mz], s: [mx, s.z1 + 0.3], n: [mx, s.z0 - 0.3] }[s.up]; if (foot) p.gaps.push({ o: null, x: mx, z: mz, y: s.y + STOREY * 0.6, a: id(...foot, s.y + 0.5), b: id(...head, s.y + STOREY + 0.5) }); }
  maps.set(world, p); return p;
}
/** What an opening costs a sound: nothing when it is open, a lot through a shut door, glass or boards. */
const plug = (o) => (!o ? 0 : (o.door && !o.door.open ? 1 : 0) + (o.boards && !o.boards.open ? 0.8 : 0) + (o.pane && !o.pane.broken ? 0.8 : 0) + (o.type === 'slot' ? 0.6 : 0));
/** The shortest way for sound from every opening to the ear. Worked out again when you have moved, or every so often. */
function flood(world) {
  const p = plan(world), now = ctx.currentTime; if (now - p.at < 0.35 && Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z) < 0.7) return p; Object.assign(p, { at: now, x: ear.x, y: ear.y, z: ear.z });
  const home = roomAt(ear.x, ear.z, ear.y - 0.3)?.id ?? 'out', open = [], apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); p.home = home;
  for (const g of p.gaps) { g.plug = plug(g.o); g.far = Infinity; g.done = false; if (g.a === home || g.b === home) { g.far = apart(g, ear) + g.plug * 7; g.stuff = g.plug; g.bends = 1; g.first = g; } open.push(g); }
  for (;;) { let g = null; for (const q of open) if (!q.done && q.far < (g?.far ?? 60)) g = q; if (!g) break; g.done = true; for (const q of open) if (!q.done && (q.a === g.a || q.a === g.b || q.b === g.a || q.b === g.b)) { const d = g.far + apart(g, q) + q.plug * 7 + 1.5; if (d < q.far) { q.far = d; q.stuff = g.stuff + q.plug; q.bends = g.bends + 1; q.first = g.first; } } }
  return p;
}
/** The best way round for a sound somewhere: how far it travels, what is in the way, and the opening it comes out of. */
function around(at) { const p = flood(ear.world), room = roomAt(at.x, at.z, at.y - 0.3)?.id ?? 'out'; if (room === p.home) return null; let best = null; for (const g of p.gaps) if ((g.a === room || g.b === room) && g.far < Infinity) { const d = g.far + Math.hypot(g.x - at.x, g.y - at.y, g.z - at.z); if (!best || d < best.d) best = { d, stuff: g.stuff, bends: g.bends, gap: g.first }; } return best; }
/** Walls and floors in a straight line. */
function walls(at, d) { let n = 0; if (!ear.world || d < 0.8) return 0; let { x, y, z } = ear, left = d; const u = [(at.x - x) / d, (at.y - y) / d, (at.z - z) / d]; for (let k = 0; k < 4 && left > 0.25; k++) { const h = ear.world.ray(x, y, z, ...u, left - 0.15, true); if (!h) break; n += h.kind === 'glass' ? 0.6 : h.kind === 'box' ? 0.4 : h.kind === 'floor' || h.kind === 'ceiling' ? 1.4 : 1; const s = h.t + 0.35; x += u[0] * s; y += u[1] * s; z += u[2] * s; left -= s; } return n; }

/** A bang makes the microphone turn everything else down for a moment. */
function flinch(heard) { const now = ctx.currentTime, k = clamp(1 - heard * 0.32, 0.3, 1); if (k > 0.95) return; duck.gain.cancelScheduledValues(now); duck.gain.setTargetAtTime(k, now, 0.004); duck.gain.setTargetAtTime(1, now + 0.12, 0.16); }

let busy = 0;
/** One way in for a sound: from a direction, this loud and this dull, with the echo of the room it was made in. */
function lane(p, gain, dull, wet, space, bus) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), dx = p.x - ear.x, dy = p.y - ear.y, dz = p.z - ear.z, d = Math.hypot(dx, dy, dz) || 1, c = Math.cos(ear.yaw), s = Math.sin(ear.yaw), n = ctx.createPanner(), k = Math.min(1, d / 0.7), pos = [((dx * c - dz * s) / d) * k, (dy / d) * k, ((dx * s + dz * c) / d) * k - (1 - k)];
  g.gain.value = gain; f.type = 'lowpass'; f.frequency.value = clamp(dull, 180, 20000); f.Q.value = 0.4; n.panningModel = busy < 22 ? 'HRTF' : 'equalpower'; n.rolloffFactor = 0; if (n.positionX) { n.positionX.value = pos[0]; n.positionY.value = pos[1]; n.positionZ.value = pos[2]; } else n.setPosition(...pos);
  g.connect(f); f.connect(n).connect(bus.to); const w = ctx.createGain(); w.gain.value = wet; f.connect(w).connect(bus.rooms[space]); return g;
}
/** Where a sound goes. at: null for something in your own hands. reach: metres until it is a good deal quieter. bus: soft, or bang for gunfire. Returns { to, far, shut, heard } or null when it can't be heard. */
function place(at, loud, reach, bus = soft) {
  if (!at) { const g = ctx.createGain(), w = ctx.createGain(); g.gain.value = loud; w.gain.value = ear.space === 'yard' ? 0.45 : 0.5; g.connect(bus.to); g.connect(w).connect(bus.rooms[ear.space]); return { to: g, far: 0, shut: 0, heard: loud }; }
  const d = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z); if (d > reach * 2.4) return null;
  const fade = (m) => loud / (1 + (m / reach) ** 1.6 * 4), n = walls(at, d), space = spaceAt(at.x, at.y - 0.3, at.z), to = ctx.createGain(); let any = 0;
  const g = fade(d) * 0.48 ** n; if (g > 0.004) { any = g; const l = lane(at, g, (19000 / (1 + d * 0.05)) * (n ? 0.2 * 0.45 ** (n - 1) : 1), 0.35 + Math.min(0.5, d * 0.03), space, bus); to.connect(l); }
  if (n && ear.world) { const r = around(at); if (r) { const h = fade(r.d) * 0.86 ** r.bends * 0.55 ** r.stuff; if (h > 0.004) { const l = lane(r.gap, h, ((15000 / (1 + r.d * 0.05)) * 0.72 ** r.bends) * 0.3 ** r.stuff, 0.6 + Math.min(0.5, r.d * 0.03), space, bus); to.connect(l); any = Math.max(any, h); } } }
  return any ? { to, far: d, shut: n, heard: any } : null;
}

// ---------- What there is to hear ----------
// name: [how loud, metres, [take, gain, seconds later, speed, how much the speed varies], ...]
const S = {
  wood: [0.3, 5, ['wood', 1, 0, 1, 0.07], ['cloth', 0.1, 0.02, 1, 0.15]], tile: [0.2, 5, ['tile', 1, 0, 0.95, 0.07], ['cloth', 0.12, 0.02, 1, 0.15]], soft: [0.24, 4, ['soft', 1, 0, 1, 0.08], ['cloth', 0.14, 0.02, 1, 0.15]], grass: [0.17, 4.5, ['grass', 1, 0, 1, 0.08], ['cloth', 0.12, 0.02, 1, 0.15]], snow: [0.24, 5, ['snow', 1, 0, 1, 0.08], ['cloth', 0.12, 0.02, 1, 0.15]],
  dry: [0.22, 5, ['dry', 1, 0, 1, 0.03]], torch: [0.14, 5, ['click', 1, 0, 1.2, 0.04]], swap: [0.22, 4, ['cloth', 1, 0, 1, 0.1], ['strap', 0.35, 0.1, 1, 0.1], ['safety', 0.4, 0.26, 1, 0.05]], rope: [0.3, 5, ['cloth', 1, 0, 0.9, 0.1], ['strap', 0.7, 0.05, 1, 0.1]],
  plaster: [0.5, 9, ['plaster', 1, 0, 1, 0.12]], hard: [0.4, 9, ['hard', 1, 0, 0.95, 0.14]], steel: [0.5, 12, ['steel', 1, 0, 1, 0.1]], flesh: [0.55, 7, ['flesh', 1, 0, 1, 0.08]], hurt: [0.6, 5, ['hurt', 1, 0, 1, 0.06], ['grunt', 0.3, 0.05, 0.94, 0.05]], fall: [0.55, 10, ['grunt', 0.35, 0, 0.9, 0.06], ['cloth', 0.4, 0.15, 0.9, 0.1], ['body', 1, 0.45, 1, 0.06]],
  scuff: [0.3, 6, ['scuff', 1, 0, 1, 0.08]], swing: [0.3, 5, ['swing', 0.8, 0.02, 0.9, 0.08], ['cloth', 0.7, 0, 1.1, 0.1]], boot: [0.95, 20, ['boot', 1, 0, 1, 0.06]], strain: [0.8, 16, ['strain', 1, 0, 1, 0.08]], splinter: [0.95, 18, ['splinter', 1, 0, 1, 0.07], ['strain', 0.6, 0.02, 0.9, 0.06]], burst: [1.25, 24, ['burst', 1, 0, 1, 0.05], ['splinter', 0.7, 0.01, 0.92, 0.05]], slam: [1.1, 20, ['slam', 1, 0, 0.94, 0.04]],
  hammer: [0.6, 14, ['hammer', 1, 0, 1, 0.05]], crash: [0.85, 15, ['crash', 1, 0, 1, 0.08]], crack: [0.8, 14, ['crack', 1, 0, 1, 0.08]], glass: [0.8, 18, ['glass', 1, 0, 1, 0.05]],
  boom: [2.4, 48, ['boom', 1, 0, 1, 0.04]], flash: [2.1, 38, ['flash', 1, 0, 1, 0.04]], hiss: [0.4, 11, ['hiss', 1, 0, 1, 0.03]], spray: [0.55, 11, ['spray', 1, 0, 1, 0.03]],
  clink: [0.3, 8, ['clink', 1, 0, 1, 0.08]], thunk: [0.6, 12, ['thunk', 1, 0, 1, 0.05]], drill: [0.45, 13, ['drill', 1, 0, 1, 0.02]], firstaid: [0.35, 5, ['aid', 1, 0, 1, 0.03]], spikes: [0.35, 9, ['nails', 1, 0, 1, 0.08]], camera: [0.25, 6, ['latch', 1, 0, 1.1, 0.03], ['click', 0.6, 0.3, 1, 0.03]], tick: [0.3, 9, ['click', 1, 0, 1, 0.05], ['strap', 0.4, 0.12, 1, 0.08]],
  pin: [0.26, 5, ['pin', 1, 0, 1, 0.04]], throw: [0.3, 5, ['cloth', 0.8, 0, 1, 0.1], ['swing', 0.8, 0.06, 1, 0.08], ['strap', 0.3, 0.1, 1, 0.1]], tape: [0.23, 5, ['wrap', 1, 0, 1, 0.06], ['cloth', 0.5, 0.35, 0.95, 0.1]],
  draw: [0.24, 4, ['cloth', 1, 0, 0.95, 0.1], ['strap', 0.5, 0.2, 1, 0.1], ['cloth', 0.8, 0.45, 1.05, 0.1], ['strap', 0.4, 0.58, 1.05, 0.1], ['safety', 0.5, 0.88, 1, 0.05]],
  grab: [0.34, 5, ['cloth', 1, 0, 0.9, 0.1], ['strap', 0.6, 0.08, 0.95, 0.1], ['haul', 0.6, 0.2, 1, 0.06]], haul: [0.38, 6, ['haul', 1, 0, 0.88, 0.07]],
  lie: [0.42, 6, ['cloth', 0.9, 0, 0.85, 0.08], ['body', 0.55, 0.05, 1.12, 0.06], ['strap', 0.5, 0.09, 0.9, 0.1]],
  jump: [0.32, 5, ['cloth', 1, 0, 1, 0.1], ['strap', 0.4, 0.1, 1, 0.1]], land: [0.6, 9, ['land', 1, 0, 1, 0.06]], drone: [0.16, 7, ['clink', 0.6, 0, 1.5, 0.08], ['land', 0.5, 0, 1.8, 0.08]], shutter: [0.3, 5, ['shutter', 1, 0, 1, 0]], static: [0.35, 6, ['radio', 1, 0, 1, 0.05], ['radio', 0.7, 0.28, 0.9, 0.05], ['steel', 1, 0, 1, 0.05]],
};
// Only for you, straight from the speakers: the radio on your shoulder and the menu.
const RADIO = { go: [['click', 0.5, 0], ['radio', 0.3, 0.03], ['click', 0.4, 0.34]], win: [['click', 0.5, 0], ['radio', 0.28, 0.03], ['click', 0.4, 0.34], ['radio', 0.2, 0.5], ['click', 0.4, 0.8]], lose: [['click', 0.5, 0], ['radio', 0.28, 0.03], ['radio', 0.2, 0.33], ['click', 0.3, 0.64]], ui: [['click', 0.35, 0]], spotted: [['click', 0.5, 0], ['radio', 0.16, 0.02]], kill: [['kill', 1.5, 0.07]] };
// The two that really are electronic: a smoke alarm with a dying battery, and a timer.
const BEEPS = { chirp: [0.3, 24, [[3150, 0.085, 0.8], [6300, 0.085, 0.16], [9450, 0.085, 0.12]]], beep: [0.22, 9, [[2050, 0.055, 0.7], [4100, 0.055, 0.2]]] };

let hushed = false;
/** While you watch a replay, what goes on for real is not to be heard. */
export const hush = (on) => { hushed = on; };
const ready = () => !hushed && ctx && ctx.state === 'running' && !document.hidden;
function count(seconds) { busy++; setTimeout(() => { busy--; }, Math.min(1, seconds) * 1000); }
/** Plays a sound by name. at: where, or null for your own. Unknown names are silent. */
export function play(name, at = null, loud = 1, wait = 0) {
  if (!ready()) return; const now = ctx.currentTime + 0.002 + wait;
  if (RADIO[name]) { for (const [take, gain, later] of RADIO[name]) start(flat, take, now + later, gain * loud, 1); return; }
  const b = BEEPS[name], s = b ?? S[name]; if (!s || (busy > 44 && s[0] * loud < 0.9)) return;
  const big = name === 'boom' || name === 'flash', p = place(at, s[0] * loud, s[1], big ? bang : soft); if (!p) return; if (big) flinch(p.heard);
  if (b) { for (const [f, len, v] of b[2]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + 0.002); g.gain.setValueAtTime(v, now + len); g.gain.linearRampToValueAtTime(0, now + len + 0.004); o.connect(g).connect(p.to); o.start(now); o.stop(now + len + 0.01); } count(0.1); return; }
  let len = 0; for (const [take, gain, later, rate, k] of s.slice(2)) len = Math.max(len, later + start(p.to, take, now + later, gain, rate * vary(k))); count(len + wait);
}

// The newer guns borrow recordings: [whose, how much higher or lower], and the same for the sounds their parts make.
const LIKE = { carbine: ['rifle', 1.07, 'rifle'], pdw: ['smg', 1.1, 'smg'], autoshotgun: ['shotgun', 1.08, 'lmg'], bolt: ['marksman', 0.9, 'marksman'], hush: ['pistol', 1.12, 'pistol'], sawnoff: ['shotgun', 0.93, 'revolver'] };
const LOUD = { rifle: 2.3, lmg: 2.3, smg: 1.7, autopistol: 1.6, pistol: 1.8, revolver: 2.3, shotgun: 2.6, marksman: 2.7 }, FAR = { rifle: 32, lmg: 34, smg: 27, autopistol: 26, pistol: 28, revolver: 34, shotgun: 36, marksman: 38 };
/** Many shots at once: each gives way a little, so that together they stay clean. */
let crowd = 0, lastShot = 0;
function share(now) { crowd = crowd * Math.exp((lastShot - now) / 0.25) + 1; lastShot = now; return 1 / Math.sqrt(Math.max(1, crowd / 1.8)); }
/** A shot. id: which gun. at: null for your own. floor: what the empty case lands on. */
export function shot(gun, quiet, at = null, floor = null) {
  if (!ready()) return; const [id, tone] = LIKE[gun] ?? [gun, 1]; const now = ctx.currentTime + 0.001, small = id === 'smg' || id === 'autopistol' || id === 'pistol', p = place(at, quiet ? (gun === 'hush' ? 0.34 : small ? 0.5 : 0.62) : (LOUD[id] ?? 2) * (at ? 1.45 : 1), quiet ? (gun === 'hush' ? 6 : 9) : FAR[id] ?? 30, quiet ? soft : bang); if (!p) return; if (!quiet) { flinch(p.heard); p.to.gain.value *= 1 - (1 - share(now)) * clamp(p.heard, 0, 1); }
  if (quiet) count(start(p.to, small ? 'hush_small' : 'hush', now, 1, vary(0.03)));
  else { // from far away it is another sound: less crack, more of the neighbourhood
    const k = at ? clamp((p.far - 7) / 24 + (p.shut ? 0.25 : 0), 0, 1) : 0; if (k < 0.98) start(p.to, id, now, Math.sqrt(1 - k), tone * vary(0.025)); if (k > 0.02) start(p.to, id + '_far', now, Math.sqrt(k), tone * vary(0.025)); else if (ear.space === 'yard') start(p.to, id + '_far', now, 0.3, vary(0.025)); count(0.6);
  }
  if (gun === 'bolt') { const c = place(at, 0.36, 7); if (c) start(c.to, 'marksman_bolt', now + 0.42, 1, 1); }
  if (gun === 'shotgun') { const c = place(at, 0.4, 8); if (c) start(c.to, 'pump', now + 0.24, 1, 1); }
  if (id !== 'revolver' && gun !== 'sawnoff' && (floor === 'wood' || floor === 'tile') && p.far < 7 && busy < 34) { const c = place(at, floor === 'tile' ? 0.09 : 0.06, 4); if (c) start(c.to, 'casing', now + (gun === 'shotgun' ? 0.75 : gun === 'bolt' ? 0.95 : 0.42) + Math.random() * 0.2, 1, (id === 'shotgun' ? 0.45 : small ? 1.1 : 0.9) * vary(0.1)); }
}
/** A bullet going past your head: the crack comes before the bang. at: where it was nearest. */
export function snap(at, near) { if (!ready()) return; const p = place(at, 1.1 * (1 - near / 2.4), 8); if (p) start(p.to, 'snap', ctx.currentTime, 1, vary(0.12)); }
// One movement of the hands on a gun: [recording, how loud]. Those with a gun of their own begin with '_'.
const HANDS = { cloth: ['cloth', 0.5], out: ['_out', 1], in: ['_in', 1.1], bolt: ['_bolt', 1.1], pump: ['pump', 1], open: ['_open', 1], close: ['_bolt', 1.1], eject: ['_eject', 0.9], drop: ['magazine', 0.45] };
/** Plays one movement now. step: a name from HANDS. at: where, or null for your own. floor: what a magazine falls on ('wood', 'tile', 'soft', 'grass'). */
export function handle(id, step, at = null, floor = null) {
  if (!ready() || !HANDS[step]) return; const [take, gain] = HANDS[step], hush = step === 'drop' && (floor === 'soft' || floor === 'grass' || floor === 'snow'), name = take[0] === '_' ? (LIKE[id]?.[2] ?? id) + take : take;
  const p = place(at, 0.34 * gain * (hush ? 0.35 : 1), 6); if (p) count(start(p.to, where[name] ? name : 'strap', ctx.currentTime + 0.001, 1, vary(0.03) * (hush ? 0.8 : 1)));
}

/** Badly hurt: heavy breathing, and your heart in your ears. Call it every frame. level: 0 healthy, 1 nearly dead. Returns how strong the heartbeat is right now, 0 to 1. */
const body = { breath: 0, beat: 0 };
export function hurting(level) {
  if (!(level > 0.02) || !ready()) { body.breath = body.beat = 0; return 0; } const now = ctx.currentTime, k = Math.min(1, level);
  if (now >= body.breath) { body.breath = now + (2.1 - 0.95 * k) * vary(0.08); const g = ctx.createGain(); g.gain.value = 1; g.connect(soft.to); start(g, 'breath', now + 0.01, 0.1 + 0.22 * k, vary(0.05)); }
  if (now >= body.beat) { body.beat = now + 60 / (78 + 62 * k); body.at = now; start(flat, 'heart', now + 0.01, 0.12 + 0.24 * k, 1 + 0.15 * k); }
  const t = now - body.at; return k * Math.max(Math.exp(-t * 11) * 0.6, t > 0.28 ? Math.exp(-(t - 0.28) * 9) : 0);
}

/** The motors of the drone you drive, higher as it goes faster. null switches them off. */
let motor = null;
export function whirr(speed) {
  if (!ctx) return; const now = ctx.currentTime; if (speed === null) { if (motor) { const m = motor; motor = null; m.g.gain.setTargetAtTime(0, now, 0.05); m.s.stop(now + 0.4); } return; }
  if (!motor) { if (!banks.night) return; const s = round('motor'), g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(soft.to); s.start(0, s.loopStart); motor = { s, g }; }
  motor.s.playbackRate.setTargetAtTime(0.55 + speed * 0.28, now, 0.07); motor.g.gain.setTargetAtTime(speed > 0.15 ? 0.05 + speed * 0.03 : 0, now, 0.07);
}
