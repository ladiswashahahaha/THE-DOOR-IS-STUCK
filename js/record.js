// The screens for what career.js keeps: your rank, your numbers, what you still have to do for a finish, and what a match gave you.
import { STEPS, XP, levelOf, rankOf, towards } from './career.js';
import { MAPS } from './map.js';
import { GUNS } from './ops.js';
import { SKINS } from './skins.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const many = (n) => Math.round(n).toLocaleString('en-GB'), share = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–'), calm = matchMedia('(prefers-reduced-motion: reduce)');

const up = (y) => `<path d="M4 ${y + 7} 20 ${y} 36 ${y + 7}v5L20 ${y + 5} 4 ${y + 12}z"/>`, rocker = (y) => `<path d="M4 ${y}q16 9 32 0v4.4q-16 9-32 0z"/>`, bar = (x) => `<path d="M${x} 6h6v24h-6z"/>`;
const star = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, k) => { const a = (k * Math.PI) / 5 - Math.PI / 2, q = k % 2 ? r * 0.42 : r; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L')}z"/>`;
const SIGNS = ['<path d="M6 16h28v5H6z"/>', up(11), up(6) + up(15), up(2) + up(10) + up(18), up(1) + up(8) + up(15) + rocker(29), up(0) + up(6) + up(12) + rocker(25) + rocker(31), up(0) + up(6) + rocker(26) + rocker(32) + star(20, 20, 5.5), bar(17), bar(10) + bar(24), '<path d="M20 2 33 18 20 34 7 18z"/>', star(20, 18, 17), star(9, 24, 9) + star(20, 9, 9) + star(31, 24, 9)];
/** The sign of a rank, with a mark below it for every step in it. */
export function badge(level) {
  const { rank, step, name } = rankOf(level), e = el('span', 'badge'), marks = Array.from({ length: STEPS }, (_, k) => `<path class="${k < step ? 'got' : 'not'}" d="M${8.5 + k * 8.5} 40h6v3h-6z"/>`).join('');
  e.innerHTML = `<svg viewBox="0 0 40 44" role="img" aria-label="${name}">${SIGNS[rank]}${marks}</svg>`; return e;
}
const track = (k) => { const i = el('i'), d = el('div', 'xpbar', i); i.style.width = `${Math.max(0, Math.min(1, k)) * 100}%`; return d; };

export class RecordScreen {
  /** picture(id): a canvas with a gun in that finish. */
  constructor(career, picture) { Object.assign(this, { career, picture, run: 0 }); }
  /** On the title: the rank next to the button. */
  title() { const l = levelOf(this.career.record.xp), b = document.querySelector('#title [data-go=record]'); b.replaceChildren('Service record ', badge(l.level), el('small', '', l.name)); }
  open() {
    const r = this.career.record, l = levelOf(r.xp), row = (name, ...v) => el('tr', '', el('td', '', name), ...v.map((x) => el('td', '', x))), head = (...v) => el('thead', '', el('tr', '', ...v.map((x) => el('th', '', x)))), hours = Math.floor(r.seconds / 3600), minutes = Math.floor((r.seconds % 3600) / 60);
    $('recrank').replaceChildren(badge(l.level), el('div', '', el('h2', '', l.name), track(l.need ? l.into / l.need : 1), el('p', 'small', l.need ? `${many(l.need - l.into)} experience to ${rankOf(l.level + 1).name}` : 'There is nothing above this.')));
    const tiles = [['Matches won', `${many(r.wins)} of ${many(r.matches)}`], ['Rounds won', share(r.roundWins, r.rounds)], ['Taken out', many(r.kills)], ['For every time you went down', r.deaths ? (r.kills / r.deaths).toFixed(2) : many(r.kills)], ['Shots to the head', share(r.heads, r.kills)], ['Shots that hit', share(r.hits, r.shots)], ['Best round', many(r.bestRound)], ['Matches won in a row', many(r.bestStreak)], ['Farthest shot', `${r.farthest} m`], ['Teammates patched up', many(r.revives)], ['Alarms left', many(r.plants)], ['Batteries taken out', many(r.defuses)], ['Rounds won attacking', share(r.taken, r.attacked)], ['Rounds won defending', share(r.held, r.defended)], ['Drones shot down', many(r.drones)], ['Time in rounds', hours ? `${hours} h ${minutes} min` : `${minutes} min`]];
    $('rectiles').replaceChildren(...tiles.map(([name, v]) => el('div', '', el('b', '', v), el('span', '', name))));
    const guns = Object.entries(r.guns).filter(([id]) => GUNS[id]).sort(([, a], [, b]) => b.kills - a.kills || b.shots - a.shots), maps = MAPS.filter((m) => r.maps[m.id]);
    $('recguns').replaceChildren(...(guns.length ? [el('table', '', head('Gun', 'Taken out', 'To the head', 'Shots that hit'), el('tbody', '', ...guns.map(([id, g]) => row(GUNS[id].name, many(g.kills), share(g.heads, g.kills), share(g.hits, g.shots)))))] : [el('p', 'small', 'Play a round and your guns show up here.')]));
    $('recmaps').replaceChildren(...(maps.length ? [el('table', '', head('Building', 'Rounds', 'Won'), el('tbody', '', ...maps.map((m) => row(m.name, many(r.maps[m.id].rounds), share(r.maps[m.id].won, r.maps[m.id].rounds)))))] : []));
    // what is nearest comes first
    const next = Object.keys(SKINS).map((id) => ({ id, ...towards(id, r) })).filter((t) => !t.done).sort((a, b) => b.have / b.n - a.have / a.n || a.n - b.n).slice(0, 6), have = Object.keys(SKINS).filter((id) => this.career.has(id)).length;
    $('recnexthead').textContent = `Gun finishes: ${have} of ${Object.keys(SKINS).length}`; $('recnext').replaceChildren(...next.map((t) => el('div', '', this.picture(t.id), el('b', '', SKINS[t.id].name), el('span', '', t.say), SKINS[t.id].need.level ? null : track(t.have / t.n), SKINS[t.id].need.level ? null : el('small', '', `${many(t.have)} of ${many(t.n)}`))));
  }
  /** After a match: what it was worth. */
  results() {
    const { game } = this.career, box = $('overxp'), gained = game.after - game.before, was = levelOf(game.before), now = levelOf(game.after), turn = ++this.run; box.hidden = gained <= 0; if (box.hidden) return;
    const mark = el('div', 'mark'), name = el('b'), fill = el('i'), bar = el('div', 'xpbar', fill), say = el('small'), at = (xp) => { const l = levelOf(xp); if (mark.dataset.level !== String(l.level)) { mark.dataset.level = l.level; mark.replaceChildren(badge(l.level)); name.textContent = l.name; } fill.style.width = `${(l.need ? l.into / l.need : 1) * 100}%`; say.textContent = l.need ? `${many(l.need - l.into)} to ${rankOf(l.level + 1).name}` : 'Highest rank'; };
    const lines = Object.entries(XP).filter(([k]) => game.sums[k]).map(([k, [, text]]) => el('li', '', el('span', '', text), el('span', '', k === 'wins' ? '' : `× ${game.sums[k].n}`), el('b', '', `+${many(game.sums[k].xp)}`)));
    box.replaceChildren(el('div', 'rank', mark, el('div', '', name, bar, say), el('strong', '', `+${many(gained)}`)), el('ul', '', ...lines), ...(now.level > was.level ? [el('p', 'raised', `Promoted to ${now.name}`)] : []), ...(game.earned.length ? [el('div', 'earned', ...game.earned.map((id) => el('div', '', this.picture(id), el('small', '', 'New finish'), el('b', '', SKINS[id].name))))] : []));
    if (calm.matches) { at(game.after); return; } at(game.before); const from = performance.now() + 900, time = 1500; // fills up after the score has landed
    const step = (t) => { if (turn !== this.run || !box.isConnected) return; const k = Math.max(0, Math.min(1, (t - from) / time)); at(game.before + gained * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
}
