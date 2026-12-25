// The screens for playing with friends: your name and the code, and the room with both teams. friends.js does the work.
import { MAPS } from './map.js';
import { tidyCode } from './net.js';
import { MODES } from './modes.js';
import { badge } from './record.js';
import { SKILLS } from './ops.js';
import { SKIES } from './weather.js';
import { TEAM_SIZES } from './friends.js';

const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const TEAMS = ['Team 1', 'Team 2'];

export class Rooms {
  /** opts, save: what this person has set, kept between visits. show(id): goes to a screen. */
  constructor(friends, opts, save, show) {
    Object.assign(this, { friends, opts, save, show, note: '' }); $('myname').value = opts.name ?? '';
    $('myname').addEventListener('change', () => { opts.name = $('myname').value.trim(); save(); }); $('roomcode').addEventListener('input', () => { $('roomcode').value = tidyCode($('roomcode').value); });
    $('joinform').addEventListener('submit', (e) => { e.preventDefault(); this.join(); });
    $('room').addEventListener('click', (e) => { const b = e.target.closest('button[data-r]'); if (!b) return; const { r, v, t } = b.dataset; if (r === 'team') friends.move(friends.me, +v); else if (r === 'size') friends.change('size', [+t, +v]); else friends.change(r, r === 'first' ? +v : v); if (['map', 'sky', 'mode', 'skill'].includes(r)) { (opts.room ??= {})[r] = v; save(); } if (r === 'size') { (opts.room ??= {}).size = [...friends.set.size]; save(); } });
    $('copylink').addEventListener('click', async () => { try { await navigator.clipboard.writeText(this.link); $('copylink').textContent = 'Copied'; } catch { $('copylink').textContent = "Couldn't copy"; } setTimeout(() => { $('copylink').textContent = 'Copy invite link'; }, 1600); });
    this.wait = el('p', 'small'); this.wait.id = 'waiting'; this.wait.hidden = true; $('pick').querySelector('nav').before(this.wait); this.goesOn = el('p', 'small'); $('pause').querySelector('h2').after(this.goesOn);
  }
  /** Whoever opens an invite link gets straight to the screen with the code filled in. */
  invited() { const code = tidyCode(new URLSearchParams(location.search).get('room') ?? ''); if (code.length === 5) { $('roomcode').value = code; this.note = 'Pick a name, then press Join.'; } return code.length === 5; }
  get link() { const u = new URL(location.href), meet = u.searchParams.get('meet'); u.hash = ''; u.search = ''; u.searchParams.set('room', this.friends.code); if (meet) u.searchParams.set('meet', meet); return u.href; }
  name() { this.opts.name = $('myname').value.trim(); this.save(); return this.opts.name; }
  host() { this.note = ''; const r = this.opts.room ?? {}, ok = Array.isArray(r.size) && r.size.length === 2 && r.size.every((n) => TEAM_SIZES.includes(n)); this.friends.host(this.name(), { map: MAPS.some((m) => m.id === r.map) ? r.map : 'any', sky: SKIES.some((s) => s.id === r.sky) ? r.sky : 'any', mode: Object.hasOwn(MODES, r.mode ?? '') ? r.mode : 'alarm', skill: Object.hasOwn(SKILLS, r.skill ?? '') ? r.skill : 'normal', ...(ok ? { size: [...r.size] } : {}) }); this.show('room'); }
  join() { const code = tidyCode($('roomcode').value); if (code.length < 5) { this.note = 'The code is 5 letters and numbers. Your friend sees it after pressing "Make a room".'; this.fill(); return; } this.note = ''; this.friends.join(this.name(), code); this.show('room'); }
  /** The connection is gone, or never came. */
  closed(why) { this.note = why; this.show('friends'); }

