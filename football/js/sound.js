// Звук матча: трибуны, кричалки, свисток, удар и голос комментатора. Чем важнее матч (0…1), тем громче и чаще шумят трибуны.
import { CLIPS as ALL } from './phrases.js';
let ctx, master, stands, speech, bed, bed2, buzz, on = true, playing = false, base = .3, imp = .3, heat = 0, nextChant = 0, chantUntil = 0, voiceUntil = 0, lastChant = '', loading, clips = {}, who = 'deep', held = false, now = null;
const vol = { stands: .7, voice: .9 }, buf = {}, NAMES = ['bed', 'buzz', 'roar', 'ooh', 'boo', 'clap', 'chant1', 'chant2', 'chant3', 'chant4', 'chant5', 'chant6'];
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, to = (p, v, k = .4) => p.setTargetAtTime(v, ctx.currentTime, k);
const get = async n => (await fetch(new URL(`../audio/${n}.mp3`, import.meta.url))).arrayBuffer();
function load() {
  return loading ||= Promise.all([...NAMES.map(n => get(n).then(b => ctx.decodeAudioData(b)).then(b => buf[n] = b).catch(() => { }))]).then(ambience);
}
const loop = (n, rate, at, g) => { if (!buf[n]) return null; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.loop = true; s.loopStart = .4; s.loopEnd = .4 + { bed: 14, buzz: 10 }[n]; s.playbackRate.value = rate; s.connect(g); s.start(0, at); return s; };
const loadVoice = async k => clips[k] ||= await get('voice-' + k).catch(() => null);
// Дикторы на выбор: файл каждого загружается, только когда его выбрали
export const VOICES = { deep: 'глубокий', calm: 'спокойный', bright: 'звонкий' };
export function setVoice(k) { who = VOICES[k] ? k : 'deep'; if (ctx) loadVoice(who); }
export const has = id => !!ALL[who][id];
function ambience() { if (bed) return; bed = gain(0, stands); bed2 = gain(0, stands); buzz = gain(0, stands); loop('bed', 1, .5, bed); loop('bed', .91, 7, bed2); loop('buzz', 1, .5, buzz); mix(); }
// громкость слоёв: гул всегда, второй слой только в важных матчах, рёв растёт вместе с опасностью
function mix(k = .6) { if (!bed) return; const p = playing ? 1 : 0; to(bed.gain, p * (.1 + .42 * imp), k); to(bed2.gain, p * Math.max(0, imp - .3) * .65, k); to(buzz.gain, p * heat * (.1 + .42 * imp), k); }
export function start(importance = .3) {
  try {
    if (!ctx) { ctx = new AudioContext(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(ctx.destination); master = gain(1, c); stands = gain(vol.stands, master); speech = gain(vol.voice, master); }
    ctx.resume(); imp = base = importance; heat = 0; playing = true; chantUntil = 0; nextChant = ctx.currentTime + 5 - 3 * imp; load(); loadVoice(who); mix();
  } catch { ctx = null; }
}
export const stop = () => { playing = false; heat = 0; if (ctx) { mix(.3); hush(); shots.forEach(s => { try { s.g.gain.setTargetAtTime(0, ctx.currentTime, .2); s.s.stop(ctx.currentTime + 1); } catch { /* уже закончился */ } }); shots.clear(); } };
export const hold = v => { held = v; if (!ctx) return; if (v) ctx.suspend(); else { try { now?.stop(); } catch { /* уже закончил */ } stands.gain.cancelScheduledValues(0); stands.gain.value = vol.stands; ctx.resume(); } }; // пауза матча
export const toggle = () => { on = !on; if (ctx) to(master.gain, on ? 1 : 0, .05); return on; };
export const isOn = () => on;
export function volume(k, v) { vol[k] = v; if (ctx) to((k === 'voice' ? speech : stands).gain, v, .05); }
export const state = () => ({ imp, heat, loaded: Object.keys(buf), clips: !!clips[who], who, ctx: ctx?.state, playing, time: ctx?.currentTime, chant: lastChant });
const shots = new Set();
function shot(n, v, { rate = 1, pan = 0, at = 0 } = {}) {
  if (!ctx || !playing || !buf[n]) return; const s = ctx.createBufferSource(), g = gain(v, stands), p = ctx.createStereoPanner(); s.buffer = buf[n]; s.playbackRate.value = rate; p.pan.value = pan; s.connect(p).connect(g); s.start(ctx.currentTime + at); const o = { s, g }; shots.add(o); s.onended = () => { shots.delete(o); g.disconnect(); }; return buf[n].duration / rate;
}
// каждый кадр: опасность 0…1; здесь же трибуны сами заводят кричалки
export function update(danger, dt, boost = 0) { // boost — концовка или равный счёт
  if (!ctx || !playing) return; imp = Math.min(1, base + boost); heat += (danger - heat) * Math.min(1, dt * (danger > heat ? 2.2 : .7)); if ((update.t = (update.t || 0) + dt) > .15) { update.t = 0; mix(.25); }
  const t = ctx.currentTime; if (t < nextChant || heat > .75) return; chant();
}
export function chant(v = 1) {
  if (!ctx || !buf.chant1) { nextChant = (ctx?.currentTime || 0) + 2; return; }
  const list = NAMES.filter(n => n.startsWith('chant') && n !== lastChant), n = lastChant = list[Math.random() * list.length | 0], pan = Math.random() * 1.2 - .6, d = shot(n, v * (.22 + .5 * imp), { pan, rate: .97 + Math.random() * .06 }) || 5;
  if (imp > .6) shot('clap', .2 * imp, { pan: -pan, at: d * .7 }); chantUntil = ctx.currentTime + d; nextChant = chantUntil + (24 - 19 * imp) * (.6 + Math.random() * .8);
}
// ответ трибун на событие; ours — событие в пользу команды игрока
export function react(type, ours = true) {
  const v = .35 + .65 * imp;
  if (type === 'goal') { shot('roar', v * (ours ? 1.1 : .55)); if (ours) { shot('clap', v * .5, { at: 2.2 }); if (imp > .5) shot('roar', v * .6, { rate: .9, at: .9 }); nextChant = ctx ? ctx.currentTime + 5 : 0; } else shot('ooh', v * .7); }
  if (type === 'near') shot('ooh', v * .85); if (type === 'save') { shot('ooh', v * .6); shot('clap', v * .4, { at: .7 }); }
  if (type === 'foul') shot('boo', v * (ours ? .35 : .7)); if (type === 'good') shot('clap', v * .35); if (type === 'win') { shot('roar', v * 1.1); shot('clap', v * .6, { at: 1.5 }); nextChant = ctx ? ctx.currentTime + 4 : 0; } if (type === 'loss') shot('clap', v * .4);
  if (type === 'start') { shot('roar', v * .5); shot('clap', v * .4); }
}
// ---------- голос ----------
export const hush = () => { try { now?.stop(); } catch { /* уже закончил */ } now = null; voiceUntil = 0; };
// Проигрывает записи подряд; возвращает общую длину в секундах, 0 — если голос не загружен
const GAP = .22; // вдох между фразами
export function speak(...ids) {
  const file = clips[who], CLIPS = ALL[who]; if (!ctx || !file || !playing) return 0; hush(); const list = ids.filter(i => CLIPS[i]), my = speak.id = {}; let len = 0; for (const i of list) len += CLIPS[i][2] + GAP;
  Promise.all(list.map(i => ctx.decodeAudioData(file.slice(CLIPS[i][0], CLIPS[i][0] + CLIPS[i][1])))).then(bs => {
    if (speak.id !== my || !playing) return; let t = ctx.currentTime + .03; const g = gain(1, speech), nodes = bs.map(b => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); t += b.duration + GAP; return s; });
    now = { stop: () => nodes.forEach(s => s.stop()) }; to(stands.gain, vol.stands * .62, .12); stands.gain.setTargetAtTime(vol.stands, t, .5); // пока диктор говорит, трибуны чуть тише
  }).catch(() => { }); return len;
}
// Проба голоса в паузе: трибуны молчат, после фразы звук снова замирает
export async function preview() {
  const file = await loadVoice(who); if (!ctx || !file || !held) return; hush(); const my = preview.id = {}, [a, l] = ALL[who].hello0, b = await ctx.decodeAudioData(file.slice(a, a + l)); if (preview.id !== my || !held) return;
  stands.gain.cancelScheduledValues(0); stands.gain.value = 0; const s = ctx.createBufferSource(); s.buffer = b; s.connect(speech); s.onended = () => { if (preview.id === my && held) ctx.suspend(); }; await ctx.resume(); if (!held) return; s.start(); now = { stop: () => s.stop() };
}
// ---------- мяч и судья ----------
const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * .3, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }; let nb;
const env = (peak, len, at = 0) => { const g = gain(0, master), t = ctx.currentTime + at; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len); return g; };
export function kick(p = .5) {
  if (!ctx || !on) return; const t = ctx.currentTime, o = ctx.createOscillator(); p = Math.min(1, p); o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(58, t + .09); o.connect(env(.1 + p * .32, .13)); o.start(); o.stop(t + .15);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = nb ||= noise(); f.type = 'bandpass'; f.frequency.value = 900 + 900 * p; s.connect(f).connect(env(.05 + p * .2, .045)); s.start(); s.stop(t + .06);
}
export function whistle(n = 1) { // свисток с горошиной: два тона и быстрая дрожь
  if (!ctx || !on) return; for (let i = 0; i < n; i++) { const at = i * .34, len = i === n - 1 ? .62 : .24, t = ctx.currentTime + at, g = env(.055, len, at); const m = ctx.createOscillator(), d = ctx.createGain(); m.frequency.value = 38; d.gain.value = 70; m.connect(d); for (const f of [2790, 2960]) { const o = ctx.createOscillator(); o.frequency.value = f; d.connect(o.frequency); o.connect(g); o.start(t); o.stop(t + len + .05); } m.start(t); m.stop(t + len + .05); }
}
