# Reproduire l'application « Caméras virtuelles »

Ce document explique comment reproduire l'application à l'identique, dans un autre projet ou sur une autre machine.

## Règle principale : partir du code entier

**La documentation seule ne suffit pas pour une copie exacte.** La forme des objets 3D, les shaders des effets, les animations des vignettes et les réglages fins de rendu n'existent que dans le code. Pour reproduire l'application :

1. **Copier tout le dépôt**, sans en retirer de fichier : `src/`, `packages/stage-kit/`, `server/`, `tests/`, `public/`, `scripts/`, `index.html`, `decors.html`, `stage-viewer.html`, les fichiers de configuration et `package-lock.json`. Ne copier ni `node_modules/`, ni `dist/`, ni `dist-receiver/`, ni `test-results/` : ils sont régénérés.
2. **Garder les mêmes versions**, celles fixées par `package-lock.json` (BabylonJS 9.34.0, Node.js 22.18 ou plus récent).
3. **Lire ensuite les documents ci-dessous** : ils expliquent ce que fait le code, pourquoi il le fait, et comment vérifier que la copie est fidèle.

Si une partie doit être réécrite au lieu d'être copiée (autre cadriciel, autre langage), le code d'origine reste la référence : la documentation décrit le comportement attendu, le code donne les valeurs exactes.

## Documents importants, dans l'ordre de lecture

| Fichier | Rôle pour la reproduction |
| --- | --- |
| [CAMERAS_VIRTUELLES_SPEC.md](CAMERAS_VIRTUELLES_SPEC.md) | La référence fonctionnelle. Lire d'abord la **section 11** (état actuel, écran par écran) et la **section 12** (couleurs, positions, tailles, touches du pupitre, textes, effets, scène et caméras de départ). Les sections 4 et 5 gardent l'historique des révisions datées. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Découpage du code (domaine, application, infrastructure), propriétaire de chaque ressource, flux de rendu et mise en place de chaque tâche et de chaque ajout. |
| [AGENTS.md](AGENTS.md) | Règles du projet : langue, TypeScript strict, tests obligatoires, documents à tenir à jour. |
| [docs/decisions/](docs/decisions/) | Décisions techniques 0001 à 0010 : cache Vite, poses des caméras, premier flux, routage, édition, transitions et budgets, projection, spirale aérienne ; côté décors, atelier, VR, surfaces et collisions, atelier et régie partagés ; enfin 0010, écrans du décor et écrans ajoutés. Les numéros 0005 à 0008 existent deux fois (une série par branche) : se fier au nom complet du fichier. |
| [HANDOFF.md](HANDOFF.md), [docs/decors/](docs/decors/), [packages/stage-kit/README.md](packages/stage-kit/README.md) | Décors d'Aya : passation, atelier et régie partagés, format JSON des scènes, bibliothèque commune. |
| [docs/BABYLONJS_BONNES_PRATIQUES.md](docs/BABYLONJS_BONNES_PRATIQUES.md) | Règles d'usage de BabylonJS suivies par le code. |
| [docs/GUIDE_UTILISATEUR.md](docs/GUIDE_UTILISATEUR.md) | Le parcours de l'utilisateur, pour vérifier la copie à la main. |
| [docs/validation/](docs/validation/) | Rapports T01 à T25 et captures de référence (`captures/`, `t25/`) : le rendu attendu. |
| [index.html](index.html) et [src/style.css](src/style.css) | Toute l'interface HTML, l'aide intégrée et ses styles. |
| [package.json](package.json), [vite.config.ts](vite.config.ts), [vite.receiver.config.ts](vite.receiver.config.ts), [tsconfig.json](tsconfig.json), [eslint.config.js](eslint.config.js), [playwright.config.ts](playwright.config.ts) | Construction, vérifications et tests. |

## Où se trouve quoi dans le code

| Dossier | Contenu |
| --- | --- |
| `src/domain/` | Règles pures, sans BabylonJS ni navigateur : caméras, concert, pupitre et routage, projection, budgets de rendu, écrans. Les valeurs de référence y sont (positions de départ, bornes, disposition des touches). |
| `src/application/` | Commandes (régie, éditeur, projection, enregistrement des mouvements…), ports et modèles d'affichage (libellés, états et raisons de refus du pupitre). |
| `src/infrastructure/babylon/` | Scène 3D, modèles, rendu des flux, effets, pupitre 3D, interactions. |
| `src/infrastructure/browser/` | Fenêtres HTML : galeries, aperçu caméra, enregistrement, cercle de projection, panneaux déplaçables. |
| `src/infrastructure/network/`, `server/receiver/`, `src/receiver/` | Projection vers un appareil du réseau local : client, service local `npm run receiver` et page réceptrice. |
| `packages/stage-kit/` | Bibliothèque commune des décors (modèles, écrans, format JSON `wam-stage`), partagée avec WAM JAM Party. |
| `src/app/`, `src/main.ts` | Assemblage et démarrage, dont l'atelier de décors, l'import, la VR et les projets. |
| `tests/` | Tests unitaires, d'intégration (NullEngine) et navigateur (Playwright). |

## Étapes

1. Installer : `npm ci`.
2. Lancer : `npm run dev`, puis ouvrir l'adresse affichée dans un navigateur de bureau doté de WebGL2.
3. Pour la projection vers un téléphone ou un autre ordinateur : `npm run receiver` dans un second terminal.
4. Vérifier : `npm run check` (types, lint, tests unitaires et d'intégration, deux constructions) doit réussir.
5. Vérifier le rendu : `npx playwright test` (sous Windows, `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome` utilise Chrome installé), puis comparer les captures produites dans `test-results/` avec celles de `docs/validation/`.
6. Parcourir le guide utilisateur à la main et comparer avec les sections 11 et 12 de la spécification.

Un test NullEngine prouve la logique, pas l'image : la fidélité visuelle se juge sur les captures d'un vrai navigateur.

## Données gardées par le navigateur

L'application garde dans `localStorage` la place des fenêtres et les mouvements enregistrés (clés listées en section 12.5 de la spécification), et dans IndexedDB le décor courant et les projets. Une copie neuve démarre sans ces données ; ce n'est pas une différence de reproduction.
