import * as THREE from 'three';
import { SURFACE_VERT_PARS, SURFACE_VERT, SURFACE_FRAG_PARS, SURFACE_FRAG_CLIP, SURFACE_FRAG_ROUGH, SURFACE_FRAG_NORMAL, SURFACE_FRAG_END } from '@/shaders/deposition/surface';

export const PATTERN = { lathe: 0, milled: 1, brushed: 2, deposited: 3, none: 4 } as const;

export interface SurfaceUniforms {
  uPattern: { value: number }; uDetail: { value: number }; uBuildMode: { value: number }; uBuild: { value: number };
  uDissolve: { value: number }; uDissolveAt: { value: THREE.Vector3 }; uCompare: { value: number }; uComparePlane: { value: THREE.Vector4 };
  uSection: { value: number }; uSectionPlane: { value: THREE.Vector4 }; uSectionColor: { value: THREE.Color }; uFresh: { value: number };
}

export type SurfaceMaterial = THREE.MeshPhysicalMaterial & { userData: { u: SurfaceUniforms } };

/** Physically based metal with the FORGE surface extension (see shaders/deposition/surface.ts). */
export function surfaceMaterial(p: { color: THREE.ColorRepresentation; rough: number; metal?: number; pattern: number; detail?: number; clearcoat?: number; aniso?: number }): SurfaceMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: p.color, roughness: p.rough, metalness: p.metal ?? 1, clearcoat: p.clearcoat ?? 0, clearcoatRoughness: 0.4 });
  if (p.aniso) { m.anisotropy = p.aniso; }
  const u: SurfaceUniforms = {
    uPattern: { value: p.pattern }, uDetail: { value: p.detail ?? 1 }, uBuildMode: { value: 0 }, uBuild: { value: 1 },
    uDissolve: { value: 0 }, uDissolveAt: { value: new THREE.Vector3() }, uCompare: { value: 0 }, uComparePlane: { value: new THREE.Vector4(1, 0, 0, 0) },
    uSection: { value: 0 }, uSectionPlane: { value: new THREE.Vector4(0, 0, 1, 0) }, uSectionColor: { value: new THREE.Color('#b87345') }, uFresh: { value: 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${SURFACE_VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SURFACE_VERT}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${SURFACE_FRAG_PARS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${SURFACE_FRAG_CLIP}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${SURFACE_FRAG_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SURFACE_FRAG_NORMAL}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${SURFACE_FRAG_END}`);
  };
  m.customProgramCacheKey = () => 'forge-surface';
  return m as SurfaceMaterial;
}

/** Plain materials for everything that is not the hero component, keyed by the Blender material name. */
export function libraryMaterial(name: string, src?: THREE.Material): THREE.Material {
  const s = src as THREE.MeshStandardMaterial | undefined;
  const std = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  switch (name) {
    case 'machined_steel': return surfaceMaterial({ color: '#b9bcbf', rough: 0.26, pattern: PATTERN.lathe, detail: 0.6 });
    case 'brushed_steel': return surfaceMaterial({ color: '#a9acaf', rough: 0.34, pattern: PATTERN.brushed, detail: 0.6 });
    case 'brushed_aluminium': return surfaceMaterial({ color: '#c4c7ca', rough: 0.3, pattern: PATTERN.brushed, detail: 0.5 });
    case 'canister': return surfaceMaterial({ color: '#b7babd', rough: 0.26, pattern: PATTERN.brushed, detail: 0.4 });
    case 'galvanised': return std({ color: '#9ea2a5', roughness: 0.5, metalness: 1 });
    case 'powder_graphite': return std({ color: '#26292c', roughness: 0.55, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.6 });
    case 'powder_graphite_dark': return std({ color: '#1b1d1f', roughness: 0.6, metalness: 0 });
    case 'robot_paint': return std({ color: '#d9dadb', roughness: 0.38, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3 });
    case 'smoked_glass': return std({ color: '#1a1d20', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
    case 'rubber': return std({ color: '#151617', roughness: 0.82, metalness: 0 });
    case 'braided_hose': return surfaceMaterial({ color: '#8e9195', rough: 0.45, pattern: PATTERN.milled, detail: 1.2 });
    case 'industrial_plastic': return std({ color: '#1d1f21', roughness: 0.5, metalness: 0 });
    case 'black_oxide': return std({ color: '#121314', roughness: 0.45, metalness: 0.6 });
    case 'ceramic': return std({ color: '#e8e4da', roughness: 0.35, metalness: 0 });
    case 'signal_orange': return std({ color: '#ff5500', roughness: 0.45, metalness: 0, emissive: '#ff5500', emissiveIntensity: 0.15 });
    case 'copper': return surfaceMaterial({ color: '#b87345', rough: 0.3, pattern: PATTERN.lathe, detail: 0.5 });
    case 'internal_path': return std({ color: '#b87345', roughness: 0.4, metalness: 0.5, emissive: '#3a1e0c', emissiveIntensity: 0.6 });
    case 'engraving': return std({ color: '#4a4d50', roughness: 0.6, metalness: 0.8 });
    case 'interior_panel': return std({ color: s?.color ?? '#8f9397', roughness: 0.55, metalness: 0.3 });
    case 'screen': return std({ color: '#050607', roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
    case 'light_strip': return new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4f2ec').multiplyScalar(2.2), toneMapped: false });
    case 'signal_lens': return std({ color: '#e8e8e4', roughness: 0.3, transmission: 0, transparent: true, opacity: 0.85 });
    case 'estop_yellow': return std({ color: '#e2b400', roughness: 0.4 });
    case 'estop_red': return std({ color: '#b3160f', roughness: 0.3, clearcoat: 0.6 });
    case 'brand_bone': return std({ color: '#f5f4f0', roughness: 0.4 });
    case 'weathered_paint': return weathered('#c8c7c1');
    case 'weathered_paint_blue': return weathered('#5d6870');
    case 'weathered_paint_ochre': return weathered('#8a6f4d');
    case 'vehicle_paint': return std({ color: '#e6e6e2', roughness: 0.4, metalness: 0.2, clearcoat: 0.5 });
    case 'concrete': return ground('#8c8a84', 0.92, 3.0);
    case 'epoxy_floor': return std({ color: '#3e4144', roughness: 0.32, metalness: 0 });
    case 'terrain': return ground('#8b7660', 0.96, 0.6);
    case 'rock': return ground('#7a6a58', 0.92, 2.0);
    case 'ridge': return ground('#7a6b5a', 1.0, 0.02);
    default: return src ?? std({ color: '#888' });
  }
}

/** Painted container steel: low-frequency staining + streaks, slightly metallic where paint has worn. */
function weathered(color: string) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, metalness: 0.3 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n${NOISE_INLINE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float st = vn(vec3(vWP.x * 1.6, vWP.y * 0.25, vWP.z * 1.6)); float streak = vn(vec3(vWP.x * 14.0, vWP.y * 0.6, vWP.z * 14.0));\n diffuseColor.rgb *= 0.86 + 0.18 * st - 0.08 * smoothstep(0.6, 0.9, streak) * smoothstep(1.6, 0.2, vWP.y);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (st - 0.5) * 0.2, 0.2, 1.0);');
  };
  m.customProgramCacheKey = () => 'forge-weathered';
  return m;
}

/** Ground-type surfaces: world-space colour variation at two scales + slope darkening (no textures to load). */
function ground(color: string, rough: number, scale: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uScale = { value: scale };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uScale; varying vec3 vWP; varying vec3 vWN;\n${NOISE_INLINE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float g1 = vn(vWP * uScale * 0.12); float g2 = vn(vWP * uScale * 1.7); float g3 = vn(vWP * uScale * 9.0);\n diffuseColor.rgb *= 0.78 + 0.22 * g1 + 0.12 * g2 + 0.08 * g3;\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.74, 0.7), smoothstep(0.85, 0.55, vWN.y));`);
  };
  m.customProgramCacheKey = () => `forge-ground-${scale}`;
  return m;
}

const NOISE_INLINE = /* glsl */ `
float hh(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;

/** Replace GLB materials by name (shared per name so the renderer can batch). */
export function dressModel(root: THREE.Object3D, cache = new Map<string, THREE.Material>()) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.Material;
    const name = src.name || 'default';
    if (!cache.has(name)) cache.set(name, libraryMaterial(name, src));
    mesh.material = cache.get(name)!;
  });
  return cache;
}
