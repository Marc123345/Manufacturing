import type { Metadata, Viewport } from 'next';
import { Geist, IBM_Plex_Mono, Mona_Sans } from 'next/font/google';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const mona = Mona_Sans({ subsets: ['latin'], variable: '--font-mona', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL('https://forge-concept.vercel.app'),
  title: { default: 'FORGE | Manufacturing, wherever it’s needed (concept)', template: '%s | FORGE (concept)' },
  description: 'An independent design concept by Marc Friedman: an interactive 3D experience for a fictional metal additive manufacturing company, from a single particle to production anywhere.',
  openGraph: { title: 'FORGE | Manufacturing, wherever it’s needed', description: 'One component, seven scales. An interactive 3D concept by Marc Friedman.', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'FORGE: Manufacturing, wherever it’s needed. A design concept by Marc Friedman.' }], type: 'website' },
  twitter: { card: 'summary_large_image', images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'FORGE: Manufacturing, wherever it’s needed. A design concept by Marc Friedman.' }] },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: '#0B0C0D', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${geist.variable} ${mona.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] btn btn-solid">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
