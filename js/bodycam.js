// The camera strapped to somebody's chest. It is a moment behind the gun, swings past and settles, and goes up and down
// with every step. shake: how much of all that, from the settings.
import { Euler, Quaternion } from 'three';

const gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A spring that follows a moving goal. */
const pull = (s, to, stiff, calm, dt) => { const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((to - s.x) * stiff * stiff - 2 * calm * stiff * s.v) * h; s.x += s.v * h; } return s.x; };
const drift = (t, a) => Math.sin(t * 0.71 + a) * 0.5 + Math.sin(t * 1.63 + a * 2.1) * 0.3 + Math.sin(t * 3.1 + a * 3.7) * 0.12;

export class Bodycam {
  constructor() { this.reset(null); }
  reset(f) { const z = () => ({ x: 0, v: 0 }); Object.assign(this, { f, walk: 0, time: 0, yaw: f?.yaw ?? 0, pitch: f?.pitch ?? 0, s: { yaw: z(), pitch: z(), roll: z(), y: z(), hitX: z(), hitZ: z(), side: z(), ahead: z() }, off: { yaw: 0, pitch: 0 }, last: null }); }
  /** A knock: from a bullet, a blast, a kick or a landing. */
  jolt(up, side = 0, down = 0) { this.s.hitX.v += up; this.s.hitZ.v += side; this.s.y.v -= down; }
  /** Puts the camera where it is this frame. Returns how far the gun points from its middle. */
  step(camera, f, yaw, pitch, dt, { shake = 0.7, fov = 78, stun = 0, blast = 0 } = {}) {
    if (this.f !== f) this.reset(f); this.time += dt; const { s } = this, ads = f.ads * f.ads * (3 - 2 * f.ads), loose = (1 - ads * 0.86) * (0.35 + shake * 0.65), speed = Math.min(5, Math.hypot(f.vx, f.vz)), run = f.running ? 1 : 0, t = this.time;
    // the lens turns after the gun
    const most = 0.035 + 0.12 * loose, stiff = 15 + ads * 26; this.dy = (this.dy ?? 0) + gap(this.wasYaw ?? yaw, yaw); this.wasYaw = yaw; pull(s.yaw, this.dy, stiff, 0.82, dt); pull(s.pitch, pitch, stiff, 0.85, dt);
    if (Math.abs(this.dy - s.yaw.x) > most) s.yaw.x = this.dy - Math.sign(this.dy - s.yaw.x) * most; if (Math.abs(pitch - s.pitch.x) > most) s.pitch.x = pitch - Math.sign(pitch - s.pitch.x) * most;
    const lagY = s.yaw.x - this.dy, lagP = s.pitch.x - pitch;
    this.walk += dt * speed * (run ? 2.15 : 2.75); const w = Math.min(1, speed / 2.6) * (1 + run * 0.9) * (1 - f.low * 0.35) * (0.25 + shake * 0.95) * (1 - ads * 0.75), a = this.walk, c = Math.cos(yaw), n = Math.sin(yaw), right = f.vx * c - f.vz * n, ahead = -(f.vx * n + f.vz * c);
    pull(s.side, right, 7, 0.6, dt); pull(s.ahead, ahead, 7, 0.55, dt); pull(s.hitX, 0, 13, 0.36, dt); pull(s.hitZ, 0, 11, 0.36, dt); pull(s.y, 0, 14, 0.5, dt); pull(s.roll, clamp(lagY * 0.9, -0.1, 0.1) - (right / 4.5) * 0.02, 9, 0.6, dt);
    const e = f.sight, breathe = 1 - ads * 0.6, x = Math.cos(a) * 0.014 * w, y = (Math.cos(a * 2 + 0.4) * 0.019 - Math.max(0, Math.cos(a * 2 + 2.2)) ** 4 * 0.012) * w + Math.sin(t * 1.5) * 0.003 * breathe + clamp(s.y.x, -0.25, 0.1), j = (blast * blast * 0.05 + stun * 0.006) * 2, r = () => (Math.random() - 0.5) * j;
    camera.position.set(e.x + c * x, e.y + y, e.z - n * x);
    const cy = yaw + lagY + (drift(t, 1) * 0.0055 * shake + Math.cos(a) * 0.0085 * w) * breathe + r(), cp = pitch + lagP + (drift(t, 5) * 0.005 * shake + Math.cos(a * 2 + 1.1) * 0.0075 * w) * breathe + clamp(s.hitX.x, -0.5, 0.5) - (s.ahead.v * 0.0011 * shake) + r(), cr = -f.lean * 0.17 + s.roll.x * loose * 1.6 + Math.cos(a + 0.5) * 0.0095 * w + drift(t, 9) * 0.004 * shake + clamp(s.hitZ.x, -0.5, 0.5) + r();
    camera.rotation.set(cp, cy, cr); const z = 1 + (f.stats.zoom - 1) * ads, want = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / z) * 180) / Math.PI + run * 3; if (Math.abs(camera.fov - want) > 0.02) { camera.fov += (want - camera.fov) * (1 - Math.exp(-18 * dt)); camera.updateProjectionMatrix(); }
    // where the gun points, seen from the camera
    const q = (this.q ??= new Quaternion()).setFromEuler((this.e ??= new Euler(0, 0, 0, 'YXZ')).set(cp, cy, cr)).invert(), g = (this.g ??= new Quaternion()).setFromEuler(this.e.set(pitch, yaw, 0)); q.multiply(g); this.e.setFromQuaternion(q); this.off.yaw = this.e.y; this.off.pitch = this.e.x; return this.off;
  }
}
