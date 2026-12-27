import * as THREE from 'three';
import { POWDER_VERT, POWDER_FRAG } from '@/shaders/particles/powder';

/** Deterministic seeded random (mulberry32) so every visit has the same powder. */
export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class PowderSystem {
  points: THREE.Points;
  grains: THREE.InstancedMesh[] = [];
  u: Record<string, THREE.IUniform>;
  grainU = { uTime: { value: 0 }, uShow: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uR: { value: 0.03 } };
  constructor(count: number, grainGeos: THREE.BufferGeometry[], grainCount: number, grainMat: THREE.MeshPhysicalMaterial) {
    const r = rng(1234);
    const seeds = new Float32Array(count * 4), cloud = new Float32Array(count * 3), pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seeds.set([r(), r(), r(), r()], i * 4);
      // uniform in a sphere, denser towards the centre
      const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = Math.pow(r(), 0.6);
      const s = Math.sqrt(1 - u * u);
      cloud.set([s * Math.cos(th) * rad, u * rad, s * Math.sin(th) * rad], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
    g.setAttribute('aCloud', new THREE.BufferAttribute(cloud, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.u = {
      uTime: { value: 0 }, uMorph: { value: 0 }, uFlow: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uCloudR: { value: 0.03 },
      uJetA: { value: new THREE.Vector3() }, uJetB: { value: new THREE.Vector3(0, -1, 0) }, uJetR0: { value: 0.002 }, uJetR1: { value: 0.005 },
      uSpeed: { value: 0.9 }, uGrain: { value: 0.0009 }, uScreen: { value: 800 }, uOpacity: { value: 0 }, uDensity: { value: 0.3 },
      uColor: { value: new THREE.Color('#b4b7ba') }, uRough: { value: 0.3 }, uKey: { value: new THREE.Vector3(0.5, 0.7, 0.4) }, uExposure: { value: 1 },
    };
    const m = new THREE.ShaderMaterial({ vertexShader: POWDER_VERT, fragmentShader: POWDER_FRAG, uniforms: this.u });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;

    // foreground grains: real geometry with the physical metal material, drifting in the shader
    const per = Math.ceil(grainCount / grainGeos.length);
    const gm = grainMat;
    gm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.grainU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uShow; uniform vec3 uCenter; uniform float uR;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float sd = float(gl_InstanceID) * 0.618;
          transformed *= uShow;`)
        .replace('#include <project_vertex>', `
          vec4 mvPosition = vec4(transformed, 1.0);
          mvPosition = instanceMatrix * mvPosition;
          mvPosition.xyz = uCenter + mvPosition.xyz * uR + vec3(sin(uTime * 0.3 + sd * 9.0), sin(uTime * 0.26 + sd * 7.0), sin(uTime * 0.22 + sd * 5.0)) * uR * 0.03;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    gm.customProgramCacheKey = () => 'forge-grains';
    grainGeos.forEach((geo, k) => {
      const im = new THREE.InstancedMesh(geo, gm, per);
      const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let i = 0; i < per; i++) {
        // positions in unit cloud space (scaled by uR in the shader); grain radius ~0.6–1.4 mm relative to a 30 mm cloud
        const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = 0.38 + Math.pow(r(), 0.8) * 0.6;
        const s = Math.sqrt(1 - u * u);
        const sc = (0.009 + r() * 0.016);
        e.set(r() * 6.28, r() * 6.28, r() * 6.28); q.setFromEuler(e);
        mat.compose(new THREE.Vector3(s * Math.cos(th) * rad, u * rad, s * Math.sin(th) * rad), q, new THREE.Vector3(sc, sc * (0.9 + r() * 0.2), sc));
        im.setMatrixAt(i, mat);
      }
      im.frustumCulled = false;
      this.grains.push(im);
    });
  }
  setCount(n: number) { this.points.geometry.setDrawRange(0, n); }
  dispose() { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); this.grains.forEach((g) => g.dispose()); }
}
