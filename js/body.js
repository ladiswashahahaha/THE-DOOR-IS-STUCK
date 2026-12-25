// A person's skeleton: where the joints are, bending arms and legs so hands and feet end up where they should, hands that
// close round things, and the recorded walks and runs. people.js uses it for everyone you see, hands.js for your own arms.
import * as THREE from 'three';
import { MOVES } from './moves.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
export const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, gap = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const SIDES = ['L', 'R'];
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), t1 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), e1 = new THREE.Euler();
export const euler = (x, y, z, o = 'YXZ') => new THREE.Quaternion().setFromEuler(e1.set(x, y, z, o));
/** The turn that lays one direction, and roughly a second one, onto two others. */
function basis(m, dir, pole) { t3.copy(dir).normalize(); t4.copy(pole).addScaledVector(t3, -pole.dot(t3)); if (t4.lengthSq() < 1e-6) t4.set(t3.y, -t3.x, 0.001); t4.normalize(); return m.makeBasis(t3, t4, t1.crossVectors(t3, t4)); }
export function lay(out, rest, restPole, dir, pole) { basis(m1, rest, restPole); basis(m2, dir, pole); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); }

const PARENT = { Spine: 'Pelvis', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' };
for (const s of SIDES) { Object.assign(PARENT, { [s + 'Clavicle']: 'Spine2', [s + 'UpperArm']: s + 'Clavicle', [s + 'Forearm']: s + 'UpperArm', [s + 'Hand']: s + 'Forearm', [s + 'Thigh']: 'Pelvis', [s + 'Calf']: s + 'Thigh', [s + 'Foot']: s + 'Calf', [s + 'Toe0']: s + 'Foot' }); for (let k = 0; k < 5; k++) { PARENT[`${s}Finger${k}`] = s + 'Hand'; PARENT[`${s}Finger${k}1`] = `${s}Finger${k}`; PARENT[`${s}Finger${k}2`] = `${s}Finger${k}1`; } }

/** Where the joints are when standing straight, arms out. Filled in from the first model: x: its left, y: up, z: forward. */
export const J = {}; export const LIMB = {}; const HAND = {};
export function measure(rig) {
  if (J.Pelvis) return; const at = {}; rig.traverse((o) => { if (o.isBone) at[o.name.replace(/_\d+$/, '')] = o; });
  J.Pelvis = at.Pelvis.position.clone(); for (const [n, p] of Object.entries(PARENT)) J[n] = J[p].clone().add(at[n].position);
  const limb = (a, b, c) => { const line = J[c].clone().sub(J[a]).normalize(), out = J[b].clone().sub(J[a]); out.addScaledVector(line, -out.dot(line)).normalize(); const seg = (p, q) => ({ dir: J[q].clone().sub(J[p]).normalize(), len: J[p].distanceTo(J[q]), pole: out }); return [seg(a, b), seg(b, c)]; };
  for (const s of SIDES) {
    LIMB['arm' + s] = limb(s + 'UpperArm', s + 'Forearm', s + 'Hand'); LIMB['leg' + s] = limb(s + 'Thigh', s + 'Calf', s + 'Foot');
    // the hand: which way the fingers go, which side the thumb is on, and which way the palm faces
    const f = J[s + 'Finger2'].clone().sub(J[s + 'Hand']).normalize(), side = J[s + 'Finger1'].clone().sub(J[s + 'Finger4']); side.addScaledVector(f, -side.dot(f)).normalize(); const palm = f.clone().cross(side).multiplyScalar(s === 'L' ? 1 : -1);
    const bend = {}; for (let k = 0; k < 5; k++) for (const [n, m] of [['', '1'], ['1', '2'], ['2', '2']]) { const d = J[`${s}Finger${k}${m}`].clone().sub(J[`${s}Finger${k}${n === '2' ? '1' : n}`]).normalize(); bend[`${k}${n}`] = k ? d.cross(palm).normalize() : d.cross(palm.clone().multiplyScalar(0.55).addScaledVector(side, -0.8)).normalize(); }
    HAND[s] = { f, side, palm, bend, middle: f.clone().multiplyScalar(J[s + 'Finger2'].distanceTo(J[s + 'Hand']) * 0.86).addScaledVector(palm, 0.028) };
  }
}
/** Turns a hand so its fingers point along f, thumb side towards side. */
export function handTurn(s, f, side) { return lay(Q(), HAND[s].f, HAND[s].side, f, side); }
/** From the middle of the palm back to the wrist. */
export const wristFor = (s, palm, turn) => palm.clone().sub(t1.copy(HAND[s].middle).applyQuaternion(turn));

// How far each finger joint bends, in radians: thumb, index, middle, ring, little; three joints each.
export const GRASP = {
  grip: [[0.25, 0.35, 0.35], [0.35, 0.45, 0.2], [1.0, 1.25, 0.7], [1.05, 1.25, 0.7], [1.1, 1.2, 0.7]],
  trigger: [[0.25, 0.35, 0.35], [0.5, 0.75, 0.35], [1.0, 1.25, 0.7], [1.05, 1.25, 0.7], [1.1, 1.2, 0.7]],
  guard: [[0.05, 0.25, 0.2], [0.55, 0.8, 0.5], [0.6, 0.85, 0.5], [0.65, 0.85, 0.5], [0.7, 0.85, 0.5]],
  loose: [[0.1, 0.15, 0.15], [0.25, 0.3, 0.2], [0.32, 0.38, 0.25], [0.4, 0.42, 0.28], [0.46, 0.45, 0.3]],
  hold: [[0.3, 0.3, 0.25], [0.6, 0.7, 0.35], [0.65, 0.75, 0.4], [0.7, 0.8, 0.4], [0.75, 0.8, 0.4]],
};

/** One skeleton. Turns are given in the person's own space; the bones get theirs relative to each other. */
export class Body {
  constructor(rig) { measure(rig); this.rig = rig; this.bones = {}; rig.traverse((o) => { if (o.isBone) this.bones[o.name.replace(/_\d+$/, '')] = o; }); this.q = {}; this.p = {}; for (const n of ['Pelvis', ...Object.keys(PARENT)]) { this.q[n] = Q(); this.p[n] = J[n].clone(); } }
  turn(n, q) { const p = PARENT[n], b = this.bones[n]; this.q[n].copy(q); if (p) { this.p[n].copy(J[n]).sub(J[p]); const o = this.slide?.[n]; if (o) b.position.copy(this.p[n].add(o)); this.p[n].applyQuaternion(this.q[p]).add(this.p[p]); b.quaternion.copy(q1.copy(this.q[p]).invert().multiply(q)); } else b.quaternion.copy(q); return this.p[n]; }
  hips(at, q) { this.p.Pelvis.copy(at); this.bones.Pelvis.position.copy(at); this.turn('Pelvis', q); }
  /** From hips to head. shrug: how far each shoulder comes forward and up. */
  trunk(at, qp, qc, qh, shrug = null) {
    this.hips(at, qp); this.turn('Spine', q2.copy(qp).slerp(qc, 0.3)); this.turn('Spine1', q2.copy(qp).slerp(qc, 0.65)); this.turn('Spine2', qc); this.turn('Neck', q2.copy(qc).slerp(qh, 0.45)); this.turn('Head', qh);
    for (const s of SIDES) { const k = s === 'L' ? 1 : -1, [ahead, up] = shrug?.[s] ?? [0, 0]; this.turn(s + 'Clavicle', q2.copy(qc).multiply(euler(0, -k * ahead, k * up))); this.turn(s + 'UpperArm', this.q[s + 'Clavicle']); this.turn(s + 'Thigh', qp); }
  }
  /** Bends an arm or a leg so its end is at `to`. Gives where the end really is. */
  reach(kind, s, to, pole) {
    const [A, B, C] = kind === 'arm' ? ['UpperArm', 'Forearm', 'Hand'] : ['Thigh', 'Calf', 'Foot'], [s1, s2] = LIMB[kind + s], from = this.p[s + A], d = to.clone().sub(from), far = clamp(d.length(), Math.abs(s1.len - s2.len) + 0.03, (s1.len + s2.len) * 0.9985); d.normalize();
    const bend = Math.acos(clamp((s1.len ** 2 + far ** 2 - s2.len ** 2) / (2 * s1.len * far), -1, 1)), out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), u = d.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend)), mid = from.clone().addScaledVector(u, s1.len), end = from.clone().addScaledVector(d, far), l = end.clone().sub(mid).normalize();
    this.turn(s + A, lay(q2, s1.dir, s1.pole, u, out).clone()); this.turn(s + B, lay(q2, s2.dir, s2.pole, l, out).clone()); this.turn(s + C, this.q[s + B]); return end;
  }
  /** The hand's own turn. The forearm follows half of the twist, as real ones do. */
  hand(s, turn) {
    const d = LIMB['arm' + s][1].dir, F = s + 'Forearm', r = this.q[F].clone().invert().multiply(turn), a = clamp(2 * Math.atan2(r.x * d.x + r.y * d.y + r.z * d.z, r.w), -Math.PI * 2, Math.PI * 2), tw = Math.atan2(Math.sin(a), Math.cos(a));
    this.turn(F, this.q[F].clone().multiply(Q().setFromAxisAngle(d, tw * 0.55))); this.turn(s + 'Hand', turn);
  }
  /** Closes the fingers. b and k: part of the way to another grasp. */
  grasp(s, a, b = null, k = 0) { const H = HAND[s]; for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) { const n = `${f}${j || ''}`, x = mix(GRASP[a][f][j], b ? GRASP[b][f][j] : GRASP[a][f][j], k); this.bones[`${s}Finger${n}`].quaternion.setFromAxisAngle(H.bend[n], x); } }
}

