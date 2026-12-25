// The loadout screen: three loadouts for each side, guns and their parts, one ability, and points to spend.
import { ABILITIES, GUNS, PARTS, POINTS, STATS, opsOf } from './ops.js';
import { SKINS } from './skins.js';
import { towards } from './career.js';
import { abilitiesOf, body, clean, gunsFor, spent, tune } from './loadout.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null)); return e; };
const PAGES = {
  gun: { name: 'Main gun', list: () => gunsFor('main'), of: GUNS, sub: (o) => o.type },
  sight: { name: 'Sight', list: () => Object.keys(PARTS.sight), of: PARTS.sight }, muzzle: { name: 'Muzzle', list: () => Object.keys(PARTS.muzzle), of: PARTS.muzzle }, grip: { name: 'Grip', list: () => Object.keys(PARTS.grip), of: PARTS.grip },
  arm: { name: 'Sidearm', list: () => gunsFor('side'), of: GUNS, sub: (o) => o.type },
  skin: { name: 'Main gun finish', list: () => Object.keys(SKINS), of: SKINS, paint: true }, armskin: { name: 'Sidearm finish', list: () => Object.keys(SKINS), of: SKINS, paint: true },
  ability: { name: 'Ability', list: (side) => abilitiesOf(side), of: ABILITIES, sub: (o) => `Carries ${o.count}` },
};
const between = (v, a, b) => Math.max(0.03, Math.min(1, (v - a) / (b - a)));
const BARS = { // each from 0 to 1, more is better
  Damage: (g) => between(g.damage * g.pellets, 0, 155), 'Fire rate': (g) => between(g.burst ? g.burst / (g.delay * (g.burst - 1) + g.gap) : 1 / g.delay, 0, 18.5), Range: (g) => between(g.far, 0, 42), Lightness: (g) => between(-g.weight, -2.1, -0.4), 'Recoil control': (g) => between(-Math.sqrt(g.kick * (0.6 + 0.4 * g.climb)), -0.24, -0.05), 'Raise speed': (g) => between(-g.raise, -0.8, -0.1), 'Reload speed': (g) => between(-g.reload, -5.6, -1), Quietness: (g) => between(-g.loud, -42, -4),
};
const signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(Math.round(n));
const EFFECT = { // in plain numbers, what the points do
  tough: (s) => `${body(s).max} health`, speed: (s) => `${signed((body(s).pace - 1) * 100)}% speed`, aim: (s) => `${signed(-8 * (s.aim - 2))}% recoil and sway`, hands: (s) => `${signed(-7 * (s.hands - 2))}% reload time`, quiet: (s) => `Heard from ${Math.round(5 * body(s).tread * 10) / 10} m`, tools: (s) => `${signed((body(s).work - 1) * 100)}% tool speed`,
};

