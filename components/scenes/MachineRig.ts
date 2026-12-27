import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dressModel } from '@/lib/materials/surface';
import type { MachinePart } from '@/store/experienceStore';

interface Movable { obj: THREE.Object3D; base: THREE.Vector3; v: THREE.Vector3; delay: number }

/** FORGE M1. Static geometry is merged per material (one draw call each); the explode groups move as units. */
export class MachineRig {
  root = new THREE.Group();
  movables: Movable[] = [];
  anchors: Record<string, THREE.Vector3> = {};
  slots: Record<string, THREE.Vector3> = {};
  explode = 0;           // 0..1 animated by GSAP
  glass: THREE.Material[] = [];

  constructor(gltfScene: THREE.Object3D, cache: Map<string, THREE.Material>) {
    dressModel(gltfScene, cache);
    gltfScene.updateMatrixWorld(true);
    for (const child of [...gltfScene.children]) {
      const n = child.name;
      if (n.startsWith('a_')) { this.anchors[n.slice(2)] = child.getWorldPosition(new THREE.Vector3()); continue; }
      if (n.startsWith('slot_')) { this.slots[n.slice(5)] = child.getWorldPosition(new THREE.Vector3()); continue; }
      if (!n.startsWith('m1_')) continue;
      const g = new THREE.Group(); g.name = n;
      merge(child, g);
      this.root.add(g);
      let v: number[] | undefined;
      try { v = JSON.parse(child.userData.forge ?? '{}').explode; } catch { /* static */ }
      if (v) this.movables.push({ obj: g, base: g.position.clone(), v: new THREE.Vector3(...v), delay: { m1_roof: 0.0, m1_door: 0.08, m1_door_glass: 0.16, m1_side_l: 0.1, m1_side_r: 0.1, m1_glass_l: 0.2, m1_glass_r: 0.2, m1_back: 0.14, m1_material: 0.24 }[n] ?? 0 });
    }
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const t = (m.material as THREE.Material).transparent; m.castShadow = !t; m.receiveShadow = true; if (t) { m.renderOrder = 5; this.glass.push(m.material as THREE.Material); } } });
  }

  update() {
    for (const mv of this.movables) {
      const k = THREE.MathUtils.clamp((this.explode - mv.delay) / (1 - mv.delay), 0, 1);
      const e = k * k * (3 - 2 * k);
      mv.obj.position.copy(mv.base).addScaledVector(mv.v, e);
    }
  }
  anchor(part: Exclude<MachinePart, null>) { return this.anchors[part] ?? new THREE.Vector3(0, 1.2, 0); }
}

/** Bake every mesh under `src` into world space and merge by material into `dst`. */
function merge(src: THREE.Object3D, dst: THREE.Group) {
  src.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const keep: THREE.InstancedMesh[] = [];
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if ((m as THREE.InstancedMesh).isInstancedMesh) { keep.push(m as THREE.InstancedMesh); return; }
    const g = m.geometry.clone();
    // normalise attributes so geometries merge (meshopt-quantised attributes come in as normalized ints)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const pos = g.getAttribute('position'); const nor = g.getAttribute('normal');
    const P = new Float32Array(pos.count * 3), N = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); if (nor) { N[i * 3] = nor.getX(i); N[i * 3 + 1] = nor.getY(i); N[i * 3 + 2] = nor.getZ(i); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.applyMatrix4(m.matrixWorld);
    const mat = m.material as THREE.Material;
    if (!byMat.has(mat)) byMat.set(mat, []);
    byMat.get(mat)!.push(g.index ? g : g);
  });
  for (const im of keep) { dst.attach(im); im.frustumCulled = false; }
  for (const [mat, geos] of byMat) {
    const idx = geos.map((g) => (g.index ? g : g.toNonIndexed()));
    const allIndexed = idx.every((g) => g.index);
    const merged = mergeGeometries(allIndexed ? idx : idx.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = `${dst.name}:${mat.name}`;
    dst.add(mesh);
  }
}
export { merge as mergeByMaterial };
