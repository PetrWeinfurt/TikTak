// Tik Ťak – UI. Obrazovky se vykreslují do #app, akce přes data-akce (delegace událostí).
import {
  zahajBeh, stavKroku, udalosti, dokonciKrok, preskocKrok, pauza, pokracuj,
  jeKonec, formatCas, delkaRutiny, MEZIHRA_MS,
} from './logika.js';
import { BARVY, MELODIE, EMOJI_KROKU, EMOJI_RUTIN, AVATARY, TEXTY, VZHLEDY, vychoziRutiny } from './data.js';
import { nacti, uloz, noveId } from './uloziste.js';
import { Prehravac, rekni } from './zvuk.js';
import {
  vadaPinu, nastavPin, stavPinu, overPin, PIN_OBNOVA_MS, keKontrole, podezreleRychle, ohodnotZaznam, potvrdZaznam, zamitniZaznam, cekajici,
} from './kontrola.js';
import { maskot, maskotZKostek } from './maskot.js';
import { pripravTextury, pixelEmoji, hrdina, krumpac } from './textury.js';
import {
  plan, kostkyPlanu, krajSveta, novySvet, polozKostku, nabidkaStaveb, vyberStavbu,
  KRUMPACE, NAZVY_KOSTEK, DRUHY, VRSTVY, stupen, vrstvaKroku, paleta, upravParcelu, PARCELA_S, PARCELA_V,
  vyberOdmenu, TIPY_ODMEN, EMOJI_ODMEN,
} from './motivace.js';

const VERZE = '2.2.0+a5b6ac4';
const koren = document.getElementById('app');
const zvuk = new Prehravac();
let data = nacti();
let obr = { typ: 'domu' };   // aktuální obrazovka
let modal = null;            // { typ, ... }
let tik = null;              // interval časovače kroku
let wakeLock = null;
const now = () => Date.now();
// Přidání na plochu: Android/Chrome umí systémovou instalaci (beforeinstallprompt), iOS jen ručně přes Sdílet.
const PLOCHA_PAUZA_MS = 14 * 24 * 3600 * 1000;
let instalace = null; // uložená událost beforeinstallprompt
const naPlose = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const jeIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function ukazPlochu() {
  if (naPlose() || now() - (data.plochaSkryto || 0) < PLOCHA_PAUZA_MS) return null;
  if (instalace) return 'android';
  if (jeIOS()) return 'ios';
  return null;
}
const nahodne = (pole) => pole[Math.floor(Math.random() * pole.length)];
const malyPohyb = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Háček pro testy (žádná data ven, jen čtení stavu přehrávače)
globalThis.__tiktak = { zvuk, data: () => data };

function ulozit() { uloz(data); }
const dite = () => data.deti.find((d) => d.id === data.aktivniDite) || data.deti[0];
const rutina = (id) => data.rutiny.find((r) => r.id === id);
const barva = (klic) => BARVY[klic] || BARVY.more;
const jsouKostky = () => data.nastaveni.vzhled === 'kostky';
/** Obrázek pro dětské obrazovky: v kostičkovém vzhledu pixelový, jinak obyčejné emoji. */
const obrazek = (e) => (jsouKostky() ? pixelEmoji(e) : esc(e));
const kostka = '<i class="kostka-ikona" aria-hidden="true"></i>';
const tvar = (n, jedna, dve, pet) => (n === 1 ? jedna : n >= 2 && n <= 4 ? dve : pet);
function nastavVzhled() {
  document.documentElement.dataset.vzhled = data.nastaveni.vzhled;
  maskotZKostek(jsouKostky());
}

function nastavBarvuListy(hex) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex);
}
function vibruj(vzor) { if (data.nastaveni.vibrace && navigator.vibrate) try { navigator.vibrate(vzor); } catch {} }
function mluv(text) { rekni(text, { zapnuto: data.nastaveni.hlas, prehravac: zvuk }); }

async function drzDisplej(ano) {
  try {
    if (ano && 'wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener?.('release', () => { wakeLock = null; });
    } else if (!ano && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}

// ───────────────────────── vykreslení ─────────────────────────

function render() {
  const y = window.scrollY;
  const stejna = koren.dataset.obr === obr.typ;
  if (tik && obr.typ !== 'krok') { clearInterval(tik); tik = null; }
  koren.dataset.obr = obr.typ;
  const R = { domu, prehled, odpocet, krok: krokObr, cekani, zamitnuto, kontrola: kontrolaObr, cil, svet: svetObr, parcela: parcelaObr, odmeny: odmenyObr, zamek, rodic, editor }[obr.typ] || domu;
  koren.innerHTML = R() + (modal ? vykresliModal() : '');
  document.body.dataset.obr = obr.typ;
  if (stejna) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (obr.typ === 'krok') { aktualizujKrok(); if (!tik) tik = setInterval(aktualizujKrok, 250); }
  if (!['krok', 'odpocet', 'prehled', 'cekani', 'zamitnuto', 'cil'].includes(obr.typ)) nastavBarvuListy(['domu', 'svet', 'parcela', 'odmeny'].includes(obr.typ) ? (jsouKostky() ? '#6cb9f2' : '#ffb703') : '#f4f1ff');
  koren.querySelector('[autofocus]')?.focus();
}

function hvezdyDitete(d) { return `<span class="hvezdy-pocet" aria-label="${d.hvezdy} hvězdiček">⭐ <b>${d.hvezdy}</b></span>`; }

function domu() {
  const d = dite();
  const deti = data.deti.length > 1
    ? `<nav class="deti" aria-label="Kdo jde?">${data.deti.map((x) => `
        <button class="dite-chip ${x.id === d.id ? 'vybrane' : ''}" data-akce="vyber-dite" data-id="${x.id}" aria-pressed="${x.id === d.id}">
          <span class="dite-avatar">${obrazek(x.avatar)}</span>${esc(x.jmeno)}</button>`).join('')}</nav>` : '';
  const zamceno = cekajici(data.kontrola, d.id);
  const karty = data.rutiny.map((r) => {
    const b = barva(r.barva);
    const rek = data.rekordy[r.id];
    return `<button class="rutina-karta ${zamceno ? 'zamcena' : ''}" data-akce="prehled" data-id="${r.id}" style="--b:${b.hlavni};--bt:${b.tmava};--bs:${b.svetla}">
      <span class="rk-emoji">${obrazek(r.emoji)}</span>
      <span class="rk-nazev">${esc(r.nazev)}</span>
      <span class="rk-info">${zamceno ? '🔒 Nejdřív truhla' : `${r.kroky.length} ${r.kroky.length === 1 ? 'krok' : r.kroky.length < 5 ? 'kroky' : 'kroků'} · ${delkaRutiny(r)} min`}</span>
      ${rek ? `<span class="rk-rekord">🏆 ${formatCas(rek)}</span>` : ''}
    </button>`;
  }).join('');
  return `<div class="domu ${jeNoc() ? 'nocni' : ''}">
    <header class="domu-horni">
      <div class="pozdrav"><span class="velky-avatar">${obrazek(d.avatar)}</span><span><small>Ahoj,</small><b>${esc(d.jmeno)}!</b></span></div>
      ${hvezdyDitete(d)}
      <button class="ozubene" data-akce="zamek" aria-label="Pro rodiče">⚙️${ukoluRodice() ? `<span class="odznak">${ukoluRodice()}</span>` : ''}</button>
    </header>
    <div class="domu-maskot">${jsouKostky() ? hrdina(d.avatar, KRUMPACE[stupen(d.svet.xp)], 'stoji') : maskot('vesele')}
      <div class="domu-xp"><p class="bublina">${jsouKostky() ? 'Jdeme do dolu?' : 'Co dneska zvládneme?'}</p>${pruhXp(d.svet.xp)}</div></div>
    ${deti}
    ${stavKontroly(d)}
    ${motivacniKarty(d)}
    <main class="rutiny-mrizka">${karty || '<p class="prazdne">Zatím tu nic není. Rodič přidá rutinu přes ⚙️.</p>'}</main>
    ${pruhPlochy()}
  </div>`;
}

// ───────── můj svět a odměny ─────────

/** Venku v appce je tma, když je tma doma (19–6 h). */
const jeNoc = () => { const h = new Date(now()).getHours(); return h >= 19 || h < 6; };

/** Zkušenost do dalšího krumpáče. */
function pruhXp(xp) {
  const st = stupen(xp), k = KRUMPACE[st], n = KRUMPACE[st + 1];
  return `<div class="xp">${krumpac(k)}<span class="xp-text"><b>${k.nazev}</b>${n
    ? `${pruhPostupu(xp - k.od, n.od - k.od)}<small>Ještě ⭐ ${n.od - xp} a máš lepší</small>` : '<small>Nejlepší ze všech!</small>'}</span></div>`;
}

/** Stavba podle plánu: položené kostky plné, chybějící jen naznačené. */
function kresliStavbu(p, polozeno = null, { novy = null } = {}) {
  const je = polozeno && new Set(polozeno);
  const kostky = kostkyPlanu(p);
  const dalsi = je ? kostky.findIndex((_, i) => !je.has(i)) : -1;
  return `<div class="stavba" style="--w:${p.radky[0].length};--h:${p.radky.length}">${kostky.map((k, i) => {
    const tr = !je || je.has(i) ? (i === novy ? 'nova' : '') : i === dalsi ? 'chybi dalsi' : 'chybi';
    return `<i class="${tr}" ${je ? `data-i="${i}"` : ''} style="grid-area:${k.y + 1}/${k.x + 1};background-image:var(--t-${k.druh})"></i>`;
  }).join('')}</div>`;
}

const pruhPostupu = (cast, celek) => `<span class="postup"><span style="width:${Math.min(100, Math.round((cast / celek) * 100))}%"></span></span>`;

/** Nejbližší odměna: nejlevnější, na kterou dítě ještě nemá, jinak nejdražší dostupná. */
function nejblizsiOdmena(d) {
  const o = [...data.odmeny].sort((a, b) => a.cena - b.cena);
  return o.find((x) => x.cena > d.hvezdy) || o[o.length - 1];
}

function motivacniKarty(d) {
  const s = d.svet;
  const p = plan(s.stavba);
  const celek = p ? kostkyPlanu(p).length : 0;
  const o = nejblizsiOdmena(d);
  return `<div class="motivace ${o ? 'dve' : ''}">
    <button class="motiv-karta svet-karta kraj-${krajSveta(s).id}" data-akce="svet">
      <span class="mk-nahled">${kresliStavbu(p || nabidkaStaveb(s)[0], p ? s.polozeno : [])}</span>
      <span class="mk-text"><b>Můj svět</b>
        ${p ? `<small>${esc(p.nazev)} ${s.polozeno.length}/${celek}</small>${pruhPostupu(s.polozeno.length, celek)}` : '<small>Vyber si, co postavíš</small>'}
        ${s.kostky ? `<span class="mk-kostky">${kostka} ${s.kostky}</span>` : ''}</span>
    </button>
    ${o ? `<button class="motiv-karta odmeny-karta" data-akce="odmeny">
      <span class="mk-emoji">${obrazek(o.emoji)}</span>
      <span class="mk-text"><b>Odměny</b><small>⭐ ${Math.min(d.hvezdy, o.cena)}/${o.cena}</small>${pruhPostupu(d.hvezdy, o.cena)}</span>
    </button>` : ''}
  </div>`;
}

/** Hrdina a obyvatelé hotových staveb se procházejí po zemi (nejvýš 5 posledních). */
function obyvatele(d) {
  const zvirata = [...new Set(d.svet.hotove.map((h) => plan(h.id).obyvatel))].slice(-5);
  return `<div class="obyvatele" aria-hidden="true">${zvirata.map((z, i) => `<span class="zvire" style="--od:${8 + i * 15}vw;--t:${9 + i * 2}s">${pixelEmoji(z)}</span>`).join('')}
    ${hrdina(d.avatar, KRUMPACE[stupen(d.svet.xp)], 'chodi')}</div>`;
}

const prepinacSveta = (kde) => `<nav class="svet-prepinac">
  <button data-akce="svet" aria-pressed="${kde === 'svet'}">Podle plánu</button>
  <button data-akce="parcela" aria-pressed="${kde === 'parcela'}">Moje parcela</button></nav>`;

function hlavickaSveta(d) {
  return `<header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět">←</button><h1>Můj svět</h1>
      <span class="hvezdy-pocet pocet-kostek" aria-label="Kostky: ${d.svet.kostky}">${kostka} <b>${d.svet.kostky}</b></span></header>`;
}

function parcelaObr() {
  const d = dite();
  const s = d.svet;
  const kraj = krajSveta(s);
  const umi = paleta(s.xp);
  const vyb = obr.vyber || 'P';
  const dalsi = KRUMPACE[stupen(s.xp) + 1];
  const pole = [...s.parcela].map((z, i) => `<i ${z === '.' ? '' : `style="background-image:var(--t-${DRUHY[z]})"`} class="${i === obr.novy && z !== '.' ? 'nova' : ''}" data-i="${i}"></i>`).join('');
  return `<div class="svet parcela-obr kraj-${kraj.id} ${jeNoc() ? 'nocni' : ''}">
    ${hlavickaSveta(d)}${prepinacSveta('parcela')}
    <div class="scena"><div class="parcela" style="--w:${PARCELA_S};--h:${PARCELA_V}" data-akce="parcela-klep" role="img" aria-label="Moje parcela">${pole}</div></div>
    <div class="zem" style="--zem:var(--t-${kraj.zem})"></div>
    <section class="svet-dole">
      <p>${vyb === '.' ? 'Klepni na kostku a vytěžíš ji zpátky.' : s.kostky ? `${NAZVY_KOSTEK[vyb]} – klepni, kam kostku dáš.` : 'Kostky došly. Další dostaneš za rutinu!'}</p>
      <div class="inventar" role="group" aria-label="Kostky">
        <button data-akce="parcela-vyber" data-id="." aria-pressed="${vyb === '.'}" aria-label="Krumpáč: vytěžit">${krumpac(KRUMPACE[stupen(s.xp)])}</button>
        ${[...umi].map((z) => `<button data-akce="parcela-vyber" data-id="${z}" aria-pressed="${vyb === z}" aria-label="${NAZVY_KOSTEK[z]}"><i style="background-image:var(--t-${DRUHY[z]})"></i></button>`).join('')}
      </div>
      ${dalsi ? `<p class="odemkne">${krumpac(dalsi)} ${dalsi.nazev} odemkne: ${[...dalsi.kostky].map((z) => `<i class="kostka-ikona" style="background-image:var(--t-${DRUHY[z]})"></i>`).join(' ')}</p>` : ''}
    </section>
  </div>`;
}

function klepniNaParcelu(i) {
  const d = dite();
  const znak = obr.vyber || 'P';
  const v = upravParcelu(d.svet, i, znak);
  if (!v) { if (znak !== '.') zvuk.efekt('bup'); return; }
  d.svet = v; ulozit(); vibruj(20);
  zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); zvuk.efekt(znak === '.' ? 'bup' : 'poloz');
  obr = { ...obr, novy: znak === '.' ? null : i }; render();
}

function svetObr() {
  const d = dite();
  const s = d.svet;
  const p = plan(s.stavba);
  const oslava = obr.dostaveno ? plan(obr.dostaveno.id) : null;
  const kraj = oslava ? krajSveta({ kolo: obr.dostaveno.kolo }) : krajSveta(s);
  const celek = p ? kostkyPlanu(p).length : 0;
  let scena, dole;
  if (oslava) {
    scena = kresliStavbu(oslava);
    dole = `<h2>${esc(oslava.nazev)} stojí! 🎉</h2>
      <p class="novy-obyvatel">${pixelEmoji(oslava.obyvatel)} Nastěhoval se nový kamarád!</p>
      ${obr.dostaveno.kolo !== s.kolo ? `<p>Máš postaveno všechno! Čeká na tebe nový kraj: <b>${krajSveta(s).nazev}</b>.</p>` : ''}
      <button class="velke-tlacitko" data-akce="svet-dal">Co dál? ▶</button>`;
  } else if (p) {
    scena = kresliStavbu(p, s.polozeno, { novy: obr.novy });
    dole = `<h2>${esc(p.nazev)} <span class="tise">${s.polozeno.length}/${celek}</span></h2>
      ${s.kostky ? `<button class="velke-tlacitko" data-akce="svet-poloz">Polož kostku</button>
        <p>${tvar(s.kostky, 'Zbývá ti', 'Zbývají ti', 'Zbývá ti')} ${s.kostky} ${tvar(s.kostky, 'kostka', 'kostky', 'kostek')}.</p>`
      : `<p class="bublina">Kostky došly. Další dostaneš za rutinu!</p>
        <button class="velke-tlacitko" data-akce="domu">Domů 🏠</button>`}`;
  } else {
    scena = `<div class="stavby-nabidka">${nabidkaStaveb(s).map((x) => `
      <button class="nabidka-karta" data-akce="svet-vyber" data-id="${x.id}">${kresliStavbu(x)}<b>${esc(x.nazev)}</b><small>${kostkyPlanu(x).length} kostek</small></button>`).join('')}</div>`;
    dole = '<h2>Co postavíš teď?</h2>';
  }
  return `<div class="svet kraj-${kraj.id} ${jeNoc() ? 'nocni' : ''}">
    ${hlavickaSveta(d)}${oslava ? '' : prepinacSveta('svet')}
    <div class="scena" ${p && !oslava ? `data-akce="svet-klep" role="img" aria-label="${esc(p.nazev)}, položeno ${s.polozeno.length} z ${celek}"` : ''}>${scena}</div>
    <div class="zem" style="--zem:var(--t-${kraj.zem})">${p || oslava ? obyvatele(d) : ''}</div>
    <section class="svet-dole">${dole}
      ${s.hotove.length ? `<h3>Už stojí (${s.hotove.length})</h3>
      <div class="mesto" tabindex="0" role="group" aria-label="Moje stavby">${[...s.hotove].reverse().map((h) => `<figure>${kresliStavbu(plan(h.id))}<figcaption>${esc(plan(h.id).nazev)}</figcaption></figure>`).join('')}</div>` : ''}
    </section>
  </div>`;
}

function polozVeSvete(index = null) {
  const d = dite();
  const kolo = d.svet.kolo, id = d.svet.stavba;
  const v = polozKostku(d.svet, index);
  if (!v) return;
  d.svet = v.svet; ulozit();
  vibruj(30);
  obr = { typ: 'svet', novy: v.index };
  if (data.nastaveni.hlasitost) { zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); }
  if (v.hotovo) {
    obr = { typ: 'svet', dostaveno: { id, kolo } };
    zvuk.efekt('fanfara'); mluv(TEXTY.hlas.stavba(plan(id).nazev));
    render(); konfety(60);
  } else { zvuk.efekt('poloz'); render(); }
}

