// From OOPSIE DAISIES. Aim help for thumbs: sticks and touch screens are slower and shakier than a mouse. It never shoots for you and never
// turns to somebody you aren't already nearly looking at. Close to an enemy your view turns slower, and it goes along
// a little with whoever walks across it. Never used with a mouse. No graphics in here.
export const HELP = {
  edge: 0.05,    // how far next to somebody it still works, in radians
  far: 70,       // and how far away
  slow: 0.5,     // how much slower you turn when you're right on them
  follow: 0.55,  // how much of their movement your view follows
  centre: 0.9,   // how quickly it drifts to their middle, in radians per second at most
  versus: 0.5,   // against people it is half of all that
};
const swing = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Assist {
  constructor() { this.reset(); }
  /** slow: turn this much of what the thumb asks for. on: the target under the crosshair, or null, and how far away it is. */
  reset() { this.slow = 1; this.last = null; this.on = null; this.far = Infinity; return { yaw: 0, pitch: 0 }; }
  /**
   * targets: [{ key, at: its middle, size: how big around that }]. eye, yaw, pitch: how you look. clear(at): is nothing in between?
   * zoom: how far you're zoomed in. active: a thumb is moving or shooting; otherwise your view stays where it is.
   * Returns how far to turn: { yaw, pitch }.
   */
  step(dt, { targets, eye, yaw, pitch, clear, zoom = 1, strength = 1, active = true }) {
    let best = null;
    for (const t of targets) {
      const x = t.at.x - eye.x, y = t.at.y - eye.y, z = t.at.z - eye.z, far = Math.hypot(x, y, z);
      if (far > HELP.far || far < 0.6) continue;
      const to = { yaw: Math.atan2(-x, -z), pitch: Math.asin(y / far) }, side = swing(to.yaw - yaw) * Math.cos(pitch), up = to.pitch - pitch;
      const off = Math.hypot(side, up), size = Math.min(0.5, t.size / far), reach = size + HELP.edge / zoom;
      if (off < reach && !(best?.off / best?.reach < off / reach)) best = { t, to, side, up, off, size, reach, far };
    }
    if (!best || !clear(best.t.at)) return this.reset();
    const { t, to, side, up, off, size, reach } = best, near = 1 - off / reach, turn = { yaw: 0, pitch: 0 };
    this.slow = 1 - HELP.slow * strength * Math.min(1, near * 2);
    if (active && dt > 0) {
      if (this.last?.key === t.key) { // goes along with them, but not when they are suddenly somewhere else
        const moved = [swing(to.yaw - this.last.yaw), to.pitch - this.last.pitch];
        if (Math.hypot(...moved) < 6 * dt) { turn.yaw += moved[0] * HELP.follow * strength; turn.pitch += moved[1] * HELP.follow * strength; }
      }
      if (off > size * 0.35) { const pull = Math.min(off * 5, HELP.centre) * strength * dt / off; turn.yaw += (side / Math.max(0.2, Math.cos(pitch))) * pull; turn.pitch += up * pull; }
    }
    this.last = { key: t.key, ...to }; this.on = off < size * 0.85 ? t : null; this.far = best.far;
    return turn;
  }
}
