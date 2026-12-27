// Hudba a zvukové efekty generované ve Web Audio – vlastní skladby, žádné nahrávky, funguje offline.
// Zápis stopy: jeden token = osmina. „C5“ nota, „.“ pomlka, „_“ prodloužení předchozí noty, „|“ jen oddělovač taktů.
// Bicí: k = kopák, s = virbl, h = hi-hat, . = nic.

export const SKLADBY = {
  pohoda: {
    bpm: 112, vlna: 'triangle', basVlna: 'sine', hlasitost: 0.9,
    melodie: `C5 _ E5 G5 A5 G5 E5 _ | F5 _ A5 _ G5 E5 C5 _ | D5 _ F5 A5 G5 F5 E5 D5 | E5 _ C5 _ G4 _ . .
              A4 _ C5 E5 D5 _ C5 A4 | G4 _ C5 _ E5 _ G5 _ | F5 E5 D5 C5 D5 _ E5 _ | C5 _ _ _ . . . .`,
    bas: `C3 _ G3 _ C3 _ G3 _ | F2 _ C3 _ F2 _ C3 _ | D3 _ A3 _ G2 _ D3 _ | C3 _ G3 _ C3 _ . .
          A2 _ E3 _ A2 _ E3 _ | C3 _ G3 _ C3 _ G3 _ | F2 _ C3 _ G2 _ D3 _ | C3 _ G2 _ C3 _ . .`,
    bicí: 'k.h.s.h.k.k.s.h.',
  },
  robot: {
    bpm: 132, vlna: 'square', basVlna: 'triangle', hlasitost: 0.55,
    melodie: `A4 . A4 C5 E5 . D5 C5 | B4 . G4 B4 D5 . C5 B4 | A4 . A4 C5 E5 . G5 . | F5 E5 D5 B4 A4 _ . .
              C5 . C5 E5 G5 . F5 E5 | D5 . B4 D5 F5 . E5 D5 | C5 B4 A4 G4 A4 . E5 . | A4 _ . . A5 . . .`,
    bas: `A2 A3 A2 A3 A2 A3 A2 A3 | G2 G3 G2 G3 G2 G3 G2 G3 | F2 F3 F2 F3 F2 F3 F2 F3 | E2 E3 E2 E3 E2 E3 E2 E3`,
    bicí: 'k.hhs.hhk.hhs.hh',
  },
  pochod: {
    bpm: 116, vlna: 'square', basVlna: 'triangle', hlasitost: 0.5,
    melodie: `G4 . G4 . B4 . D5 . | C5 . E5 . D5 _ . . | B4 . G4 . A4 . B4 . | A4 _ _ . . . . .
              G4 . G4 . B4 . D5 . | E5 . G5 . F#5 _ . . | E5 . C5 . D5 . F#4 . | G4 _ _ . . . . .`,
    bas: `G2 . D3 . G2 . D3 . | C3 . G2 . G2 . D3 . | G2 . D3 . G2 . B2 . | D3 . A2 . D3 . A2 .
          G2 . D3 . G2 . D3 . | C3 . E3 . D3 . A2 . | C3 . A2 . D3 . D2 . | G2 . D3 . G2 . . .`,
    bicí: 'k.s.k.s.k.s.kss.',
  },
  uspavanka: {
    bpm: 84, vlna: 'sine', basVlna: 'sine', hlasitost: 1, zvonek: true,
    melodie: `E5 _ C5 _ G4 _ | A4 _ C5 _ E5 _ | D5 _ _ _ C5 _ | B4 _ _ _ . .
              C5 _ A4 _ F4 _ | G4 _ B4 _ D5 _ | C5 _ _ _ E4 _ | C5 _ _ _ . .`,
    bas: `C3 _ _ _ G3 _ | F2 _ _ _ C3 _ | G2 _ _ _ D3 _ | G2 _ _ _ B2 _
          F2 _ _ _ C3 _ | G2 _ _ _ D3 _ | C3 _ _ _ G2 _ | C3 _ _ _ _ _`,
    bicí: '',
  },
};

