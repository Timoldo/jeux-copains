// Images du plateau télé : cartons de notes, pions des joueurs et applaudimètre.
const TONS = ['#d93f34', '#2a62c9', '#ffc32e', '#7a43c4', '#1c8a57', '#ff9ec2', '#0d8ea0', '#7d4d2c', '#ff9142', '#59617d'], SOMBRE = [2, 5, 8];
export const ton = p => TONS[p % 10], encre = p => SOMBRE.includes(p % 10) ? '#1f2a52' : '#fff';
// du rouge (0) au vert (10)
export const COULEURS = ['#d8432f', '#e25a33', '#ec7337', '#f28e3b', '#f5a83c', '#f6c23f', '#d9c446', '#b1c04c', '#86b851', '#5cae56', '#349f5b'];
const ICONES = {
  micro: '<svg viewBox="0 0 48 48"><path d="M18 24l-9 17q-2 4 2 2l17-9z" fill="#1f2a52"/><circle cx="29" cy="18" r="13" fill="#f0523d"/><path d="M19 10q10 3 19 17M17 15q9 4 16 15M24 6q11 5 17 16M18 24Q22 9 37 8M23 29Q28 14 41 14" stroke="#1f2a52" stroke-width="1.600" fill="none" opacity=".55"/><path d="M16.500 20l10.500 10.500" stroke="#ffc32e" stroke-width="5" stroke-linecap="round"/></svg>',
  crayon: '<svg viewBox="0 0 48 48"><path d="M8 40l4-13L33 6l9 9-21 21z" fill="#ffc32e"/><path d="M29 10l9 9 4-4-9-9z" fill="#f0523d"/><path d="M8 40l4-13 9 9z" fill="#ffe9c7"/><path d="M8 40l1.700-5.500 3.800 3.800z" fill="#1f2a52"/><path d="M16 31l17-17" stroke="#d99a0a" stroke-width="2"/></svg>',
};
// carton de juge : une note, « ? », ou une icône
export function carton(v, cls = '', tag = 'span') {
  const e = document.createElement(tag); e.className = 'carton ' + cls;
  if (ICONES[v]) { e.innerHTML = ICONES[v]; e.setAttribute('aria-hidden', true); } else { e.textContent = v; e.style.setProperty('--k', COULEURS[v] || '#2b3a78'); }
  return e;
}
export function pion(p, name, cls = '') { const e = document.createElement('i'); e.className = 'pion ' + cls; e.style.background = ton(p); e.style.color = encre(p); e.textContent = [...name][0]?.toUpperCase() || '?'; e.setAttribute('aria-hidden', true); return e; }

// Applaudimètre : onze cases de 0 à 10, les pions posés sur leur réponse, l'aiguille sur la vraie note.
const X = 160, Y = 156, rad = v => Math.PI * (1 - (v + .5) / 11), at = (v, r) => [X + r * Math.cos(rad(v)), Y - r * Math.sin(rad(v))].map(n => n.toFixed(1));
function part(v, r0, r1) { const a = v - .5, b = v + .5; return `M${at(a, r1)}A${r1} ${r1} 0 0 1 ${at(b, r1)}L${at(b, r0)}A${r0} ${r0} 0 0 0 ${at(a, r0)}z`; }
export function cadran(note, pions) {
  const box = document.createElement('div'); box.className = 'cadran'; box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `La note était ${note}. ` + pions.map(q => `${q.name} : ${q.v}`).join(', '));
  box.innerHTML = `<svg viewBox="0 0 320 184"><path d="M2 184V156a158 158 0 0 1 316 0v28z" fill="#1f2a52"/><path d="M8 178V156a152 152 0 0 1 304 0v22z" fill="#fff6e2"/>
${COULEURS.map((c, v) => `<path d="${part(v, 118, 147)}" fill="${c}" stroke="#fff6e2" stroke-width="2.500"/>`).join('')}
<path class="case" d="${part(note, 26, 118)}" fill="${COULEURS[note]}"/>
${COULEURS.map((_, v) => { const [x, y] = at(v, 132); return `<text x="${x}" y="${+y + 6.500}" class="${v === note ? 'juste' : ''}">${v}</text>`; }).join('')}
<g class="aiguille" style="--a:${((note + .5) / 11 * 180 - 90).toFixed(1)}deg"><path d="M155 156l3.500-116h3l3.500 116z" fill="#1f2a52"/></g>
<g class="pions"></g><circle cx="160" cy="156" r="24" fill="#1f2a52"/><g class="note"><circle cx="160" cy="156" r="20" fill="#fff"/><text x="160" y="165">${note}</text></g></svg>`;
  const g = box.querySelector('.pions'), many = {};
  for (const q of pions) (many[q.v] ||= []).push(q);
  for (const l of Object.values(many)) l.forEach((q, k) => {
    const [x, y] = at(q.v, 103 - k * Math.min(23, 62 / Math.max(1, l.length - 1))), NS = 'http://www.w3.org/2000/svg', c = document.createElementNS(NS, 'circle'), t = document.createElementNS(NS, 'text'), w = document.createElementNS(NS, 'g');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 11.5); c.setAttribute('fill', ton(q.p)); t.setAttribute('x', x); t.setAttribute('y', +y + 5); t.style.fill = encre(q.p); t.textContent = [...q.name][0]?.toUpperCase() || '?';
    w.append(c, t); g.append(w);
  });
  return box;
}
