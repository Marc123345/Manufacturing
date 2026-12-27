'use client';
// The seven chapters of the cinematic journey. Each chapter is a scroll segment sized to its share of the
// timeline; its copy is sticky and revealed with masked lines while the chapter is active.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowButton, ArrowLink } from '@/components/ui/ArrowButton';
import { ArrowDown, ArrowUpRight, Play, Pause, RotateCcw, Scan, X } from 'lucide-react';
import { useXP, type MaterialKey } from '@/store/experienceStore';
import { CHAPTERS, MATERIALS, PROCESS_NOTES, INSPECT_NOTES, M1_PARTS } from '@/lib/content';
import { stageAt } from '@/lib/animation/build';
import { drive } from '@/lib/drive';
import { scrollToProgress } from '@/lib/scroll';
import { pinsOut } from '@/components/controls/pins';

const TOTAL_VH = { desktop: 1150, mobile: 860 };

function Chapter({ i, children, align = 'left', className = '' }: { i: number; children: ReactNode; align?: 'left' | 'right' | 'bottom'; className?: string }) {
  const active = useXP((s) => s.chapter === i);
  const c = CHAPTERS[i];
  const share = c.range[1] - c.range[0];
  return (
    <section id={c.id} aria-labelledby={`${c.id}-h`} className="chapter relative" style={{ height: `calc(var(--journey-vh) * ${share}${i === 6 ? ' + 100svh' : ''})` }}>
      <div className={`chapter-copy sticky top-0 flex h-[100svh] ${align === 'bottom' ? 'items-end' : 'items-end md:items-center'} ${active ? 'in' : ''} ${className}`}>
        <div className={`shell w-full pb-[max(88px,calc(env(safe-area-inset-bottom)+80px))] md:pb-0 ${align === 'right' ? 'md:flex md:justify-end' : ''} ${align === 'bottom' ? 'md:pb-24' : ''}`}>
          <div className={`relative max-w-[560px] transition-opacity duration-500 ${active ? 'opacity-100' : 'opacity-0'}`}>
            <p className="t-label mb-5 flex gap-3"><span className="text-signal">{c.n}</span><span className="muted">{c.name}</span></p>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}

const Lines = ({ id, lines, cls = 't-h1' }: { id: string; lines: string[]; cls?: string }) => (
  <h2 id={id} className={`${cls} mb-6`}>{lines.map((l) => <span key={l} className="mask"><span>{l}</span></span>)}</h2>
);

function Hero() {
  const ready = useXP((s) => s.ready);
  const webgl = useXP((s) => s.webgl);
  const [shown, setShown] = useState(false);
  useEffect(() => { if (ready || webgl === false) { const t = setTimeout(() => setShown(true), 1100); return () => clearTimeout(t); } }, [ready, webgl]);
  const c = CHAPTERS[0];
  return (
    <section id={c.id} aria-labelledby="overview-h" className="relative" style={{ height: `calc(var(--journey-vh) * ${c.range[1]})` }}>
      <div className={`chapter-copy sticky top-0 flex h-[100svh] items-end md:items-center ${shown ? 'in' : ''}`}>
        <div className="shell w-full pb-[max(92px,calc(env(safe-area-inset-bottom)+84px))] md:pb-0">
          <h1 id="overview-h" className="t-hero mb-7 max-w-[12.5ch]">
            <span className="mask"><span>Manufacturing,</span></span>
            <span className="mask"><span>wherever it&rsquo;s</span></span>
            <span className="mask"><span>needed.</span></span>
          </h1>
          <p className="fade t-lead mb-9 text-aluminium">Industrial metal additive manufacturing systems that bring production closer to the point of demand.</p>
          <div className="fade flex flex-wrap gap-3">
            <ArrowButton icon="down" onClick={() => scrollToProgress(0.13)}>Explore the technology</ArrowButton>
            <ArrowLink tone="ghost" icon="out" href="/systems">View our systems</ArrowLink>
          </div>
        </div>
      </div>
    </section>
  );
}

export function MaterialSelect({ value, onChange, label = 'Material' }: { value: MaterialKey; onChange: (m: MaterialKey) => void; label?: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {(Object.keys(MATERIALS) as MaterialKey[]).map((k) => (
        <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}>{MATERIALS[k].name}</button>
      ))}
    </div>
  );
}

