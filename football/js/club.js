// Клуб и лига: таблица, расписание на пять туров и результаты остальных матчей.
const rnd = n => Math.random() * n | 0, wait = (a, b) => Date.now() + (a + Math.random() * (b - a)) * 1000;
export const TEAMS = 6, ROUNDS = TEAMS - 1;
export const invite = (c, delay, not = -1) => { let i; do i = rnd(TEAMS); while (i === not); return { c, i, at: Date.now() + delay, side: rnd(2) ? 'red' : 'blue' }; };
export function newSeason(club, prev) { const rest = [...Array(TEAMS).keys()].filter(i => i !== club.i).sort(() => Math.random() - .5); return { season: (prev?.season || 0) + 1, round: 0, at: wait(25, 60), order: [club.i, ...rest], t: Array.from({ length: TEAMS }, () => [0, 0, 0, 0, 0]), log: [], prev: prev ? place(prev, club.i) : 0 }; }
// пары тура: свой клуб стоит на месте, остальные сдвигаются по кругу
export function pairs(l) { const [me, ...o] = l.order, r = l.round % ROUNDS, a = [me, ...o.slice(r), ...o.slice(0, r)]; return [[a[0], a[5]], [a[1], a[4]], [a[2], a[3]]]; }
export const rival = l => pairs(l)[0][1];
const put = (l, a, b, x, y) => [[a, x, y], [b, y, x]].forEach(([i, f, g]) => { const q = l.t[i]; q[f > g ? 0 : f === g ? 1 : 2]++; q[3] += f; q[4] += g; });
export const points = q => q[0] * 3 + q[1];
export const table = l => l.t.map((q, i) => ({ i, q, p: points(q) })).sort((a, b) => b.p - a.p || (b.q[3] - b.q[4]) - (a.q[3] - a.q[4]) || b.q[3] - a.q[3] || a.i - b.i);
export const place = (l, i) => table(l).findIndex(r => r.i === i) + 1;
// результат своего матча; остальные матчи тура играются сами
export function result(l, us, them) {
  const p = pairs(l), g = () => [0, 0, 1, 1, 1, 2, 2, 3][rnd(8)]; put(l, ...p[0], us, them); p.slice(1).forEach(([a, b]) => put(l, a, b, g(), g()));
  l.log.push([p[0][1], us, them]); l.round++; l.done = l.round >= ROUNDS; l.at = wait(40, 130); l.told = l.read = l.yes = false;
}
export const later = l => { l.at = wait(60, 120); l.told = l.read = false; };
