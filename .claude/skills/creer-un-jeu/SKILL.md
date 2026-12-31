---
name: creer-un-jeu
description: Créer un nouveau jeu dans l'appli « Jeux entre copains » (ou en remanier un), du choix des règles jusqu'à la mise en ligne. À utiliser dès que l'utilisateur demande d'ajouter un jeu au projet (« ajoute un puissance 4 », « fais-moi un nouveau jeu », « j'aimerais un petit bac »), contre l'ordinateur ou à distance avec un code.
---

# Créer un jeu

L'utilisateur n'est pas développeur : parle-lui en français simple, sans jargon, et choisis toi-même tout ce qui est technique. Exigence de départ : **aussi fluide que Plato**, gratuit, jouable au doigt sur téléphone.

## 1. Cadrer
Si le jeu est nommé, prends ses règles les plus connues, annonce en une phrase celles que tu retiens, et avance. Ne pose une question que si deux versions donnent vraiment deux jeux différents.

Convient : tour par tour, tirs calculés sur chaque téléphone (billard, mini-golf), quiz, dessin. Pour de l'action en direct (course, air hockey), préviens que ça dépend de la 4G : l'architecture envoie des coups, pas des images.

## 2. Générer la base
```
npm install
npm run nouveau-jeu -- puissance-4 "Puissance 4" "Aligne quatre jetons avant l'autre."
```
Cela crée `public/<id>/`, ses tests, et l'ajoute au menu (`public/jeux.js`). C'est un morpion complet : il marche déjà, remplace-le morceau par morceau. L'`id` ne change plus après la mise en ligne (liens, salons, parties enregistrées).

| Fichier | Rôle |
|---|---|
| `regles.js` | Règles pures : `replay(starter, moves)` et `botMove(...)`. Ni DOM ni réseau. |
| `app.js` | Affichage, toucher, animations. |
| `aide.js` | Règles du jeu, en français simple. La coque les montre partout avec le bouton « ? », sans arrêter la partie. À tenir à jour quand une règle change. |
| `index.html`, `style.css` | Accueil du jeu et plateau. |
| `affiche.svg` | Illustration de la carte du menu (3:2, sans police externe). |
| `tests/<id>.test.mjs`, `tests/<id>.duo.mjs` | Règles ; partie à deux téléphones. |

Exemple plus riche (placement caché, glisser-déposer, effets) : `public/bataille/`.

## 3. Les principes à garder
- **L'état se déduit des coups.** On ne stocke que la liste des coups ; `replay` recalcule tout. C'est ce qui permet de reprendre après une coupure. `replay` ignore tout coup invalide ou hors tour : ce qui vient de la base n'est pas fiable.
- **Réaction immédiate.** Jouer = `room.link.move(...)`. Firebase rappelle `onRound` localement aussitôt, sans attendre le réseau. N'ajoute jamais d'attente du serveur.
- **Même résultat sur les deux téléphones.** Pas de `Math.random()` ni d'horloge dans `replay`. Un tirage se fait chez celui qui joue et part dans le coup, ou vient d'une graine envoyée par `setup`.
- **Animer sans bloquer.** Seulement `transform` et `opacity`, ou le canvas de `fx.js`. Les coups en attente s'animent l'un après l'autre (`pump`). Une animation finit par `setTimeout`, jamais par `requestAnimationFrame` seul (il s'arrête quand l'onglet est caché). La variable `epoch` annule une animation quand on quitte ou recommence.
- **Texte venu de l'autre joueur** : `textContent`, jamais `innerHTML`.

## 4. Ce que fournit `public/commun/`
`coque.js` gère pseudo, création de salon, code, invitation et QR code, présence, messages, revanche, reprise, son et bouton retour. Ne les réécris pas.
- `start({ rules, id, title, store, players, onRound, resumeBot, onHome })` : à appeler une fois, à la fin. `players` = nombre exact de joueurs (2 par défaut, 8 au plus). Pour un nombre variable, ajoute `min` : `players` devient le maximum, le créateur lance la partie depuis le salon d'attente, et `onRound` reçoit le vrai nombre dans `players` (il occupe `setup[0]` de la manche 0). Au-delà de 2, utilise `nameOf(place)` au lieu de `foeName()`. Exemple : `public/dessin/`, où plusieurs joueurs écrivent en même temps (file d'envoi avec nouvel essai) et où un chrono survit au départ d'un joueur.
- `onRound({ first, round, me, starter, moves, setup })` : appelé à chaque changement. `first` = début de manche ou retour dans la partie. Il peut être rappelé sans nouveau coup (présence, message).
- `room.link.move(round, index, texte)` : coup, texte de 200 caractères au plus, `index` = nombre de coups déjà joués. `room.link.setup(round, texte)` : préparation par joueur, 2000 au plus, écrite une seule fois. `move` renvoie une promesse : `false` si le serveur a refusé.
- `show`, `say`, `bubble`, `sheet`, `goHome`, `leaveRoom`, `rematch`, `foeName`, `makeStore`, `wait`.
- `resultat(gagne)` : à appeler à la fin de chaque partie, sur chaque téléphone, avant toute attente : `true`, `false` ou `null` (égalité). Compte les victoires du joueur connecté à son compte (`compte.js`), une seule fois par manche même après un rechargement ; sans compte, ne fait rien. En solo, `record()` de `solo.js` l'appelle déjà.
- `passe.js` : partie sur un seul téléphone (bouton `id="local"`, à prévoir pour tout jeu à plusieurs). `equipe(min, max, noms => …)` demande qui joue ; `await passer(nom, dit)` cache l'écran jusqu'à « C'est moi » quand le jeu a des secrets. La partie se range sous la clé `bot` avec `local: true`, et `resultat` n'est pas appelé. Modèle court : `public/mastermind/app.js` ; tests dans `tests/un-telephone.nav.mjs`.
- `fx.js` : `play('tap'|'turn'|'hit'|'splash'|'sunk'|'fire'|'win'|'lose')`, `boom`, `splash`, `shoot`. Ajoute des sons dans `SOUNDS`.
- Notifications et invitations d'amis : automatiques. `say('À toi…')` prévient le joueur qui regarde autre chose : commence donc le texte de son tour par « À toi ».
- La page doit garder les identifiants `home`, `game`, `bar`, `status`, `resume`, `goFriend`.
- La partie contre l'ordinateur est enregistrée sous la clé `bot` de son `store`, et effacée à la fin.

