// Vlastní pixelové textury 8 × 8 kreslené v kódu (žádné cizí obrázky). V CSS jako proměnné --t-<druh>.

const sum = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const zrno = (barvy, s) => (x, y) => barvy[Math.floor(sum(x, y, s) * barvy.length)];
const ram = (svetla, tmava, vnitrek) => (x, y) => (x === 7 || y === 7 ? tmava : x === 0 || y === 0 ? svetla : vnitrek(x, y));

const hlina = zrno(['#8a5a3a', '#7d5033', '#966542', '#8a5a3a'], 3);
const snih = zrno(['#f4faff', '#e6f1fb', '#ffffff'], 5);
const prkna = (x, y) => (y % 4 === 3 ? '#8b5f2f' : (x === (y < 4 ? 5 : 2)) ? '#a87639' : zrno(['#c9944f', '#c08b47', '#d19d59'], 7)(x, y));
const vlna = (a, b, c, s) => ram(a, c, zrno([b, b, a], s));

const kamen = zrno(['#8e959f', '#858c96', '#99a0aa', '#7d848e'], 6);
const RUDA = ['........', '.aa..b..', '.ab.....', '.....aa.', '..b..ab.', '.aa.....', '.ab..a..', '........'];
const ruda = (a, b, podklad = kamen) => (x, y) => ({ a, b }[RUDA[y][x]] || podklad(x, y));

export const TEXTURY = {
  uhli: ruda('#2a2d38', '#454a5a'),
  zelezo: ruda('#e8b796', '#c98d68'),
  zlataruda: ruda('#ffd84a', '#e0a418'),
  krystalruda: ruda('#c79bff', '#8f55e8'),
  hvezdna: ruda('#8ff5ff', '#fff6a8', zrno(['#2b2547', '#231e3c', '#352d57'], 23)),
  hlina,
  trava: (x, y) => (y < 2 + (sum(x, 0, 11) > 0.5 ? 1 : 0) ? zrno(['#58b947', '#4aa53b', '#6bcb57'], 9)(x, y) : hlina(x, y)),
  snih: (x, y) => (y < 3 + (sum(x, 0, 12) > 0.5 ? 1 : 0) ? snih(x, y) : hlina(x, y)),
  pisek: zrno(['#eed592', '#e6ca82', '#f5dfa3', '#eed592'], 4),
  kamen: ram('#a9afb8', '#6b717c', zrno(['#8e959f', '#858c96', '#99a0aa'], 6)),
  prkna,
  kmen: (x, y) => (x === 0 || x === 7 ? '#4d331d' : [2, 5].includes(x) && sum(x, y, 8) > 0.25 ? '#5d3f25' : '#76512f'),
  listi: zrno(['#2f8f3a', '#38a345', '#277a31', '#44b552'], 10),
  strecha: (x, y) => (y % 4 === 3 ? '#8c2f24' : (x + (y < 4 ? 0 : 2)) % 4 === 3 ? '#a63b2d' : '#cf5340'),
  cihla: (x, y) => (y % 4 === 3 || (x + (y < 4 ? 0 : 4)) % 8 === 7 ? '#d8c3b4' : zrno(['#b5523f', '#a94a38', '#c05c48'], 13)(x, y)),
  sklo: (x, y) => (x === 0 || y === 0 || x === 7 || y === 7 ? '#5f7f95' : x + y === 6 || x + y === 5 ? '#ffffff' : '#a5def5'),
  dvere: (x, y) => (x === 0 || x === 7 ? '#4a2c14' : x === 6 && y === 4 ? '#ffd34d' : x === 3 ? '#5d3a1c' : '#7a4c25'),
  voda: (x, y) => ((x + (y >> 1) * 3) % 8 < 3 && y % 3 === 0 ? '#8fd0ff' : zrno(['#2f80e0', '#2976d3', '#3a8bea'], 14)(x, y)),
  bila: vlna('#ffffff', '#eef1f6', '#c3cad6', 15),
  cervena: vlna('#f2665c', '#dc4338', '#9d2a22', 16),
  oranzova: vlna('#ffb45a', '#f7963a', '#c26a1c', 17),
  tmava: vlna('#4a4f66', '#343950', '#1c2033', 18),
  lampa: ram('#fff6c9', '#c98a1b', (x, y) => (x > 1 && x < 6 && y > 1 && y < 6 ? '#fffbe0' : '#ffd75e')),
  zlato: ram('#fff2a8', '#c48a0c', zrno(['#ffd43b', '#f8c51f', '#ffdf62'], 19)),
  krystal: (x, y) => { const d = Math.abs(x - 3.5) + Math.abs(y - 3.5); return d < 2 ? '#f6e9ff' : d < 4 ? '#c79bff' : d < 6 ? '#8f55e8' : '#6a34bd'; },
  // průhledné vrstvy
  sum: (x, y) => { const h = sum(x, y, 21); return h > 0.72 ? 'rgba(255,255,255,.10)' : h < 0.28 ? 'rgba(0,0,0,.10)' : null; },
};

function doObrazku(sirka, vyska, pixel) {
  const c = document.createElement('canvas');
  c.width = sirka; c.height = vyska;
  const g = c.getContext('2d');
  for (let y = 0; y < vyska; y++) for (let x = 0; x < sirka; x++) { const b = pixel(x, y); if (b) { g.fillStyle = b; g.fillRect(x, y, 1, 1); } }
  return c.toDataURL();
}

