// Règles affichées par le bouton « ? ».
export default `<h3>Le but</h3><p>Au Pendu, un joueur choisit un mot secret. Les autres doivent le trouver, lettre par lettre, avant que le bonhomme soit entièrement dessiné.</p>
<h3>Choisir le mot</h3><ul><li><b>Tape un mot</b> de 2 à 24 lettres, ou touche <b>Au hasard</b>. Plusieurs mots, c’est permis.</li><li>Tu peux ajouter un <b>indice</b>, que tout le monde verra.</li></ul>
<h3>Deviner</h3><ul><li>Chacun son tour, on propose <b>une lettre</b>. Si elle est dans le mot, elle s’affiche partout où elle est.</li><li>Sinon, c’est une erreur&nbsp;: <b>un trait de plus</b> sur le dessin.</li><li>Tu as trouvé&nbsp;? Touche <b>Le mot</b> et complète les cases vides. Un mot faux coûte aussi un trait.</li></ul>
<h3>La fin</h3><ul><li><b>Mot trouvé :</b> tous ceux qui devinaient gagnent.</li><li><b>Dix erreurs :</b> le dessin est fini, et celui qui a choisi le mot gagne.</li></ul><p>À la revanche, c’est au joueur suivant de choisir le mot.</p>
<h3>Les accents</h3><p>É, È et Ê comptent comme E, Ç comme C, et Œ s’écrit OE. Les tirets, les apostrophes et les espaces sont déjà affichés.</p>
<h3>Contre l’ordinateur</h3><p>Il choisit le mot. En facile, ce sont des mots de tous les jours, avec un indice. En difficile, des mots plus rares ou plus longs, sans indice.</p>
<h3>Si quelqu’un part</h3><p>Son tour passe, sans erreur. Si c’était à lui de choisir, un mot est pris au hasard : s’il n’est pas trouvé, personne ne gagne.</p>
<h3>Sur un seul téléphone</h3><p>Un joueur tape le mot en cachette, puis passe le téléphone. Les autres devinent ensemble, une lettre chacun son tour.</p>`;
