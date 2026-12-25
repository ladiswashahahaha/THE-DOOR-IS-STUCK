// What you see when it is over for you: black at once after a bullet to the head; otherwise the floor, and everything
// getting darker until you have bled out. Then the replay from whoever did it (replay.js), and then your team.
import * as THREE from 'three';
import { Playback, Recorder } from './replay.js';
import { placeName } from './map.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, $ = (id) => document.getElementById(id);
const BLACK = { head: 1.5, bled: 0.8, quick: 0.5 }; // seconds of black before the replay
/** Things that change the building, or the score. They go on for real while you watch the replay. */
const REAL = new Set(['door', 'wall', 'glass', 'boarded', 'unboarded', 'sealed', 'cloud', 'boom', 'down', 'dead', 'up', 'finish']);
/** What is worth seeing and hearing again. The building itself stays as it is. */
const AGAIN = new Set(['shot', 'flesh', 'impact', 'hurt', 'down', 'step', 'land', 'vault', 'rope', 'windup', 'swing', 'reload', 'load', 'swap', 'torch', 'flash', 'burst', 'boom', 'clink', 'hammer', 'busy', 'gadget', 'ouch', 'slam', 'beep', 'drag', 'toss', 'pin', 'lie']);

export class Ending {
  constructor(view) { this.view = view; this.rec = new Recorder(); this.film = null; this.black = 0; this.stage = 'alive'; this.t = 0; this.turn = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); }
  /** A new round, or back to the menu. */
  reset() { this.stop(); this.rec = new Recorder(); this.black = 0; this.stage = 'alive'; this.t = 0; this.paint(); }
  stop() { if (!this.film) return; this.film = null; this.view.live(); }
  /** Not finished with you yet: the round waits for it. */
  get busy() { return this.stage !== 'alive' && this.stage !== 'done'; }
  /** Keeps what happened, and moves on. skip: the player pressed a button. */
  step(dt, m, me, skip) {
    this.rec.quick = m.quick;
    for (const e of m.events) if (e.f === me && e.type === 'down') this.rec.mark(me, me.diedBy); else if (e.f === me && e.type === 'dead' && e.finish) this.rec.mark(me, me.diedBy, me.diedAt);
    this.rec.take(m); this.t += dt; const go = (stage) => { this.stage = stage; this.t = 0; };
    if (me.alive) { if (this.stage !== 'alive') { this.stop(); this.rec = new Recorder(); go('alive'); } this.black = 0; } // somebody got them back on their feet
    else if (me.bleeding) { if (this.stage !== 'floor') go('floor'); const b = me.bleeding; this.black = smooth((b.t - b.time + 2.4) / 2.4); }
    else if (this.stage === 'alive' || this.stage === 'floor') { go('black'); this.black = 1; }
    else if (this.stage === 'black') { this.black = 1; if (this.t > (m.quick ? BLACK.quick : me.head ? BLACK.head : BLACK.bled) && (this.rec.full || this.t > 3)) { if (this.rec.worth) { this.film = new Playback(m, this.rec); this.view.rewind(this.film.match); go('film'); } else go('out'); } }
    else if (this.stage === 'film') { this.film.step(dt); this.black = 1 - smooth(this.t / 0.3); if (this.film.done || (skip && this.t > 0.4)) { this.stop(); go('out'); this.black = 1; } }
    else if (this.stage === 'out') { this.black = 1; go('done'); }
    else if (this.stage === 'done') this.black = 1 - smooth((this.t - 0.05) / 0.4); // onto a teammate by now
    if (this.busy && m.phase === 'end') m.clock = Math.max(m.clock, 2.4); // time to read who won
    this.paint();
  }
  /** The events to act on now: [match, events, seen by]. The real ones, or the few that matter plus the replay's. */
  sift(m) { const now = this.film.match; m.events = m.events.filter((e) => REAL.has(e.type)); now.events = now.events.filter((e) => AGAIN.has(e.type)); return now; }
  /** How far gone somebody on the floor is, 0 to 1. */
  gone(f) { return f.bleeding ? clamp(f.bleeding.t / f.bleeding.time, 0, 1) : f.dead ? 1 : 0; }
  /** Lying there: the camera falls with the body, then you can still turn your head a little. */
  floor(f, dt, yaw, pitch) {
    const b = this.view.people.chest(f); if (!b) return; const c = this.view.camera, t = f.bleeding?.t ?? 9, own = smooth((t - 1) / 1.1), k = 1 - Math.exp(-(own ? 7 : 16) * dt), y = f.y + 0.24 + Math.sin(t * 2.6) * 0.012;
    this.e.set(clamp(pitch * 0.6 + 0.12, -0.35, 0.75) + Math.sin(t * 2.6 + 1) * 0.014, yaw + Math.sin(t * 0.8) * 0.03, 0.42 + Math.sin(t * 0.6) * 0.04); this.turn.copy(b.turn).slerp(new THREE.Quaternion().setFromEuler(this.e), own);
    b.at.y += (y - b.at.y) * own; c.position.lerp(b.at, k); c.quaternion.slerp(this.turn, k);
  }
  paint() { const o = String(Math.round(this.black * 1000) / 1000); if (this.was !== o) { this.was = o; $('black').style.opacity = o; } $('banner').style.visibility = this.busy ? 'hidden' : ''; }
  /** What it says on the screen. Call it after the rest of the writing is done. */
  write(m, me, keys) {
    const w = $('watching'), say = (a, b) => { const t = a + b; w.hidden = false; if (w.dataset.t !== t) { w.dataset.t = t; const s = document.createElement('small'); s.textContent = b; w.replaceChildren(a, s); } };
    if (this.stage === 'floor') { $('hud').className = 'gone floor'; const b = me.bleeding; if (b.t > 1.2 || b.healer || b.by) say(b.healer ? `${b.healer.name} is patching you up` : b.by ? `${b.by.name} is dragging you` : `You are bleeding out, ${Math.ceil(b.time - b.t)} s`, `${keys.use} to let go`); }
    else if (this.film) { const k = this.film.killer; $('hud').className = 'gone replay'; $('unit').textContent = `REPLAY  BODYCAM ${k.id + 1}  ${k.name.toUpperCase()}`; say(`${k.name} got you`, `${me.how}${me.head ? ', in the head' : ''}, ${placeName(me.x, me.z, me.y)}. ${keys.fire} to skip.`); }
    else if (this.stage === 'black' || this.stage === 'out') $('hud').className = 'gone';
  }
}