// ---------- Recorded movement ----------
const GAITS = ['slow', 'walk', 'fast', 'jog', 'run', 'sprint'].map((n) => ({ ...MOVES[n], pace: MOVES[n].long / MOVES[n].time }));
const qa = Q(), qb = Q(), qc = Q(), qd = Q();
function turnAt(g, i, j, k, o, out) { return out.fromArray(g.rows[i], o).slerp(qb.fromArray(g.rows[j], o), k); }
/** The body at a moment in a stride (0 to 1) at some speed: { hips, pelvis, chest, head, L, R }, feet relative to a body that stands still. */
export function stride(speed, phase, out) {
  out ??= { hips: V(), pelvis: Q(), chest: Q(), head: Q(), L: { at: V(), turn: Q(), toes: Q() }, R: { at: V(), turn: Q(), toes: Q() } };
  let n = 0; while (n < GAITS.length - 2 && GAITS[n + 1].pace < speed) n++; const A = GAITS[n], B = GAITS[n + 1], w = clamp((speed - A.pace) / (B.pace - A.pace), 0, 1), N = A.rows.length, t = (((phase % 1) + 1) % 1) * N, i = Math.floor(t) % N, j = (i + 1) % N, k = t - Math.floor(t);
  const num = (o) => mix(mix(A.rows[i][o], A.rows[j][o], k), mix(B.rows[i][o], B.rows[j][o], k), w), quat = (o, q) => { turnAt(A, i, j, k, o, qa); turnAt(B, i, j, k, o, qc); return q.copy(qa).slerp(qc, w); };
  out.long = mix(A.long, B.long, w); out.hips.set(num(0), num(1), num(2)); quat(3, out.pelvis); quat(7, out.chest); quat(11, out.head); let o = 15; for (const s of SIDES) { const f = out[s]; f.at.set(num(o), num(o + 1), num(o + 2)); quat(o + 3, f.turn); quat(o + 7, f.toes); o += 11; } return out;
}
/** Standing about and breathing. */
export function breath(time, out) {
  out ??= { hips: V(), pelvis: Q(), chest: Q(), head: Q() }; const g = MOVES.idle, N = g.rows.length, t = ((time / g.time) % 1) * N, i = Math.floor(t) % N, j = (i + 1) % N, k = t - Math.floor(t), a = g.rows[i], b = g.rows[j]; out.hips.set(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)); turnAt(g, i, j, k, 3, out.pelvis); turnAt(g, i, j, k, 7, out.chest); turnAt(g, i, j, k, 11, out.head); void qd; return out;
}
