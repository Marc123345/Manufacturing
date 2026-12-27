// Surface shader extension for every metal part of the hero component (and the machine parts that need it).
// Injected into MeshPhysicalMaterial via onBeforeCompile. Responsibilities:
//  - procedural micro-surface: lathe grooves, milling lines, brushed streaks, as-deposited granular texture
//    (derivative bump mapping in object space, faded with distance to avoid shimmer)
//  - deposition: progressive reveal by height or radius with a rough, noisy boundary and a fresher, rougher band
//  - macro-to-micro transition: the surface breaks up around the dive point
//  - inspection: comparison plane (one side raw, other finished) with a fine highlight line, section plane with a
//    solid cross-section colour on back faces
import { NOISE } from '../common';

export const SURFACE_VERT_PARS = /* glsl */ `
varying vec3 vObjPos;
varying vec3 vWPos;
`;
export const SURFACE_VERT = /* glsl */ `
vObjPos = position;
vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
`;

export const SURFACE_FRAG_PARS = /* glsl */ `
varying vec3 vObjPos;
varying vec3 vWPos;
uniform float uPattern;      // 0 lathe, 1 milled, 2 brushed, 3 as-deposited, 4 none
uniform float uDetail;       // bump strength
uniform float uBuildMode;    // 0 off, 1 height, 2 radial
uniform float uBuild;        // threshold (object units)
uniform float uDissolve;     // 0..1
uniform vec3 uDissolveAt;    // world
uniform float uCompare;      // 0 off, 1 keep side >= 0, -1 keep side <= 0
uniform vec4 uComparePlane;  // world plane (n, d)
uniform float uSection;      // 0 off, 1 on
uniform vec4 uSectionPlane;  // world plane
uniform vec3 uSectionColor;
uniform float uFresh;        // how visible the fresh-deposit band is
${NOISE}
float surfHeight(vec3 p){
  float r = length(p.xz);
  if (uPattern < 0.5) return 0.5 * sin(r * 900.0 * 3.14159 + vnoise(p * 40.0) * 1.5) + 0.3 * vnoise(vec3(r * 1800.0, 0.0, 0.0)) + 0.2 * vnoise(p * 500.0);
  if (uPattern < 1.5) return 0.6 * sin(p.y * 1500.0 * 3.14159 + vnoise(p * 80.0) * 2.0) + 0.4 * vnoise(p * 900.0);
  if (uPattern < 2.5) return vnoise(vec3(p.x * 40.0, p.y * 2200.0, p.z * 40.0)) * 0.7 + vnoise(p * 1400.0) * 0.3;
  if (uPattern < 3.5) return fbm3(p * 1100.0) + 0.6 * vnoise(p * 3200.0);
  return 0.0;
}
vec3 bumpN(vec3 n, float h, float amt){
  vec3 vp = -vViewPosition;
  vec3 sx = dFdx(vp), sy = dFdy(vp);
  vec2 dh = vec2(dFdx(h), dFdy(h)) * amt;
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  det *= (float(gl_FrontFacing) * 2.0 - 1.0);
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
  return normalize(abs(det) * n - g);
}
`;

// Runs before lighting: discards + roughness variation. `roughnessFactor` exists after roughnessmap_fragment.
export const SURFACE_FRAG_CLIP = /* glsl */ `
  float buildEdge = 1.0;
  if (uBuildMode > 0.5) {
    float key = uBuildMode < 1.5 ? vObjPos.y : length(vObjPos.xz);
    float ang = atan(vObjPos.z, vObjPos.x);
    float jag = (vnoise(vObjPos * 420.0) - 0.5) * 0.0026 + (vnoise(vec3(ang * 14.0, key * 300.0, 0.0)) - 0.5) * 0.0018;
    float d = uBuild + jag - key;
    if (d < 0.0) discard;
    buildEdge = smoothstep(0.0, 0.006, d);
  }
  if (uDissolve > 0.0) {
    float dist = length(vWPos - uDissolveAt);
    float n = vnoise(vObjPos * 900.0) * 0.6 + vnoise(vObjPos * 160.0) * 0.4;
    if (dist * 9.0 + n * 0.9 < uDissolve * 3.2) discard;
  }
  if (uCompare != 0.0) {
    float s = dot(uComparePlane.xyz, vWPos) + uComparePlane.w;
    if (s * uCompare < 0.0) discard;
  }
  if (uSection > 0.5) {
    if (dot(uSectionPlane.xyz, vWPos) + uSectionPlane.w > 0.0) discard;
  }
`;

export const SURFACE_FRAG_ROUGH = /* glsl */ `
  float hgt = surfHeight(vObjPos);
  float grit = vnoise(vObjPos * 260.0);
  roughnessFactor = clamp(roughnessFactor + (grit - 0.5) * 0.12 + (1.0 - buildEdge) * 0.35 * uFresh, 0.04, 1.0);
`;

export const SURFACE_FRAG_NORMAL = /* glsl */ `
  {
    float fw = length(fwidth(vObjPos)) * 1000.0;           // mm per pixel
    float fade = 1.0 - smoothstep(0.03, 0.25, fw);          // detail only where it can resolve
    normal = bumpN(normal, hgt, uDetail * fade * 0.0009);
  }
`;

export const SURFACE_FRAG_END = /* glsl */ `
  if (uCompare != 0.0) {
    float s = abs(dot(uComparePlane.xyz, vWPos) + uComparePlane.w);
    float line = 1.0 - smoothstep(0.0004, 0.0016, s);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.36, 0.08), line * 0.85);
  }
  if (uSection > 0.5 && !gl_FrontFacing) {
    // cut face: flat section colour with a fine 45° hatch, lit only by a soft constant
    float hatch = step(0.5, fract((vWPos.x + vWPos.y) * 260.0));
    gl_FragColor = vec4(uSectionColor * (0.85 + 0.15 * hatch), 1.0);
  }
  gl_FragColor.rgb *= mix(0.82, 1.0, buildEdge * 0.5 + 0.5 * (1.0 - uFresh));
`;
