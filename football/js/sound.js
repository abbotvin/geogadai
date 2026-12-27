// Звуки синтезируются на лету: свисток, удар, трибуны.
let ctx, crowd, on = true;
const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s; };
const env = (peak, len) => { const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); g.connect(ctx.destination); return g; };
export function start() {
  try {
    if (!ctx) { ctx = new AudioContext(); const f = ctx.createBiquadFilter(), n = noise(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .6; crowd = ctx.createGain(); crowd.gain.value = 0; n.connect(f).connect(crowd).connect(ctx.destination); n.start(); }
    ctx.resume(); level(.035);
  } catch { ctx = null; }
}
const level = v => { if (ctx) crowd.gain.setTargetAtTime(on ? v : 0, ctx.currentTime, .4); };
export const stop = () => level(0);
export const toggle = () => { on = !on; level(.035); return on; };
export const isOn = () => on;
export function kick(p = .5) { if (!ctx || !on) return; const o = ctx.createOscillator(), t = ctx.currentTime; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(55, t + .1); o.connect(env(.12 + p * .3, .14)); o.start(); o.stop(t + .16); }
export function whistle(n = 1) { if (!ctx || !on) return; for (let i = 0; i < n; i++) setTimeout(() => { const g = env(.07, i === n - 1 ? .6 : .25), t = ctx.currentTime; for (const f of [2350, 2480]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); o.stop(t + .7); } }, i * 330); }
export function cheer() { if (!ctx || !on) return; crowd.gain.cancelScheduledValues(ctx.currentTime); level(.22); setTimeout(() => level(.035), 3200); }
