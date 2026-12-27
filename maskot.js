// Maskot „Ťik“ – budík s očima a nožkama, kulatý (klasický vzhled) i z kostek. Nálady: vesele, pospes, hups, hura, spinka.

let zKostek = false;
export function maskotZKostek(ano) { zKostek = ano; }

// Mřížka 18 × 17: c = tělo, s = stín těla, w = ciferník, o = obrys/nohy
const TELO = ['...cc........cc...', '..cccc..oo..cccc..', '..cccc..oo..cccc..', '...cccccccccccc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...',
  '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...cwwwwwwwwwwc...', '...ssssssssssss...', '....oo......oo....', '...ooo......ooo...'];

export function maskotKostky(nalada, barva) {
  const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const T = '#1f2547', RT = '#ff7a9a';
  const F = { c: barva, s: barva, w: '#fffaf0', o: T };
  let telo = '';
  TELO.forEach((radek, y) => { for (const m of radek.matchAll(/([cswo])\1*/g)) telo += r(m.index, y, m[0].length, 1, F[m[1]]) + (m[1] === 's' ? r(m.index, y, m[0].length, 1, 'rgba(0,0,0,.25)') : ''); });
  const oko = (v) => r(5, 6, 2, v, T) + r(11, 6, 2, v, T) + r(6, 6, 1, 1, '#fff') + r(12, 6, 1, 1, '#fff');
  const tvare = r(4, 9, 2, 1, '#ffb3c1') + r(12, 9, 2, 1, '#ffb3c1');
  const oblicej = {
    vesele: oko(2) + r(6, 10, 1, 1, T) + r(11, 10, 1, 1, T) + r(7, 11, 4, 1, T),
    pospes: oko(3) + r(8, 10, 2, 2, T) + r(16, 3, 1, 2, '#6cc4ff'),
    hups: [5, 11].map((x) => r(x, 6, 1, 1, T) + r(x + 1, 7, 1, 1, T) + r(x, 8, 1, 1, T)).join('') + r(6, 11, 2, 1, T) + r(8, 10, 2, 1, T) + r(10, 11, 2, 1, T),
    hura: [5, 11].map((x) => r(x - 1, 7, 1, 1, T) + r(x, 6, 2, 1, T) + r(x + 2, 7, 1, 1, T)).join('') + r(6, 10, 6, 1, T) + r(7, 11, 4, 1, RT),
    spinka: r(5, 7, 2, 1, T) + r(11, 7, 2, 1, T) + r(8, 11, 2, 1, T) + r(15, 1, 3, 1, '#fff') + r(16, 2, 1, 1, '#fff') + r(15, 3, 3, 1, '#fff'),
  }[nalada] || '';
  const ruce = nalada === 'hura'
    ? r(1, 5, 2, 2, barva) + r(0, 3, 2, 2, '#fff') + r(15, 5, 2, 2, barva) + r(16, 3, 2, 2, '#fff')
    : r(1, 8, 2, 2, barva) + r(0, 10, 2, 2, '#fff') + r(15, 8, 2, 2, barva) + r(16, 10, 2, 2, '#fff');
  return `<svg class="maskot nalada-${nalada}" viewBox="0 -1 18 18" shape-rendering="crispEdges" role="img" aria-label="Maskot Ťik"><g class="m-telo">${ruce}${telo}${tvare}${oblicej}</g></svg>`;
}