function MaterialChapter() {
  const material = useXP((s) => s.material);
  const M = MATERIALS[material];
  return (
    <Chapter i={1}>
      <Lines id="material-h" lines={['It starts with', 'a particle.']} />
      <p className="fade t-body mb-8">Metal powder is the starting point. Through controlled acceleration and impact, individual particles can be consolidated into solid metal structures.</p>
      <div className="fade grid gap-4">
        <MaterialSelect value={material} onChange={(m) => useXP.getState().set({ material: m })} />
        <div className="flex items-start gap-4 border-t hair pt-4">
          <span className="mt-1 block h-8 w-8 shrink-0" style={{ background: M.color }} aria-hidden="true" />
          <p className="text-[15px] leading-relaxed"><span className="text-bone">{M.line}</span> <span className="muted">Illustrative material example.</span></p>
        </div>
      </div>
    </Chapter>
  );
}

function ProcessChapter() {
  const mode = useXP((s) => s.mode);
  return (
    <Chapter i={2}>
      <Lines id="process-h" lines={['Built through', 'kinetic energy.']} />
      <p className="fade t-body mb-8">Cold spray additive manufacturing accelerates metal particles towards a surface. On impact, the particles deform and bond, building material in the solid state.</p>
      <div className="fade">
        <button className="btn btn-solid pointer-events-auto" onClick={() => useXP.getState().set({ mode: 'process', annotation: null })} aria-pressed={mode === 'process'}>
          <Scan size={16} strokeWidth={1.5} /> Explore the process
        </button>
      </div>
    </Chapter>
  );
}

function FormationChapter() {
  return (
    <Chapter i={3}>
      <Lines id="formation-h" lines={['Particle by', 'particle.']} />
      <p className="fade t-body mb-8">Controlled deposition builds material across a prepared surface, creating near-net-shape components that can be finished to their required geometry.</p>
      <div className="fade"><BuildTimeline /></div>
    </Chapter>
  );
}

/** Play / pause / restart / scrub / inspect for the illustrative build. Scroll drives it until touched. */
function BuildTimeline() {
  const override = useXP((s) => s.buildOverride);
  const playing = useXP((s) => s.buildPlaying);
  const mode = useXP((s) => s.mode);
  const pct = useRef<HTMLSpanElement>(null); const stage = useRef<HTMLSpanElement>(null); const range = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let raf = 0;
    const t = () => {
      const b = drive.build;
      if (pct.current) pct.current.textContent = `${Math.round(b * 100)}%`;
      if (stage.current) { const s = stageAt(b); stage.current.textContent = `${s.n}  ${s.name}`; }
      if (range.current && document.activeElement !== range.current) range.current.value = String(Math.round(b * 1000));
      raf = requestAnimationFrame(t);
    };
    t(); return () => cancelAnimationFrame(raf);
  }, []);
  const set = useXP.getState().set;
  const take = () => (override === null ? drive.build : override);
  return (
    <div className="panel pointer-events-auto grid gap-3 p-4">
      <div className="flex items-center justify-between gap-4">
        <span ref={stage} className="t-label text-bone" aria-live="off">01 Prepared base surface</span>
        <span className="t-label muted"><span ref={pct}>0%</span> of illustration</span>
      </div>
      <input ref={range} className="scrub" type="range" min={0} max={1000} defaultValue={0} aria-label="Build progress"
        onChange={(e) => set({ buildOverride: Number(e.target.value) / 1000, buildPlaying: false })} />
      <div className="flex flex-wrap gap-2">
        <button className="btn h-10 px-3 text-[13px]" onClick={() => set({ buildOverride: take() >= 0.999 ? 0 : take(), buildPlaying: !playing })} aria-label={playing ? 'Pause build' : 'Play build'}>
          {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? 'Pause' : 'Play'}
        </button>
        <button className="btn h-10 px-3 text-[13px]" onClick={() => set({ buildOverride: 0, buildPlaying: true })}><RotateCcw size={14} /> Restart</button>
        <button className="btn h-10 px-3 text-[13px]" aria-pressed={mode === 'formation'} onClick={() => set({ mode: 'formation', buildOverride: take(), buildPlaying: false })}><Scan size={14} /> Inspect component</button>
        {override !== null && <button className="btn h-10 px-3 text-[13px]" onClick={() => set({ buildOverride: null, buildPlaying: false })}>Follow scroll</button>}
      </div>
    </div>
  );
}

