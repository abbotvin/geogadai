// Календарь карьеры и «Золотой мяч». Дни считаются от 1 июля 2026 года; награду вручают каждый год 30 октября.
import { TOP } from './charts.js';
const DAY = 864e5, START = Date.UTC(2026, 6, 1), MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const DAY_SECONDS = 3, MATCH_DAYS = 7; // один день в меню — три секунды, матч — неделя
const date = n => new Date(START + n * DAY), plural = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
export const parts = n => { const d = date(n); return { d: d.getUTCDate(), m: MONTHS[d.getUTCMonth()], y: d.getUTCFullYear() }; };
export function passed(n) { const d = date(n), all = (d.getUTCFullYear() - 2026) * 12 + d.getUTCMonth() - 6, y = Math.floor(all / 12), m = all % 12, k = d.getUTCDate() - 1; return [y && plural(y, 'год', 'года', 'лет'), m && plural(m, 'месяц', 'месяца', 'месяцев'), k && plural(k, 'день', 'дня', 'дней')].filter(Boolean).join(' ') || 'первый день'; }
// Голосование: чем выше место в чартах, тем больше шансов; прошлогоднему победителю повторить успех труднее
function vote(prev) { const p = TOP.map((_, i) => (i ? 11 - i : 16) * (.35 + Math.random()) * (i === prev ? .6 : 1)), sum = p.reduce((a, b) => a + b); return p.map((v, i) => [i, Math.round(v / sum * 1500)]).sort((a, b) => b[1] - a[1]).slice(0, 3); }
// Сдвигает календарь на n дней; true — пришло письмо о награде
export function advance(S, n) {
  const from = S.day || 0; S.day = from + n; let news = false;
  for (let y = date(from).getUTCFullYear(); y <= date(S.day).getUTCFullYear(); y++) { const at = (Date.UTC(y, 9, 30) - START) / DAY; if (at > from && at <= S.day) { const log = S.gold?.log || []; S.gold = { log: [...log, { y, top: vote(log.at(-1)?.top[0][0]) }] }; news = true; } }
  return news;
}
export const wins = (S, i) => (S.gold?.log || []).filter(g => g.top[0][0] === i).length;
