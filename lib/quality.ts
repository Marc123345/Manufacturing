'use client';
import type { Quality } from '@/store/experienceStore';

export function hasWebGL(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

/** First guess from the device; the PerformanceManager steps it down if frames are slow. `?quality=` overrides. */
export function detectQuality(): Quality {
  if (typeof window === 'undefined') return 'medium';
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'medium' || q === 'high') return q;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (mobile) return cores >= 8 && mem >= 6 ? 'medium' : 'low';
  if (cores <= 4 || mem <= 4) return 'medium';
  return 'high';
}

export const prefersReducedMotion = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const QUALITY = {
  high:   { dpr: 2,   particles: 110_000, grains: 1400, shadows: 2048, bloom: true,  noise: true,  msaa: 4, envRes: 256 },
  medium: { dpr: 1.5, particles: 40_000,  grains: 600,  shadows: 1024, bloom: true,  noise: true,  msaa: 0, envRes: 128 },
  low:    { dpr: 1,   particles: 12_000,  grains: 220,  shadows: 0,    bloom: false, noise: false, msaa: 0, envRes: 64 },
} as const;
