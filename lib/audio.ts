// Optional sound design, synthesised in the browser (no recordings, nothing licensed). Off by default.
// Layers: low industrial room tone, airy particle hiss, servo movement during the build, wind outdoors.
// Each layer's gain follows the journey progress, so the soundscape changes with the scenes.
import { range, smooth } from './animation/ease';

let ctx: AudioContext | null = null;
let layers: { room: GainNode; hiss: GainNode; servo: GainNode; wind: GainNode; servoOsc: OscillatorNode; master: GainNode } | null = null;

function noise(c: AudioContext, brown = false) {
  const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start();
  return s;
}

export function audioOn() {
  if (!ctx) {
    ctx = new AudioContext();
    const c = ctx;
    const master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
    const mk = (src: AudioNode, type: BiquadFilterType, f: number, q = 0.7) => { const flt = c.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(flt); flt.connect(g); g.connect(master); return g; };
    const room = mk(noise(c, true), 'lowpass', 160);
    const hum = c.createOscillator(); hum.frequency.value = 50; const hg = c.createGain(); hg.gain.value = 0.05; hum.connect(hg); hg.connect(room); hum.start();
    const hiss = mk(noise(c), 'bandpass', 5200, 0.6);
    const servoOsc = c.createOscillator(); servoOsc.type = 'sawtooth'; servoOsc.frequency.value = 110; servoOsc.start();
    const servo = mk(servoOsc, 'bandpass', 900, 4);
    const wind = mk(noise(c, true), 'bandpass', 420, 0.5);
    layers = { room, hiss, servo, wind, servoOsc, master };
  }
  ctx.resume();
  layers!.master.gain.setTargetAtTime(0.6, ctx.currentTime, 0.6);
}
export function audioOff() { if (ctx && layers) layers.master.gain.setTargetAtTime(0, ctx.currentTime, 0.25); }

/** Called every frame with the journey progress (cheap: only sets target values). */
export function audioUpdate(p: number, build: number) {
  if (!ctx || !layers) return;
  const t = ctx.currentTime;
  const out = smooth(range(p, 0.88, 0.95));
  layers.room.gain.setTargetAtTime((0.5 + 0.5 * smooth(range(p, 0.3, 0.45))) * (1 - out) * 0.9, t, 0.4);
  layers.hiss.gain.setTargetAtTime(smooth(range(p, 0.17, 0.22)) * (1 - smooth(range(p, 0.56, 0.6))) * 0.08, t, 0.3);
  const moving = p > 0.43 && p < 0.57 ? 1 : 0;
  layers.servo.gain.setTargetAtTime(moving * 0.025, t, 0.2);
  layers.servoOsc.frequency.setTargetAtTime(90 + 60 * Math.sin(build * 60), t, 0.1);
  layers.wind.gain.setTargetAtTime(out * 0.5, t, 0.8);
}
