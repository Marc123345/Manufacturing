export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const quint = (x: number) => { x = clamp01(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const ramp = (p: number, a: number, b: number) => smooth(range(p, a, b));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** frame-rate independent exponential damping */
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
