// Известность игрока и сборная страны. Известность растёт от 1 до 10 за матчи, голы и победы; с семёрки зовут в сборную.
import { randomNames } from './names.js';
import { POSITIONS } from './field.js';

export const CALL = 7, FAME_MAX = 10;
export const fame = S => Math.min(FAME_MAX, Math.floor((S.fame || 1) + 1e-6));
// сколько известности приносит матч: { kind: 'free' | 'cup' | 'league' | 'playoff' | 'final', win, tie, goals }
const WORTH = { free: [.02, .08], cup: [.1, .7], league: [.08, .3], playoff: [.15, .5], final: [.4, 1] };
export function earn(S, { kind, win, tie, goals }) {
  const was = fame(S), [play, bonus] = WORTH[kind], add = play + (win ? bonus : tie ? bonus / 3 : 0) + Math.min(goals, 4) * (kind === 'free' ? .03 : .08);
  S.fame = Math.min(FAME_MAX, (S.fame || 1) + add); return { was, now: fame(S) };
}
// для сохранений, где известности ещё не было: считаем по прошлым успехам
export const oldFame = p => { const l = p.league, log = l?.log || []; return Math.min(CALL - .5, 1 + Object.values(p.cups || {}).filter(c => c.res === 'win').length * .7 + log.reduce((a, [, us, them]) => a + (us > them ? .35 : .15), 0) + (l?.titles || 0) * 1.5); };

// Состав: по два игрока на каждое место в расстановке, одно место в первом составе — твоё
export const TRAIN = [['shots', 'Удары по воротам', '10 попыток. Партнёр отдаёт пас, забей вратарю сборной.'], ['pens', 'Пенальти', '10 ударов с одиннадцати метров.'], ['game', 'Двусторонка', 'Сборная делится на две команды. Один тайм, две минуты, без карточек.']];
export const role = i => i ? (POSITIONS.find(p => p[2] === i) || POSITIONS[6])[1] : 'Вратарь';
export function callUp(S, at) {
  const slot = POSITIONS.find(p => p[0] === S.pos)?.[2] ?? 9, names = randomNames(21, S.country, [`${S.first} ${S.name}`.trim()]), free = Array.from({ length: 26 }, (_, i) => i + 1).filter(n => n !== S.number), squad = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) if (t || i !== slot) squad.push({ t, i, ...names.pop() });
  squad.sort((a, b) => a.i - b.i || a.t - b.t).forEach(q => q.n = free.shift());
  return { c: S.country, at, squad, best: {} };
}
