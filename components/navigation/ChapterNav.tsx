'use client';
import { useXP } from '@/store/experienceStore';
import { CHAPTERS } from '@/lib/content';
import { scrollToProgress } from '@/lib/scroll';

/** Right-hand chapter index: one tick per chapter, name on hover/focus, click to travel there. */
export default function ChapterNav() {
  const chapter = useXP((s) => s.chapter);
  const phase = useXP((s) => s.phase);
  if (phase !== 'journey') return null;
  return (
    <nav aria-label="Chapters" className="no-showcase hide-in-mode fixed right-[max(16px,env(safe-area-inset-right))] top-1/2 z-30 hidden -translate-y-1/2 md:block">
      <ol className="grid gap-1">
        {CHAPTERS.map((c, i) => (
          <li key={c.id}>
            <button
              onClick={() => scrollToProgress(c.range[0] + (i === 0 ? 0 : 0.012))}
              className="group flex h-7 items-center justify-end gap-3"
              aria-current={chapter === i ? 'step' : undefined}
            >
              <span className={`t-label whitespace-nowrap transition-[opacity,transform] duration-300 ${chapter === i ? 'opacity-100' : 'translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:opacity-100'}`}>
                <span className="muted">{c.n}</span> {c.name}
              </span>
              <span className={`block h-px transition-all duration-300 ${chapter === i ? 'w-8 bg-signal' : 'w-4 bg-bone/40 group-hover:w-6 group-hover:bg-bone'}`} />
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
