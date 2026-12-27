import * as THREE from 'three';
import { ramp, lerp } from '@/lib/animation/ease';

/** Builds a studio reflection environment: one large overhead softbox, a narrow strip on each side and a dim
 *  card below. This is what makes machined metal read as metal (it mirrors the light shapes). */
function studioEnv(gl: THREE.WebGLRenderer, res: number, variant: 'product' | 'hall') {
  const s = new THREE.Scene();
  s.background = new THREE.Color(variant === 'product' ? '#020203' : '#08090a');
  const card = (w: number, h: number, pos: [number, number, number], look: [number, number, number], intensity: number, color = '#ffffff') => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m);
  };
  if (variant === 'product') {
    card(6, 3, [1.5, 5, 2], [0, 0, 0], 2.2);                 // key softbox, above front right
    card(0.5, 7, [-5, 1.5, 0.5], [0, 0, 0], 3.2, '#f4f6f8'); // narrow rim strip left
    card(0.4, 6, [5, 0.5, -3], [0, 0, 0], 1.6);              // secondary strip right rear
    card(8, 1, [0, -3, 3], [0, 0, 0], 0.08);                 // low fill card
    card(3, 1.2, [0, 2, -5], [0, 0, 0], 0.5, '#fff3e8');     // warm back card
    card(7, 1.6, [-1, 0.6, 6], [0, 0, 0], 0.55);             // long low front card: lights the vertical blade faces
    card(2.2, 4, [-4.5, 1, 4], [0, 0, 0], 0.9);              // left front softbox
  } else {
    for (let i = -2; i <= 2; i++) card(0.35, 8, [i * 1.6, 4, 0], [i * 1.6, 0, 0], 2.0);   // overhead strip lights
    card(10, 3, [0, 1.5, 6], [0, 1, 0], 0.25);
    card(10, 3, [0, 1.5, -6], [0, 1, 0], 0.12);
    card(20, 20, [0, -2, 0], [0, 0, 0], 0.05);
  }
  const pm = new THREE.PMREMGenerator(gl);
  const tex = pm.fromScene(s, 0.02, 0.1, 100, { size: res } as never).texture;
  pm.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return tex;
}

function skyEnv(gl: THREE.WebGLRenderer, sky: THREE.Object3D) {
  const s = new THREE.Scene();
  const clone = sky.clone(); clone.visible = true; s.add(clone);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4000, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6b5a48').multiplyScalar(0.5) }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -10; s.add(ground);
  const pm = new THREE.PMREMGenerator(gl);
  const tex = pm.fromScene(s, 0, 1, 10000).texture;
  pm.dispose();
  return tex;
}

export class LightingDirector {
  key = new THREE.DirectionalLight('#ffffff', 0);
  rim = new THREE.DirectionalLight('#dfe8f2', 0);
  sweep = new THREE.SpotLight('#ffffff', 0, 3, 0.09, 0.6, 1.2);
  top = new THREE.SpotLight('#f4f2ec', 0, 4, 0.7, 0.6, 1.4);
  focus = new THREE.SpotLight('#ffffff', 0, 6, 0.32, 0.7, 1.2);
  hemi = new THREE.HemisphereLight('#c8d4e0', '#3a3026', 0);
  envProduct: THREE.Texture; envHall: THREE.Texture; envSky: THREE.Texture | null = null;
  focusTarget = new THREE.Vector3();
  constructor(private scene: THREE.Scene, gl: THREE.WebGLRenderer, envRes: number, shadowRes: number) {
    this.envProduct = studioEnv(gl, envRes, 'product');
    this.envHall = studioEnv(gl, envRes, 'hall');
    this.key.castShadow = shadowRes > 0;
    if (shadowRes) {
      this.key.shadow.mapSize.set(shadowRes, shadowRes);
      this.key.shadow.bias = -0.0002; this.key.shadow.normalBias = 0.01;
    }
    for (const l of [this.key, this.rim, this.sweep, this.top, this.focus]) { scene.add(l); scene.add((l as THREE.DirectionalLight).target); }
    scene.add(this.hemi);
    scene.environment = this.envProduct;
  }
  setSky(gl: THREE.WebGLRenderer, sky: THREE.Object3D) { this.envSky = skyEnv(gl, sky); }

  private setShadowBox(center: THREE.Vector3, size: number, dir: THREE.Vector3) {
    const cam = this.key.shadow.camera as THREE.OrthographicCamera;
    if (cam.right !== size) { cam.left = -size; cam.right = size; cam.top = size; cam.bottom = -size; cam.near = 0.1; cam.far = size * 8; cam.updateProjectionMatrix(); }
    this.key.position.copy(center).addScaledVector(dir, size * 3);
    this.key.target.position.copy(center);
  }

