// Ties it together: menus, keys, mouse and controller, the loop, and turning what happens in a match into sights and sounds.
import * as THREE from 'three';
import { View } from './view.js';
import { Match, IDLE } from './match.js';
import { RULES, SKILLS } from './ops.js';
import { MODES, foes, goalText, winsOf } from './modes.js';
import { Range } from './range.js';
import { KitScreen } from './kitscreen.js';
import { floorPlan } from './plan.js';
import { MAP, MAPS, roomAt } from './map.js';
import { SKIES } from './weather.js';
import { Hud } from './hud.js';
import { CALLS, Pad, PAD, PAUSE, buttonName, turnSpeed } from './pad.js';
import { Assist } from './assist.js';
import { Arms, Bodycam } from './bodycam.js';
import { weak } from './acts.js';
import { Ending } from './ending.js';
import { Flair, picture } from './flair.js';
import { Friends } from './friends.js';
import { Rooms } from './rooms.js';
import { Career } from './career.js';
import { RecordScreen } from './record.js';
import { isOpen, keep, play as mission, tidyStars } from './missions.js';
import { MissionScreen } from './missionscreen.js';
import { ORDERS } from './orders.js';
import { ACTIONS, Keys } from './keys.js';
import { KeyScreen } from './keyscreen.js';
import { handle, hurting, hush, listen, play, rest, setVolume, shot, snap, wake, weather, whirr } from './sound.js';

const $ = (id) => document.getElementById(id), canvas = $('view'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const saved = (() => { try { return JSON.parse(localStorage.getItem('stuck') ?? '{}'); } catch { return {}; } })();
const opts = { quality: null, sens: 1, aimsens: 0.85, fov: 84, bright: 1.25, full: 'on', volume: 0.7, crouch: 'hold', lean: 'hold', map: 'any', sky: 'any', mode: 'alarm', side: 'attack', skill: 'normal', ours: '5', theirs: '5', ...saved };
const keys = new Keys(opts.keys);
const save = () => { try { localStorage.setItem('stuck', JSON.stringify(opts)); } catch { /* private window: fine */ } };

const SHAKE = 1, cam = new Bodycam(), arms = new Arms(); let flying = null; // the drone you are driving, during the setup
let view, hud, kits, ending, match = null, screen = 'loading', back = 'title', playing = false, demo = null, watched = null, last = 0, yaw = 0, pitch = 0, slowFrames = 0, frames = 0, stairs = 0, locked = false;
const flair = new Flair(), pad = new Pad(() => navigator.getGamepads?.() ?? []), assist = new Assist(); let thumbs = false;

// what you have done so far has a place of its own, so that clearing one never costs you the other
const career = new Career({ read: () => localStorage.getItem('stuck-record'), write: (t) => localStorage.setItem('stuck-record', t) }); let record = null, missions = null;

// ---------- With friends ----------
const friends = new Friends({
  change: () => { rooms?.fill(); }, note: (text) => { if (screen === 'play') hud.note(text, 3.5);; }, closed: (why) => { home(); rooms.closed(why); rooms.fill(); }, stop: () => { home(); show('room'); rooms.fill(); },
  pick: (m) => { match = m; $('banner').hidden = true; leave(); brief(); rooms.fill(); }, begin: () => { rooms.fill(); flair.burst(enter); },
}, undefined, () => career.level); let rooms = null;
/** Out of the match and back to the menu, but not out of the room. */
function home() { leave(); career.stop(); match = null; playing = false; flying = null; whirr(null); free(); if (!demo) attract(); }
/** A hidden page isn't drawn, but the others' match has to go on: a worker keeps the time. */
let clockwork = null, ticked = 0;
function wind(on) {
  if (on === !!clockwork) return; if (!on) { clockwork.terminate(); clockwork = null; return; }
  clockwork = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' }))); ticked = performance.now();
  clockwork.onmessage = () => { const now = performance.now(), dt = Math.min(1, (now - ticked) / 1000); if (dt < 1 && !document.hidden) return; ticked = now; friends.tick(dt); if (!friends.hosting || !friends.playing) return; for (let t = 0; t < dt; t += 1 / 60) { match.step(1 / 60, idle()); friends.after(1 / 60); career.hear(match); match.events.length = 0; } turned(); };
}
/** Somebody comes back to this page after a while: what happened meanwhile is over, and shouldn't all be heard at once. */
function awake() { const me = match.player; career.hear(match); match.events.length = 0; view.people.settle(); if (!me) return; if (flying && match.phase !== 'prep') { flying = null; whirr(null); view.post.fresh = true; } if (!flying) { yaw = me.yaw; pitch = me.pitch; } cam.reset(me); arms.reset(yaw, 0); }
const idle = () => ({ ...IDLE, yaw: flying ? yaw : arms.yaw, pitch: flying ? pitch : arms.pitch, crouch: low, prone: flat });
/** Is the round over? Then on to the next one, or to the score. */
function turned() {
  if (match.phase === 'done') { if (friends.active && !friends.hosting) return; $('banner').hidden = true; nextRound(); } // the host says when
  else if (match.phase === 'over') { playing = false; free(); const tally = match.tally.you ?? { kills: 0, deaths: 0 }, solo = match.mission; $('nextmission').hidden = true; $('allmissions').hidden = !solo; if (solo) { career.grant(keep(opts.missions, solo.id, match.result)); save(); missions.results(match, tally); } else flair.results(match, tally); { const b = $('over').querySelector('[data-go=start]'); b.textContent = friends.active ? 'Back to the room' : solo ? 'Try again' : 'Play again'; b.classList.toggle('big', $('nextmission').hidden); } record.results(); show('over'); friends.risen(); if (friends.hosting) friends.finish(); }
}

// ---------- Screens ----------
function show(id) {
  screen = id; for (const s of $('menu').children) s.hidden = s.id !== id; $('menu').className = id === 'play' ? 'play' : id === 'loading' || id === 'broken' ? 'solid' : ''; $('hud').hidden = id !== 'play'; if (id !== 'play') { $('banner').hidden = true; $('board').hidden = true; }
  if (id === 'title') { record?.title(); missions?.title(); } if (id === 'record') record.open(); flair.screen(id); if (view) view.post.exposure = opts.bright * (['title', 'friends', 'room'].includes(id) ? (view.sky.look.bounce ? 1.3 : 2.3) : 1); // a dark house looks like nothing through a doorway
  if (id === 'keys') keyscreen.open(); else keyscreen?.close(); if (id === 'help') keysIn($('help'));
  if (id === 'settings') for (const k of ['sens', 'aimsens', 'fov', 'bright', 'volume']) $(k).value = opts[k];
  marked(); if (thumbs && id !== 'play') buttons()[0]?.focus();
}
/** Puts the player's own keys into a text: data-key is an action, or something else from names(); data-keys are actions for the list of keys. */
function keysIn(box) { const n = names(); for (const e of box.querySelectorAll('[data-key]')) e.textContent = n[e.dataset.key]; for (const e of box.querySelectorAll('[data-keys]')) { const l = e.dataset.keys.split(' '); e.textContent = l.length > 1 ? l.map((a) => keys.first(a)).join(' ') : keys.all(l[0]); } }
/** One screen back, from wherever Esc or B does that. */
function goBack() { if (screen === 'pause') resume(); else if (screen === 'keys') GO.settings(); else if (['settings', 'help', 'kit', 'record'].includes(screen)) GO.back(); else if (['setup', 'friends', 'missions'].includes(screen)) GO.title(); }
const buttons = () => [...document.querySelectorAll(`#${screen} button, #${screen} input`)].filter((b) => b.offsetParent);
function marked() { for (const p of document.querySelectorAll('.pick[data-set]')) for (const b of p.children) { const on = b.dataset.v === opts[p.dataset.set]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } if (!Object.hasOwn(MODES, opts.mode)) opts.mode = 'alarm'; $('modeabout').textContent = MODES[opts.mode].about; $('modehow').textContent = MODES[opts.mode].how ?? `First to ${RULES.wins} rounds. The teams swap jobs every round.`; $('skillabout').textContent = (SKILLS[opts.skill] ?? SKILLS.normal).about; flair.setup(opts, MAPS, SKILLS); }
const GO = {
  kit: () => { back = screen; show('kit'); kits.open(screenSide(), back === 'pick'); if (thumbs) $('kitlist').firstChild.focus(); }, record: () => { back = screen; show('record'); }, finishes: () => { back = 'title'; kits.page = 'skin'; show('kit'); kits.open(opts.side, false); if (thumbs) $('kitopts').firstChild?.focus(); },
  range: () => { match = new Range({ side: opts.side, kit: kits.chosen(opts.side), kitFor: (side) => kits.chosen(side), skill: opts.skill, best: opts.course ?? null, bests: { ...opts.courses }, sky: opts.sky }); flair.kick(() => { match.begin(); enter(); }); }, rangekit: () => { back = 'pause'; show('kit'); kits.open(match.side, false); }, rangenew: () => { if (match.course?.live || !match.player.alive) match.home(); else { match.course = null; match.again(); view.start(match); } resume(); },
  play: () => show('setup'), title: () => { if (friends.active) friends.leave(); leave(); career.stop(); match = null; playing = false; flying = null; whirr(null); if (whole()) document.exitFullscreen().catch(() => {}); free(); attract(); show('title'); }, settings: () => { if (!['settings', 'keys'].includes(screen)) back = screen; show('settings'); }, keys: () => show('keys'), help: () => { back = screen; show('help'); }, back: () => { if (back === 'pick') cards(); if (match?.range && screen === 'kit') { match.equip(kits.chosen(kits.side), kits.side); view.start(match); hud.start(match); } show(back); },
  missions: () => { if (match) home(); show('missions'); missions.open(); if (thumbs) $('missionlist').querySelector('.on')?.focus(); }, mission: () => sendIn(match?.mission && screen !== 'missions' ? match.mission.id : missions.on), nextmission: () => { missions.on = $('nextmission').dataset.m; sendIn(missions.on); },
  friends: () => { show('friends'); rooms.fill(); }, host: () => rooms.host(), startroom: () => friends.start(), leaveroom: () => { friends.leave(); GO.friends(); },
  start: () => { if (friends.active) { home(); show('room'); rooms.fill(); return; } if (match?.mission) { sendIn(match.mission.id); return; } match = new Match({ map: opts.map, sky: opts.sky, mode: opts.mode, side: opts.side, skill: opts.skill, name: 'You', size: [+opts.ours, +opts.theirs] }); nextRound(); }, begin: () => (friends.active ? begin() : flair.kick(begin)), resume: () => resume(), quit: () => { if (friends.hosting) friends.finish(true); else GO.title(); },
};
addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || flair.kicking) return; wake(); play('ui'); if (b.classList.contains('big')) play('thunk', null, 0.4); if ((b.dataset.go === 'begin' && !friends.active) || b.dataset.go === 'range' || (b.dataset.go === 'mission' && missions.on === 'basics')) hold(); // the mouse has to be asked for in the click itself
  if (b.dataset.go) GO[b.dataset.go](); else if (b.dataset.card) { opts.slot[match.side] = +b.dataset.card; save(); cards(); } else if (b.dataset.spot) places(+b.dataset.spot); else if (b.dataset.v) { opts[b.parentElement.dataset.set] = b.dataset.v; save(); marked(); if (b.parentElement.dataset.set === 'quality') view.setQuality(opts.quality); if (b.parentElement.dataset.set === 'skill' && match?.range) match.setSkill(opts.skill); }
});
for (const k of ['sens', 'aimsens', 'fov', 'bright', 'volume']) $(k).addEventListener('input', (e) => { opts[k] = +e.target.value; if (k === 'volume') setVolume(opts.volume); if (k === 'bright') view.post.exposure = opts.bright; save(); });

