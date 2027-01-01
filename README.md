# Tâches

Liste de tâches partagée entre deux personnes. Site statique (Preact), données dans Firebase (Firestore), connexion Google.

- `npm ci && npm run build` construit le site dans `docs/`, à servir par GitHub Pages (branche principale, dossier `/docs`).
- `firestore.rules` : règles d'accès. Remplacer `ADRESSE_1` et `ADRESSE_2` dans la console Firebase, jamais dans ce dépôt.
- Le domaine du site doit figurer dans Firebase > Authentication > Paramètres > Domaines autorisés.
- La configuration dans `src/firebase-config.js` est publique par nature : ce sont les règles qui protègent les tâches.

Une tâche peut porter `subs`, `{ id: { title, done, order } }` ; les plus anciennes ne l'ont pas.

Elle peut aussi porter `comments`, `{ id: { text, by, at } }` : le texte, la place (`f` ou `a`) de la personne qui l'a écrit, et l'heure en millisecondes. Chacun ne supprime que les siens.

Une tâche qui se répète porte `repeat` (`j1`, `s1`, `s2`, `m1`, `a1`) et `repeatFrom`, sa première échéance. La cocher ne la termine pas : elle passe à sa prochaine date.

L'icône d'une catégorie est dans `foyer/reglages`, `icons: { idCatégorie: nom }`, avec une icône par défaut quand elle manque. Les dessins
(`src/icons.js`, et `src/more-icons.js` pour ceux qu'on trouve par la recherche, chargé seulement dans les paramètres) viennent de [Lucide](https://lucide.dev), licence ISC.
Une icône de `more-icons.js` a aussi son dessin dans `drawings: { idCatégorie: [nom, couleur, dessin] }`, pour s'afficher dès l'ouverture.

L'ordre des catégories est propre à chaque téléphone (`localStorage`, clé `ordre`) : appui long dans la colonne, puis glisser (`src/sort.js`).

L'avatar d'une personne est dans `foyer/reglages`, `avatars: { f: nom, a: nom }`. Absent ou vide, son initiale s'affiche. Les dessins
(`public/avatar-*.svg`) viennent de [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), licence MIT.

Une catégorie perso est notée dans `foyer/reglages`, `owners: { idCatégorie: 'f' ou 'a' }`. L'appli la masque à l'autre personne, mais les règles
d'accès ne la protègent pas. L'entrée reste après la suppression de la catégorie, pour que ses tâches ne passent pas chez l'autre.

L'écran (`app.jsx`) ne parle à Firebase qu'à travers `link.js`, qui charge `store.js` après le premier affichage. Ne pas importer
Firebase ailleurs : l'ouverture redeviendrait lente.

## Essais

`npm test` vérifie les dates. `tests/regles.test.mjs` et `tests/parcours.cjs` demandent `node build.mjs --essai`, Playwright
et les émulateurs Firebase (Auth 9099, Firestore 8080) avec les adresses `un@exemple.fr` et `deux@exemple.fr`.

## Changer l'appli sans perdre de tâches

Ne jamais renommer ni supprimer un champ existant de `taches` ou de `foyer/reglages` : en ajouter un nouveau, avec une valeur par
défaut à la lecture. L'autre téléphone peut garder l'ancienne version quelques heures.