const PULTONY = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };

export function frekvence(nota) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(nota);
  if (!m) return null;
  let p = PULTONY[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * Math.pow(2, p / 12);
}

/** Převede zápis stopy na { delka, udalosti: Map(krok → {frekvence, delka}) } */
export function rozparsuj(zapis) {
  const tokeny = zapis.split(/\s+/).filter((t) => t && t !== '|');
  const udalosti = new Map();
  let posledni = null;
  tokeny.forEach((t, i) => {
    if (t === '_') { if (posledni) posledni.delka++; return; }
    if (t === '.') { posledni = null; return; }
    const f = frekvence(t);
    if (f == null) { posledni = null; return; }
    posledni = { frekvence: f, delka: 1 };
    udalosti.set(i, posledni);
  });
  return { delka: tokeny.length, udalosti };
}

const pripravene = {};
function priprav(nazev) {
  if (!pripravene[nazev]) {
    const s = SKLADBY[nazev] || SKLADBY.pohoda;
    pripravene[nazev] = { ...s, m: rozparsuj(s.melodie), b: rozparsuj(s.bas), d: s.bicí.split('') };
  }
  return pripravene[nazev];
}

export class Prehravac {
  constructor() {
    this.ctx = null;
    this.hlasitost = 0.6;
    this.spech = 1;
    this.skladba = null;
    this.hraje = false;
    this.krok = 0;
    this.dalsiCas = 0;
    this.pocetNot = 0;
    this.casovac = null;
    this.ztlumeno = false;
  }

  /** Vytvoří/odemkne AudioContext – volat z klepnutí uživatele. */
  odemkni() {
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.hlavni = this.ctx.createGain();
        this.hlavni.connect(this.ctx.destination);
        this.hudba = this.ctx.createGain();
        this.hudba.connect(this.hlavni);
        this.efekty = this.ctx.createGain();
        this.efekty.connect(this.hlavni);
        this.sum = this.vytvorSum();
        this.nastavHlasitost(this.hlasitost);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  get stav() { return this.ctx ? this.ctx.state : 'zadny'; }

  nastavHlasitost(h) {
    this.hlasitost = h;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.hlavni.gain.setTargetAtTime(h, t, 0.05);
    this.hudba.gain.setTargetAtTime((this.ztlumeno ? 0.3 : 1) * 0.35, t, 0.1);
    this.efekty.gain.setTargetAtTime(0.8, t, 0.05);
  }

  /** Ztlumí hudbu (když mluví hlas). */
  ztlum(ano) {
    this.ztlumeno = ano;
    this.nastavHlasitost(this.hlasitost);
  }

  vytvorSum() {
    const delka = this.ctx.sampleRate * 0.5;
    const b = this.ctx.createBuffer(1, delka, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < delka; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  hraj(nazev) {
    if (!this.ctx) return;
    if (this.hraje && this.skladba === nazev) return;
    this.zastav();
    this.skladba = nazev;
    this.hraje = true;
    this.krok = 0;
    this.dalsiCas = this.ctx.currentTime + 0.12;
    this.casovac = setInterval(() => this.planuj(), 40);
    this.planuj();
  }

  zastav() {
    this.hraje = false;
    if (this.casovac) clearInterval(this.casovac);
    this.casovac = null;
  }

  nastavSpech(s) { this.spech = s; }

  planuj() {
    if (!this.hraje || !this.ctx || this.ctx.state !== 'running') return;
    const s = priprav(this.skladba);
    const osmina = 60 / s.bpm / 2 / this.spech;
    const ted = this.ctx.currentTime;
    if (this.dalsiCas < ted - 0.2) this.dalsiCas = ted + 0.05; // po uspání nedohánět
    while (this.dalsiCas < ted + 0.15) {
      const t = this.dalsiCas;
      const em = s.m.udalosti.get(this.krok % s.m.delka);
      if (em) this.nota(em.frekvence, t, em.delka * osmina, s.vlna, 0.22 * s.hlasitost, s.zvonek);
      const eb = s.b.udalosti.get(this.krok % s.b.delka);
      if (eb) this.nota(eb.frekvence, t, eb.delka * osmina, s.basVlna, 0.28 * s.hlasitost);
      if (s.d.length) this.buben(s.d[this.krok % s.d.length], t);
      this.krok++;
      this.dalsiCas += osmina;
    }
  }

  nota(f, t, delka, vlna, hlas, zvonek = false, cil = this.hudba) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = vlna;
    o.frequency.value = f;
    const konec = t + Math.max(0.05, delka * 0.92);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(hlas, t + 0.012);
    if (zvonek) g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.6, delka + 0.6));
    else {
      g.gain.exponentialRampToValueAtTime(hlas * 0.6, t + 0.08);
      g.gain.setValueAtTime(hlas * 0.6, konec - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, konec);
    }
    o.connect(g);
    g.connect(cil);
    o.start(t);
    o.stop(zvonek ? t + Math.min(1.7, delka + 0.7) : konec + 0.02);
    this.pocetNot++;
  }

