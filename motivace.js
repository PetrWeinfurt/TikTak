// Motivace: „Můj svět“ (za hvězdičky kostky, z kostek stavby) a odměny od rodičů. Čistá logika bez DOM.
// Kostky a hvězdičky jsou oddělené: vybraná odměna ubere hvězdičky, ale postavený svět nikdy nezmizí.

/** Písmeno v plánu → druh kostky (textura v textury.js). */
export const DRUHY = {
  L: 'listi', K: 'kmen', P: 'prkna', S: 'strecha', W: 'sklo', D: 'dvere', C: 'kamen', V: 'voda', Z: 'cihla',
  B: 'bila', R: 'cervena', M: 'oranzova', F: 'tmava', O: 'lampa', G: 'zlato', X: 'krystal', Y: 'pisek', T: 'trava', H: 'hlina', N: 'snih',
};

/** Prostředí se střídají: po postavení všech plánů začne nový kraj. */
export const KRAJE = [
  { id: 'louka', nazev: 'Louka', zem: 'trava' },
  { id: 'zima', nazev: 'Zimní kraj', zem: 'snih' },
  { id: 'poust', nazev: 'Poušť', zem: 'pisek' },
  { id: 'noc', nazev: 'Noční louka', zem: 'trava' },
];

// Do každé hotové stavby se nastěhuje obyvatel. Od nejmenší po největší – první stavba je hotová za jeden až dva večery.
export const PLANY = [
  { id: 'strom', nazev: 'Stromek', obyvatel: '🐿️', radky: ['..L..', '.LLL.', 'LLLLL', '..K..', '..K..'] },
  { id: 'studna', nazev: 'Studna', obyvatel: '🐸', radky: ['SSSSS', 'P...P', 'P...P', 'CVVVC', 'CCCCC'] },
  { id: 'domek', nazev: 'Domek', obyvatel: '🐶', radky: ['....S....', '...SSS...', '..SSSSS..', '.SSSSSSS.', '..PPPPP..', '..PWPDP..', '..PPPDP..'] },
  { id: 'most', nazev: 'Most', obyvatel: '🦆', radky: ['O.........O', 'PP.......PP', 'PPPPPPPPPPP', 'C..C...C..C', 'CVVCVVVCVVC'] },
  { id: 'raketa', nazev: 'Raketa', obyvatel: '🤖', radky: ['....R....', '...RRR...', '...BBB...', '...BWB...', '...BBB...', '...BWB...', '..RBBBR..', '.RRBBBRR.', '.R.OGO.R.', '....O....'] },
  { id: 'lodka', nazev: 'Plachetnice', obyvatel: '🦀', radky: ['....P......', '....PBB....', '....PBBB...', '....PRRRR..', '....P......', '.PPPPPPPPP.', '..PPPPPPP..', 'VVVVVVVVVVV'] },
  { id: 'kocka', nazev: 'Kočka', obyvatel: '🐭', radky: ['M...M........', 'MMMMM.......M', 'MFMFM.......M', 'MMRMM......MM', '.MMMMMMMMMMM.', '..MMBBBBBMM..', '..M.M...M.M..', '..B.B...B.B..'] },
  { id: 'majak', nazev: 'Maják', obyvatel: '🦉', radky: ['...R...', '..RRR..', '..WOW..', '.CCCCC.', '..BBB..', '..RRR..', '..BWB..', '..RRR..', '.BBBBB.', '.RRDRR.', 'YYYDYYY'] },
  { id: 'skola', nazev: 'Škola', obyvatel: '🐢', radky: ['.....G.....', '....SSS....', '...SSSSS...', 'SSSSSSSSSSS', 'ZZZZZZZZZZZ', 'ZWZWZZZWZWZ', 'ZZZZZDZZZZZ', 'ZWZWZDZWZWZ'] },
  { id: 'hrad', nazev: 'Hrad', obyvatel: '🐲', radky: ['R.........R', 'C.C..X..C.C', 'CCC.CGC.CCC', 'CWC.CCC.CWC', 'CCCCCWCCCCC', 'CCCCCCCCCCC', 'CWCCDDDCCWC', 'CCCCDDDCCCC'] },
];

export const NA_ZACATEK = 3; // pár kostek do začátku, ať si dítě stavění hned vyzkouší

export const plan = (id) => PLANY.find((p) => p.id === id) || null;