export class KitScreen {
  constructor(opts, save, studio, career) {
    Object.assign(this, { opts, save, studio, career, peek: null, side: 'attack', page: 'gun' }); const old = opts.kits ?? {}, slots = opts.slot ?? {};
    opts.kits = {}; opts.slot = {}; for (const side of ['attack', 'defend']) { const start = opsOf(side); opts.kits[side] = [0, 1, 2].map((n) => clean(old[side]?.[n] ?? start[n].id, side)); opts.slot[side] = [0, 1, 2].includes(slots[side]) ? slots[side] : 0; }
    const root = $('kit');
    root.addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) this.press(b.dataset.k, b.dataset.x); });
    for (const t of ['pointerover', 'focusin']) root.addEventListener(t, (e) => { const b = e.target.closest('button[data-k=choose]'); this.bars(b ? b.dataset.x : null); });
    $('kitname').addEventListener('input', (e) => { this.kit.name = e.target.value.slice(0, 18) || 'Custom'; $('kitslots').querySelector('.on').textContent = this.kit.name; this.save(); });
    $('kitname').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  }
  get kit() { return this.opts.kits[this.side][this.opts.slot[this.side]]; }
  /** What the player takes into a round. */
  chosen(side) { const k = clean(this.opts.kits[side][this.opts.slot[side]], side); for (const s of ['skin', 'armskin']) if (!this.career.has(k[s])) k[s] = 'factory'; return k; }
  /** fixed: only this side, because a round is about to start. */
  open(side, fixed) { this.side = side; this.peek = null; $('kitside').hidden = fixed; this.draw(); }
  press(k, x) {
    const { kit, side, opts } = this;
    this.peek = null; if (k === 'choose' && PAGES[this.page].paint) { this.career.see(x); if (!this.career.has(x)) { this.peek = x; this.draw(); this.again(k, x); return; } } // not earned yet: only to look at
    if (k === 'side') this.side = x;
    if (k === 'slot') opts.slot[side] = +x;
    if (k === 'page') this.page = x;
    if (k === 'choose') kit[this.page] = x;
    if (k === 'ready') opts.kits[side][opts.slot[side]] = { ...clean(x, side), skin: kit.skin, armskin: kit.armskin };
    if (k === 'more' && spent(kit.stats) < POINTS.all && kit.stats[x] < POINTS.most) kit.stats[x]++;
    if (k === 'less' && kit.stats[x] > 0) kit.stats[x]--;
    if (k === 'even') for (const s of Object.keys(STATS)) kit.stats[s] = POINTS.usual;
    this.save(); this.draw(); this.again(k, x);
  }
  /** Stay on the button that was pressed, although it was drawn again. */
  again(k, x) { $('kit').querySelector(`button[data-k="${k}"][data-x="${x ?? ''}"]`)?.focus({ preventScroll: true }); }
  button(k, x, on, ...kids) { const b = el('button', on ? 'on' : '', ...kids); b.dataset.k = k; b.dataset.x = x; if (on !== null) b.setAttribute('aria-pressed', !!on); return b; }
  picture(what, w, h, label = '') { const from = this.studio.shoot(what, w, h), c = el('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0); if (label) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); } else c.setAttribute('aria-hidden', 'true'); return c; }
  parts(k = this.kit) { return { sight: k.sight, muzzle: k.muzzle, grip: k.grip }; }
  look(id) { return id === 'camera' ? 'gnomecam' : id; }

  draw() {
    const { kit, side, opts, page } = this, p = PAGES[page], small = (t) => el('small', '', t);
    $('kitside').replaceChildren(...['attack', 'defend'].map((s) => this.button('side', s, s === side, s === 'attack' ? 'Attackers' : 'Defenders')));
    $('kitslots').replaceChildren(...opts.kits[side].map((k, n) => this.button('slot', n, n === opts.slot[side], k.name)));
    if (document.activeElement !== $('kitname')) $('kitname').value = kit.name;
    $('kitlist').replaceChildren(...Object.entries(PAGES).map(([id, q]) => this.button('page', id, id === page, small(q.name), el('b', '', q.of[kit[id]].name, q.paint && this.career.fresh.length ? el('em', 'fresh', 'New') : null))));
    const gun = page === 'ability' ? this.look(kit.ability) : this.gun(page), now = p.of[this.peek ?? kit[page]];
    $('kitshot').replaceChildren(this.picture(gun, 620, 210, now.name)); $('kitsay').replaceChildren(el('b', '', now.name), el('p', '', now.tip));
    const pics = ['gun', 'arm', 'ability'].includes(page); $('kitopts').classList.toggle('paints', !!p.paint); if (p.paint) { this.finishes(page); return this.rest(); }
    $('kitopts').style.setProperty('--n', p.list(side).length > 6 ? Math.ceil(p.list(side).length / 2) : p.list(side).length); $('kitopts').replaceChildren(...p.list(side).map((id) => { const o = p.of[id]; return this.button('choose', id, kit[page] === id, pics ? this.picture(page === 'ability' ? this.look(id) : this.gun(page, null, { ...kit, [page]: id }), 130, 62) : null, el('b', '', o.name), small(p.sub ? p.sub(o) : o.tip)); }));
    this.rest();
  }
  /** A gun of this loadout with everything on it. page: arm or armskin for the sidearm. */
  gun(page, skin = this.peek, k = this.kit) { return page === 'arm' || page === 'armskin' ? { id: k.arm, parts: null, skin: skin ?? k.armskin } : { id: k.gun, parts: this.parts(k), skin: skin ?? k.skin }; }
  /** Every finish: first the ones you have, and for the others what they take. */
  finishes(page) {
    const { kit, career } = this, all = Object.keys(SKINS).map((id) => ({ id, ...towards(id, career.record) })), fresh = career.fresh;
    $('kitopts').replaceChildren(...[...all.filter((t) => t.done), ...all.filter((t) => !t.done)].map((t) => { const b = this.button('choose', t.id, kit[page] === t.id, this.picture(this.gun(page, t.id), 130, 62), el('b', '', SKINS[t.id].name, fresh.includes(t.id) ? el('em', 'fresh', 'New') : null), t.done ? null : el('small', '', SKINS[t.id].need.level ? t.say : `${t.say}: ${t.have} of ${t.n}`)); if (!t.done) b.classList.add('locked'); if (this.peek === t.id) b.classList.add('peek'); return b; }));
    if (this.peek) { const t = all.find((q) => q.id === this.peek); $('kitsay').append(el('p', 'todo', `Not yours yet. ${t.say}.`)); }
  }
  rest() {
    const { kit, side } = this, small = (t) => el('small', '', t); this.bars(null);
    const left = POINTS.all - spent(kit.stats); $('kitleft').textContent = left ? `${left} ${left === 1 ? 'point' : 'points'} to spend` : 'All points spent'; $('kitleft').className = left ? 'some' : '';
    $('kitstats').replaceChildren(...Object.entries(STATS).map(([id, s]) => {
      const n = kit.stats[id], less = this.button('less', id, null, '\u2212'), more = this.button('more', id, null, '+'), dots = el('span', 'dots', ...Array.from({ length: POINTS.most }, (_, k) => el('i', k < n ? 'full' : ''))); less.disabled = !n; more.disabled = !left || n >= POINTS.most; less.setAttribute('aria-label', `Less ${s.name}`); more.setAttribute('aria-label', `More ${s.name}`); dots.setAttribute('aria-label', `${n} of ${POINTS.most}`);
      return el('div', 'stat', el('div', '', el('b', '', s.name), small(EFFECT[id](kit.stats))), less, dots, more);
    }));
    $('kitready').replaceChildren(...opsOf(side).map((o) => { const b = this.button('ready', o.id, null, o.name); b.title = o.role; return b; }));
  }
  /** What the gun can do; with an option under the mouse, what it would do then. */
  bars(maybe) {
    const { kit, page } = this, box = $('kitbars'); if (page === 'ability' || PAGES[page].paint) { box.replaceChildren(); return; }
    const arm = page === 'arm', numbers = (k) => tune(arm ? k.arm : k.gun, arm ? null : this.parts(k), k.stats), a = numbers(kit), b = maybe && PAGES[page].of[maybe] ? numbers({ ...kit, [page]: maybe }) : a;
    box.replaceChildren(...Object.entries(BARS).map(([name, f]) => { const x = f(a) * 100, y = f(b) * 100, now = el('i', 'now'), dif = el('i', y > x ? 'up' : 'down'); now.style.width = Math.min(x, y) + '%'; dif.style.left = Math.min(x, y) + '%'; dif.style.width = Math.abs(x - y) + '%'; return el('div', '', el('span', '', name), el('div', 'track', now, dif)); }));
  }
  /** The three loadouts as cards, for just before a round. */
  cards(side) {
    return this.opts.kits[side].map((k, n) => { const on = n === this.opts.slot[side], b = el('button', on ? 'on' : '', this.picture(this.gun('gun', this.career.has(k.skin) ? k.skin : 'factory', k), 260, 96), el('b', '', k.name), el('small', '', `${GUNS[k.gun].name}, ${GUNS[k.arm].name}`), el('em', '', `${ABILITIES[k.ability].name} × ${ABILITIES[k.ability].count}`), el('p', '', ABILITIES[k.ability].tip)); b.dataset.card = n; b.setAttribute('aria-pressed', on); return b; });
  }
}
