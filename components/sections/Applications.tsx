'use client';
import { ArrowLink } from '@/components/ui/ArrowButton';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { APPLICATIONS } from '@/lib/content';

/** Editorial application explorer: industries as a typographic index, one large visual and the case beside it. */
export default function Applications({ heading = true }: { heading?: boolean }) {
  const [active, setActive] = useState(0);
  const a = APPLICATIONS[active];
  // warm the other five visuals once the browser is idle, so switching tabs never shows an empty frame
  useEffect(() => {
    const go = () => APPLICATIONS.forEach((x) => { const i = new Image(); i.decoding = 'async'; i.src = x.img.replace(/\.jpg$/, '.webp'); });
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(go); else setTimeout(go, 2000);
  }, []);
  return (
    <section id="applications" data-theme="light" data-solidnav="1" className="light relative z-10 py-[clamp(80px,12vw,180px)]" aria-labelledby="apps-h">
      <div className="guides" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="shell">
        {heading && (
          <div className="mb-[clamp(48px,7vw,110px)] grid gap-8 border-b hair pb-[clamp(40px,5vw,72px)] md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] md:items-end md:gap-16">
            <h2 id="apps-h" className="t-h1 max-w-[12ch]">Where distance becomes downtime.</h2>
            <div>
              <p className="t-body mb-7">Six environments where a missing component can stop operations. Each case is a conceptual application, not a customer story.</p>
              <ArrowLink href="/applications">See every application</ArrowLink>
            </div>
          </div>
        )}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <ol className="border-t hair" role="tablist" aria-label="Industries">
            {APPLICATIONS.map((x, i) => (
              <li key={x.id} className="border-b hair">
                <button role="tab" aria-selected={i === active} aria-controls="app-panel" id={`tab-${x.id}`}
                  onClick={() => setActive(i)} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}
                  className="flex w-full items-baseline gap-5 py-4 text-left md:py-5">
                  <span className="t-label w-6 text-[#7a7e82]">{String(i + 1).padStart(2, '0')}</span>
                  <span className={`t-h3 transition-[color,transform] duration-300 ${i === active ? 'translate-x-2 text-carbon' : 'text-[#9a9ea2]'}`}>{x.name}</span>
                </button>
              </li>
            ))}
          </ol>
          <div id="app-panel" role="tabpanel" aria-labelledby={`tab-${a.id}`} className="grid content-start gap-8">
            <div className="relative aspect-[16/10] overflow-hidden bg-[#d9dad6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <picture key={a.img}>
                <source srcSet={a.img.replace(/\.jpg$/, '.webp')} type="image/webp" />
                <img src={a.img} alt={`${a.name}: FORGE concept visual, rendered from the site's 3D scene`} width={1600} height={1000} decoding="async" className="h-full w-full object-cover animate-[imgin_0.7s_var(--ease-out)]" loading="lazy" />
              </picture>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              <div><p className="t-label mb-3 text-[#7a7e82]">Challenge</p><p className="text-[18px] leading-relaxed">{a.challenge}</p></div>
              <div><p className="t-label mb-3 text-[#7a7e82]">Conceptual application</p><p className="text-[18px] leading-relaxed text-[#4b4f53]">{a.idea}</p>
                <Link href={`/applications#${a.id}`} className="link mt-4 inline-flex items-center gap-1.5 text-[15px]">Read the {a.name.toLowerCase()} application <ArrowUpRight size={15} strokeWidth={1.5} /></Link></div>
            </div>
          </div>
        </div>
      </div>
      <style>{`@keyframes imgin{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}`}</style>
    </section>
  );
}
