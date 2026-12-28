# Jeux entre copains : bataille navale

Appli web pour téléphone, sans store : contre l'ordinateur ou à distance avec un code de partie.

## Activer le jeu à distance (gratuit)
1. Sur https://console.firebase.google.com, crée un projet (offre Spark, sans carte bancaire).
2. Ouvre **Realtime Database**, crée la base en Belgique (`europe-west1`), en mode **verrouillé**.
3. Onglet **Règles** : remplace tout par le contenu de `database.rules.json`, puis **Publier**.
4. Copie l'adresse de la base (`https://….firebasedatabase.app`) dans `public/config.js`.

## Mettre en ligne (gratuit)
Dépôt GitHub public, puis **Settings > Pages > Source : GitHub Actions**. Chaque envoi sur `main` publie `public/`.

## Bon à savoir
- La position des flottes est dans la base : un joueur qui fouille avec des outils de développeur pourrait la lire. C'est le prix d'un tir instantané, même si l'autre est hors ligne.
- Les parties ne sont pas effacées automatiquement (quelques Ko chacune).

## Développer
- `npm install`, `npm start` (http://localhost:8080), `npm test` pour les règles du jeu.
- `tests/bot.mjs` et `tests/e2e.mjs` demandent Playwright, le serveur local, et pour le second l'émulateur Firebase Realtime Database sur le port 9000.
- `npm run vendor` reconstruit `public/vendor/firebase.js`.
