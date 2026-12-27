import * as THREE from 'three';
import { dressModel } from '@/lib/materials/surface';
import { bakeLocal } from '@/lib/geometry';

/** The 4-axis positioning arm with the deposition head. Analytic IK keeps the nozzle vertical above any target,
 *  so the head follows the build path without the joints ever passing through each other. */
export class RobotRig {
  root: THREE.Object3D;
  j1: THREE.Object3D; j2: THREE.Object3D; j3: THREE.Object3D; j4: THREE.Object3D; tool: THREE.Object3D;
  nozzle: THREE.Object3D;
  L = { L0: 0.3, L1: 0.55, L2: 0.48, L3: 0.1, shx: 0.07, tip: 0.226 };
  casing: THREE.Mesh[] = [];
  cutMats: THREE.Material[] = [];
  path: THREE.Object3D[] = [];
  clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  q = { yaw: 0, sh: 0, el: 0, wr: 0 };
  private tmp = new THREE.Vector3();
  anchors: Record<'feed' | 'accel' | 'deposit', THREE.Object3D> = {} as never;

  constructor(gltfScene: THREE.Object3D, cache: Map<string, THREE.Material>) {
    this.root = gltfScene;
    bakeLocal(this.root);
    dressModel(this.root, cache);
    const get = (n: string) => this.root.getObjectByName(n)!;
    this.j1 = get('j1'); this.j2 = get('j2'); this.j3 = get('j3'); this.j4 = get('j4'); this.tool = get('tool'); this.nozzle = get('nozzle');
    try { Object.assign(this.L, JSON.parse(this.j1.userData.forge)); } catch { /* defaults */ }
    // cutaway: the outer casing, housing and barrel are clipped; the internal channel only shows when cut
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      const n = m.name;
      if (/^(casing_|n_body|n_barrel|n_clamp|n_mark|path_)/.test(n)) {
        const mat = (m.material as THREE.Material).clone();
        mat.clippingPlanes = [this.clip]; mat.side = THREE.DoubleSide; mat.clipShadows = true;
        // keep the surface extension's uniforms working on the clone
        if ((m.material as THREE.Material).userData.u) { mat.userData.u = (m.material as THREE.Material).userData.u; mat.onBeforeCompile = (m.material as THREE.Material).onBeforeCompile; mat.customProgramCacheKey = (m.material as THREE.Material).customProgramCacheKey; }
        m.material = mat; this.cutMats.push(mat);
        if (n.startsWith('path_')) { this.path.push(m); m.visible = false; }
        else this.casing.push(m);
      }
    });
    const mk = (name: keyof RobotRig['anchors'], local: [number, number, number]) => {
      const a = new THREE.Object3D(); a.position.set(...local); this.nozzle.add(a); this.anchors[name] = a;
    };
    // nozzle local frame: origin at the flange, jet along +Y of the arm (the nozzle was flipped onto the flange)
    mk('feed', [-0.045, 0.05, 0]); mk('accel', [0, 0.16, 0.0]); mk('deposit', [0, 0.226, 0]);
  }

  /** Cutaway on/off amount (0..1): clipping plane sweeps in from outside the head to its axis. */
  setCut(amount: number, camera: THREE.Camera) {
    const axisP = this.nozzle.getWorldPosition(this.tmp).clone();
    const axisD = new THREE.Vector3(0, 1, 0).applyQuaternion(this.nozzle.getWorldQuaternion(new THREE.Quaternion())).normalize();
    const toCam = camera.position.clone().sub(axisP); toCam.sub(axisD.clone().multiplyScalar(toCam.dot(axisD))).normalize();
    const n = toCam.clone().negate();
    const offset = (1 - amount) * 0.06;              // 0.06 m: fully outside the head = no cut
    this.clip.setFromNormalAndCoplanarPoint(n, axisP.clone().add(toCam.multiplyScalar(offset)));
    const on = amount > 0.001;
    for (const m of this.cutMats) m.clippingPlanes = on ? [this.clip] : [];
    for (const p of this.path) p.visible = on;
  }

  /** IK: place the nozzle tip at world point `tip` (pointing straight down). Returns false if out of reach. */
  reach(tip: THREE.Vector3, out = this.q) {
    const { L0, L1, L2, L3, shx } = this.L;
    const w = this.root.worldToLocal(tip.clone()).add(new THREE.Vector3(0, L3 + this.L.tip, 0));
    const yaw = Math.atan2(-w.z, w.x);
    const d = Math.hypot(w.x, w.z) - shx, h = w.y - L0;
    const D2 = d * d + h * h;
    const c3 = THREE.MathUtils.clamp((D2 - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
    const q3 = Math.acos(c3);
    const q2 = Math.atan2(d, h) - Math.atan2(L2 * Math.sin(q3), L1 + L2 * Math.cos(q3));
    out.yaw = yaw; out.sh = q2; out.el = q3; out.wr = Math.PI - q2 - q3;
    return Math.abs(c3) < 1;
  }
  apply(q = this.q) {
    this.j1.rotation.set(0, q.yaw, 0);
    this.j2.rotation.set(0, 0, -q.sh);
    this.j3.rotation.set(0, 0, -q.el);
    this.j4.rotation.set(0, 0, -q.wr);
  }
  static lerp(a: RobotRig['q'], b: RobotRig['q'], t: number, out: RobotRig['q']) {
    out.yaw = a.yaw + (b.yaw - a.yaw) * t; out.sh = a.sh + (b.sh - a.sh) * t; out.el = a.el + (b.el - a.el) * t; out.wr = a.wr + (b.wr - a.wr) * t;
    return out;
  }
  tipWorld(out = new THREE.Vector3()) { return this.anchors.deposit.getWorldPosition(out); }
}
