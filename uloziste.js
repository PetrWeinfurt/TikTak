// Úložiště v localStorage: načtení s kontrolou tvaru, migrace, uložení při každé změně.
import { vychoziData, VERZE_DAT, BARVY, MELODIE } from './data.js';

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
    },
    deti: deti.length ? deti : v.deti,
    aktivniDite: d.aktivniDite,
    rutiny,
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
