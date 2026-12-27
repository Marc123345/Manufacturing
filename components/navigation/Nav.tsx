'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { Wordmark } from '@/components/brand/Wordmark';
import { NAV } from '@/lib/content';

/** Fixed navigation: transparent over dark scenes, switches contrast over light sections, hides while scrolling
 *  down past the introduction and returns on the way up. */
export default function Nav() {
  const path = usePathname();
  const [hidden, setHidden] = useState(false);
  const [light, setLight] = useState(false);
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      const down = y > last + 2, up = y < last - 2;
      if (down && y > innerHeight * 0.7) setHidden(true);
      if (up || y < 40) setHidden(false);
      last = y;
      // what is under the bar?
      const el = document.elementFromPoint(innerWidth / 2, 30)?.closest('[data-theme]') as HTMLElement | null;
      setLight(el?.dataset.theme === 'light');
      setSolid(!!el?.dataset.solidnav || (y > 40 && path !== '/'));
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, [path]);
  useEffect(() => { setOpen(false); }, [path]);
  const fg = light ? 'text-carbon' : 'text-bone';
  return (
    <>
      <header
        className={`no-showcase hide-in-mode fixed inset-x-0 top-0 z-50 transition-[transform,background-color,color] duration-[400ms] ease-[var(--ease-mech)] ${hidden && !open ? '-translate-y-full' : ''} ${fg} ${solid ? (light ? 'bg-porcelain/90' : 'bg-carbon/85') : ''}`}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <nav className="shell flex h-[var(--nav-h)] items-center justify-between gap-6" aria-label="Main">
          <Link href="/" aria-label="FORGE home" className="flex items-center"><Wordmark height={15} /></Link>
          <ul className="hidden items-center gap-8 lg:flex">
            {NAV.map((n) => (
              <li key={n.href}><Link href={n.href} className={`t-nav nav-mark ${path === n.href ? '' : 'opacity-75 hover:opacity-100'} transition-opacity`} aria-current={path === n.href ? 'page' : undefined}>{n.label}</Link></li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <Link href="/contact" className="t-nav hidden items-center gap-1.5 sm:inline-flex link">Discuss a project <ArrowUpRight size={15} strokeWidth={1.5} /></Link>
            <button className="grid h-11 w-11 place-items-center lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
            </button>
          </div>
        </nav>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-carbon pt-[calc(var(--nav-h)+env(safe-area-inset-top))] lg:hidden">
          <ul className="shell grid gap-1 pt-8">
            {NAV.concat([{ href: '/contact', label: 'Contact' }]).map((n) => (
              <li key={n.href} className="border-b hair"><Link href={n.href} className="t-h3 block py-4">{n.label}</Link></li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
