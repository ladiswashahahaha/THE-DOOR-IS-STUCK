// The screens for the solo missions: the list, the briefing, and what a mission was worth. The missions are in missions.js.
import { MISSIONS, extrasOf, isOpen, missionOf, nextOf, starsIn, starsOf } from './missions.js';
import { TEAM_NAMES } from './ops.js';
import { picture } from './flair.js';
import { MAPS } from './map.js';
import { skyOf } from './weather.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
const shot = (d) => picture(d.map), where = (d) => (d.map === 'range' ? 'The Range' : MAPS.find((m) => m.id === d.map).name);
/** Filled and empty stars. */
export function stars(have, of) { const s = el('span', 'stars'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${have} of ${of} stars`); s.append(...Array.from({ length: of }, (_, k) => el('i', k < have ? 'got' : ''))); return s; }

export class MissionScreen {
  /** done: what has been finished, as missions.js keeps it. */
  constructor(done) { Object.assign(this, { done, on: null }); $('missionlist').addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (b) this.pick(b.dataset.m); }); }
  /** On the title: how many there are to get. */
  title() { const b = document.querySelector('#title [data-go=missions]'), have = MISSIONS.reduce((n, d) => n + starsOf(this.done, d.id), 0), of = MISSIONS.reduce((n, d) => n + starsIn(d), 0); b.replaceChildren('Missions ', el('small', '', have ? `${have} of ${of} stars` : 'New here? Start with these')); }
  open(id = null) { this.on = id ?? (this.on && isOpen(this.done, this.on) ? this.on : (nextOf(this.done) ?? MISSIONS[0]).id); this.draw(); }
  pick(id) { this.on = id; this.draw(); $('missionlist').querySelector(`[data-m="${id}"]`)?.focus(); }
  get open_() { return isOpen(this.done, this.on); }
  draw() {
    const { done } = this, parts = [...new Set(MISSIONS.map((d) => d.part))];
    $('missionlist').replaceChildren(...parts.map((p) => el('div', '', el('h3', '', p), el('div', 'cards', ...MISSIONS.filter((d) => d.part === p).map((d) => {
      const open = isOpen(done, d.id), b = el('button', `${d.id === this.on ? 'on' : ''}${open ? '' : ' shut'}`), i = el('img'); i.src = shot(d); i.alt = ''; b.dataset.m = d.id; b.setAttribute('aria-pressed', d.id === this.on); b.append(i, el('b', '', d.name), open ? stars(starsOf(done, d.id), starsIn(d)) : el('small', '', 'Locked')); return b;
    })))));
    const d = missionOf(this.on), got = done[d.id] ?? [], open = this.open_; $('missions').style.setProperty('--shot', `url(${shot(d)})`);
    $('missionsay').replaceChildren(el('div', 'over', `${where(d)}, ${skyOf(d.sky).name.toLowerCase()}`), el('h3', '', d.name), el('p', 'lead', d.brief),
      el('ul', 'aims', ...['Finish the mission', ...extrasOf(d)].map((t, k) => el('li', got[k] ? 'got' : '', el('i'), t))),
      ...(open ? [] : [el('p', 'small', 'Finish more of the operations before this one to open it.')]));
    $('missiongo').disabled = !open;
  }
  /** The screen before a mission: the same one as before a round, with other words. */
  brief(m) {
    const d = m.mission; $('roundline').textContent = `${d.part}: ${where(d)}, ${m.sky.name.toLowerCase()}. ${TEAM_NAMES[d.side]}`; $('job').textContent = d.name; $('jobtext').textContent = d.brief;
    $('standing').replaceChildren(); $('jobaims').replaceChildren(el('ul', 'aims', ...extrasOf(d).map((t, k) => el('li', this.done[d.id]?.[k + 1] ? 'got' : '', el('i'), t))));
  }
  /** Afterwards. fresh: how many of the stars are new. */
  results(m, tally) {
    const d = m.mission, got = m.result, won = got[0], o = $('over'), t = Math.round(m.stats.time); o.className = won ? 'won' : 'lost'; o.style.setProperty('--shot', `url(${shot(d)})`);
    $('overtitle').textContent = won ? 'Mission done' : 'Mission failed'; $('overscore').replaceChildren(stars(got.filter(Boolean).length, got.length));
    $('overtext').textContent = `${d.name}. ${m.over.why}. ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} on the clock${tally.kills ? `, ${tally.kills} taken out` : ''}.`;
    $('overrounds').replaceChildren(...['Finish the mission', ...extrasOf(d)].map((s, k) => { const li = el('li', `aim ${got[k] ? 'won' : 'lost'}`, el('b', '', got[k] ? 'Done' : 'Missed'), el('span', '', s)); li.style.setProperty('--n', k); return li; }));
    const next = won ? nextOf(this.done, d.id) : null, b = $('nextmission'); b.hidden = !next; if (next) { b.textContent = `Next: ${next.name}`; b.dataset.m = next.id; }
  }
}
