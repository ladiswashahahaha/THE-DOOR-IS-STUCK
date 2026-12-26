// What the host (relay.js) and everybody else (mirror.js) in an online match have to agree on: how buttons, places and actions are
// written down, and which things somebody's own computer shows at once instead of waiting for the host.
import { IDLE } from './match.js';

export const EVERY = 0.04; // seconds between two messages from the host
export const BUTTONS = ['run', 'crouch', 'prone', 'quiet', 'fire', 'aim', 'reload', 'use', 'melee', 'gadget', 'swap', 'vault', 'light', 'watching', 'mark', 'follow', 'hold', 'breach', 'carry']; // watching: not done with their replay
const num = (n, lo, hi) => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0), round = (n, k) => Math.round(n * k) / k;
export const bits = (i) => BUTTONS.reduce((n, k, b) => n | (i?.[k] ? 1 << b : 0), 0);
export const pressed = (n) => Object.fromEntries(BUTTONS.map((k, b) => [k, !!(n & (1 << b))]));
/** One moment of playing: how long it took, and what was pressed. */
export const writeMoment = (c) => [round(c.dt, 1e5), round(c.input.x, 1e3), round(c.input.z, 1e3), round(c.input.yaw, 1e5), round(c.input.pitch, 1e5), round(c.input.lean, 100), bits(c.input)];
export const readMoment = ([dt, x, z, yaw, pitch, lean, b]) => ({ dt: num(dt, 0.0005, 0.05), input: { ...IDLE, x: num(x, -1, 1), z: num(z, -1, 1), yaw: num(yaw, -1e4, 1e4), pitch: num(pitch, -1.6, 1.6), lean: num(lean, -1, 1), ...pressed(num(b, 0, 1 << BUTTONS.length) | 0) } });

/** What changes all the time, sent over and over and smoothed on the other side. */
export const MOTION = ['x', 'y', 'z', 'yaw', 'pitch', 'low', 'flat', 'lie', 'lean', 'ads', 'pace', 'vx', 'vz', 'reload', 'stun', 'wait', 'shield'], TURNS = new Set(['yaw', 'lie']);
/** What somebody is doing with their hands or feet. Sent when it starts or changes; the seconds are counted on the other side. */
export const ACTIONS = ['busy', 'kick', 'vault', 'rope', 'load', 'change', 'toss'];
/** What a person's own computer has to know exactly to carry on from. */
export const OWN = ['x', 'y', 'z', 'vx', 'vz', 'vy', 'low', 'flat', 'lie', 'lean', 'ads', 'bloom', 'wait', 'left', 'reload', 'melee', 'stun', 'slow', 'stepped', 'top', 'gun', 'running', 'air', 'light', 'gadgets', 'plates', 'guard', 'shield'];
export const FLIES = ['x', 'y', 'z', 'vx', 'vz', 'vy', 'wait'];
/** Only of use to the host, or worked out again by everybody. Any other field of a fighter is sent whenever it changes. */
export const PRIVATE = new Set([...MOTION, ...ACTIONS, 'bleeding', 'vy', 'bloom', 'left', 'melee', 'slow', 'stepped', 'top', 'air', 'input', 'was', 'brain', 'guns', 'kit', 'remote', 'person', 'gate', 'home', 'glow', 'spot', 'shotAt', 'dim', 'spotted', 'held', 'asked', 'markedAt']);

const OWN_EVENTS = new Set(['shot', 'step', 'land', 'lie', 'vault', 'rope', 'windup', 'swing', 'torch', 'swap', 'reload', 'load', 'pin', 'toss', 'dry', 'empty', 'nope', 'busy', 'hammer', 'grab', 'letgo', 'droneHop', 'pump', 'raise']);
/** Does whoever did this see it on their own computer before the host has heard of it? */
export const foretold = (e) => OWN_EVENTS.has(e.type) || (e.type === 'impact' && !e.melee) || (e.type === 'gadget' && ['flash', 'smoke', 'frag', 'satchel'].includes(e.kind));
