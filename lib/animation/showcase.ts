// /showcase: a deterministic 45 s film of the whole journey (LinkedIn storyboard). Pure function of t, so the
// recorder can step it frame by frame.
import { drive } from '@/lib/drive';
import { useXP } from '@/store/experienceStore';
import { inOut } from './ease';

// [time s, journey progress]
const KEYS: [number, number][] = [
  [0, 0.0], [4, 0.07], [8, 0.215], [12.6, 0.36], [13.2, 0.37], [18, 0.37], [18.6, 0.415], [25, 0.565],
  [26, 0.6], [30, 0.7], [31, 0.79], [36, 0.8], [37, 0.865], [41, 1.0], [45, 1.0],
];
export const SHOWCASE_LEN = 45;

function pAt(t: number) {
  let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
  const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)));
  return a + (b - a) * inOut(u);
}

export function showcaseAt(t: number) {
  drive.pRaw = pAt(t);
  const S = useXP.getState();
  const mode = t > 13.4 && t < 17.4 ? 'process' : t > 31.2 && t < 35.6 ? 'machine' : 'scroll';
  const exploded = t > 31.6 && t < 35.2;
  if (S.mode !== mode || S.exploded !== exploded) S.set({ mode, exploded, part: null });
  // raw → finished: sweep the comparison across the part during 26–30 s
  if (t > 26 && t < 30.5) { drive.compare = 1 - 0.5 * inOut(Math.min(1, (t - 26) / 3.2)); if (!S.compareTouched) S.set({ compareTouched: true }); }
  else if (S.compareTouched && t < 26) S.set({ compareTouched: false });
  if (S.display !== 'raw') S.set({ display: 'raw' });
  // closing card
  drive.showcaseCard = Math.max(0, Math.min(1, (t - 41) / 1.2));
}
