// Camera director: a list of shots on the journey timeline. Each shot is resolved every frame from live anchors
// (the hero component, the dive point on its surface, the nozzle, the build position, the machine), so the
// camera stays locked to moving subjects. Between shots: centripetal Catmull-Rom through the neighbouring shot
// positions and targets, eased per segment so the camera settles on each shot (weight, no sudden turns).
import * as THREE from 'three';
import { inOut } from '@/lib/animation/ease';

export interface Anchors {
  hero: THREE.Vector3;          // hero impeller centre
  heroN: THREE.Vector3;         // hero face normal (towards camera)
  dive: THREE.Vector3;          // point on the impeller face the camera dives into
  tip: THREE.Vector3;           // nozzle exit
  surf: THREE.Vector3;          // where the jet lands
  part: THREE.Vector3;          // build part origin (on the turntable)
  portrait: boolean;
}
export interface Shot { p: number; fov: number; at: (a: Anchors) => { pos: THREE.Vector3; tgt: THREE.Vector3 } }

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const off = (a: THREE.Vector3, x: number, y: number, z: number) => a.clone().add(V(x, y, z));
// portrait: pull back and lift the subject into the upper-middle of the frame
const P = (a: Anchors, land: THREE.Vector3, port: THREE.Vector3) => (a.portrait ? port : land);

export const SHOTS: Shot[] = [
  // 01 Overview: product photography. Subject right of centre, headline left.
  { p: 0.0, fov: 28, at: (a) => ({ pos: P(a, off(a.hero, -0.08, 0.1, 0.78), off(a.hero, 0, 0.02, 1.25)), tgt: P(a, off(a.hero, -0.13, -0.005, 0), off(a.hero, 0, -0.14, 0)) }) },
  { p: 0.09, fov: 27, at: (a) => ({ pos: P(a, off(a.hero, -0.02, 0.09, 0.6), off(a.hero, 0.02, 0.04, 1.05)), tgt: P(a, off(a.hero, -0.08, 0, 0), off(a.hero, 0, -0.1, 0)) }) },
  // 02 Material: extreme macro. Approach the face, then sink into the surface.
  { p: 0.16, fov: 26, at: (a) => ({ pos: a.dive.clone().addScaledVector(a.heroN, 0.1).add(V(0.04, 0.02, 0.02)), tgt: a.dive.clone() }) },
  { p: 0.205, fov: 24, at: (a) => ({ pos: a.dive.clone().addScaledVector(a.heroN, 0.018).add(V(0.004, 0.002, 0)), tgt: a.dive.clone() }) },
  { p: 0.245, fov: 32, at: (a) => ({ pos: a.dive.clone().addScaledVector(a.heroN, 0.004).add(V(0.0015, 0.0, 0.002)), tgt: a.dive.clone().addScaledVector(a.heroN, -0.02) }) },
  // 03 Process: follow the stream, pull back to reveal the nozzle
  { p: 0.29, fov: 30, at: (a) => ({ pos: off(a.surf, 0.018, 0.012, 0.03), tgt: off(a.surf, 0, 0.012, 0) }) },
  { p: 0.335, fov: 30, at: (a) => ({ pos: P(a, off(a.tip, 0.2, 0.1, 0.45), off(a.tip, 0.08, 0.06, 0.7)), tgt: P(a, off(a.tip, -0.08, 0.13, 0), off(a.tip, 0, 0.0, 0)) }) },
  { p: 0.385, fov: 30, at: (a) => ({ pos: P(a, off(a.tip, 0.32, 0.16, 0.62), off(a.tip, 0.14, 0.1, 0.9)), tgt: P(a, off(a.tip, -0.12, 0.14, 0), off(a.tip, 0, 0.04, 0)) }) },
  // 04 Formation: industrial documentary, robot + platform + part
  { p: 0.43, fov: 36, at: (a) => ({ pos: P(a, off(a.part, 0.42, 0.34, 0.6), off(a.part, 0.25, 0.42, 0.66)), tgt: P(a, off(a.part, -0.3, 0.12, -0.08), off(a.part, -0.18, 0.06, -0.05)) }) },
  { p: 0.5, fov: 34, at: (a) => ({ pos: P(a, off(a.part, 0.3, 0.32, 0.6), off(a.part, 0.16, 0.4, 0.64)), tgt: P(a, off(a.part, -0.18, 0.07, 0), off(a.part, -0.1, 0.02, 0)) }) },
  { p: 0.56, fov: 30, at: (a) => ({ pos: P(a, off(a.part, 0.12, 0.26, 0.5), off(a.part, 0.05, 0.36, 0.62)), tgt: P(a, off(a.part, -0.06, 0.04, 0), off(a.part, 0, -0.02, 0)) }) },
  // 05 Precision: technical inspection, part centred
  { p: 0.615, fov: 28, at: (a) => ({ pos: P(a, off(a.part, -0.02, 0.24, 0.44), off(a.part, 0, 0.36, 0.66)), tgt: P(a, off(a.part, 0.07, 0.035, 0), off(a.part, 0, -0.02, 0)) }) },
  { p: 0.7, fov: 28, at: (a) => ({ pos: P(a, off(a.part, -0.06, 0.22, 0.42), off(a.part, 0, 0.34, 0.64)), tgt: P(a, off(a.part, 0.06, 0.035, 0), off(a.part, 0, -0.02, 0)) }) },
  // 06 Systems: automotive reveal, out through the front glass to a three-quarter view
  { p: 0.75, fov: 32, at: (a) => ({ pos: P(a, V(0.55, 1.35, 1.25), V(0.4, 1.4, 1.6)), tgt: P(a, V(0.1, 1.12, 0), V(0.2, 1.1, 0)) }) },
  { p: 0.805, fov: 34, at: (a) => ({ pos: P(a, V(3.6, 1.55, 2.05), V(3.4, 1.6, 2.15)), tgt: P(a, V(-0.25, 1.15, 0), V(-0.1, 1.25, 0)) }) },
  { p: 0.86, fov: 34, at: (a) => ({ pos: P(a, V(4.4, 1.6, 1.85), V(4.4, 1.7, 2.05)), tgt: P(a, V(-0.1, 1.15, 0), V(0.0, 1.3, 0)) }) },
  // 07 Deployment: through the opening, then rise into an architectural aerial
  { p: 0.9, fov: 38, at: () => ({ pos: V(1.6, 1.7, 2.2), tgt: V(-0.6, 1.2, 0) }) },
  { p: 0.925, fov: 40, at: () => ({ pos: V(1.2, 1.9, 6.5), tgt: V(-0.2, 1.3, 0) }) },
  { p: 0.96, fov: 38, at: (a) => ({ pos: P(a, V(12, 9, 22), V(10, 11, 30)), tgt: V(-1, 1.0, 0) }) },
  { p: 1.0, fov: 34, at: (a) => ({ pos: P(a, V(34, 30, 62), V(30, 38, 84)), tgt: P(a, V(-4, 0, -6), V(-2, -4, -4)) }) },
];

