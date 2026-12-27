// The illustrative build sequence of the impeller (chapter 04). Pure function of build progress b ∈ [0, 1], so
// scrubbing, scrolling backwards and the showcase all give identical frames.
import { range, smooth, lerp } from './ease';

export const STAGES = [
  { n: '01', name: 'Prepared base surface', at: 0.0 },
  { n: '02', name: 'Initial material accumulation', at: 0.06 },
  { n: '03', name: 'Near-net-shape base', at: 0.18 },
  { n: '04', name: 'Central hub development', at: 0.36 },
  { n: '05', name: 'Progressive blade formation', at: 0.5 },
  { n: '06', name: 'Completed raw component', at: 0.9 },
  { n: '07', name: 'Transition to finishing and inspection', at: 0.97 },
];
export const stageAt = (b: number) => { let s = STAGES[0]; for (const x of STAGES) if (b >= x.at) s = x; return s; };

// raw part extents (object space, metres; the raw part is the finished geometry plus allowance)
const HUB_BOTTOM = -0.029, HUB_TOP = 0.071, R_HUB = 0.04, R_RIM = 0.166, BLADE_LO = 0.004, BLADE_HI = 0.063;
export const PART_LIFT = -HUB_BOTTOM;   // part origin sits this far above the substrate

export interface BuildState {
  hub: number; base: number; blades: number;   // reveal thresholds (object units)
  hubOn: boolean; baseOn: boolean; bladesOn: boolean;
  tipR: number; tipY: number; spin: number;    // tip in part space (radius from axis, height), turntable angle
  spraying: number;                            // 0..1 jet visibility
  fresh: number;
}

export function buildAt(b: number): BuildState {
  const h1 = range(b, 0.06, 0.18), rb = range(b, 0.18, 0.36), h2 = range(b, 0.36, 0.5), bl = range(b, 0.5, 0.9);
  const hub = b < 0.36 ? lerp(HUB_BOTTOM, 0.0, h1) : lerp(0.0, HUB_TOP + 0.002, h2);
  const base = lerp(R_HUB - 0.006, R_RIM + 0.003, rb);
  const blades = lerp(BLADE_LO - 0.002, BLADE_HI + 0.004, bl);
  let tipR = 0.03, tipY = HUB_BOTTOM;
  if (b < 0.06) { tipR = 0.03; tipY = HUB_BOTTOM + 0.004; }
  else if (b < 0.18) { tipR = 0.025 + 0.008 * Math.sin(b * 220); tipY = hub; }
  else if (b < 0.36) { tipR = Math.max(R_HUB, base); tipY = lerp(0.026, 0.014, (tipR - R_HUB) / (R_RIM - R_HUB)); }
  else if (b < 0.5) { tipR = 0.028 + 0.006 * Math.sin(b * 260); tipY = hub; }
  else if (b < 0.9) { tipR = lerp(0.055, 0.155, 0.5 + 0.5 * Math.sin(bl * Math.PI * 18)); tipY = blades; }
  else { tipR = 0.1; tipY = BLADE_HI + 0.03 * smooth(range(b, 0.9, 1)); }
  const spraying = smooth(range(b, 0.03, 0.07)) * (1 - smooth(range(b, 0.88, 0.92)));
  return { hub, base, blades, hubOn: b > 0.06, baseOn: b > 0.18, bladesOn: b > 0.5, tipR, tipY, spin: b * 46, spraying, fresh: 1 - smooth(range(b, 0.9, 1)) };
}
