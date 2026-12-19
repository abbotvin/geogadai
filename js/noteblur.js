// «Страна по деньгам»: на фото купюры находим (распознаванием текста) название страны и размываем его,
// чтобы страну нельзя было просто прочитать. Распознавание — библиотека Tesseract.js прямо в браузере.
(function () {
  'use strict';
  const TV = '7.0.0', CDN = 'https://cdn.jsdelivr.net/npm/';
  // язык страны: [код языка для названий, код языка распознавания]
  const LOC = {
    ru: ['ru', 'rus'], sur: ['ru', 'rus'], ua: ['uk', 'ukr'], by: ['be', 'bel+rus'], kz: ['kk', 'kaz+rus'], kg: ['ky', 'kir+rus'], tj: ['tg', 'tgk'],
    uz: ['uz', 'uzb_cyrl'], mn: ['mn', 'mon'], bg: ['bg', 'bul'], rs: ['sr', 'srp'], mk: ['mk', 'mkd'], ba: ['bs', 'srp'], me: ['sr', 'srp'],
    gr: ['el', 'ell'], cy: ['el', 'ell'], ge: ['ka', 'kat'], am: ['hy', 'hye'], cn: ['zh', 'chi_sim'], tw: ['zh-Hant', 'chi_tra'], hk: ['zh-Hant', 'chi_tra'],
    mo: ['zh-Hant', 'chi_tra'], jp: ['ja', 'jpn'], kr: ['ko', 'kor'], kp: ['ko', 'kor'], th: ['th', 'tha'], la: ['lo', 'lao'], kh: ['km', 'khm'],
    mm: ['my', 'mya'], in: ['hi', 'hin'], np: ['ne', 'nep'], bd: ['bn', 'ben'], lk: ['si', 'sin'], pk: ['ur', 'urd'], af: ['fa', 'fas'], ir: ['fa', 'fas'],
    il: ['he', 'heb'], et: ['am', 'amh'], er: ['ti', 'tir'], bt: ['dz', 'dzo'], mv: ['dv', 'div'],
    sa: ['ar', 'ara'], ae: ['ar', 'ara'], eg: ['ar', 'ara'], iq: ['ar', 'ara'], sy: ['ar', 'ara'], lb: ['ar', 'ara'], jo: ['ar', 'ara'], kw: ['ar', 'ara'],
    bh: ['ar', 'ara'], qa: ['ar', 'ara'], om: ['ar', 'ara'], ye: ['ar', 'ara'], ly: ['ar', 'ara'], dz: ['ar', 'ara'], tn: ['ar', 'ara'], ma: ['ar', 'ara'],
    sd: ['ar', 'ara'], mr: ['ar', 'ara'], dj: ['ar', 'ara'], km: ['ar', 'ara'], so: ['ar', 'ara'], ss: ['ar', 'ara'],
  };
  // названия на всех этих языках — латиница и кириллица
  const NAME_LANGS = ['en', 'ru', 'fr', 'es', 'de', 'pt', 'it', 'nl', 'pl', 'cs', 'sk', 'sl', 'hr', 'sr-Latn', 'hu', 'ro', 'sq', 'tr', 'sv', 'da', 'nb',
    'fi', 'is', 'et', 'lv', 'lt', 'id', 'ms', 'vi', 'fil', 'sw', 'af', 'mg', 'az', 'uz', 'tk', 'mt', 'ga', 'cy', 'fo', 'so', 'ha', 'yo', 'zu', 'rw', 'ht'];
  // как страну пишут на деньгах, кроме обычного названия
  const EXTRA = {
    us: 'AMERICA AMERICAN', gb: 'ENGLAND SCOTLAND BRITAIN BRITISH', ch: 'HELVETIA HELVETICA SCHWEIZERISCHE SUISSE SVIZZERA SVIZRA',
    de: 'DEUTSCHE DEUTSCHES BUNDESREPUBLIK', at: 'OESTERREICHISCHE ÖSTERREICHISCHE', ie: 'EIREANN ÉIREANN EIRE ÉIRE', nl: 'NEDERLANDSCHE NEDERLANDSE',
    sur: 'СССР СОВЕТСКИХ СОЦИАЛИСТИЧЕСКИХ СОЮЗА ГОСУДАРСТВЕННОГО', ru: 'РОССИИ РОССИЙСКОЙ ФЕДЕРАЦИИ', gr: 'ΕΛΛΗΝΙΚΗ ΕΛΛΑΔΟΣ ΕΛΛΑΣ ΕΛΛΗΝΙΚΗΣ',
    cz: 'ČESKÁ CESKA ČESKÉ ČNB', sk: 'SLOVENSKA SLOVENSKÁ', si: 'SLOVENIJE BANKA', hr: 'HRVATSKE HRVATSKA', pl: 'POLSKI POLSKA NBP', hu: 'MAGYAR MAGYARORSZÁG',
    ro: 'ROMÂNIA ROMANIEI ROMÂNIEI', bg: 'БЪЛГАРИЯ БЪЛГАРСКА НАРОДНА', ua: 'УКРАЇНИ УКРАЇНА', by: 'БЕЛАРУСІ РЭСПУБЛІКІ', fi: 'SUOMEN FINLANDS',
    se: 'SVERIGES SVERIGE RIKSBANK', no: 'NORGES NORGE', dk: 'DANMARKS DANMARK', is: 'ÍSLANDS ISLANDS', fo: 'FØROYAR FOROYAR', ee: 'EESTI EESTI',
    lv: 'LATVIJAS LATVIJA', lt: 'LIETUVOS LIETUVA', es: 'ESPAÑA ESPANA', pt: 'PORTUGAL', it: 'ITALIA ITALIANA', fr: 'FRANCE FRANÇAISE FRANCAISE',
    be: 'BELGIQUE BELGIE BELGIË', tr: 'TÜRKİYE TURKIYE CUMHURIYET', mx: 'MEXICO MÉXICO', br: 'BRASIL', ar: 'ARGENTINA', au: 'AUSTRALIA', nz: 'ZEALAND',
    ca: 'CANADA', za: 'SOUTH AFRICA SUID AFRIKA', jp: '日本 日本銀行', cn: '中国 中國 人民银行 ZHONGGUO RENMIN', kr: '한국 대한민국 한국은행', kp: '조선',
    in: 'INDIA भारत भारतीय', ae: 'EMIRATES الإمارات', sa: 'SAUDI السعودي', il: 'ISRAEL ישראל', hk: 'HONG KONG 香港', tw: '台灣 臺灣 中華民國',
    va: 'VATICANA', ph: 'PILIPINAS', id: 'INDONESIA', my: 'MALAYSIA', sg: 'SINGAPORE', th: 'ประเทศไทย ไทย', vn: 'VIỆT NAM VIET',
  };
  const STOP = new Set('OF THE DE DEL DA DO DOS DAS DU DES LA LE ET Y E AND OR UND VON VAN REPUBLIC REPUBLIQUE REPUBLICA REPUBLIK REPUBLIEK UNITED ISLANDS ISLAS ILES ISLAND NEW NORTH SOUTH WEST EAST SAINT ST KINGDOM STATES ESTADOS DEMOCRATIC FEDERAL PEOPLES CENTRAL BANK BANCO BANQUE BANCA ESTADO STATE РЕСПУБЛИКА РЕСПУБЛИКИ ФЕДЕРАЦИЯ'.split(' '));
  const BETWEEN = new Set('OF THE DE DEL DA DO DU DES LA ET Y E AND OR'.split(' '));
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^\p{L}]/gu, '');
  const NOSPACE = /[\u0590-\u08FF\u0900-\u0DFF\u0E00-\u0FFF\u1000-\u109F\u1100-\u11FF\u1200-\u139F\u1780-\u17FF\u3040-\u9FFF\uAC00-\uD7AF]/;
  const dnCache = {};
  const dn = l => { if (!(l in dnCache)) { try { dnCache[l] = new Intl.DisplayNames([l], { type: 'region' }); } catch { dnCache[l] = null; } } return dnCache[l]; };
  function nameVariants(item) {
    const ccs = item.cc.split(' ').slice(0, 25), out = [];
    const add = s => { const toks = String(s).split(/[\s\-‐,.()']+/).map(norm).filter(t => t.length >= 2); if (toks.length) out.push(toks); };
    for (const cc of ccs) {
      const up = cc.toUpperCase(), langs = [...NAME_LANGS, ...(LOC[cc] ? [LOC[cc][0]] : [])];
      for (const l of langs) { const d = dn(l); if (!d) continue; try { const n = d.of(up); if (n && n !== up) add(n); } catch { /* нет такого */ } }
      if (EXTRA[cc]) EXTRA[cc].split(' ').forEach(add);
    }
    if (item.id === 'sur' && EXTRA.sur) EXTRA.sur.split(' ').forEach(add);
    return out;
  }
  const lev = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return 9;
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
    return d[b.length];
  };
  function tokMatch(w, t) {
    if (!w || !t) return false;
    if (NOSPACE.test(t) || NOSPACE.test(w)) return w.includes(t) || (w.length >= 2 && t.includes(w) && w.length >= Math.min(3, t.length));
    if (w.length < 3) return false;
    if (w === t) return true;
    let k = 0; while (k < w.length && k < t.length && w[k] === t[k]) k++;
    if (t.length >= 4 && w.length >= 4 && k >= Math.min(t.length, Math.max(4, t.length - 3))) return true;
    return t.length >= 5 && lev(w, t) <= 1;
  }
  // какие слова на купюре размыть
  function pickWords(lines, vars) {
    const hit = [];
    for (const line of lines) {
      const ws = line.map(w => ({ ...w, n: norm(w.text) }));
      const mark = new Set();
      for (const toks of vars) {
        const strong = toks.filter(t => !STOP.has(t));
        const found = toks.map(t => ws.findIndex((w, i) => !mark.has(i) && tokMatch(w.n, t)));
        const ok = strong.length ? strong.some(t => ws.some(w => tokMatch(w.n, t))) : found.every(i => i >= 0);
        if (!ok) continue;
        ws.forEach((w, i) => { if (toks.some(t => (!STOP.has(t) || !strong.length || found.includes(i)) && tokMatch(w.n, t))) mark.add(i); });
      }
      // «UNITED STATES OF AMERICA»: связки между размытыми словами тоже прячем
      ws.forEach((w, i) => { if (!mark.has(i) && BETWEEN.has(w.n) && mark.has(i - 1) && mark.has(i + 1)) mark.add(i); });
      // вся надпись вокруг названия («БАНК РОССИИ», «OF AMERICA»): соседние слова того же размера рядом
      const hgt = w => w.bbox.y1 - w.bbox.y0;
      for (let changed = mark.size > 0; changed;) {
        changed = false;
        for (const i of [...mark]) for (const j of [i - 1, i + 1]) {
          if (j < 0 || j >= ws.length || mark.has(j)) continue;
          const a = ws[i], b = ws[j], h = Math.max(hgt(a), hgt(b)), r = hgt(a) / Math.max(1, hgt(b));
          const gap = j > i ? b.bbox.x0 - a.bbox.x1 : a.bbox.x0 - b.bbox.x1;
          if (gap < h * 1.6 && r > .6 && r < 1.6) { mark.add(j); changed = true; }
        }
      }
      mark.forEach(i => hit.push(ws[i].bbox));
    }
    return hit;
  }

  let libP = null, worker = null, wLangs = '', queue = Promise.resolve();
  const loadLib = () => libP || (libP = new Promise((res, rej) => {
    if (window.Tesseract) { res(); return; }
    const s = document.createElement('script');
    s.src = CDN + 'tesseract.js@' + TV + '/dist/tesseract.min.js';
    s.onload = () => res(); s.onerror = () => { libP = null; rej(new Error('Tesseract не загрузился')); };
    document.head.appendChild(s);
  }));
  async function getWorker(langs) {
    await loadLib();
    if (!worker) {
      worker = await window.Tesseract.createWorker(langs, 1, { workerPath: CDN + 'tesseract.js@' + TV + '/dist/worker.min.js', corePath: CDN + 'tesseract.js-core@' + TV });
      wLangs = langs;
    } else if (wLangs !== langs) { await worker.reinitialize(langs, 1); wLangs = langs; }
    await worker.setParameters({ tessedit_pageseg_mode: '11' });
    return worker;
  }
  const loadImg = url => new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
  const maskKey = 'gg_noteMask';
  const maskGet = (id, url) => { try { const m = JSON.parse(localStorage.getItem(maskKey) || '{}')[id]; return m && m.u === url ? m.b : null; } catch { return null; } };
  const maskSet = (id, url, b) => { try { const all = JSON.parse(localStorage.getItem(maskKey) || '{}'); all[id] = { u: url, b }; localStorage.setItem(maskKey, JSON.stringify(all)); } catch { /* места нет */ } };

  // размытие: уменьшаем кусок в много раз и растягиваем обратно — работает во всех браузерах
  function blurRect(ctx, x, y, w, h) {
    if (typeof ctx.filter === 'string') {
      // настоящий размытый фон (Chrome, Firefox, новые Safari)
      const r = Math.max(6, h / 3.2), m = Math.ceil(r * 2.5), W = ctx.canvas.width, H = ctx.canvas.height;
      const sx = Math.max(0, x - m), sy = Math.max(0, y - m), sw = Math.min(W, x + w + m) - sx, sh = Math.min(H, y + h + m) - sy;
      for (let pass = 0; pass < 2; pass++) {
        const t = document.createElement('canvas'); t.width = sw; t.height = sh;
        t.getContext('2d').drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.filter = `blur(${r}px)`;
        ctx.drawImage(t, sx, sy); ctx.restore();
      }
      if (ctx.filter !== undefined) return;
    }
    const t = document.createElement('canvas'), k = Math.max(10, h / 2.2);
    t.width = Math.max(2, Math.round(w / k)); t.height = Math.max(2, Math.round(h / k));
    const tc = t.getContext('2d'); tc.imageSmoothingEnabled = true;
    tc.drawImage(ctx.canvas, x, y, w, h, 0, 0, t.width, t.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(t, 0, 0, t.width, t.height, x, y, w, h);
  }

  async function run(url, item) {
    const img = await loadImg(url);
    if (!img || !img.naturalWidth) return null;
    const W = img.naturalWidth, H = img.naturalHeight;
    let boxes = maskGet(item.id, url);
    if (!boxes) {
      // распознаём на увеличенной копии: на купюрах мелкий текст
      const sc = Math.min(2.2, Math.max(1, 1700 / W));
      const oc = document.createElement('canvas'); oc.width = Math.round(W * sc); oc.height = Math.round(H * sc);
      oc.getContext('2d').drawImage(img, 0, 0, oc.width, oc.height);
      const first = item.cc.split(' ')[0];
      const langs = 'eng' + (LOC[item.id] ? '+' + LOC[item.id][1] : LOC[first] ? '+' + LOC[first][1] : '');
      const wk = await getWorker(langs);
      const { data } = await wk.recognize(oc, {}, { blocks: true, text: false });
      const lines = [];
      (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => lines.push((l.words || []).map(w => ({ text: w.text, bbox: w.bbox }))))));
      const hit = pickWords(lines, nameVariants(item));
      boxes = hit.map(b => [b.x0 / oc.width, b.y0 / oc.height, (b.x1 - b.x0) / oc.width, (b.y1 - b.y0) / oc.height].map(v => +v.toFixed(4)));
      maskSet(item.id, url, boxes);
    }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0);
    for (const [fx, fy, fw, fh] of boxes) {
      const h = fh * H, padX = h * .35, padY = h * .3;
      const x = Math.max(0, fx * W - padX), y = Math.max(0, fy * H - padY);
      blurRect(ctx, x, y, Math.min(W - x, fw * W + padX * 2), Math.min(H - y, h + padY * 2));
    }
    return { src: cv.toDataURL('image/jpeg', .9), n: boxes.length };
  }
  // по одному заданию за раз — у распознавателя один поток
  window.noteBlur = (url, item) => { const p = queue.then(() => Promise.race([run(url, item), new Promise((_, rej) => setTimeout(() => rej(new Error('долго')), 25000))])).catch(e => {
    console.warn('noteBlur', e);
    // распознаватель сломался (например, не скачался язык) — в следующий раз создадим заново
    const w = worker; worker = null; wLangs = ''; if (w) w.terminate().catch(() => {});
    return null;
  }); queue = p.then(() => {}, () => {}); return p; };
  window.noteBlurTest = { nameVariants, pickWords, tokMatch };
})();
