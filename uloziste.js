// Úložiště v localStorage: načtení s kontrolou tvaru, migrace, uložení při každé změně.
import { vychoziData, VERZE_DAT, BARVY, MELODIE, VZHLEDY } from './data.js';
import { opravSvet } from './motivace.js';
import { novyPinStav } from './kontrola.js';

export const KLIC = 'tiktak.v1';

const jeObjekt = (x) => x && typeof x === 'object' && !Array.isArray(x);
const cislo = (x, vychozi, min = -Infinity, max = Infinity) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : vychozi;
const text = (x, vychozi) => (typeof x === 'string' && x.trim() ? x : vychozi);

function opravKrok(k, i) {
  if (!jeObjekt(k)) return null;
  const limit = cislo(k.limit, 300, 10, 3600);
  return {
    id: text(k.id, `k${Date.now().toString(36)}${i}`),
    emoji: text(k.emoji, '⭐'),
    nazev: text(k.nazev, 'Krok'),
    limit,
    min: cislo(k.min, 0, 0, limit),
  };
}

function opravRutinu(r, i) {
  if (!jeObjekt(r) || !Array.isArray(r.kroky)) return null;
  const kroky = r.kroky.map(opravKrok).filter(Boolean);
  return {
    id: text(r.id, `r${i}`),
    nazev: text(r.nazev, 'Rutina'),
    emoji: text(r.emoji, '⭐'),
    barva: BARVY[r.barva] ? r.barva : 'more',
    melodie: MELODIE[r.melodie] ? r.melodie : 'pohoda',
    kroky,
  };
}

const opravOdmenu = (o, i) => (jeObjekt(o) ? { id: text(o.id, `o${i}`), emoji: text(o.emoji, '🎁'), nazev: text(o.nazev, 'Odměna'), cena: Math.round(cislo(o.cena, 20, 5, 500)) } : null);

function opravPin(p) {
  if (!jeObjekt(p)) return novyPinStav();
  return { otisk: typeof p.otisk === 'string' && p.otisk ? p.otisk : null, chyby: cislo(p.chyby, 0, 0), blokDo: cislo(p.blokDo, 0, 0), obnovaOd: cislo(p.obnovaOd, 0, 0) };
}

const STAVY = ['vcas', 'pozde', 'preskoceno'];
function opravZaznam(z, i) {
  if (!jeObjekt(z) || !Array.isArray(z.kroky)) return null;
  return {
    id: text(z.id, `z${i}`), datum: cislo(z.datum, 0, 0), diteId: z.diteId, rutinaId: text(z.rutinaId, ''), nazev: text(z.nazev, 'Rutina'),
    emoji: text(z.emoji, '⭐'), barva: BARVY[z.barva] ? z.barva : 'more',
    kroky: z.kroky.filter((k) => jeObjekt(k) && STAVY.includes(k.stav)).map((k) => ({ emoji: text(k.emoji, '⭐'), nazev: text(k.nazev, 'Krok'), limit: cislo(k.limit, 300, 10, 3600), stav: k.stav, trvani: cislo(k.trvani, 0, 0) })),
  };
}

/** Migrace starších verzí dat (zatím jen v1). */
export function migruj(d) {
  if (!jeObjekt(d)) return null;
  if (d.verze == null) d.verze = 1;
  // if (d.verze === 1) { …převod na 2…; d.verze = 2; }
  return d.verze === VERZE_DAT ? d : null;
}

/** Ověří a doplní data; cokoli nečitelného nahradí výchozím. */
export function oprav(surova) {
  const v = vychoziData();
  const d = migruj(surova);
  if (!d) return v;
  const n = jeObjekt(d.nastaveni) ? d.nastaveni : {};
  const deti = Array.isArray(d.deti)
    ? d.deti.filter(jeObjekt).map((x, i) => ({
        id: text(x.id, `d${i}`),
        jmeno: text(x.jmeno, 'Dítě'),
        avatar: text(x.avatar, '🦊'),
        hvezdy: cislo(x.hvezdy, 0, 0),
        svet: opravSvet(x.svet, Math.floor(cislo(x.hvezdy, 0, 0))),
      }))
    : v.deti;
  const rutiny = Array.isArray(d.rutiny) ? d.rutiny.map(opravRutinu).filter(Boolean) : v.rutiny;
  const vysledek = {
    verze: VERZE_DAT,
    nastaveni: {
      hudba: typeof n.hudba === 'boolean' ? n.hudba : v.nastaveni.hudba,
      hlasitost: cislo(n.hlasitost, v.nastaveni.hlasitost, 0, 1),
      hlas: typeof n.hlas === 'boolean' ? n.hlas : v.nastaveni.hlas,
      vibrace: typeof n.vibrace === 'boolean' ? n.vibrace : v.nastaveni.vibrace,
      vzhled: VZHLEDY[n.vzhled] ? n.vzhled : v.nastaveni.vzhled,
    },
    deti: deti.length ? deti : v.deti,
    aktivniDite: d.aktivniDite,
    rutiny,
    odmeny: Array.isArray(d.odmeny) ? d.odmeny.map(opravOdmenu).filter(Boolean) : [],
    prani: Array.isArray(d.prani) ? d.prani.filter((x) => jeObjekt(x) && deti.some((y) => y.id === x.diteId)).map((x, i) => ({ ...opravOdmenu(x, i), diteId: x.diteId, datum: cislo(x.datum, 0, 0) })) : [],
    pin: opravPin(d.pin),
    kontrola: Array.isArray(d.kontrola) ? d.kontrola.map(opravZaznam).filter((z) => z && deti.some((y) => y.id === z.diteId)) : [],
    truhly: Array.isArray(d.truhly) ? d.truhly.filter((t) => jeObjekt(t) && jeObjekt(t.vysledek) && Array.isArray(t.vytezeno) && deti.some((y) => y.id === t.diteId)) : [],
    rekordy: jeObjekt(d.rekordy) ? d.rekordy : {},
    historie: Array.isArray(d.historie) ? d.historie.filter(jeObjekt).slice(0, 30) : [],
    beh: jeObjekt(d.beh) && Array.isArray(d.beh.kroky) && d.beh.kroky.length ? d.beh : null,
    plochaSkryto: cislo(d.plochaSkryto, 0, 0),
  };
  if (!vysledek.deti.some((x) => x.id === vysledek.aktivniDite)) vysledek.aktivniDite = vysledek.deti[0].id;
  return vysledek;
}

export function nacti(ls = globalThis.localStorage) {
  try {
    const s = ls?.getItem(KLIC);
    return oprav(s ? JSON.parse(s) : null);
  } catch {
    return vychoziData();
  }
}

export function uloz(data, ls = globalThis.localStorage) {
  try {
    ls?.setItem(KLIC, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function noveId(predpona) {
  return predpona + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
