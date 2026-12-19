// Рисованный человечек в одежде для «Страны по одежде». Возвращает SVG-строку.
// Наряд: { skin, hair:[стиль, цвет], beard, top:[тип, цвет, узор, цвет2], bottom:[...], shoes, head:[тип, цвет, цвет2], extra:[[тип, цвет, цвет2]...], hold:[тип, цвет] }
window.clothSVG = (() => {
  const SKIN = { light: '#f6d1b0', fair: '#efc49c', tan: '#d9a066', brown: '#a5693c', dark: '#6b3e1f' };
  let defs, uid;
  // узоры ткани
  function fill(c, p, c2) {
    if (!p) return c;
    const id = 'p' + (++uid);
    const a = c2 || '#fff';
    const pat = {
      hstripe: `<rect width="12" height="12" fill="${c}"/><rect y="7" width="12" height="5" fill="${a}"/>`,
      vstripe: `<rect width="12" height="12" fill="${c}"/><rect x="7" width="5" height="12" fill="${a}"/>`,
      tartan: `<rect width="24" height="24" fill="${c}"/><rect y="8" width="24" height="7" fill="${a}" opacity=".55"/><rect x="8" width="7" height="24" fill="${a}" opacity=".55"/><rect y="19" width="24" height="1.5" fill="#ffe08a"/><rect x="19" width="1.5" height="24" fill="#ffe08a"/>`,
      check: `<rect width="10" height="10" fill="${c}"/><rect width="5" height="5" fill="${a}"/><rect x="5" y="5" width="5" height="5" fill="${a}"/>`,
      dots: `<rect width="14" height="14" fill="${c}"/><circle cx="4" cy="4" r="2.6" fill="${a}"/><circle cx="11" cy="11" r="2.6" fill="${a}"/>`,
      embroid: `<rect width="16" height="16" fill="${c}"/><path d="M8 3l4 5-4 5-4-5z" fill="${a}"/><circle cx="8" cy="8" r="1.4" fill="${c}"/>`,
      floral: `<rect width="18" height="18" fill="${c}"/><circle cx="5" cy="5" r="3" fill="${a}"/><circle cx="5" cy="5" r="1.2" fill="#ffd23f"/><circle cx="14" cy="13" r="3" fill="#fff" opacity=".85"/><circle cx="14" cy="13" r="1.2" fill="#ffd23f"/>`,
      ikat: `<rect width="20" height="20" fill="${c}"/><path d="M0 0l5 10-5 10M10 0l5 10-5 10" stroke="${a}" stroke-width="3" fill="none"/><path d="M5 0l5 10-5 10" stroke="#ffd23f" stroke-width="2" fill="none"/>`,
      kente: `<rect width="24" height="24" fill="${c}"/><rect width="12" height="12" fill="${a}"/><rect x="12" y="12" width="12" height="12" fill="#2f8f3a"/><rect y="5" width="24" height="2" fill="#111"/><rect y="17" width="24" height="2" fill="#c0262d"/>`,
      batik: `<rect width="20" height="20" fill="${c}"/><circle cx="10" cy="10" r="6" fill="none" stroke="${a}" stroke-width="2"/><circle cx="10" cy="10" r="2" fill="${a}"/><circle cx="0" cy="0" r="3" fill="${a}"/><circle cx="20" cy="20" r="3" fill="${a}"/>`,
      knit: `<rect width="20" height="20" fill="${c}"/><path d="M0 6l5-4 5 4 5-4 5 4M0 16l5-4 5 4 5-4 5 4" stroke="${a}" stroke-width="2" fill="none"/><circle cx="10" cy="11" r="1.4" fill="${a}"/>`,
      ankara: `<rect width="22" height="22" fill="${c}"/><circle cx="6" cy="6" r="5" fill="${a}"/><circle cx="6" cy="6" r="2" fill="#111"/><path d="M12 14l5-5 5 5-5 5z" fill="#ffd23f"/>`,
      aloha: `<rect width="26" height="26" fill="${c}"/><path d="M6 4c4 2 5 6 2 9-3-3-5-6-2-9zM19 15c4 2 5 6 2 9-3-3-5-6-2-9z" fill="${a}"/><circle cx="18" cy="6" r="3" fill="#fff"/><circle cx="6" cy="20" r="3" fill="#ffd23f"/>`,
      plaid: `<rect width="16" height="16" fill="${c}"/><rect y="6" width="16" height="4" fill="${a}"/><rect x="6" width="4" height="16" fill="${a}"/><rect x="6" y="6" width="4" height="4" fill="#111" opacity=".5"/>`,
      gold: `<rect width="14" height="14" fill="${c}"/><path d="M7 2l2 5-2 5-2-5z" fill="${a}"/>`,
    }[p];
    if (!pat) return c;
    const sz = /tartan|kente/.test(p) ? 24 : p === 'aloha' ? 26 : p === 'ankara' ? 22 : /ikat|batik|knit/.test(p) ? 20 : p === 'floral' ? 18 : /embroid|plaid/.test(p) ? 16 : p === 'dots' || p === 'gold' ? 14 : p === 'check' ? 10 : 12;
    defs += `<pattern id="${id}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse">${pat}</pattern>`;
    return `url(#${id})`;
  }
  const path = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
  const OUT = 'stroke="#1d2a12" stroke-width="1.4" stroke-linejoin="round"';

  // руки: от плеча к кисти; рукав закрывает до нужной высоты
  const armL = 'M66 90 Q58 92 56 104 L50 170 L63 172 L72 106 Z';
  const armR = 'M134 90 Q142 92 144 104 L150 170 L137 172 L128 106 Z';
  const sleeve = (y, side) => side ? `M134 88 Q144 90 146 104 L${y > 140 ? 151 : 148} ${y} L${y > 140 ? 136 : 133} ${y} L127 106 Z` : `M66 88 Q56 90 54 104 L${y > 140 ? 49 : 52} ${y} L${y > 140 ? 64 : 67} ${y} L73 106 Z`;
  const torso = 'M64 94 Q66 82 82 79 L118 79 Q134 82 136 94 L130 174 L70 174 Z';

  function hairBack(st, c) {
    if (st === 'long' || st === 'braid' || st === 'braids') return path('M75 48 Q74 20 100 20 Q126 20 125 48 L128 104 Q100 112 72 104 Z', c);
    return '';
  }
  function hairFront(st, c) {
    let s = '';
    if (st !== 'bald' && st !== 'none') s += path('M77 50 Q76 22 100 22 Q124 22 123 50 Q118 34 100 33 Q82 34 77 50 Z', c);
    if (st === 'bun') s += `<circle cx="100" cy="19" r="10" fill="${c}"/>`;
    if (st === 'braid') { for (let i = 0; i < 6; i++) s += `<ellipse cx="${84 - i * 0.5}" cy="${78 + i * 11}" rx="6" ry="7" fill="${c}" ${OUT}/>`; s += `<rect x="78" y="141" width="10" height="5" rx="2" fill="#d23"/>`; }
    if (st === 'braids') { for (const x of [78, 122]) for (let i = 0; i < 4; i++) s += `<ellipse cx="${x}" cy="${74 + i * 10}" rx="5" ry="6" fill="${c}" ${OUT}/>`; }
    if (st === 'payot') s += `<path d="M78 46 q-5 8 0 14 q5 6 0 12" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M122 46 q5 8 0 14 q-5 6 0 12" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    return s;
  }
  function face(o) {
    let s = '<circle cx="92" cy="49" r="2.3" fill="#222"/><circle cx="108" cy="49" r="2.3" fill="#222"/>';
    s += '<path d="M93 59 Q100 64 107 59" stroke="#7a2e1c" stroke-width="2" fill="none" stroke-linecap="round"/>';
    if (o.blush) s += '<circle cx="88" cy="56" r="3.5" fill="#f08a8a" opacity=".5"/><circle cx="112" cy="56" r="3.5" fill="#f08a8a" opacity=".5"/>';
    if (o.bindi) s += '<circle cx="100" cy="41" r="1.8" fill="#c0122c"/>';
    if (o.beard) s += path('M79 52 Q80 86 100 88 Q120 86 121 52 Q116 66 108 64 Q100 60 92 64 Q84 66 79 52 Z', o.beard);
    if (o.moustache) s += path('M90 58 Q100 52 110 58 Q104 57 100 59 Q96 57 90 58 Z', o.moustache);
    if (o.glasses) s += '<rect x="84" y="44" width="13" height="9" rx="3" fill="#1b1b1b"/><rect x="103" y="44" width="13" height="9" rx="3" fill="#1b1b1b"/><path d="M97 47h6" stroke="#1b1b1b" stroke-width="2"/>';
    return s;
  }
  function top(t, c, p, c2, sk) {
    const f = fill(c, p, c2);
    let s = '';
    const longSl = !['tee', 'tank', 'jersey', 'polo'].includes(t);
    // кожа рук
    s += path(armL, sk) + path(armR, sk);
    if (t === 'tank') {
      s += path('M74 82 L84 80 Q100 92 116 80 L126 82 L130 174 L70 174 Z', f, OUT);
      return s;
    }
    if (t === 'tee' || t === 'jersey' || t === 'polo') {
      s += path(sleeve(118, 0), f, OUT) + path(sleeve(118, 1), f, OUT) + path(torso, f, OUT);
      if (t === 'polo') s += path('M92 80 L100 92 L108 80 Z', c2 || '#fff', OUT);
      else s += path('M88 79 Q100 90 112 79', 'none', 'stroke="#1d2a12" stroke-width="1.5"');
      return s;
    }
    if (t === 'kimono') {
      s += path('M66 88 Q50 92 44 118 L42 150 L70 150 L74 106 Z', f, OUT) + path('M134 88 Q150 92 156 118 L158 150 L130 150 L126 106 Z', f, OUT);
      s += path('M64 94 Q66 82 82 79 L118 79 Q134 82 136 94 L140 292 L60 292 Z', f, OUT);
      s += path('M86 79 L104 140 M114 79 L100 140', 'none', 'stroke="#fff" stroke-width="3"');
      return s;
    }
    s += path(sleeve(168, 0), f, OUT) + path(sleeve(168, 1), f, OUT);
    if (t === 'robe' || t === 'coat' || t === 'dress' || t === 'longcoat') {
      const hem = t === 'coat' ? 250 : t === 'dress' ? 240 : 292;
      const w = t === 'dress' ? 18 : 6;
      s += path(`M64 94 Q66 82 82 79 L118 79 Q134 82 136 94 L${136 + w} ${hem} L${64 - w} ${hem} Z`, f, OUT);
      if (t === 'coat' || t === 'longcoat') s += `<path d="M100 82 V${hem}" stroke="#000" stroke-width="1.2" opacity=".5"/>`;
      return s;
    }
    s += path(torso, f, OUT);
    if (t === 'shirt' || t === 'blouse') s += path('M88 79 L100 92 L112 79 L106 79 L100 86 L94 79 Z', '#fff', OUT);
    if (t === 'jacket') s += path('M88 79 L100 120 L112 79 Z', c2 || '#fff', OUT) + path('M100 120 V174', 'none', 'stroke="#000" stroke-width="1"');
    if (t === 'hoodie') s += path('M80 80 Q100 100 120 80 Q118 70 100 70 Q82 70 80 80 Z', f, OUT) + '<rect x="84" y="140" width="32" height="18" rx="4" fill="#000" opacity=".12"/>';
    if (t === 'tracksuit') s += path('M100 82 V174', 'none', 'stroke="#ddd" stroke-width="1.5"');
    if (t === 'blouse') s += `<ellipse cx="60" cy="98" rx="10" ry="9" fill="${f}" ${OUT}/><ellipse cx="140" cy="98" rx="10" ry="9" fill="${f}" ${OUT}/>`;
    if (t === 'sailor') s += path('M80 80 L100 112 L120 80 L132 92 L120 104 L100 120 L80 104 L68 92 Z', c2 || '#1c2b6b', OUT) + path('M95 110 L100 126 L105 110 Z', '#c0262d');
    return s;
  }
  function bottom(t, c, p, c2, sk) {
    const f = fill(c, p, c2);
    const legs = path('M79 170 L98 170 L97 292 L83 292 Z', sk) + path('M102 170 L121 170 L117 292 L103 292 Z', sk);
    if (t === 'none') return legs;
    if (t === 'pants' || t === 'jeans' || t === 'trackpants' || t === 'wide')
      return legs + path(t === 'wide' ? 'M70 168 L130 168 L136 290 L104 290 L100 200 L96 290 L64 290 Z' : 'M71 168 L129 168 L124 290 L103 290 L100 196 L97 290 L76 290 Z', f, OUT)
        + (t === 'jeans' ? '<path d="M80 176 Q90 182 99 176 M101 176 Q110 182 120 176" stroke="#d9a441" stroke-width="1.2" fill="none"/>' : '');
    if (t === 'shorts' || t === 'boardshorts') return legs + path(`M71 168 L129 168 L127 ${t === 'boardshorts' ? 228 : 214} L102 ${t === 'boardshorts' ? 228 : 214} L100 194 L98 ${t === 'boardshorts' ? 228 : 214} L73 ${t === 'boardshorts' ? 228 : 214} Z`, f, OUT);
    if (t === 'skirt' || t === 'kilt' || t === 'pleated') return legs + path('M71 166 L129 166 L140 236 L60 236 Z', f, OUT) + (t !== 'skirt' ? '<path d="M78 172 L72 234 M88 172 L86 234 M100 172 V234 M112 172 L114 234 M122 172 L128 234" stroke="#000" stroke-width="1" opacity=".35"/>' : '');
    if (t === 'longskirt') return legs + path('M71 166 L129 166 L146 290 L54 290 Z', f, OUT);
    if (t === 'fullskirt') return legs + path('M71 164 L129 164 Q160 230 164 290 L36 290 Q40 230 71 164 Z', f, OUT);
    if (t === 'flamenco') return legs + path('M72 164 L128 164 L132 230 Q160 250 164 290 L36 290 Q40 250 68 230 Z', f, OUT)
      + path('M40 266 Q60 254 80 266 Q100 254 120 266 Q140 254 160 266', 'none', 'stroke="#fff" stroke-width="3"');
    return legs;
  }
  function shoes(t, c) {
    if (t === 'barefoot' || !c) return '';
    if (t === 'boots') return `<path d="M80 262 L97 262 L97 296 L74 300 L76 290 Z" fill="${c}" ${OUT}/><path d="M103 262 L120 262 L126 300 L103 296 Z" fill="${c}" ${OUT}/>`;
    if (t === 'clogs') return `<ellipse cx="88" cy="297" rx="14" ry="7" fill="${c}" ${OUT}/><ellipse cx="112" cy="297" rx="14" ry="7" fill="${c}" ${OUT}/>`;
    if (t === 'sandals') return `<ellipse cx="89" cy="298" rx="11" ry="4" fill="${c}"/><ellipse cx="111" cy="298" rx="11" ry="4" fill="${c}"/><path d="M84 294 L92 294 M106 294 L114 294" stroke="${c}" stroke-width="3"/>`;
    if (t === 'socksandals') return `<rect x="81" y="270" width="16" height="24" fill="#fff" ${OUT}/><rect x="103" y="270" width="16" height="24" fill="#fff" ${OUT}/>` + shoes('sandals', c);
    if (t === 'kneesocks') return `<rect x="81" y="236" width="16" height="56" fill="${c}" ${OUT}/><rect x="103" y="236" width="16" height="56" fill="${c}" ${OUT}/>` + shoes('', '#3a2412');
    if (t === 'pompom') return `<ellipse cx="88" cy="297" rx="12" ry="6" fill="#a8121e" ${OUT}/><ellipse cx="112" cy="297" rx="12" ry="6" fill="#a8121e" ${OUT}/><circle cx="78" cy="295" r="5" fill="#111"/><circle cx="122" cy="295" r="5" fill="#111"/>`;
    if (t === 'pointy') return `<path d="M78 292 L98 292 L98 300 L70 300 Q70 294 78 292 Z" fill="${c}" ${OUT}/><path d="M102 292 L122 292 Q130 294 130 300 L102 300 Z" fill="${c}" ${OUT}/>`;
    return `<ellipse cx="88" cy="297" rx="12" ry="6" fill="${c}" ${OUT}/><ellipse cx="112" cy="297" rx="12" ry="6" fill="${c}" ${OUT}/>`;
  }
  function headwear(t, c, c2) {
    const f = c || '#333', a = c2 || '#fff';
    switch (t) {
      case 'beret': return `<ellipse cx="96" cy="28" rx="28" ry="10" fill="${f}" ${OUT} transform="rotate(-10 96 28)"/><circle cx="98" cy="17" r="3" fill="${f}"/>`;
      case 'ushanka': return path('M74 36 Q74 10 100 10 Q126 10 126 36 Z', f, OUT) + `<rect x="70" y="32" width="12" height="30" rx="5" fill="${f}" ${OUT}/><rect x="118" y="32" width="12" height="30" rx="5" fill="${f}" ${OUT}/><rect x="78" y="26" width="44" height="12" rx="6" fill="${a}" ${OUT}/>`;
      case 'sombrero': return `<ellipse cx="100" cy="32" rx="66" ry="11" fill="${f}" ${OUT}/>` + path('M82 32 Q84 2 100 2 Q116 2 118 32 Z', f, OUT) + `<rect x="83" y="24" width="34" height="6" fill="${a}"/>`;
      case 'fez': return path('M85 32 L115 32 L111 10 L89 10 Z', f || '#b3121f', OUT) + `<path d="M100 10 Q112 14 112 30" stroke="#111" stroke-width="2" fill="none"/>`;
      case 'kippah': return `<ellipse cx="100" cy="25" rx="13" ry="5" fill="${f}" ${OUT}/>`;
      case 'blackhat': return `<ellipse cx="100" cy="31" rx="36" ry="7" fill="#111"/><rect x="80" y="6" width="40" height="26" rx="5" fill="#111"/><rect x="80" y="24" width="40" height="5" fill="#333"/>`;
      case 'turban': return `<ellipse cx="100" cy="27" rx="27" ry="15" fill="${f}" ${OUT}/>` + path('M76 30 Q100 12 124 28 M78 22 Q100 8 122 22', 'none', 'stroke="#000" stroke-width="1" opacity=".3"');
      case 'ghutra': return path('M72 40 Q72 14 100 14 Q128 14 128 40 L134 102 L118 102 L119 48 Q100 36 81 48 L82 102 L66 102 Z', fill(f, c2 ? 'check' : '', c2), OUT) + `<ellipse cx="100" cy="22" rx="25" ry="5" fill="none" stroke="#111" stroke-width="3"/>`;
      case 'kokoshnik': return path('M74 38 Q72 0 100 -2 Q128 0 126 38 Z', f, OUT) + path('M78 36 Q78 6 100 4 Q122 6 122 36', 'none', `stroke="${a}" stroke-width="3"`) + [84, 92, 100, 108, 116].map(x => `<circle cx="${x}" cy="30" r="2" fill="#fff"/>`).join('');
      case 'wreath': return [76, 86, 96, 106, 116, 124].map((x, i) => `<circle cx="${x}" cy="${26 - (i > 0 && i < 5 ? 5 : 0)}" r="6" fill="${['#e0242b', '#ffd23f', '#2b6fd6', '#e0242b', '#f08ad0', '#ffd23f'][i]}" ${OUT}/>`).join('') + `<path d="M124 30 L132 110 M126 30 L140 104 M122 30 L126 116" stroke="#2b6fd6" stroke-width="3"/><path d="M125 30 L136 112" stroke="#e0242b" stroke-width="3"/>`;
      case 'conical': return path('M56 36 L100 2 L144 36 Q100 42 56 36 Z', f || '#e8cf8a', OUT) + '<path d="M80 36 L82 66 M120 36 L118 66" stroke="#555" stroke-width="1"/>';
      case 'cap': return path('M77 36 Q77 16 100 16 Q123 16 123 36 Z', f, OUT) + `<ellipse cx="120" cy="35" rx="18" ry="4.5" fill="${a === '#fff' ? f : a}" ${OUT}/>`;
      case 'flatcap': return path('M75 36 Q80 18 104 18 Q126 20 126 34 Z', f, OUT) + `<ellipse cx="102" cy="36" rx="27" ry="4.5" fill="${f}" ${OUT}/>`;
      case 'hardhat': return path('M76 34 Q76 10 100 10 Q124 10 124 34 Z', f, OUT) + `<ellipse cx="100" cy="35" rx="30" ry="5" fill="${f}" ${OUT}/><rect x="97" y="10" width="6" height="24" fill="#000" opacity=".12"/>`;
      case 'tubeteika': return path('M80 32 L81 16 Q100 10 119 16 L120 32 Z', fill(f, 'gold', a), OUT);
      case 'bowler': return `<ellipse cx="100" cy="32" rx="30" ry="5" fill="${f}" ${OUT}/>` + path('M80 32 Q80 8 100 8 Q120 8 120 32 Z', f, OUT);
      case 'cowboy': return path('M58 30 Q70 40 100 38 Q130 40 142 30 Q136 36 100 34 Q64 36 58 30 Z', f, OUT) + path('M82 34 L84 10 Q92 16 100 12 Q108 16 116 10 L118 34 Z', f, OUT) + `<rect x="83" y="27" width="34" height="5" fill="${a}"/>`;
      case 'headscarf': return path('M74 50 Q72 16 100 16 Q128 16 126 50 Q122 70 112 76 L100 82 L88 76 Q78 70 74 50 Z M80 48 Q82 30 100 30 Q118 30 120 48 Q116 72 100 74 Q84 72 80 48 Z', fill(f, c2 ? 'floral' : '', c2), `fill-rule="evenodd" ${OUT}`);
      case 'strawhat': return `<ellipse cx="100" cy="32" rx="44" ry="8" fill="${f}" ${OUT}/>` + path('M82 32 Q82 12 100 12 Q118 12 118 32 Z', f, OUT) + `<rect x="82" y="25" width="36" height="5" fill="${a}"/>`;
      case 'beanie': return path('M76 38 Q76 12 100 12 Q124 12 124 38 Z', fill(f, c2 ? 'knit' : '', c2), OUT) + `<rect x="75" y="32" width="50" height="8" rx="3" fill="${f}" ${OUT}/><circle cx="100" cy="10" r="6" fill="${a}" ${OUT}/>`;
      case 'papakha': return `<rect x="76" y="2" width="48" height="34" rx="8" fill="${f}" ${OUT}/>` + [82, 92, 102, 112].map(x => `<path d="M${x} 6 q4 6 0 12 q-4 6 0 12" stroke="#000" stroke-width="1.2" fill="none" opacity=".35"/>`).join('');
      case 'gele': return path('M70 36 Q60 4 92 0 Q100 14 108 0 Q140 4 130 36 Q100 26 70 36 Z', fill(f, c2 ? 'gold' : '', c2), OUT) + path('M70 36 Q100 22 130 36 Q100 44 70 36 Z', f, OUT);
      case 'alpine': return `<ellipse cx="100" cy="30" rx="30" ry="5" fill="${f}" ${OUT}/>` + path('M84 30 Q86 12 100 12 Q114 12 116 30 Z', f, OUT) + '<path d="M114 22 Q126 4 120 -2" stroke="#ddd" stroke-width="3" fill="none"/>';
      case 'chullo': return path('M75 42 Q74 12 100 12 Q126 12 125 42 L126 66 L118 66 L118 42 L82 42 L82 66 L74 66 Z', fill(f, 'knit', a), OUT) + `<circle cx="100" cy="10" r="5" fill="${a}"/><path d="M78 66 L78 76 M122 66 L122 76" stroke="${a}" stroke-width="3"/>`;
      case 'bonnet': return path('M74 52 Q70 16 100 16 Q130 16 126 52 L134 44 Q132 34 126 30 L130 20 Q118 8 100 8 Q82 8 70 20 L74 30 Q68 34 66 44 Z', '#fff', OUT);
      case 'kalpak': return path('M78 34 L82 4 Q100 -2 118 4 L122 34 Z', f, OUT) + path('M74 34 Q100 26 126 34 L124 40 Q100 34 76 40 Z', a, OUT);
      case 'mountie': return `<ellipse cx="100" cy="31" rx="38" ry="6" fill="${f}" ${OUT}/>` + path('M84 31 L88 8 L96 14 L100 6 L104 14 L112 8 L116 31 Z', f, OUT) + `<rect x="84" y="25" width="32" height="4" fill="#5a3a1a"/>`;
      case 'bowlerhat': return `<ellipse cx="100" cy="24" rx="20" ry="4" fill="${f}" ${OUT}/>` + path('M88 24 Q88 6 100 6 Q112 6 112 24 Z', f, OUT);
      case 'hijab': return path('M72 54 Q70 14 100 14 Q130 14 128 54 L136 100 L64 100 Z M80 50 Q82 30 100 30 Q118 30 120 50 Q116 72 100 74 Q84 72 80 50 Z', f, `fill-rule="evenodd" ${OUT}`);
      case 'bucket': return path('M78 34 L82 14 Q100 10 118 14 L122 34 Z', f, OUT) + path('M70 38 Q100 30 130 38 L126 32 Q100 26 74 32 Z', f, OUT);
      case 'helmet': return path('M74 40 Q72 8 100 8 Q128 8 126 40 Z', f, OUT) + `<rect x="80" y="24" width="40" height="8" rx="3" fill="#bfe3ff" ${OUT}/>`;
      case 'flower': return `<circle cx="78" cy="30" r="8" fill="${f}" ${OUT}/><circle cx="78" cy="30" r="3" fill="#ffd23f"/>`;
      case 'tophat': return `<ellipse cx="100" cy="30" rx="30" ry="5" fill="${f}"/><rect x="83" y="0" width="34" height="30" fill="${f}"/>`;
      default: return '';
    }
  }
  function extra(t, c, c2, y) {
    const f = c || '#333';
    switch (t) {
      case 'belt': return `<rect x="70" y="164" width="60" height="9" fill="${f}" ${OUT}/>`;
      case 'sash': return path('M68 100 L80 94 L132 164 L118 172 Z', f, OUT);
      case 'obi': return `<rect x="66" y="138" width="68" height="26" fill="${fill(f, c2 ? 'gold' : '', c2)}" ${OUT}/><rect x="94" y="142" width="12" height="18" fill="${c2 || '#fff'}"/>`;
      case 'apron': return path('M80 172 L120 172 L124 250 L76 250 Z', fill(f, c2 ? 'embroid' : '', c2), OUT);
      case 'vest': return path('M70 92 Q72 84 84 80 L92 150 L72 174 Z', fill(f, c2 ? 'embroid' : '', c2), OUT) + path('M130 92 Q128 84 116 80 L108 150 L128 174 Z', fill(f, c2 ? 'embroid' : '', c2), OUT);
      case 'bodice': return path('M76 120 L124 120 L128 172 L72 172 Z', f, OUT) + '<path d="M90 124 L110 140 M110 124 L90 140 M90 140 L110 156 M110 140 L90 156" stroke="#fff" stroke-width="1.5"/>';
      case 'tie': return path('M96 82 L104 82 L102 90 L106 132 L100 140 L94 132 L98 90 Z', f, OUT);
      case 'bowtie': return path('M90 80 L100 84 L110 80 L110 90 L100 86 L90 90 Z', f, OUT);
      case 'scarf': return `<rect x="82" y="74" width="36" height="12" rx="6" fill="${f}" ${OUT}/>` + path('M108 82 L116 82 L120 130 L110 130 Z', f, OUT);
      case 'beads': return [80, 86, 92, 98, 104, 110, 116].map((x, i) => `<circle cx="${x}" cy="${86 + Math.abs(i - 3) * -2 + 6}" r="3.6" fill="${['#e0242b', '#ffd23f', '#2b6fd6', '#fff', '#2b6fd6', '#ffd23f', '#e0242b'][i]}" ${OUT}/>`).join('')
        + [78, 88, 100, 112, 122].map((x, i) => `<circle cx="${x}" cy="${102 - Math.abs(i - 2) * 3}" r="3.6" fill="${['#2f8f3a', '#e0242b', '#ffd23f', '#e0242b', '#2f8f3a'][i]}" ${OUT}/>`).join('');
      case 'suspenders': return `<path d="M84 82 L88 170 M116 82 L112 170" stroke="${f}" stroke-width="6"/><rect x="84" y="112" width="32" height="6" fill="${f}"/>`;
      case 'sporran': return `<path d="M92 176 L108 176 L110 200 Q100 208 90 200 Z" fill="${f}" ${OUT}/><circle cx="100" cy="192" r="3" fill="#fff"/>`;
      case 'shawl': return path('M62 92 Q100 120 138 92 L142 150 Q100 170 58 150 Z', fill(f, c2 ? 'gold' : '', c2), OUT);
      case 'drape': return path('M128 84 L70 174 L84 174 L136 100 Z', fill(f, c2 ? 'gold' : '', c2), OUT);
      case 'poncho': return path('M60 92 Q64 80 84 78 L116 78 Q136 80 140 92 L148 196 L100 214 L52 196 Z', fill(f, 'hstripe', c2 || '#ffd23f'), OUT);
      case 'stripes3': return '<path d="M58 100 L52 166 M62 100 L56 166 M142 100 L148 166 M138 100 L144 166 M75 174 L79 288 M79 174 L83 288 M125 174 L121 288 M121 174 L117 288" stroke="#fff" stroke-width="1.6"/>';
      case 'gazyri': return [100, 110, 120, 130].map(y => `<rect x="74" y="${y}" width="16" height="6" fill="${f}" ${OUT}/><rect x="110" y="${y}" width="16" height="6" fill="${f}" ${OUT}/>`).join('');
      case 'hem': return `<rect x="${y ? 56 : 58}" y="${y || 270}" width="${y ? 88 : 84}" height="12" fill="${fill(f, 'gold', c2 || '#ffd23f')}"/>`;
      case 'brooch': return `<circle cx="100" cy="92" r="6" fill="#d8d8d8" ${OUT}/><circle cx="100" cy="92" r="2.5" fill="#999"/>`;
      case 'overalls': return path('M78 110 L122 110 L124 174 L76 174 Z', f, OUT) + `<path d="M82 110 L80 82 M118 110 L120 82" stroke="${f}" stroke-width="7"/><rect x="90" y="122" width="20" height="14" fill="#000" opacity=".15"/>`;
      case 'reflective': return `<rect x="70" y="130" width="60" height="7" fill="#e6f24a"/><rect x="70" y="150" width="60" height="7" fill="#e6f24a"/>`;
      case 'number': return `<text x="100" y="140" font-size="28" font-weight="800" text-anchor="middle" fill="${f}" font-family="Arial">${c2 || '10'}</text>`;
      case 'collar': return path('M86 79 L100 96 L114 79', 'none', `stroke="${f}" stroke-width="5"`);
      case 'chest': return `<rect x="70" y="${c2 === 'low' ? 140 : 110}" width="60" height="${c2 === 'low' ? 14 : 30}" fill="${f}" opacity=".9"/>`;
      case 'cloak': return path('M56 96 Q64 78 100 76 Q136 78 144 96 L150 250 L50 250 Z', fill(f, 'hstripe', c2 || '#fff'), OUT);
      case 'trench': return path('M64 94 Q66 82 82 79 L118 79 Q134 82 136 94 L142 250 L58 250 Z', f, OUT) + `<path d="M100 82 V250" stroke="#000" opacity=".3"/><rect x="66" y="150" width="68" height="7" fill="${f}" ${OUT}/>`;
      case 'puffer': return path('M62 92 Q64 78 100 76 Q136 78 138 92 L142 c2 L58 c2 Z'.replace(/c2/g, c2 || 180), f, OUT) + [100, 120, 140, 160].map(y => `<path d="M62 ${y} H138" stroke="#000" opacity=".2"/>`).join('');
      default: return '';
    }
  }
  function hold(t, c) {
    switch (t) {
      case 'baguette': return '<g transform="rotate(-28 60 150)"><rect x="18" y="144" width="84" height="13" rx="6.5" fill="#d9a050" stroke="#8a5a20" stroke-width="1.4"/><path d="M32 146 l6 9 M48 146 l6 9 M64 146 l6 9 M80 146 l6 9" stroke="#8a5a20" stroke-width="1.6"/></g>';
      case 'fan': return path('M146 178 L118 140 Q146 120 172 142 Z', c || '#c0262d', OUT) + '<path d="M146 178 L126 136 M146 178 L140 128 M146 178 L156 128 M146 178 L168 136" stroke="#fff" stroke-width="1"/>';
      case 'umbrella': return '<path d="M150 176 V296 Q150 302 144 302" stroke="#111" stroke-width="3" fill="none"/><path d="M146 180 L150 160 L154 180 L152 290 L148 290 Z" fill="#111"/>';
      case 'seeds': return path('M140 168 L160 168 L150 196 Z', '#f3f0e4', OUT) + '<circle cx="146" cy="172" r="1.5" fill="#111"/><circle cx="152" cy="174" r="1.5" fill="#111"/><circle cx="156" cy="170" r="1.5" fill="#111"/>';
      case 'phone': return '<rect x="140" y="160" width="12" height="20" rx="2" fill="#222"/><rect x="142" y="162" width="8" height="14" fill="#7fb8ff"/>';
      case 'coffee': return '<path d="M138 160 L154 160 L152 184 L140 184 Z" fill="#fff" stroke="#555" stroke-width="1.2"/><rect x="137" y="157" width="18" height="5" rx="2" fill="#6b3e1f"/><rect x="139" y="168" width="14" height="6" fill="#6b3e1f"/>';
      case 'briefcase': return '<rect x="132" y="184" width="30" height="24" rx="3" fill="#5a3a1a" stroke="#2c1c0c" stroke-width="1.4"/><path d="M142 184 V178 H152 V184" stroke="#2c1c0c" stroke-width="2.5" fill="none"/>';
      case 'wrench': return '<path d="M146 174 L162 130" stroke="#8a8f96" stroke-width="5" stroke-linecap="round"/><circle cx="163" cy="127" r="6" fill="none" stroke="#8a8f96" stroke-width="4"/>';
      case 'bag': return `<path d="M134 186 L160 186 L162 218 L132 218 Z" fill="${c || '#e8d7b0'}" stroke="#555" stroke-width="1.2"/><path d="M140 186 Q147 168 154 186" stroke="#555" stroke-width="2" fill="none"/>`;
      case 'mate': return '<ellipse cx="147" cy="178" rx="9" ry="10" fill="#7a4a1c" stroke="#3a2412" stroke-width="1.2"/><path d="M150 170 L158 146" stroke="#c9c9c9" stroke-width="2.5"/>';
      case 'ball': return '<circle cx="146" cy="290" r="12" fill="#fff" stroke="#111" stroke-width="1.4"/><path d="M146 284 l5 4 -2 6 h-6 l-2 -6z" fill="#111"/>';
      case 'sword': return '';
      case 'stick': return '<path d="M150 150 L150 300" stroke="#7a4a1c" stroke-width="4"/>';
      case 'basket': return '<path d="M134 176 L160 176 L156 198 L138 198 Z" fill="#c8964a" stroke="#7a4a1c" stroke-width="1.4"/><circle cx="142" cy="174" r="4" fill="#e0242b"/><circle cx="151" cy="173" r="4" fill="#ffd23f"/>';
      case 'board': return '<ellipse cx="160" cy="200" rx="10" ry="80" fill="#2bb5d6" stroke="#145a6b" stroke-width="1.4"/>';
      case 'flowers': return '<path d="M146 176 L140 150 M146 176 L150 148 M146 176 L158 152" stroke="#2f8f3a" stroke-width="2"/><circle cx="140" cy="148" r="5" fill="#e0242b"/><circle cx="150" cy="145" r="5" fill="#ffd23f"/><circle cx="158" cy="150" r="5" fill="#f08ad0"/>';
      default: return '';
    }
  }
  return o => {
    defs = ''; uid = Math.floor(Math.random() * 1e6);
    const sk = SKIN[o.skin] || o.skin || SKIN.fair;
    const [hs, hc] = o.hair || ['short', '#3a2412'];
    const [tt, tc, tp, tc2] = o.top || ['tee', '#fff'];
    const [bt, bc, bp, bc2] = o.bottom || [tt === 'dress' ? 'none' : 'pants', '#333'];
    const [st, sc] = o.shoes || ['', '#222'];
    let body = '';
    body += (o.extra || []).filter(e => e[0] === 'cloak').map(e => extra(...e)).join('');
    body += hairBack(hs, hc);
    // одежда «до пят» рисуется поверх ног
    const longTop = ['robe', 'kimono', 'longcoat'].includes(tt);
    body += bottom(longTop ? 'none' : bt, bc, bp, bc2, sk);
    body += shoes(st, sc);
    body += `<rect x="93" y="66" width="14" height="18" fill="${sk}"/>`;
    body += top(tt, tc, tp, tc2, sk);
    body += (o.extra || []).filter(e => e[0] !== 'cloak' && e[0] !== 'drape').map(e => extra(...e)).join('');
    body += (o.extra || []).filter(e => e[0] === 'drape').map(e => extra(...e)).join('');
    body += `<circle cx="57" cy="176" r="7.5" fill="${sk}"/><circle cx="143" cy="176" r="7.5" fill="${sk}"/>`;
    body += `<circle cx="100" cy="48" r="23" fill="${sk}"/>`;
    body += face(o);
    body += hairFront(hs, hc);
    if (o.head) body += headwear(...o.head);
    if (o.hold) body += hold(...o.hold);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 -8 160 316" width="320" height="632"><defs>${defs}</defs><rect x="20" y="-8" width="160" height="316" fill="#f4f8ea"/><ellipse cx="100" cy="300" rx="56" ry="6" fill="#000" opacity=".08"/>${body}</svg>`;
  };
})();
