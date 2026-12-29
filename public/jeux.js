// Catalogue du menu. Un jeu = un dossier dans public/ + une ligne ici.
// prefix : préfixe de ses données dans localStorage (pour signaler une partie en cours).
export const JEUX = [
  { id: 'bataille', title: 'Bataille navale', text: 'Trouve et coule la flotte adverse.', prefix: 'bn-' },
  { id: "puissance-4", title: "Puissance 4", text: "Aligne quatre jetons avant l'autre.", prefix: "puissance-4-" },
  { id: "mastermind", title: "Mastermind", text: "Perce le code secret de l'autre en premier.", prefix: "mastermind-" },
  { id: "othello", title: "Othello", text: "Encercle les pions adverses pour les retourner.", prefix: "othello-" },
  { id: "qui-est-ce", title: "Qui est-ce ?", text: "Trouve le personnage caché en posant les bonnes questions.", prefix: "qui-est-ce-" },
  { id: "dessin", title: "Dessine et devine", text: "De 2 à 8 copains : un dessine, les autres devinent.", prefix: "dessin-" },
  { id: "laser", title: "Bataille laser", text: "Tire des lasers pour deviner où sont cachés les cristaux.", prefix: "laser-" },
  { id: "dekal", title: "Dékal", text: "Pousse tes cartes pour aligner les mêmes et garder le moins de points.", prefix: "dekal-" },
  { id: "miniville", title: "Miniville", text: "Lance les dés, construis ta ville et finis tes quatre monuments en premier.", prefix: "miniville-" },
];
