// Bateaux vus du dessus, avant à gauche. Une case = 40 unités.
const gun = (x, back) => `<g><path fill="#24404c" d="M${back ? x : x - 17} 17h17v2.200h-17zM${back ? x : x - 17} 21h17v2.200h-17z"/><circle cx="${x}" cy="20" r="6.5" fill="#46616d"/><circle cx="${x - 1}" cy="18.5" r="4" fill="#6d8791"/></g>`;
const hull = (w, fill = '#8fa6ad') => `<path fill="#0003" d="M6 25Q22 8 48 9H${w - 14}q10 4 10 15t-10 13H48Q22 38 6 25z"/>
<path fill="#4d6671" d="M3 20Q20 5 46 5H${w - 12}q9 5 9 15t-9 15H46Q20 35 3 20z"/><path fill="${fill}" d="M9 20Q24 8 46 8H${w - 14}q7 5 7 12t-7 12H46Q24 32 9 20z"/><path fill="#fff" opacity=".22" d="M9 20Q24 8 46 8H${w - 14}q4 3 6 8H40Q24 16 9 20z"/>`;
const box = (x, y, w, h, f = '#c5d2d3') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#3d5662"/><rect x="${x}" y="${y}" width="${w}" height="${h - 2.5}" rx="2" fill="${f}"/>`;
const ART = [
  `<path fill="#0003" d="M8 10h180l8 6v20H20z"/><path fill="#3a525d" d="M4 13L20 4h168l9 7v20l-8 5H22L4 27z"/><path fill="#5d7782" d="M8 14l14-7h164l8 6v16l-7 4H24L8 26z"/>
   <path stroke="#fff3d6" stroke-width="1.8" stroke-dasharray="9 6" d="M16 21h166"/><path stroke="#fff3d6" stroke-width="1.2" d="M30 30L128 12"/>
   ${box(118, 5, 34, 9)}<circle cx="135" cy="9" r="2.5" fill="#e8452c"/>
   ${[52, 72, 92].map(x => `<path fill="#fff3d6" d="M${x} 27l5-1 3-4h2l-1 4h5l2-2v6l-2-2h-5l1 4h-2l-3-4z"/>`).join('')}`,
  hull(160) + gun(44) + gun(64) + box(76, 11, 30, 18) + box(82, 14, 12, 12, '#fff3d6') + `<circle cx="113" cy="20" r="5" fill="#e8452c"/><circle cx="113" cy="20" r="2.5" fill="#24404c"/>` + gun(132, 1),
  hull(120) + gun(40) + box(52, 12, 24, 16) + `<rect x="57" y="15" width="8" height="10" fill="#fff3d6"/><circle cx="83" cy="20" r="4" fill="#24404c"/>` + gun(97, 1),
  `<path fill="#0003" d="M10 24q0-11 22-11h62l20 11-20 11H32q-22 0-22-11z"/><path fill="#24404c" d="M5 20Q5 8 30 8h60l25 12-25 12H30Q5 32 5 20z"/><path fill="#46616d" d="M9 18Q10 11 30 11h58l17 7z"/>
   <path fill="#24404c" d="M103 9h6v22h-6z"/><rect x="42" y="13" width="26" height="14" rx="7" fill="#16303b"/><rect x="43" y="13" width="23" height="10" rx="5" fill="#6d8791"/><circle cx="51" cy="18" r="2.5" fill="#e8452c"/>`,
  hull(80, '#a9bcc1') + box(36, 12, 18, 16) + `<rect x="40" y="15" width="6" height="10" fill="#fff3d6"/><path fill="#24404c" d="M57 11h14v3H57zM57 26h14v3H57z"/>`,
];
export const shipSvg = (i, size) => `<svg viewBox="0 0 ${size * 40} 40" aria-hidden="true">${ART[i]}</svg>`;
