'use client';
import type Lenis from 'lenis';
export const scrollRef: { lenis: Lenis | null; journeyTop: number; journeyLen: number } = { lenis: null, journeyTop: 0, journeyLen: 1 };
/** Scroll so the journey reaches progress p (0..1). */
export function scrollToProgress(p: number, immediate = false) {
  const y = scrollRef.journeyTop + p * scrollRef.journeyLen;
  if (scrollRef.lenis) scrollRef.lenis.scrollTo(y, { duration: immediate ? 0 : 1.6, immediate, easing: (t: number) => 1 - Math.pow(1 - t, 3) });
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' });
}
export function scrollToEl(sel: string) {
  const el = document.querySelector(sel) as HTMLElement | null; if (!el) return;
  if (scrollRef.lenis) scrollRef.lenis.scrollTo(el, { duration: 1.6 }); else el.scrollIntoView({ behavior: 'smooth' });
}
