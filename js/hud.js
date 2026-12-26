// The writing on the screen during a match.
import { satchelOf } from './traps.js';
import * as THREE from 'three';
import { ABILITIES, RULES, TEAM_NAMES } from './ops.js';
import { placeName } from './map.js';
import { bent } from './post.js';
import { lies } from './bleed.js';
import { goalBar, goalMarks, numbers } from './modes.js';
import { knock } from './flair.js';
import { play } from './sound.js';
import { SHIELD } from './match.js';
import { ORDERS } from './orders.js';

const $ = (id) => document.getElementById(id), set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const el = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d; };
export class Hud {
  constructor(camera) { this.camera = camera; this.v = new THREE.Vector3(); this.hitTime = 0; this.harmTime = 0; this.noteTime = 0; this.labels = new Map(); this.fish = 1; }
  start(match) { this.match = match; this.was = {}; this.standing = null; $('feed').replaceChildren(); $('marks').replaceChildren(); this.labels.clear(); this.pips = ''; $('mine').hidden = $('theirs').hidden = !!match.range; this.noteTime = 0; $('note').style.opacity = 0; this.kill = null; $('kill').hidden = true; }
  note(text, time = 2, good = false) { set($('note'), text); $('note').className = good ? 'good' : ''; $('note').style.opacity = 1; this.noteTime = time; }
  harm(from, me) { if (from) { this.harmFrom = from; this.harmTime = 1.2; } void me; }
  fell(e) {
    const row = document.createElement('div'), side = (f) => (f.team === 'civil' ? '' : f.team === this.match.side ? 'us' : 'them'), span = (c, t, tag = 'span') => { const s = document.createElement(tag); if (c) s.className = c; s.textContent = t; row.append(s); };
    if (e.f === this.match.player) row.className = 'lost'; else if (e.by && e.by === this.match.player) row.className = 'won'; if (e.by && e.by !== e.f) span(side(e.by), e.by.name); span('', `${e.how ?? ''}${e.head ? ', head' : ''}`, 'small'); span(side(e.f), e.f.name); $('feed').append(row); setTimeout(() => row.remove(), 6500); while ($('feed').children.length > 5) $('feed').firstChild.remove();
  }
  /** The shot that finished somebody: a mark where it hit, only for that. */
  killed(at) { const d = this.dead ??= $('kill'); this.kill = { x: at.x, y: at.y, z: at.z, t: 0 }; d.hidden = false; }
  killing(dt) {
    const k = this.kill, d = this.dead; if (!k) return; k.t += dt; if (k.t > 1.1) { d.hidden = true; this.kill = null; return; } const v = bent(this.v.set(k.x, k.y, k.z).project(this.camera), this.camera, this.fish), back = v.z > 1 || v.x !== v.x, W = innerWidth, H = innerHeight;
    const x = Math.max(70, Math.min(W - 70, back ? W / 2 : (v.x * 0.5 + 0.5) * W)), y = Math.max(90, Math.min(H - 120, back ? H * 0.6 : (0.5 - v.y * 0.5) * H)), big = 1 + 0.9 * Math.exp(-k.t * 16); d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${big})`; d.style.opacity = Math.min(1, (1.1 - k.t) / 0.35);
  }
  /** Where the score, the health and the bullets are, so that no label ends up on top of them. Measured when the screen changes, and twice a second because the corners grow and shrink with what is in them. */
  room() {
    const key = `${innerWidth} ${innerHeight} ${$('dial').hidden} ${$('phase').textContent === ''}`; if (key === this.roomFor && performance.now() < this.stale) return this.edges; const box = (id) => $(id).getBoundingClientRect(), top = box('top'), dial = box('dial'), l = box('left'), r = box('right'); if (!top.width) return this.edges ?? { x0: 0, x1: 0, roof: 110, floor: innerHeight - 130, l: 0, r: innerWidth };
    this.roomFor = key; this.stale = performance.now() + 500; return (this.edges = { x0: Math.min(top.left, dial.width ? dial.left : top.left) - 55, x1: Math.max(top.right, dial.right) + 55, roof: Math.max(top.bottom, dial.bottom) + 40, floor: Math.min(l.height ? l.top : innerHeight, r.height ? r.top : innerHeight) - 40, l: l.right + 55, r: (r.width ? r.left : innerWidth) - 55 });
  }
  /** Puts a label where something is in the world. */
  mark(key, cls, text, x, y, z, now) {
    const v = bent(this.v.set(x, y, z).project(this.camera), this.camera, this.fish); let d = this.labels.get(key); if (!d) { d = el(cls, text); $('marks').append(d); this.labels.set(key, d); } d.seen = now; set(d, text);
    const behind = v.z > 1, W = innerWidth, H = innerHeight; let sx = (v.x * (behind ? -1 : 1) * 0.5 + 0.5) * W, sy = behind ? H * 0.86 : (-v.y * 0.5 + 0.5) * H; if (sx !== sx || (cls !== 'goal' && (behind || sx < 0 || sx > W))) { d.hidden = true; return; } d.hidden = false; sx = Math.max(60, Math.min(W - 60, sx)); if (behind) sx = sx < W / 2 ? 60 : W - 60; const e = this.room(), roof = sx > e.x0 && sx < e.x1 ? e.roof : 110, floor = sx < e.l || sx > e.r ? Math.min(H - 130, e.floor) : H - 130; sy = Math.max(roof, Math.min(floor, sy)); if (cls === 'goal') { let up = -1; if (Math.abs(sx - W / 2) > W * 0.3) sy = Math.min(sy, H * 0.72); while (this.taken.some((t) => t.goal && Math.abs(t.x - sx) < 110 && Math.abs(t.y - sy) < 58)) { if (sy - 60 < roof) up = 1; sy += up * 60; } this.taken.push({ x: sx, y: sy, goal: true }); } d.style.left = sx + 'px'; d.style.top = sy + 'px'; if (cls === 'mate') { if (this.taken.some((t) => Math.abs(t.x - sx) < 56 && Math.abs(t.y - sy) < 18)) { d.hidden = true; return; } this.taken.push({ x: sx, y: sy }); } const near = Math.hypot(sx - W / 2, sy - H / 2); d.style.opacity = near < 70 ? (cls === 'ping' || cls.startsWith('spot') ? 0.9 : 0.25) : '';
  }
  /** drone: the one you are driving, if you are. breath: you are holding it. */
  draw(dt, me, watched, keys, { drone = null, breath = false } = {}) {
    const m = this.match, f = drone ?? watched ?? me, now = (this.now = (this.now ?? 0) + 1); if (!f) return; this.taken = [];
    const c = Math.max(0, m.phase === 'end' ? 0 : m.clock); set($('time'), m.range ? m.clockText : m.phase === 'action' && m.clock <= 0 ? '0:00' : `${Math.floor(Math.ceil(c) / 60)}:${String(Math.ceil(c) % 60).padStart(2, '0')}`); $('clock').className = m.phase === 'action' && c < 20 ? 'late' : ''; this.ticking(m, Math.ceil(c)); set($('phase'), m.phaseText ?? (m.phase === 'prep' ? 'Get ready' : m.phase === 'action' ? (m.device ? 'Chirping' : m.goal?.points ? `First to ${m.goal.to}` : TEAM_NAMES[m.side]) : ''));
    const mine = m.team(m.side), theirs = m.team(m.other(m.side)), key = [...mine, ...theirs].map((o) => (o.bleeding ? 2 : +o.alive)).join('') + numbers(m); if (key !== this.pips) { this.pips = key; for (const [id, l, s] of [['mine', mine, numbers(m)[0]], ['theirs', theirs, numbers(m)[1]]]) { const n = document.createElement('strong'); n.textContent = m.mission ? '' : s; const pips = l.map((o) => { const i = document.createElement('i'); i.className = o.alive ? '' : o.bleeding ? 'down' : 'out'; if (this.standing?.get(o) && !o.alive) i.className += ' hit'; return i; }); $(id).replaceChildren(...(id === 'mine' ? [n, ...pips] : [...pips, n])); } this.standing = new Map([...mine, ...theirs].map((o) => [o, o.alive])); }
    const d8 = new Date(), two = (n) => String(n).padStart(2, '0'); set($('stamp'), `${d8.getFullYear()}-${two(d8.getMonth() + 1)}-${two(d8.getDate())} ${two({ dusk: 20, dawn: 5 }[m.sky.id] ?? d8.getHours())}:${two(d8.getMinutes())}:${two(d8.getSeconds())}`); set($('unit'), drone ? 'DRONE' : `BODYCAM ${(watched ?? me).id + 1}  ${(watched ?? me).name.toUpperCase()}`);
    $('hud').className = drone ? 'flying' : !watched && !me.alive ? 'gone' : ''; $('drone').hidden = !drone; if (drone) set($('dronetext'), !drone.alive ? 'Signal lost. The next drone is on its way.' : `${placeName(drone.x, drone.z, drone.y)}. ${keys.fire} to mark a defender.`);
    set($('place'), placeName(f.x, f.z, f.y)); if (!drone) this.body(me, watched, keys, breath && !watched, dt); else for (const id of ['harm']) $(id).style.opacity = 0;
    if (drone) { $('cross').style.opacity = drone.alive ? 0.7 : 0; $('cross').style.transform = ''; const [a, b, l, r] = $('cross').children; a.style.top = '-15px'; b.style.top = '8px'; l.style.left = '-15px'; r.style.left = '8px'; }
    this.killing(dt); if (this.noteTime > 0 && (this.noteTime -= dt) <= 0) $('note').style.opacity = 0;
    const dl = $('dial'), v = m.device, bar = m.range && !m.mission ? m.bar : goalBar(m); dl.hidden = !v && !bar; if (bar) { set(dl.firstElementChild, bar.text); dl.lastElementChild.hidden = bar.k === null; dl.lastElementChild.firstElementChild.style.width = (bar.k ?? 0) * 100 + '%'; } if (v) { dl.lastElementChild.hidden = false; set(dl.firstElementChild, `Smoke alarm at ${v.site.id}, ${v.site.name}`); dl.lastElementChild.firstElementChild.style.width = Math.max(0, m.clock / RULES.fuse) * 100 + '%'; }
    this.task(m, me, keys, dt); const marks = m.marks ?? (m.goal ? goalMarks(m) : null); if (marks) for (const q of marks) { const up = q.floor - f.y; this.mark(q.key, 'goal', `${Math.round(Math.hypot(q.x - f.x, q.z - f.z))} m${up > 1.6 ? ', upstairs' : up < -1.6 ? ', downstairs' : ''}`, q.x, q.y, q.z, now); this.labels.get(q.key).dataset.site = q.letter; } else for (const s of m.sites) if (!v || v.site === s) { const p = v ?? s, up = p.y - f.y, floor = up > 1.6 ? ', upstairs' : up < -1.6 ? ', downstairs' : ''; this.mark('site' + s.id, 'goal', `${Math.round(Math.hypot(p.x - f.x, p.z - f.z))} m${floor}`, p.x, p.y + (v ? 0.5 : 1.95), p.z, now); this.labels.get('site' + s.id).dataset.site = s.id; } for (const o of mine) if (o !== f && o.alive) this.mark(o, 'mate', o.order ? `${o.name}, ${this.doing(o, m)}` : o.name, o.x, o.eye.y + 0.36, o.z, now); else if (o !== f && o.bleeding) { const p = lies(o), b = o.bleeding; if (f === me && Math.hypot(p.x - f.x, p.z - f.z) < 1.7) continue; this.mark(b, 'down', b.healer ? `${o.name} is being patched up` : `${o.name} is down, ${Math.ceil(b.time - b.t)} s`, p.x, p.y + 0.55, p.z, now); } for (const q of m.pings) if (q.team === m.side) { if (q.f) this.mark(q, 'ping', q.f.alive ? 'Seen here' : '', q.x, q.y + 0.55, q.z, now); else this.mark(q, q.icon ? `spot ${q.icon}` : 'spot', [q.by === m.player?.id ? '' : m.fighters[q.by]?.name, q.what, `${Math.round(Math.hypot(q.x - f.x, q.z - f.z))} m`].filter(Boolean).join(', '), q.x, q.y, q.z, now); }
    for (const [key2, d] of this.labels) if (d.seen !== now) { d.remove(); this.labels.delete(key2); }
    const wa = $('watching'); wa.hidden = !watched || !!drone; if (watched) { const t = watched.name; if (wa.dataset.t !== t + keys.fire) { wa.dataset.t = t + keys.fire; const sm = document.createElement('small'); sm.textContent = `You are out. ${keys.fire} for the next one.`; wa.replaceChildren(`Watching ${t}`, sm); } }
  }
  /** A mission: what to do now, and the extras for a while at the start, whenever one changes, and next to the score. */
  task(m, me, keys, dt) {
    const box = $('task'); box.hidden = !m.mission || m.phase === 'end' || (!me.alive && !me.bleeding); if (box.hidden) return; const say = m.todo ?? '', p = box.firstElementChild, w = this.was;
    const text = say.replace(/\{(\w+)\}/g, (all, k) => `\u0001${keys[k] ?? k}\u0001`); if (w.todo !== text) { const old = w.todo; w.todo = text; p.replaceChildren(...text.split('\u0001').map((t, k) => { if (!(k % 2)) return t; const kb = document.createElement('kbd'); kb.textContent = t; return kb; })); if (old !== undefined && m.lesson) { knock(p, { transform: 'translateX(-26px)', filter: 'brightness(2)' }, 320); play('spotted', null, 0.5); } }
    const list = m.extras(), key = JSON.stringify(list); if (w.extras !== key) { w.extras = key; this.extraTime = m.phase === 'prep' ? 0 : 6; box.lastElementChild.replaceChildren(...list.map((x) => { const li = document.createElement('li'); li.className = x.state === 'done' ? 'got' : x.state; li.append(document.createElement('i'), x.say); return li; })); }
    if (w.phase0 !== m.phase) { w.phase0 = m.phase; this.extraTime = 9; } this.extraTime -= dt; box.lastElementChild.hidden = !(m.phase === 'prep' || this.extraTime > 0 || !$('board').hidden);
  }
  /** What somebody was told to do. */
  doing(o, m) { const by = m.fighters[o.order.by]; return o.order.kind === 'follow' ? (by === m.player ? 'with you' : `with ${by?.name}`) : o.order.kind === 'hold' ? 'holding' : 'breaching'; }
  /** The orders and their buttons, for as long as the button for marks is held. */
  orders(names) {
    const key = names ? Object.values(names).join() : ''; if (key === this.shown) return; this.shown = key; $('orders').hidden = !names; if (!names) return;
    $('orders').replaceChildren(...Object.entries(ORDERS).map(([k, text]) => { const p = document.createElement('p'), b = document.createElement('kbd'); b.textContent = names[k]; p.append(b, text); return p; }));
  }
  /** The clock knocks when the round starts, and with every one of the last ten seconds. */
  ticking(m, left) {
    const w = this.was; if (w.phase !== m.phase) { if (w.phase) knock($('clock'), { transform: 'scale(1.7)' }, 420); w.phase = m.phase; }
    if (w.left !== left) { if (m.phase !== 'end' && left > 0 && left <= 10) { knock($('time'), { transform: 'scale(1.35)' }, 300); if (!m.device) play('ui', null, 0.8); } w.left = left; }
  }
  /** Health and bullets jump when they change, as long as it is still the same person and the same gun. */
  jumping(f, g) {
    const w = this.was, same = w.f === f; if (same && f.hp < w.hp - 0.5) knock($('health'), { transform: `translateX(${Math.min(22, 6 + (w.hp - f.hp) / 3)}px)`, filter: 'brightness(2)' }, 340);
    if (same && w.g === g && g.ammo !== w.ammo) knock($('ammo').firstElementChild, { transform: g.ammo < w.ammo ? 'translateY(-5px)' : 'scale(1.3)' }, g.ammo < w.ammo ? 90 : 260); if (same && w.gadgets > f.gadgets) knock($('gadget'), { transform: 'translateX(-14px)' }); Object.assign(w, { f, g, hp: f.hp, ammo: g.ammo, gadgets: f.gadgets });
  }
  /** Everything about the person whose camera this is. */
  body(me, watched, keys, breath, dt) {
    const m = this.match, f = watched ?? me, h = $('health'); set(h.firstElementChild, String(Math.ceil(f.hp))); for (const b of h.lastElementChild.children) b.style.width = Math.max(0, f.hp / f.max) * 100 + '%'; h.className = f.hp <= f.max * 0.35 ? 'low' : '';
    const g = f.guns[f.gun], s = f.stats; set($('ammo').firstElementChild, String(g.ammo)); set($('ammo').lastElementChild, String(g.spare)); $('ammo').className = $('mag').className = g.ammo <= s.clip * 0.25 ? 'low' : ''; $('mag').style.setProperty('--clip', s.clip); $('mag').firstElementChild.style.width = Math.min(1, g.ammo / s.clip) * 100 + '%'; this.jumping(f, g); set($('gun'), f.reload > 0 ? 'Reloading' : s.name); set($('stance'), breath ? 'Holding breath' : f.rope ? 'On the rope' : f.flat > 0.5 ? 'Prone' : f.low > 0.5 ? 'Crouched' : f.input.quiet && !f.running ? 'Quiet' : ''); set($('gadget'), f.gadget === 'shield' && f.gadgets ? `${ABILITIES.shield.name} ${Math.ceil((f.plate / SHIELD.holds) * 100)}%` : satchelOf(m, f) && f === m.player ? `${ABILITIES.satchel.name}. ${keys.gadget ?? ''} to set it off` : `${ABILITIES[f.gadget].name} × ${f.gadgets}`); $('gadget').className = f.gadgets || satchelOf(m, f) ? '' : 'none';
    $('cross').style.opacity = 0; // no crosshair, and a mark only for a kill: you have the gun to look at
    this.harmTime -= dt; $('harm').style.opacity = this.harmTime > 0 ? Math.min(1, this.harmTime) : 0; if (this.harmFrom && this.harmTime > 0) { const a = Math.atan2(-(this.harmFrom.x - f.x), -(this.harmFrom.z - f.z)); $('harm').style.transform = `rotate(${f.yaw - a}rad)`; }
    // what the use button does
    const p = $('prompt'), offer = !watched && me?.alive && !me.busy && m.phase !== 'end' ? m.offer(me) : null; let text = offer?.text ?? '', k = keys.use; if (me?.kick) text = ''; else if (!watched && me?.rope) { const r = me.rope; if (m.climbIn(me)) { text = r.over && me.y > r.hi - 0.4 ? 'Climb up' : 'Climb in'; k = keys.vault; } else if (r.t < 3.5) { text = 'Up and down'; k = keys.climb; } else if (me.y - r.lo < 1.7) text = 'Let go'; } else if (!text && !watched && me?.alive && !me.busy && m.phase === 'action') { const e = me.eye, d = me.look(), hit = m.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 1.4); const over = m.boardsAt(me, 1.35); if (over && !me.flat && !(hit && hit.t < over.t - 0.1)) { text = `Break the boards. ${over.o.boards.kicks} to go`; k = keys.melee; } else if (hit?.wall?.kind === 'door' && !me.flat) { text = `Kick it. ${hit.wall.kicks} to go`; k = keys.melee; } else if (!me.flat && m.world.vaultSpot(me.x, me.z, -Math.sin(me.yaw), -Math.cos(me.yaw), me.y)) { text = 'Climb over'; k = keys.vault; } }
    const pk = text ? k + text + keys.melee : ''; if (pk !== this.prompt) { this.prompt = pk; if (!text) p.replaceChildren(); else { const kb = document.createElement('kbd'); kb.textContent = k; p.replaceChildren(kb, text + (offer ? ' (hold)' : '') + (offer?.kind === 'revive' ? `, or ${keys.melee} to drag them` : '')); } }
    const b = f.busy, w = $('work'); w.hidden = !b; if (b) { set(w.firstElementChild, { course: 'On your marks', plant: 'Leaving the smoke alarm', free: 'Cutting the hostage loose', lead: 'Taking the hostage along', stay: 'Telling the hostage to wait', defuse: 'Taking the battery out', rope: 'Hooking the rope on', seal: 'Bolting steel to the wall', board: 'Nailing boards up', unboard: 'Taking the boards down', charge: 'Placing the charge', mic: 'Listening', firstaid: 'Patching up', revive: `Patching ${b.mate?.name} up`, drag: `Dragging ${b.mate?.name}. ${keys.melee} to let go`, ram: 'Swinging', cutter: 'Cutting through', spreader: 'Pumping it open', snake: b.t > 1.5 ? `Looking through. ${keys.gadget ?? ''} to stop` : 'Feeding the camera in', wedge: 'Wedging the door', extinguisher: 'Pulling the pin', spikes: 'Scattering caltrops', wire: 'Rolling out the wire', satchel: 'Setting it off', mantlet: 'Putting the screen up', floodlight: 'Setting up the floodlight', camera: 'Setting up the camera', tripwire: 'Setting the tripwire' }[b.kind] ?? ''); w.lastElementChild.firstElementChild.style.width = Math.min(100, (b.t / b.time) * 100) + '%'; }
  }
  board(show) {
    const b = $('board'); b.hidden = !show; if (!show || !this.match.fighters) return; const m = this.match;
    b.replaceChildren(...[m.side, m.other(m.side)].map((t) => { const d = document.createElement('div'), h = document.createElement('h3'); h.textContent = TEAM_NAMES[t]; d.append(h, ...m.team(t).map((f) => { const p = document.createElement('p'), a = document.createElement('span'), c = document.createElement('span'); a.textContent = `${f.name}, ${ABILITIES[f.gadget].name}`; c.textContent = f.kills; p.className = (f.alive ? '' : 'out ') + (f === m.player ? 'you' : ''); p.append(a, c); return p; })); return d; }));
  }
}
export { RULES };
