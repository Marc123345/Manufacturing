'use client';
// Wires the page to the 3D experience: WebGL support + quality, Lenis smooth scroll driving the journey
// progress, the post-journey phases (library, closing, hidden), scroll lock in interaction modes, the
// showcase clock, and the no-WebGL fallback.
import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useXP } from '@/store/experienceStore';
import { drive } from '@/lib/drive';
import { detectQuality, hasWebGL, prefersReducedMotion } from '@/lib/quality';
import { modelUrl } from '@/lib/models';
import { useModel } from '@/lib/loadModel';
import { scrollRef } from '@/lib/scroll';
import { CHAPTERS } from '@/lib/content';
import { audioUpdate } from '@/lib/audio';
import { showcaseAt } from '@/lib/animation/showcase';
import Loader from '@/components/ui/Loader';

const Experience = dynamic(() => import('./Experience'), { ssr: false });

export default function ExperienceRoot({ showcase = false }: { showcase?: boolean }) {
  const webgl = useXP((s) => s.webgl);
  const mode = useXP((s) => s.mode);
  const loadError = useXP((s) => s.loadError);

  useEffect(() => {
    const qs = new URLSearchParams(location.search);
    const ok = hasWebGL() && qs.get('webgl') !== 'off';
    const reduced = prefersReducedMotion() || qs.get('motion') === 'reduced';
    drive.touch = matchMedia('(pointer: coarse)').matches;
    drive.film = qs.get('film') === '1';
    if (showcase) {
      const f = qs.get('format');
      drive.showcase = { t: Number(qs.get('t') ?? 0), playing: qs.get('paused') !== 'true', format: f === 'portrait' ? 'portrait' : f === 'vertical' ? 'vertical' : 'landscape', capture: qs.get('capture') === '1' };
      document.documentElement.classList.add('showcase');
    }
    useXP.getState().set({ webgl: ok, quality: showcase || drive.film ? 'high' : detectQuality(), reduced });
    if (ok) useModel.preload(modelUrl('impeller-finished'));
  }, [showcase]);

  // pointer + orientation
  useEffect(() => {
    const onResize = () => { drive.portrait = drive.showcase ? drive.showcase.format !== 'landscape' : innerWidth / innerHeight < 0.85; measure(); };
    const onMove = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; drive.pointer.x = (e.clientX / innerWidth) * 2 - 1; drive.pointer.y = (e.clientY / innerHeight) * 2 - 1; };
    onResize();
    addEventListener('resize', onResize); addEventListener('pointermove', onMove, { passive: true });
    return () => { removeEventListener('resize', onResize); removeEventListener('pointermove', onMove); };
  }, []);

  // smooth scroll → journey progress, chapter, phase
  useEffect(() => {
    if (showcase) return;
    gsap.registerPlugin(ScrollTrigger);
    const reduced = useXP.getState().reduced;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: !reduced, touchMultiplier: 1.4 });
    scrollRef.lenis = lenis;
    (window as unknown as { __forgeTo: unknown }).__forgeTo = (id: string, off = 0) => { const el = document.getElementById(id); if (el) lenis.scrollTo(el, { immediate: true, force: true, offset: off }); };
    (window as unknown as { __forgeGo: unknown }).__forgeGo = (p: number) => { measure(); lenis.scrollTo(scrollRef.journeyTop + p * scrollRef.journeyLen, { immediate: true, force: true }); };
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (t: number) => { lenis.raf(t * 1000); };
    gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0);
    measure();
    const onScroll = () => update();
    addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => { measure(); update(); });
    ro.observe(document.body);
    update();
    return () => { gsap.ticker.remove(raf); lenis.destroy(); scrollRef.lenis = null; removeEventListener('scroll', onScroll); ro.disconnect(); };
  }, [showcase]);

  // showcase clock: deterministic timeline drives progress + interactions
  useEffect(() => {
    if (!showcase) return;
    let raf = 0, last = performance.now();
    const tick = () => {
      const sc = drive.showcase!; const now = performance.now();
      if (!sc.capture && sc.playing) sc.t += (now - last) / 1000;
      last = now;
      showcaseAt(sc.t);
      raf = requestAnimationFrame(tick);
    };
    tick();
    (window as unknown as { __forgeShow: unknown }).__forgeShow = { setT: (t: number) => { drive.showcase!.t = t; showcaseAt(t); } };
    return () => cancelAnimationFrame(raf);
  }, [showcase]);

  // lock page scroll while an interaction mode owns the camera
  useEffect(() => {
    const on = mode !== 'scroll';
    document.body.classList.toggle('mode-active', on);
    if (on) scrollRef.lenis?.stop(); else scrollRef.lenis?.start();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && on) useXP.getState().set({ mode: 'scroll', part: null, exploded: false, buildOverride: null, buildPlaying: false }); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [mode]);

  // sound follows the journey
  useEffect(() => { let raf = 0; const t = () => { audioUpdate(drive.p, drive.build); raf = requestAnimationFrame(t); }; t(); return () => cancelAnimationFrame(raf); }, []);

  if (webgl === false || loadError === 'context-lost') return <Fallback />;
  return (
    <>
      {webgl && <div className="exp-canvas"><Experience /></div>}
      {!showcase && <Loader />}
    </>
  );
}

function measure() {
  const j = document.getElementById('journey');
  if (!j) return;
  const top = j.getBoundingClientRect().top + scrollY;
  scrollRef.journeyTop = top;
  scrollRef.journeyLen = Math.max(1, j.offsetHeight - innerHeight);
}

let lastChapter = -1, lastPhase = '';
function update() {
  const y = scrollY;
  const p = Math.min(1, Math.max(0, (y - scrollRef.journeyTop) / scrollRef.journeyLen));
  if (useXP.getState().mode === 'scroll') drive.pRaw = p;
  const ch = CHAPTERS.findIndex((c) => p >= c.range[0] && p < c.range[1] + (c.range[1] === 1 ? 0.01 : 0));
  if (ch !== lastChapter && ch >= 0) { lastChapter = ch; useXP.getState().set({ chapter: ch }); }
  // phase after the journey: which section is under the middle of the screen
  const mid = innerHeight * 0.5;
  const sec = (id: string) => { const el = document.getElementById(id); if (!el) return 0; const r = el.getBoundingClientRect(); return r.top < mid && r.bottom > mid ? 1 : 0; };
  const lib = sec('library'), fin = sec('closing');
  const jEl = document.getElementById('journey');
  const inJourney = jEl ? jEl.getBoundingClientRect().bottom > innerHeight * 0.35 : true;
  const phase = inJourney ? 'journey' : lib ? 'library' : fin ? 'final' : 'hidden';
  drive.library = phase === 'library' ? 1 : 0; drive.final = phase === 'final' ? 1 : 0;
  if (phase !== lastPhase) { lastPhase = phase; useXP.getState().set({ phase: phase as never }); }
}

/** No WebGL (or the context was lost): a rendered still keeps the story; every section stays readable. */
function Fallback() {
  return (
    <div aria-hidden="true" className="fixed inset-0 z-0 bg-carbon">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <picture><source srcSet="/images/fallback-hero.webp" type="image/webp" /><img src="/images/fallback-hero.jpg" alt="" width={1920} height={1080} className="h-full w-full object-contain opacity-80" /></picture>
    </div>
  );
}

