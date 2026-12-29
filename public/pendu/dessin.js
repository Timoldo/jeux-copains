// Le dessin à la craie : dix traits dans l'ordre (sol, poteau, poutre, corde, tête, corps, bras, jambes), puis le bonhomme libre.
const t = (d, c = '') => `<path class="trait ${c}" pathLength="100" d="${d}"/>`;
const TRAITS = [
  t('M8 151C40 147 78 153 112 149S172 152 192 149', 'bois'),
  t('M42 149C39 110 44 60 41 11', 'bois'),
  t('M30 14C62 10 98 16 137 12M43 45C52 34 62 24 73 14', 'bois'),
  t('M126 13C128 19 124 25 126 32', 'corde'),
  t('M126 32C139 31 147 40 146 50C146 62 137 69 126 69C114 69 106 61 106 50C106 40 114 31 126 32Z') + '<path class="meche" d="M118 34q2-8 7-3q3-8 8 3"/>',
  t('M116 73C122 70 131 70 137 73L139 106C131 109 122 109 113 106Z', 'pull') + '<path class="raies" d="M115 83q12 3 23 0M114 93q12 3 24 0"/>',
  t('M116 76C108 84 104 91 98 99'), t('M137 76C144 84 149 91 155 99'),
  t('M121 108C120 117 118 125 117 134L108 136'), t('M132 108C133 117 135 125 136 134L145 136'),
];
const yeux = '<circle cx="119" cy="48" r="2.600"/><circle cx="133" cy="48" r="2.600"/>';
export const DESSIN = `<svg viewBox="-34 0 234 158" role="img" aria-label="Dessin du pendu"><g class="fantome">${TRAITS.join('')}</g><g class="potence">${TRAITS.slice(0, 4).map((x, i) => `<g data-t="${i + 1}">${x}</g>`).join('')}</g>
<g class="bonhomme">${TRAITS.slice(4).map((x, i) => `<g data-t="${i + 5}">${x}</g>`).join('')}
<g class="mine calme">${yeux}<path d="M120 58q6 3 12 0"/></g><g class="mine inquiet">${yeux}<path d="M115 42l6-2M137 42l-6-2M121 60q5-5 10 0"/></g>
<g class="mine sonne"><path d="M115 45l6 3-6 3M137 45l-6 3 6 3M118 60q3-4 5 0t5 0t5 0"/></g></g>
<g class="libre"><g class="saut"><path d="M126 47C139 46 147 55 146 65C146 77 137 84 126 84C114 84 106 76 106 65C106 55 114 46 126 47Z"/><path class="meche" d="M118 49q2-8 7-3q3-8 8 3"/><path class="pull" d="M116 88C122 85 131 85 137 88L139 121C131 124 122 124 113 121Z"/><path class="raies" d="M115 98q12 3 23 0M114 108q12 3 24 0"/><path d="M116 91C107 86 101 78 97 68M137 91C146 86 152 78 156 68M121 123C119 131 116 139 114 147L105 148M132 123C134 131 137 139 139 147L148 148"/><g class="mine"><path d="M116 63q3-5 6 0M130 63q3-5 6 0M117 70q9 11 18 0z"/></g></g>
<path class="confettis" d="M84 60l5 5M90 40l-1 7M168 58l-5 6M162 38l2 7M78 84h7M174 82h-7"/></g></svg>`;
// erreurs = nombre de traits ; vite : sans animation
export function dessine(box, erreurs, { fin = '', vite = false } = {}) {
  if (!box.firstElementChild) box.innerHTML = DESSIN;
  const s = box.firstElementChild; s.setAttribute('class', `${fin} ${vite ? 'vite' : ''}`); s.setAttribute('aria-label', `Dessin du pendu : ${erreurs} trait${erreurs > 1 ? 's' : ''} sur 10`);
  for (const g of s.querySelectorAll('[data-t]')) g.classList.toggle('on', +g.dataset.t <= erreurs);
  s.dataset.mine = fin === 'perdu' ? 'sonne' : erreurs >= 8 ? 'inquiet' : erreurs >= 5 ? 'calme' : '';
}