function odmenyObr() {
  const d = dite();
  const moje = data.prani.filter((x) => x.diteId === d.id);
  return `<div class="odmeny-obr domu">
    <header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět">←</button><h1>Odměny</h1>${hvezdyDitete(d)}</header>
    ${moje.length ? `<ul class="listky prani">${moje.map((x) => `<li class="listek"><span class="l-emoji">${obrazek(x.emoji)}</span><span class="l-nazev">${esc(x.nazev)}<small>Vybráno! Řekni to rodičům.</small></span><span class="l-cas">✓</span></li>`).join('')}</ul>` : ''}
    <ul class="listky">${[...data.odmeny].sort((a, b) => a.cena - b.cena).map((o) => {
      const ma = d.hvezdy >= o.cena;
      return `<li class="listek"><span class="l-emoji">${obrazek(o.emoji)}</span>
        <span class="l-nazev">${esc(o.nazev)}<small>${ma ? `⭐ ${o.cena}` : `Ještě ⭐ ${o.cena - d.hvezdy}`}</small>${ma ? '' : pruhPostupu(d.hvezdy, o.cena)}</span>
        ${ma ? `<button class="tlacitko chci" data-akce="odmena-chci" data-id="${o.id}" aria-label="Chci: ${esc(o.nazev)}">Chci!</button>` : ''}</li>`;
    }).join('')}</ul>
  </div>`;
}

function rodicOdmeny() {
  const prani = data.prani.length ? `<h2 class="r-nadpis">Děti si vybraly</h2><ul class="seznam">${data.prani.map((x) => `
    <li class="radek prani-radek"><span class="r-emoji">${esc(x.emoji)}</span>
      <span class="r-text"><b>${esc(x.nazev)}</b><small>${esc(data.deti.find((d) => d.id === x.diteId)?.jmeno || '')} · ⭐ ${x.cena}</small></span>
      <span class="r-akce"><button class="tlacitko maly" data-akce="prani-splneno" data-id="${x.id}">✓ Splněno</button>
      <button class="tlacitko maly druhe" data-akce="prani-vratit" data-id="${x.id}">Vrátit ⭐</button></span></li>`).join('')}</ul>` : '';
  return `${prani}
  ${data.odmeny.length ? `<ul class="seznam">${data.odmeny.map((o) => `
    <li class="radek odmena-radek">
      <button class="avatar-volba" data-akce="odmena-emoji" data-id="${o.id}" aria-label="Změnit obrázek odměny">${esc(o.emoji)}</button>
      <label class="r-text"><span class="sr">Název</span><input class="pole" data-pole="odmena-nazev" data-id="${o.id}" value="${esc(o.nazev)}" maxlength="30" aria-label="Název odměny"></label>
      <span class="r-akce"><span class="stepper" role="group" aria-label="Cena">
        <button class="ikona" data-akce="odmena-cena" data-id="${o.id}" data-smer="-1" aria-label="Cena méně">−</button>
        <output>⭐ ${o.cena}</output>
        <button class="ikona" data-akce="odmena-cena" data-id="${o.id}" data-smer="1" aria-label="Cena více">＋</button></span>
        <button class="ikona" data-akce="odmena-smaz" data-id="${o.id}" aria-label="Smazat ${esc(o.nazev)}">🗑</button></span></li>`).join('')}</ul>`
    : '<p class="prazdne">Zatím žádné odměny. Děti je doma uvidí, až nějakou přidáš.</p>'}
  <button class="tlacitko pridat" data-akce="odmena-nova">＋ Přidat odměnu</button>
  ${data.odmeny.length ? '' : '<button class="tlacitko pridat" data-akce="odmeny-tipy">💡 Vložit 4 tipy na začátek</button>'}
  <div class="info"><p>Dítě za rutinu získá zhruba 7–9 ⭐. Odměna za 30 ⭐ tak vyjde asi na 4 rutiny.</p>
  <p>Vybraná odměna odečte hvězdičky. Kostky ani postavený svět neubírá.</p></div>`;
}

