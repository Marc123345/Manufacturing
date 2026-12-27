import * as THREE from 'three';
import { surfaceMaterial, PATTERN, type SurfaceMaterial } from '@/lib/materials/surface';
import { MATERIALS } from '@/lib/content';
import { bakeGeometry } from '@/lib/geometry';
import type { MaterialKey } from '@/store/experienceStore';

export type Part = 'base' | 'hub' | 'blades' | 'back';

/** One copy of the impeller (finished or raw) with its own materials, so each copy can be revealed, clipped
 *  or dissolved independently. Geometry is shared between copies. */
export class ImpellerCopy {
  group = new THREE.Group();
  meshes: THREE.Mesh[] = [];
  mats: Record<string, SurfaceMaterial> = {};
  constructor(src: THREE.Object3D, kind: 'finished' | 'raw', name: string) {
    this.group.name = name;
    src.updateMatrixWorld(true);
    const pattern = (part: string) => (kind === 'raw' ? PATTERN.deposited : part === 'blades' ? PATTERN.milled : PATTERN.lathe);
    src.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const part = m.name.replace(/_\d+$/, '');
      const mat = surfaceMaterial(kind === 'raw'
        ? { color: '#8f8c88', rough: 0.66, pattern: pattern(part), detail: 1.6 }
        : { color: part === 'blades' ? '#aeb1b4' : '#babdc0', rough: part === 'blades' ? 0.3 : 0.22, pattern: pattern(part), detail: part === 'blades' ? 0.3 : 0.55, clearcoat: 0.05 });
      mat.side = THREE.DoubleSide;   // back faces become the cut face in section view
      mat.shadowSide = THREE.FrontSide;
      const mesh = new THREE.Mesh(bakeGeometry(m), mat);
      mesh.name = part; mesh.castShadow = true; mesh.receiveShadow = true;
      this.mats[part] = mat;
      this.meshes.push(mesh);
      this.group.add(mesh);
    });
  }
  each(fn: (m: SurfaceMaterial, part: string) => void) { for (const [k, m] of Object.entries(this.mats)) fn(m, k); }
  setMaterial(key: MaterialKey, t = 1) {
    const M = MATERIALS[key];
    const c = new THREE.Color(M.color);
    this.each((m) => { m.color.lerp(c, t); });
  }
  setWireframe(on: boolean) { this.each((m) => { m.wireframe = on; }); }
}
