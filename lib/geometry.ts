import * as THREE from 'three';

const baked = new WeakMap<THREE.BufferGeometry, Map<string, THREE.BufferGeometry>>();

/** meshopt quantisation stores positions as normalised integers with the scale on the node. The surface
 *  shaders work in object-space metres, so bake the node transform into float attributes (cached per source). */
export function bakeGeometry(mesh: THREE.Mesh, matrix: THREE.Matrix4 = mesh.matrixWorld) {
  const src = mesh.geometry;
  const key = matrix.elements.map((e) => e.toFixed(6)).join(',');
  let m = baked.get(src);
  if (!m) { m = new Map(); baked.set(src, m); }
  if (m.has(key)) return m.get(key)!;
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) {
    const a = src.getAttribute(name); if (!a) continue;
    const f = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(name, new THREE.BufferAttribute(f, 3));
  }
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(matrix);
  g.computeBoundingSphere(); g.computeBoundingBox();
  m.set(key, g);
  return g;
}

/** Bake each mesh's own (quantisation) transform into its geometry, keeping the joint hierarchy intact. */
export function bakeLocal(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh) return;
    m.updateMatrix();
    m.geometry = bakeGeometry(m, m.matrix);
    m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
  });
}
