// Maskot „Ťik“ – kulatý budík s očima a nožkama. Nálady: vesele, pospes, hups, hura, spinka.

export function maskot(nalada = 'vesele', { barva = '#ff6b4a' } = {}) {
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
