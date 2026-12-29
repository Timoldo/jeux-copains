// Paires de mots proches : un mot par camp (l'ordre est tiré au sort). Aucun mot n'est utilisé deux fois.
export const PAIRS = `
Café|Thé;Pizza|Quiche;Crêpe|Gaufre;Beurre|Margarine;Miel|Confiture;Croissant|Brioche;Pomme|Poire;Orange|Mandarine;Citron|Pamplemousse;Fraise|Framboise
Cerise|Raisin;Pêche|Abricot;Melon|Pastèque;Banane|Mangue;Ananas|Noix de coco;Carotte|Radis;Tomate|Poivron;Courgette|Concombre;Brocoli|Chou-fleur;Oignon|Ail
Petits pois|Haricots verts;Salade|Épinards;Frites|Chips;Purée|Compote;Fondue|Raclette;Pâtes|Riz;Lasagnes|Raviolis;Hamburger|Hot-dog;Sandwich|Kebab;Ketchup|Mayonnaise
Moutarde|Wasabi;Sel|Poivre;Sucre|Farine;Yaourt|Fromage blanc;Camembert|Brie;Glace|Sorbet;Chocolat|Caramel;Bonbon|Chewing-gum;Sucette|Barbe à papa;Macaron|Madeleine
Éclair|Mille-feuille;Tarte|Gâteau;Cookie|Muffin;Popcorn|Cacahuètes;Jambon|Saucisson;Saucisse|Merguez;Poulet|Dinde;Steak|Côtelette;Œuf dur|Omelette;Huître|Moule
Crevette|Homard;Saumon|Thon;Limonade|Cola;Sirop|Jus de fruits;Lait|Crème;Olive|Cornichon;Amande|Noisette;Couscous|Paella;Céréales|Tartine;Baguette|Pain de mie
Chien|Loup;Chat|Lapin;Lion|Tigre;Guépard|Léopard;Cheval|Âne;Zèbre|Girafe;Vache|Chèvre;Mouton|Lama;Cochon|Sanglier;Poule|Canard
Coq|Paon;Pigeon|Mouette;Aigle|Faucon;Hibou|Chauve-souris;Perroquet|Toucan;Pingouin|Phoque;Dauphin|Requin;Baleine|Orque;Pieuvre|Méduse;Crabe|Scorpion
Grenouille|Crapaud;Crocodile|Hippopotame;Serpent|Lézard;Tortue|Escargot;Souris|Rat;Hamster|Cochon d'Inde;Écureuil|Castor;Hérisson|Porc-épic;Renard|Raton laveur;Ours|Panda
Gorille|Chimpanzé;Éléphant|Rhinocéros;Chameau|Dromadaire;Kangourou|Koala;Cerf|Renne;Abeille|Guêpe;Papillon|Libellule;Coccinelle|Scarabée;Fourmi|Araignée;Moustique|Mouche
Dragon|Dinosaure;Licorne|Sirène;Cygne|Flamant rose;Fourchette|Couteau;Cuillère|Louche;Assiette|Bol;Verre|Tasse;Casserole|Poêle;Four|Micro-ondes;Réfrigérateur|Congélateur
Lave-linge|Lave-vaisselle;Balai|Aspirateur;Éponge|Serpillière;Canapé|Fauteuil;Chaise|Tabouret;Lit|Hamac;Oreiller|Coussin;Couverture|Couette;Drap|Nappe;Rideau|Volet
Fenêtre|Porte;Tapis|Paillasson;Lampe|Bougie;Horloge|Réveil;Montre|Bracelet;Clé|Cadenas;Escalier|Échelle;Ascenseur|Escalator;Cheminée|Radiateur;Douche|Baignoire
Savon|Shampooing;Dentifrice|Brosse à dents;Serviette|Peignoir;Rasoir|Tondeuse;Parfum|Déodorant;Rouge à lèvres|Vernis à ongles;Marteau|Hache;Tournevis|Perceuse;Vis|Clou;Scie|Ciseaux
Colle|Ruban adhésif;Aiguille|Épingle;Parapluie|Parasol;Ventilateur|Climatiseur;Valise|Sac à dos;Panier|Seau;Jupe|Robe;Pantalon|Short;Jean|Jogging;Chemise|T-shirt
Pull|Gilet;Manteau|Blouson;Bonnet|Casquette;Écharpe|Cravate;Gants|Moufles;Chaussettes|Collants;Bottes|Baskets;Sandales|Tongs;Collier|Boucles d'oreilles;Lunettes|Jumelles
Ceinture|Bretelles;Couronne|Chapeau;Stylo|Crayon;Cahier|Agenda;Livre|Magazine;Dictionnaire|Encyclopédie;Règle|Équerre;Ordinateur|Tablette;Clavier|Télécommande;Téléphone|Talkie-walkie
Télévision|Cinéma;Radio|Podcast;Appareil photo|Caméra;E-mail|Lettre;Imprimante|Photocopieuse;Robot|Extraterrestre;Casque|Écouteurs;Vélo|Trottinette;Moto|Scooter;Voiture|Camion
Bus|Tramway;Train|Métro;Avion|Hélicoptère;Fusée|Soucoupe volante;Bateau|Sous-marin;Canoë|Pédalo;Montgolfière|Parachute;Ambulance|Taxi;Tracteur|Bulldozer;Pont|Tunnel
Feu rouge|Passage piéton;Skateboard|Rollers;Téléphérique|Télésiège;Plage|Piscine;Montagne|Volcan;Lac|Rivière;Mer|Océan;Forêt|Jungle;Désert|Banquise;Cascade|Fontaine
Grotte|Cave;Château|Manoir;École|Université;Hôpital|Pharmacie;Restaurant|Cantine;Hôtel|Camping;Cirque|Zoo;Théâtre|Opéra;Musée|Bibliothèque;Boulangerie|Pâtisserie
Supermarché|Épicerie;Parc|Jardin;Ferme|Écurie;Phare|Moulin;Tour Eiffel|Arc de triomphe;Paris|Londres;Italie|Espagne;Japon|Chine;Égypte|Grèce;Pluie|Neige
Orage|Tempête;Arc-en-ciel|Feu d'artifice;Soleil|Lune;Étoile|Planète;Brouillard|Nuage;Rose|Tulipe;Tournesol|Marguerite;Cactus|Palmier;Sapin|Chêne;Médecin|Dentiste
Pompier|Policier;Professeur|Directeur;Boulanger|Cuisinier;Coiffeur|Maquilleur;Facteur|Livreur;Pilote|Astronaute;Roi|Président;Reine|Princesse;Pirate|Cow-boy;Chevalier|Samouraï
Sorcière|Fée;Magicien|Clown;Vampire|Loup-garou;Fantôme|Zombie;Père Noël|Petite souris;Superman|Batman;Harry Potter|Gandalf;Mario|Sonic;Cendrillon|Blanche-Neige;Astérix|Lucky Luke
Tintin|Sherlock Holmes;Avocat|Juge;Détective|Espion;Football|Rugby;Tennis|Badminton;Basketball|Handball;Ping-pong|Baby-foot;Ski|Snowboard;Natation|Plongée;Judo|Karaté
Boxe|Escrime;Golf|Pétanque;Bowling|Billard;Danse|Gymnastique;Course à pied|Randonnée;Escalade|Accrobranche;Surf|Ski nautique;Échecs|Dames;Monopoly|Scrabble;Puzzle|Mots croisés
Cache-cache|Chat perché;Toboggan|Balançoire;Trampoline|Château gonflable;Manège|Montagnes russes;Guitare|Violon;Piano|Accordéon;Flûte|Trompette;Batterie|Tambour;Karaoké|Concert;Peinture|Dessin
Poupée|Peluche;Cerf-volant|Drone;Yo-yo|Toupie;Noël|Anniversaire;Halloween|Carnaval;Mariage|Baptême;Vacances|Week-end;Printemps|Automne;Sieste|Grasse matinée;Rêve|Cauchemar
Rhume|Grippe;Bisou|Câlin;Cadeau|Surprise;Barbecue|Pique-nique;Plâtre|Pansement;Tatouage|Maquillage;Moustache|Barbe;Genou|Coude;Main|Pied;Nez|Oreille;Billet|Pièce de monnaie
`.trim().split(/[;\n]/).map(l => l.split('|').map(w => w.replace("'", '’')));
