// Which key or mouse button does what, and what the keys are called. Players change them on the Keys screen (js/keyscreen.js).
// To add something you can do with a key, add it to ACTIONS: it is on that screen, and in names(), by itself. No page elements in here.

/** Every action: its group, what it is called, its usual keys (two at most), and held: it means nothing on the wheel. */
export const ACTIONS = {
  ahead: { part: 'Moving', say: 'Forward', keys: ['KeyW', 'ArrowUp'], held: true },
  back: { part: 'Moving', say: 'Back', keys: ['KeyS', 'ArrowDown'], held: true },
  left: { part: 'Moving', say: 'Left', keys: ['KeyA', 'ArrowLeft'], held: true },
  right: { part: 'Moving', say: 'Right', keys: ['KeyD', 'ArrowRight'], held: true },
  run: { part: 'Moving', say: 'Sprint, hold your breath', keys: ['ShiftLeft', 'ShiftRight'], held: true },
  crouch: { part: 'Moving', say: 'Crouch', keys: ['KeyC'], held: true },
  prone: { part: 'Moving', say: 'Lie down', keys: ['KeyZ'] },
  quiet: { part: 'Moving', say: 'Walk quietly', keys: ['KeyX'] },
  leanleft: { part: 'Moving', say: 'Lean left', keys: ['KeyQ'], held: true },
  leanright: { part: 'Moving', say: 'Lean right', keys: ['KeyE'], held: true },
  vault: { part: 'Moving', say: 'Climb', keys: ['Space'] },
  fire: { part: 'Fighting', say: 'Fire', keys: ['Mouse0'], held: true },
  aim: { part: 'Fighting', say: 'Aim', keys: ['Mouse2'], held: true },
  reload: { part: 'Fighting', say: 'Reload', keys: ['KeyR'] },
  gun1: { part: 'Fighting', say: 'Main gun', keys: ['Digit1'] },
  gun2: { part: 'Fighting', say: 'Sidearm', keys: ['Digit2'] },
  swap: { part: 'Fighting', say: 'Other gun', keys: ['WheelUp', 'WheelDown'] },
  melee: { part: 'Fighting', say: 'Kick', keys: ['KeyV', 'Mouse3'] },
  gadget: { part: 'Fighting', say: 'Gadget', keys: ['KeyG', 'Mouse1'] },
  use: { part: 'Fighting', say: 'Use, bolt, board up, rope', keys: ['KeyF'], held: true },
  light: { part: 'Fighting', say: 'Flashlight', keys: ['KeyT'] },
  point: { part: 'Your team', say: 'Ping. Hold it to see the orders', keys: ['KeyB'] },
  follow: { part: 'Your team', say: 'Order: follow me', keys: ['Digit3'] },
  hold: { part: 'Your team', say: 'Order: hold there', keys: ['Digit4'] },
  breach: { part: 'Your team', say: 'Order: breach that', keys: ['Digit5'] },
  carry: { part: 'Your team', say: 'Order: carry on', keys: ['Digit6'] },
  score: { part: 'Other', say: 'Score', keys: ['Tab'], held: true },
  pause: { part: 'Other', say: 'Pause. Esc always works too', keys: ['KeyP'] },
};
export const SLOTS = 2, NONE = 'no key';

/** Why a key can't be used, or an empty string. Ctrl+W closes the tab and no page can stop that, so Ctrl stays out of it. */
export function refused(code, action) {
  if (!code || code === 'Unidentified') return 'The browser doesn\'t say which key that is. Try another one.';
  if (code.startsWith('Control')) return 'Ctrl can\'t be used: together with W it would close the game. In full screen in Chrome and Edge it always crouches.';
  if (code.startsWith('Meta') || code.startsWith('OS') || code === 'AltRight' || ['F5', 'F11', 'F12', 'Escape'].includes(code)) return 'The browser or the computer needs that key. Try another one.';
  if (code.startsWith('Wheel') && ACTIONS[action]?.held) return 'You have to be able to hold that one, so the wheel won\'t do.';
  return '';
}

