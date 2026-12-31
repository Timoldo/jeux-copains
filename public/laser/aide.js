// Règles affichées par le bouton « ? ».
import { COLORS, names } from './regles.js';
import { LIGHT } from './cristaux.js';
const row = m => `<li><i style="background:${LIGHT[m]}"></i><span>${m === 0 ? 'aucun cristal touché' : names(m)}</span><b>${COLORS[m].toLowerCase()}</b></li>`;
export default `<h3>Le but</h3><p>L’autre a caché cinq cristaux dans sa mine : un rouge, un jaune, un bleu et deux blancs. Trouve leur place exacte avant qu’il trouve les tiens.</p>
<h3>Avant de commencer</h3><p>Cache tes cristaux : glisse pour déplacer, touche pour tourner. Deux cristaux peuvent se toucher par un coin, jamais par un côté.</p>
<h3>À ton tour</h3><p>Tu fais une seule chose :</p><ul><li><b>Tirer un laser.</b> Touche un chiffre ou une lettre au bord, puis « Tirer ». Tu apprends par où il ressort et de quelle couleur.</li><li><b>Annoncer.</b> Quand tes cinq cristaux sont placés sur ta carte. Tout est juste : tu gagnes. Une erreur : <b>tu perds la partie</b>.</li></ul>
<h3>Les rebonds</h3><ul><li>Sur un <b>biseau</b>, le laser tourne à angle droit.</li><li>Sur une <b>face plate</b>, il fait demi-tour.</li><li>Il prend la couleur de chaque cristal touché. Toucher deux fois la même couleur ne change rien.</li></ul>
<h3>Ta carte</h3><p>Déplace tes cristaux dessus autant que tu veux, même quand l’autre joue. Touche un bord : les pointillés montrent le trajet qu’aurait le laser sur ta carte. Compare avec ce que tu as appris.</p>
<h3>Les couleurs</h3><ul class="mix">${[0, 1, 2, 4, 8, 3, 5, 6, 7, 9, 10, 12, 11, 13, 14, 15].map(row).join('')}</ul>
<h3>Sur un seul téléphone</h3><p>Chacun cache ses cristaux et garde sa propre carte. Avant chaque tour, l’écran se cache et dit à qui passer le téléphone. Touchez « C’est moi » seulement quand vous l’avez en main.</p>`;