function pruhPlochy() {
  const kde = ukazPlochu();
  if (!kde) return '';
  return `<aside class="pruh-plocha" aria-label="Přidat na plochu">
    <span class="pp-ikona" aria-hidden="true">${maskot('vesele', { barva: '#5b4bdb' })}</span>
    <span class="pp-text"><b>Tik Ťak na plochu</b><small>Otevře se přes celý displej</small></span>
    <button class="tlacitko pp-pridat" data-akce="${kde === 'android' ? 'plocha-instaluj' : 'plocha-navod'}">📲 Přidat</button>
    <button class="ikona pp-zavrit" data-akce="plocha-skryj" aria-label="Teď ne">✕</button>
  </aside>`;
}

function pozadiRutiny(b) { return `style="--b:${b.hlavni};--bt:${b.tmava};--bs:${b.svetla}"`; }

function prehled() {
  const r = rutina(obr.id);
  if (!r) { obr = { typ: 'domu' }; return domu(); }
  const b = barva(r.barva);
  nastavBarvuListy(b.tmava);
  return `<div class="prehled barevne" ${pozadiRutiny(b)}>
    <header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět">←</button>
      <h1><span>${obrazek(r.emoji)}</span> ${esc(r.nazev)}</h1></header>
    <ol class="listky">${r.kroky.map((k, i) => `
      <li class="listek" style="--i:${i}"><span class="l-emoji">${obrazek(k.emoji)}</span><span class="l-nazev">${esc(k.nazev)}</span>
      ${k.min ? `<span class="l-min" title="Minimálně">🔒 ${formatCas(k.min)}</span>` : ''}<span class="l-cas">${formatCas(k.limit)}</span></li>`).join('')}
    </ol>
    <p class="souhrn">Celkem ${delkaRutiny(r)} min · až ⭐ ${r.kroky.length + 2}</p>
    <footer class="dole"><button class="velke-tlacitko start" data-akce="start" ${r.kroky.length ? '' : 'disabled'}>Jdeme na to! ▶</button></footer>
  </div>`;
}

function odpocet() {
  const b = barva(data.beh?.barva || obr.barva);
  return `<div class="odpocet barevne" ${pozadiRutiny(b)}><div class="odpocet-cislo" aria-live="assertive">${obr.n > 0 ? obr.n : 'Start!'}</div></div>`;
}

/** Kde v dole dítě právě je: vrstva kroku podle krumpáče. */
function vrstva(beh, i = beh.index) {
  const d = data.deti.find((x) => x.id === beh.diteId) || dite();
  return VRSTVY[vrstvaKroku(i, beh.kroky.length, stupen(d.svet.xp))];
}

function tecky(beh) {
  return beh.kroky.map((k, i) => {
    const v = beh.vysledky[i];
    const tr = i < beh.index ? (v?.stav === 'vcas' ? 'hotova' : v?.stav === 'pozde' ? 'pozde' : 'preskocena') : i === beh.index ? 'aktualni' : '';
    return `<span class="tecka ${tr}" style="--ruda:var(--t-${vrstva(beh, i).druh})" title="${esc(k.nazev)}">${i < beh.index && v?.stav === 'vcas' && !jsouKostky() ? '⭐' : ''}</span>`;
  }).join('');
}

function kruhCasu(min) {
  const O = 2 * Math.PI * 45, Oi = 2 * Math.PI * 37;
  return `<svg class="kruh" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="45" class="kruh-stopa"/>
          <circle cx="50" cy="50" r="45" class="kruh-cas" stroke-dasharray="${O}" stroke-dashoffset="0"/>
          ${min ? `<circle cx="50" cy="50" r="37" class="kruh-min-stopa"/><circle cx="50" cy="50" r="37" class="kruh-min" stroke-dasharray="${Oi}" stroke-dashoffset="${Oi}"/>` : ''}
        </svg>`;
}

// Kostičkový vzhled: místo kruhu rám ze 36 kostek, které postupně zhasínají (od horního středu po směru hodin).
const KOSTEK_CASU = 36;
function obvod(n) { // políčka obvodu čtverce n × n, od středu horní strany
  const o = [];
  for (let i = 0; i < n - 1; i++) o.push([i, 0]);
  for (let i = 0; i < n - 1; i++) o.push([n - 1, i]);
  for (let i = n - 1; i > 0; i--) o.push([i, n - 1]);
  for (let i = n - 1; i > 0; i--) o.push([0, i]);
  const od = Math.floor(n / 2);
  return [...o.slice(od), ...o.slice(0, od)];
}
function ramCasu(min) {
  const c = obvod(10).map(([x, y]) => `<rect class="kc" x="${x * 10 + 0.6}" y="${y * 10 + 0.6}" width="8.8" height="8.8"/>`).join('');
  const m = min ? obvod(12).map(([x, y]) => `<rect class="km" x="${12 + x * 6.45}" y="${12 + y * 6.45}" width="5" height="5"/>`).join('') : '';
  return `<svg class="kruh ram" viewBox="0 0 100 100" shape-rendering="crispEdges" aria-hidden="true"><rect class="kruh-stopa" x="0" y="0" width="100" height="100"/>${c}${m}</svg>`;
}

function krokObr() {
  const beh = data.beh;
  if (!beh || jeKonec(beh)) { obr = { typ: 'domu' }; return domu(); }
  const b = barva(beh.barva);
  nastavBarvuListy(b.tmava);
  const k = beh.kroky[beh.index];
  const dalsi = beh.kroky[beh.index + 1];
  const kdo = data.deti.find((x) => x.id === beh.diteId) || dite();
  return `<div class="krok barevne" ${pozadiRutiny(b).slice(0, -1)};--ruda:var(--t-${vrstva(beh).druh})">
    <header class="krok-horni">
      <div class="tecky" aria-label="Krok ${beh.index + 1} z ${beh.kroky.length}">${tecky(beh)}</div>
      <button class="kulate maly" data-akce="hudba" aria-label="${data.nastaveni.hudba ? 'Vypnout hudbu' : 'Zapnout hudbu'}">${data.nastaveni.hudba ? '🎵' : '🔇'}</button>
      <button class="kulate maly" data-akce="pauza" aria-label="Pauza"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="2" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="2" fill="currentColor"/></svg></button>
    </header>
    <div class="krok-telo">
      <div class="kruh-obal">
        <div class="stitek-vyprselo" hidden>⏰ Čas vypršel <b class="presCas"></b></div>
        ${jsouKostky() ? ramCasu(k.min) : kruhCasu(k.min)}
        ${jsouKostky() ? '<div class="blok"><div class="praskliny"></div></div>' : ''}
        <div class="kruh-stred">
          <div class="krok-emoji">${obrazek(k.emoji)}</div>
          <div class="krok-cas" aria-live="off">${formatCas(k.limit)}</div>
          <div class="krok-cas-popis">zbývá</div>
        </div>
        <div class="maskot-misto"><div class="maskot-obal">${jsouKostky() ? hrdina(kdo.avatar, KRUMPACE[stupen(kdo.svet.xp)], 'tezi') : maskot('vesele')}</div><p class="bublina maskot-bublina">${nahodne(TEXTY.maskot.vesele)}</p></div>
      </div>
      <div class="krok-ovladani">
        <h1 class="krok-nazev">${esc(k.nazev)}</h1>
        <p class="dalsi">${dalsi ? `Potom: <span>${obrazek(dalsi.emoji)}</span> ${esc(dalsi.nazev)}` : 'Poslední krok! 🏁'}</p>
        <button class="velke-tlacitko hotovo" data-akce="hotovo">
          <span class="hotovo-vypln"></span><span class="hotovo-text">Hotovo! ✓</span>
        </button>
      </div>
    </div>
    <div class="mezihra" hidden></div>
    ${beh.pauzaOd != null ? pauzaOverlay() : ''}
    ${zvuk.stav !== 'running' && data.nastaveni.hudba ? '<button class="zvuk-pruh" data-akce="odemkni-zvuk">🔈 Klepni pro hudbu</button>' : ''}
  </div>`;
}

function pauzaOverlay() {
  return `<div class="overlay pauza-overlay" role="dialog" aria-label="Pauza">
    <div class="karta-dialog">
      <div class="dialog-maskot">${maskot('spinka')}</div>
      <h2>Pauza</h2>
      <button class="velke-tlacitko" data-akce="pokracuj" autofocus>Pokračovat ▶</button>
      <button class="tlacitko druhe" data-akce="preskoc">⏭ Přeskočit krok</button>
      <button class="tlacitko podrz" data-podrz="ukoncit"><span class="podrz-vypln"></span><span>Podrž pro ukončení rutiny</span></button>
    </div>
  </div>`;
}

let posledniFaze = null, posledniNalada = null;
function aktualizujKrok() {
  const beh = data.beh;
  if (!beh || obr.typ !== 'krok' || jeKonec(beh)) return;
  const t = now();
  const s = stavKroku(beh, t);
  const q = (sel) => koren.querySelector(sel);
  const obal = q('.krok');
  if (!obal) return;
  // časovač
  const casEl = q('.krok-cas');
  casEl.textContent = s.vyprselo ? formatCas(s.zbyva, { presCas: true }) : formatCas(s.zbyva);
  q('.krok-cas-popis').textContent = s.vyprselo ? 'přes čas' : 'zbývá';
  const kruh = q('.kruh-cas');
  if (kruh) kruh.setAttribute('stroke-dashoffset', String(2 * Math.PI * 45 * (1 - s.pomer)));
  else {
    koren.querySelectorAll('.kc').forEach((x, i) => x.classList.toggle('zhasla', i >= Math.ceil(s.pomer * KOSTEK_CASU)));
    // blok praská, jak krok postupuje; rozpadne se až po „Hotovo“
    const pr = q('.praskliny'), st = Math.min(4, Math.floor((1 - s.pomer) * 5));
    if (pr && pr.dataset.st !== String(st)) { pr.dataset.st = st; pr.style.backgroundImage = st ? `var(--t-prask${st})` : 'none'; }
    koren.querySelectorAll('.km').forEach((x, i, v) => x.classList.toggle('sviti', i < Math.floor(s.pomerMin * v.length)));
  }
  const mi = q('.kruh-min');
  if (mi) { const Oi = 2 * Math.PI * 37; mi.setAttribute('stroke-dashoffset', String(Oi * (1 - s.pomerMin))); }
  if (posledniFaze !== s.faze || !obal.classList.contains('faze-' + s.faze)) {
    obal.classList.remove('faze-zelena', 'faze-zluta', 'faze-oranzova', 'faze-cervena');
    obal.classList.add('faze-' + s.faze);
    posledniFaze = s.faze;
  }
  const st = q('.stitek-vyprselo');
  st.hidden = !s.vyprselo;
  if (s.vyprselo) q('.presCas').textContent = formatCas(s.zbyva, { presCas: true });
  // tlačítko
  const tl = q('.hotovo');
  tl.classList.toggle('zamceno', !s.odemceno);
  q('.hotovo-text').textContent = s.odemceno ? 'Hotovo! ✓' : `🔒 Ještě ${formatCas(s.zbyvaMin)}`;
  q('.hotovo-vypln').style.transform = `scaleX(${s.odemceno ? 0 : s.pomerMin})`;
  // maskot
  const nalada = s.pauza ? 'spinka' : s.vyprselo ? 'hups' : s.faze === 'oranzova' ? 'pospes' : 'vesele';
  if (nalada !== posledniNalada) {
    const m = q('.maskot-obal');
    if (m && !jsouKostky()) m.innerHTML = maskot(nalada);
    const bub = q('.maskot-bublina');
    if (bub && posledniNalada !== null) bub.textContent = nahodne(TEXTY.maskot[nalada === 'hups' ? 'hups' : nalada === 'pospes' ? 'pospes' : 'vesele']);
    posledniNalada = nalada;
  }
  // hudba
  zvuk.nastavSpech(s.spech);
  if (!s.pauza && data.nastaveni.hudba && zvuk.stav === 'running') zvuk.hraj(beh.melodie);
  // události (ne během mezihry)
  if (t < beh.zacatek) return;
  const { udalosti: u, oznameno } = udalosti(beh, t);
  if (u.length) {
    data.beh = { ...beh, oznameno };
    ulozit();
    ohlas(u, s);
  }
}

