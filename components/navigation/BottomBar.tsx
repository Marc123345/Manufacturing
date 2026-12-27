'use client';
import { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Pause, Play } from 'lucide-react';
import { useXP } from '@/store/experienceStore';
import { drive } from '@/lib/drive';
import { audioOn, audioOff } from '@/lib/audio';

/** Understated technical bar during the cinematic chapters. */
export default function BottomBar() {
  const phase = useXP((s) => s.phase);
  const sound = useXP((s) => s.sound);
  const paused = useXP((s) => s.paused);
  const pct = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => { const v = Math.round(drive.p * 100); if (pct.current) pct.current.textContent = String(v).padStart(2, '0'); if (bar.current) bar.current.style.transform = `scaleX(${drive.p})`; raf = requestAnimationFrame(tick); };
    tick(); return () => cancelAnimationFrame(raf);
  }, []);
  if (phase !== 'journey') return null;
  return (
    <div className="no-showcase hide-in-mode pointer-events-none fixed inset-x-0 bottom-0 z-30" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="shell flex h-14 items-center justify-between gap-4">
        <span className="t-label muted hidden sm:block">FORGE / Manufacturing systems</span>
        <span className="t-label muted flex items-center gap-3 sm:absolute sm:left-1/2 sm:-translate-x-1/2" aria-hidden="true">
          <span className="relative block h-6 w-px overflow-hidden bg-bone/20"><span className="absolute inset-x-0 top-0 h-2 animate-[sc_2.2s_var(--ease-mech)_infinite] bg-bone" /></span>
          Scroll
        </span>
        <div className="pointer-events-auto flex items-center gap-1">
          <button className="grid h-10 w-10 place-items-center opacity-80 hover:opacity-100" aria-pressed={sound} aria-label={sound ? 'Turn sound off' : 'Turn sound on'} onClick={() => { const v = !sound; useXP.getState().set({ sound: v }); v ? audioOn() : audioOff(); }}>
            {sound ? <Volume2 size={16} strokeWidth={1.5} /> : <VolumeX size={16} strokeWidth={1.5} />}
          </button>
          <span className="t-label flex w-16 items-center gap-2" aria-label="Experience progress">
            <span ref={pct}>00</span>
            <span className="relative block h-px flex-1 bg-bone/20"><span ref={bar} className="absolute inset-0 origin-left bg-bone" /></span>
          </span>
          <button className="grid h-10 w-10 place-items-center opacity-80 hover:opacity-100" aria-pressed={paused} aria-label={paused ? 'Resume animation' : 'Pause animation'} onClick={() => useXP.getState().set({ paused: !paused })}>
            {paused ? <Play size={16} strokeWidth={1.5} /> : <Pause size={16} strokeWidth={1.5} />}
          </button>
        </div>
      </div>
      <style>{`@keyframes sc{0%{transform:translateY(-100%)}100%{transform:translateY(300%)}}`}</style>
    </div>
  );
}