function PrecisionChapter() {
  const display = useXP((s) => s.display);
  const set = useXP.getState().set;
  return (
    <Chapter i={4}>
      <Lines id="precision-h" lines={['From raw form to', 'finished function.']} cls="t-h2" />
      <p className="fade t-body mb-8">Deposition is one stage of the manufacturing journey. Machining, finishing and inspection prepare components for their intended application.</p>
      <div className="fade grid gap-3">
        <div className="seg pointer-events-auto flex-wrap" role="group" aria-label="Display mode">
          {([['material', 'Material'], ['wireframe', 'Wireframe'], ['section', 'Section view'], ['raw', 'Raw / finished']] as const).map(([k, l]) => (
            <button key={k} aria-pressed={display === k} onClick={() => set({ display: k })}>{l}</button>
          ))}
        </div>
        <ArrowButton tone="ghost" icon={Scan} className="pointer-events-auto" onClick={() => set({ mode: 'inspect' })}>Inspect the component</ArrowButton>
      </div>
    </Chapter>
  );
}

/** Draggable raw / finished divider over the canvas (chapter 05). */
function CompareHandle() {
  const chapter = useXP((s) => s.chapter);
  const display = useXP((s) => s.display);
  const mode = useXP((s) => s.mode);
  const el = useRef<HTMLDivElement>(null);
  const show = (chapter === 4 && mode === 'scroll') || mode === 'inspect';
  useEffect(() => {
    let raf = 0;
    const t = () => { if (el.current) el.current.style.transform = `translateX(${drive.compareShown * innerWidth}px)`; raf = requestAnimationFrame(t); };
    t(); return () => cancelAnimationFrame(raf);
  }, []);
  const drag = (e: React.PointerEvent) => {
    const move = (x: number) => { drive.compare = Math.min(0.92, Math.max(0.08, x / innerWidth)); if (!useXP.getState().compareTouched) useXP.getState().set({ compareTouched: true }); };
    move(e.clientX);
    const mv = (ev: PointerEvent) => move(ev.clientX);
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  if (!show || display !== 'raw') return null;
  return (
    <div ref={el} className="no-showcase fixed left-0 top-0 z-20 h-[100svh] w-0" aria-hidden="false">
      <div className="absolute inset-y-[18%] -left-px w-px bg-bone/50" />
      <button
        className="absolute left-0 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center border border-bone/60 bg-carbon/70 touch-none"
        onPointerDown={drag} role="slider" aria-label="Compare raw and finished" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(drive.compare * 100)}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { drive.compare = Math.min(0.92, Math.max(0.08, (useXP.getState().compareTouched ? drive.compare : drive.compareShown) + (e.key === 'ArrowLeft' ? -0.03 : 0.03))); useXP.getState().set({ compareTouched: true }); } }}
      >
        <span className="t-label">&lsaquo;&rsaquo;</span>
      </button>
      <span className="t-label muted absolute right-4 top-[calc(50%+36px)] whitespace-nowrap">Raw</span>
      <span className="t-label muted absolute left-4 top-[calc(50%+36px)] whitespace-nowrap">Finished</span>
    </div>
  );
}

