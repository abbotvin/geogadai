// Звук матча: трибуны, кричалки, свисток, удар и голос комментатора. Чем важнее матч (0…1), тем громче и чаще шумят трибуны.
import { CLIPS as FILES } from './phrases.js';
let ctx, master, stands, speech, bed, bed2, buzz, on = true, playing = false, base = .3, imp = .3, heat = 0, nextChant = 0, chantUntil = 0, voiceUntil = 0, lastChant = '', loading, clips = {}, who = 'duo', held = false, now = null;
const vol = { stands: .7, voice: .9 }, buf = {}, NAMES = ['bed', 'buzz', 'roar', 'ooh', 'boo', 'clap', 'chant1', 'chant2', 'chant3', 'chant4', 'chant5', 'chant6', 'pass0', 'pass1', 'pass2', 'shot0', 'shot1', 'shot2', 'post', 'net', 'bounce', 'whistle1', 'whistle2', 'whistle3'];
const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }, to = (p, v, k = .4) => p.setTargetAtTime(v, ctx.currentTime, k);
const get = async n => (await fetch(new URL(`../audio/${n}.mp3`, import.meta.url))).arrayBuffer();
function load() {
  return loading ||= Promise.all([...NAMES.map(n => get(n).then(b => ctx.decodeAudioData(b)).then(b => buf[n] = b).catch(() => { }))]).then(ambience);
}
const loop = (n, rate, at, g) => { if (!buf[n]) return null; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.loop = true; s.loopStart = .4; s.loopEnd = .4 + { bed: 24, buzz: 12 }[n]; s.playbackRate.value = rate; s.connect(g); s.start(0, at); return s; };
const loadFile = async k => clips[k] ||= await get(k).catch(() => null);
// где лежит фраза: файл голоса или файл со странами (их грузим только для страны футболиста)
const AT = { deep: {}, calm: {}, expert: {} }; for (const f in FILES) { const v = f.split('-')[1]; for (const id in FILES[f]) AT[v][id] = [f, ...FILES[f][id]]; }
let country = ''; const loadVoice = async k => { const m = main(k), a = AT[m]['c_' + country]; if (k === 'duo') loadFile('voice-expert'); if (a) loadFile(a[0]); return loadFile('voice-' + m); };
const main = (k = who) => k === 'calm' ? 'calm' : 'deep';
export const duo = () => who === 'duo';
export function setCountry(c) { country = c; if (ctx) loadVoice(who); }
// Дикторы на выбор: файл каждого загружается, только когда его выбрали
export const VOICES = { duo: 'два комментатора', deep: 'один, глубокий голос', calm: 'один, спокойный голос' };
export function setVoice(k) { who = VOICES[k] ? k : 'duo'; if (ctx) loadVoice(who); }
export const has = (id, v = main()) => !!AT[v][id];
function ambience() { if (bed) return; bed = gain(0, stands); bed2 = gain(0, stands); buzz = gain(0, stands); loop('bed', 1, .5, bed); loop('bed', .91, 12, bed2); loop('buzz', 1, .5, buzz); mix(); }
// громкость слоёв: гул всегда, второй слой только в важных матчах, рёв растёт вместе с опасностью
function mix(k = .6) { if (!bed) return; const p = playing && !empty ? 1 : 0; to(bed.gain, p * (.1 + .42 * imp), k); to(bed2.gain, p * Math.max(0, imp - .3) * .65, k); to(buzz.gain, p * heat * (.1 + .42 * imp), k); }
let empty = false; // тренировка: трибуны пустые
export function start(importance = .3, quiet = false) {
  empty = quiet;
  try {
    if (!ctx) { ctx = new AudioContext(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(ctx.destination); master = gain(1, c); stands = gain(vol.stands, master); speech = gain(vol.voice, master); }
    ctx.resume(); imp = base = importance; heat = 0; playing = true; chantUntil = 0; nextChant = ctx.currentTime + 5 - 3 * imp; load(); loadVoice(who); mix();
  } catch { ctx = null; }
}
export const stop = () => { playing = false; heat = 0; if (ctx) { weather(false); mix(.3); hush(); shots.forEach(s => { try { s.g.gain.setTargetAtTime(0, ctx.currentTime, .2); s.s.stop(ctx.currentTime + 1); } catch { /* уже закончился */ } }); shots.clear(); } };
export const hold = v => { held = v; if (!ctx) return; if (v) ctx.suspend(); else { try { now?.stop(); } catch { /* уже закончил */ } stands.gain.cancelScheduledValues(0); stands.gain.value = vol.stands; ctx.resume(); } }; // пауза матча
export const toggle = () => { on = !on; if (ctx) to(master.gain, on ? 1 : 0, .05); return on; };
export const isOn = () => on;
export function volume(k, v) { vol[k] = v; if (ctx) to((k === 'voice' ? speech : stands).gain, v, .05); }
export const state = () => ({ imp, heat, loaded: Object.keys(buf), clips: !!clips['voice-' + main()], who, files: Object.keys(clips), ctx: ctx?.state, playing, time: ctx?.currentTime, chant: lastChant });
const shots = new Set();
function shot(n, v, { rate = 1, pan = 0, at = 0 } = {}) {
  if (!ctx || !playing || !buf[n]) return; const s = ctx.createBufferSource(), g = gain(v, stands), p = ctx.createStereoPanner(); s.buffer = buf[n]; s.playbackRate.value = rate; p.pan.value = pan; s.connect(p).connect(g); s.start(ctx.currentTime + at); const o = { s, g }; shots.add(o); s.onended = () => { shots.delete(o); g.disconnect(); }; return buf[n].duration / rate;
}
// каждый кадр: опасность 0…1; здесь же трибуны сами заводят кричалки
export function update(danger, dt, boost = 0) { // boost — концовка или равный счёт
  if (!ctx || !playing || empty) return; imp = Math.min(1, base + boost); heat += (danger - heat) * Math.min(1, dt * (danger > heat ? 2.2 : .7)); if ((update.t = (update.t || 0) + dt) > .15) { update.t = 0; mix(.25); }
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
// шум дождя: отфильтрованный шум, громкость слегка гуляет
let rainG = null, wet = false;
export function weather(rain) { wet = rain; if (!ctx) return; if (wet && !rainG) { const n = ctx.sampleRate * 5, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q = q * .82 + (Math.random() * 2 - 1) * .18; d[i] = q * (.9 + .1 * Math.sin(i / n * Math.PI * 4)) + (Math.random() < .0009 ? (Math.random() - .5) * .5 : 0); } } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'highpass'; f.frequency.value = 500; rainG = gain(0, master); s.connect(f).connect(rainG); s.start(); } if (rainG) to(rainG.gain, wet && playing ? .16 : 0, .6); }
// ---------- голос ----------
export const hush = () => { try { now?.stop(); } catch { /* уже закончил */ } now = null; voiceUntil = 0; };
// Проигрывает записи подряд; возвращает общую длину в секундах, 0 — если голос не загружен
const GAP = .22; // вдох между фразами
export function speak(ids, v = main()) {
  if (!ctx || !playing) return 0; const list = ids.map(i => AT[v][i]).filter(a => a && clips[a[0]]); if (!list.length) return 0; hush(); const my = speak.id = {}; let len = 0; for (const a of list) len += a[3] + GAP;
  Promise.all(list.map(i => ctx.decodeAudioData(clips[i[0]].slice(i[1], i[1] + i[2])))).then(bs => {
    if (speak.id !== my || !playing) return; let t = ctx.currentTime + .03; const seat = ctx.createStereoPanner(); seat.pan.value = who === 'duo' ? (v === 'expert' ? .22 : -.12) : 0; seat.connect(speech); const g = gain(1, seat), nodes = bs.map(b => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); t += b.duration + GAP; return s; });
    now = { stop: () => nodes.forEach(s => s.stop()) }; to(stands.gain, vol.stands * .62, .12); stands.gain.setTargetAtTime(vol.stands, t, .5); // пока диктор говорит, трибуны чуть тише
  }).catch(() => { }); return len;
}
const join = l => { if (l.length < 2) return l[0]; const p = .3 * l[0].sampleRate | 0, o = ctx.createBuffer(1, l.reduce((n, b) => n + b.length + p, 0), l[0].sampleRate); let t = 0; for (const b of l) { o.getChannelData(0).set(b.getChannelData(0), t); t += b.length + p; } return o; };
// Проба голоса в паузе: трибуны молчат, после фразы звук снова замирает
export async function preview() {
  const file = await loadVoice(who); if (!ctx || !file || !held) return; hush(); const my = preview.id = {}, one = async (v, id) => { const [f, a, l] = AT[v][id], d = await loadFile(f); return ctx.decodeAudioData(d.slice(a, a + l)); }, parts = await Promise.all([one(main(), 'hello0'), ...(who === 'duo' ? [one('expert', 'xhello0')] : [])]), b = join(parts); if (preview.id !== my || !held) return;
  stands.gain.cancelScheduledValues(0); stands.gain.value = 0; const s = ctx.createBufferSource(); s.buffer = b; s.connect(speech); s.onended = () => { if (preview.id === my && held) ctx.suspend(); }; await ctx.resume(); if (!held) return; s.start(); now = { stop: () => s.stop() };
}
// ---------- мяч и судья ----------
// записи ударов чередуются, чтобы два подряд не звучали одинаково
let lastHit = 0;
export function hit(n, v = 1, rate = 1) { if (!ctx || !on || !buf[n]) return; const s = ctx.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate * (.96 + Math.random() * .08); s.connect(gain(v, master)); s.start(); }
export function kick(p = .5) { p = Math.min(1, p); const i = lastHit = (lastHit + 1 + (Math.random() * 2 | 0)) % 3; hit(p > .55 ? 'shot' + i : 'pass' + i, p > .55 ? .35 + .6 * p : .16 + .8 * p); }
export const whistle = (n = 1) => hit('whistle' + Math.min(3, n), .2);