const screenSide = () => (back === 'pick' ? match.side : opts.side);
/** Into a mission: past the screen where you pick a start and a loadout, or straight to the range. */
function sendIn(id) {
  if (!isOpen(opts.missions, id)) return; leave(); career.stop(); match = mission(id); missions.on = id; if (match.range) { hold(); flair.kick(() => { match.begin(); enter(); }); return; } nextRound();
}
function nextRound() { if (friends.active) { friends.next(); return; } match.prepare(); brief(); }
/** What the next round is about, and what you bring. */
function brief() {
  startAt = -1; playing = false; free(); const a = match.side === 'attack', [A, B] = match.sites;
  flair.brief(match, winsOf(match)); $('roundline').textContent = `${match.map.name}, ${match.sky.name.toLowerCase()}, round ${match.round}`; $('job').textContent = a ? 'You are attacking' : 'You are defending';
  $('jobtext').textContent = goalText(match, RULES.prep, RULES.plates) ?? (a ? `Scout with a drone first. Then leave a smoke alarm with a dying battery at A (${A.name}) or B (${B.name}), and keep them off it for ${RULES.fuse} seconds.` : `They want to leave a chirping smoke alarm at A (${A.name}) or B (${B.name}). Stop them, or take the battery out before anyone cracks. You have ${RULES.prep} seconds and steel for ${RULES.plates} walls first. Shoot their drones.`);
  $('ops').hidden = $('pickkit').hidden = !!match.mission?.kit; if (match.mission) missions.brief(match); cards(); places(); show('pick');
}
let startAt = 0; // where the player starts, out of match.starts()
function places(on) {
  const m = match.map, kept = ((opts.spot ??= {})[m.id] ??= {}), names = match.starts(); if (on === undefined) startAt = kept[match.side] ?? (startAt < 0 ? Math.floor(Math.random() * names.length) : startAt); else { startAt = on; kept[match.side] = on; save(); }
  if (startAt >= names.length) startAt = 0;
  $('spots').replaceChildren(...names.map((n, k) => { const b = document.createElement('button'); b.textContent = n; b.dataset.spot = k; b.className = k === startAt ? 'on' : ''; b.setAttribute('aria-pressed', k === startAt); return b; }));
  $('plan').innerHTML = floorPlan(match, startAt); if (thumbs && on !== undefined) $('spots').children[on].focus(); bring();
}
/** Tells the room what you bring, so far. */
const bring = (sure = false) => { if (friends.active && kits) friends.bring(kits.chosen(match.side), startAt, sure); };
function cards() { $('ops').replaceChildren(...kits.cards(match.side)); if (thumbs) $('ops').querySelector('.on')?.focus(); bring(); }
/** Whatever was left of the last death: the black, the replay, the silence. */
function leave() { ending.reset(); setVolume(opts.volume); view.look.dead = 0; }
function begin() { if (friends.active) { bring(!friends.sure); if (friends.sure) fill(); rooms.count(); return; } match.begin(kits.chosen(match.side), startAt); enter(); }
/** Into the round. */
function enter() {
  leave(); demo = null; if (match.range || match.mission) career.stop(); else career.start(match, friends.active ? friends.set.skill : Object.keys(SKILLS).find((k) => SKILLS[k] === match.skill)); view.start(match); hud.start(match); Object.assign(view.look, { stun: 0, hurt: 0, dead: 0 }); yaw = match.player.yaw; pitch = 0; watched = null; stairs = 0; playing = true; clearKeys(); show('play'); hold(); play('go');
  flying = match.drones.find((d) => d.f === match.player) ?? null; if (flying) { yaw = flying.yaw; pitch = 0; } cam.reset(match.player); arms.reset(match.player.yaw, 0); view.drones.hidden = flying; low = flat = soft = false; tilt = 0;
}
/** Which building to play in, and what it is like outside. */
function mapButtons() {
  if (opts.sky !== 'any' && !SKIES.some((s) => s.id === opts.sky)) opts.sky = 'any'; $('skies').replaceChildren(...[{ id: 'any', name: 'Any' }, ...SKIES].map((s) => { const b = document.createElement('button'); b.dataset.v = s.id; b.textContent = s.name; return b; }));
  if (opts.map !== 'any' && !MAPS.some((m) => m.id === opts.map)) opts.map = 'any';
  $('maps').replaceChildren(...[{ id: 'any', name: 'Any', about: 'A different building every match.' }, ...MAPS].map((m) => {
    const b = document.createElement('button'), shots = document.createElement('span'), name = document.createElement('b'), about = document.createElement('small'); b.dataset.v = m.id; name.textContent = m.name; about.textContent = m.about; shots.className = 'shots';
    for (const { id } of m.id === 'any' ? MAPS : [m]) { const i = document.createElement('img'); i.src = picture(id); i.alt = ''; shots.append(i); } b.append(shots, name, about); return b;
  }));
}
/** Behind the menu the bots play on their own. */
function attract() { demo = new Match({ map: opts.map, sky: opts.sky, player: false, skill: 'normal' }); demo.prepare(); demo.begin(); demo.shotTime = 0; view.start(demo); Object.assign(view.look, { stun: 0, hurt: 0, dead: 0 }); }