  /** Writes everything again. Call it whenever something about the room changes. */
  fill() {
    const F = this.friends; $('friendsnote').textContent = this.note; this.goesOn.hidden = !F.active; this.goesOn.textContent = F.hosting ? 'The match goes on while you are here. If you leave it, it ends for everybody and you all go back to the room.' : 'The match goes on while you are here. If you leave it, a bot takes over.';
    this.count(); if (!F.active) return; const { set, hosting } = F, busy = F.phase !== 'room', a = document.activeElement?.closest?.('#room') ? document.activeElement.dataset : null;
    $('roomhead').textContent = F.open ? 'Your room' : hosting ? 'Making a room' : 'Joining'; $('roomcodeis').textContent = F.open ? F.code : ''; $('copylink').hidden = !F.open;
    $('roomsay').textContent = !F.open ? (hosting ? 'One moment.' : F.again > 1 ? `Looking for a way to the room. Try ${F.again} of 3.` : 'Looking for the room.') : busy && !hosting ? 'A round is going on. You get in at the next one.' : hosting ? 'Send your friends the link or the code. Bots take every free place.' : 'The host starts the match.';
    $('roomteams').hidden = $('roomset').hidden = !F.open; if (!F.open || !set) { $('startroom').hidden = true; return; }
    const pick = (r, list, now, off = () => false, extra = {}) => { const d = el('div', 'pick'); for (const [v, text] of list) { const b = el('button', v === now ? 'on' : '', text); Object.assign(b.dataset, { r, v, ...extra }); b.disabled = off(v); b.setAttribute('aria-pressed', v === now); d.append(b); } return d; }, row = (text, what) => { const d = el('div', 'row'); d.append(el('span', '', text), what); return d; };
    $('roomteams').replaceChildren(...[0, 1].map((t) => {
      const d = el('div', 'crew'), list = el('ol'), crew = F.crew(t), n = set.size[t], h = el('h3', '', TEAMS[t]); h.append(el('small', '', set.first === t ? 'attack first' : 'defend first'));
      for (const p of crew) { const li = el('li', p.id === F.me ? 'you' : '', p.name); li.prepend(badge(p.level)); const tags = [p.id === F.me && 'you', p.id === 0 && 'host'].filter(Boolean).join(', '); if (tags) li.append(el('small', '', tags)); list.append(li); } for (let k = crew.length; k < n; k++) list.append(el('li', 'bot', 'Bot'));
      d.append(h, list); if (hosting) d.append(pick('size', TEAM_SIZES.map((k) => [k, String(k)]), n, (k) => busy || k < crew.length, { t })); if (F.you?.team !== t) { const b = el('button', '', crew.length < n ? `Go to ${TEAMS[t]}` : `${TEAMS[t]} is full`); Object.assign(b.dataset, { r: 'team', v: t }); b.disabled = busy || crew.length >= n; d.append(b); } return d;
    }));
    const about = (k) => el('p', 'small', k); if (hosting) $('roomset').replaceChildren(row('Building', pick('map', [['any', 'Any'], ...MAPS.map((m) => [m.id, m.name])], set.map, () => busy)), row('Outside', pick('sky', [['any', 'Any'], ...SKIES.map((s) => [s.id, s.name])], set.sky, () => busy)), row('Mode', pick('mode', Object.entries(MODES).map(([k, s]) => [k, s.name]), set.mode, () => busy)), about(MODES[set.mode].about), row('Bots', pick('skill', Object.entries(SKILLS).map(([k, s]) => [k, s.name]), set.skill, () => busy)), about(SKILLS[set.skill].about), row('Attack first', pick('first', TEAMS.map((n, t) => [t, n]), set.first, () => busy)), about('First to 3 rounds. The teams swap jobs every round. If you close this page, the room closes for everybody.'));
    else $('roomset').replaceChildren(about(`${MAPS.find((m) => m.id === set.map)?.name ?? 'Any building'}, ${SKIES.find((s) => s.id === set.sky)?.name.toLowerCase() ?? 'any weather'}, ${MODES[set.mode]?.name ?? ''}, bots: ${SKILLS[set.skill]?.name ?? ''}. First to 3 rounds. The teams swap jobs every round.`));
    if (hosting && F.odd) $('roomset').append(about(`${F.odd} may have another version of the game. If something looks wrong, both reload the page.`)); $('startroom').hidden = !hosting; $('startroom').disabled = busy;
    if (a?.r) [...$('room').querySelectorAll('button[data-r]')].find((b) => b.dataset.r === a.r && b.dataset.v === a.v && b.dataset.t === a.t)?.focus(); // stay on the same button
  }
  /** Before a round: who isn't ready, and how long that may take. */
  count() {
    const F = this.friends, on = F.active && F.phase === 'pick', go = $('pick').querySelector('[data-go=begin]'); this.word ??= go.textContent; const word = !on ? this.word : F.sure ? 'Ready. Press to change' : 'Ready'; if (go.textContent !== word) go.textContent = word; this.wait.hidden = !on; if (!on) return;
    const s = Math.max(0, Math.ceil(F.left)), text = `Starts in ${s} s, or when everybody is ready. Waiting for ${(F.names ?? []).join(', ') || 'nobody'}.`; if (this.wait.textContent !== text) this.wait.textContent = text;
  }
}