function SystemsChapter() {
  return (
    <Chapter i={5}>
      <Lines id="systems-h" lines={['Meet the', 'FORGE M1.']} />
      <p className="fade t-body mb-8">An industrial additive manufacturing platform designed around flexibility, serviceability and distributed production.</p>
      <div className="fade flex flex-wrap gap-3">
        <ArrowButton className="pointer-events-auto" icon={Scan} onClick={() => useXP.getState().set({ mode: 'machine', exploded: true, part: null })}>Explore the M1</ArrowButton>
        <ArrowLink tone="ghost" icon="out" className="pointer-events-auto" href="/systems">System overview</ArrowLink>
      </div>
    </Chapter>
  );
}

function DeploymentChapter() {
  return (
    <Chapter i={6}>
      <Lines id="deployment-h" lines={['Bring production', 'closer.']} />
      <p className="fade t-body mb-8">When conventional supply chains are stretched across thousands of kilometres, local manufacturing can create new possibilities for maintenance, repair and production.</p>
      <div className="fade grid gap-6 border-t hair pt-6">
        <p className="t-h3 max-w-[18ch]">From a single particle to production anywhere.</p>
        <ArrowLink className="pointer-events-auto" href="/contact">Discuss your manufacturing requirements</ArrowLink>
      </div>
    </Chapter>
  );
}

// ------------------------------------------------------------------ interaction overlays (modes)
function ModeShell({ title, children, onExit }: { title: string; children: ReactNode; onExit: () => void }) {
  return (
    <div className="no-showcase pointer-events-none fixed inset-0 z-40">
      <div className="shell flex h-[var(--nav-h)] items-center justify-between" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        <span className="t-label">{title}</span>
        <button className="btn pointer-events-auto h-10 bg-carbon/60" onClick={onExit}><X size={15} strokeWidth={1.5} /> Return to the journey</button>
      </div>
      {children}
    </div>
  );
}

const exitAll = () => useXP.getState().set({ mode: 'scroll', part: null, exploded: false, annotation: null });

