// Tik Ťak – UI. Obrazovky se vykreslují do #app, akce přes data-akce (delegace událostí).
import {
  zahajBeh, stavKroku, udalosti, dokonciKrok, preskocKrok, pauza, pokracuj,
  jeKonec, vyhodnot, formatCas, delkaRutiny, MEZIHRA_MS,
} from './logika.js';
import { BARVY, MELODIE, EMOJI_KROKU, EMOJI_RUTIN, AVATARY, TEXTY, vychoziRutiny } from './data.js';
import { nacti, uloz, noveId } from './uloziste.js';
import { Prehravac, rekni } from './zvuk.js';
import { maskot } from './maskot.js';

const VERZE = '0.2.0+cf60c8d';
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
  const R = { domu, prehled, odpocet, krok: krokObr, cil, zamek, rodic, editor }[obr.typ] || domu;
  koren.innerHTML = R() + (modal ? vykresliModal() : '');
  document.body.dataset.obr = obr.typ;
  if (stejna) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (obr.typ === 'krok') { aktualizujKrok(); if (!tik) tik = setInterval(aktualizujKrok, 250); }
  if (!['krok', 'odpocet', 'prehled', 'cil'].includes(obr.typ)) nastavBarvuListy(obr.typ === 'domu' ? '#ffb703' : '#f4f1ff');
  koren.querySelector('[autofocus]')?.focus();
}

function hvezdyDitete(d) { return `<span class="hvezdy-pocet" aria-label="${d.hvezdy} hvězdiček">⭐ <b>${d.hvezdy}</b></span>`; }

