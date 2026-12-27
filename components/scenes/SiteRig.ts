import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { dressModel } from '@/lib/materials/surface';
import { mergeByMaterial } from './MachineRig';

/** Deployment: the modular facility around the M1 and the remote site around the facility. */
export class SiteRig {
  facility = new THREE.Group();
  env = new THREE.Group();
  sky: Sky;
  hallLights: THREE.Material[] = [];
  sun = new THREE.Vector3();
  constructor(fac: THREE.Object3D, env: THREE.Object3D, cache: Map<string, THREE.Material>) {
    dressModel(fac, cache); dressModel(env, cache);
    this.facility.name = 'facility'; this.env.name = 'environment';
    mergeByMaterial(fac, this.facility);
    mergeByMaterial(env, this.env);
    this.facility.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    this.env.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.receiveShadow = true; m.castShadow = !/terrain|ridge/.test(m.name); } });
    this.sky = new Sky();
    this.sky.scale.setScalar(9000);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 4.5; u.rayleigh.value = 1.1; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
    // late afternoon: sun low in the west-south-west, behind the camera's right shoulder for the final view
    const phi = THREE.MathUtils.degToRad(90 - 14), theta = THREE.MathUtils.degToRad(-128);
    this.sun.setFromSphericalCoords(1, phi, theta);
    u.sunPosition.value.copy(this.sun);
    this.sky.visible = false;
  }
}
