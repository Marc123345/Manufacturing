import Link from 'next/link';
import { Symbol } from '@/components/brand/Wordmark';
import { NAV, CONCEPT_NOTE } from '@/lib/content';

export default function Footer() {
  return (
    <footer className="relative z-10 border-t hair bg-carbon" data-theme="dark">
      <div className="shell grid gap-12 py-16 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="grid content-start gap-5">
          <Symbol size={34} />
          <p className="t-body max-w-[42ch] text-[15px]">{CONCEPT_NOTE}</p>
        </div>
        <ul className="grid content-start gap-2 text-[15px]">
          {NAV.map((n) => <li key={n.href}><Link className="link" href={n.href}>{n.label}</Link></li>)}
          <li><Link className="link" href="/contact">Contact</Link></li>
        </ul>
        <div className="grid content-start gap-2 text-[15px]">
          <Link className="link" href="/showcase">Showcase film mode</Link>
          <p className="muted">Independent digital experience concept by Marc Friedman.</p>
        </div>
      </div>
      <div className="shell flex justify-between border-t hair py-5 t-label muted">
        <span>FORGE / Manufacturing systems</span><span>Concept 2026</span>
      </div>
    </footer>
  );
}
