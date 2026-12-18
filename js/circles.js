// «Сколько в круге?»: задания и подсчёт того, что попало в круги.
// Работает и в браузере (window.CIRCLES), и в Node (для проверки заданий).
(function (root) {
  const RAD = Math.PI / 180;
  const RE = 6371;

  function dist(lat1, lng1, lat2, lng2) {
    const dLat = (lat2 - lat1) * RAD, dLng = (lng2 - lng1) * RAD;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) ** 2;
    return 2 * RE * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  const normLng = x => ((x + 540) % 360) - 180;
  // точка на расстоянии d км по азимуту b (градусы)
  function dest(lat, lng, d, b) {
    const δ = d / RE, θ = b * RAD, φ1 = lat * RAD, λ1 = lng * RAD;
    const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
    const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
    return [φ2 / RAD, normLng(λ2 / RAD)];
  }

  /* ---------- Данные ---------- */
  // cityData — data/cities.json; features — страны (GeoJSON, без склейки по 180-му меридиану)
  function prepare(cityData, features, regionOf) {
    const cities = cityData.cities.map(c => ({ lat: c[0], lng: c[1], pop: c[2] * 1000, cc: c[3], name: c[4], cap: !!c[5] }));
    const polys = [];
    for (const f of features) {
      if (!f.geometry) continue;
      const cc = cityData.ids[f.id] || cityData.ids[f.properties && f.properties.name] || null;
      const list = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
      for (const rings of list) {
        let w = 180, e = -180, s = 90, n = -90;
        for (const [x, y] of rings[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
        polys.push({ cc, rings, bbox: [w, s, e, n] });
      }
    }
    const memo = {};
    const reg = cc => memo[cc] || (memo[cc] = regionOf ? regionOf(cc) : []);
    return { cities, polys, regionOf: reg };
  }

  function inRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function inPoly(lng, lat, p) {
    const [w, s, e, n] = p.bbox;
    if (lat < s || lat > n || lng < w || lng > e) return false;
    if (!inRing(lng, lat, p.rings[0])) return false;
    for (let k = 1; k < p.rings.length; k++) if (inRing(lng, lat, p.rings[k])) return false;
    return true;
  }
  const onLand = (D, lat, lng) => D.polys.some(p => inPoly(lng, lat, p));

  // Касается ли круг многоугольника
  function touches(p, c, ring) {
    const dLat = c.r / 111.2;
    const [w, s, e, n] = p.bbox;
    if (c.lat - dLat > n || c.lat + dLat < s) return false;
    const cos = Math.cos(Math.min(89, Math.abs(c.lat) + dLat) * RAD);
    const dLng = cos < 0.02 ? 360 : dLat / cos;
    if (dLng < 180) {
      const hit = [c.lng, c.lng - 360, c.lng + 360].some(x => x + dLng >= w && x - dLng <= e);
      if (!hit) return false;
    }
    for (const rr of p.rings) for (const v of rr) if (dist(c.lat, c.lng, v[1], v[0]) <= c.r) return true;
    if (inPoly(c.lng, c.lat, p)) return true;
    return ring.some(([la, ln]) => inPoly(ln, la, p));
  }
  const ringOf = (c, k = 48, f = 1) => Array.from({ length: k }, (_, i) => dest(c.lat, c.lng, c.r * f, i * 360 / k));

  /* ---------- Подсчёт ---------- */
  // circles: [{lat, lng, r}] (r в км). filter: {region} или {cc}
  function measure(D, circles, filter = {}) {
    const ok = cc => filter.cc ? cc === filter.cc : filter.region ? D.regionOf(cc).includes(filter.region) : true;
    const per = circles.map(c => ({ pop: 0, c100: 0, c1m: 0, cap: 0, ctry: new Set(), cities: [] }));
    const seen = new Set();
    const tot = { pop: 0, c100: 0, c1m: 0, cap: 0, ctry: new Set(), cities: [] };
    D.cities.forEach((t, i) => {
      if (!ok(t.cc)) return;
      circles.forEach((c, k) => {
        if (Math.abs(t.lat - c.lat) * 111.2 > c.r) return;
        if (dist(c.lat, c.lng, t.lat, t.lng) > c.r) return;
        const q = per[k];
        q.pop += t.pop; if (t.pop >= 1e5) q.c100++; if (t.pop >= 1e6) q.c1m++; if (t.cap) q.cap++; q.cities.push(t);
        if (seen.has(i)) return;
        seen.add(i);
        tot.pop += t.pop; if (t.pop >= 1e5) tot.c100++; if (t.pop >= 1e6) tot.c1m++; if (t.cap) tot.cap++; tot.cities.push(t);
      });
    });
    circles.forEach((c, k) => {
      const ring = ringOf(c);
      for (const p of D.polys) if (p.cc && ok(p.cc) && !per[k].ctry.has(p.cc) && touches(p, c, ring)) per[k].ctry.add(p.cc);
      per[k].ctry.forEach(x => tot.ctry.add(x));
    });
    tot.cities.sort((a, b) => b.pop - a.pop);
    return { tot, per };
  }

  function landInfo(D, c) {
    const pts = [[c.lat, c.lng], ...ringOf(c, 36, 1), ...ringOf(c, 18, 0.5)];
    const land = pts.map(([la, ln]) => onLand(D, la, ln));
    return { all: land.every(Boolean) };
  }

  const value = (m, tot, per) => {
    const v = x => x instanceof Set ? x.size : x;
    if (m.endsWith('Each')) { const b = m.slice(0, -4); return Math.min(...per.map(q => v(q[b]))); }
    return v(tot[m]);
  };

  // Проверка задания. Возвращает {ok, score, goals:[{label, val, need, ok, ratio}], rules:[{label, ok}], tot}
  function check(D, task, circles) {
    const goals = [];
    let main = null;
    const cache = {};
    for (const g of task.goals) {
      const [m, op, a, b, f] = g;
      const filter = f || task.filter || {};
      const key = JSON.stringify(filter);
      const res = cache[key] || (cache[key] = measure(D, circles, filter));
      if (!main) main = res;
      const val = circles.length ? value(m, res.tot, res.per) : 0;
      let ok, ratio;
      if (op === '>=') { ok = val >= a; ratio = Math.min(1, val / a); }
      else if (op === '<=') { ok = val <= a; ratio = ok ? 1 : a > 0 ? a / val : 0; }
      else { ok = val >= a && val <= b; ratio = ok ? 1 : val < a ? val / a : b / val; }
      goals.push({ m, op, a, b, val, ok, ratio: Math.max(0, ratio || 0) });
    }
    const rules = [];
    const rr = task.rules || {};
    if (circles.length < task.n) rules.push({ id: 'count', ok: false });
    if (rr.land) rules.push({ id: 'land', ok: circles.length > 0 && circles.every(c => landInfo(D, c).all) });
    if (rr.apart) {
      let ok = true;
      for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++)
        if (dist(circles[i].lat, circles[i].lng, circles[j].lat, circles[j].lng) < circles[i].r + circles[j].r) ok = false;
      rules.push({ id: 'apart', ok });
    }
    const allGoals = goals.every(g => g.ok);
    const allRules = rules.every(r => r.ok);
    const avg = goals.reduce((s, g) => s + g.ratio, 0) / goals.length;
    const score = allGoals && allRules ? 5000 : Math.round(avg * 3500 * (allRules ? 1 : 0.5));
    return { ok: allGoals && allRules, score, goals, rules, tot: (main || measure(D, circles)).tot };
  }

  /* ---------- Задания ---------- */
  // [id, кругов, радиус до (км), что нужно сделать, цели, правила/фильтр]
  // Цель: [показатель, '>=' | '<=' | 'range', a, b?, фильтр?]
  // Показатели: pop — жители городов, c100 — города от 100 тыс., c1m — города-миллионники,
  //   cap — столицы, ctry — страны, которых касаются круги; …Each — то же для КАЖДОГО круга.
  const M = 1e6;
  const EU = { region: 'Европа' }, AS = { region: 'Азия' }, AF = { region: 'Африка' },
    NA = { region: 'Северная Америка' }, SA = { region: 'Южная Америка' }, OC = { region: 'Океания' };
  const TASKS = [
    // Жители
    ['p1', 3, 250, 'чтобы в них в сумме жило больше 100 млн человек', [['pop', '>=', 100 * M]]],
    ['p2', 1, 100, 'чтобы в нём жило больше 30 млн человек', [['pop', '>=', 30 * M]]],
    ['p3', 1, 50, 'чтобы в нём жило больше 20 млн человек', [['pop', '>=', 20 * M]]],
    ['p4', 2, 300, 'чтобы в них в сумме жило больше 90 млн человек', [['pop', '>=', 90 * M]]],
    ['p5', 5, 100, 'чтобы в них в сумме жило больше 100 млн человек', [['pop', '>=', 100 * M]]],
    ['p6', 1, 500, 'чтобы в нём жило больше 90 млн человек', [['pop', '>=', 90 * M]]],
    ['p7', 1, 1000, 'чтобы в нём жило больше 200 млн человек', [['pop', '>=', 200 * M]]],
    ['p8', 3, 200, 'в Европе, чтобы в них в сумме жило больше 50 млн человек', [['pop', '>=', 50 * M, 0, EU]]],
    ['p9', 2, 300, 'в Африке, чтобы в них в сумме жило больше 35 млн человек', [['pop', '>=', 35 * M, 0, AF]]],
    ['p10', 2, 250, 'в Южной Америке, чтобы в них в сумме жило больше 35 млн человек', [['pop', '>=', 35 * M, 0, SA]]],
    ['p11', 3, 200, 'в Северной Америке, чтобы в них в сумме жило больше 45 млн человек', [['pop', '>=', 45 * M, 0, NA]]],
    ['p12', 1, 300, 'в Австралии и Океании, чтобы в нём жило больше 5 млн человек', [['pop', '>=', 5 * M, 0, OC]]],
    ['p13', 1, 100, 'в Африке, чтобы в нём жило больше 12 млн человек', [['pop', '>=', 12 * M, 0, AF]]],
    ['p14', 1, 200, 'в России, чтобы в нём жило больше 15 млн человек', [['pop', '>=', 15 * M, 0, { cc: 'ru' }]]],
    ['p15', 2, 150, 'в Японии, чтобы в них в сумме жило больше 40 млн человек', [['pop', '>=', 40 * M, 0, { cc: 'jp' }]]],
    ['p16', 1, 100, 'в США, чтобы в нём жило больше 12 млн человек', [['pop', '>=', 12 * M, 0, { cc: 'us' }]]],
    ['p17', 1, 300, 'в Китае, чтобы в нём жило больше 50 млн человек', [['pop', '>=', 50 * M, 0, { cc: 'cn' }]]],
    ['p18', 3, 150, 'в Индии, чтобы в них в сумме жило больше 45 млн человек', [['pop', '>=', 45 * M, 0, { cc: 'in' }]]],
    // В каждом круге
    ['e1', 4, 150, 'так, чтобы в КАЖДОМ жило больше 15 млн человек', [['popEach', '>=', 15 * M]]],
    ['e2', 2, 100, 'так, чтобы в КАЖДОМ жило больше 25 млн человек', [['popEach', '>=', 25 * M]]],
    ['e3', 3, 100, 'в Европе, чтобы в КАЖДОМ жило больше 7 млн человек', [['popEach', '>=', 7 * M, 0, EU]]],
    ['e4', 4, 100, 'в Африке, чтобы в КАЖДОМ жило больше 5 млн человек', [['popEach', '>=', 5 * M, 0, AF]]],
    ['e5', 3, 200, 'так, чтобы они не пересекались и в КАЖДОМ было не меньше 30 городов от 100 тыс. жителей', [['c100Each', '>=', 30]], { apart: true }],
    ['e6', 5, 50, 'так, чтобы КАЖДЫЙ задевал не меньше 3 стран', [['ctryEach', '>=', 3]]],
    ['e7', 3, 300, 'в Южной Америке, чтобы в КАЖДОМ жило больше 10 млн человек', [['popEach', '>=', 10 * M, 0, SA]]],
    // Точное попадание
    ['x1', 1, 200, 'чтобы в нём жило от 4 до 5 млн человек — не больше и не меньше', [['pop', 'range', 4 * M, 5 * M]]],
    ['x2', 2, 150, 'чтобы в них в сумме жило от 9 до 10 млн человек', [['pop', 'range', 9 * M, 10 * M]]],
    ['x3', 1, 300, 'чтобы внутри было ровно 3 столицы', [['cap', 'range', 3, 3]]],
    ['x4', 1, 400, 'чтобы он задевал ровно 5 стран', [['ctry', 'range', 5, 5]]],
    ['x5', 1, 250, 'чтобы внутри было ровно 7 городов от 100 тыс. жителей', [['c100', 'range', 7, 7]]],
    // Города
    ['c1', 1, 200, 'чтобы внутри было больше 60 городов от 100 тыс. жителей', [['c100', '>=', 60]]],
    ['c2', 3, 150, 'чтобы внутри было больше 120 городов от 100 тыс. жителей', [['c100', '>=', 120]]],
    ['c3', 1, 300, 'чтобы внутри было не меньше 10 городов-миллионников', [['c1m', '>=', 10]]],
    ['c4', 2, 300, 'чтобы внутри было не меньше 18 городов-миллионников', [['c1m', '>=', 18]]],
    ['c5', 1, 500, 'в Азии, чтобы внутри было не меньше 15 городов-миллионников', [['c1m', '>=', 15, 0, AS]]],
    ['c6', 2, 200, 'в Европе, чтобы внутри было больше 90 городов от 100 тыс. жителей', [['c100', '>=', 90, 0, EU]]],
    ['c7', 1, 250, 'в Африке, чтобы внутри было не меньше 3 городов-миллионников', [['c1m', '>=', 3, 0, AF]]],
    ['c8', 1, 150, 'в Германии, чтобы внутри было больше 25 городов от 100 тыс. жителей', [['c100', '>=', 25, 0, { cc: 'de' }]]],
    ['c9', 1, 300, 'чтобы внутри было не меньше 6 миллионников, но ни одной столицы', [['c1m', '>=', 6], ['cap', '<=', 0]]],
    // Пустота
    ['v1', 1, 800, 'целиком на суше, чтобы внутри не было ни одного города больше 100 тыс.', [['c100', '<=', 0]], { land: true }],
    ['v2', 2, 700, 'целиком на суше, чтобы внутри не было ни одного города больше 50 тыс.', [['pop', '<=', 0]], { land: true }],
    ['v3', 1, 500, 'целиком на суше в Африке, чтобы внутри не было ни одного города больше 50 тыс.', [['pop', '<=', 0], ['ctry', '>=', 1, 0, AF]], { land: true }],
    ['v4', 1, 600, 'целиком на суше в России, без единого города больше 50 тыс.', [['pop', '<=', 0], ['ctry', '>=', 1, 0, { cc: 'ru' }], ['ctry', '<=', 1]], { land: true }],
    ['v5', 1, 800, 'целиком на суше и внутри одной страны', [['ctry', '<=', 1], ['ctry', '>=', 1]], { land: true }],
    ['v6', 3, 500, 'так, чтобы они были целиком на суше, не пересекались и в КАЖДОМ был хотя бы один город-миллионник', [['c1mEach', '>=', 1]], { land: true, apart: true }],
    // Столицы
    ['k1', 1, 300, 'чтобы внутри было не меньше 5 столиц', [['cap', '>=', 5]]],
    ['k2', 1, 500, 'чтобы внутри было не меньше 10 столиц', [['cap', '>=', 10]]],
    ['k3', 2, 400, 'чтобы внутри было не меньше 12 столиц', [['cap', '>=', 12]]],
    ['k4', 1, 1000, 'чтобы внутри было не меньше 25 столиц', [['cap', '>=', 25]]],
    ['k5', 3, 300, 'в Африке, чтобы внутри было не меньше 8 столиц', [['cap', '>=', 8, 0, AF]]],
    ['k6', 1, 200, 'в Южной Америке, чтобы внутри было 2 столицы', [['cap', '>=', 2, 0, SA]]],
    ['k7', 1, 150, 'чтобы внутри было 3 столицы', [['cap', '>=', 3]]],
    ['k8', 1, 30, 'чтобы внутри было 2 столицы', [['cap', '>=', 2]]],
    ['k9', 1, 500, 'в Азии, чтобы внутри было не меньше 4 столиц', [['cap', '>=', 4, 0, AS]]],
    ['k10', 1, 600, 'в Северной Америке, чтобы внутри было не меньше 5 столиц', [['cap', '>=', 5, 0, NA]]],
    // Страны
    ['s1', 1, 100, 'чтобы он задевал не меньше 5 стран', [['ctry', '>=', 5]]],
    ['s2', 1, 200, 'чтобы он задевал не меньше 7 стран', [['ctry', '>=', 7]]],
    ['s3', 1, 500, 'чтобы он задевал не меньше 14 стран', [['ctry', '>=', 14]]],
    ['s4', 3, 100, 'чтобы вместе они задевали не меньше 12 стран', [['ctry', '>=', 12]]],
    ['s5', 2, 300, 'чтобы вместе они задевали не меньше 18 стран', [['ctry', '>=', 18]]],
    ['s6', 1, 300, 'в Африке, чтобы он задевал не меньше 6 стран', [['ctry', '>=', 6, 0, AF]]],
    ['s7', 1, 400, 'в Южной Америке, чтобы он задевал не меньше 4 стран', [['ctry', '>=', 4, 0, SA]]],
    ['s8', 1, 20, 'чтобы он задевал 3 страны', [['ctry', '>=', 3]]],
    ['s9', 1, 300, 'в Азии, чтобы он задевал не меньше 5 стран', [['ctry', '>=', 5, 0, AS]]],
    // Смешанные
    ['m1', 1, 300, 'чтобы в нём жило больше 15 млн человек и он задевал не меньше 3 стран', [['pop', '>=', 15 * M], ['ctry', '>=', 3]]],
    ['m2', 2, 200, 'чтобы внутри было не меньше 3 столиц и жило больше 20 млн человек', [['cap', '>=', 3], ['pop', '>=', 20 * M]]],
    ['m3', 1, 100, 'чтобы он задевал 2 страны и в нём жило больше 5 млн человек', [['ctry', '>=', 2], ['pop', '>=', 5 * M]]],
    ['m4', 4, 100, 'так, чтобы они не пересекались, в сумме жило больше 50 млн человек, а вместе они задевали не меньше 4 стран', [['pop', '>=', 50 * M], ['ctry', '>=', 4]], { apart: true }],
    ['m5', 1, 400, 'чтобы он задевал не меньше 6 стран, но внутри не было ни одной столицы', [['ctry', '>=', 6], ['cap', '<=', 0]]],
  ];

  const word = n => n === 1 ? 'один круг' : n < 5 ? `${n} круга` : `${n} кругов`;
  const tasks = TASKS.map(([id, n, r, what, goals, extra = {}]) => ({
    id, n, r, goals, rules: { land: !!extra.land, apart: !!extra.apart },
    text: `Нарисуй ${word(n)} радиусом до ${r} км${/^чтобы/.test(what) ? ',' : ''} ${what}${what.endsWith('.') ? '' : '.'}`,
  }));

  const api = { dist, dest, prepare, measure, check, landInfo, tasks, normLng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CIRCLES = api;
})(typeof window !== 'undefined' ? window : globalThis);
