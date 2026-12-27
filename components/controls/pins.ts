import type { Pin } from '@/components/experience/World';
/** Written by the WebGL loop each frame, read by the annotation overlay (no React state per frame). */
export const pinsOut: { list: Pin[] } = { list: [] };