export function maskot(nalada = 'vesele', { barva = '#ff6b4a' } = {}) {
  if (zKostek) return maskotKostky(nalada, barva);
  const oci = {
    vesele: `<g class="m-oci"><ellipse cx="41" cy="50" rx="5" ry="6.5" fill="#1f2547"/><ellipse cx="59" cy="50" rx="5" ry="6.5" fill="#1f2547"/>
             <circle cx="42.5" cy="48" r="1.8" fill="#fff"/><circle cx="60.5" cy="48" r="1.8" fill="#fff"/></g>`,
    pospes: `<g class="m-oci"><ellipse cx="41" cy="49" rx="5.5" ry="7.5" fill="#1f2547"/><ellipse cx="59" cy="49" rx="5.5" ry="7.5" fill="#1f2547"/>
             <circle cx="43" cy="46.5" r="2" fill="#fff"/><circle cx="61" cy="46.5" r="2" fill="#fff"/></g>`,
    hups: `<g><path d="M35 45 l11 7 M35 52 l11 -7" stroke="#1f2547" stroke-width="3.2" stroke-linecap="round"/>
           <path d="M54 45 l11 7 M54 52 l11 -7" stroke="#1f2547" stroke-width="3.2" stroke-linecap="round"/></g>`,
    hura: `<g><path d="M35 52 q6 -9 12 0" fill="none" stroke="#1f2547" stroke-width="3.4" stroke-linecap="round"/>
           <path d="M53 52 q6 -9 12 0" fill="none" stroke="#1f2547" stroke-width="3.4" stroke-linecap="round"/></g>`,
    spinka: `<g><path d="M35 51 q6 5 12 0" fill="none" stroke="#1f2547" stroke-width="3.2" stroke-linecap="round"/>
             <path d="M53 51 q6 5 12 0" fill="none" stroke="#1f2547" stroke-width="3.2" stroke-linecap="round"/></g>`,
  }[nalada] || '';
  const pusa = {
    vesele: '<path d="M42 62 q8 9 16 0" fill="none" stroke="#1f2547" stroke-width="3.2" stroke-linecap="round"/>',
    pospes: '<ellipse cx="50" cy="65" rx="5" ry="6" fill="#1f2547"/><ellipse cx="50" cy="67" rx="3" ry="2.6" fill="#ff7a9a"/>',
    hups: '<path d="M41 67 q4.5 -6 9 0 q4.5 6 9 0" fill="none" stroke="#1f2547" stroke-width="3" stroke-linecap="round"/>',
    hura: '<path d="M40 60 q10 16 20 0 z" fill="#1f2547"/><path d="M45 65 q5 5 10 0" fill="#ff7a9a"/>',
    spinka: '<ellipse cx="50" cy="64" rx="3" ry="2" fill="#1f2547"/>',
  }[nalada] || '';
  const ruce = nalada === 'hura'
    ? `<path d="M20 52 l-10 -16" stroke="${barva}" stroke-width="5" stroke-linecap="round"/><circle cx="9" cy="34" r="4.5" fill="#fff" stroke="#1f2547" stroke-width="2"/>
       <path d="M80 52 l10 -16" stroke="${barva}" stroke-width="5" stroke-linecap="round"/><circle cx="91" cy="34" r="4.5" fill="#fff" stroke="#1f2547" stroke-width="2"/>`
    : `<path d="M19 60 l-9 8" stroke="${barva}" stroke-width="5" stroke-linecap="round"/><circle cx="9" cy="69" r="4.5" fill="#fff" stroke="#1f2547" stroke-width="2"/>
       <path d="M81 60 l9 8" stroke="${barva}" stroke-width="5" stroke-linecap="round"/><circle cx="91" cy="69" r="4.5" fill="#fff" stroke="#1f2547" stroke-width="2"/>`;
  const extra = nalada === 'pospes'
    ? '<path d="M78 30 q5 8 0 11 q-5 -3 0 -11z" fill="#6cc4ff"/>'
    : nalada === 'spinka'
      ? '<text x="74" y="26" font-size="13" font-weight="900" fill="#fff">z</text><text x="84" y="16" font-size="9" font-weight="900" fill="#fff">z</text>'
      : '';
  return `<svg class="maskot nalada-${nalada}" viewBox="0 0 100 100" role="img" aria-label="Maskot Ťik">
    <g class="m-telo">
      <path d="M38 87 l-4 9 M62 87 l4 9" stroke="#1f2547" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="31" cy="96" rx="7" ry="3.5" fill="#1f2547"/><ellipse cx="69" cy="96" rx="7" ry="3.5" fill="#1f2547"/>
      <circle cx="27" cy="20" r="10" fill="${barva}" stroke="#1f2547" stroke-width="2.5"/>
      <circle cx="73" cy="20" r="10" fill="${barva}" stroke="#1f2547" stroke-width="2.5"/>
      <path d="M50 14 v-6" stroke="#1f2547" stroke-width="3" stroke-linecap="round"/>
      ${ruce}
      <circle cx="50" cy="56" r="33" fill="${barva}" stroke="#1f2547" stroke-width="2.5"/>
      <circle cx="50" cy="56" r="26" fill="#fffaf0"/>
      <circle cx="33" cy="64" r="4" fill="#ffb3c1" opacity=".8"/><circle cx="67" cy="64" r="4" fill="#ffb3c1" opacity=".8"/>
      ${oci}${pusa}${extra}
    </g>
  </svg>`;
}
