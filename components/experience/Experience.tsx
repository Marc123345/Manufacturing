'use client';
// The one persistent WebGL canvas. Loads the hero first, attaches later chapters as their models arrive,
// and runs one frame loop: scroll → World → interaction modes → pins → post-processing.
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, advance } from '@react-three/fiber';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, NoiseEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, BlendFunction } from 'postprocessing';
import { useModel, fetchModel } from '@/lib/loadModel';
import { modelUrl, LATER_MODELS, type ModelName } from '@/lib/models';
import { useXP, xp, type Mode } from '@/store/experienceStore';
import { drive } from '@/lib/drive';
import { QUALITY } from '@/lib/quality';
import { damp, smooth } from '@/lib/animation/ease';
import { World, type FrameState } from './World';
import { PerformanceManager } from './PerformanceManager';
import { pinsOut } from '@/components/controls/pins';

type Pose = { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
const clonePose = (p: Pose): Pose => ({ pos: p.pos.clone(), tgt: p.tgt.clone(), fov: p.fov });

function Director() {
  const { gl, scene, camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const hero = useModel(modelUrl('impeller-finished'));
  const quality = useXP((s) => s.quality);
  const world = useMemo(() => new World(scene, gl, hero, xp().quality), [scene, gl, hero]);
  const perf = useMemo(() => new PerformanceManager(), []);
  const composer = useRef<EffectComposer | null>(null);
  const controls = useMemo(() => { const c = new OrbitControls(camera, gl.domElement); c.enabled = false; c.enableDamping = true; c.dampingFactor = 0.08; c.enablePan = false; c.rotateSpeed = 0.6; c.zoomSpeed = 0.6; return c; }, [camera, gl]);
  const st = useRef({ mode: 'scroll' as Mode, modeT: 1, from: null as Pose | null, to: null as (() => Pose) | null, part: null as string | null, cut: 0, focus: 0, explode: 0, buildT: 0, last: performance.now() / 1000, introStarted: false });

  // ------------------------------------------------------------ post-processing chain
  useEffect(() => {
    const Q = QUALITY[quality];
    const c = new EffectComposer(gl, { multisampling: Q.msaa, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    const effects = [] as ConstructorParameters<typeof EffectPass>[1][];
    if (Q.bloom) effects.push(new BloomEffect({ luminanceThreshold: 0.92, luminanceSmoothing: 0.2, intensity: 0.32, mipmapBlur: true, radius: 0.6 }));
    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.AGX }));
    effects.push(new VignetteEffect({ offset: 0.32, darkness: 0.55 }));
    if (Q.noise) { const n = new NoiseEffect({ premultiply: true, blendFunction: BlendFunction.SOFT_LIGHT }); n.blendMode.opacity.value = 0.12; effects.push(n); }
    if (!Q.msaa) effects.push(new SMAAEffect());
    c.addPass(new EffectPass(camera, ...effects));
    c.setSize(size.width, size.height);
    composer.current = c;
    return () => { c.dispose(); composer.current = null; };
  }, [gl, scene, camera, quality, size.width, size.height]);
  useEffect(() => { world.setQuality(quality); gl.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[quality].dpr)); }, [world, quality, gl]);

  // ------------------------------------------------------------ hero ready → compile, then load the rest progressively
  useEffect(() => {
    let alive = true;
    gl.compileAsync(scene, camera).catch(() => undefined).finally(() => {
      if (!alive) return;
      useXP.getState().set({ ready: true, progress: Math.max(xp().progress, 30) });
    });
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const out: Record<string, GLTF> = {};
    let done = 0;
    const ctrl = new AbortController();
    Promise.all(LATER_MODELS.map(async (name: ModelName) => {
      const buf = await fetchModel(modelUrl(name), ctrl.signal);
      out[name] = await loader.parseAsync(buf, '/models/');
      done++;
      if (alive) useXP.getState().set({ progress: Math.max(xp().progress, Math.round(30 + (70 * done) / LATER_MODELS.length)) });
    })).then(async () => {
      if (!alive) return;
      world.attachLater(out, gl);
      await gl.compileAsync(scene, camera).catch(() => undefined);
      useXP.getState().set({ allReady: true, progress: 100 });
    }).catch((e) => { if (alive && e?.name !== 'AbortError') { console.warn('[forge] later chapters failed to load', e); useXP.getState().set({ loadError: String(e?.message ?? e), progress: 100 }); } });
    return () => { alive = false; ctrl.abort(); };
  }, [world, gl, scene, camera]);

  // ------------------------------------------------------------ WebGL context loss
  useEffect(() => {
    const el = gl.domElement;
    const lost = (e: Event) => { e.preventDefault(); useXP.getState().set({ loadError: 'context-lost' }); };
    const restored = () => { useXP.getState().set({ loadError: null }); };
    el.addEventListener('webglcontextlost', lost); el.addEventListener('webglcontextrestored', restored);
    return () => { el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', restored); };
  }, [gl]);

  // ------------------------------------------------------------ frame loop (renders manually)
  useFrame(() => {
    const S = useXP.getState();
    const now = performance.now() / 1000;
    let dt = Math.min(0.05, now - st.current.last); st.current.last = now;
    if (drive.stepping) dt = 1 / 30;
    if (!S.paused || drive.stepping) drive.clock += dt;
    const sdt = S.paused && !drive.stepping ? 0 : dt;
    if (S.ready && drive.introT0 < 0) drive.introT0 = drive.clock;
    const intro = S.ready ? (S.reduced ? 1 : smooth(Math.min(1, (drive.clock - drive.introT0) / 2.8))) : 0;

    // journey progress: damped for weight (camera mass), instant in reduced motion
    drive.p = S.reduced || drive.stepping ? drive.pRaw : damp(drive.p, drive.pRaw, 4.2, dt);
    const r = st.current;

    // mode changes → camera tween (1.2–1.4 s, eased) between the scroll shot and the mode's camera
    if (S.mode !== r.mode || S.part !== r.part) {
      r.from = clonePose({ pos: camera.position.clone(), tgt: world.cam.tgt.clone(), fov: cam.fov });
      controls.enabled = false;
      const m = S.mode;
      if (m === 'scroll') r.to = () => world.target;
      else if (m === 'process') r.to = () => ({ pos: world.anchors.tip.clone().add(new THREE.Vector3(0.12, 0.12, 0.2)), tgt: world.anchors.tip.clone().add(new THREE.Vector3(0, 0.1, 0)), fov: 30 });
      else if (m === 'formation' || m === 'inspect') { const t = world.partOrigin.clone().add(new THREE.Vector3(0, 0.03, 0)); const p0 = camera.position.clone().sub(t).setLength(0.48).add(t); r.to = () => ({ pos: p0, tgt: t, fov: 30 }); }
      else if (m === 'machine') {
        if (S.part && world.machine) {
          const a = S.part === 'deposition' ? world.anchors.tip.clone().add(new THREE.Vector3(0, 0.1, 0)) : S.part === 'robot' ? world.robotBase.clone().add(new THREE.Vector3(0.15, 0.45, 0)) : S.part === 'platform' ? world.platformAt.clone().add(new THREE.Vector3(0, 0.2, 0)) : world.machine.anchor(S.part);
          const dist = S.part === 'enclosure' ? 4.4 : S.part === 'material' ? 2.2 : 1.3;
          const dir = new THREE.Vector3(0.55, 0.32, 0.78).normalize();
          r.to = () => ({ pos: a.clone().addScaledVector(dir, dist), tgt: a.clone(), fov: 32 });
        } else { const t = new THREE.Vector3(-0.15, 1.15, 0); r.to = () => ({ pos: new THREE.Vector3(3.9, 1.9, 3.6), tgt: t, fov: 34 }); }
      }
      r.mode = m; r.part = S.part; r.modeT = 0;
    }
    const dur = r.mode === 'machine' ? 1.4 : 1.2;
    r.modeT = Math.min(1, r.modeT + dt / dur);
    if (r.from && r.to) {
      const to = r.to(); const k = smooth(r.modeT);
      const orbit = (r.mode === 'formation' || r.mode === 'inspect' || r.mode === 'machine') && r.modeT >= 1;
      if (orbit) {
        if (!controls.enabled) {
          controls.target.copy(to.tgt); controls.enabled = true;
          const near = r.mode === 'machine' ? (S.part ? 0.6 : 2.4) : 0.22;
          controls.minDistance = near; controls.maxDistance = r.mode === 'machine' ? 7 : 0.9;
          controls.minPolarAngle = 0.2; controls.maxPolarAngle = Math.PI * 0.62;
        }
        controls.update();
        world.override = { pos: camera.position.clone(), tgt: controls.target.clone(), fov: to.fov };
      } else {
        world.override = { pos: r.from.pos.clone().lerp(to.pos, k), tgt: r.from.tgt.clone().lerp(to.tgt, k), fov: r.from.fov + (to.fov - r.from.fov) * k };
        if (r.mode === 'scroll' && r.modeT >= 1) { world.override = null; r.from = null; r.to = null; }
      }
    }

    // interaction values (animated, never instant)
    r.cut = damp(r.cut, S.mode === 'process' ? 1 : 0, 3.2, dt);
    r.focus = damp(r.focus, S.mode === 'machine' && S.part ? 1 : 0, 3, dt);
    r.explode = damp(r.explode, S.exploded && S.mode === 'machine' ? 1 : 0, 2.2, dt);
    // formation timeline: playing advances the illustrative build at a fixed pace (~14 s end to end)
    if (S.buildOverride !== null && S.buildPlaying) {
      const nb = Math.min(1, S.buildOverride + sdt / 14);
      useXP.setState({ buildOverride: nb, buildPlaying: nb < 1 });
    }

    const fs: FrameState = {
      p: drive.p, dt: sdt, time: drive.clock, intro, mode: S.mode, modeT: r.modeT, material: S.material, libraryMaterial: S.libraryMaterial,
      display: S.display, compare: drive.compare, compareTouched: S.compareTouched, build: S.buildOverride, exploded: r.explode, part: S.part, focus: r.focus,
      pointer: drive.pointer, portrait: drive.portrait, library: drive.library, final: drive.final, cut: r.cut,
    };
    world.update(fs, cam, { w: gl.domElement.width, h: gl.domElement.height });
    drive.compareShown = world.compareU; drive.build = world.buildB;

    // annotation pins for the active interaction
    const ids: Parameters<World['projectPins']>[0] = [];
    if (world.robot && S.mode === 'process' && r.cut > 0.6) {
      for (const k of ['feed', 'accel', 'deposit'] as const) ids.push({ id: k, world: world.robot.anchors[k].getWorldPosition(new THREE.Vector3()) });
    }
    if (world.mounted && (S.mode === 'inspect' || (S.mode === 'scroll' && drive.p > 0.62 && drive.p < 0.715))) {
      const g = world.mounted.group; g.updateMatrixWorld(true);
      const L = (x: number, y: number, z: number) => g.localToWorld(new THREE.Vector3(x, y, z));
      const occ = world.mounted.meshes.concat(world.raw?.meshes ?? []);
      ids.push({ id: 'bore', world: L(0, 0.07, 0.0), occluders: occ }, { id: 'blade', world: L(Math.cos(1.2) * 0.12, 0.035, Math.sin(1.2) * 0.12), occluders: occ },
        { id: 'mount', world: L(0.03, 0.069, 0.012), occluders: occ }, { id: 'structure', world: L(0.163, 0.006, 0.0), occluders: occ });
    }
    pinsOut.list = world.projectPins(ids, camera, size.width, size.height);

    perf.sample(dt, drive.stepping || !!drive.showcase);
    const hidden = useXP.getState().phase === 'hidden';
    if (!hidden && composer.current) composer.current.render(sdt);
  }, 1);
  return null;
}

export default function Experience() {
  const quality = useXP((s) => s.quality);
  // /showcase capture and ?film=1 (scripts/film.mjs) render only when the recorder steps a frame
  const capture = !!drive.showcase?.capture || drive.film;
  useEffect(() => {
    (window as unknown as { __forge: unknown }).__forge = {
      ready: () => useXP.getState().allReady,
      step: () => new Promise<void>((res) => { drive.stepping = true; advance(performance.now()); requestAnimationFrame(() => res()); }),
    };
  }, []);
  return (
    <div className="fixed inset-0 z-0" aria-hidden="true">
      <Canvas
        frameloop={capture ? 'never' : 'always'}
        dpr={[1, QUALITY[quality].dpr]}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, depth: true, preserveDrawingBuffer: capture }}
        camera={{ fov: 28, near: 0.01, far: 100, position: [0, 1.3, 1] }}
        shadows={QUALITY[quality].shadows > 0 ? { type: THREE.PCFSoftShadowMap } : false}
        onCreated={({ gl }) => { gl.localClippingEnabled = true; gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace; }}
      >
        <Suspense fallback={null}><Director /></Suspense>
      </Canvas>
    </div>
  );
}