function ohlas(u, s) {
  const H = TEXTY.hlas;
  if (u.includes('start')) { zvuk.efekt('start'); mluv(H.start(s.krok.nazev)); pop('.krok-emoji'); }
  if (u.includes('odemceno')) { zvuk.efekt('cink'); pop('.hotovo'); vibruj(60); if (!u.includes('start')) mluv(H.odemceno); }
  if (u.includes('pulka')) { mluv(H.pulka); pop('.maskot-obal'); }
  if (u.includes('t30')) { zvuk.efekt('tik'); mluv(H.t30); pop('.maskot-obal'); }
  if (u.includes('vyprselo')) { zvuk.efekt('vyprselo'); mluv(H.vyprselo); vibruj([200, 100, 200]); }
  else if (u.includes('pripomenuti')) { zvuk.efekt('tik'); mluv(H.pripomenuti(s.krok.nazev)); vibruj([120, 80, 120]); pop('.maskot-obal'); }
}

function pop(sel) {
  if (malyPohyb()) return;
  const el = koren.querySelector(sel);
  if (!el) return;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}

const ukoluRodice = () => data.kontrola.length + data.prani.length;

/** Doma: odemčená truhla, rutiny čekající na rodiče a běžící obnova PINu. */
function stavKontroly(d) {
  const t = data.truhly.filter((x) => x.diteId === d.id && !x.zamitnuto);
  const n = data.truhly.find((x) => x.diteId === d.id && x.zamitnuto);
  const c = data.kontrola.filter((x) => x.diteId === d.id);
  data.pin = stavPinu(data.pin, now());
  const zbyva = data.pin.obnovaOd ? Math.ceil((data.pin.obnovaOd + PIN_OBNOVA_MS - now()) / 3600_000) : 0;
  return `${t.length ? `<button class="stav-karta odemceno" data-akce="truhla-otevri" data-id="${t[0].id}">${truhla(true)}<span><b>Truhla je odemčená!</b><small>${esc(t[0].nazev)} – otevři ji</small></span></button>` : ''}
    ${n ? `<button class="stav-karta varovani" data-akce="truhla-otevri" data-id="${n.id}">${truhla(true)}<span><b>Truhla zůstala zavřená</b><small>${esc(n.nazev)} – zkus to znovu</small></span></button>` : ''}
    ${c.length ? `<button class="stav-karta" data-akce="kontrola-seznam">${truhla(true)}<span><b>Truhla čeká na rodiče</b><small>${esc(c[0].nazev)}${c.length > 1 ? ` a ${c.length - 1} další` : ''}</small></span></button>` : ''}
    ${data.pin.otisk ? '' : '<button class="stav-karta" data-akce="zamek"><span><b>🔑 Rodiče, nastavte si PIN</b><small>Bez něj si body potvrdí kdokoli.</small></span></button>'}
    ${zbyva ? `<button class="stav-karta varovani" data-akce="zamek"><span><b>Někdo ruší rodičovský PIN</b><small>Zruší se za ${zbyva} h. Rodiče: zadáním PINu to zastavíte.</small></span></button>` : ''}`;
}

/** Konec rutiny: truhla je zamčená, dokud rodič neprojde kroky. */
function cekani() {
  const z = data.kontrola.find((x) => x.id === obr.id);
  if (!z) { obr = { typ: 'domu' }; return domu(); }
  const d = data.deti.find((x) => x.id === z.diteId) || dite();
  const b = barva(z.barva);
  nastavBarvuListy(b.tmava);
  const v = ohodnotZaznam(z);
  return `<div class="cil cekani barevne" ${pozadiRutiny(b)}>
    <div class="truhla-scena">${truhla(true)}${jsouKostky() ? hrdina(d.avatar, KRUMPACE[stupen(d.svet.xp)], 'raduje') : `<div class="cil-maskot">${maskot('hura')}</div>`}</div>
    <h1>Hotovo, ${esc(d.jmeno)}!</h1>
    <p class="cil-kostky">Zavolej rodiče, ať truhlu odemkne.</p>
    <ul class="cil-souhrn"><li>Stihnuto <b>${v.vcas} z ${v.celkem}</b></li><li>V truhle čeká až <b>⭐ ${v.hvezdy}</b></li></ul>
    <footer class="dole"><button class="velke-tlacitko" data-akce="kontrola-hned" data-id="${z.id}">🔑 Jsem rodič</button>
      <button class="tlacitko cil-domu" data-akce="domu">Domů 🏠</button></footer>
  </div>`;
}

/** Rodič truhlu neotevřel: žádné body, dítě to může dodělat a zkusit znovu. */
function zamitnuto() {
  const d = data.deti.find((x) => x.id === obr.diteId) || dite();
  const b = barva(obr.barva);
  nastavBarvuListy(b.tmava);
  return `<div class="cil cekani barevne" ${pozadiRutiny(b)}>
    <div class="truhla-scena">${truhla(true)}${jsouKostky() ? hrdina(d.avatar, KRUMPACE[stupen(d.svet.xp)], 'stoji') : `<div class="cil-maskot">${maskot('vesele')}</div>`}</div>
    <h1>Ještě to není ono</h1>
    <p class="cil-kostky">Truhla zůstala zavřená. Domluv se s rodiči, co dodělat, a zkus to znovu.</p>
    <footer class="dole">${rutina(obr.rutinaId) ? `<button class="velke-tlacitko" data-akce="prehled" data-id="${esc(obr.rutinaId)}">Zkusit znovu ▶</button>` : ''}
      <button class="tlacitko cil-domu" data-akce="domu">Domů 🏠</button></footer>
  </div>`;
}

const STAV_KROKU = { vcas: 'včas', pozde: 'pozdě' };

/** Rodič projde kroky a neudělané vypne. */
function kontrolaObr() {
  const z = data.kontrola.find((x) => x.id === obr.id);
  if (!z) { obr = { typ: 'rodic', zalozka: 'kontrola' }; return rodic(); }
  const d = data.deti.find((x) => x.id === z.diteId);
  const v = ohodnotZaznam(z, obr.neuznane);
  return `<div class="rodic-obr">
    <header class="lista"><button class="kulate" data-akce="kontrola-zpet" aria-label="Zpět">←</button><h1>${esc(d.jmeno)}: ${esc(z.nazev)}</h1></header>
    <p class="kontrola-uvod">Je to opravdu hotové? Co není, to vypni.</p>
    <ul class="seznam">${z.kroky.map((k, i) => (k.stav === 'preskoceno'
      ? `<li class="radek"><span class="r-emoji">${esc(k.emoji)}</span><span class="r-text"><b>${esc(k.nazev)}</b><small>přeskočeno, bez hvězdičky</small></span></li>`
      : `<li><label class="radek kontrola-krok"><span class="r-emoji">${esc(k.emoji)}</span>
        <span class="r-text"><b>${esc(k.nazev)}</b><small>${STAV_KROKU[k.stav]}, za ${formatCas(k.trvani)}</small>${podezreleRychle(k) ? '<small class="rychle">⚡ podezřele rychle</small>' : ''}</span>
        <input type="checkbox" role="switch" class="prepinac" data-pole="kontrola-krok" data-id="${i}" ${obr.neuznane.includes(i) ? '' : 'checked'} aria-label="Uznat: ${esc(k.nazev)}"></label></li>`)).join('')}</ul>
    <button class="velke-tlacitko" data-akce="kontrola-potvrd">Potvrdit ⭐ ${v.hvezdy}</button>
    <button class="tlacitko nebezpecne zamitnout" data-akce="kontrola-zamitni">Zamítnout truhlu</button>
    ${v.bonus ? `<p class="kontrola-uvod">Z toho bonus za všechno včas: ${v.bonus}.</p>` : ''}
  </div>`;
}

function potvrdKontrolu() {
  const z = data.kontrola.find((x) => x.id === obr.id);
  const i = data.deti.findIndex((x) => x.id === z?.diteId);
  if (i < 0) return;
  const { dite: d, truhla: t, v } = potvrdZaznam(z, data.deti[i], obr.neuznane, data.rekordy[z.rutinaId] ?? null);
  data.deti[i] = d;
  if (v.novyRekord) data.rekordy[z.rutinaId] = v.cas;
  data.historie.unshift({ datum: z.datum, nazev: z.nazev, emoji: z.emoji, jmeno: d.jmeno, hvezdy: v.hvezdy, vcas: v.vcas, celkem: v.celkem, cas: v.cas });
  data.historie = data.historie.slice(0, 30);
  data.kontrola = data.kontrola.filter((x) => x !== z);
  data.truhly.push(t);
  ulozit();
  if (obr.hned) otevriTruhlu(t.id);
  else { obr = { typ: 'rodic', zalozka: 'kontrola' }; render(); }
}

function zamitniKontrolu() {
  const z = data.kontrola.find((x) => x.id === obr.id);
  if (!z) return;
  const v = ohodnotZaznam(z, z.kroky.map((_, i) => i));
  data.historie.unshift({ datum: z.datum, nazev: z.nazev, emoji: z.emoji, jmeno: data.deti.find((x) => x.id === z.diteId)?.jmeno || '', hvezdy: 0, vcas: 0, celkem: v.celkem, cas: v.cas, zamitnuto: true });
  data.historie = data.historie.slice(0, 30);
  data.kontrola = data.kontrola.filter((x) => x !== z);
  data.truhly.push(zamitniZaznam(z));
  ulozit();
  if (obr.hned) otevriTruhlu(z.id);
  else obr = { typ: 'rodic', zalozka: 'kontrola' };
}

function otevriTruhlu(id) {
  const t = data.truhly.find((x) => x.id === id);
  if (!t) { obr = { typ: 'domu' }; render(); return; }
  data.truhly = data.truhly.filter((x) => x !== t);
  ulozit();
  if (t.zamitnuto) { obr = { typ: 'zamitnuto', diteId: t.diteId, rutinaId: t.rutinaId, barva: t.barva }; render(); return; }
  obr = { typ: 'cil', vysledek: t.vysledek, kostky: t.kostky, vytezeno: t.vytezeno, novyKrumpac: t.novyKrumpac, barva: t.barva, diteId: t.diteId };
  zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); zvuk.efekt('fanfara');
  render();
  if (t.vysledek.uznano) konfety(80);
}

