// Films the real FORGE site (interface included) as a smooth 30 fps MP4 for LinkedIn.
//   node scripts/film.mjs [baseUrl] [--frames-only]
// Frame-stepped, so the result is smooth however slow the machine is: per video frame the 3D scene renders
// exactly once (?film=1, scene clock +1/30 s) and every CSS animation / transition advances 1/30 s.
// Output: video/forge-film-1920x1080.mp4 and video/forge-film-1080x1350.mp4 (4:5 feed version, same footage
// centred on black with the Marc Friedman logo above it).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:5350';
const FPS = 30;
const W = 1440, H = 810, DSF = 4 / 3; // laptop-sized layout, rendered to 1920 × 1080

// [time s, journey progress]; values above 1 continue down the page past the 3D journey
// (APPS / CLOSE are replaced with the measured positions of those sections).
const APPS = 'apps', CLOSE = 'close';
const SCROLL = [
  [0, 0], [4.8, 0], [9.2, 0.215], [11.2, 0.22], [15.4, 0.36], [17.2, 0.372], [22.4, 0.565], [24.2, 0.6],
  [28.2, 0.7], [30.0, 0.72], [34.4, 0.865], [38.6, 1.0], [40.6, 1.0], [44.0, APPS], [47.4, APPS], [50.6, CLOSE], [54.0, CLOSE],
];
const LEN = 54.0;
// pointer drift (parallax) in CSS px, plus a hover over the hero's primary button
const POINTER = [[0, [980, 560]], [2.6, [980, 560]], [3.4, 'HERO_CTA'], [4.4, 'HERO_CTA'], [5.4, [1100, 520]], [20, [760, 430]], [36, [1080, 600]], [LEN, [900, 500]]];

const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function track(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  return [a, b, ease(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))))];
}

async function main() {
  const dir = path.resolve('video/frames/film');
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DSF });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(`${base}/?film=1&quality=high`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__forge?.ready() && window.__forgeGo, null, { timeout: 180000 });
  await page.mouse.move(980, 560);
  // measure: journey start/end in scroll px, then the later sections
  const geo = await page.evaluate(() => {
    window.__forgeGo(0); const top = scrollY; window.__forgeGo(1); const end = scrollY; window.__forgeGo(0);
    const y = (id, off) => { const el = document.getElementById(id); return el ? el.getBoundingClientRect().top + scrollY + off : null; };
    const max = document.documentElement.scrollHeight - innerHeight;
    return { top, len: end - top, apps: Math.min(max, y('applications', -40)), close: Math.min(max, y('closing', -40) ?? max) };
  });
  const toP = (v) => (v === APPS ? (geo.apps - geo.top) / geo.len : v === CLOSE ? (geo.close - geo.top) / geo.len : v);
  console.log('geometry', geo);
  // a moment for the loader to clear, then freeze CSS time: from here on it only moves when we step it
  await page.waitForTimeout(400);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });

  const cta = await page.locator('#journey a.ab, #journey .ab').first().boundingBox().catch(() => null);
  const ctaXY = cta ? [cta.x + cta.width / 2, cta.y + cta.height / 2] : [W / 2, H / 2];

  const N = Math.round((Number(process.env.FILM_SECONDS) || LEN) * FPS);
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const t = i / FPS;
    const [pa, pb, u] = track(SCROLL, t);
    const p = toP(pa) + (toP(pb) - toP(pa)) * u;
    await page.evaluate((p) => window.__forgeGo(p), p);
    const [ka, kb, ku] = track(POINTER, t);
    const A = ka === 'HERO_CTA' ? ctaXY : ka, B = kb === 'HERO_CTA' ? ctaXY : kb;
    await page.mouse.move(A[0] + (B[0] - A[0]) * ku, A[1] + (B[1] - A[1]) * ku);
    // advance CSS animations + the 3D scene by exactly one frame, then let layout/paint settle
    await page.evaluate(() => new Promise((r) => {
      for (const a of document.getAnimations()) { if (a.playState !== 'finished') a.currentTime = (Number(a.currentTime) || 0) + 1000 / 30; }
      window.__forge.step().then(() => requestAnimationFrame(() => requestAnimationFrame(r)));
    }));
    if (process.env.FILM_DEBUG && i % 15 === 0) console.log('\n', i, JSON.stringify(await page.evaluate(() => { const c = document.querySelector('#overview .chapter-copy'); return { in: c?.classList.contains('in'), op: c && getComputedStyle(c.querySelector('.fade')).opacity, vis: c && getComputedStyle(c).visibility, copyOp: c && getComputedStyle(c).opacity, y: scrollY }; })));
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, '0')}.png`) });
    if (i % 30 === 0) process.stdout.write(`\rframe ${i}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  await browser.close();
  if (process.argv.includes('--frames-only')) return;

  const run = (args) => new Promise((res, rej) => { const p = spawn(ffmpeg, args, { stdio: ['ignore', 'ignore', 'inherit'] }); p.on('exit', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg ${c}`)))); });
  const fadeOut = `fade=t=out:st=${(LEN - 0.8).toFixed(2)}:d=0.8`;
  mkdirSync(path.resolve('video'), { recursive: true });
  const wide = path.resolve('video/forge-film-1920x1080.mp4');
  await run(['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', `scale=1920:1080:flags=lanczos,fade=t=in:st=0:d=0.5,${fadeOut}`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', wide]);
  const logoSrc = path.resolve('../axiom-robotics/public/brand/marc-friedman.svg');
  const tall = path.resolve('video/forge-film-1080x1350.mp4');
  if (existsSync(logoSrc)) {
    const logo = path.resolve('video/frames/logo.png');
    await sharp(logoSrc, { density: 300 }).resize({ height: 96 }).png().toFile(logo);
    await run(['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-i', logo, '-filter_complex',
      `[0:v]scale=1080:608:flags=lanczos[v];color=c=black:s=1080x1350:r=${FPS}:d=${LEN}[bg];[bg][v]overlay=0:371:shortest=1[a];[a][1:v]overlay=(W-w)/2:150,fade=t=in:st=0:d=0.5,${fadeOut}`,
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tall]);
  }
  for (const f of [wide, tall]) if (existsSync(f)) console.log(`\n${f} ${(statSync(f).size / 1e6).toFixed(1)} MB`);
}
main().catch((e) => { console.error(e); process.exit(1); });
