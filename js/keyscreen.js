// The screen where you choose your own keys. Which key does what is in keys.js.
import { ACTIONS, SLOTS, refused } from './keys.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export class KeyScreen {
  /** changed: called after every change, to store it. */
  constructor(keys, changed) {
    Object.assign(this, { keys, changed, asking: null }); $('keylist').addEventListener('click', (e) => { const b = e.target.closest('button[data-a]'); if (b) this.ask(b.dataset.a, +b.dataset.n); });
    $('keyreset').addEventListener('click', () => { this.asking = null; keys.reset(); changed(); this.draw('The usual keys are back.'); });
    // before anything else on the page hears of it, while it waits for a key
    const on = (type, f) => addEventListener(type, f, { capture: true, passive: false }), stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    on('keydown', (e) => { this.swallow = null; if (!this.asking) return; stop(e); if (e.repeat) return; if (e.code === 'Escape') this.cancel(); else if (e.code === 'Delete') this.take(null); else { if (e.key.length === 1 && !e.shiftKey && !e.altKey) keys.learn([[e.code, e.key]]); this.take(e.code); } this.swallow = 'keyup'; });
    on('mousedown', (e) => { this.swallow = null; if (!this.asking) return; stop(e); this.take('Mouse' + e.button); this.swallow = 'mouse'; });
    on('wheel', (e) => { if (!this.asking || !e.deltaY) return; stop(e); this.take(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); });
    on('keyup', (e) => { if (this.swallow === 'keyup') { stop(e); this.swallow = null; } });
    // letting go of the button that was just chosen shouldn't press what is under it, or go back a page
    on('mouseup', (e) => { if (this.swallow === 'mouse') stop(e); }); for (const t of ['click', 'auxclick']) on(t, (e) => { if (this.swallow === 'mouse' && e.detail) { stop(e); this.swallow = null; } });
  }
  open() { this.asking = null; this.draw(''); }
  close() { this.asking = null; }
  ask(a, n) { if (this.asking?.a === a && this.asking.n === n) { this.cancel(); return; } this.asking = { a, n }; this.draw(`Press a key or a mouse button for "${ACTIONS[a].say}". Esc leaves it as it was, Delete takes the key away.`); }
  cancel() { this.asking = null; this.draw(''); }
  take(code) {
    const { a, n } = this.asking, { keys } = this, no = code === null ? '' : refused(code, a); if (no) { $('keysay').textContent = no; return; }
    this.asking = null; const lost = keys.set(a, n, code), { say } = ACTIONS[a]; this.changed();
    this.draw(code === null ? `"${say}" lost that key.` : lost ? `${keys.label(code)} is now "${say}". It was "${ACTIONS[lost].say}", ${keys.of[lost].some(Boolean) ? 'which still has its other key' : 'which has no key now'}.` : `${keys.label(code)} is now "${say}".`);
  }
  draw(text) {
    const { keys } = this, now = document.activeElement?.dataset ?? {}, parts = [...new Set(Object.values(ACTIONS).map((d) => d.part))]; $('keysay').textContent = text || 'Click a key to change it. Everything can have two.';
    $('keylist').replaceChildren(...parts.map((p) => el('div', '', el('h3', '', p), ...Object.entries(ACTIONS).filter(([, d]) => d.part === p).map(([a, d]) => {
      const bare = !keys.of[a].some(Boolean); return el('div', `key${bare ? ' bare' : ''}`, el('span', '', d.say), ...Array.from({ length: SLOTS }, (_, n) => {
        const code = keys.of[a][n], here = this.asking?.a === a && this.asking.n === n, b = el('button', here ? 'on' : '', here ? 'Press a key' : keys.label(code) || (bare && !n ? 'No key' : '\u2013')); b.dataset.a = a; b.dataset.n = n;
        b.setAttribute('aria-label', `${d.say}, ${n ? 'second' : 'first'} key: ${here ? 'press one' : keys.label(code) || 'none'}`); return b;
      }));
    }))));
    if (now.a) $('keylist').querySelector(`[data-a="${now.a}"][data-n="${now.n}"]`)?.focus();
  }
}