function rodicKontrola() {
  if (!data.kontrola.length) return '<p class="prazdne">Nic nečeká na kontrolu. Body se dětem připíšou, až tady rutinu potvrdíš.</p>';
  return `<ul class="seznam">${data.kontrola.map((z) => `<li class="radek kontrola-radek"><span class="r-emoji">${esc(z.emoji)}</span>
    <span class="r-text"><b>${esc(z.nazev)}</b>
      <small>${esc(data.deti.find((d) => d.id === z.diteId)?.jmeno || '')} · ${new Date(z.datum).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })} · až ⭐ ${ohodnotZaznam(z).hvezdy}</small>
      ${z.kroky.some(podezreleRychle) ? '<small class="rychle">⚡ něco podezřele rychle</small>' : ''}</span>
    <button class="tlacitko maly" data-akce="kontrola-otevri" data-id="${z.id}" aria-label="Zkontrolovat ${esc(z.nazev)}">Zkontrolovat</button></li>`).join('')}</ul>`;
}

function truhla(zamcena = false) {
  const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  if (zamcena) return `<svg class="truhla zamcena" viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true">
    ${r(1, 3, 14, 11, '#1d1f2b')}${r(2, 4, 12, 9, '#a8672c')}${r(2, 4, 12, 1, '#c9833f')}${r(2, 7, 12, 1, '#1d1f2b')}${r(2, 10, 12, 1, '#7c4818')}
    ${r(6, 6, 4, 4, '#1d1f2b')}${r(6, 7, 4, 3, '#ffd43b')}${r(7, 5, 2, 1, '#c3cad6')}${r(7, 8, 2, 1, '#80531f')}</svg>`;
  return `<svg class="truhla" viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true">
    <g class="truhla-viko">${r(1, 1, 14, 5, '#1d1f2b')}${r(2, 2, 12, 3, '#a8672c')}${r(2, 2, 12, 1, '#c9833f')}${r(7, 3, 2, 3, '#ffd43b')}</g>
    ${r(2, 5, 12, 2, '#fff3a6')}${r(3, 4, 2, 2, '#c79bff')}${r(7, 4, 3, 2, '#ffd43b')}${r(11, 5, 2, 1, '#8ff5ff')}
    ${r(1, 6, 14, 8, '#1d1f2b')}${r(2, 7, 12, 6, '#a8672c')}${r(2, 9, 12, 1, '#7c4818')}${r(7, 7, 2, 2, '#e0a418')}</svg>`;
}

function cil() {
  const v = obr.vysledek;
  const b = barva(obr.barva);
  nastavBarvuListy(b.tmava);
  const d = data.deti.find((x) => x.id === obr.diteId) || dite();
  return `<div class="cil barevne" ${pozadiRutiny(b)}>
    ${jsouKostky() ? `<div class="truhla-scena">${truhla()}${hrdina(d.avatar, KRUMPACE[stupen(d.svet.xp)], 'raduje')}</div>
    <div class="korist" aria-hidden="true">${obr.vytezeno.slice(0, 12).map((x, i) => `<i style="--i:${i};background-image:var(--t-${x})"></i>`).join('')}</div>`
      : `<div class="pohar">🏆</div><div class="cil-maskot">${maskot('hura')}</div>`}
    <h1>${v.uznano ? `Hotovo, ${esc(d.jmeno)}!` : 'Příště to dáš!'}</h1>
    <p class="cil-hvezdy" aria-label="Získáno ${v.hvezdy} hvězdiček">${'⭐'.repeat(Math.min(v.hvezdy, 12))}${v.hvezdy > 12 ? ` ×${v.hvezdy}` : ''}${v.hvezdy === 0 ? '👍' : ''}</p>
    ${obr.kostky ? `<p class="cil-kostky">${kostka} +${obr.kostky} ${tvar(obr.kostky, 'kostka', 'kostky', 'kostek')} do tvého světa</p>` : ''}
    ${obr.novyKrumpac ? `<div class="novy-krumpac">${krumpac(KRUMPACE[stupen(d.svet.xp)])}<p><b>${KRUMPACE[stupen(d.svet.xp)].nazev}!</b>Dostaneš se hlouběji a máš nové kostky:
      ${[...KRUMPACE[stupen(d.svet.xp)].kostky].map((z) => `<i class="kostka-ikona" style="background-image:var(--t-${DRUHY[z]})"></i>`).join(' ')}</p></div>` : ''}
    <ul class="cil-souhrn">
      <li>Stihnuto <b>${v.vcas} z ${v.celkem}</b>${v.vseVcas ? ' – všechno! 🎉' : ''}</li>
      ${v.bonus ? `<li>Bonus za všechno včas <b>+${v.bonus} ⭐</b></li>` : ''}
      <li>Čas <b>${formatCas(v.cas)}</b>${v.novyRekord ? ' <span class="rekord">Nový rekord! 🏆</span>' : ''}</li>
      <li>Celkem máš <b>⭐ ${d.hvezdy}</b></li>
    </ul>
    <footer class="dole">${d.svet.kostky
      ? '<button class="velke-tlacitko" data-akce="svet-z-cile" autofocus>Jdu stavět! ▶</button><button class="tlacitko cil-domu" data-akce="domu">Domů 🏠</button>'
      : '<button class="velke-tlacitko" data-akce="domu" autofocus>Domů 🏠</button>'}</footer>
  </div>`;
}

// ───────────────────────── rodičovská část ─────────────────────────

// Rodičovský PIN. obr = { typ: 'zamek', rezim: 'zadat' | 'novy' | 'znovu', zadano, cil: obrazovka po odemčení }
const ZAMEK_TEXT = { zadat: 'Zadej rodičovský PIN', novy: 'Nastav si rodičovský PIN', znovu: 'Zadej PIN ještě jednou' };
let blokCasovac = null;

function zamek() {
  const zbyva = data.pin.blokDo - now();
  const blok = obr.rezim === 'zadat' && zbyva > 0;
  clearTimeout(blokCasovac);
  if (blok) blokCasovac = setTimeout(() => { if (obr.typ === 'zamek' && !modal) render(); }, Math.min(zbyva + 20, 1000));
  const klavesa = (z, popis = z) => `<button class="tlacitko velke-cislo" data-akce="pin-klavesa" data-hodnota="${z}" aria-label="${popis}" ${blok ? 'disabled' : ''}>${z}</button>`;
  return `<div class="rodic-obr zamek">
    <header class="lista"><button class="kulate" data-akce="zamek-zpet" aria-label="Zpět">←</button><h1>Jen pro rodiče 🔒</h1></header>
    <p class="zamek-otazka">${ZAMEK_TEXT[obr.rezim]}</p>
    ${obr.rezim === 'novy' ? '<p class="kontrola-uvod">4 číslice, které dítě nezná. Budeš je potřebovat k nastavení a k potvrzení bodů.</p>' : ''}
    <div class="pin-tecky" role="status" aria-label="Zadáno ${obr.zadano.length} ze 4">${[0, 1, 2, 3].map((i) => `<i class="${i < obr.zadano.length ? 'plna' : ''}"></i>`).join('')}</div>
    <p class="chyba" role="alert">${blok ? `Moc pokusů. Zkus to za ${formatCas(zbyva / 1000)}.` : esc(obr.chyba || '')}</p>
    <div class="zamek-moznosti">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => klavesa(n)).join('')}<span></span>${klavesa(0)}${klavesa('⌫', 'Smazat číslici')}</div>
    ${obr.rezim === 'zadat' ? `<button class="tlacitko druhe zapomenuty" data-akce="pin-zapomenuty" ${data.pin.obnovaOd ? 'disabled' : ''}>${data.pin.obnovaOd ? 'PIN se už ruší' : 'Zapomenutý PIN'}</button>` : ''}
  </div>`;
}

function ukazZamek(cil = { typ: 'rodic' }) {
  data.pin = stavPinu(data.pin, now());
  obr = { typ: 'zamek', rezim: data.pin.otisk ? 'zadat' : 'novy', zadano: '', cil };
  render();
}

function pinKlavesa(z) {
  const zadano = z === '⌫' ? obr.zadano.slice(0, -1) : (obr.zadano + z).slice(0, 4);
  obr = { ...obr, zadano, chyba: '' };
  if (zadano.length < 4) { render(); return; }
  if (obr.rezim === 'zadat') {
    const { ok, stav } = overPin(data.pin, zadano, now());
    data.pin = stav; ulozit();
    if (ok) { vstupRodice(obr.cil); return; }
    obr = { ...obr, zadano: '', chyba: 'Špatný PIN.' };
  } else if (obr.rezim === 'novy') {
    const vada = vadaPinu(zadano);
    obr = vada ? { ...obr, zadano: '', chyba: vada } : { ...obr, rezim: 'znovu', zadano: '', prvni: zadano };
  } else if (zadano === obr.prvni) {
    data.pin = nastavPin(zadano); ulozit(); vstupRodice(obr.cil); return;
  } else obr = { ...obr, rezim: 'novy', zadano: '', prvni: null, chyba: 'PINy se neshodují, zkus to znovu.' };
  render();
}

function vstupRodice(cil) {
  obr = cil.typ === 'rodic' && !cil.zalozka ? { typ: 'rodic', zalozka: data.kontrola.length ? 'kontrola' : 'rutiny' } : cil;
  render();
}

const ZALOZKY = { kontrola: 'Ke kontrole', rutiny: 'Rutiny', deti: 'Děti', odmeny: 'Odměny', nastaveni: 'Nastavení', historie: 'Historie' };

function rodic() {
  const z = obr.zalozka || 'rutiny';
  const obsah = { kontrola: rodicKontrola, rutiny: rodicRutiny, deti: rodicDeti, odmeny: rodicOdmeny, nastaveni: rodicNastaveni, historie: rodicHistorie }[z]();
  return `<div class="rodic-obr">
    <header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět domů">←</button><h1>Pro rodiče</h1></header>
    <nav class="zalozky" role="tablist">${Object.entries(ZALOZKY).map(([k, n]) =>
      `<button role="tab" aria-selected="${k === z}" class="zalozka ${k === z ? 'aktivni' : ''}" data-akce="zalozka" data-id="${k}">${n}${k === 'kontrola' && data.kontrola.length ? ` (${data.kontrola.length})` : ''}</button>`).join('')}</nav>
    <section class="rodic-obsah">${obsah}</section>
  </div>`;
}

function rodicRutiny() {
  return `<ul class="seznam">${data.rutiny.map((r, i) => `
    <li class="radek"><span class="r-emoji" style="background:${barva(r.barva).hlavni}">${r.emoji}</span>
      <button class="r-text r-upravit" data-akce="editor" data-id="${r.id}" aria-label="Upravit ${esc(r.nazev)}"><b>${esc(r.nazev)}</b><small>${r.kroky.length} kroků · ${delkaRutiny(r)} min · ${MELODIE[r.melodie]} · ✎ upravit</small></button>
      <span class="r-akce">
        <button class="ikona" data-akce="rutina-posun" data-id="${r.id}" data-smer="-1" aria-label="Posunout nahoru" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button class="ikona" data-akce="rutina-posun" data-id="${r.id}" data-smer="1" aria-label="Posunout dolů" ${i === data.rutiny.length - 1 ? 'disabled' : ''}>▼</button>
        <button class="ikona" data-akce="rutina-duplikuj" data-id="${r.id}" aria-label="Duplikovat ${esc(r.nazev)}">⧉</button>
      </span></li>`).join('')}
  </ul>
  <button class="tlacitko pridat" data-akce="rutina-nova">＋ Nová rutina</button>`;
}

