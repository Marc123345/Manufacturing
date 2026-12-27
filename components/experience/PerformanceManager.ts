import { useXP } from '@/store/experienceStore';
import { drive } from '@/lib/drive';

/** Watches real frame times and steps the quality tier down when the device cannot keep up
 *  (high → medium → low). Never steps up mid-visit (avoids oscillation). Disabled for captures and ?quality=. */
export class PerformanceManager {
  private acc = 0; private n = 0; private slow = 0; private warm = 0;
  auto = typeof window !== 'undefined' && !new URLSearchParams(location.search).get('quality');
  sample(dt: number, frozen: boolean) {
    if (frozen || !this.auto || document.hidden) return;
    this.warm += dt; if (this.warm < 3) return;          // ignore load/compile hitches
    this.acc += dt; this.n++;
    if (this.acc < 1) return;
    const fps = this.n / this.acc; drive.fps = fps;
    this.acc = 0; this.n = 0;
    this.slow = fps < 40 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow >= 3) {
      const q = useXP.getState().quality;
      const next = q === 'high' ? 'medium' : q === 'medium' ? 'low' : null;
      if (next) { useXP.getState().set({ quality: next }); console.info(`[forge] quality → ${next} (${fps.toFixed(0)} fps)`); }
      this.slow = 0; this.warm = 0;
    }
  }
}
