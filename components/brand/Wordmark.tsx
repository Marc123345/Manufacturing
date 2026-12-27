// FORGE identity. The symbol is an F built from horizontal layers of deposited material: one full-width
// top layer, a shorter middle arm, and a stem made of stacked courses. A small square registration mark in
// Signal Orange sits at the end of the middle arm (optional).

export const SYMBOL_LAYERS = [
  { y: 0, w: 40 },   // top layer
  { y: 8.5, w: 13 },
  { y: 17, w: 30 },  // middle arm
  { y: 25.5, w: 13 },
  { y: 34, w: 13 },
  { y: 42.5, w: 13 },
];
const LH = 5.5; // layer height (gap 3)

export function Symbol({ size = 28, mark = true, className = '', title = 'FORGE' }: { size?: number; mark?: boolean; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={className} role="img" aria-label={title}>
      {SYMBOL_LAYERS.map((l, i) => <rect key={i} x={4} y={l.y} width={l.w} height={LH} fill="currentColor" />)}
      {mark && <rect x={36} y={17} width={5.5} height={5.5} fill="#FF5500" />}
    </svg>
  );
}

/** Wide geometric letterforms on a 24-unit cap height; the F is the layered symbol. */
export function Wordmark({ height = 18, mark = true, className = '', color = 'currentColor' }: { height?: number; mark?: boolean; className?: string; color?: string }) {
  const w = 188;
  return (
    <svg viewBox={`0 0 ${w} 24`} height={height} width={(height * w) / 24} className={className} role="img" aria-label="FORGE">
      <g fill={color}>
        {/* F: layered */}
        <rect x="0" y="0" width="22" height="4.6" />
        <rect x="0" y="6.5" width="6" height="4" />
        <rect x="0" y="12.4" width="17" height="4" />
        <rect x="0" y="18.3" width="6" height="5.7" />
        {/* O */}
        <path fillRule="evenodd" d="M36 0h22a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Zm1.5 5.4a3.4 3.4 0 0 0-3.4 3.4v6.4a3.4 3.4 0 0 0 3.4 3.4h19a3.4 3.4 0 0 0 3.4-3.4V8.8a3.4 3.4 0 0 0-3.4-3.4Z" />
        {/* R */}
        <path fillRule="evenodd" d="M72 0h24a7 7 0 0 1 7 7v2.4a6.8 6.8 0 0 1-4.6 6.4L104 24h-7.3l-5-7.6H78.1V24H72Zm6.1 5.4v5.6h17.2a1.6 1.6 0 0 0 1.6-1.6V7a1.6 1.6 0 0 0-1.6-1.6Z" />
        {/* G */}
        <path d="M118 0h26a6 6 0 0 1 6 6v1.6h-6.1V6.9a1.5 1.5 0 0 0-1.5-1.5h-23a3.4 3.4 0 0 0-3.4 3.4v6.4a3.4 3.4 0 0 0 3.4 3.4h21.6a1.5 1.5 0 0 0 1.5-1.5v-1.5h-11.2V10.4H150V18a6 6 0 0 1-6 6h-26a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" />
        {/* E */}
        <path d="M156 0h32v5.4h-25.9v3.9H184v5.2h-21.9v4.1H188V24h-32Z" />
      </g>
      {mark && <rect x="18.4" y="12.4" width="3.6" height="4" fill="#FF5500" />}
    </svg>
  );
}