// ---------- The mouse ----------
function hold() { if (thumbs) return; try { const p = canvas.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.((e) => { if (e?.name === 'NotSupportedError') canvas.requestPointerLock()?.catch?.(() => {}); }); } catch { /* the click-to-play note covers it */ } canvas.focus(); fill(); }
// Ctrl+W closes a tab and a page can't stop that, so Ctrl only crouches while the browser hands over the whole keyboard:
// in full screen, in Chrome, Edge and other Chromium browsers. Everywhere else crouch is C.
let ctrl = false; const whole = () => !!document.fullscreenElement;
async function fill() {
  if (opts.full !== 'on' || thumbs) return;
  try { if (!whole()) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.([...new Set([...Object.keys(keys.map).filter((k) => !/^(Mouse|Wheel)/.test(k)), 'ControlLeft', 'ControlRight', 'KeyN', 'KeyT', 'KeyW'])]); ctrl = whole() && !!navigator.keyboard?.lock; } catch { ctrl = false; }
}
document.addEventListener('fullscreenchange', () => { if (whole()) return; ctrl = false; navigator.keyboard?.unlock?.(); down.delete('crouch'); pause(); });
// the last net: closing or leaving in the middle of a match asks first
addEventListener('beforeunload', (e) => { if ((match || friends.active) && screen !== 'title') { e.preventDefault(); e.returnValue = ''; } });
function free() { if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { playing = true; clearKeys(); show('play'); hold(); }
function pause() { if (!playing || screen !== 'play') return; playing = friends.active; $('pause').querySelector('h2').textContent = playing ? 'Menu' : 'Paused'; clearKeys(); free(); $('ranging').hidden = !match.range || !!match.mission; $('again').hidden = !match.mission; $('pausetext').textContent = match.mission ? `${match.mission.name}. If you leave now, you start it from the beginning next time.` : match.range ? 'Changing your loadout also puts everything back. The signs next to the start of the house are three courses: enemies, targets and defense.' : `${match.map.name}, round ${match.round}. ${match.score[0]} to ${match.score[1]}.`; show('pause'); }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && playing && !thumbs) pause(); });
canvas.addEventListener('mousedown', () => { if (screen === 'play' && !locked) hold(); });
addEventListener('mousemove', (e) => {
  if (!playing || !locked) return; thumbs = false; if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; // browsers sometimes jump
  const f = match.player, k = 0.0021 * opts.sens * (flying ? 1 : slow(f)); yaw -= e.movementX * k; pitch = clamp(pitch - e.movementY * k, -1.5, 1.5);
});
const slow = (f) => { const z = 1 + (f.stats.zoom - 1) * f.ads; return (1 + (opts.aimsens - 1) * f.ads) / z; };
addEventListener('blur', () => { clearKeys(); pause(); }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('resize', () => view?.resize());

// ---------- Keys ----------
const keyscreen = new KeyScreen(keys, () => { opts.keys = keys.mine; save(); });
navigator.keyboard?.getLayoutMap?.().then((m) => keys.learn(m)).catch(() => {}); // the letters on this keyboard, where the browser tells
const down = new Set(), taps = new Set(); let low = false, flat = false, soft = false, holdB = 0, tilt = 0; // crouched, lying down, walking quietly
function press(what) { if (!what) return; if (what === 'pause') { pause(); return; } if (!down.has(what)) taps.add(what); if (what === 'point' && !down.has(what)) { pointing = performance.now(); taps.add('mark'); if (!opts.pinged) { opts.pinged = true; save(); hud.noteTime = Math.min(hud.noteTime, 0.01); } } if (ORDERS[what]) pointing = 0; down.add(what); if (what === 'crouch' && (opts.crouch === 'toggle' || thumbs)) low = !low; if (what === 'crouch' && flat) { flat = false; if (opts.crouch === 'toggle' || thumbs) low = true; } if (what === 'prone') { flat = !flat; low = false; } if (what === 'quiet') soft = !soft; if (what === 'leanleft') tilt = tilt < 0 ? 0 : -1; if (what === 'leanright') tilt = tilt > 0 ? 0 : 1; if (what === 'run' && !down.has('aim')) tilt = 0; if ((what === 'run' && !down.has('aim')) || (what === 'vault' && flat)) { low = flat = soft = false; tilt = 0; } }
/** One button for two things: it pings what you look at at once, and holding it shows the orders. */
const LIST = 0.25; let pointing = 0; const listing = () => down.has('point') && performance.now() - pointing > LIST * 1000;
function release(what) { down.delete(what); }
function clearKeys() { pointing = 0; down.clear(); taps.clear(); assist.reset(); }
addEventListener('keydown', (e) => {
  if (screen !== 'play') { if (e.code === 'Escape') goBack(); return; }
  if (e.code === 'Escape') { pause(); return; }
  if (e.code === 'F11' || e.code === 'F12' || e.code === 'F5') return; e.preventDefault(); // no find bar, no bookmark, no save window, no menu bar
  if (e.code.startsWith('Control')) { if (e.repeat) return; if (ctrl) press('crouch'); else if (!flying) hud.note(`Crouch is ${names().crouch}`, 1.6); return; }
  if (keys.map[e.code] && !e.repeat) { thumbs = false; press(keys.map[e.code]); }
});
addEventListener('keyup', (e) => { if (e.code.startsWith('Control')) down.delete('crouch'); if (screen === 'play') e.preventDefault(); release(keys.map[e.code]); });
addEventListener('mousedown', (e) => { if (screen === 'play' && locked) { e.preventDefault(); press(keys.map['Mouse' + e.button]); } }); addEventListener('mouseup', (e) => { if (screen === 'play' && e.button > 2) e.preventDefault(); release(keys.map['Mouse' + e.button]); });
addEventListener('wheel', (e) => { if (screen !== 'play') return; e.preventDefault(); const what = e.deltaY && (!e.ctrlKey || ctrl) && keys.map[e.deltaY < 0 ? 'WheelUp' : 'WheelDown']; if (what) { press(what); release(what); } }, { passive: false });
/** What the player is doing right now. Quick taps between two frames still count. */
function input(stickL) {
  const f = match.player, on = (k) => down.has(k) || taps.has(k); let x = on('right') - on('left'), z = on('back') - on('ahead'); if (stickL && (stickL.x || stickL.y)) { x = stickL.x; z = stickL.y; }
  const swap = on('swap') || (taps.has('gun1') && f.gun !== 0) || (taps.has('gun2') && f.gun !== 1), i = { ...IDLE, x, z, yaw: flying ? yaw : arms.yaw, pitch: flying ? pitch : arms.pitch, run: on('run') || stairs > 0, crouch: opts.crouch === 'toggle' || thumbs ? low : on('crouch'), prone: flat, quiet: soft, lean: opts.lean === 'toggle' && !thumbs ? tilt : on('leanright') - on('leanleft'), fire: on('fire'), aim: on('aim'), reload: on('reload'), use: on('use'), melee: on('melee'), gadget: on('gadget'), swap, vault: on('vault'), light: on('light'), mark: taps.has('mark') };
  for (const k of Object.keys(ORDERS)) i[k] = on(k);
  return i;
}
/** The nearest button in that direction. */
function nextTo(list, from, way) {
  if (!list.includes(from)) return null; const mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = mid(from), side = way === 'left' || way === 'right', sign = way === 'left' || way === 'up' ? -1 : 1; let best = null, near = Infinity;
  for (const e of list) { if (e === from || e.disabled) continue; const r = e.getBoundingClientRect(), [ex, ey] = mid(e), on = (side ? ex - x : ey - y) * sign; if (on < 6) continue; const off = side ? Math.max(0, r.top - y, y - r.bottom) : Math.max(0, r.left - x, x - r.right), far = on + off * 2.5; if (far < near) { near = far; best = e; } }
  return best;
}
function thumbsIn(dt) {
  const p = pad.read(); if (p.used) thumbs = true; if (!thumbs) return null;
  if (screen !== 'play') {
    const step = pad.steps(p, dt), list = buttons(), at = list.indexOf(document.activeElement), a = document.activeElement;
    if (step) { if (a?.type === 'range' && (step === 'left' || step === 'right')) { if (step === 'left') a.stepDown(2); else a.stepUp(2); a.dispatchEvent(new Event('input')); } else (nextTo(list, a, step) ?? (at < 0 ? list[0] : null))?.focus(); }
    if (p.down.includes(0)) (at >= 0 ? a : list[0])?.click(); if (p.down.includes(1) || (p.down.includes(PAUSE) && screen === 'pause')) goBack(); return null;
  }
  for (const n of p.down) { if (n === PAUSE) { pause(); return null; } if (PAD[n] === 'run' && !down.has('aim')) stairs = 1; if (down.has('point') && CALLS[n]) { taps.add(CALLS[n]); pointing = 0; } else press(PAD[n]); } for (const n of p.up) release(PAD[n]);
  if (down.has('crouch')) { const was = holdB; holdB += dt; if (was < 0.35 && holdB >= 0.35 && !flat) { flat = true; low = false; } } else holdB = 0; // hold the crouch button to lie down
  if (Math.hypot(p.left.x, p.left.y) < 0.6 || p.left.y > 0) stairs = 0; const f = match.player; if (!f.alive) { if (f.bleeding) { const t = turnSpeed(p.right); yaw -= t.yaw * opts.sens * dt; pitch = clamp(pitch - t.pitch * opts.sens * dt, -1.5, 1.5); } return p.left; }
  const t = turnSpeed(p.right), k = (flying ? 0.8 : slow(f)) * opts.sens, e = f.sight, help = assist.step(dt, { targets: match.team(match.other(match.side), true).map((o) => ({ key: o, at: o.chest, size: 0.32 })), eye: e, yaw, pitch, clear: (at) => match.sees(e, at), zoom: 1 + (f.stats.zoom - 1) * f.ads, strength: 0.7, active: !flying && Math.hypot(p.right.x, p.right.y) > 0 || Math.hypot(p.left.x, p.left.y) > 0 });
  yaw += -t.yaw * k * assist.slow * dt + help.yaw; pitch = clamp(pitch - t.pitch * k * assist.slow * dt + help.pitch, -1.5, 1.5); return p.left;
}
/** What to call the button for every action, on whatever the player is using. */
const names = () => { if (!thumbs) return keys.names(); const n = Object.fromEntries(Object.keys(ACTIONS).map((w) => [w, buttonName(w, pad.brand)])); return { ...n, ...orderNames(), move: 'Left stick', climb: 'Left stick', look: 'the right stick', prone: `${n.crouch} (hold)`, lean: `${n.leanleft} ${n.leanright}` }; };

const orderNames = () => Object.fromEntries(Object.keys(ORDERS).map((k) => [k, thumbs ? buttonName(+Object.keys(CALLS).find((b) => CALLS[b] === k), pad.brand) : keys.names()[k]]));

// ---------- What happened ----------
const floorSound = (f) => { const r = roomAt(f.x, f.z, f.y); return !r ? (match ?? demo)?.sky.id === 'snow' ? 'snow' : 'grass' : { wood: 'wood', tile: 'tile', concrete: 'tile', carpet: 'soft' }[r.floor]; }, at = (f, y = 1.2) => ({ x: f.x, y: (f.wall ? f.wall.y : f.y ?? 0) + y, z: f.z }), muzzle = new THREE.Vector3(); let lastHole = 0, rebuilt = false; // rebuilt: the shooting range is whole again, and has to be drawn as if new
/** Bullets that go close by your head. */
function passing(e, f) { const c = f.eye, a = e.from; for (const b of (e.ends ?? []).slice(0, 3)) { const q = b.at ?? b, d = [q.x - a.x, q.y - a.y, q.z - a.z], l = Math.hypot(...d); if (!(l > 1)) continue; const t = clamp(((c.x - a.x) * d[0] + (c.y - a.y) * d[1] + (c.z - a.z) * d[2]) / (l * l), 0, 1), p = { x: a.x + d[0] * t, y: a.y + d[1] * t, z: a.z + d[2] * t }, near = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z); if (t * l > 3 && near < 2) { snap(p, near); return; } } }
function happened(m, me) {
  const E = view.effects, seen = watched ?? me; for (const e of m.events) switch (e.type) {
    case 'shot': { const mine = e.f === seen; if (mine) view.hands.muzzle(muzzle); else { const l = e.f.look(), q = e.from; muzzle.set(q.x + l.x * 0.75, q.y + l.y * 0.75 - 0.13, q.z + l.z * 0.75); } E.shot(e, muzzle, mine); view.people.kick(e.f); shot(e.gun.id, e.gun.quiet, mine ? null : at(e.f, 1.4), floorSound(e.f)); if (!mine && seen) passing(e, seen); if (mine) { view.hands.fired(e.gun); cam.jolt(1.0 + e.gun.kick * 62, (Math.random() - 0.5) * (0.9 + e.gun.kick * 95), e.gun.kick * 9); if (e.f === me) arms.fired(e.gun, me, thumbs ? 0.72 : 1); pad.rumble(e.gun.pellets > 1 ? 0.9 : 0.35, 0.07); } break; }
    case 'impact': E.impact(e); if (performance.now() - lastHole > 25) { lastHole = performance.now(); play(e.hit.cell === 2 ? 'steel' : e.soft ? 'plaster' : 'hard', e.at, e.melee ? 1.4 : 1); } break;
    case 'wall': E.wall(e); { const w = e.wall, c = e.at ?? null; if (e.big) { play('crash', c ?? at({ x: (w.x0 + w.x1) / 2, y: w.y, z: (w.z0 + w.z1) / 2 })); if (c) view.field.touch(c.x, c.z, w.y); } else if ((w.hits = (w.hits ?? 0) + 1) % 8 === 0) view.field.touch(w.axis === 'x' ? clamp(me?.x ?? 0, w.x0, w.x1) : w.at, w.axis === 'x' ? w.at : clamp(me?.z ?? 0, w.z0, w.z1), w.y); } break;
    case 'flesh': E.flesh(e); play('flesh', e.at); view.people.hit(e.f, e.dir, 34, e.head); break;
    case 'hurt': if (e.f === seen) { play('hurt'); hud.harm(e.f.hurtFrom, seen); view.look.hurt = Math.min(0.6, view.look.hurt + e.n / 110); cam.jolt(1.1 + e.n / 40, (Math.random() - 0.5) * 5, 0.3); if (e.f === me) pad.rumble(0.8, 0.12); } break;
    case 'down': if (m === match) { hud.fell(e); if (me && e.by === me && foes(e.f, me)) { hud.killed(e.spot ?? e.f.chest); play('kill'); } flair.downed(e, m); } play('fall', at(e.f)); break;
    case 'back': if (e.f === me) { low = flat = soft = false; tilt = 0; yaw = e.yaw; pitch = 0; watched = null; cam.reset(me); arms.reset(yaw, 0); view.look.dead = view.look.hurt = 0; view.post.fresh = true; play('draw'); } break;
    case 'up': if (e.f === me) { low = flat = soft = false; tilt = 0; pitch = 0; cam.reset(me); arms.reset(yaw, 0); view.look.dead = 0; } break;
    case 'grab': play('grab', e.f === me ? null : at(e.f, 0.4)); break; case 'drag': play('haul', e.mate === me ? null : at(e.mate, 0.1)); break;
    case 'rope': if (e.f === me) { low = flat = false; } play('rope', e.f === me ? null : at(e.f)); break;
    case 'step': if (e.f !== me || e.loud) play(e.wall ? 'tile' : floorSound(e.f), e.f === me ? null : at(e.f, 0.1), e.f === me ? 0.45 * Math.min(1, e.loud / 6) : e.loud / 7); break;
    case 'windup': play('scuff', e.f === me ? null : at(e.f, 0.1)); break;
    case 'boot': E.boot(e); view.house.shudder(e.wall, e.dir, 1); play('boot', e.at); if (seen) { const d = Math.hypot(seen.x - e.at.x, seen.y + 1 - e.at.y, seen.z - e.at.z), own = e.f === seen; if (own) { cam.jolt(-2.6, 1.5, 0.75); shake = Math.max(shake, 0.85); if (e.f === me) pad.rumble(1, 0.22); } else if (d < 5) { cam.jolt(0.8 * (1 - d / 5), (Math.random() - 0.5) * 2, 0.2); shake = Math.max(shake, 0.45 * (1 - d / 5)); } } break;
    case 'slam': E.slam(e); play('slam', { ...e.at, y: e.at.y + 0.1 }, e.soft ? 0.4 : 1); if (seen) { const d = Math.hypot(seen.x - e.at.x, seen.y - e.at.y, seen.z - e.at.z); if (d < 6) { shake = Math.max(shake, 0.5 * (1 - d / 6)); cam.jolt(-0.5 * (1 - d / 6), 0, 0.35 * (1 - d / 6)); } } break;
    case 'swing': play('swing', e.f === me ? null : at(e.f)); break; case 'stuck': play(e.left > 1 ? 'strain' : 'splinter', at(e.door.opening)); break;
    case 'pump': play('strain', e.f === me ? null : at(e.f, 1), 0.35); break; case 'raise': play(e.up ? 'draw' : 'grab', e.f === me ? null : at(e.f)); break; case 'cracked': play('splinter', e.at); play('steel', e.at, 1.4); if (e.f === seen) { cam.jolt(1.6, 1, 0.5); shake = Math.max(shake, 0.6); } break;
    case 'cutout': E.cutout(e); play('steel', e.at); play('crash', e.at, 0.35); view.field.touch(e.at.x, e.at.z, e.wall.y); break;
    case 'door': E.door(e); play(e.soft ? 'splinter' : 'burst', at(e.door.opening), e.soft ? 0.6 : 1); view.field.touch(e.door.opening.x, e.door.opening.z, e.door.y); break; case 'hammer': play('hammer', e.f === me ? null : at(e.f)); break; case 'boarded': play('hammer', at(e.wall.opening)); view.field.touch(e.wall.opening.x, e.wall.opening.z, e.wall.y); break;
    case 'crack': E.planks(e, 5); play('crack', e.at); break; case 'unboarded': E.planks(e, e.neat ? 4 : 16); if (!e.neat) play('burst', at(e.wall.opening), 0.8); play('crash', at(e.wall.opening), e.neat ? 0.4 : 0.7); view.field.touch(e.wall.opening.x, e.wall.opening.z, e.wall.y); break;
    case 'glass': E.glass(e); play('glass', at(e.pane.opening, 1.5)); break;
    case 'torch': play('torch', e.f === me ? null : at(e.f, 1.3)); break;
    case 'boom': E.boom(e); play('boom', e.at); view.field.touch(e.at.x, e.at.z, e.wall.y); if (seen) { const d = Math.hypot(seen.x - e.at.x, seen.y - e.at.y, seen.z - e.at.z); shake = Math.max(shake, clamp(1.4 - d / 9, 0, 1)); if (d < 8) { pad.rumble(1, 0.4); cam.jolt(2.6 * (1 - d / 8), (Math.random() - 0.5) * 6 * (1 - d / 8), 0.5); } } break;
    case 'flash': E.flash(e); play('flash', e.at); break; case 'cloud': E.cloud(e); play(e.c.white ? 'spray' : 'hiss', at(e.c, 0.5)); break; case 'burst': E.burst(e); play('boom', e.at); view.field.touch(e.at.x, e.at.z, e.at.y); if (seen) { const d = Math.hypot(seen.x - e.at.x, seen.y - e.at.y, seen.z - e.at.z); shake = Math.max(shake, clamp(1.2 - d / 9, 0, 1)); if (d < 8) { pad.rumble(1, 0.35); cam.jolt(2.2 * (1 - d / 8), (Math.random() - 0.5) * 5 * (1 - d / 8), 0.4); } } break; case 'beep': play('beep', at(e.at)); break; case 'clink': play('clink', e.at); break; case 'planted': play('thunk', at(e.f)); break;
    case 'busy': if (e.kind === 'satchel') play('tick', e.f === seen ? null : at(e.f, 1.2)); if (e.kind === 'wire') play('spikes', e.f === seen ? null : at(e.f, 0.3), 0.6); if (e.kind === 'mantlet') play('scuff', e.f === seen ? null : at(e.f, 0.3)); if (e.kind === 'cutter') play('hiss', e.f === seen ? null : at(e.f, 1), 0.5); if (e.kind === 'snake') play('scuff', e.f === seen ? null : at(e.f, 0.3)); if (e.kind === 'seal') play('drill', e.f === me ? null : at(e.f)); if (e.kind === 'firstaid' || e.kind === 'revive') play('tape', e.f === me ? null : at(e.f)); if (e.kind === 'plant' || e.kind === 'defuse') play('tick', at(e.f)); break;
    case 'freed': case 'led': play('tape', e.f === me ? null : at(e.f)); break; case 'hostageSeen': if (!demo && m.side === 'attack') { play('spotted'); hud.note('Your team found the hostage', 3); } break; case 'leftBehind': if (!demo) hud.note(m.side === 'attack' ? 'The hostage is on their own' : 'Whoever led the hostage is down', 3); break; case 'holding': if (!demo) play('tick', null, 0.8); break;
    case 'alarmSet': play('thunk', at(e.f, 0.2)); break;
    case 'battery': play('swap', at(e.at, 0.2)); break; case 'wave': play('go'); break;
    case 'chirp': play('chirp', { x: e.at.x, y: e.at.y + 0.1, z: e.at.z }); break; case 'alarmOff': play('swap', at(e.f, 0.2)); break; case 'sealed': play('thunk', at(e.f)); break;
    case 'gadget': if (['flash', 'smoke', 'frag', 'satchel'].includes(e.kind)) play('throw', e.f === seen ? null : at(e.f)); if (e.kind === 'spikes' || e.kind === 'tripwire') play('spikes', at(e.f, 0.1)); if (e.kind === 'camera') play('camera', at(e.f, 0.3)); if (e.kind === 'wedge' || e.kind === 'mantlet') play('thunk', at(e.f)); if (e.kind === 'wire') play('spikes', at(e.f, 0.1)); if (e.kind === 'floodlight') play('camera', at(e.f, 0.3));
      if (e.kind === 'ram') { const c = e.at ?? at(e.f), own = e.f === seen; play('boot', c); play('thunk', c); play('slam', c, 0.7, 0.02); if (seen) { const d = Math.hypot(seen.x - c.x, seen.y + 1 - c.y, seen.z - c.z), n = own ? 1 : Math.max(0, 0.45 * (1 - d / 6)); if (n) { cam.jolt(-3 * n, (own ? -1.6 : Math.random() - 0.5) * n, 0.9 * n); shake = Math.max(shake, 0.95 * n); } if (e.f === me) pad.rumble(1, 0.3); } } break;
    case 'ouch': play('spikes', at(e.f, 0.1)); play('hurt', at(e.f)); break; case 'rattle': play('spikes', at(e.at, 0.3), 0.9); if (e.f !== me) play('steel', at(e.at, 0.3), 0.25); break; case 'flood': if (e.first) play('torch', e.at, 1.6); if (m.side === e.p.team) play('spotted'); break; case 'felled': E.topple(e); play('slam', at(e.p, 0.2), 0.8); play('steel', at(e.p, 0.2)); break; case 'gnomeSaw': if (m.side === e.p.team) play('spotted'); break; case 'gnomeDown': play('clink', at(e.p, 0.2)); break;
    case 'target': if (e.what === 'paper') { E.puff(e.at, { x: e.dir.x * 0.6, y: 0.1, z: e.dir.z * 0.6 }, 0.03, 0.35, 0.4, E.shade(e.at), 0.3); play('plaster', e.at, 0.5); } else play({ steel: 'steel', down: 'slam', up: 'scuff', friend: 'lose' }[e.what], e.what === 'friend' ? null : e.what === 'steel' ? e.at : at(e.at, 0.6), e.what === 'down' ? 0.35 : e.what === 'steel' ? 1.6 : 0.8); break;
    case 'course': if (e.what === 'beep') play('beep'); else if (e.what === 'go') play('go'); else { play(e.what === 'lost' ? 'lose' : 'win'); if (e.text) hud.note(e.text, 7); if (e.best) { if (e.key) (opts.courses ??= {})[e.key] = e.value; else opts.course = e.time; save(); } } break; case 'rebuilt': rebuilt = true; yaw = e.yaw; pitch = 0; break;
    case 'marked': if (e.f.team === m.side && !demo) play(e.foe ? 'spotted' : 'ui'); break;
    case 'ordered': if (e.f === me) { hud.note(e.text, 2.4, e.ok); play(e.ok ? 'spotted' : 'ui'); } break;
    case 'nope': if (e.f === me) hud.note(e.text, 1.4); break; case 'empty': case 'dry': if (e.f === me) play('dry'); break; case 'reload': break; case 'load': if (e.step === 'drop') view.effects.drops(e, view.hands, seen, (q) => handle(e.id, 'drop', q, floorSound(e.f))); else handle(e.id, e.step, e.f === seen ? null : at(e.f)); break; case 'pin': play(e.kind === 'satchel' ? 'tick' : 'pin', e.f === seen ? null : at(e.f)); break; case 'toss': break; case 'swap': play('draw', e.f === seen ? null : at(e.f)); break;
    case 'vault': play('jump', e.f === me ? null : at(e.f)); break; case 'lie': if (e.f === seen) cam.jolt(-1.1, 0.3, 0.7); play('lie', e.f === me ? null : at(e.f, 0.1)); break; case 'land': if (e.f === seen) cam.jolt(-1.6, 0.4, 1.1); play('land', e.f === me ? null : at(e.f, 0.1)); break;
    case 'go': if (!demo) { play('go'); if (flying) { flying = null; whirr(null); yaw = me.yaw; pitch = 0; cam.reset(me); arms.reset(yaw, 0); view.post.fresh = true; low = flat = soft = false; tilt = 0; clearKeys(); } if (!opts.pinged && (thumbs || keys.of.point.some(Boolean)) && !m.mission && !m.range && me?.alive) hud.note(`${names().point} pings what you look at. Hold it to give orders`, 6, true); } break;
    case 'mark': if (e.d === flying) { play(e.f ? 'shutter' : 'ui'); } else if (e.f && m.side === e.d.team) play('spotted'); break; case 'droneDown': E.impact({ at: e.at, n: { x: 0, y: 1, z: 0 }, hit: { kind: 'floor' }, soft: false }); play(e.d === flying ? 'static' : 'steel', e.d === flying ? null : e.at); break; case 'droneUp': if (e.d === flying) { yaw = e.d.yaw; pitch = 0; } break; case 'droneHop': play('drone', e.d === flying ? null : at(e.d, 0.1)); break;
    case 'finish': if (!demo) { play(e.mine ? 'win' : 'lose'); flair.finish(e, m, winsOf(m)); } break;
  }
  m.events.length = 0; if (rebuilt) { rebuilt = false; low = flat = soft = false; tilt = 0; watched = null; leave(); view.start(m); hud.start(m); view.look.hurt = 0; cam.reset(m.player); arms.reset(yaw, 0); }
}
// ---------- The loop ----------
let peeping = null; const bend = { turn: 0, tip: 0 };
let shake = 0, pulse = 0, wasYaw = 0, wasPitch = 0, dolly = 0;
/** Through somebody's chest camera. */
function wear(f, dt, a, b, gun = { yaw: a, pitch: b }) {
  const c = view.camera; shake = Math.max(0, shake - dt * 1.6); const off = cam.step(c, f, a, b, dt, { shake: SHAKE, fov: opts.fov, stun: f.stun, blast: shake * 1.4 + (f.alive ? weak(f) * 0.06 + pulse * 0.09 : 0), gun });
  return off;
}
/** Through the end of a fibre-optic camera, a finger's width above the floor of the next room. */
function snake({ lens: l, turn = 0, tip = 0 }, dt) { const c = view.camera, k = 1 - Math.exp(-9 * dt); bend.turn += (turn - bend.turn) * k; bend.tip += (tip - bend.tip) * k; const n = Math.sin(match.time * 2.3) * 0.004; c.position.set(l.x - Math.sin(l.yaw) * 0.03, l.y + 0.02 + Math.max(0, bend.tip) * 0.05, l.z - Math.cos(l.yaw) * 0.03); c.rotation.set(0.12 + bend.tip + n, l.yaw + bend.turn + n, bend.turn * 0.06); if (c.fov !== 96) { c.fov = 96; c.updateProjectionMatrix(); } }
/** From the drone, a hand's width above the floor. */
function fly(d, dt) { const c = view.camera, e = d.eye, v = Math.min(1, (d.pace ?? 0) / 3.3) * d.alive, t = match.time, s = 1.1; c.position.set(e.x, e.y + Math.sin(t * 41) * 0.0012 * v * s, e.z); c.rotation.set(pitch + Math.sin(t * 33) * 0.0035 * v * s, yaw, Math.sin(t * 27) * 0.004 * v * s + clamp((d.vx * Math.cos(yaw) - d.vz * Math.sin(yaw)) * -0.012, -0.05, 0.05)); if (c.fov !== 88) { c.fov = 88; c.updateProjectionMatrix(); } }
/** How far the picture moved since the last frame, for the smear. */
const spot = new THREE.Vector3(), swept = { yaw: 0, pitch: 0 };
function smear(dt) { const c = view.camera, L = view.look, t = Math.tan((c.fov * Math.PI) / 360) * 2, dy = Math.atan2(Math.sin(c.rotation.y - swept.yaw), Math.cos(c.rotation.y - swept.yaw)), dp = c.rotation.x - swept.pitch, k = 0.5 * Math.min(1, 0.0167 / Math.max(dt, 0.004)) * (Math.abs(dy) > 0.6 ? 0 : 1); swept.yaw = c.rotation.y; swept.pitch = c.rotation.x; L.dragX = clamp((dy * k) / (t * c.aspect), -0.03, 0.03); L.dragY = clamp((-dp * k) / t, -0.03, 0.03); }
function lensOf() { Object.assign(view.look, { fish: 1, grain: 0.085, adapt: 1 }); hud.fish = 1; }
function attractStep(dt) {
  demo.step(Math.min(dt, 0.04)); happened(demo, null); if (['done', 'over'].includes(demo.phase)) { attract(); return; }
  dolly += dt; const n = Math.floor(dolly / 11) % MAP.views.length, t = (dolly % 11) / 11, [x, y, z, a, p, drift] = MAP.views[n], c = view.camera; c.position.set(x + Math.cos(a) * drift * t * 6, y, z - Math.sin(a) * drift * t * 6); c.rotation.set(p, a + drift * t, 0); if (c.fov !== 62) { c.fov = 62; c.updateProjectionMatrix(); }
}
const COVERED = new Set(['record', 'setup', 'missions', 'pick', 'kit', 'over']); // screens with a picture of their own: nothing behind them to draw
function frame(time) {
  requestAnimationFrame(frame); const gap = (time - last) / 1000 || 0.016, dt = clamp(gap, 0, 0.1); last = time; ticked = performance.now(); wind(friends.active); friends.tick(dt); if (friends.phase === 'pick') { rooms.count(); if (friends.left < 0.4 && !friends.last) { friends.last = true; bring(friends.sure); } }
  if (gap > 1 && friends.playing && playing) awake(); const left = thumbsIn(dt);
  if (playing && (screen === 'play' || friends.active)) {
    const here = screen === 'play';    const me = match.player; if (me.alive && !flying) { pitch = clamp(pitch + arms.step(me, yaw, pitch, dt, down.has('run')), -1.5 + 0.9 * me.flat, 1.5 - 0.7 * me.flat); yaw += arms.drift; } let i = here ? input(left) : idle(); if (ending.busy) i.watching = true; if (here && friends.active && !locked && !thumbs) hud.note('Click to look around', 0.5); const n = Math.max(1, Math.ceil(dt / (1 / 60)));
    for (let k = 0; k < n; k++) { match.step(dt / n, i); friends.after(dt / n); }
    career.hear(match);
    if (!me.alive) { const mates = match.team(match.side, true); if (ending.stage === 'done' && mates.length && match.phase !== 'end') { if (!watched || !watched.alive || taps.has('fire')) { watched = mates[(mates.indexOf(watched) + 1) % mates.length]; view.look.dead = 0; cam.reset(watched); } } else if (watched && !watched.alive) watched = mates[0] ?? watched; }
    ending.step(dt, match, me, taps.has('fire') || taps.has('vault')); taps.clear(); const film = ending.film, shown = film?.killer ?? watched, M = film?.match ?? match; // who you see it through, and which match: this one, or a moment ago
    if (film) { const then = ending.sift(match); hush(!match.events.some((e) => e.type === 'finish')); happened(match, me); hush(false); happened(then, film.killer); } else happened(match, me); setVolume(opts.volume * (1 - ending.black));
    const who = shown ?? me, peep = !flying && who.alive && who.busy?.lens && who.busy.t > 1.5 && who.busy.t < who.busy.time - 0.55 ? who.busy : null; view.people.hidden = peep ? null : shown ?? (flying ? null : me); lensOf();
    let off = null; if (who === me && peeping && !peep) { yaw = peeping.lens.yaw; pitch = -0.5; arms.reset(yaw, pitch); view.post.fresh = true; } if (who === me) { if (peep && !peeping) { yaw = peep.lens.yaw; pitch = 0; } peeping = peep; } if (flying) fly(flying, dt); else if (peep) snake(peep, dt); else if (shown) { view.hold(shown); off = wear(shown, dt, shown.yaw, shown.pitch); } else if (me.alive) off = wear(me, dt, yaw, pitch, arms); else ending.floor(me, dt, yaw, pitch); smear(dt);
    const f = shown ?? me, L = view.look; L.stun = flying ? 0 : clamp(f.stun / 2.2, 0, 1); const gone = shown ? 0 : ending.gone(me), sick = flying || !f.alive ? 0 : weak(f), beat = hurting(shown ? 0 : me.bleeding ? 1 - gone * 0.6 : sick); pulse = f.alive ? beat : 0; L.hurt = Math.max(f.alive ? sick * 0.46 + beat * 0.16 : 0.3, L.hurt - dt * 0.7); L.dead = gone * 0.85; if (me.bleeding) L.hurt = 0.5 + beat * 0.3;
    const ty = shown ? shown.yaw : yaw, tp = shown ? shown.pitch : pitch; { const e = who.sight, d = who.look(), near = who.alive && match.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 0.85); view.hands.close = near ? clamp((0.85 - near.t) / 0.45, 0, 1) : 0; } view.hands.draw(dt, { x: Math.atan2(Math.sin(ty - wasYaw), Math.cos(ty - wasYaw)), y: tp - wasPitch }, !flying && !peep && who.alive, M.time, off); if (who.alive && !flying && !peep) { const e = who.sight, d = who.look(), far = match.world.ray(e.x, e.y, e.z, d.x, d.y, d.z, 60)?.t ?? 60; view.camera.updateMatrixWorld(); view.hands.mark(spot.set(e.x + d.x * far, e.y + d.y * far, e.z + d.z * far)); } wasYaw = ty; wasPitch = tp; L.feed = flying ? 1 : peep ? 0.8 : 0; L.lost = flying ? (flying.alive ? Math.max(0, (L.lost ?? 0) - dt * 4) : 1) : 0; whirr(flying ? (flying.alive ? flying.pace ?? 0 : 0) : null); const c = view.camera; listen(c.position.x, c.position.y, c.position.z, c.rotation.y, match.world, f.stun); weather(M.sky ?? match.sky, match.time); hud.draw(dt, me, watched, names(), { drone: flying, breath: arms.holding }); ending.write(match, me, names()); hud.board(down.has('score')); hud.orders(here && me.alive && listing() ? orderNames() : null);
    turned();
  } else if (demo && !COVERED.has(screen)) { attractStep(dt); lensOf(); smear(0.0167); view.look.dragX = view.look.dragY = view.look.feed = view.look.lost = 0; }
  if (!playing || (screen !== 'play' && !friends.active)) { whirr(null); rest(); }
  if (view.house && (playing || !COVERED.has(screen))) { const right = ending.film?.thin(); view.draw(playing || demo ? dt : 0); right?.(); }
  // too slow for this computer? Step the picture down by itself, unless the player chose it.
  if (!opts.quality && document.visibilityState === 'visible' && !window.keepQuality) { frames++; if (dt > 0.03) slowFrames++; if (frames >= 90) { if (slowFrames > 55 && view.qid !== 'low') view.setQuality(view.qid === 'high' ? 'medium' : 'low'); frames = slowFrames = 0; } }
}
// ---------- Start ----------
try {
  const test = document.createElement('canvas').getContext('webgl2'); if (!test) throw new Error('It needs WebGL 2. Try a recent Chrome, Edge, Firefox or Safari, and turn on hardware acceleration in its settings.'); test.getExtension('WEBGL_lose_context')?.loseContext();
  view = new View(canvas); if (opts.quality) view.setQuality(opts.quality); view.post.exposure = opts.bright; setVolume(opts.volume); hud = new Hud(view.camera); ending = new Ending(view);
  const lines = ['Unlocking the house', 'Polishing the gnomes', 'Flattening the batteries', 'Checking the door. It is stuck']; await view.load((k) => { flair.loading(k); $('loading').querySelector('i').style.width = k * 100 + '%'; $('loadtext').textContent = lines[Math.min(3, Math.floor(k * 4))]; });
  kits = new KitScreen(opts, save, view.studio, career); record = new RecordScreen(career, (id) => kits.picture(kits.gun('gun', id, kits.opts.kits[opts.side][opts.slot[opts.side]]), 200, 76)); if (!opts.quality) opts.quality = null; opts.missions = tidyStars(opts.missions); missions = new MissionScreen(opts.missions); rooms = new Rooms(friends, opts, save, show); mapButtons(); requestAnimationFrame(frame); await flair.kick(() => { attract(); if (rooms.invited()) GO.friends(); else show('title'); }, false);
} catch (e) { console.error(e); show('broken'); $('brokentext').textContent = /WebGL/.test(e.message) ? e.message : `Something went wrong while loading (${e.message}). Reload the page to try again.`; }
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { game: { kits, career, friends, get playing() { return playing; }, get match() { return match; }, get view() { return view; }, get screen() { return screen; }, get ending() { return ending; }, get demo() { return demo; }, press, release, down, opts, turn: (a, b) => { yaw = a; pitch = b; }, GO, names, keys } });
