// What makes the menus feel like something: the front door that gets kicked in, the score between rounds, the results, and
// small sounds. The look itself is in style.css. Nothing in here decides anything about a match.
import { play } from './sound.js';
import { numbers } from './modes.js';

const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
/** A short knock on one element, for things that change while you look at them. */
export function knock(e, from, ms = 260) { if (!calm.matches) e.animate([from, { transform: 'none', filter: 'none' }], { duration: ms, easing: 'cubic-bezier(.15,.9,.3,1)' }); }
export const picture = (id) => `assets/ui/${id}.webp`;
/** Squares for the rounds so far: won, lost, the one being played, and those that may still come. */
function squares(rounds, wins, now) { const n = Math.max(wins * 2 - 1, rounds.length); return el('div', 'rounds', ...Array.from({ length: n }, (_, k) => el('i', k < rounds.length ? (rounds[k].mine ? 'won' : 'lost') : k === rounds.length && now ? 'now' : ''))); }

export class Flair {
  constructor() {
    this.door = $('door'); this.rounds = []; this.match = null; this.busy = false; let last = null;
    const touch = (e) => { const b = e.target.closest?.('#menu button, #menu input'); if (b && b !== last) play('ui', null, 0.35); last = b; };
    addEventListener('pointerover', touch); addEventListener('focusin', touch);
  }
  pose(name) { this.door.className = name; }
  /** Called whenever another screen comes up. */
  screen(id) {
    document.body.dataset.screen = id; if (this.busy) return;
    if (['title', 'friends', 'room'].includes(id)) { if (this.door.className !== 'open') this.pose('open'); } else if (!['settings', 'help', 'loading', 'broken'].includes(id) && this.door.className === 'open') this.pose(id === 'setup' && !calm.matches ? 'through' : 'gone');
    else if (id === 'broken') this.pose('gone');
  }
  loading(k) { this.door.style.setProperty('--k', k); }
  /** Two kicks and it gives. inside: called while the door is still shut, to get what is behind it ready. */
  async kick(inside, loud = true) {
    if (this.kicking) return; if (this.busy) { inside(); return; } this.busy = this.kicking = true; // nothing can be pressed meanwhile
    try {
      if (calm.matches) { inside(); this.pose('gone'); return; }
      this.pose(loud ? 'shut over' : 'shut'); this.door.style.setProperty('--k', 1); await wait(loud ? 170 : 60);
      for (const k of ['a', 'b']) { this.door.classList.remove('a', 'b'); this.door.classList.add(k); if (loud) { play('boot', null, 0.8); play('strain', null, 0.5, 0.03); } await wait(k === 'a' ? 330 : 150); }
      inside(); // building the house takes a moment, and the door hides it
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (loud) play('burst', null, 0.8); this.pose(loud ? 'burst over' : 'open');
      if (loud) { await wait(720); this.pose('gone'); }
    } catch (e) { this.pose('gone'); throw e; } finally { this.busy = this.kicking = false; }
  }
  /** With friends everybody goes in at the same moment, so there is no time for kicks: the door is shut, and then it isn't. */
  burst(inside) {
    if (this.busy || calm.matches || document.hidden) { inside(); if (!this.busy) this.pose('gone'); return; } this.busy = true; this.pose('shut over');
    try { inside(); } catch (e) { this.busy = false; this.pose('gone'); throw e; }
    requestAnimationFrame(() => requestAnimationFrame(async () => { play('burst', null, 0.8); this.pose('burst over'); await wait(720); this.busy = false; this.pose('gone'); }));
  }
  /** Another match? Then count again. Online, the same match can come back as a new object. */
  follow(match) { if (this.match === match) return; if (this.rounds.length !== match.round - 1 || match.round <= 1) this.rounds = []; Object.assign(this, { match, kills: 0 }); }

  /** The new match screen: what you are about to start, in one line. */
  setup(opts, maps, skills) {
    const a = opts.side === 'attack', m = maps.find((q) => q.id === opts.map); $('setup').style.setProperty('--shot', m ? `url(${picture(m.id)})` : 'none');
    const n = (v, cls) => el('b', cls, v); $('versus').replaceChildren(n(opts.ours, 'us'), el('span', '', a ? 'attacking' : 'defending'), n(opts.theirs, 'them'), el('span', '', a ? 'defending' : 'attacking')); $('versus').setAttribute('aria-label', `${opts.ours} against ${opts.theirs}, ${(skills[opts.skill] ?? skills.normal).name} bots`);
  }
  /** Before a round. */
  brief(match, wins) {
    this.follow(match); this.kills = 0; $('pick').style.setProperty('--shot', `url(${picture(match.map.id)})`); $('pick').dataset.side = match.side;
    $('jobaims').replaceChildren(); $('standing').replaceChildren(el('b', 'us', numbers(match)[0]), el('b', 'them', numbers(match)[1]), squares(this.rounds, wins, true));
  }
  /** Somebody went down: counted for the results. */
  downed(e, match) { this.follow(match); if (match.player && e.by === match.player && e.f.team !== e.by.team && e.f.team !== 'civil') this.kills++; }
  /** A round is over. */
  finish(e, match, wins) {
    this.follow(match); this.rounds.push({ mine: e.mine, why: e.why, side: match.side, kills: this.kills }); const b = $('banner'), last = Math.max(...match.score) >= wins;
    b.className = e.mine ? 'won' : 'lost'; b.querySelector('h2').textContent = match.mission ? (e.mine ? 'Mission done' : 'Mission failed') : last ? (e.mine ? 'Match won' : 'Match lost') : e.mine ? 'Round won' : 'Round lost'; b.querySelector('p').textContent = e.why; b.querySelector('div').hidden = !!match.mission;
    b.querySelector('div').replaceChildren(el('b', `us${e.mine ? ' up' : ''}`, numbers(match)[0]), squares(this.rounds, wins, false), el('b', `them${e.mine ? '' : ' up'}`, numbers(match)[1])); b.hidden = false; play('slam', null, 0.45, 0.12);
  }
  /** The match is over. */
  results(match, tally) {
    this.follow(match); const won = match.score[0] > match.score[1], o = $('over'); o.className = won ? 'won' : 'lost'; o.style.setProperty('--shot', `url(${picture(match.map.id)})`); $('overtitle').textContent = won ? 'You win' : 'You lose';
    $('overscore').replaceChildren(el('b', 'us', numbers(match)[0]), el('b', 'them', numbers(match)[1])); $('overtext').textContent = `You took out ${tally.kills} and went down ${tally.deaths} ${tally.deaths === 1 ? 'time' : 'times'}.`;
    $('overrounds').replaceChildren(...this.rounds.map((r, k) => { const li = el('li', r.mine ? 'won' : 'lost', el('b', '', r.mine ? 'Won' : 'Lost'), el('span', '', r.side === 'attack' ? 'Attacking' : 'Defending'), el('span', 'why', r.why), el('span', 'kills', r.kills ? `You took out ${r.kills}` : '')); li.style.setProperty('--n', k); return li; }));
    play('slam', null, 0.6, 0.1);
  }
}
