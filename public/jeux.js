// Catalogue du menu (solo: true = rubrique « Jeux solo »). Un jeu = un dossier dans public/ + une ligne ici.
// prefix : préfixe de ses données dans localStorage (pour signaler une partie en cours).
export const JEUX = [
  { id: 'bataille', title: 'Bataille navale', text: 'Trouve et coule la flotte adverse.', prefix: 'bn-' },
  { id: "puissance-4", title: "Puissance 4", text: "Aligne quatre jetons avant l'autre.", prefix: "puissance-4-" },
  { id: "echecs", title: "Échecs", text: "Mets le roi en échec et mat, ou suis une vraie partie en photo.", prefix: "echecs-" },
  { id: "mastermind", title: "Mastermind", text: "Perce le code secret de l'autre en premier.", prefix: "mastermind-" },
  { id: "othello", title: "Othello", text: "Encercle les pions adverses pour les retourner.", prefix: "othello-" },
  { id: "qui-est-ce", title: "Qui est-ce ?", text: "Trouve le personnage caché en posant les bonnes questions.", prefix: "qui-est-ce-" },
  { id: "dessin", title: "Dessine et devine", text: "De 2 à 8 copains : un dessine, les autres devinent.", prefix: "dessin-" },
  { id: "laser", title: "Bataille laser", text: "Tire des lasers pour deviner où sont cachés les cristaux.", prefix: "laser-" },
  { id: "dekal", title: "Dékal", text: "Pousse tes cartes pour aligner les mêmes et garder le moins de points.", prefix: "dekal-" },
  { id: "miniville", title: "Miniville", text: "Lance les dés, construis ta ville et finis tes quatre monuments en premier.", prefix: "miniville-" },
  { id: "dix", title: "C'est un 10 mais", text: "Un défaut est annoncé : devine la note de 0 à 10. À distance ou côte à côte.", prefix: "dix-" },
  { id: "pendu", title: "Pendu", text: "Devine le mot lettre par lettre, avant que le bonhomme soit dessiné.", prefix: "pendu-" },
  { id: "imposteur", title: "L'imposteur", text: "Tout le monde a le même mot, sauf un. Démasque-le sans te trahir.", prefix: "imposteur-" },
  { id: "front", title: "Qui suis-je ?", text: "Un personnage est collé sur ton front : devine qui tu es.", prefix: "front-" },
  { id: "billes", title: "Solitaire à billes", text: "Saute par-dessus les billes pour n'en garder qu'une.", prefix: "billes-", solo: true },
  { id: "klondike", title: "Solitaire", text: "Le grand classique : range les cartes de l'as au roi.", prefix: "klondike-", solo: true },
  { id: "spider", title: "Spider", text: "Dix colonnes, huit suites à finir. En 1, 2 ou 4 couleurs.", prefix: "spider-", solo: true },
  { id: "freecell", title: "FreeCell", text: "Tout est visible : c'est la réflexion qui compte.", prefix: "freecell-", solo: true },
];
