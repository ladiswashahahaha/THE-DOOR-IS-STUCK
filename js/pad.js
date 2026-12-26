// Reading a controller: which button does what, what the buttons are called, and what the sticks say.
// No page elements in here; main.js uses it. From OOPSIE DAISIES.

/** What each button does in the game. The numbers are the browser's "standard" layout, the same for every brand. 9 is the pause button. */
export const PAD = {
  7: 'fire', 6: 'aim', 0: 'vault', 1: 'crouch', 5: 'gadget', 4: 'use', 11: 'melee', 10: 'run', 2: 'reload', 3: 'swap', 12: 'light', 13: 'point', 14: 'leanleft', 15: 'leanright', 8: 'score',
};
export const PAUSE = 9;
/** What the buttons under the right thumb mean while the one for marks is held: orders for the team. */
export const CALLS = { 0: 'follow', 1: 'hold', 2: 'breach', 3: 'carry' };
const REST = 0.16, FULL = 0.94;  // a stick this close to the middle isn't touched, and this far out is all the way
const PRESSED = 0.4;             // how far a trigger has to be in
const HOLD = 0.36, AGAIN = 0.11; // seconds before a held direction repeats in a menu, and between repeats

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', '\u2630', 'L3', 'R3', '\u2191', '\u2193', '\u2190', '\u2192'];
const NAMES = {
  xbox: XBOX,
  sony: ['\u2715', '\u25cb', '\u25a1', '\u25b3', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', ...XBOX.slice(10)],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '\u2212', '+', ...XBOX.slice(10)],
};
/** Whose controller it is, from what the browser calls it. Anything unknown is named like an Xbox one. */
export const brandOf = (id = '') => (/sony|playstation|dualsense|dualshock|054c/i.test(id) ? 'sony' : /nintendo|joy-con|057e/i.test(id) ? 'nintendo' : 'xbox');
/** The name of the button that does this, or of button number n. */
export const buttonName = (what, brand = 'xbox') => NAMES[brand][typeof what === 'number' ? what : Object.keys(PAD).map(Number).sort((a, b) => (a > 9) - (b > 9) || a - b).find((n) => PAD[n] === what)] ?? '';

/** Where a stick really is: nothing near the middle, and everything well before the edge, because worn sticks reach neither. */
export function stick(x = 0, y = 0) {
  const far = Math.hypot(x, y), k = Math.min(1, Math.max(0, (far - REST) / (FULL - REST)));
  return k ? { x: (x / far) * k, y: (y / far) * k } : { x: 0, y: 0 };
}
/** How far the thumb is out, as { x, y } up to 1 in total. reach: pixels to the edge. */
export function thumb(dx, dy, reach) {
  const far = Math.hypot(dx, dy), k = far < reach * 0.14 ? 0 : Math.min(1, far / reach);
  return k ? { x: (dx / far) * k, y: (dy / far) * k } : { x: 0, y: 0 };
}
/** How fast you turn for a stick this far out: careful near the middle, quick at the edge. radians per second. */
export function turnSpeed({ x, y }) {
  const far = Math.hypot(x, y), k = far ? (3.9 * far ** 1.9) / far : 0;
  return { yaw: x * k, pitch: y * k * 0.66 };
}
const NOTHING = { down: [], up: [], left: { x: 0, y: 0 }, right: { x: 0, y: 0 }, used: false };

export class Pad {
  /** list: gives the controllers, as navigator.getGamepads does. */
  constructor(list) { this.list = list; this.on = false; this.brand = 'xbox'; this.index = null; this.was = new Set(); this.way = null; this.wait = 0; }
  all() { try { return [...this.list()].filter((p) => p && p.connected !== false); } catch { return []; } } // some pages may not ask
  /** What happened since last time. used: somebody touched it. Whichever controller was touched last is the one that plays. */
  read() {
    const pads = this.all(), down = (p) => new Set(p.buttons.flatMap((b, n) => (b.pressed || b.value > PRESSED ? [n] : [])));
    const busy = (p) => down(p).size > 0 || [0, 2].some((n) => { const s = stick(p.axes[n], p.axes[n + 1]); return s.x || s.y; });
    let pad = pads.find((p) => p.index === this.index);
    if (!pad || !busy(pad)) pad = pads.find(busy) ?? pad ?? pads[0];
    this.on = !!pad;
    if (!pad) { const up = [...this.was]; this.was.clear(); return { ...NOTHING, up }; }
    this.pad = pad; this.index = pad.index; this.brand = brandOf(pad.id);
    const now = down(pad), was = this.was; this.was = now;
    return { down: [...now].filter((n) => !was.has(n)), up: [...was].filter((n) => !now.has(n)), left: stick(pad.axes[0], pad.axes[1]), right: stick(pad.axes[2], pad.axes[3]), used: busy(pad) };
  }
  /** For menus: a step in one direction from the left stick or the arrows, again and again while held. Returns 'up', 'down', 'left', 'right' or null. */
  steps({ left }, dt) {
    const { was } = this, far = Math.hypot(left.x, left.y) > 0.5, side = Math.abs(left.x) > Math.abs(left.y);
    const way = was.has(12) ? 'up' : was.has(13) ? 'down' : was.has(14) ? 'left' : was.has(15) ? 'right' : !far ? null : side ? (left.x < 0 ? 'left' : 'right') : left.y < 0 ? 'up' : 'down';
    if (way !== this.way) { this.way = way; this.wait = HOLD; return way; }
    if (!way || (this.wait -= dt) > 0) return null;
    this.wait = AGAIN;
    return way;
  }
  /** Shakes the controller, if it can. strong: 0 to 1. */
  rumble(strong, seconds) {
    const motor = this.pad?.vibrationActuator;
    if (!this.on || !motor?.playEffect) return;
    motor.playEffect('dual-rumble', { duration: seconds * 1000, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * 0.7) })?.catch?.(() => {});
  }
}
