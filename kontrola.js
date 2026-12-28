// Rodičovský PIN a kontrola rutin: body se připíšou, až když je rodič potvrdí. Čistá logika bez DOM.
import { vyhodnot } from './logika.js';
import { kostkyZaRutinu, stupen, vrstvaKroku, VRSTVY } from './motivace.js';

// ───────── PIN ─────────

export const PIN_POKUSU = 5;
export const PIN_BLOK_MS = 60_000;             // po 5 chybách minuta, pak se čekání zdvojnásobuje
export const PIN_BLOK_MAX_MS = 60 * 60_000;
export const PIN_OBNOVA_MS = 24 * 3600_000;    // zapomenutý PIN se zruší až za den a je to vidět doma
export const novyPinStav = () => ({ otisk: null, chyby: 0, blokDo: 0, obnovaOd: 0 });

// PIN se neukládá čitelně. Není to šifrování – úložiště telefonu je v rukou toho, kdo umí vývojářské nástroje.
function otiskPinu(pin) {
  let h = 0x811c9dc5;
  for (let k = 0; k < 2000; k++) for (const z of `tiktak:${pin}`) h = Math.imul(h ^ z.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(36);
}

/** Proč PIN nejde použít (nebo null): 4 číslice, ne samé stejné ani řada. */
export function vadaPinu(pin) {
  if (!/^\d{4}$/.test(pin)) return 'PIN má 4 číslice.';
  if (/^(\d)\1{3}$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Tenhle PIN by dítě uhodlo. Zkus jiný.';
  return null;
}

export const nastavPin = (pin) => ({ ...novyPinStav(), otisk: otiskPinu(pin) });

/** Stav zámku: zruší PIN, když uplynula obnova. */
export function stavPinu(p, ted) {
  if (p.otisk && p.obnovaOd && ted - p.obnovaOd >= PIN_OBNOVA_MS) return novyPinStav();
  return p;
}

/** Ověří PIN. Vrací { ok, stav }; během blokace se pokus ani nevyhodnotí. */
export function overPin(p, pin, ted) {
  if (ted < p.blokDo) return { ok: false, stav: p };
  if (p.otisk && otiskPinu(pin) === p.otisk) return { ok: true, stav: { ...p, chyby: 0, blokDo: 0, obnovaOd: 0 } };
  const chyby = p.chyby + 1;
  const blok = chyby >= PIN_POKUSU ? Math.min(PIN_BLOK_MAX_MS, PIN_BLOK_MS * 2 ** (chyby - PIN_POKUSU)) : 0;
  return { ok: false, stav: { ...p, chyby, blokDo: blok ? ted + blok : 0 } };
}

// ───────── kontrola rutiny ─────────

/** Dokončený běh → záznam, který čeká na rodiče. Dítěti se zatím nic nepřipisuje. */
export function keKontrole(beh, id, ted) {
  return {
    id, datum: ted, diteId: beh.diteId, rutinaId: beh.rutinaId, nazev: beh.nazev, emoji: beh.emoji, barva: beh.barva,
    kroky: beh.vysledky.map((v, i) => ({ emoji: beh.kroky[i].emoji, nazev: beh.kroky[i].nazev, limit: beh.kroky[i].limit, stav: v.stav, trvani: v.trvani })),
  };
}

/** Podezřele rychle odkliknutý krok (pod desetinu limitu, nejvýš pod 30 s) – jen upozornění pro rodiče. */
export const podezreleRychle = (k) => k.stav !== 'preskoceno' && k.trvani < Math.min(30, k.limit / 10);

/** Hodnocení záznamu; `neuznane` = indexy kroků, které rodič neuznal (0 hvězdiček a žádný bonus). */
export function ohodnotZaznam(z, neuznane = [], rekord = null) {
  const vysledky = z.kroky.map((k, i) => ({ stav: neuznane.includes(i) && k.stav !== 'preskoceno' ? 'neuznano' : k.stav, trvani: k.trvani }));
  return { ...vyhodnot({ vysledky }, rekord), uznano: vysledky.filter((v) => v.stav === 'vcas' || v.stav === 'pozde').length, vysledky };
}

/** Rutina dítěte, která čeká na rodiče – dokud tu je, další nejde spustit. */
export const cekajici = (kontrola, diteId) => kontrola.find((z) => z.diteId === diteId) || null;

/** Rodič zamítl: nepřipíše se nic, dítě dostane jen vzkaz (místo truhly) a může rutinu zkusit znovu. */
export const zamitniZaznam = (z) => ({
  id: z.id, diteId: z.diteId, rutinaId: z.rutinaId, nazev: z.nazev, barva: z.barva, zamitnuto: true, vysledek: {}, vytezeno: [],
});

/** Rodič potvrdil: připíše dítěti hvězdičky, kostky a zkušenost. Vrací { dite, truhla, v }. */
export function potvrdZaznam(z, dite, neuznane = [], rekord = null) {
  const { vysledky, ...v } = ohodnotZaznam(z, neuznane, rekord);
  const kostky = kostkyZaRutinu(v);
  const predtim = stupen(dite.svet.xp);
  const vytezeno = vysledky.map((x, i) => (x.stav === 'vcas' || x.stav === 'pozde' ? VRSTVY[vrstvaKroku(i, z.kroky.length, predtim)].druh : null)).filter(Boolean);
  const svet = { ...dite.svet, kostky: dite.svet.kostky + kostky, xp: dite.svet.xp + v.hvezdy };
  return {
    v,
    dite: { ...dite, hvezdy: dite.hvezdy + v.hvezdy, svet },
    truhla: { id: z.id, diteId: dite.id, nazev: z.nazev, barva: z.barva, vysledek: v, kostky, vytezeno, novyKrumpac: stupen(svet.xp) > predtim },
  };
}
