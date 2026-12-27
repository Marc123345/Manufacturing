'use client';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import { fetchUrl } from '@/lib/models';

/** Bytes of a model: the `.gz` copy, streamed (so loading progress is real), inflated with DecompressionStream. */
export async function fetchModel(url: string, signal?: AbortSignal, onProgress?: (f: number) => void): Promise<ArrayBuffer> {
  const src = fetchUrl(url);
  const res = await fetch(src, { signal });
  if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
  const total = Number(res.headers.get('content-length') || 0);
  let buf: ArrayBuffer;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader(); const chunks: Uint8Array[] = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress(Math.min(1, got / total)); }
    const all = new Uint8Array(got); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    buf = all.buffer;
  } else buf = await res.arrayBuffer();
  onProgress?.(1);
  const head = new Uint8Array(buf, 0, 4);
  const isGlb = head[0] === 0x67 && head[1] === 0x6c && head[2] === 0x54 && head[3] === 0x46; // host already inflated it
  if (isGlb) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export const heroProgress = { f: 0, listeners: new Set<(f: number) => void>() };

class GzGLTFLoader extends GLTFLoader {
  load(url: string, onLoad: (g: GLTF) => void, _onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) {
    this.manager.itemStart(url);
    const fail = (e: unknown) => { onError?.(e); this.manager.itemError(url); this.manager.itemEnd(url); };
    fetchModel(url, undefined, (f) => { heroProgress.f = f; heroProgress.listeners.forEach((l) => l(f)); })
      .then((buf) => this.parse(buf, url.slice(0, url.split('?')[0].lastIndexOf('/') + 1), (g) => { onLoad(g); this.manager.itemEnd(url); }, fail))
      .catch(fail);
  }
}
const ext = (l: GLTFLoader) => { l.setMeshoptDecoder(MeshoptDecoder); };
export const useModel = (url: string) => useLoader(GzGLTFLoader, url, ext) as GLTF;
useModel.preload = (url: string) => useLoader.preload(GzGLTFLoader, url, ext);
