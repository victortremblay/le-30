# Le 30

Feuille de pointage pour le jeu de dés **« le 30 »**, pensée pour le téléphone de la personne qui tient les points pendant une soirée entre amis ou en famille.

L'app note chaque tour, applique les règles (pertes, gains, punitions en cascade, éliminations) et garde l'historique des parties pour en tirer des statistiques et des commentaires taquins en direct.

## Le jeu en bref

- Chaque joueur commence avec **30 points**. Le dernier joueur encore en vie gagne.
- À son tour, on lance **6 dés** et on en garde **au moins un** à chaque lancer, jusqu'à ce que les 6 soient gardés.
- **Moins de 30** : on perd la différence (un total de 24 coûte 6 points).
- **30 pile** : rien ne se passe.
- **Plus de 30** : on gagne l'excédent (avec 34, on gagne 4 points), puis on relance pour obtenir des 4 :
  - chaque 4 obtenu est mis de côté et on relance les autres ;
  - si tous les dés en main sont des 4, on reprend les 6 dés et on continue ;
  - la punition s'arrête au premier lancer sans aucun 4.
- Les dégâts (nombre de 4 × 4) vont au **joueur suivant**. S'il tombe à 0, le reste passe au suivant, sans jamais revenir au lanceur.

## Fonctionnalités

- **Profils de joueurs** qu'on peut renommer, colorer et archiver.
- **Deux modes de saisie** :
  - *Dé par dé* : on touche les faces gardées à chaque lancer.
  - *Rapide* : on entre le total, puis le nombre de dés de punition.

  On peut aussi passer en saisie rapide pour un seul tour.
- **Probabilités exactes en direct** : chances d'atteindre 30 et de faire 30 pile, en jouant au mieux. Elles sont calculées par programmation dynamique et vérifiées par une deuxième méthode, en force brute.
- **Commentaires humoristiques** à chaque moment du tour, tirés de l'historique réel des joueurs. Les pourcentages n'apparaissent qu'à partir de 5 occurrences.
- **Statistiques** par joueur : victoires, total moyen, 30 pile, punitions réussies, plus gros coup, éliminations, répartition des totaux et des faces gardées, historique des parties.
- **Annulation** du dernier tour, **abandon** d'une partie, **reprise** automatique d'une partie en cours.
- **Trois langues** : français québécois, anglais et espagnol neutres. La langue suit celle du téléphone par défaut.
- **Sauvegarde** : exportation et importation en JSON. La fusion regroupe les joueurs qui portent le même nom.

Les données restent sur l'appareil (`localStorage`). L'exportation sert de copie de sécurité et de moyen de transfert vers un autre appareil.

## Installer l'app

L'app est publiée sur **https://victortremblay.github.io/le-30/**.

Ouvre cette adresse sur ton téléphone, puis choisis « Ajouter à l'écran d'accueil » (ou « Installer l'application ») dans le menu du navigateur. Elle s'ouvre alors en plein écran et fonctionne sans réseau.

Pour reprendre tes joueurs et tes parties de la version artifact, va dans Réglages et copie l'exportation. Ensuite, dans l'app installée, colle-la dans Importer et choisis Fusionner.

## Développement

Prérequis : Node.js 20 ou plus récent.

```bash
npm install
npm test           # tests du moteur (node:test)
npm run build      # génère dist/le-30-v2.html, dist/preview.html et dist/pwa/
npm run e2e        # tests de l'interface dans Chromium (Playwright)
```

`npm run build` produit un **seul fichier HTML autonome** : `dist/le-30-v2.html`. Le fichier `dist/preview.html` est la même page avec un squelette HTML complet, pour l'ouvrir directement dans un navigateur.

`dist/pwa/` contient la version installable : manifeste, service worker hors ligne, icônes et polices incluses. Chaque fusion dans `main` la publie sur GitHub Pages grâce au workflow `.github/workflows/pages.yml`. Les icônes se régénèrent avec `node scripts/icons.mjs`.

Les tests e2e lancent Chromium à `/opt/pw-browsers/chromium`. Ailleurs, installe Chromium avec `npx playwright install chromium` et définis `PW_CHROMIUM` avec le chemin de l'exécutable.

### Structure

```
src/
  engine/        règles, probabilités, statistiques, commentaires (JS pur, sans DOM)
  i18n/          dictionnaires fr / en / es et formatage
  ui/            écrans : partie, configuration, joueurs, statistiques, réglages
  store.js       stockage local, validation, exportation et importation
  main.js        démarrage et navigation
build.mjs        assemble le tout en un seul fichier HTML (esbuild)
tests/           tests unitaires ; tests/e2e/ : tests Playwright
docs/            document de conception et plan de développement
```

Le moteur (`src/engine`) n'importe rien d'autre que lui-même, et un test le vérifie. On peut donc le réutiliser tel quel dans une autre interface.

## Feuille de route

- ~~**PWA**~~ : faite (manifeste, mode hors ligne, icône, GitHub Pages).
- **Application Android** avec Capacitor, à partir du même code.
