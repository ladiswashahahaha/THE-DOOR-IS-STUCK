// Draws the drones (see drone.js for what they do).
import * as THREE from 'three';

export class Drones {
  constructor(scene, models, match) {
    Object.assign(this, { scene, match, group: new THREE.Group(), list: [] }); scene.add(this.group);
    for (const d of match.drones) {
      const body = new THREE.Group(), truck = models.drone.clone(true); truck.rotation.y = Math.PI; body.add(truck); const wheels = [[-0.074, 0.066], [0.074, 0.066], [-0.074, -0.066], [0.074, -0.066]].map(([x, z]) => { const w = models.drone_wheel.clone(true); w.position.set(x, 0.042, z); body.add(w); return w; });
      body.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.group.add(body); this.list.push({ d, body, wheels, tilt: 0, vx: 0 });
    }
  }
  draw(dt) {
    for (const p of this.list) {
      const { d, body } = p; body.visible = d !== this.hidden && (d.alive || d.back > 0.02); if (!body.visible) continue;
      body.position.set(d.x, d.y, d.z); body.rotation.order = 'YXZ'; const v = Math.hypot(d.vx, d.vz), push = dt ? (v - p.vx) / Math.max(dt, 0.004) : 0; p.vx = v; p.tilt += (Math.max(-0.12, Math.min(0.12, push * 0.012)) - p.tilt) * (1 - Math.exp(-9 * dt)); body.rotation.set(d.alive ? p.tilt : 0, d.yaw, d.alive ? 0 : 2.6); if (!d.alive) body.position.y += 0.12; for (const w of p.wheels) w.rotation.x = -d.spun;
    }
  }
  dispose() { this.scene.remove(this.group); }
}
