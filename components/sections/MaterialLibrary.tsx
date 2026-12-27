'use client';
import { useXP } from '@/store/experienceStore';
import { MATERIALS } from '@/lib/content';
import { MaterialSelect } from './Journey';

/** Section 09: the persistent canvas shows the specimen on the right while this section is centred. */
export default function MaterialLibrary() {
  const m = useXP((s) => s.libraryMaterial);
  const M = MATERIALS[m];
  return (
    <section id="library" data-theme="dark" className="relative z-10 flex min-h-[110svh] items-end md:items-center" aria-labelledby="lib-h">
      <div className="shell w-full pb-16 md:pb-0">
        <div className="max-w-[520px]">
          <p className="t-label muted mb-5">Material library</p>
          <h2 id="lib-h" className="t-h1 mb-8">Explore the material.</h2>
          <div className="mb-8"><MaterialSelect value={m} onChange={(k) => useXP.getState().set({ libraryMaterial: k })} label="Specimen material" /></div>
          <div className="border-t hair pt-6" aria-live="polite">
            <p className="t-h3 mb-3">{M.name}</p>
            <p className="mb-2 text-bone">{M.line}</p>
            <p className="t-body max-w-[46ch]">{M.body}</p>
            <p className="t-label muted mt-6">One specimen geometry, three illustrative materials. Lower band as deposited, upper band machined.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
