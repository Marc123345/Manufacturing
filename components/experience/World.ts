// The single scene behind the homepage: one component, seven scales. Owns every rig and resolves the whole
// journey (objects, materials, particles, lighting, camera) from the journey progress p each frame.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ImpellerCopy } from '@/components/scenes/ImpellerRig';
import { RobotRig } from '@/components/scenes/RobotRig';
import { MachineRig } from '@/components/scenes/MachineRig';
import { SiteRig } from '@/components/scenes/SiteRig';
import { PowderSystem } from '@/components/particles/PowderSystem';
import { LightingDirector } from './LightingDirector';
import { evaluateShot, type Anchors } from '@/lib/camera/director';
import { buildAt, PART_LIFT } from '@/lib/animation/build';
import { ramp, range, lerp, damp, smooth, clamp01 } from '@/lib/animation/ease';
import { dressModel, surfaceMaterial, PATTERN } from '@/lib/materials/surface';
import { MATERIALS } from '@/lib/content';
import { bakeGeometry, bakeLocal } from '@/lib/geometry';
import { QUALITY } from '@/lib/quality';
import type { Quality, Mode, MaterialKey, DisplayMode, MachinePart } from '@/store/experienceStore';

export interface FrameState {
  p: number; dt: number; time: number; intro: number; mode: Mode; modeT: number; material: MaterialKey; libraryMaterial: MaterialKey;
  display: DisplayMode; compare: number; compareTouched: boolean; build: number | null; exploded: number; part: MachinePart; focus: number;
  pointer: { x: number; y: number }; portrait: boolean; library: number; final: number; cut: number;
}

export interface Pin { id: string; x: number; y: number; visible: boolean }

const STUDIO = new THREE.Vector3(0, 100, 0);   // pocket for the library specimen and the closing scene
const BG = { studio: new THREE.Color('#0b0c0d'), macro: new THREE.Color('#040405'), machine: new THREE.Color('#0d0e10'), hall: new THREE.Color('#111214') };

