// Compresses the Blender exports for the web.   npm run models
// meshopt geometry compression + quantisation, repeated meshes (rocks, canisters) → EXT_mesh_gpu_instancing,
// then a gzip copy (the site inflates it with DecompressionStream). Writes lib/model-versions.json (cache-bust
// hashes) and prints the asset optimisation report.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, dedup, prune, quantize, meshopt, instance, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const root = new URL('..', import.meta.url).pathname;
const ASSETS = [
  ['impeller-finished', 14], ['impeller-raw', 14], ['metal-grains', 12], ['material-specimen', 14],
  ['deposition-nozzle', 14], ['robotic-assembly', 14], ['rotary-platform', 14], ['forge-m1', 14],
  ['manufacturing-facility', 16], ['industrial-environment', 16],
];
const versions = {}; const rows = [];
for (const [name, qbits] of ASSETS) {
  const src = `${root}blender/out/${name}.glb`;
  const doc = await io.read(src);
  const steps = [dedup(), weld()];
  if (name === 'industrial-environment' || name === 'manufacturing-facility') steps.push(instance({ min: 3 }));
  if (name === 'impeller-raw') steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.0004 }));
    steps.push(prune({ keepLeaves: true, keepAttributes: false }));
  if (qbits) steps.push(quantize({ quantizePosition: qbits, quantizeNormal: 10 }));
  steps.push(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await doc.transform(...steps);
  let tris = 0, meshes = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { meshes++; const idx = p.getIndices(); tris += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3; }
  const dst = `${root}public/models/${name}.glb`;
  await io.write(dst, doc);
  const bytes = readFileSync(dst); const gz = gzipSync(bytes, { level: 9 });
  writeFileSync(dst + '.gz', gz);
  versions[name] = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  rows.push({ asset: `${name}.glb`, source_kb: Math.round(statSync(src).size / 1024), web_kb: Math.round(bytes.length / 1024), gzip_kb: Math.round(gz.length / 1024), primitives: meshes, triangles: Math.round(tris) });
}
console.table(rows);
writeFileSync(`${root}lib/model-versions.json`, JSON.stringify(versions, null, 2) + '\n');
writeFileSync(`${root}blender/asset-report.json`, JSON.stringify(rows, null, 2) + '\n');