  /**
   * p = journey progress. part = build position of the component. intro = 0..1 opening reveal.
   * Lighting moves from product studio (hero, material, precision) through the machine interior to sunlight.
   */
  update(p: number, part: THREE.Vector3, hero: THREE.Vector3, intro: number, sunDir: THREE.Vector3, focusOn: number, phaseFinal: number, phaseLibrary: number) {
    const sc = this.scene;
    const outdoor = ramp(p, 0.885, 0.93);
    const hall = ramp(p, 0.83, 0.9) * (1 - outdoor);
    const machine = ramp(p, 0.38, 0.46) * (1 - ramp(p, 0.58, 0.63)) + ramp(p, 0.7, 0.76) * (1 - outdoor);
    const inspect = ramp(p, 0.58, 0.63) * (1 - ramp(p, 0.7, 0.76));
    const studio = 1 - ramp(p, 0.38, 0.46) + inspect;

    // environment: product studio → hall → sky (swapped when the camera passes the door)
    const envI = intro * (outdoor > 0.5 ? lerp(0.3, 1.0, (outdoor - 0.5) * 2) : lerp(1.0, 0.3, outdoor * 2));
    sc.environment = outdoor > 0.5 && this.envSky ? this.envSky : hall > 0.5 || (machine > 0.6 && p > 0.7) ? this.envHall : this.envProduct;
    const macro = ramp(p, 0.13, 0.17) * (1 - ramp(p, 0.3, 0.36));
    sc.environmentIntensity = envI * lerp(1, 0.75, machine * (1 - hall)) * (1 - 0.6 * focusOn) * (1 - 0.45 * macro);

    // key: studio softbox direction for the product, overhead for the machine, the sun outdoors
    const studioDir = new THREE.Vector3(0.45, 0.85, 0.5).normalize();
    const dir = studioDir.clone().lerp(new THREE.Vector3(0.2, 1, 0.25).normalize(), machine).lerp(sunDir, outdoor).normalize();
    const center = outdoor > 0.01 ? new THREE.Vector3(0, 0, 0) : p > 0.7 ? new THREE.Vector3(0, 1, 0) : part;
    this.setShadowBox(center, outdoor > 0.01 ? 18 : p > 0.7 ? 2.6 : 0.6, dir);
    this.key.color.set('#ffffff').lerp(new THREE.Color('#ffe2c2'), outdoor);
    this.key.intensity = intro * (studio * 2.2 + machine * 1.6 + outdoor * 3.2 + hall * 0.6) * (1 - 0.55 * focusOn);

    // rim from behind-left: separates the silhouette from the black studio
    this.rim.position.copy(hero).add(new THREE.Vector3(-1.2, 0.6, -1.4));
    this.rim.target.position.copy(hero);
    this.rim.intensity = (studio * 2.4 + machine * 0.6) * intro * (1 - outdoor);

    // the opening: one narrow light passes across the impeller, revealing the silhouette
    const sw = Math.min(1, intro * 1.4);
    this.sweep.position.copy(hero).add(new THREE.Vector3(lerp(-0.55, 0.6, sw), 0.45, 0.35));
    this.sweep.target.position.copy(hero);
    this.sweep.intensity = 14 * Math.sin(Math.PI * Math.min(1, sw)) * (1 - ramp(p, 0.02, 0.08));

    // machine interior overhead light
    this.top.position.copy(part).add(new THREE.Vector3(0, 1.0, 0.1));
    this.top.target.position.copy(part);
    this.top.intensity = machine * 9 * (1 - outdoor) + inspect * 4;

    // component focus (M1 navigation)
    this.focus.position.copy(this.focusTarget).add(new THREE.Vector3(0.8, 1.4, 1.6));
    this.focus.target.position.copy(this.focusTarget);
    this.focus.intensity = focusOn * 40;

    this.hemi.intensity = outdoor * 0.9 + hall * 0.25;

    // after the journey: library specimen + closing impeller use the product studio, hard side light
    if (phaseLibrary > 0 || phaseFinal > 0) {
      const k = Math.max(phaseLibrary, phaseFinal);
      sc.environment = this.envProduct;
      sc.environmentIntensity = lerp(sc.environmentIntensity, phaseFinal > 0 ? 0.55 : 1.0, k);
      this.key.intensity = lerp(this.key.intensity, phaseFinal > 0 ? 4.0 : 2.0, k);
      this.rim.intensity = lerp(this.rim.intensity, 1.5, k);
    }
  }
}