export class World {
  scene: THREE.Scene;
  lights: LightingDirector;
  hero: ImpellerCopy; raw: ImpellerCopy | null = null; mounted: ImpellerCopy | null = null; closing: ImpellerCopy;
  powder: PowderSystem | null = null;
  robot: RobotRig | null = null;
  platform: THREE.Object3D | null = null; turntable: THREE.Object3D | null = null; fixture: THREE.Object3D | null = null;
  machine: MachineRig | null = null;
  site: SiteRig | null = null;
  specimen: THREE.Mesh | null = null;
  closingSurface: THREE.Mesh;
  heroGroup = new THREE.Group();
  partGroup = new THREE.Group();     // raw + finished on the fixture
  cache = new Map<string, THREE.Material>();
  heroSrc: THREE.Object3D;
  anchors: Anchors;
  shot = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 30 };
  cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 30 };
  target = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 30 };
  override: { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number } | null = null;
  pins: Pin[] = [];
  quality: Quality;
  spin = 0;
  compareU = 1;
  buildB = 0;
  matT: Record<string, THREE.Color> = {};
  private par = { x: 0, y: 0 };
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  partOrigin = new THREE.Vector3(0.32, 0.85 + 0.212 + PART_LIFT, 0.05);
  robotBase = new THREE.Vector3(-0.5, 0.85, -0.1);
  platformAt = new THREE.Vector3(0.32, 0.85, 0.05);
  fog = new THREE.FogExp2('#c9b8a2', 0);

  constructor(scene: THREE.Scene, gl: THREE.WebGLRenderer, heroGltf: GLTF, quality: Quality) {
    this.scene = scene; this.quality = quality;
    const Q = QUALITY[quality];
    this.lights = new LightingDirector(scene, gl, Q.envRes, Q.shadows);
    scene.background = BG.studio.clone();
    scene.fog = this.fog;
    this.heroSrc = heroGltf.scene;
    this.hero = new ImpellerCopy(heroGltf.scene, 'finished', 'hero');
    this.heroGroup.add(this.hero.group);
    scene.add(this.heroGroup);
    this.closing = new ImpellerCopy(heroGltf.scene, 'finished', 'closing');
    this.closing.group.visible = false;
    scene.add(this.closing.group);
    // closing scene: the component rests on a machined steel plate
    this.closingSurface = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.9, 1, 1, 1), surfaceMaterial({ color: '#4a4d50', rough: 0.42, pattern: PATTERN.brushed, detail: 0.8, metal: 0.9 }));
    this.closingSurface.receiveShadow = true; this.closingSurface.visible = false;
    scene.add(this.closingSurface);
    this.anchors = {
      hero: new THREE.Vector3(), heroN: new THREE.Vector3(0, 1, 0), dive: new THREE.Vector3(), tip: new THREE.Vector3(),
      surf: new THREE.Vector3(), part: this.partOrigin.clone(), portrait: false,
    };
    this.cam.pos.set(0, 1.3, 1); this.cam.tgt.copy(this.partOrigin);
  }

  /** Chapters 02–07: attached as soon as their models arrive (progressive loading). */
  attachLater(m: Record<string, GLTF>, gl: THREE.WebGLRenderer) {
    const Q = QUALITY[this.quality];
    // raw + mounted finished copies, on the turntable fixture
    this.raw = new ImpellerCopy(m['impeller-raw'].scene, 'raw', 'raw');
    this.mounted = new ImpellerCopy(this.heroSrc, 'finished', 'mounted');
    this.partGroup.add(this.raw.group, this.mounted.group);
    this.raw.each((mat, part) => { mat.userData.u.uBuildMode.value = part === 'base' ? 2 : 1; mat.userData.u.uFresh.value = 1; });
    // platform
    const plat = m['rotary-platform'].scene;
    bakeLocal(plat);
    dressModel(plat, this.cache);
    plat.position.copy(this.platformAt);
    plat.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
    this.platform = plat; this.turntable = plat.getObjectByName('turntable')!; this.fixture = plat.getObjectByName('fixture')!;
    this.scene.add(plat);
    this.scene.add(this.partGroup);
    // robot
    const r = m['robotic-assembly'].scene;
    this.robot = new RobotRig(r, this.cache);
    r.position.copy(this.robotBase);
    this.scene.add(r);
    // machine
    this.machine = new MachineRig(m['forge-m1'].scene, this.cache);
    this.scene.add(this.machine.root);
    // site
    this.site = new SiteRig(m['manufacturing-facility'].scene, m['industrial-environment'].scene, this.cache);
    this.scene.add(this.site.facility, this.site.env, this.site.sky);
    this.lights.setSky(gl, this.site.sky);
    // powder
    const grainGeos: THREE.BufferGeometry[] = [];
    m['metal-grains'].scene.updateMatrixWorld(true);
    m['metal-grains'].scene.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) grainGeos.push(bakeGeometry(x)); });
    const grainMat = new THREE.MeshPhysicalMaterial({ color: '#b4b7ba', metalness: 1, roughness: 0.3 });
    this.powder = new PowderSystem(QUALITY.high.particles, grainGeos, Q.grains, grainMat);
    this.powder.setCount(Q.particles);
    this.scene.add(this.powder.points, ...this.powder.grains);
    // library specimen
    const sp = m['material-specimen'].scene.getObjectByProperty('isMesh', true) as THREE.Mesh;
    m['material-specimen'].scene.updateMatrixWorld(true);
    this.specimen = new THREE.Mesh(bakeGeometry(sp), surfaceMaterial({ color: '#cfd2d4', rough: 0.3, pattern: PATTERN.lathe, detail: 1.2 }));
    this.specimen.castShadow = true; this.specimen.visible = false;
    this.scene.add(this.specimen);
  }

  setQuality(q: Quality) { this.quality = q; this.powder?.setCount(QUALITY[q].particles); }

  /** Resolve anchors that follow moving subjects. */
  private resolveAnchors(s: FrameState) {
    const a = this.anchors; a.portrait = s.portrait;
    this.heroGroup.updateMatrixWorld(true);
    a.hero.setFromMatrixPosition(this.heroGroup.matrixWorld).add(new THREE.Vector3(0, 0.02, 0).applyQuaternion(this.heroGroup.quaternion));
    a.heroN.set(0, 1, 0).applyQuaternion(this.heroGroup.quaternion).normalize();
    // dive point: on the shroud face between two blades, at about 60 % radius
    a.dive.copy(this.hero.group.localToWorld(new THREE.Vector3(Math.cos(2.65) * 0.1, 0.019, Math.sin(2.65) * 0.1)));
    a.part.copy(this.partOrigin);
    if (this.robot) { this.robot.root.updateMatrixWorld(true); this.robot.tipWorld(a.tip); a.surf.copy(a.tip).add(new THREE.Vector3(0, -0.025, 0)); }
    else { a.tip.copy(this.partOrigin).add(new THREE.Vector3(-0.09, 0.03 - PART_LIFT, 0)); a.surf.copy(a.tip).add(new THREE.Vector3(0, -0.025, 0)); }
  }

  update(s: FrameState, camera: THREE.PerspectiveCamera, size: { w: number; h: number }) {
    const p = s.p;
    const journey = 1 - Math.max(s.library, s.final);

    // ------------------------------------------------------------------ hero impeller (01–02)
    const spinRate = 1 - ramp(p, 0.07, 0.13);
    if (!s.portrait || true) this.spin += s.dt * 0.22 * spinRate * (s.intro > 0.6 ? 1 : s.intro);
    this.heroGroup.position.copy(this.partOrigin).add(new THREE.Vector3(0, 0.1, 0));
    this.heroGroup.rotation.set(0.62 - 0.08 * ramp(p, 0.0, 0.12), 0, -0.12);
    this.hero.group.rotation.set(0, this.spin, 0);
    const dissolve = ramp(p, 0.185, 0.24);
    this.hero.each((m) => { m.userData.u.uDissolve.value = dissolve; m.userData.u.uDissolveAt.value.copy(this.anchors.dive); });
    this.heroGroup.visible = journey > 0.5 && p < 0.25;
    this.hero.setMaterial(s.material, 1 - Math.exp(-s.dt * 6));

    this.resolveAnchors(s);

    // ------------------------------------------------------------------ build (04) + robot
    const b = s.build ?? range(p, 0.43, 0.565);
    const B = buildAt(b);
    this.buildB = b;
    const showMachineWorld = journey > 0.5 && p > 0.235;
    if (this.robot && this.platform && this.turntable && this.fixture && this.raw && this.mounted && this.machine && this.site) {
      this.robot.root.visible = showMachineWorld;
      this.platform.visible = showMachineWorld && p < 0.9;
      this.machine.root.visible = showMachineWorld && p > 0.39 && p < 0.97;
      // turntable spins with the build; afterwards it indexes slowly for inspection
      this.turntable.rotation.y = B.spin + (p > 0.565 ? (p - 0.565) * 2.2 : 0);
      this.partGroup.position.copy(this.partOrigin);
      this.partGroup.rotation.set(0, this.turntable.rotation.y, 0);
      // raw part reveal
      const showRaw = showMachineWorld && p > 0.38 && p < 0.9;
      this.raw.group.visible = showRaw;
      this.raw.each((m, part) => {
        const u = m.userData.u;
        u.uBuild.value = part === 'base' ? B.base : part === 'hub' ? B.hub : B.blades;
        u.uFresh.value = B.fresh;
        m.visible = part === 'base' ? B.baseOn : part === 'hub' ? B.hubOn : B.bladesOn;
      });
      // robot path: towards the robot side of the part
      const toRobot = this.robotBase.clone().sub(this.partOrigin).setY(0).normalize();
      const surfAt = (r: number, y: number) => this.partOrigin.clone().addScaledVector(toRobot, r).add(new THREE.Vector3(0, y, 0));
      const qProcess = { yaw: 0, sh: 0, el: 0, wr: 0 }, qBuild = { yaw: 0, sh: 0, el: 0, wr: 0 }, qPark = { yaw: 0, sh: 0, el: 0, wr: 0 }, q = { yaw: 0, sh: 0, el: 0, wr: 0 };
      this.robot.reach(surfAt(0.09, -PART_LIFT + 0.025), qProcess);
      this.robot.reach(surfAt(B.tipR, B.tipY + 0.025), qBuild);
      this.robot.reach(surfAt(0.26, 0.34), qPark);
      let w = qProcess;
      if (p > 0.4) w = RobotRig.lerp(qProcess, qBuild, ramp(p, 0.4, 0.43), q);
      if (p > 0.565 || (s.build !== null && b >= 0.97)) w = RobotRig.lerp(w === q ? { ...q } : w, qPark, ramp(p, 0.565, 0.61), { yaw: 0, sh: 0, el: 0, wr: 0 });
      if (s.build !== null) w = qBuild;
      this.robot.apply(w);
      // finished copy for precision
      const prec = showMachineWorld && p > 0.575 && p < 0.9;
      this.mounted.group.visible = prec;
      // comparison plane in camera-right direction through the part centre
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
      const auto = 1.02 - ramp(p, 0.6, 0.665) * 0.52;            // screen x: sweep from all raw to half / half
      const u = s.compareTouched ? s.compare : auto;
      this.compareU = u;
      const center = this.partOrigin.clone().add(new THREE.Vector3(0, 0.02, 0));
      // u is a screen-x fraction: cast through it onto the plane facing the camera at the part centre
      const ndc = new THREE.Vector3(u * 2 - 1, 0, 0.5).unproject(camera).sub(camera.position).normalize();
      const fwdC = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const tHit = center.clone().sub(camera.position).dot(fwdC) / Math.max(1e-4, ndc.dot(fwdC));
      const pos = camera.position.clone().addScaledVector(ndc, tHit);
      const plane = new THREE.Vector4(right.x, right.y, right.z, -right.dot(pos));
      const compareOn = s.display === 'raw' && p > 0.575;
      const fwd = camera.position.clone().sub(center).setY(0).normalize();
      const sect = new THREE.Vector4(fwd.x, 0, fwd.z, -fwd.dot(center));
      this.mounted.each((m) => { const U = m.userData.u; U.uCompare.value = compareOn ? 1 : 0; U.uComparePlane.value.copy(plane); U.uSection.value = s.display === 'section' ? 1 : 0; U.uSectionPlane.value.copy(sect); m.wireframe = s.display === 'wireframe'; });
      this.raw.each((m) => { const U = m.userData.u; U.uCompare.value = compareOn && p > 0.575 ? -1 : 0; U.uComparePlane.value.copy(plane); U.uSection.value = s.display === 'section' && p > 0.575 ? 1 : 0; U.uSectionPlane.value.copy(sect); m.wireframe = s.display === 'wireframe' && p > 0.575; });
      if (p > 0.575 && (s.display === 'material' || s.display === 'section' || s.display === 'wireframe')) this.raw.group.visible = false;
      this.mounted.setMaterial(s.material, 1 - Math.exp(-s.dt * 6));
      // cutaway
      this.robot.setCut(s.cut, camera);
      // machine explode + site
      this.machine.explode = s.exploded; this.machine.update();
      const siteOn = journey > 0.5 && p > 0.83;
      this.site.facility.visible = siteOn;
      this.site.env.visible = journey > 0.5 && p > 0.875;
      this.site.sky.visible = journey > 0.5 && p > 0.875;
      if (s.part) this.lights.focusTarget.copy(s.part === 'deposition' ? this.anchors.tip : s.part === 'robot' ? this.robotBase.clone().add(new THREE.Vector3(0.1, 0.5, 0)) : s.part === 'platform' ? this.platformAt.clone().add(new THREE.Vector3(0, 0.15, 0)) : this.machine.anchor(s.part));
    }

    // ------------------------------------------------------------------ powder
    if (this.powder) {
      const U = this.powder.u;
      const M = MATERIALS[s.material];
      U.uTime.value = s.time;
      const inCloud = ramp(p, 0.165, 0.205);
      const jetOn = ramp(p, 0.255, 0.3);
      const buildJet = p > 0.4 ? B.spraying : 1;
      U.uOpacity.value = journey * inCloud * (p < 0.4 ? 1 : buildJet) * (1 - ramp(p, 0.565, 0.58));
      U.uMorph.value = jetOn;
      U.uFlow.value = ramp(p, 0.225, 0.26);
      U.uCenter.value.copy(this.anchors.dive).addScaledVector(this.anchors.heroN, 0.006);
      U.uCloudR.value = 0.04;
      U.uJetA.value.copy(this.anchors.tip); U.uJetB.value.copy(this.anchors.surf);
      U.uSpeed.value = s.mode === 'process' ? lerp(0.9, 0.18, s.modeT) : 0.9;
      U.uJetR0.value = 0.0022; U.uJetR1.value = 0.0042;
      U.uGrain.value = lerp(0.0007, 0.00024, jetOn);
      U.uDensity.value = this.quality === 'low' ? 0.8 : this.quality === 'medium' ? 0.5 : 0.28;
      U.uScreen.value = size.h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      (U.uColor.value as THREE.Color).lerp(new THREE.Color(M.color), 1 - Math.exp(-s.dt * 6));
      U.uRough.value = lerp(U.uRough.value, M.rough, 1 - Math.exp(-s.dt * 6));
      U.uKey.value.set(0.5, 0.8, 0.35).transformDirection(camera.matrixWorldInverse);
      this.powder.points.visible = U.uOpacity.value > 0.001;
      const gshow = journey * ramp(p, 0.17, 0.205) * (1 - ramp(p, 0.245, 0.275));
      this.powder.grainU.uShow.value = gshow; this.powder.grainU.uTime.value = s.time;
      this.powder.grainU.uCenter.value.copy(U.uCenter.value); this.powder.grainU.uR.value = 0.04;
      (this.powder.grains[0].material as THREE.MeshPhysicalMaterial).color.copy(U.uColor.value);
      (this.powder.grains[0].material as THREE.MeshPhysicalMaterial).roughness = U.uRough.value;
      for (const g of this.powder.grains) g.visible = gshow > 0.001;
    }

    // ------------------------------------------------------------------ library + closing pockets
    if (this.specimen) {
      this.specimen.visible = s.library > 0.01;
      this.specimen.position.copy(STUDIO).add(new THREE.Vector3(0, -0.045, 0));
      this.specimen.rotation.set(0.2, s.time * 0.25, 0);
      const LM = MATERIALS[s.libraryMaterial];
      const sm = this.specimen.material as THREE.MeshPhysicalMaterial;
      sm.color.lerp(new THREE.Color(LM.color), 1 - Math.exp(-s.dt * 5)); sm.roughness = lerp(sm.roughness, LM.rough, 1 - Math.exp(-s.dt * 5));
    }
    this.closing.group.visible = s.final > 0.01; this.closingSurface.visible = s.final > 0.01;
    this.closingSurface.position.copy(STUDIO).add(new THREE.Vector3(0, -0.03 - 0.03, 0));
    this.closing.group.position.copy(STUDIO).add(new THREE.Vector3(0.14, -0.03 + PART_LIFT - 0.0, 0));
    this.closing.group.rotation.set(0, 0.6 + s.time * 0.02, 0);
    this.closing.setMaterial(s.material, 1);

    // ------------------------------------------------------------------ background, fog, lighting
    const bg = this.scene.background as THREE.Color;
    bg.copy(BG.studio).lerp(BG.macro, ramp(p, 0.16, 0.22) * (1 - ramp(p, 0.36, 0.44))).lerp(BG.machine, ramp(p, 0.4, 0.46) * (1 - ramp(p, 0.58, 0.62))).lerp(BG.studio, 0).lerp(BG.machine, ramp(p, 0.72, 0.78)).lerp(BG.hall, ramp(p, 0.83, 0.9));
    if (s.library > 0 || s.final > 0) bg.lerp(BG.studio, Math.max(s.library, s.final));
    const outdoor = ramp(p, 0.875, 0.93) * journey;
    this.fog.density = outdoor * 0.0026;
    this.fog.color.set('#cdb89c');
    if (this.site) this.site.sky.visible = this.site.sky.visible && outdoor > 0;
    this.lights.update(p, this.partOrigin, this.anchors.hero, s.intro, this.site?.sun ?? new THREE.Vector3(0.5, 0.3, -0.6), s.focus, s.final, s.library);

    // ------------------------------------------------------------------ camera
    evaluateShot(p, this.anchors, this.shot);
    // intro push: start a little further away
    const push = 1 + 0.22 * (1 - smooth(s.intro));
    this.shot.pos.sub(this.shot.tgt).multiplyScalar(push).add(this.shot.tgt);
    let target = this.shot;
    if (s.library > 0.01 || s.final > 0.01) {
      const lib = { pos: STUDIO.clone().add(s.portrait ? new THREE.Vector3(0, 0.07, 0.42) : new THREE.Vector3(-0.07, 0.05, 0.3)), tgt: STUDIO.clone().add(s.portrait ? new THREE.Vector3(0, -0.06, 0) : new THREE.Vector3(-0.08, -0.01, 0)), fov: 30 };
      const fin = { pos: STUDIO.clone().add(s.portrait ? new THREE.Vector3(0.1, 0.25, 0.95) : new THREE.Vector3(-0.1, 0.16, 0.62)), tgt: STUDIO.clone().add(s.portrait ? new THREE.Vector3(0.12, -0.12, 0) : new THREE.Vector3(-0.06, 0.0, 0)), fov: 30 };
      target = s.final > s.library ? fin : lib;
    }
    this.target.pos.copy(target.pos); this.target.tgt.copy(target.tgt); this.target.fov = target.fov;
    if (this.override) {
      this.cam.pos.copy(this.override.pos); this.cam.tgt.copy(this.override.tgt); this.cam.fov = this.override.fov;
    } else {
      this.cam.pos.copy(target.pos); this.cam.tgt.copy(target.tgt); this.cam.fov = target.fov;
    }
    // pointer parallax: a few degrees around the target, damped
    const pk = s.mode === 'scroll' ? 1 : 0;
    this.par.x = damp(this.par.x, s.pointer.x * pk, 2.5, s.dt);
    this.par.y = damp(this.par.y, s.pointer.y * pk, 2.5, s.dt);
    const rel = this.cam.pos.clone().sub(this.cam.tgt);
    const sph = new THREE.Spherical().setFromVector3(rel);
    sph.theta -= this.par.x * THREE.MathUtils.degToRad(3.5);
    sph.phi = THREE.MathUtils.clamp(sph.phi + this.par.y * THREE.MathUtils.degToRad(2.5), 0.05, Math.PI - 0.05);
    camera.position.copy(this.cam.tgt).add(this.v.setFromSpherical(sph));
    camera.up.set(0, 1, 0);
    camera.lookAt(this.cam.tgt);
    const d = camera.position.distanceTo(this.cam.tgt);
    camera.near = THREE.MathUtils.clamp(d * 0.03, 0.0005, 0.25);
    camera.far = outdoor > 0 ? 14000 : Math.max(40, camera.near * 40000);
    camera.fov = this.cam.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Screen positions of the annotation pins for the active mode (hidden when behind the component). */
  projectPins(ids: { id: string; world: THREE.Vector3; occluders?: THREE.Object3D[] }[], camera: THREE.Camera, w: number, h: number) {
    this.pins.length = 0;
    for (const { id, world, occluders } of ids) {
      const v = world.clone().project(camera);
      let visible = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      if (visible && occluders?.length) {
        const dir = world.clone().sub(camera.position); const dist = dir.length(); dir.normalize();
        this.ray.set(camera.position, dir); this.ray.far = dist - 0.004;
        const hit = this.ray.intersectObjects(occluders, true).find((x) => (x.object as THREE.Mesh).visible);
        if (hit) visible = false;
      }
      this.pins.push({ id, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible });
    }
    return this.pins;
  }
}
export { clamp01 };