function rodicDeti() {
  return `<ul class="seznam">${data.deti.map((d) => `
    <li class="radek dite-radek">
      <button class="avatar-volba" data-akce="dite-avatar" data-id="${d.id}" aria-label="Změnit obrázek">${d.avatar}</button>
      <label class="r-text"><span class="sr">Jméno</span><input class="pole" data-pole="dite-jmeno" data-id="${d.id}" value="${esc(d.jmeno)}" maxlength="20" aria-label="Jméno dítěte"></label>
      <span class="r-akce"><span class="hvezdy-pocet">⭐ ${d.hvezdy}</span>
        <button class="ikona" data-akce="dite-nuluj" data-id="${d.id}" aria-label="Vynulovat hvězdičky">↺</button>
        ${data.deti.length > 1 ? `<button class="ikona" data-akce="dite-smaz" data-id="${d.id}" aria-label="Smazat ${esc(d.jmeno)}">🗑</button>` : ''}</span>
    </li>`).join('')}
  </ul>
  <button class="tlacitko pridat" data-akce="dite-nove">＋ Přidat dítě</button>`;
}

function prepinac(pole, popis, hodnota) {
  return `<label class="prepinac-radek"><span>${popis}</span>
    <input type="checkbox" role="switch" class="prepinac" data-pole="${pole}" ${hodnota ? 'checked' : ''}></label>`;
}

function rodicNastaveni() {
  const n = data.nastaveni;
  return `<div class="nastaveni">
    <div class="prepinac-radek"><span>🧱 Vzhled</span><span class="melodie">${Object.entries(VZHLEDY).map(([k, x]) =>
      `<button class="chip ${k === n.vzhled ? 'vybrane' : ''}" data-akce="vzhled" data-id="${k}" aria-pressed="${k === n.vzhled}">${x}</button>`).join('')}</span></div>
    ${prepinac('hudba', '🎵 Hudba při rutině', n.hudba)}
    <label class="prepinac-radek"><span>🔊 Hlasitost</span><input type="range" min="0" max="1" step="0.1" value="${n.hlasitost}" data-pole="hlasitost" aria-label="Hlasitost"></label>
    ${prepinac('hlas', '🗣️ Hlas čte kroky', n.hlas)}
    ${prepinac('vibrace', '📳 Vibrace', n.vibrace)}
    <button class="tlacitko druhe" data-akce="pin-zmenit">🔒 Změnit rodičovský PIN</button>
    <button class="tlacitko druhe" data-akce="test-zvuku">▶ Vyzkoušet zvuk</button>
    <button class="tlacitko nebezpecne" data-akce="obnovit-vychozi">Obnovit výchozí rutiny</button>
    <div class="info">
      <h3>Na plochu telefonu</h3>
      ${naPlose() ? '<p>✓ Tik Ťak běží z plochy.</p>' : instalace ? '<button class="tlacitko" data-akce="plocha-instaluj">📲 Přidat na plochu</button>' : ''}
      <p><b>iPhone:</b> v Safari Sdílet ⬆ → Přidat na plochu. <b>Android:</b> v Chrome ⋮ → Přidat na plochu / Instalovat.</p>
      <p>Data zůstávají jen v tomto zařízení. Verze ${VERZE}.</p>
    </div>
  </div>`;
}

function rodicHistorie() {
  if (!data.historie.length) return '<p class="prazdne">Zatím žádná dokončená rutina.</p>';
  return `<ul class="seznam historie">${data.historie.map((h) => `
    <li class="radek"><span class="r-emoji">${h.emoji || '⭐'}</span>
    <span class="r-text"><b>${esc(h.nazev)}</b><small>${new Date(h.datum).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${esc(h.jmeno)}</small></span>
    <span class="r-akce"><small>${h.zamitnuto ? 'zamítnuto' : `${h.vcas}/${h.celkem}`} · ${formatCas(h.cas)}</small> <b>⭐ ${h.hvezdy}</b></span></li>`).join('')}</ul>`;
}

function stepper(akce, id, hodnota, popis, vypnuto = false) {
  return `<div class="stepper" role="group" aria-label="${popis}">
    <button class="ikona" data-akce="${akce}" data-id="${id}" data-smer="-1" aria-label="${popis} méně" ${vypnuto ? 'disabled' : ''}>−</button>
    <output>${formatCas(hodnota)}</output>
    <button class="ikona" data-akce="${akce}" data-id="${id}" data-smer="1" aria-label="${popis} více" ${vypnuto ? 'disabled' : ''}>＋</button></div>`;
}

function editor() {
  const r = rutina(obr.id);
  if (!r) { obr = { typ: 'rodic' }; return rodic(); }
  const b = barva(r.barva);
  return `<div class="rodic-obr editor">
    <header class="lista"><button class="kulate" data-akce="rodic" aria-label="Zpět na rutiny">←</button><h1>Upravit rutinu</h1></header>
    <section class="editor-hlava karta">
      <label class="pole-radek"><span>Název</span><input class="pole" data-pole="rutina-nazev" value="${esc(r.nazev)}" maxlength="30"></label>
      <div class="pole-radek"><span>Obrázek</span><button class="emoji-volba" data-akce="rutina-emoji" style="background:${b.hlavni}" aria-label="Změnit obrázek rutiny">${r.emoji}</button></div>
      <div class="pole-radek"><span>Barva</span><div class="barvy">${Object.entries(BARVY).map(([k, x]) =>
        `<button class="barva-volba ${k === r.barva ? 'vybrane' : ''}" data-akce="rutina-barva" data-id="${k}" style="background:${x.hlavni}" aria-label="${x.nazev}" aria-pressed="${k === r.barva}"></button>`).join('')}</div></div>
      <div class="pole-radek"><span>Melodie</span><div class="melodie">${Object.entries(MELODIE).map(([k, n]) =>
        `<button class="chip ${k === r.melodie ? 'vybrane' : ''}" data-akce="rutina-melodie" data-id="${k}" aria-pressed="${k === r.melodie}">${n}</button>`).join('')}
        <button class="ikona" data-akce="ukazka-melodie" aria-label="Přehrát ukázku">▶</button></div></div>
    </section>
    <h2>Kroky</h2>
    <ol class="kroky-editor">${r.kroky.map((k, i) => `
      <li class="karta krok-radek ${obr.rozbaleny === k.id ? 'rozbaleny' : ''}">
        <button class="krok-souhrn" data-akce="rozbal-krok" data-id="${k.id}" aria-expanded="${obr.rozbaleny === k.id}">
          <span class="ks-emoji">${k.emoji}</span><span class="ks-nazev">${esc(k.nazev)}</span>
          <span class="ks-cas">${k.min ? '🔒' + formatCas(k.min) + ' · ' : ''}${formatCas(k.limit)}</span></button>
        ${obr.rozbaleny === k.id ? `<div class="krok-detail">
          <label class="pole-radek"><span>Název</span><input class="pole" data-pole="krok-nazev" data-id="${k.id}" value="${esc(k.nazev)}" maxlength="30"></label>
          <div class="pole-radek"><span>Obrázek</span><button class="emoji-volba" data-akce="krok-emoji" data-id="${k.id}" aria-label="Změnit obrázek kroku">${k.emoji}</button></div>
          <div class="pole-radek"><span>Čas na splnění</span>${stepper('krok-limit', k.id, k.limit, 'Čas')}</div>
          <label class="pole-radek"><span>Minimální čas</span><input type="checkbox" role="switch" class="prepinac" data-pole="krok-min-zap" data-id="${k.id}" ${k.min ? 'checked' : ''} aria-label="Minimální čas"></label>
          ${k.min ? `<div class="pole-radek"><span>Dřív nejde odkliknout</span>${stepper('krok-min', k.id, k.min, 'Minimum')}</div>` : ''}
          <div class="krok-akce">
            <button class="ikona" data-akce="krok-posun" data-id="${k.id}" data-smer="-1" ${i === 0 ? 'disabled' : ''} aria-label="Posunout nahoru">▲</button>
            <button class="ikona" data-akce="krok-posun" data-id="${k.id}" data-smer="1" ${i === r.kroky.length - 1 ? 'disabled' : ''} aria-label="Posunout dolů">▼</button>
            <button class="tlacitko nebezpecne maly" data-akce="krok-smaz" data-id="${k.id}">🗑 Smazat krok</button>
          </div></div>` : ''}
      </li>`).join('')}
    </ol>
    <button class="tlacitko pridat" data-akce="krok-novy">＋ Přidat krok</button>
    <button class="tlacitko nebezpecne" data-akce="rutina-smaz">🗑 Smazat rutinu</button>
  </div>`;
}

// ───────────────────────── modální okna ─────────────────────────

function vykresliModal() {
  if (modal.typ === 'potvrd') {
    return `<div class="overlay" role="dialog" aria-modal="true" aria-label="Potvrzení"><div class="karta-dialog svetly">
      <p class="dialog-text">${esc(modal.text)}</p>
      <div class="dialog-tlacitka"><button class="tlacitko druhe" data-akce="modal-ne">Zpět</button>
      <button class="tlacitko ${modal.ok ? 'chci' : 'nebezpecne'}" data-akce="modal-ano" autofocus>${esc(modal.ano || 'Ano')}</button></div></div></div>`;
  }
  if (modal.typ === 'plocha') {
    return `<div class="overlay" role="dialog" aria-modal="true" aria-label="Přidat na plochu"><div class="karta-dialog svetly navod-plocha">
      <h2>Na plochu iPhonu</h2>
      <ol>
        <li><span class="nk">1</span><span>Dole v Safari klepni na <b>Sdílet</b> <svg viewBox="0 0 24 24" width="22" height="22" aria-label="ikona Sdílet"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="#1e88e5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 11H5v10h14V11h-1" fill="none" stroke="#1e88e5" stroke-width="2.2" stroke-linecap="round"/></svg></span></li>
        <li><span class="nk">2</span><span>Sjeď níž a vyber <b>Přidat na plochu</b> ➕</span></li>
        <li><span class="nk">3</span><span>Vpravo nahoře klepni na <b>Přidat</b></span></li>
      </ol>
      <p class="navod-pozn">Pak spouštěj Tik Ťak ikonou budíku. Jména dětí a rutiny nastav až tam – appka na ploše má vlastní paměť.</p>
      <button class="tlacitko druhe" data-akce="modal-ne" autofocus>Rozumím</button></div></div>`;
  }
  if (modal.typ === 'emoji') {
    return `<div class="overlay" role="dialog" aria-modal="true" aria-label="Vyber obrázek"><div class="karta-dialog svetly">
      <h2>Vyber obrázek</h2>
      <div class="emoji-mrizka">${modal.moznosti.map((e) => `<button class="emoji-btn" data-akce="emoji-vyber" data-hodnota="${e}">${e}</button>`).join('')}</div>
      <button class="tlacitko druhe" data-akce="modal-ne">Zavřít</button></div></div>`;
  }
  return '';
}

// ───────────────────────── průběh rutiny ─────────────────────────

function spustOdpocet() {
  const r = rutina(obr.id);
  if (!r || !r.kroky.length) return;
  zvuk.nastavHlasitost(data.nastaveni.hlasitost);
  zvuk.odemkni();
  // „rozmluvit“ syntézu řeči v rámci klepnutí (iOS)
  try { if (data.nastaveni.hlas && globalThis.speechSynthesis) speechSynthesis.getVoices(); } catch {}
  let n = 3;
  obr = { typ: 'odpocet', n, id: r.id, barva: r.barva };
  render();
  zvuk.efekt('tik');
  const krok = () => {
    n--;
    if (obr.typ !== 'odpocet') return;
    if (n >= 0) { obr = { ...obr, n }; render(); zvuk.efekt(n === 0 ? 'start' : 'tik'); setTimeout(krok, n === 0 ? 600 : 800); }
    else zacniBeh(r);
  };
  setTimeout(krok, 800);
}

function zacniBeh(r) {
  data.beh = zahajBeh(r, dite().id, now());
  ulozit();
  posledniFaze = posledniNalada = null;
  obr = { typ: 'krok' };
  if (data.nastaveni.hudba) zvuk.hraj(r.melodie);
  drzDisplej(true);
  render();
}

function hotovo(tlacitko) {
  const t = now();
  const beh = data.beh;
  if (!beh || t < beh.zacatek) return; // během mezihry
  const s = stavKroku(beh, t);
  if (!s.odemceno) {
    zvuk.efekt('bup');
    mluv(TEXTY.hlas.zamceno);
    vibruj(40);
    if (!malyPohyb()) { tlacitko.classList.remove('treseni'); void tlacitko.offsetWidth; tlacitko.classList.add('treseni'); }
    return;
  }
  const v = dokonciKrok(beh, t);
  if (!v) return;
  data.beh = v.beh;
  ulozit();
  vibruj(50);
  zvuk.efekt('hotovo');
  if (jeKonec(data.beh)) { dokonciRutinu(); return; }
  ukazMezihru(v.vysledek.stav === 'vcas', vrstva(beh));
}

function ukazMezihru(vcas, ruda) {
  const m = koren.querySelector('.mezihra');
  if (m) {
    m.innerHTML = `<div class="mezihra-obsah">${vcas ? `<span class="leti-hvezda">${obrazek('⭐')}</span><b>+1</b>` : `<span class="leti-hvezda">${obrazek('👍')}</span>`}
      <p>${nahodne(vcas ? TEXTY.pochvaly : TEXTY.pozde)}</p>${jsouKostky() ? `<p class="vytezeno"><i class="kostka-ikona" style="background-image:var(--t-${ruda.druh})"></i> Máš ${ruda.nazev}!</p>` : ''}</div>`;
    m.hidden = false;
  }
  if (jsouKostky()) { koren.querySelector('.kruh-obal')?.classList.add('rozbito'); ulomky(ruda.druh); }
  else if (vcas) konfety(28);
  posledniFaze = posledniNalada = null;
  setTimeout(() => { if (obr.typ === 'krok') render(); }, MEZIHRA_MS);
}

function dokonciRutinu() {
  const beh = data.beh;
  const d = data.deti.find((x) => x.id === beh.diteId) || dite();
  // body připíše až rodič (potvrdKontrolu); do té doby rutina jen čeká
  const zaznam = keKontrole({ ...beh, diteId: d.id }, noveId('z'), now());
  const neco = zaznam.kroky.some((k) => k.stav !== 'preskoceno');
  if (neco) data.kontrola.push(zaznam);
  data.beh = null;
  ulozit();
  zvuk.zastav();
  drzDisplej(false);
  if (!neco) { obr = { typ: 'domu' }; render(); return; }
  zvuk.efekt('fanfara');
  mluv(TEXTY.hlas.cil(d.jmeno));
  obr = { typ: 'cekani', id: zaznam.id };
  render();
  konfety(80);
}

/** Úlomky vytěženého bloku se rozletí od středu. */
function ulomky(druh) {
  const k = koren.querySelector('.kruh-obal')?.getBoundingClientRect();
  if (!k || malyPohyb()) return;
  const obal = document.createElement('div');
  obal.className = 'konfety';
  obal.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 24; i++) {
    const c = document.createElement('b');
    const uhel = Math.random() * Math.PI * 2, dal = 60 + Math.random() * 130;
    c.style.cssText = `left:${k.left + k.width / 2 + (Math.random() - 0.5) * k.width * 0.5}px;top:${k.top + k.height / 2 + (Math.random() - 0.5) * k.height * 0.5}px;background-image:var(--t-${druh});
      --x:${Math.cos(uhel) * dal}px;--y:${Math.sin(uhel) * dal - 40}px`;
    obal.appendChild(c);
  }
  document.body.appendChild(obal);
  setTimeout(() => obal.remove(), 1200);
}