**Jeu solo** : `solo: true` dans `public/jeux.js` (rubrique « Jeux solo » du menu) et dans `start()`, pas de bouton `goFriend`. Un solitaire de cartes = `regles.js` + `graines.js` + quelques lignes d'`app.js`, tout le reste est dans `commun/cartes.js` ; prends `public/klondike/` comme modèle et ajoute-le à `tests/cartes.*`.

**Accès tricheur** (`commun/triche.js`, `public/tricheur/`) : il marche tout seul avec un nouveau jeu si `onRound({ first: true })` réinitialise bien tout, même en milieu ou en fin de partie. Si le jeu a un secret dans `setup`, ajoute une ligne à `SECRETS`. S'il utilise `min`, ajoute-le à `GROUP`.

Une modification de `commun/` touche tous les jeux : relance alors tous les tests.

**Règles Firebase** : `setup` et `moves` suffisent, n'ajoute pas de champ. Si `database.rules.json` doit vraiment changer, l'utilisateur doit recoller son contenu dans la console Firebase, avant la mise en ligne : dis-le-lui clairement. Les données secrètes (cartes en main) sont lisibles par un joueur bricoleur ; signale-le si le jeu en dépend.

## 5. Le look
Chaque jeu a son propre univers : redéfinis `--sea` (fond), `--deep`, `--foam`, `--red`, `--ink` en tête de `style.css`, et dessine en SVG de vraies pièces reconnaissables, avec lumière et ombre. Pas de copie du bleu de la bataille navale, pas d'emoji en guise de pièces. L'affiche du menu montre le jeu en action. Cibles d'au moins 44 px (ou viser puis relâcher), tout visible sans défiler sur un iPhone SE (375 × 667), `prefers-reduced-motion` respecté.

Le joueur peut aussi choisir le design Galerie (clair) ou Séance (sombre) : `commun/styles/*.css` change les accueils, boutons et panneaux, le plateau garde ses couleurs. Vérifie un nouveau jeu avec `STYLE=galerie` et `STYLE=seance` devant la commande e2e.

## 6. Vérifier
```
npm test
SHOTS=/un/dossier npm run e2e -- tests/<id>.duo.mjs tests/menu.nav.mjs
```
Adapte les deux fichiers de tests au jeu : victoire, égalité, coup invalide, coup hors tour, rechargement en pleine partie, revanche, ordinateur qui ne joue jamais un coup interdit. **Regarde les captures** et corrige ce qui déborde ou manque de relief. Joue aussi une partie contre l'ordinateur dans le navigateur. Avant d'envoyer, lance `npm run e2e` en entier.

## 7. Mettre en ligne
Un envoi sur `main` publie le site (https://timoldo.github.io/jeux-copains/). N'envoie que si l'utilisateur a demandé le jeu ou la mise en ligne et que tous les tests passent, puis attends que l'action « Mise en ligne » soit au vert. Termine par le lien, les règles retenues, et ce qui n'a pas été testé sur de vrais téléphones.
