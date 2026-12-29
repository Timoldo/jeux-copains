// Portraits dessinés d'après les signes de chaque personnage. Cadre de 100 × 110.
const SKIN = [['#ffdcc2', '#f0b793'], ['#f6c79f', '#dd9d72'], ['#e0a676', '#bf7f50'], ['#c68650', '#9d6234'], ['#9a6139', '#744322'], ['#6f4226', '#4d2a15']];
const HAIR = { brun: ['#4a2a18', '#6b4126'], blond: ['#f0c04a', '#ffdf85'], roux: ['#d4591d', '#f28743'], gris: ['#a9afb8', '#d5dae0'], chauve: ['#4a2a18', '#6b4126'] };
const TOP = { rouge: ['#db3a34', '#a8211f'], bleu: ['#2f74d6', '#1b4e9c'], vert: ['#2f9e57', '#1b6e39'] };
const BACK = ['#ffe2a8', '#cfe8ef', '#f7cfc4', '#dbe6bd'];
export function portrait(x, n = 0) {
  const [sk, sh] = SKIN[x.skin], [h, hl] = HAIR[x.hair], [t, td] = TOP[x.top], m = k => x.marks.includes(k), bald = x.hair === 'chauve', hat = m('c');
  const eye = m('y') ? '#2a8df0' : '#3a2114';
  return `<path fill="${BACK[n % 4]}" d="M0 0h100v110H0z"/>`
    + (x.long ? `<path fill="${h}" d="M50 12c-27 0-34 20-33 40 0 16-6 28-5 42h76c1-14-5-26-5-42 1-20-6-40-33-40z"/>` : '')
    + `<path fill="${t}" d="M8 110c0-18 16-25 42-25s42 7 42 25z"/><path fill="${td}" d="M38 86q12 12 24 0l3 1q-15 18-30 0z"/><path fill="${sh}" d="M41 72h18v14q-9 9-18 0z"/>`
    + `<g fill="${sk}"><circle cx="24" cy="54" r="6"/><circle cx="76" cy="54" r="6"/><path d="M50 20c-19 0-26 13-26 31 0 19 12 31 26 31s26-12 26-31c0-18-7-31-26-31z"/></g><path fill="${sh}" opacity=".5" d="M50 82c-9 0-17-5-22-13 14 9 30 9 44 0-5 8-13 13-22 13z"/>`
    + (m('b') ? `<path fill="${h}" d="M24 52c-1 26 12 37 26 37s27-11 26-37c-3 9-8 11-13 11H37c-5 0-10-2-13-11z"/>` : '')
    + (bald ? `<ellipse cx="41" cy="29" rx="9" ry="4" fill="#fff" opacity=".45" transform="rotate(-20 41 29)"/>`
      : x.long ? `<path fill="${h}" d="M22 54c-2-24 8-38 28-38s30 14 28 38c-4-12-8-18-14-21-10 5-24 6-32 3-5 4-8 10-10 18z"/><path fill="none" stroke="${hl}" stroke-width="3" stroke-linecap="round" d="M31 26q8-7 19-7"/>`
        : `<path fill="${h}" d="M23 49c-4-22 7-34 27-34s31 12 27 34c-2-6-4-10-7-13-13 2-27 0-36-7-4 5-9 11-11 20z"/><path fill="none" stroke="${hl}" stroke-width="3" stroke-linecap="round" d="M34 23q8-5 18-4"/>`)
    + (m('t') ? `<g fill="#c4581f"><circle cx="31" cy="59" r="1.700"/><circle cx="36" cy="62" r="1.700"/><circle cx="36" cy="56.500" r="1.700"/><circle cx="69" cy="59" r="1.700"/><circle cx="64" cy="62" r="1.700"/><circle cx="64" cy="56.500" r="1.700"/></g>` : '')
    + `<g fill="none" stroke="${bald || x.hair === 'brun' ? '#3a2114' : h}" stroke-width="3" stroke-linecap="round"><path d="M33 42q6-4 11-1M56 41q5-3 11 1"/></g>`
    + `<ellipse cx="39" cy="50" rx="6" ry="5.500" fill="#fff"/><ellipse cx="61" cy="50" rx="6" ry="5.500" fill="#fff"/><circle cx="39.500" cy="50.500" r="3.900" fill="${eye}"/><circle cx="60.500" cy="50.500" r="3.900" fill="${eye}"/><circle cx="41" cy="49" r="1.200" fill="#fff"/><circle cx="62" cy="49" r="1.200" fill="#fff"/>`
    + `<path d="M50 52q-5 8 1 9" fill="none" stroke="${sh}" stroke-width="3" stroke-linecap="round"/>`
    + (m('s') ? '<path fill="#8c2320" d="M37 66h26q-2 12-13 12T37 66z"/><path fill="#fff" d="M39 66h22l-1 4.500H40z"/>' : `<path d="M42 71q8 3 16 0" fill="none" stroke="${m('b') ? '#e9a48f' : '#9c3f33'}" stroke-width="3" stroke-linecap="round"/>`)
    + (m('m') ? `<path fill="${h}" stroke="${hl}" stroke-width=".8" d="M50 62c-5-4-13-1-20 6 7 3 15 2 20-2 5 4 13 5 20 2-7-7-15-10-20-6z"/>` : '')
    + (m('l') ? '<g fill="#dff3ff55" stroke="#20222b" stroke-width="3"><circle cx="38.500" cy="50" r="10"/><circle cx="61.500" cy="50" r="10"/><path fill="none" d="M48.500 49q1.500-2 3 0M28.500 48l-5-2M71.500 48l5-2"/></g>' : '')
    + (m('o') ? '<g fill="#ffcf33" stroke="#a87404" stroke-width="1.200"><circle cx="21.500" cy="65" r="5"/><circle cx="78.500" cy="65" r="5"/></g>' : '')
    + (m('e') ? '<path fill="#8a3fc0" d="M25 84q25 12 50 0l3 10q-28 13-56 0z"/><path fill="#6b2a9b" d="M58 92l13-3 5 21H61z"/><path stroke="#e9c8ff" stroke-width="3" d="M34 88l-2 10M45 91l-1 10M56 91l1 10"/>' : '')
    + (hat ? '<path fill="#20304f" d="M27 26C27 6 38 3 50 3s23 3 23 23z"/><path fill="#f2b13c" d="M26 20q24 6 48 0v8q-24 6-48 0z"/><path fill="#17233c" d="M12 28q38-9 76 0 3 5-4 6-34-7-68 0-7-1-4-6z"/>' : '');
}
