// Metal powder: GPU point impostors. Each particle has a fixed seed, so any scroll position (forwards or back)
// gives the same arrangement; only the illustrative flow advances with the scene clock.
//   cloud state  - suspended powder around the dive point (chapter 02), slow drift, optional common flow
//   jet state    - the stream from the nozzle exit to the surface (chapters 03 and 04)
export const POWDER_VERT = /* glsl */ `
attribute vec4 aSeed;
attribute vec3 aCloud;
uniform float uTime;
uniform float uMorph;
uniform float uFlow;
uniform vec3 uCenter;
uniform float uCloudR;
uniform vec3 uJetA;
uniform vec3 uJetB;
uniform float uJetR0;
uniform float uJetR1;
uniform float uSpeed;
uniform float uGrain;
uniform float uScreen;
uniform float uOpacity;
uniform float uDensity;
varying vec3 vNormalSeed;
varying float vFade;
varying float vShade;

vec3 orth(vec3 a){ return normalize(abs(a.y) < 0.9 ? cross(a, vec3(0,1,0)) : cross(a, vec3(1,0,0))); }

void main(){
  // cloud: fixed position + gentle drift, plus a shared flow direction (the stream begins to form)
  vec3 drift = vec3(sin(uTime * 0.31 + aSeed.x * 40.0), sin(uTime * 0.27 + aSeed.y * 40.0), sin(uTime * 0.23 + aSeed.z * 40.0)) * uCloudR * 0.035;
  vec3 dir = normalize(uJetB - uJetA);
  float f = fract(aSeed.w * 7.0 + uTime * 0.05 * (0.6 + aSeed.x));
  vec3 cloud = uCenter + aCloud * uCloudR + drift + dir * (f - 0.5) * uCloudR * 2.0 * uFlow;

  // jet: along the axis, spreading slightly, fanning out on impact
  float t = fract(aSeed.x + uTime * uSpeed * (0.55 + 0.45 * aSeed.y));
  vec3 u = orth(dir); vec3 v = cross(dir, u);
  float ang = aSeed.z * 6.2831853;
  float rad = mix(uJetR0, uJetR1, t) * sqrt(aSeed.w);
  vec3 jet = mix(uJetA, uJetB, t) + (u * cos(ang) + v * sin(ang)) * rad;
  float impact = smoothstep(0.94, 1.0, t);
  jet += (u * cos(ang) + v * sin(ang)) * impact * uJetR1 * 2.5;

  float m = smoothstep(aSeed.y * 0.6, aSeed.y * 0.6 + 0.4, uMorph);
  vec3 pos = mix(cloud, jet, m);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = uGrain * (0.55 + 0.9 * aSeed.z * aSeed.z) * mix(1.0, 0.7, m);
  gl_PointSize = clamp(size * uScreen / -mv.z, 0.0, 72.0);
  // the suspended cloud shows only part of the population, so there is depth between grains
  if (aSeed.w > mix(uDensity, uDensity * 1.4, m)) gl_PointSize = 0.0;
  // depth fade: thin out right at the lens and far away; jets fade in at the nozzle and out at impact
  float dz = -mv.z;
  vFade = smoothstep(uGrain * 3.0, uGrain * 12.0, dz) * uOpacity * mix(1.0, smoothstep(0.0, 0.08, t) * (1.0 - impact * 0.6), m);
  vNormalSeed = aSeed.xyz;
  vShade = 0.75 + 0.5 * aSeed.w;
}
`;

export const POWDER_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uRough;
uniform vec3 uKey;      // view-space key light direction
uniform float uExposure;
varying vec3 vNormalSeed;
varying float vFade;
varying float vShade;

float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  c.y = -c.y;
  // slightly irregular outline (powder is not perfectly round)
  float a = atan(c.y, c.x);
  float rim = 1.0 + 0.06 * sin(a * 3.0 + vNormalSeed.x * 20.0) + 0.04 * sin(a * 5.0 + vNormalSeed.y * 20.0);
  float r2 = dot(c, c) * rim * rim;
  if (r2 > 1.0) discard;
  // dithered fade keeps the points opaque (correct depth) while thinning them out
  if (h1(gl_FragCoord.xy + vNormalSeed.xy * 100.0) > vFade) discard;
  vec3 n = vec3(c, sqrt(1.0 - min(r2, 1.0)));
  vec3 V = vec3(0, 0, 1);
  vec3 L = normalize(uKey);
  vec3 H = normalize(L + V);
  float shin = mix(180.0, 12.0, uRough);
  float spec = pow(max(dot(n, H), 0.0), shin) * mix(2.2, 0.5, uRough);
  // studio reflection: bright softbox band above, dark floor below (what polished metal mirrors)
  vec3 R = reflect(-V, n);
  float band = smoothstep(0.15, 0.55, R.y) * (1.0 - smoothstep(0.75, 0.98, R.y));
  float strip = smoothstep(0.86, 0.97, abs(R.x)) * 0.6;
  float env = 0.06 + 0.9 * band + strip;
  float diff = max(dot(n, L), 0.0);
  vec3 col = uColor * (0.04 + 0.22 * diff + env * 0.75) * vShade + vec3(spec) * mix(uColor, vec3(1.0), 0.35);
  // rim darkening for depth separation
  col *= mix(0.55, 1.0, n.z);
  gl_FragColor = vec4(col * uExposure, 1.0);
}
`;