function konfety(pocet) {
  if (malyPohyb()) return;
  const barvy = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff9f1c', '#9b5de5', '#fff'];
  const obal = document.createElement('div');
  obal.className = 'konfety';
  obal.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < pocet; i++) {
    const c = document.createElement('i');
    c.style.cssText = `left:${Math.random() * 100}%;background:${nahodne(barvy)};animation-delay:${Math.random() * 0.3}s;
      --x:${(Math.random() - 0.5) * 140}px;--r:${Math.random() * 720 - 360}deg;animation-duration:${1 + Math.random() * 0.8}s`;
    obal.appendChild(c);
  }
  document.body.appendChild(obal);
  setTimeout(() => obal.remove(), 2200);
}

function nastavPauzu(ano) {
  if (!data.beh) return;
  data.beh = ano ? pauza(data.beh, now()) : pokracuj(data.beh, now());
  ulozit();
  if (ano) zvuk.zastav(); else if (data.nastaveni.hudba) { zvuk.odemkni(); zvuk.hraj(data.beh.melodie); }
  posledniNalada = null;
  render();
}

function ukoncitBeh() {
  data.beh = null;
  ulozit();
  zvuk.zastav();
  drzDisplej(false);
  obr = { typ: 'domu' };
  render();
}

// ───────────────────────── úpravy dat (rodič) ─────────────────────────

function upravRutinu(fn) { const r = rutina(obr.id); if (r) { fn(r); ulozit(); render(); } }
function krokRutiny(r, id) { return r.kroky.find((k) => k.id === id); }
function posun(pole, i, smer) { const j = i + smer; if (j < 0 || j >= pole.length) return; [pole[i], pole[j]] = [pole[j], pole[i]]; }
function krokCasu(hodnota, smer) {
  const kr = hodnota < 120 || (hodnota === 120 && smer < 0) ? 30 : 60;
  return hodnota + smer * kr;
}