/** Kostky plánu v pořadí pokládání: odspodu nahoru, zleva doprava. */
export function kostkyPlanu(p) {
  const k = [];
  for (let y = p.radky.length - 1; y >= 0; y--) {
    for (let x = 0; x < p.radky[y].length; x++) if (p.radky[y][x] !== '.') k.push({ x, y, druh: DRUHY[p.radky[y][x]] });
  }
  return k;
}

export function novySvet(kostky = NA_ZACATEK, xp = 0) {
  return { kostky, xp, parcela: PRAZDNA_PARCELA, kolo: 0, stavba: PLANY[0].id, polozeno: [], hotove: [] };
}

export const krajSveta = (svet) => KRAJE[svet.kolo % KRAJE.length];

/** Doplní chybějící nebo poškozený svět. Kdo má hvězdičky z první verze, dostane za ně kostky. */
export function opravSvet(s, hvezdy = 0) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return novySvet(NA_ZACATEK + hvezdy, hvezdy);
  const cele = (x) => (Number.isInteger(x) && x >= 0 ? x : 0);
  const stavba = plan(s.stavba) ? s.stavba : null;
  const pocet = stavba ? kostkyPlanu(plan(stavba)).length : 0;
  return {
    kostky: cele(s.kostky),
    kolo: cele(s.kolo),
    xp: cele(s.xp),
    parcela: typeof s.parcela === 'string' && s.parcela.length === PRAZDNA_PARCELA.length ? s.parcela.replace(/[^.THPKLCYZSDWVBRMFNOGX]/g, '.') : PRAZDNA_PARCELA,
    stavba,
    polozeno: Array.isArray(s.polozeno) ? [...new Set(s.polozeno.filter((i) => Number.isInteger(i) && i >= 0 && i < pocet))] : [],
    hotove: Array.isArray(s.hotove) ? s.hotove.filter((h) => h && plan(h.id)).map((h) => ({ id: h.id, kolo: cele(h.kolo) })) : [],
  };
}

/** Kostky za rutinu = hvězdičky; aspoň jedna, když rodič uznal aspoň jeden krok, i kdyby byl pozdě. */
export function kostkyZaRutinu(v) {
  return v.uznano > 0 ? Math.max(1, v.hvezdy) : 0;
}

/** Položí kostku (bez indexu další v pořadí). Vrací { svet, index, hotovo } nebo null, když to nejde. */
export function polozKostku(svet, index = null) {
  const p = plan(svet.stavba);
  if (!p || svet.kostky < 1) return null;
  const pocet = kostkyPlanu(p).length;
  const je = new Set(svet.polozeno);
  let i = index;
  if (i == null) { i = 0; while (je.has(i)) i++; }
  if (!Number.isInteger(i) || i < 0 || i >= pocet || je.has(i)) return null;
  const polozeno = [...svet.polozeno, i];
  if (polozeno.length < pocet) return { svet: { ...svet, kostky: svet.kostky - 1, polozeno }, index: i, hotovo: false };
  const hotove = [...svet.hotove, { id: p.id, kolo: svet.kolo }];
  const vKole = new Set(hotove.filter((h) => h.kolo === svet.kolo).map((h) => h.id));
  const kolo = PLANY.every((x) => vKole.has(x.id)) ? svet.kolo + 1 : svet.kolo;
  return { svet: { ...svet, kostky: svet.kostky - 1, kolo, stavba: null, polozeno: [], hotove }, index: i, hotovo: true };
}

/** Nejvýš tři nepostavené plány, ze kterých si dítě vybírá další stavbu. */
export function nabidkaStaveb(svet) {
  const mam = new Set(svet.hotove.filter((h) => h.kolo === svet.kolo).map((h) => h.id));
  return PLANY.filter((p) => !mam.has(p.id)).slice(0, 3);
}

export function vyberStavbu(svet, id) {
  if (svet.stavba || !nabidkaStaveb(svet).some((p) => p.id === id)) return svet;
  return { ...svet, stavba: id, polozeno: [] };
}

// ───────── odměny od rodičů ─────────

export const TIPY_ODMEN = [
  { emoji: '🎲', nazev: 'Hra s rodiči', cena: 20 },
  { emoji: '🍦', nazev: 'Zmrzlina', cena: 30 },
  { emoji: '🎬', nazev: 'Filmový večer', cena: 50 },
  { emoji: '🌳', nazev: 'Výlet podle mě', cena: 120 },
];
export const EMOJI_ODMEN = ['🎁', '🎲', '🍦', '🎬', '🌳', '🏊', '🍕', '🥞', '📖', '⚽', '🚲', '🎨', '🧩', '🦁', '🏕️', '🎠'];