  buben(typ, t) {
    if (typ === 'k') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(g); g.connect(this.hudba);
      o.start(t); o.stop(t + 0.16);
    } else if (typ === 's' || typ === 'h') {
      const z = this.ctx.createBufferSource();
      z.buffer = this.sum;
      const fl = this.ctx.createBiquadFilter();
      fl.type = 'highpass';
      fl.frequency.value = typ === 'h' ? 7000 : 1500;
      const g = this.ctx.createGain();
      const d = typ === 'h' ? 0.04 : 0.12;
      g.gain.setValueAtTime(typ === 'h' ? 0.12 : 0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      z.connect(fl); fl.connect(g); g.connect(this.hudba);
      z.start(t); z.stop(t + d + 0.01);
    }
  }

  /** Zvukové efekty: posloupnost not [nota, délka v s] */
  efekt(nazev) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const E = {
      start: [['C5', 0.12], ['G5', 0.25]],
      cink: [['E6', 0.08], ['B6', 0.3]],
      hotovo: [['C5', 0.07], ['E5', 0.07], ['G5', 0.07], ['C6', 0.3]],
      bup: [['C3', 0.12]],
      poloz: [['C4', 0.05], ['G4', 0.07]],
      vyprselo: [['G4', 0.2], ['C4', 0.35]],
      tik: [['A5', 0.05]],
      fanfara: [['G4', 0.12], ['C5', 0.12], ['E5', 0.12], ['G5', 0.25], ['E5', 0.1], ['G5', 0.5]],
    }[nazev];
    if (!E) return;
    let t = this.ctx.currentTime + 0.02;
    const vlna = nazev === 'bup' ? 'sine' : 'triangle';
    for (const [n, d] of E) {
      this.nota(frekvence(n), t, d, vlna, 0.35, false, this.efekty);
      t += d * 0.9;
    }
  }

  /** Při skrytí appky zastavit zvuk úplně, po návratu obnovit. */
  uspi() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }
  probud() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); }
}

/** Hlas – syntéza řeči v češtině; není-li český hlas, mlčí. */
export function rekni(text, { zapnuto, prehravac } = {}) {
  try {
    const ss = globalThis.speechSynthesis;
    if (!zapnuto || !ss || typeof SpeechSynthesisUtterance === 'undefined') return false;
    const hlasy = ss.getVoices() || [];
    const cesky = hlasy.find((h) => /^cs/i.test(h.lang));
    if (hlasy.length && !cesky) return false;
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'cs-CZ';
    if (cesky) u.voice = cesky;
    u.rate = 1.0;
    u.pitch = 1.15;
    u.onstart = () => prehravac?.ztlum(true);
    u.onend = u.onerror = () => prehravac?.ztlum(false);
    ss.speak(u);
    return true;
  } catch {
    return false;
  }
}
