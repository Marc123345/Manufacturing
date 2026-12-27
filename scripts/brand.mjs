// Writes the static brand files (wordmark variants, standalone symbol, favicon) from the same geometry as Wordmark.tsx.
import { writeFile, mkdir } from 'node:fs/promises';
import sharp from 'sharp';
const LAYERS = [[0, 40], [8.5, 13], [17, 30], [25.5, 13], [34, 13], [42.5, 13]];
const sym = (fill, mark = true) => LAYERS.map(([y, w]) => `<rect x="4" y="${y}" width="${w}" height="5.5" fill="${fill}"/>`).join('') + (mark ? '<rect x="36" y="17" width="5.5" height="5.5" fill="#FF5500"/>' : '');
const word = (fill) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 188 24" width="188" height="24"><g fill="${fill}"><rect x="0" y="0" width="22" height="4.6"/><rect x="0" y="6.5" width="6" height="4"/><rect x="0" y="12.4" width="17" height="4"/><rect x="0" y="18.3" width="6" height="5.7"/><path fill-rule="evenodd" d="M36 0h22a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Zm1.5 5.4a3.4 3.4 0 0 0-3.4 3.4v6.4a3.4 3.4 0 0 0 3.4 3.4h19a3.4 3.4 0 0 0 3.4-3.4V8.8a3.4 3.4 0 0 0-3.4-3.4Z"/><path fill-rule="evenodd" d="M72 0h24a7 7 0 0 1 7 7v2.4a6.8 6.8 0 0 1-4.6 6.4L104 24h-7.3l-5-7.6H78.1V24H72Zm6.1 5.4v5.6h17.2a1.6 1.6 0 0 0 1.6-1.6V7a1.6 1.6 0 0 0-1.6-1.6Z"/><path d="M118 0h26a6 6 0 0 1 6 6v1.6h-6.1V6.9a1.5 1.5 0 0 0-1.5-1.5h-23a3.4 3.4 0 0 0-3.4 3.4v6.4a3.4 3.4 0 0 0 3.4 3.4h21.6a1.5 1.5 0 0 0 1.5-1.5v-1.5h-11.2V10.4H150V18a6 6 0 0 1-6 6h-26a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z"/><path d="M156 0h32v5.4h-25.9v3.9H184v5.2h-21.9v4.1H188V24h-32Z"/></g><rect x="18.4" y="12.4" width="3.6" height="4" fill="#FF5500"/></svg>`;
await mkdir('public/brand', { recursive: true });
await writeFile('public/brand/forge-wordmark-white.svg', word('#F5F4F0'));
await writeFile('public/brand/forge-wordmark-black.svg', word('#0B0C0D'));
await writeFile('public/brand/forge-symbol.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${sym('#F5F4F0')}</svg>`);
// favicon: carbon tile so it reads on light and dark browser chrome
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="9" fill="#0B0C0D"/><g transform="translate(4 3.3) scale(0.82)">${sym('#F5F4F0')}</g></svg>`;
await writeFile('app/icon.svg', icon);
await sharp(Buffer.from(icon)).resize(180, 180).png().toFile('app/apple-icon.png');
console.log('brand files written');
