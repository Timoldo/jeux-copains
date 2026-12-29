# Jeux entre copains

https://timoldo.github.io/jeux-copains/

Appli web pour téléphone, sans store : contre l'ordinateur ou à distance avec un code de partie.

## Activer le jeu à distance (gratuit)
1. Sur https://console.firebase.google.com, crée un projet (offre Spark, sans carte bancaire).
2. Ouvre **Realtime Database**, crée la base en Belgique (`europe-west1`), en mode **verrouillé**.
3. Onglet **Règles** : remplace tout par le contenu de `database.rules.json`, puis **Publier**.
   Pour l'accès tricheur, remplace d'abord `MOT_DE_PASSE` (2 fois, en minuscules) par ton mot de passe. Ne l'écris jamais dans ce dépôt : il est public.
4. Copie l'adresse de la base (`https://….firebasedatabase.app`) dans `public/commun/config.js`.

## Mettre en ligne (gratuit)
Dépôt GitHub public, puis **Settings > Pages > Source : GitHub Actions**. Chaque envoi sur `main` publie `public/`.

## Bon à savoir
- La position des flottes est dans la base : un joueur qui fouille avec des outils de développeur pourrait la lire. C'est le prix d'un tir instantané, même si l'autre est hors ligne.
- Accès tricheur : taper le mot de passe dans la case « code » du menu. C'est Firebase qui le vérifie.
- Les parties ne sont pas effacées automatiquement (quelques Ko chacune).

## Ajouter un jeu
Dans Claude Code, ouvre ce dépôt et demande « crée un jeu de … » : le skill `creer-un-jeu` s'en occupe.

- `public/jeux.js` : catalogue du menu
- `public/commun/` : salons, invitations, son, styles partagés
- `public/<jeu>/` : un dossier par jeu

## Développer
- `npm install`, `npm start` (http://localhost:8080), `npm test` pour les règles du jeu.
- `npm run e2e` : tests navigateur, dont une partie à deux téléphones (demande Java et Playwright ; télécharge l'émulateur Firebase).
- `npm run vendor` reconstruit `public/commun/vendor/firebase.js`.