/** Dítě si vybere odměnu: hvězdičky se odečtou hned, aby je neutratilo dvakrát. Vrací { dite, prani } nebo null. */
export function vyberOdmenu(dite, odmena, ted, id) {
  if (!odmena || dite.hvezdy < odmena.cena) return null;
  return {
    dite: { ...dite, hvezdy: dite.hvezdy - odmena.cena },
    prani: { id, diteId: dite.id, emoji: odmena.emoji, nazev: odmena.nazev, cena: odmena.cena, datum: ted },
  };
}

// ───────── krumpáče a důl ─────────
// Zkušenost (xp) = všechny hvězdičky, které dítě kdy získalo. Nikdy neklesá, ani když si vybere odměnu.

export const KRUMPACE = [
  { nazev: 'Dřevěný krumpáč', od: 0, barva: '#b9803f', tmava: '#80531f', kostky: 'THPKLC', vrstva: 3 },
  { nazev: 'Kamenný krumpáč', od: 30, barva: '#a9afb8', tmava: '#6b717c', kostky: 'YZSDW', vrstva: 4 },
  { nazev: 'Železný krumpáč', od: 100, barva: '#f1f4f8', tmava: '#a8b2c0', kostky: 'VBRMF', vrstva: 5 },
  { nazev: 'Zlatý krumpáč', od: 250, barva: '#ffd43b', tmava: '#c48a0c', kostky: 'NOG', vrstva: 6 },
  { nazev: 'Krystalový krumpáč', od: 500, barva: '#c79bff', tmava: '#7a42d6', kostky: 'X', vrstva: 7 },
];
export const NAZVY_KOSTEK = {
  T: 'Tráva', H: 'Hlína', P: 'Prkna', K: 'Kmen', L: 'Listí', C: 'Kámen', Y: 'Písek', Z: 'Cihla', S: 'Střecha', D: 'Dveře', W: 'Sklo',
  V: 'Voda', B: 'Bílá', R: 'Červená', M: 'Oranžová', F: 'Tmavá', N: 'Sníh', O: 'Lampa', G: 'Zlato', X: 'Krystal',
};

/** Vrstvy dolu odshora dolů. */
export const VRSTVY = [
  { druh: 'trava', nazev: 'trávu' }, { druh: 'hlina', nazev: 'hlínu' }, { druh: 'kamen', nazev: 'kámen' }, { druh: 'uhli', nazev: 'uhlí' },
  { druh: 'zelezo', nazev: 'železo' }, { druh: 'zlataruda', nazev: 'zlato' }, { druh: 'krystalruda', nazev: 'krystal' }, { druh: 'hvezdna', nazev: 'hvězdný kámen' },
];

export function stupen(xp) {
  let i = 0;
  while (KRUMPACE[i + 1] && xp >= KRUMPACE[i + 1].od) i++;
  return i;
}

/** Vrstva pro krok: první krok je na povrchu, poslední tak hluboko, kam dosáhne krumpáč. */
export function vrstvaKroku(index, pocet, st) {
  if (pocet < 2) return 0;
  return Math.round((Math.min(index, pocet - 1) / (pocet - 1)) * KRUMPACE[st].vrstva);
}

// ───────── moje parcela (volné stavění) ─────────

export const PARCELA_S = 12, PARCELA_V = 10;
export const PRAZDNA_PARCELA = '.'.repeat(PARCELA_S * PARCELA_V);
export const paleta = (xp) => KRUMPACE.slice(0, stupen(xp) + 1).map((k) => k.kostky).join('');

/** Položí kostku na prázdné místo (stojí 1 kostku) nebo ji vytěží zpět (znak '.', kostka se vrátí). */
export function upravParcelu(svet, i, znak) {
  const je = svet.parcela[i];
  if (je == null || je === znak) return null;
  if (znak !== '.' && !paleta(svet.xp).includes(znak)) return null;
  const rozdil = (je === '.' ? 0 : 1) - (znak === '.' ? 0 : 1);
  if (svet.kostky + rozdil < 0) return null;
  return { ...svet, kostky: svet.kostky + rozdil, parcela: svet.parcela.slice(0, i) + znak + svet.parcela.slice(i + 1) };
}
