// Renders the site's own stills (Applications images, WebGL fallback, social card) from the live 3D scene.
// Canvas only: every DOM layer is hidden before capture. Usage: npm run dev, then `node scripts/stills.mjs [url]`
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, readFile } from 'node:fs/promises';

const BASE = process.argv[2] || 'http://localhost:5340';
const OUT = new URL('../public/images/', import.meta.url).pathname;
await mkdir(OUT, { recursive: true });

// journey progress → still. Each frame is chosen for what the industry text talks about.
const SHOTS = [
  { file: 'app-mining', p: 0.985, w: 1600, h: 1000 },        // container deployed at a remote mine site
  { file: 'app-energy', p: 0.685, w: 1600, h: 1000 },        // finished impeller, restored surfaces
  { file: 'app-aerospace', p: 0.372, w: 1600, h: 1000 },     // deposition nozzle: controlled, precise process
  { file: 'app-marine', p: 0.52, w: 1600, h: 1000 },         // blades being rebuilt layer by layer
  { file: 'app-manufacturing', p: 0.81, w: 1600, h: 1000 },  // FORGE M1 system
  { file: 'app-infrastructure', p: 0.955, w: 1600, h: 1000 },// containerised hall on its pad
  { file: 'fallback-hero', p: 0.0, w: 1920, h: 1080, wait: 4500 },
  { file: 'og-base', p: 0.0, w: 1200, h: 630, wait: 4500 },
];

const browser = await chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
});

const ONLY = process.argv[3]?.split(',');
for (const s of SHOTS.filter((x) => !ONLY || ONLY.includes(x.file))) {
  const page = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
  await page.goto(`${BASE}/?quality=high`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__forge?.ready?.(), null, { timeout: 90_000 });
  await page.addStyleTag({ content: '*{visibility:hidden!important} .exp-canvas,.exp-canvas *{visibility:visible!important} html{background:#0b0c0d}' });
  await page.evaluate((p) => window.__forgeGo(p), s.p);
  await page.waitForTimeout(s.wait ?? 3200);
  const png = await page.screenshot({ type: 'png' });
  await page.close();

  const img = sharp(png).resize(s.w, s.h, { kernel: 'lanczos3' });
  if (s.file === 'og-base') { await img.png().toFile('/tmp/forge-og-base.png'); console.log('✓', s.file); continue; }
  await img.clone().webp({ quality: 80, effort: 6 }).toFile(`${OUT}${s.file}.webp`);
  await img.clone().jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(`${OUT}${s.file}.jpg`);
  console.log('✓', s.file, s.p);
}
await browser.close();

if (ONLY && !ONLY.includes('og-base')) process.exit(0);
// social card: hero still + wordmark + line, composed with sharp (1200×630)
const logo = (await readFile(new URL('../public/brand/forge-wordmark-white.svg', import.meta.url))).toString();
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="url(#g)" opacity="0"/>
  <rect x="0" y="0" width="620" height="630" fill="#0b0c0d" opacity="0.55"/>
  <g transform="translate(64 72) scale(1.15)">${logo.replace(/<\?xml[^>]*>/, '').replace(/<svg[^>]*>/, '<g>').replace('</svg>', '</g>')}</g>
  <text x="64" y="470" font-family="Helvetica Neue, Arial, sans-serif" font-size="58" font-weight="700" fill="#F5F4F0" letter-spacing="-1.5">Manufacturing,</text>
  <text x="64" y="535" font-family="Helvetica Neue, Arial, sans-serif" font-size="58" font-weight="700" fill="#F5F4F0" letter-spacing="-1.5">wherever it’s needed.</text>
  <text x="64" y="585" font-family="Menlo, monospace" font-size="15" fill="#A7AAAD" letter-spacing="1.2">INDEPENDENT CONCEPT BY MARC FRIEDMAN</text>
</svg>`;
await sharp('/tmp/forge-og-base.png').composite([{ input: Buffer.from(card) }]).jpeg({ quality: 86, mozjpeg: true }).toFile(new URL('../public/og.jpg', import.meta.url).pathname);
console.log('✓ og.jpg');
