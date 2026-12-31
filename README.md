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
- Préférences (page « Mon compte ») : design (`public/commun/style.js` + `public/commun/styles/`), sons, vibrations. Gardées sur le téléphone, et dans le compte s'il y en a un.
- Amis et groupes (page « Mes amis », il faut un compte) : `public/commun/amis.js`, nœuds `reseau` et `groupes` de `database.rules.json`. On n'invite que ses amis ou les membres d'un groupe commun ; une invitation dure deux heures.
- Notifications : `public/commun/notif.js`. Bandeau quand le site est ouvert, notification du téléphone quand il est en arrière-plan ; rien quand il est fermé (il faudrait un serveur).
- Limites, vérifiées par Firebase (`database.rules.json`) : 50 comptes (`nombre`) et 30 parties à distance créées par tranche de dix minutes pour tout le site (`garde`). Si tu effaces un compte à la main dans la console, baisse aussi `nombre/n` de 1. Pour débloquer la création de parties tout de suite, efface `garde`.
- Comptes (facultatifs) : ils marchent dès que la dernière version de `database.rules.json` est publiée ; avant, la page « Mon compte » dit qu'ils ne sont pas activés et le reste du site ne change pas. Aucun e-mail, donc aucun mot de passe oublié ne peut être rendu. Dans la console Firebase, tu peux voir les profils (dont prénom et nom) mais pas les mots de passe : ne partage pas cet accès. Pour effacer un compte à la main, supprime `cles/<identifiant>` et `comptes/<identifiant>`. Les victoires sont déclarées par les téléphones, donc un bricoleur peut gonfler les siennes.
- Échecs : `npm run echecs` reconstruit `public/echecs/moteur/` (Stockfish, lecture de photos, règles) ; `chesscam-v6.tflite` vient de huggingface.co/PBatch23888/chesscam-mobilenetv4. Licences dans `public/echecs/moteur/LICENCES.txt`. Ces fichiers (30 Mo) ne sont chargés qu'à l'usage.
- Boîte à idées (`public/avis/`, nœuds `avis` et `lecteur`) : cinq messages au plus par compte. On les lit et on y répond avec `CLE_AVIS=… node tools/avis.mjs`. La clé remplace `CLE_AVIS` dans les règles publiées, elle n'est jamais dans le dépôt.
- Les parties ne sont pas effacées automatiquement (quelques Ko chacune).

## Ajouter un jeu
Dans Claude Code, ouvre ce dépôt et demande « crée un jeu de … » : le skill `creer-un-jeu` s'en occupe.

- `public/jeux.js` : catalogue du menu
- `public/commun/` : salons, invitations, son, styles partagés
- `public/compte/` : page du compte (`commun/compte.js` pour les données, `commun/avatars.js` pour les dessins)
- `public/<jeu>/` : un dossier par jeu

## Développer
- `npm install`, `npm start` (http://localhost:8080), `npm test` pour les règles du jeu.
- `npm run e2e` : tests navigateur, dont une partie à deux téléphones (demande Java et Playwright ; télécharge l'émulateur Firebase).
- `npm run vendor` reconstruit `public/commun/vendor/firebase.js`.
