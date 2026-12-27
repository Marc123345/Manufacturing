'use client';
import Link from 'next/link';
import { ArrowRight, ArrowDown, ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

/** Manufactt-pattern CTA: label rolls up on hover, the icon tile slides its glyph through.
 *  Tile is the Signal Orange moment; the body follows the section (bone on dark, carbon on light). */
type Common = { children: ReactNode; icon?: 'right' | 'down' | 'out' | LucideIcon; tone?: 'solid' | 'ghost'; className?: string };
const ICONS = { right: ArrowRight, down: ArrowDown, out: ArrowUpRight };

function Inner({ children, icon = 'right' }: Pick<Common, 'children' | 'icon'>) {
  const I = typeof icon === 'string' ? ICONS[icon] : icon;
  return (
    <>
      <span className="ab-label"><span className="ab-roll"><span>{children}</span><span aria-hidden="true">{children}</span></span></span>
      <span className="ab-tile" aria-hidden="true"><span className="ab-slide"><I size={18} strokeWidth={1.6} /><I size={18} strokeWidth={1.6} /></span></span>
    </>
  );
}

export function ArrowLink({ href, children, icon, tone = 'solid', className = '', ...rest }: Common & Omit<ComponentProps<typeof Link>, 'children' | 'className'>) {
  return <Link href={href} className={`ab ab-${tone} ${className}`} {...rest}><Inner icon={icon}>{children}</Inner></Link>;
}

export function ArrowButton({ children, icon, tone = 'solid', className = '', ...rest }: Common & Omit<ComponentProps<'button'>, 'children' | 'className'>) {
  return <button className={`ab ab-${tone} ${className}`} {...rest}><Inner icon={icon}>{children}</Inner></button>;
}
