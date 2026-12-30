// Клуб и чемпионат страны: пять туров с таблицей, потом плей-офф по сетке. Матчи других клубов играются сами.
const rnd = n => Math.random() * n | 0, wait = (a, b) => Date.now() + (a + Math.random() * (b - a)) * 1000;
export const TEAMS = 6, ROUNDS = TEAMS - 1;
export const invite = (c, delay, not = -1) => { let i; do i = rnd(TEAMS); while (i === not); return { c, i, at: Date.now() + delay, side: rnd(2) ? 'red' : 'blue' }; };
export function newSeason(club, prev) { const rest = [...Array(TEAMS).keys()].filter(i => i !== club.i).sort(() => Math.random() - .5); return { season: (prev?.season || 0) + 1, round: 0, at: wait(25, 60), order: [club.i, ...rest], t: Array.from({ length: TEAMS }, () => [0, 0, 0, 0, 0]), log: [], res: [], prev: prev ? place(prev, club.i) : 0, prevEnd: prev?.po ? finishOf(prev, club.i) : '', titles: (prev?.titles || 0) + (prev?.po && champion(prev) === club.i ? 1 : 0) }; }
// пары тура: свой клуб стоит на месте, остальные сдвигаются по кругу
export function pairs(l, round = l.round) { const [me, ...o] = l.order, r = round % ROUNDS, a = [me, ...o.slice(r), ...o.slice(0, r)]; return [[a[0], a[5]], [a[1], a[4]], [a[2], a[3]]]; }
export const rival = l => { if (!l.po) return pairs(l)[0][1]; const m = mine(l); return m && (m.a === l.order[0] ? m.b : m.a); };
const put = (l, a, b, x, y) => [[a, x, y], [b, y, x]].forEach(([i, f, g]) => { const q = l.t[i]; q[f > g ? 0 : f === g ? 1 : 2]++; q[3] += f; q[4] += g; });
export const points = q => q[0] * 3 + q[1];
export const table = l => l.t.map((q, i) => ({ i, q, p: points(q) })).sort((a, b) => b.p - a.p || (b.q[3] - b.q[4]) - (a.q[3] - a.q[4]) || b.q[3] - a.q[3] || a.i - b.i);
export const place = (l, i) => table(l).findIndex(r => r.i === i) + 1;
// ---------- плей-офф ----------
// Сетка на шесть клубов: 4–5 и 3–6 играют четвертьфиналы, первые два места ждут в полуфинале.
// Матч: { a, b — клубы, x, y — счёт, og — победа в дополнительное время }
export const STAGES = ['Четвертьфинал', 'Четвертьфинал', 'Полуфинал', 'Полуфинал', 'Финал'];
const winner = m => m && m.x !== undefined ? (m.x > m.y ? m.a : m.b) : undefined;
// заполняет пары, как только известны победители
function draw(po) { const [q1, q2, s1, s2, f] = po.m, w = winner; s1.b = w(q1); s2.b = w(q2); f.a = w(s1); f.b = w(s2); }
export function bracket(seeds) { const [a, b, c, d, e, f] = seeds, po = { seeds, m: [{ a: d, b: e }, { a: c, b: f }, { a }, { a: b }, {}] }; draw(po); return po; }
// ближайший матч своего клуба в сетке
export const mine = l => l.po?.m.find(m => m.x === undefined && m.a !== undefined && m.b !== undefined && (m.a === l.order[0] || m.b === l.order[0]));
export const stage = l => { const m = mine(l); return m ? STAGES[l.po.m.indexOf(m)] : ''; };
export const champion = l => winner(l.po?.m[4]);
// до какой стадии дошёл клуб
export function finishOf(l, i) { if (champion(l) === i) return 'чемпион'; const n = l.po.m.findLastIndex(m => m.a === i || m.b === i); return ['четвертьфинал', 'четвертьфинал', 'полуфинал', 'полуфинал', 'финал'][n]; }
// Остальные матчи сетки играются сами: до следующего своего матча, а если клуб выбыл — до конца
function play(l) {
  const me = l.order[0], place = i => l.po.seeds.indexOf(i);
  for (const m of l.po.m) { draw(l.po); if (m.x !== undefined) continue; if (m.a === me || m.b === me) return; if (m.a === undefined || m.b === undefined) return;
    let x = rnd(4), y = rnd(3); if (x === y) { m.og = true; Math.random() < .5 + (place(m.b) - place(m.a)) * .05 ? x++ : y++; } m.x = x; m.y = y; }
  draw(l.po);
}
// Результат своего матча. Возвращает, что изменилось: 'round' — сыгран тур, 'playoff' — начался плей-офф, 'next' — прошли дальше, 'out' — выбыли, 'champion' — победа в чемпионате
export function result(l, us, them) {
  const p = pairs(l), g = () => [0, 0, 1, 1, 1, 2, 2, 3][rnd(8)]; let news = 'round';
  if (l.po) {
    const m = mine(l), home = m.a === l.order[0]; m.x = home ? us : them; m.y = home ? them : us; if (m.x === m.y) m[us >= them && home ? 'x' : 'y']++; // ничьих в плей-офф не бывает
    l.log.push([home ? m.b : m.a, us, them]); play(l); l.done = !mine(l); news = champion(l) === l.order[0] ? 'champion' : l.done ? 'out' : 'next';
  } else {
    const all = [[...p[0], us, them], ...p.slice(1).map(q => [...q, g(), g()])]; all.forEach(q => put(l, ...q)); (l.res ||= [])[l.round] = all;
    l.log.push([p[0][1], us, them]); l.round++; if (l.round >= ROUNDS) { l.po = bracket(table(l).map(r => r.i)); play(l); news = 'playoff'; }
  }
  l.at = wait(40, 130); l.told = l.read = l.yes = false; return news;
}
export const later = l => { l.at = wait(60, 120); l.told = l.read = false; };