const MRAKY = ['................................', '....####........................', '..########..............####....', '.##########..........########...', '................................', '..............######............', '............##########..........', '................................'];
const HVEZDY = [[3, 2], [17, 5], [26, 1], [9, 11], [30, 13], [20, 18], [5, 21], [14, 27], [27, 25]];

/** Zapíše textury do CSS proměnných. Bez canvasu appka běží dál, jen bez textur. */
export function pripravTextury(cil = document.documentElement) {
  try {
    const nastav = (n, url) => cil.style.setProperty(`--t-${n}`, `url(${url})`);
    for (const [n, f] of Object.entries(TEXTURY)) nastav(n, doObrazku(8, 8, f));
    nastav('mraky', doObrazku(32, 8, (x, y) => (MRAKY[y][x] === '#' ? '#ffffff' : null)));
    nastav('hvezdy', doObrazku(32, 32, (x, y) => (HVEZDY.some(([a, b]) => a === x && b === y) ? 'rgba(255,255,255,.55)' : null)));
    for (let st = 1; st <= 4; st++) nastav(`prask${st}`, doObrazku(16, 16, (x, y) => (PRASKLINY.some(([a, b, i]) => a === x && b === y && i < st * 2 + 1) ? 'rgba(10,8,20,.75)' : null)));
  } catch {}
}

// Praskliny 16 × 16: pevné lomené čáry od středu, s každým stupněm delší.
const PRASKLINY = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1]].flatMap(([dx, dy], c) => {
  let x = 8, y = 8; const b = [];
  for (let i = 0; i < 9; i++) { b.push([x, y, i]); const h = sum(i, c, 31); x += dx || (h > 0.66 ? 1 : h < 0.33 ? -1 : 0); y += dy || (h > 0.66 ? 1 : h < 0.33 ? -1 : 0); }
  return b;
});

const mezipamet = new Map();
/** Emoji převedené na pixelový obrázek (n × n); když to nejde, vrátí samotné emoji. */
export function pixelEmoji(e, n = 22) {
  if (mezipamet.has(e)) return mezipamet.get(e);
  let html = e;
  try {
    const V = 176;
    const velky = document.createElement('canvas'); velky.width = velky.height = V;
    const g = velky.getContext('2d', { willReadFrequently: true });
    g.font = `${V * 0.78}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1f2547';
    g.fillText(e, V / 2, V * 0.54);
    const maly = document.createElement('canvas'); maly.width = maly.height = n;
    const m = maly.getContext('2d', { willReadFrequently: true });
    const zdroj = g.getImageData(0, 0, V, V).data;
    const d = V / n;
    let neco = false;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let r = 0, z = 0, b = 0, a = 0, k = 0;
      for (let yy = Math.floor(y * d); yy < (y + 1) * d; yy += 2) for (let xx = Math.floor(x * d); xx < (x + 1) * d; xx += 2) {
        const i = (yy * V + xx) * 4, w = zdroj[i + 3];
        r += zdroj[i] * w; z += zdroj[i + 1] * w; b += zdroj[i + 2] * w; a += w; k++;
      }
      if (a / k < 110) continue;
      neco = true;
      m.fillStyle = `rgb(${Math.round(r / a)},${Math.round(z / a)},${Math.round(b / a)})`;
      m.fillRect(x, y, 1, 1);
    }
    if (neco) html = `<img class="pix" src="${maly.toDataURL()}" alt="" draggable="false">`;
  } catch {}
  mezipamet.set(e, html);
  return html;
}

// ───────── hrdina a krumpáč ─────────

const KRUMPAC = ['..aaaa...', '.abbba...', '....hab..', '...h.ab..', '..h..ab..', '.h...ab..', 'h.....a..'];
export function krumpac({ barva, tmava }) {
  return `<svg class="krumpac" viewBox="0 0 9 7" shape-rendering="crispEdges" aria-hidden="true">${KRUMPAC.map((r, y) => [...r].map((z, x) => (z === '.' ? ''
    : `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${{ a: tmava, b: barva, h: '#80531f' }[z]}"/>`)).join('')).join('')}</svg>`;
}
/** Hrdina = avatar dítěte na kostičkovém těle s krumpáčem podle zkušenosti. */
export function hrdina(avatar, nastroj, trida = '') {
  const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  return `<span class="hrdina ${trida}" aria-hidden="true"><svg viewBox="0 0 12 10" shape-rendering="crispEdges">
    ${r(3, 0, 6, 6, '#2f7fd6')}${r(3, 4, 6, 1, '#1d4f8a')}${r(5, 4, 2, 1, '#ffd43b')}${r(1, 0, 2, 5, '#3f92ea')}${r(1, 5, 2, 1, '#f3c9a0')}${r(9, 0, 2, 3, '#3f92ea')}${r(9, 3, 2, 1, '#f3c9a0')}
    <g class="noha-l">${r(3, 6, 3, 3, '#3a4160')}${r(3, 9, 3, 1, '#1d1f2b')}</g><g class="noha-p">${r(6, 6, 3, 3, '#323854')}${r(6, 9, 3, 1, '#1d1f2b')}</g></svg>
    <span class="hlava">${pixelEmoji(avatar)}</span>${nastroj ? krumpac(nastroj) : ''}</span>`;
}