function domu() {
  const d = dite();
  const deti = data.deti.length > 1
    ? `<nav class="deti" aria-label="Kdo jde?">${data.deti.map((x) => `
        <button class="dite-chip ${x.id === d.id ? 'vybrane' : ''}" data-akce="vyber-dite" data-id="${x.id}" aria-pressed="${x.id === d.id}">
          <span class="dite-avatar">${x.avatar}</span>${esc(x.jmeno)}</button>`).join('')}</nav>` : '';
  const karty = data.rutiny.map((r) => {
    const b = barva(r.barva);
    const rek = data.rekordy[r.id];
    return `<button class="rutina-karta" data-akce="prehled" data-id="${r.id}" style="--b:${b.hlavni};--bt:${b.tmava};--bs:${b.svetla}">
      <span class="rk-emoji">${r.emoji}</span>
      <span class="rk-nazev">${esc(r.nazev)}</span>
      <span class="rk-info">${r.kroky.length} ${r.kroky.length === 1 ? 'krok' : r.kroky.length < 5 ? 'kroky' : 'kroků'} · ${delkaRutiny(r)} min</span>
      ${rek ? `<span class="rk-rekord">🏆 ${formatCas(rek)}</span>` : ''}
    </button>`;
  }).join('');
  return `<div class="domu">
    <header class="domu-horni">
      <div class="pozdrav"><span class="velky-avatar">${d.avatar}</span><span><small>Ahoj,</small><b>${esc(d.jmeno)}!</b></span></div>
      ${hvezdyDitete(d)}
      <button class="ozubene" data-akce="zamek" aria-label="Pro rodiče">⚙️</button>
    </header>
    <div class="domu-maskot">${maskot('vesele')}<p class="bublina">Co dneska zvládneme?</p></div>
    ${deti}
    <main class="rutiny-mrizka">${karty || '<p class="prazdne">Zatím tu nic není. Rodič přidá rutinu přes ⚙️.</p>'}</main>
    ${pruhPlochy()}
  </div>`;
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
      <h1><span>${r.emoji}</span> ${esc(r.nazev)}</h1></header>
    <ol class="listky">${r.kroky.map((k, i) => `
      <li class="listek" style="--i:${i}"><span class="l-emoji">${k.emoji}</span><span class="l-nazev">${esc(k.nazev)}</span>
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

function tecky(beh) {
  return beh.kroky.map((k, i) => {
    const v = beh.vysledky[i];
    const tr = i < beh.index ? (v?.stav === 'vcas' ? 'hotova' : v?.stav === 'pozde' ? 'pozde' : 'preskocena') : i === beh.index ? 'aktualni' : '';
    return `<span class="tecka ${tr}" title="${esc(k.nazev)}">${i < beh.index && v?.stav === 'vcas' ? '⭐' : ''}</span>`;
  }).join('');
}

function krokObr() {
  const beh = data.beh;
  if (!beh || jeKonec(beh)) { obr = { typ: 'domu' }; return domu(); }
  const b = barva(beh.barva);
  nastavBarvuListy(b.tmava);
  const k = beh.kroky[beh.index];
  const dalsi = beh.kroky[beh.index + 1];
  const O = 2 * Math.PI * 45, Oi = 2 * Math.PI * 37;
  return `<div class="krok barevne" ${pozadiRutiny(b)}>
    <header class="krok-horni">
      <div class="tecky" aria-label="Krok ${beh.index + 1} z ${beh.kroky.length}">${tecky(beh)}</div>
      <button class="kulate maly" data-akce="hudba" aria-label="${data.nastaveni.hudba ? 'Vypnout hudbu' : 'Zapnout hudbu'}">${data.nastaveni.hudba ? '🎵' : '🔇'}</button>
      <button class="kulate maly" data-akce="pauza" aria-label="Pauza"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="2" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="2" fill="currentColor"/></svg></button>
    </header>
    <div class="krok-telo">
      <div class="kruh-obal">
        <div class="stitek-vyprselo" hidden>⏰ Čas vypršel <b class="presCas"></b></div>
        <svg class="kruh" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="45" class="kruh-stopa"/>
          <circle cx="50" cy="50" r="45" class="kruh-cas" stroke-dasharray="${O}" stroke-dashoffset="0"/>
          ${k.min ? `<circle cx="50" cy="50" r="37" class="kruh-min-stopa"/><circle cx="50" cy="50" r="37" class="kruh-min" stroke-dasharray="${Oi}" stroke-dashoffset="${Oi}"/>` : ''}
        </svg>
        <div class="kruh-stred">
          <div class="krok-emoji">${k.emoji}</div>
          <div class="krok-cas" aria-live="off">${formatCas(k.limit)}</div>
          <div class="krok-cas-popis">zbývá</div>
        </div>
        <div class="maskot-misto"><div class="maskot-obal">${maskot('vesele')}</div><p class="bublina maskot-bublina">${nahodne(TEXTY.maskot.vesele)}</p></div>
      </div>
      <div class="krok-ovladani">
        <h1 class="krok-nazev">${esc(k.nazev)}</h1>
        <p class="dalsi">${dalsi ? `Potom: <span>${dalsi.emoji}</span> ${esc(dalsi.nazev)}` : 'Poslední krok! 🏁'}</p>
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
  const O = 2 * Math.PI * 45;
  q('.kruh-cas').setAttribute('stroke-dashoffset', String(O * (1 - s.pomer)));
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
    if (m) m.innerHTML = maskot(nalada);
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

function cil() {
  const v = obr.vysledek;
  const b = barva(obr.barva);
  nastavBarvuListy(b.tmava);
  const d = data.deti.find((x) => x.id === obr.diteId) || dite();
  return `<div class="cil barevne" ${pozadiRutiny(b)}>
    <div class="pohar">🏆</div>
    <div class="cil-maskot">${maskot('hura')}</div>
    <h1>Hotovo, ${esc(d.jmeno)}!</h1>
    <p class="cil-hvezdy" aria-label="Získáno ${v.hvezdy} hvězdiček">${'⭐'.repeat(Math.min(v.hvezdy, 12))}${v.hvezdy > 12 ? ` ×${v.hvezdy}` : ''}${v.hvezdy === 0 ? '👍' : ''}</p>
    <ul class="cil-souhrn">
      <li>Stihnuto <b>${v.vcas} z ${v.celkem}</b>${v.vseVcas ? ' – všechno! 🎉' : ''}</li>
      ${v.bonus ? `<li>Bonus za všechno včas <b>+${v.bonus} ⭐</b></li>` : ''}
      <li>Čas <b>${formatCas(v.cas)}</b>${v.novyRekord ? ' <span class="rekord">Nový rekord! 🏆</span>' : ''}</li>
      <li>Celkem máš <b>⭐ ${d.hvezdy}</b></li>
    </ul>
    <footer class="dole"><button class="velke-tlacitko" data-akce="domu" autofocus>Domů 🏠</button></footer>
  </div>`;
}

// ───────────────────────── rodičovská část ─────────────────────────

function zamek() {
  const { a, b, moznosti } = obr;
  return `<div class="rodic-obr zamek">
    <header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět">←</button><h1>Jen pro rodiče 🔒</h1></header>
    <p class="zamek-otazka">Kolik je <b>${a} × ${b}</b>?</p>
    <div class="zamek-moznosti">${moznosti.map((m) => `<button class="tlacitko velke-cislo" data-akce="zamek-odpoved" data-hodnota="${m}">${m}</button>`).join('')}</div>
    ${obr.chyba ? '<p class="chyba" role="alert">To není ono, zkus jiný příklad.</p>' : ''}
  </div>`;
}

function novyZamek(chyba = false) {
  const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
  const spravne = a * b;
  const set = new Set([spravne]);
  while (set.size < 3) { const d = spravne + (Math.floor(Math.random() * 9) - 4) * (Math.random() < 0.5 ? 1 : a); if (d > 0 && d !== spravne) set.add(d); }
  const moznosti = [...set].sort(() => Math.random() - 0.5);
  obr = { typ: 'zamek', a, b, moznosti, chyba };
}

const ZALOZKY = { rutiny: 'Rutiny', deti: 'Děti', nastaveni: 'Nastavení', historie: 'Historie' };

function rodic() {
  const z = obr.zalozka || 'rutiny';
  const obsah = { rutiny: rodicRutiny, deti: rodicDeti, nastaveni: rodicNastaveni, historie: rodicHistorie }[z]();
  return `<div class="rodic-obr">
    <header class="lista"><button class="kulate" data-akce="domu" aria-label="Zpět domů">←</button><h1>Pro rodiče</h1></header>
    <nav class="zalozky" role="tablist">${Object.entries(ZALOZKY).map(([k, n]) =>
      `<button role="tab" aria-selected="${k === z}" class="zalozka ${k === z ? 'aktivni' : ''}" data-akce="zalozka" data-id="${k}">${n}</button>`).join('')}</nav>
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
    ${prepinac('hudba', '🎵 Hudba při rutině', n.hudba)}
    <label class="prepinac-radek"><span>🔊 Hlasitost</span><input type="range" min="0" max="1" step="0.1" value="${n.hlasitost}" data-pole="hlasitost" aria-label="Hlasitost"></label>
    ${prepinac('hlas', '🗣️ Hlas čte kroky', n.hlas)}
    ${prepinac('vibrace', '📳 Vibrace', n.vibrace)}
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
    <span class="r-akce"><small>${h.vcas}/${h.celkem} · ${formatCas(h.cas)}</small> <b>⭐ ${h.hvezdy}</b></span></li>`).join('')}</ul>`;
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
      <button class="tlacitko nebezpecne" data-akce="modal-ano" autofocus>${esc(modal.ano || 'Ano')}</button></div></div></div>`;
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
  ukazMezihru(v.vysledek.stav === 'vcas');
}

function ukazMezihru(vcas) {
  const m = koren.querySelector('.mezihra');
  if (m) {
    m.innerHTML = `<div class="mezihra-obsah">${vcas ? '<span class="leti-hvezda">⭐</span><b>+1</b>' : '<span class="leti-hvezda">👍</span>'}
      <p>${nahodne(vcas ? TEXTY.pochvaly : TEXTY.pozde)}</p></div>`;
    m.hidden = false;
  }
  if (vcas) konfety(28);
  posledniFaze = posledniNalada = null;
  setTimeout(() => { if (obr.typ === 'krok') render(); }, MEZIHRA_MS);
}

function dokonciRutinu() {
  const beh = data.beh;
  const v = vyhodnot(beh, data.rekordy[beh.rutinaId] ?? null);
  const d = data.deti.find((x) => x.id === beh.diteId) || dite();
  d.hvezdy += v.hvezdy;
  if (v.novyRekord) data.rekordy[beh.rutinaId] = v.cas;
  data.historie.unshift({ datum: now(), nazev: beh.nazev, emoji: beh.emoji, jmeno: d.jmeno, hvezdy: v.hvezdy, vcas: v.vcas, celkem: v.celkem, cas: v.cas });
  data.historie = data.historie.slice(0, 30);
  data.beh = null;
  ulozit();
  zvuk.zastav();
  zvuk.efekt('fanfara');
  mluv(TEXTY.hlas.cil(d.jmeno));
  drzDisplej(false);
  obr = { typ: 'cil', vysledek: v, barva: beh.barva, diteId: d.id };
  render();
  konfety(80);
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
  prehled: (el) => { obr = { typ: 'prehled', id: el.dataset.id }; render(); },
  'vyber-dite': (el) => { data.aktivniDite = el.dataset.id; ulozit(); render(); },
  start: () => spustOdpocet(),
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
  zamek: () => { novyZamek(); render(); },
  'zamek-odpoved': (el) => {
    if (Number(el.dataset.hodnota) === obr.a * obr.b) { obr = { typ: 'rodic', zalozka: 'rutiny' }; } else novyZamek(true);
    render();
  },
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
    data.deti.push({ id: noveId('d'), jmeno: `Dítě ${data.deti.length + 1}`, avatar: AVATARY.find((a) => !pouzite.has(a)) || '🐻', hvezdy: 0 });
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
  else if (p === 'hlasitost') { data.nastaveni.hlasitost = Number(el.value); zvuk.nastavHlasitost(data.nastaveni.hlasitost); }
  else return;
  ulozit();
});

koren.addEventListener('change', (e) => {
  const el = e.target;
  const p = el.dataset.pole;
  if (['hudba', 'hlas', 'vibrace'].includes(p)) { data.nastaveni[p] = el.checked; ulozit(); }
  else if (p === 'krok-min-zap') upravRutinu((r) => { const k = krokRutiny(r, el.dataset.id); k.min = el.checked ? Math.min(k.limit, 60) : 0; });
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
  if (document.visibilityState === 'hidden') { zvuk.uspi(); }
  else {
    zvuk.probud();
    if (data.beh) { drzDisplej(true); aktualizujKrok(); }
  }
});

// ───────────────────────── start ─────────────────────────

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
