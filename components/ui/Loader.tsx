'use client';
import { useEffect, useState } from 'react';
import { useXP } from '@/store/experienceStore';
import { heroProgress } from '@/lib/loadModel';
import { SYMBOL_LAYERS } from '@/components/brand/Wordmark';

/** The FORGE symbol builds up layer by layer with the real loading progress of the hero asset. */
export default function Loader() {
  const ready = useXP((s) => s.ready);
  const webgl = useXP((s) => s.webgl);
  const [f, setF] = useState(0);
  const [gone, setGone] = useState(false);
  useEffect(() => { const l = (x: number) => setF(x); heroProgress.listeners.add(l); setF(heroProgress.f); return () => { heroProgress.listeners.delete(l); }; }, []);
  useEffect(() => { if (ready || webgl === false) { const t = setTimeout(() => setGone(true), 900); return () => clearTimeout(t); } }, [ready, webgl]);
  if (gone) return null;
  const pct = ready ? 100 : Math.round(f * 96);
  const shown = Math.ceil((pct / 100) * SYMBOL_LAYERS.length);
  return (
    <div className={`no-showcase fixed inset-0 z-[60] grid place-items-center bg-carbon transition-opacity duration-700 ${ready || webgl === false ? 'pointer-events-none opacity-0' : ''}`} role="status" aria-live="polite" aria-label={`Loading ${pct} percent`}>
      <svg viewBox="0 0 48 48" width="72" height="72" aria-hidden="true">
        {SYMBOL_LAYERS.slice().reverse().map((l, i) => (
          <rect key={i} x={4} y={l.y} width={l.w} height={5.5} fill="#d6d8d9" style={{ transformOrigin: '4px 0', transform: `scaleX(${i < shown ? 1 : 0})`, transition: 'transform 0.6s cubic-bezier(0.65,0,0.2,1)' }} />
        ))}
        <rect x={36} y={17} width={5.5} height={5.5} fill="#FF5500" style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.4s 0.3s' }} />
      </svg>
      <div className="shell absolute inset-x-0 bottom-0 flex justify-between pb-8 t-label muted">
        <span>Initialising experience</span>
        <span className="tabular-nums text-bone">{String(pct).padStart(3, '0')}%</span>
      </div>
    </div>
  );
}