const PLAIN = {
  Space: 'Space', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock', ShiftLeft: 'Shift', ShiftRight: 'Shift', AltLeft: 'Alt', ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192',
  Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', WheelUp: 'Wheel up', WheelDown: 'Wheel down', PageUp: 'Page Up', PageDown: 'Page Down', ContextMenu: 'Menu',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,',
};

export class Keys {
  /** raw: what was stored, { action: [code, code] }, only for the actions somebody changed. */
  constructor(raw = {}) {
    this.mine = {}; this.letters = {}; const taken = new Set();
    for (const [a, list] of Object.entries(raw && typeof raw === 'object' ? raw : {})) {
      if (!Object.hasOwn(ACTIONS, a) || !Array.isArray(list)) continue;
      this.mine[a] = Array.from({ length: SLOTS }, (_, n) => { const c = list[n]; if (typeof c !== 'string' || refused(c, a) || taken.has(c)) return null; taken.add(c); return c; });
    }
    this.sort();
  }
  /** Works out which key does what. What somebody chose goes before the usual keys, also for actions that came later. */
  sort() {
    const chosen = new Set(Object.values(this.mine).flat()); this.of = {}; this.map = {};
    for (const [a, d] of Object.entries(ACTIONS)) { this.of[a] = this.mine[a] ?? Array.from({ length: SLOTS }, (_, n) => (d.keys[n] && !chosen.has(d.keys[n]) ? d.keys[n] : null)); for (const c of this.of[a]) if (c) this.map[c] = a; }
    this.said = null;
  }
  /** Gives an action this key; null takes the key away. Returns the action that had it before, if that was another one. */
  set(action, slot, code) {
    const had = code ? this.map[code] : null; if (had) { const l = [...this.of[had]]; l[l.indexOf(code)] = null; this.mine[had] = this.of[had] = l; }
    const l = [...this.of[action]]; l[slot] = code; this.mine[action] = l; this.sort(); return had && had !== action ? had : null;
  }
  reset() { this.mine = {}; this.sort(); }
  /** What this keyboard has printed on its keys, as { code: letter }: a Swedish one has other letters than an English one. */
  learn(letters) { for (const [c, t] of letters) if (!PLAIN[c] || /^(Minus|Equal|Bracket|Semicolon|Quote|Back[qs][ul]|Comma|Period|Slash|Intl)/.test(c)) if (t && t.trim() && t.length <= 2) this.letters[c] = t.toUpperCase(); this.said = null; }
  label(code) {
    if (!code) return ''; if (this.letters[code]) return this.letters[code]; if (PLAIN[code]) return PLAIN[code]; let m;
    if ((m = /^(?:Key|Digit)(.)$/.exec(code))) return m[1]; if ((m = /^Numpad(.+)$/.exec(code))) return `Num ${m[1]}`; if ((m = /^Mouse(\d+)$/.exec(code))) return `Mouse ${+m[1] + 1}`; return code;
  }
  first(a) { return this.label(this.of[a].find(Boolean)) || NONE; }
  /** Every key for it: "G or Middle mouse". */
  all(a) { return [...new Set(this.of[a].filter(Boolean).map((c) => this.label(c)))].join(' or ').replace('Wheel up or Wheel down', 'Wheel') || NONE; }
  /** The key to show for every action, and a few that go together. */
  names() {
    if (this.said) return this.said; const n = {}; for (const a of Object.keys(ACTIONS)) n[a] = this.first(a); if (n.fire === PLAIN.Mouse0) n.fire = 'Click';
    n.climb = `${n.ahead} ${n.back}`; n.move = `${n.ahead} ${n.left} ${n.back} ${n.right}`; n.lean = `${n.leanleft} ${n.leanright}`; n.look = 'the mouse'; return (this.said = n);
  }
}
