'use client';
import { useEffect, useRef, useState } from 'react';

const CONVENTIONAL = ['Component requirement', 'Supplier identification', 'Manufacturing', 'International transportation', 'Regional distribution', 'Site delivery'];
const LOCAL = ['Component requirement', 'Engineering review', 'Local production', 'Finishing and inspection', 'Site delivery'];

// Route geometry (viewBox 1000 × 420). The site is on the left; the conventional route travels far away and back.
const SITE = { x: 70, y: 330 };
const CONV_PTS = [[70, 330], [250, 300], [520, 120], [860, 70], [900, 230], [560, 340], [70, 330]];
const LOCAL_PTS = [[70, 330], [140, 300], [215, 318], [250, 360], [70, 330]];
const path = (pts: number[][]) => pts.reduce((d, [x, y], i) => {
  if (i === 0) return `M${x} ${y}`;
  const [px, py] = pts[i - 1];
  const mx = (px + x) / 2;
  return `${d} C${mx} ${py} ${mx} ${y} ${x} ${y}`;
}, '');

/** Section 10: conventional sourcing vs local manufacturing, as routes and steps. No figures are invented. */
export default function SupplyChain() {
  const [mode, setMode] = useState<'conventional' | 'local'>('conventional');
  const [seen, setSeen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeen(true); }, { threshold: 0.35 });
    if (ref.current) io.observe(ref.current); return () => io.disconnect();
  }, []);
  const steps = mode === 'conventional' ? CONVENTIONAL : LOCAL;
  const pts = mode === 'conventional' ? CONV_PTS : LOCAL_PTS;
  return (
    <section ref={ref} id="supply" data-theme="light" data-solidnav="1" className="light relative z-10 border-t hair py-[clamp(80px,12vw,180px)]" aria-labelledby="sc-h">
      <div className="guides" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="shell">
        <div className="mb-14 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <h2 id="sc-h" className="t-h1 max-w-[11ch]">Rethinking the supply chain.</h2>
          <div className="seg w-max" role="group" aria-label="Sourcing model">
            <button aria-pressed={mode === 'conventional'} onClick={() => setMode('conventional')}>Conventional sourcing</button>
            <button aria-pressed={mode === 'local'} onClick={() => setMode('local')}>Local manufacturing</button>
          </div>
        </div>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-center">
          <figure className="relative">
            <svg viewBox="0 0 1000 420" className="w-full" role="img" aria-label={mode === 'conventional' ? 'The conventional route leaves the site, travels to a distant supplier and returns through transport and distribution.' : 'The local route stays at the site: review, production, finishing and delivery happen nearby.'}>
              {/* distance reference: the further from the site, the lighter the ground */}
              <line x1="40" y1="390" x2="960" y2="390" stroke="#0b0c0d" strokeOpacity="0.15" />
              {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={70 + i * 220} y1="384" x2={70 + i * 220} y2="396" stroke="#0b0c0d" strokeOpacity="0.25" />)}
              <text x="70" y="414" fontFamily="var(--font-mono)" fontSize="11" fill="#5b5f63" letterSpacing="1">SITE</text>
              <text x="960" y="414" textAnchor="end" fontFamily="var(--font-mono)" fontSize="11" fill="#5b5f63" letterSpacing="1">DISTANCE</text>
              <path d={path(CONV_PTS)} fill="none" stroke="#0b0c0d" strokeOpacity={mode === 'conventional' ? 0 : 0.12} strokeWidth="1" strokeDasharray="3 5" />
              <path key={mode + String(seen)} d={path(pts)} fill="none" stroke="#0b0c0d" strokeWidth="1.5" pathLength={1} strokeDasharray="1" strokeDashoffset={seen ? 0 : 1}
                style={{ transition: seen ? 'stroke-dashoffset 2.4s cubic-bezier(0.65,0,0.2,1)' : 'none', animation: seen ? 'draw 2.4s cubic-bezier(0.65,0,0.2,1)' : 'none' }} />
              {pts.slice(0, -1).map(([x, y], i) => (
                <g key={`${mode}${i}`} style={{ opacity: seen ? 1 : 0, transition: `opacity 0.4s ${0.3 + i * 0.32}s` }}>
                  <rect x={x - 5} y={y - 5} width="10" height="10" fill={i === 0 ? '#ff5500' : '#f0f0ed'} stroke="#0b0c0d" />
                  <text x={x + 12} y={y - 10} fontSize="13" fill="#0b0c0d">{String(i + 1).padStart(2, '0')}</text>
                </g>
              ))}
              <circle cx={SITE.x} cy={SITE.y} r="18" fill="none" stroke="#ff5500" strokeOpacity="0.5" />
            </svg>
            <style>{`@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}`}</style>
          </figure>
          <ol className="border-t hair" aria-live="polite">
            {steps.map((s, i) => (
              <li key={mode + s} className="flex items-baseline gap-5 border-b hair py-4" style={{ animation: `stepin 0.5s var(--ease-out) ${i * 0.07}s both` }}>
                <span className="t-label w-6 text-[#7a7e82]">{String(i + 1).padStart(2, '0')}</span>
                <span className="text-[19px]">{s}</span>
              </li>
            ))}
            <style>{`@keyframes stepin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`}</style>
          </ol>
        </div>
        <p className="t-body mt-12 max-w-[60ch]">The diagram compares the number and kind of steps, not times or costs. Whether local production suits a component depends on its material, geometry, certification needs and how it will be used.</p>
      </div>
    </section>
  );
}