const _p: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _t: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function cr(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, t: number, out: THREE.Vector3) {
  // centripetal Catmull-Rom (alpha 0.5): no cusps or overshoot between unevenly spaced shots
  const a = 0.5;
  const d01 = Math.max(Math.pow(p0.distanceToSquared(p1), a * 0.5), 1e-6);
  const d12 = Math.max(Math.pow(p1.distanceToSquared(p2), a * 0.5), 1e-6);
  const d23 = Math.max(Math.pow(p2.distanceToSquared(p3), a * 0.5), 1e-6);
  const out1 = new THREE.Vector3(), out2 = new THREE.Vector3();
  // tangents
  const m1 = p1.clone().sub(p0).divideScalar(d01).sub(p2.clone().sub(p0).divideScalar(d01 + d12)).add(p2.clone().sub(p1).divideScalar(d12)).multiplyScalar(d12);
  const m2 = p2.clone().sub(p1).divideScalar(d12).sub(p3.clone().sub(p1).divideScalar(d12 + d23)).add(p3.clone().sub(p2).divideScalar(d23)).multiplyScalar(d12);
  const t2 = t * t, t3 = t2 * t;
  out1.copy(p1).multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(m1, t3 - 2 * t2 + t);
  out2.copy(p2).multiplyScalar(-2 * t3 + 3 * t2).addScaledVector(m2, t3 - t2);
  return out.copy(out1).add(out2);
}

export function evaluateShot(p: number, a: Anchors, out: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number }) {
  const S = SHOTS; const n = S.length;
  let i = 0; while (i < n - 2 && p > S[i + 1].p) i++;
  const u = inOut(Math.min(1, Math.max(0, (p - S[i].p) / (S[i + 1].p - S[i].p))));
  for (let k = -1; k <= 2; k++) {
    const s = S[Math.min(n - 1, Math.max(0, i + k))].at(a);
    _p[k + 1].copy(s.pos); _t[k + 1].copy(s.tgt);
  }
  cr(_p[0], _p[1], _p[2], _p[3], u, out.pos);
  cr(_t[0], _t[1], _t[2], _t[3], u, out.tgt);
  out.fov = S[i].fov + (S[i + 1].fov - S[i].fov) * u;
  return out;
}
