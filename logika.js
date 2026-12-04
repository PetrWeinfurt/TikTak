// Čistá logika běhu rutiny – bez DOM, testovatelná v Node.
// Čas se vždy počítá z časových značek (ms), ne z počtu tiků → přežije uspání telefonu i reload.

export const MEZIHRA_MS = 1200;

/** Zahájí běh rutiny. Kroky se zkopírují, aby úprava rutiny během běhu nic nerozbila. */
export function zahajBeh(rutina, diteId, ted) {
  return {
    rutinaId: rutina.id,
    nazev: rutina.nazev,
    emoji: rutina.emoji,
    barva: rutina.barva,
    melodie: rutina.melodie,
    diteId,
    kroky: rutina.kroky.map((k) => ({ ...k })),
    index: 0,
    zacatek: ted,
    startRutiny: ted,
    pauzaOd: null,
    pauzaCelkem: 0,
    vysledky: [],
    oznameno: novaOznameni(),
  };
}

function novaOznameni() {
  return { start: false, pulka: false, t30: false, odemceno: false, vyprselo: false, pripominky: 0 };
}

/** Uplynulé sekundy aktuálního kroku (bez pauz, nikdy záporné). */
export function uplynulo(beh, ted) {
  const pauza = beh.pauzaCelkem + (beh.pauzaOd != null ? ted - beh.pauzaOd : 0);
  return Math.max(0, (ted - beh.zacatek - pauza) / 1000);
}

/** Stav aktuálního kroku pro vykreslení. */
export function stavKroku(beh, ted) {
  const krok = beh.kroky[beh.index];
  const limit = krok.limit;
  const min = Math.min(krok.min || 0, limit);
  const up = uplynulo(beh, ted);
  const zbyva = limit - up;
  const pomer = limit > 0 ? Math.max(0, zbyva) / limit : 0;
  let faze = 'zelena';
  if (zbyva <= 0) faze = 'cervena';
  else if (pomer <= 0.2) faze = 'oranzova';
  else if (pomer <= 0.5) faze = 'zluta';
  const spech = zbyva <= 0 ? 1.25 : pomer <= 0.2 ? 1.15 : 1;
  return {
    krok,
    uplynulo: up,
    zbyva,
    pomer,
    faze,
    spech,
    vyprselo: zbyva <= 0,
    min,
    odemceno: up >= min,
    zbyvaMin: Math.max(0, min - up),
    pomerMin: min > 0 ? Math.min(1, up / min) : 1,
    pauza: beh.pauzaOd != null,
    cislo: beh.index + 1,
    pocet: beh.kroky.length,
    dalsi: beh.kroky[beh.index + 1] || null,
  };
}

/**
 * Nové události k ohlášení (hlas, zvuk). Vrací { udalosti, oznameno } – oznameno je nový stav příznaků.
 * Po dlouhém uspání se neohlásí celá historie, jen to poslední podstatné.
 */
export function udalosti(beh, ted) {
  const s = stavKroku(beh, ted);
  const o = { ...beh.oznameno };
  const u = [];
  if (s.pauza) return { udalosti: u, oznameno: o };
  if (!o.start) { o.start = true; u.push('start'); }
  if (s.min > 0 && s.odemceno && !o.odemceno) { o.odemceno = true; u.push('odemceno'); }
  if (s.vyprselo) {
    o.pulka = o.t30 = true;
    if (!o.vyprselo) { o.vyprselo = true; u.push('vyprselo'); }
    const pripominek = Math.floor(-s.zbyva / 30);
    if (pripominek > o.pripominky) { o.pripominky = pripominek; u.push('pripomenuti'); }
  } else {
    if (s.krok.limit >= 90 && s.zbyva <= 30 && !o.t30) { o.t30 = true; o.pulka = true; u.push('t30'); }
    if (s.krok.limit >= 60 && s.uplynulo >= s.krok.limit / 2 && !o.pulka) { o.pulka = true; u.push('pulka'); }
  }
  return { udalosti: u, oznameno: o };
}

/** Lze krok dokončit? (minimální čas splněn, běh není v pauze) */
export function lzeDokoncit(beh, ted) {
  const s = stavKroku(beh, ted);
  return s.odemceno && !s.pauza;
}

function dalsiKrok(beh, ted, vysledek) {
  const vysledky = [...beh.vysledky, vysledek];
  const index = beh.index + 1;
  return {
    ...beh,
    vysledky,
    index,
    zacatek: ted + MEZIHRA_MS,
    pauzaOd: null,
    pauzaCelkem: 0,
    oznameno: novaOznameni(),
  };
}

/** Dokončí aktuální krok. Vrací { beh, vysledek } nebo null, pokud ještě nejde. */
export function dokonciKrok(beh, ted) {
  if (jeKonec(beh) || !lzeDokoncit(beh, ted)) return null;
  const s = stavKroku(beh, ted);
  const vysledek = { krokId: s.krok.id, stav: s.vyprselo ? 'pozde' : 'vcas', trvani: Math.round(s.uplynulo) };
  return { beh: dalsiKrok(beh, ted, vysledek), vysledek };
}

/** Přeskočí aktuální krok (rodič v pauze). */
export function preskocKrok(beh, ted) {
  if (jeKonec(beh)) return null;
  const s = stavKroku(beh, ted);
  const vysledek = { krokId: s.krok.id, stav: 'preskoceno', trvani: Math.round(s.uplynulo) };
  return { beh: dalsiKrok(beh, ted, vysledek), vysledek };
}

export function pauza(beh, ted) {
  if (beh.pauzaOd != null) return beh;
  return { ...beh, pauzaOd: ted };
}

export function pokracuj(beh, ted) {
  if (beh.pauzaOd == null) return beh;
  // pauza během mezihry (před začátkem kroku) se nepočítá dvakrát
  const odkdy = Math.max(beh.pauzaOd, beh.zacatek);
  const delka = Math.max(0, ted - odkdy);
  return { ...beh, pauzaOd: null, pauzaCelkem: beh.pauzaCelkem + delka };
}

export function jeKonec(beh) {
  return beh.index >= beh.kroky.length;
}

/** Vyhodnocení dokončeného běhu. */
export function vyhodnot(beh, rekordPredtim = null) {
  const hodnocene = beh.vysledky.filter((v) => v.stav !== 'preskoceno');
  const vcas = hodnocene.filter((v) => v.stav === 'vcas').length;
  const celkem = hodnocene.length;
  const vseVcas = celkem > 0 && vcas === celkem;
  const bonus = vseVcas ? 2 : 0;
  const cas = beh.vysledky.reduce((a, v) => a + v.trvani, 0);
  const preskoceno = beh.vysledky.length - celkem;
  const novyRekord = vseVcas && preskoceno === 0 && (rekordPredtim == null || cas < rekordPredtim);
  return { vcas, celkem, hvezdy: vcas + bonus, bonus, vseVcas, cas, preskoceno, novyRekord };
}

/** 125 → "2:05", -35 → "+0:35" (přesčas), zaokrouhlení nahoru u zbývajícího času */
export function formatCas(sekundy, { presCas = false } = {}) {
  const zaporne = sekundy < 0;
  const s = zaporne ? Math.floor(-sekundy) : Math.ceil(sekundy);
  const m = Math.floor(s / 60);
  const r = String(s % 60).padStart(2, '0');
  return (zaporne && presCas ? '+' : zaporne ? '-' : '') + `${m}:${r}`;
}

/** Celková délka rutiny v minutách (zaokrouhleno) */
export function delkaRutiny(rutina) {
  return Math.round(rutina.kroky.reduce((a, k) => a + k.limit, 0) / 60);
}
