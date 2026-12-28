// Výchozí rutiny, nabídky emoji a texty (cs). Hodnoty časů jsou v sekundách.

import { novySvet } from './motivace.js';
import { novyPinStav } from './kontrola.js';

export const VERZE_DAT = 1;

export const BARVY = {
  noc: { nazev: 'Noc', hlavni: '#5b4bdb', tmava: '#2e2585', svetla: '#8f84f0' },
  slunce: { nazev: 'Slunce', hlavni: '#ff9f1c', tmava: '#d9480f', svetla: '#ffc75f' },
  trava: { nazev: 'Tráva', hlavni: '#2bb673', tmava: '#13795b', svetla: '#7fdcaa' },
  more: { nazev: 'Moře', hlavni: '#1e88e5', tmava: '#0d4fa3', svetla: '#6cb8ff' },
  malina: { nazev: 'Malina', hlavni: '#ef476f', tmava: '#a4133c', svetla: '#ff8fab' },
  tyrkys: { nazev: 'Tyrkys', hlavni: '#12b5b0', tmava: '#0b6e6b', svetla: '#6fe3df' },
};

export const VZHLEDY = { kostky: 'Kostičkový', klasicky: 'Původní' };

export const MELODIE = {
  pohoda: 'Pohoda',
  robot: 'Robot',
  pochod: 'Pochod',
  uspavanka: 'Uspávanka',
};

export const EMOJI_KROKU = [
  '🧸', '🛁', '🚿', '🩳', '🪥', '🚽', '📖', '🛏️', '👕', '👖', '🧦', '👟',
  '🧥', '🥣', '🍎', '🥪', '🥛', '💇', '🎒', '✏️', '📚', '🧼', '🧹', '🗑️',
  '👚', '🧺', '🍽️', '🐶', '🌱', '🎹', '⚽', '🚲', '🧩', '🎨', '💊', '🧴',
  '😴', '🤸', '🙏', '💤', '🌙', '☀️', '⏰', '🧽', '🪮', '🧤', '🧣', '⭐',
];

export const EMOJI_RUTIN = ['🌙', '☀️', '🏠', '🧹', '🏫', '🛁', '🍽️', '🎒', '⚽', '🎹', '🌳', '🚗'];

export const AVATARY = ['🦊', '🐻', '🐰', '🐼', '🐯', '🦁', '🐸', '🐵', '🦄', '🐶', '🐱', '🐨', '🐧', '🦖', '🐙', '🐝'];

const k = (id, emoji, nazev, limit, min = 0) => ({ id, emoji, nazev, limit, min });

export function vychoziRutiny() {
  return [
    {
      id: 'vecer', nazev: 'Večer do postele', emoji: '🌙', barva: 'noc', melodie: 'uspavanka',
      kroky: [
        k('v1', '🧸', 'Ukliď hračky', 8 * 60),
        k('v2', '🛁', 'Umyj se', 10 * 60),
        k('v3', '🩳', 'Obleč si pyžamo', 4 * 60),
        k('v4', '🪥', 'Vyčisti si zuby', 4 * 60, 2 * 60),
        k('v5', '🚽', 'Dojdi si na záchod', 3 * 60),
        k('v6', '📖', 'Vyber pohádku', 3 * 60),
      ],
    },
    {
      id: 'rano', nazev: 'Ráno do školy', emoji: '☀️', barva: 'slunce', melodie: 'pohoda',
      kroky: [
        k('r1', '🤸', 'Vstávej a protáhni se', 3 * 60),
        k('r2', '👕', 'Obleč se', 6 * 60),
        k('r3', '🥣', 'Nasnídej se', 15 * 60, 8 * 60),
        k('r4', '🪥', 'Vyčisti si zuby', 4 * 60, 2 * 60),
        k('r5', '💇', 'Učeš se', 2 * 60),
        k('r6', '🎒', 'Vezmi si batoh', 3 * 60),
        k('r7', '👟', 'Boty a bunda', 4 * 60),
      ],
    },
    {
      id: 'poskole', nazev: 'Po škole', emoji: '🏠', barva: 'trava', melodie: 'pochod',
      kroky: [
        k('p1', '🧥', 'Pověs bundu', 2 * 60),
        k('p2', '🧼', 'Umyj si ruce', 2 * 60, 30),
        k('p3', '🍎', 'Svačina', 15 * 60, 5 * 60),
        k('p4', '✏️', 'Úkoly', 25 * 60, 10 * 60),
        k('p5', '🎒', 'Sbal batoh na zítra', 5 * 60),
      ],
    },
    {
      id: 'uklid', nazev: 'Úklid pokoje', emoji: '🧹', barva: 'more', melodie: 'robot',
      kroky: [
        k('u1', '🧸', 'Hračky do krabic', 6 * 60),
        k('u2', '📚', 'Knížky do poličky', 4 * 60),
        k('u3', '👚', 'Oblečení do skříně', 5 * 60),
        k('u4', '🛏️', 'Ustel postel', 3 * 60),
        k('u5', '🗑️', 'Vynes odpadky', 2 * 60),
      ],
    },
  ];
}

export function vychoziData() {
  return {
    verze: VERZE_DAT,
    nastaveni: { hudba: true, hlasitost: 0.6, hlas: true, vibrace: true, vzhled: 'kostky' },
    deti: [{ id: 'd1', jmeno: 'Dítě', avatar: '🦊', hvezdy: 0, svet: novySvet() }],
    aktivniDite: 'd1',
    rutiny: vychoziRutiny(),
    odmeny: [],
    prani: [],
    pin: novyPinStav(),
    kontrola: [], // dokončené rutiny, které čekají na rodiče
    truhly: [],   // potvrzené rutiny, jejichž truhlu dítě ještě neotevřelo
    rekordy: {},
    historie: [],
    beh: null,
    plochaSkryto: 0,
  };
}

export const TEXTY = {
  pochvaly: ['Super!', 'Paráda!', 'Jsi rychlík!', 'Skvělé!', 'Hurá!', 'Bomba!', 'Šikula!'],
  pozde: ['Hotovo! 👍', 'Dobrá práce!', 'Hotovo, příště rychleji!'],
  hlas: {
    start: (n) => `Teď: ${n}`,
    pulka: 'Půlka času!',
    t30: 'Ještě třicet sekund!',
    vyprselo: 'Čas vypršel. Rychle, dodělej to!',
    pripomenuti: (n) => `Haló! ${n}!`,
    odemceno: 'Teď už můžeš kliknout na hotovo.',
    zamceno: 'Ještě chvilku!',
    stavba: (n) => `Hotovo! ${n} stojí!`,
    prani: 'Výborně! Řekni to rodičům.',
    cil: (j) => `Hurá, ${j}! Máš hotovo! Zavolej rodiče, ať odemkne truhlu.`,
  },
  maskot: {
    vesele: ['Jdeme na to!', 'Zvládneš to!', 'Jsi borec!', 'To dáš!'],
    pospes: ['Pospěš si!', 'Už jen chvilka!', 'Šup šup!'],
    hups: ['Rychle!', 'Honem!', 'Hups, čas!'],
  },
};