function Pins({ notes }: { notes: Record<string, { title: string; body: string }> }) {
  const annotation = useXP((s) => s.annotation);
  const refs = useRef<Record<string, HTMLDivElement | null>>({});
  useEffect(() => {
    let raf = 0;
    const t = () => {
      for (const p of pinsOut.list) {
        const el = refs.current[p.id]; if (!el) continue;
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        el.style.opacity = p.visible ? '1' : '0';
        el.style.pointerEvents = p.visible ? 'auto' : 'none';
      }
      raf = requestAnimationFrame(t);
    };
    t(); return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <>
      {Object.entries(notes).map(([id, n], i) => (
        <div key={id} ref={(e) => { refs.current[id] = e; }} className="pointer-events-auto absolute left-0 top-0 opacity-0 transition-opacity duration-300" style={{ willChange: 'transform' }}>
          <button className="group -translate-x-1/2 -translate-y-1/2 flex items-center gap-2" aria-expanded={annotation === id} onClick={() => useXP.getState().set({ annotation: annotation === id ? null : id })}>
            <span className={`grid h-7 w-7 place-items-center border text-[11px] font-mono transition-colors ${annotation === id ? 'border-signal bg-signal text-carbon' : 'border-bone/70 bg-carbon/70'}`}>{i + 1}</span>
            <span className="t-label whitespace-nowrap bg-carbon/70 px-1.5 py-0.5">{n.title}</span>
          </button>
          {annotation === id && (
            <div className="panel absolute left-4 top-6 w-[min(300px,70vw)] p-4 text-[15px] leading-relaxed">
              <p className="mb-1 text-bone">{n.title}</p><p className="muted">{n.body}</p>
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function ModeOverlays() {
  const mode = useXP((s) => s.mode);
  const part = useXP((s) => s.part);
  const exploded = useXP((s) => s.exploded);
  const set = useXP.getState().set;
  if (mode === 'process') return (
    <ModeShell title="03 Process / Cutaway" onExit={exitAll}>
      <Pins notes={PROCESS_NOTES} />
      <p className="shell t-body absolute bottom-8 max-w-[44ch] text-[15px]">Conceptual section through the deposition head. The particle stream is slowed down for clarity; it is not shown at operating speed.</p>
    </ModeShell>
  );
  if (mode === 'formation') return (
    <ModeShell title="04 Formation / Inspect" onExit={() => set({ mode: 'scroll' })}>
      <div className="shell absolute bottom-6 w-full max-w-[560px]"><BuildTimeline /></div>
      <p className="t-label muted absolute bottom-8 right-[var(--gutter)] hidden md:block">Drag to rotate / scroll to zoom</p>
    </ModeShell>
  );
  if (mode === 'inspect') return (
    <ModeShell title="05 Precision / Inspect" onExit={() => set({ mode: 'scroll', annotation: null })}>
      <Pins notes={INSPECT_NOTES} />
      <div className="shell absolute bottom-6"><DisplayModes /></div>
    </ModeShell>
  );
  if (mode === 'machine') {
    const P = part ? M1_PARTS[part] : null;
    return (
      <ModeShell title="06 FORGE M1 / Explore" onExit={exitAll}>
        <div className="absolute bottom-0 left-0 w-full md:bottom-auto md:left-[var(--gutter)] md:top-1/2 md:w-[340px] md:-translate-y-1/2">
          <div className="panel pointer-events-auto max-h-[52svh] overflow-auto md:max-h-none">
            <ul>
              {(Object.keys(M1_PARTS) as (keyof typeof M1_PARTS)[]).map((k) => (
                <li key={k} className="border-b hair last:border-0">
                  <button className="flex w-full items-baseline justify-between gap-3 px-4 py-3 text-left" aria-pressed={part === k} onClick={() => set({ part: part === k ? null : k })}>
                    <span className={part === k ? 'text-bone' : 'text-aluminium'}>{M1_PARTS[k].title}</span>
                    <span className={`block h-px w-4 shrink-0 ${part === k ? 'bg-signal' : 'bg-bone/30'}`} />
                  </button>
                  {part === k && <p className="px-4 pb-4 text-[15px] leading-relaxed text-titanium"><span className="text-bone">{M1_PARTS[k].body}</span> {M1_PARTS[k].detail}</p>}
                </li>
              ))}
            </ul>
            <div className="flex gap-2 border-t hair p-3">
              <button className="btn h-10 px-3 text-[13px]" onClick={() => set({ part: null })} disabled={!P}>Return to overview</button>
              <button className="btn h-10 px-3 text-[13px]" aria-pressed={exploded} onClick={() => set({ exploded: !exploded })}>{exploded ? 'Assemble' : 'Explode'}</button>
            </div>
          </div>
        </div>
      </ModeShell>
    );
  }
  return null;
}

function DisplayModes() {
  const display = useXP((s) => s.display);
  return (
    <div className="seg pointer-events-auto flex-wrap bg-carbon/70" role="group" aria-label="Display mode">
      {([['material', 'Material'], ['wireframe', 'Wireframe'], ['section', 'Section view'], ['raw', 'Raw / finished']] as const).map(([k, l]) => (
        <button key={k} aria-pressed={display === k} onClick={() => useXP.getState().set({ display: k })}>{l}</button>
      ))}
    </div>
  );
}

/** Precision pins also appear during the scroll chapter (not only in inspect mode). */
function ScrollPins() {
  const chapter = useXP((s) => s.chapter); const mode = useXP((s) => s.mode);
  if (chapter !== 4 || mode !== 'scroll') return null;
  return <div className="no-showcase pointer-events-none fixed inset-0 z-20"><Pins notes={INSPECT_NOTES} /></div>;
}

export default function Journey() {
  return (
    <div id="journey" data-theme="dark" className="relative" style={{ ['--journey-vh' as string]: `${TOTAL_VH.desktop}svh` }}>
      <style>{`@media (max-width: 767px){#journey{--journey-vh:${TOTAL_VH.mobile}svh !important}}`}</style>
      <Hero />
      <MaterialChapter />
      <ProcessChapter />
      <FormationChapter />
      <PrecisionChapter />
      <SystemsChapter />
      <DeploymentChapter />
      <CompareHandle />
      <ScrollPins />
      <ModeOverlays />
    </div>
  );
}
