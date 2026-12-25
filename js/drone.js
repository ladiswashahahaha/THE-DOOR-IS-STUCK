// The attackers' drones: toy trucks with a camera taped on. They scout during the setup, come in through the pet flap in
// a door, and a mark puts a defender on the whole team's screens for a while. No graphics in here.
const R = 0.11, TALL = 0.16, EYE = 0.15, SPEED = 3.3, MARK_FAR = 24, STAYS = 7;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Drone {
  constructor(m, f) { Object.assign(this, { m, f, team: f.team, alive: true, back: 0, vx: 0, vz: 0, vy: 0, pitch: 0, roll: 0, spun: 0, wait: 0, marks: 0, was: {}, way: null, think: 0, target: null }); this.n = m.drones.length; this.place(); }
  /** In front of an outside door, on the side of the attackers. */
  place() {
    const { m, f } = this, who = this.n, near = m.world.openings.filter((o) => o.ext && o.type === 'door' && Math.abs(o.y ?? 0) < 0.5).sort((a, b) => Math.hypot(a.x - m.gate.x, a.z - m.gate.z) - Math.hypot(b.x - m.gate.x, b.z - m.gate.z)), o = near[Math.min(near.length - 1, who % 2)];
    if (!o) { Object.assign(this, { x: f.x, z: f.z, y: f.y, yaw: f.yaw }); return; }
    const x = o.axis === 'x', at = o.at ?? (x ? o.z : o.x), out = Math.sign(at - (x ? m.world.middle?.z ?? 8 : m.world.middle?.x ?? 12)) || 1, side = who === 2 ? 0.35 : 0;
    Object.assign(this, x ? { x: o.x + side, z: at + out * (who === 2 ? 2.1 : 1.5), yaw: out > 0 ? 0 : Math.PI } : { x: at + out * (who === 2 ? 2.1 : 1.5), z: o.z + side, yaw: out > 0 ? Math.PI / 2 : -Math.PI / 2 }); this.y = this.floor(m.gate.y ?? 0); this.vx = this.vz = this.vy = this.pitch = 0;
  }
  floor(y) { return this.m.world.floorAt?.(this.x, this.z, y) ?? 0; }
  get eye() { return { x: this.x - Math.sin(this.yaw) * 0.05, y: this.y + EYE, z: this.z - Math.cos(this.yaw) * 0.05 }; }
  look() { const c = Math.cos(this.pitch); return { x: -Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * c }; }
  step(dt, i) {
    if (!this.alive) { if ((this.back -= dt) <= 0) { this.alive = true; this.place(); this.m.emit('droneUp', { d: this }); } return; }
    i ??= this.drive(dt); const { m } = this; this.wait = Math.max(0, this.wait - dt); this.yaw = i.yaw; this.pitch = clamp(i.pitch, -0.7, 1.1);
    const l = Math.max(1, Math.hypot(i.x, i.z)), c = Math.cos(this.yaw), s = Math.sin(this.yaw), tx = ((i.x * c * 0.6 + i.z * s) / l) * SPEED, tz = ((-i.x * s * 0.6 + i.z * c) / l) * SPEED, up = this.y > this.floor(this.y + 0.1) + 0.02, k = 1 - Math.exp(-(up ? 1 : 6) * dt), ox = this.x, oz = this.z;
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.settle();
    if (i.vault && !this.was.vault && !up) { this.vy = 2.9; m.emit('droneHop', { d: this }); }
    this.vy -= 11 * dt; this.y += this.vy * dt; const g = this.floor(this.y + 0.15); if (this.y <= g) { if (this.vy < -2) m.emit('clink', { at: { x: this.x, y: g, z: this.z } }); this.y = g; this.vy = 0; }
    const went = Math.hypot(this.x - ox, this.z - oz); this.pace = dt ? went / dt : 0; this.spun += (went * Math.sign(-(this.vx * s + this.vz * c)) || 0) / 0.042; if (this.pace > 0.6 && (this.hum = (this.hum ?? 0) - dt) <= 0) { this.hum = 0.5; m.noises.push({ x: this.x, z: this.z, y: this.y, r: 5, team: this.team, by: this.f, at: m.time }); }
    if (i.fire && !this.was.fire && this.wait <= 0) this.mark(); this.was = { ...i };
  }
  /** Walls, as far as they matter to something this low. Shut doors have a flap in them. */
  settle() { const w = this.m.world, shut = w.walls.filter((d) => d.kind === 'door' && !d.open && Math.abs((d.axis === 'x' ? this.x : this.z) - (d.from + d.to) / 2) < 0.75 && Math.abs((d.axis === 'x' ? this.z : this.x) - d.at) < 0.6); for (const d of shut) d.open = true; w.settle(this, this.y - 0.2, TALL + 0.2, R); for (const d of shut) d.open = false; }
  /** Whoever is nearest to the middle of the picture gets marked. */
  mark() {
    const { m } = this, e = this.eye, d = this.look(); let best = null, off = 0.2; this.wait = 0.35;
    for (const o of m.fighters) { if (!o.alive || o.team === this.team) continue; const c = o.chest, x = c.x - e.x, y = c.y - e.y, z = c.z - e.z, far = Math.hypot(x, y, z); if (far > MARK_FAR) continue; const a = Math.acos(clamp((x * d.x + y * d.y + z * d.z) / far, -1, 1)); if (a < off + 0.25 / far && m.world.clear(e, c)) { off = a; best = o; } }
    if (best) { this.marks++; m.ping(this.team, best, STAYS); m.tell(this.team, best); } m.emit('mark', { d: this, f: best });
  }
  hit(by) { if (!this.alive) return; this.alive = false; this.back = 2.5; this.m.emit('droneDown', { d: this, by, at: { x: this.x, y: this.y + 0.08, z: this.z } }); }
  /** A bot at the controls: goes looking for defenders, room by room. */
  drive(dt) {
    const { m } = this; this.think -= dt; const foes = m.fighters.filter((o) => o.team !== this.team && o.alive); let x = 0, z = 0, fire = false, want = this.yaw, pitch = this.pitch;
    if (!this.way || !this.way.length || this.think <= 0) { this.think = 9 + m.random() * 5; this.target = foes[Math.floor(m.random() * foes.length)]; const way = this.target ? m.world.path(this.x, this.z, this.target.x, this.target.z, null, this.y, this.target.y) : null; this.way = way && !way.some((p) => p.via?.type === 'window') ? way : [{ x: this.x + (m.random() - 0.5) * 4, z: this.z + (m.random() - 0.5) * 4 }]; this.stop = 0; }
    const seen = foes.find((o) => Math.hypot(o.x - this.x, o.z - this.z) < 7 && m.world.clear(this.eye, o.chest));
    if (seen && (this.watch = (this.watch ?? 0) + dt) < 3.5) { const c = seen.chest, e = this.eye, dx = c.x - e.x, dz = c.z - e.z; want = Math.atan2(-dx, -dz); pitch = Math.atan2(c.y - e.y, Math.hypot(dx, dz)); fire = this.watch > 0.8 && Math.abs(gap(this.yaw, want)) < 0.1 && this.wait <= 0 && Math.floor(this.watch * 2) !== Math.floor((this.watch - dt) * 2); if (Math.hypot(dx, dz) > 3) z = -0.4; }
    else { if (!seen) this.watch = 0; const p = this.way[0]; pitch = 0.12; if (p) { const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz); if (d < 0.25) this.way.shift(); else { want = Math.atan2(-dx, -dz); z = Math.abs(gap(this.yaw, want)) < 0.5 ? -0.75 : 0; } if ((this.pace ?? 0) < 0.15 && z) { if ((this.stop += dt) > 1.2) this.way = null; } else this.stop = 0; } }
    return { x, z, yaw: this.yaw + clamp(gap(this.yaw, want), -dt * 4, dt * 4), pitch: this.pitch + clamp(pitch - this.pitch, -dt * 2, dt * 2), fire, vault: false };
  }
}