const AKCE = {
  domu: () => { modal = null; obr = { typ: 'domu' }; render(); },
  prehled: (el) => {
    const z = cekajici(data.kontrola, dite().id);
    obr = z ? { typ: 'cekani', id: z.id } : { typ: 'prehled', id: el.dataset.id };
    render();
  },
  'vyber-dite': (el) => { data.aktivniDite = el.dataset.id; ulozit(); render(); },
  svet: () => { obr = { typ: 'svet' }; render(); },
  parcela: () => { obr = { typ: 'parcela' }; render(); },
  'parcela-vyber': (el) => { obr = { ...obr, vyber: el.dataset.id, novy: null }; render(); },
  'parcela-klep': (el, e) => { const i = e.target.dataset.i; if (i != null) klepniNaParcelu(Number(i)); },
  'svet-z-cile': () => { data.aktivniDite = obr.diteId; ulozit(); obr = { typ: 'svet' }; render(); },
  'svet-dal': () => { obr = { typ: 'svet' }; render(); },
  'svet-poloz': () => polozVeSvete(),
  'svet-klep': (el, e) => { const i = e.target.closest('.chybi')?.dataset.i; if (i != null) polozVeSvete(Number(i)); },
  'svet-vyber': (el) => { const d = dite(); d.svet = vyberStavbu(d.svet, el.dataset.id); ulozit(); obr = { typ: 'svet' }; render(); },
  odmeny: () => { obr = { typ: 'odmeny' }; render(); },
  'odmena-chci': (el) => {
    const o = data.odmeny.find((x) => x.id === el.dataset.id);
    modal = { typ: 'potvrd', text: `Chceš ${o.nazev} za ${o.cena} ⭐?`, ano: 'Ano, chci!', ok: true, akce: () => {
      const v = vyberOdmenu(dite(), o, now(), noveId('p'));
      if (!v) return;
      dite().hvezdy = v.dite.hvezdy; data.prani.push(v.prani); ulozit();
      zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); zvuk.efekt('fanfara'); mluv(TEXTY.hlas.prani); konfety(60);
    } };
    render();
  },
  'prani-splneno': (el) => { data.prani = data.prani.filter((x) => x.id !== el.dataset.id); ulozit(); render(); },
  'prani-vratit': (el) => {
    const x = data.prani.find((y) => y.id === el.dataset.id);
    const d = data.deti.find((y) => y.id === x.diteId);
    if (d) d.hvezdy += x.cena;
    data.prani = data.prani.filter((y) => y !== x); ulozit(); render();
  },
  'odmena-nova': () => { data.odmeny.push({ id: noveId('o'), emoji: '🎁', nazev: 'Nová odměna', cena: 30 }); ulozit(); render(); },
  'odmeny-tipy': () => { data.odmeny.push(...TIPY_ODMEN.map((t) => ({ ...t, id: noveId('o') }))); ulozit(); render(); },
  'odmena-cena': (el) => { const o = data.odmeny.find((x) => x.id === el.dataset.id); o.cena = Math.min(500, Math.max(5, o.cena + 5 * Number(el.dataset.smer))); ulozit(); render(); },
  'odmena-smaz': (el) => {
    const o = data.odmeny.find((x) => x.id === el.dataset.id);
    modal = { typ: 'potvrd', text: `Smazat odměnu „${o.nazev}“?`, ano: 'Smazat', akce: () => { data.odmeny = data.odmeny.filter((x) => x !== o); ulozit(); } };
    render();
  },
  'odmena-emoji': (el) => { const o = data.odmeny.find((x) => x.id === el.dataset.id); modal = { typ: 'emoji', moznosti: EMOJI_ODMEN, vyber: (e) => { o.emoji = e; ulozit(); } }; render(); },
  vzhled: (el) => { data.nastaveni.vzhled = el.dataset.id; ulozit(); nastavVzhled(); render(); },
  start: () => { if (!cekajici(data.kontrola, dite().id)) spustOdpocet(); },
  hotovo: (el) => hotovo(el),
  pauza: () => nastavPauzu(true),
  pokracuj: () => nastavPauzu(false),
  preskoc: () => {
    const v = preskocKrok(pokracuj(data.beh, now()), now());
    if (!v) return;
    data.beh = v.beh; ulozit();
    if (jeKonec(data.beh)) { dokonciRutinu(); return; }
    posledniFaze = posledniNalada = null;
    if (data.nastaveni.hudba) zvuk.hraj(data.beh.melodie);
    render();
  },
  hudba: () => {
    data.nastaveni.hudba = !data.nastaveni.hudba; ulozit();
    if (data.nastaveni.hudba) { zvuk.odemkni(); if (data.beh && data.beh.pauzaOd == null) zvuk.hraj(data.beh.melodie); } else zvuk.zastav();
    render();
  },
  'odemkni-zvuk': () => { zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); setTimeout(() => render(), 50); },
  zamek: () => ukazZamek(),
  'zamek-zpet': () => { obr = obr.zmena ? { typ: 'rodic', zalozka: 'nastaveni' } : { typ: 'domu' }; render(); },
  'pin-klavesa': (el) => pinKlavesa(el.dataset.hodnota),
  'pin-zmenit': () => { obr = { typ: 'zamek', rezim: 'novy', zadano: '', zmena: true, cil: { typ: 'rodic', zalozka: 'nastaveni' } }; render(); },
  'pin-zapomenuty': () => {
    modal = { typ: 'potvrd', text: 'PIN se zruší až za 24 hodin a doma to celou dobu bude vidět. Správný PIN to kdykoli zastaví.', ano: 'Zrušit PIN', akce: () => { data.pin = { ...data.pin, obnovaOd: now() }; ulozit(); obr = { typ: 'domu' }; } };
    render();
  },
  'kontrola-seznam': () => ukazZamek({ typ: 'rodic', zalozka: 'kontrola' }),
  'kontrola-hned': (el) => ukazZamek({ typ: 'kontrola', id: el.dataset.id, neuznane: [], hned: true }),
  'kontrola-otevri': (el) => { obr = { typ: 'kontrola', id: el.dataset.id, neuznane: [] }; render(); },
  'kontrola-zpet': () => { obr = obr.hned ? { typ: 'cekani', id: obr.id } : { typ: 'rodic', zalozka: 'kontrola' }; render(); },
  'kontrola-potvrd': () => potvrdKontrolu(),
  'kontrola-zamitni': () => {
    modal = { typ: 'potvrd', text: 'Zamítnout celou truhlu? Dítě nedostane nic a může rutinu zkusit znovu.', ano: 'Zamítnout', akce: zamitniKontrolu };
    render();
  },
  'truhla-otevri': (el) => otevriTruhlu(el.dataset.id),
  rodic: () => { obr = { typ: 'rodic', zalozka: 'rutiny' }; render(); },
  zalozka: (el) => { obr = { typ: 'rodic', zalozka: el.dataset.id }; render(); },
  editor: (el) => { obr = { typ: 'editor', id: el.dataset.id, rozbaleny: null }; render(); },
  'rutina-nova': () => {
    const r = { id: noveId('r'), nazev: 'Nová rutina', emoji: '⭐', barva: 'malina', melodie: 'pohoda',
      kroky: [{ id: noveId('k'), emoji: '⭐', nazev: 'První krok', limit: 300, min: 0 }] };
    data.rutiny.push(r); ulozit();
    obr = { typ: 'editor', id: r.id, rozbaleny: r.kroky[0].id }; render();
  },
  'rutina-duplikuj': (el) => {
    const i = data.rutiny.findIndex((r) => r.id === el.dataset.id);
    const z = data.rutiny[i];
    const kopie = { ...z, id: noveId('r'), nazev: `${z.nazev} (kopie)`.slice(0, 30), kroky: z.kroky.map((k) => ({ ...k, id: noveId('k') })) };
    data.rutiny.splice(i + 1, 0, kopie); ulozit(); render();
  },
  'rutina-posun': (el) => { posun(data.rutiny, data.rutiny.findIndex((r) => r.id === el.dataset.id), Number(el.dataset.smer)); ulozit(); render(); },
  'rutina-smaz': () => {
    const r = rutina(obr.id);
    modal = { typ: 'potvrd', text: `Opravdu smazat rutinu „${r.nazev}“?`, ano: 'Smazat', akce: () => {
      data.rutiny = data.rutiny.filter((x) => x.id !== r.id); ulozit(); obr = { typ: 'rodic', zalozka: 'rutiny' }; } };
    render();
  },
  'rutina-emoji': () => { modal = { typ: 'emoji', moznosti: EMOJI_RUTIN.concat(EMOJI_KROKU.filter((e) => !EMOJI_RUTIN.includes(e))), vyber: (e) => upravRutinu((r) => { r.emoji = e; }) }; render(); },
  'rutina-barva': (el) => upravRutinu((r) => { r.barva = el.dataset.id; }),
  'rutina-melodie': (el) => upravRutinu((r) => { r.melodie = el.dataset.id; }),
  'ukazka-melodie': () => {
    const r = rutina(obr.id);
    zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); zvuk.nastavSpech(1);
    setTimeout(() => { zvuk.hraj(r.melodie); setTimeout(() => { if (!data.beh) zvuk.zastav(); }, 5000); }, 60);
  },
  'rozbal-krok': (el) => { obr = { ...obr, rozbaleny: obr.rozbaleny === el.dataset.id ? null : el.dataset.id }; render(); },
  'krok-novy': () => upravRutinu((r) => { const k = { id: noveId('k'), emoji: '⭐', nazev: 'Nový krok', limit: 300, min: 0 }; r.kroky.push(k); obr.rozbaleny = k.id; }),
  'krok-smaz': (el) => upravRutinu((r) => { r.kroky = r.kroky.filter((k) => k.id !== el.dataset.id); }),
  'krok-posun': (el) => upravRutinu((r) => { posun(r.kroky, r.kroky.findIndex((k) => k.id === el.dataset.id), Number(el.dataset.smer)); }),
  'krok-limit': (el) => upravRutinu((r) => {
    const k = krokRutiny(r, el.dataset.id);
    k.limit = Math.min(3600, Math.max(30, krokCasu(k.limit, Number(el.dataset.smer))));
    if (k.min > k.limit) k.min = k.limit;
  }),
  'krok-min': (el) => upravRutinu((r) => {
    const k = krokRutiny(r, el.dataset.id);
    k.min = Math.min(k.limit, Math.max(30, krokCasu(k.min, Number(el.dataset.smer))));
  }),
  'krok-emoji': (el) => { const id = el.dataset.id; modal = { typ: 'emoji', moznosti: EMOJI_KROKU, vyber: (e) => upravRutinu((r) => { krokRutiny(r, id).emoji = e; }) }; render(); },
  'dite-nove': () => {
    const pouzite = new Set(data.deti.map((d) => d.avatar));
    data.deti.push({ id: noveId('d'), jmeno: `Dítě ${data.deti.length + 1}`, avatar: AVATARY.find((a) => !pouzite.has(a)) || '🐻', hvezdy: 0, svet: novySvet() });
    ulozit(); render();
  },
  'dite-avatar': (el) => { const id = el.dataset.id; modal = { typ: 'emoji', moznosti: AVATARY, vyber: (e) => { data.deti.find((d) => d.id === id).avatar = e; ulozit(); } }; render(); },
  'dite-nuluj': (el) => {
    const d = data.deti.find((x) => x.id === el.dataset.id);
    modal = { typ: 'potvrd', text: `Vynulovat hvězdičky (${d.hvezdy}) pro ${d.jmeno}?`, ano: 'Vynulovat', akce: () => { d.hvezdy = 0; ulozit(); } };
    render();
  },
  'dite-smaz': (el) => {
    const d = data.deti.find((x) => x.id === el.dataset.id);
    modal = { typ: 'potvrd', text: `Smazat ${d.jmeno}?`, ano: 'Smazat', akce: () => {
      data.deti = data.deti.filter((x) => x.id !== d.id);
      for (const k of ['prani', 'kontrola', 'truhly']) data[k] = data[k].filter((x) => x.diteId !== d.id);
      if (data.aktivniDite === d.id) data.aktivniDite = data.deti[0].id;
      ulozit(); } };
    render();
  },
  'obnovit-vychozi': () => {
    modal = { typ: 'potvrd', text: 'Vrátit výchozí 4 rutiny? Vlastní rutiny se smažou.', ano: 'Obnovit', akce: () => { data.rutiny = vychoziRutiny(); data.rekordy = {}; ulozit(); } };
    render();
  },
  'plocha-instaluj': async () => {
    if (!instalace) { if (jeIOS()) { modal = { typ: 'plocha' }; render(); } return; }
    const ev = instalace;
    try {
      await ev.prompt();
      const volba = await ev.userChoice;
      if (volba?.outcome === 'accepted') instalace = null;
      else data.plochaSkryto = now();
      ulozit();
    } catch { instalace = null; }
    render();
  },
  'plocha-navod': () => { modal = { typ: 'plocha' }; render(); },
  'plocha-skryj': () => { data.plochaSkryto = now(); ulozit(); render(); },
  'test-zvuku': () => { zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); setTimeout(() => zvuk.efekt('fanfara'), 60); mluv('Ahoj! Já jsem Ťik.'); },
  'modal-ano': () => { const a = modal?.akce; modal = null; a?.(); render(); },
  'modal-ne': () => { modal = null; render(); },
  'emoji-vyber': (el) => { const v = modal?.vyber; modal = null; if (v) v(el.dataset.hodnota); render(); },
};

koren.addEventListener('click', (e) => {
  const el = e.target.closest('[data-akce]');
  if (!el || el.disabled) return;
  // zvuk se smí odemknout jen v obsluze klepnutí
  if (obr.typ === 'krok' && zvuk.stav !== 'running' && data.nastaveni.hudba) { zvuk.nastavHlasitost(data.nastaveni.hlasitost); zvuk.odemkni(); }
  AKCE[el.dataset.akce]?.(el, e);
});

koren.addEventListener('input', (e) => {
  const el = e.target;
  const p = el.dataset.pole;
  if (!p) return;
  if (p === 'rutina-nazev') { const r = rutina(obr.id); r.nazev = el.value.trim() || 'Rutina'; }
  else if (p === 'krok-nazev') { const k = krokRutiny(rutina(obr.id), el.dataset.id); k.nazev = el.value.trim() || 'Krok'; const s = el.closest('.krok-radek')?.querySelector('.ks-nazev'); if (s) s.textContent = k.nazev; }
  else if (p === 'dite-jmeno') { data.deti.find((d) => d.id === el.dataset.id).jmeno = el.value.trim() || 'Dítě'; }
  else if (p === 'odmena-nazev') { data.odmeny.find((o) => o.id === el.dataset.id).nazev = el.value.trim() || 'Odměna'; }
  else if (p === 'hlasitost') { data.nastaveni.hlasitost = Number(el.value); zvuk.nastavHlasitost(data.nastaveni.hlasitost); }
  else return;
  ulozit();
});

koren.addEventListener('change', (e) => {
  const el = e.target;
  const p = el.dataset.pole;
  if (['hudba', 'hlas', 'vibrace'].includes(p)) { data.nastaveni[p] = el.checked; ulozit(); }
  else if (p === 'kontrola-krok') {
    const i = Number(el.dataset.id);
    obr = { ...obr, neuznane: el.checked ? obr.neuznane.filter((x) => x !== i) : [...obr.neuznane, i] };
    render();
  } else if (p === 'krok-min-zap') upravRutinu((r) => { const k = krokRutiny(r, el.dataset.id); k.min = el.checked ? Math.min(k.limit, 60) : 0; });
});

// Podržení (ukončení rutiny) – 1,5 s
let podrzCasovac = null;
koren.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-podrz]');
  if (!el) return;
  el.classList.add('drzi');
  podrzCasovac = setTimeout(() => { podrzCasovac = null; if (el.dataset.podrz === 'ukoncit') ukoncitBeh(); }, 1500);
});
const pustit = () => { if (podrzCasovac) { clearTimeout(podrzCasovac); podrzCasovac = null; } koren.querySelectorAll('.drzi').forEach((x) => x.classList.remove('drzi')); };
['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => koren.addEventListener(t, pustit, true));

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    zvuk.uspi();
    // odložený telefon nesmí zůstat odemčený v rodičovské části
    if (['rodic', 'editor', 'kontrola'].includes(obr.typ) || obr.zmena) { modal = null; obr = { typ: 'domu' }; render(); }
  }
  else {
    zvuk.probud();
    if (data.beh) { drzDisplej(true); aktualizujKrok(); }
  }
});

// ───────────────────────── start ─────────────────────────

pripravTextury();
nastavVzhled();
if (data.beh) {
  if (jeKonec(data.beh)) { data.beh = null; ulozit(); }
  else { obr = { typ: 'krok' }; drzDisplej(true); }
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  instalace = e;
  if (['domu', 'rodic'].includes(obr.typ) && !modal) render();
});
window.addEventListener('appinstalled', () => { instalace = null; if (obr.typ === 'domu') render(); });

render();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !globalThis.__BEZ_SW__) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
