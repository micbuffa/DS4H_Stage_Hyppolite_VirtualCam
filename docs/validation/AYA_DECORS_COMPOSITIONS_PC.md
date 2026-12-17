# Décors et compositions — recette desktop du 13 décembre 2026

Portée : atelier `hyppolite-publication-aya`, bibliothèque unique `packages/stage-kit`, adaptateur dans `musical-multiverse-vr` (branche Aya). Babylon 9.34 dans l’atelier et 8.56 dans WAM ; versions conservées. Chrome sur Windows, rendu logiciel SwiftShader pour les tests automatisés.

## Fonctionnalités validées

Six formes de stage, seize types de décor et trois kits thématiques ; export d’un décor seul, d’un assemblage coché, du public ou des éclairages ; import avec identifiants renouvelés ; bibliothèque locale de modèles et projet IndexedDB. Public déterministe en rangées, demi-cercle ou disposition organique, évitant les emprises du plateau et de la passerelle. Textures personnalisées embarquées et répétitions UV indépendantes.

Dans WAM : dix modèles et leurs captures réelles dans Stages/Stages ; import direct d’un JSON depuis le panneau local ; sauvegarde autonome du contenu et des transformations ; restauration dans une nouvelle session temporaire. Un oscillateur réel est conservé pendant la restauration des décors. Une image illisible ne remplace pas le monde courant.

## Preuves automatisées

- `vitest run` : 218 tests réussis, 30 fichiers (suite complète avant l’ajout des quatre tests du stockage).
- `vitest run tests/unit/localStore.test.ts` : quatre tests réussis : données invalides, refus du navigateur, autre onglet bloquant et quota dépassé. TypeScript et lint vérifiés après correction du typage de la fixture.
- `tests/e2e/stage-export.spec.ts` et `creative-workflow.spec.ts` : deux recettes réussies (export avec imagette, visualiseur indépendant, texture, sélection, bibliothèque, nouveaux identifiants, public, rechargement, document invalide).
- `tests/stages/wam-persistence.browser.mjs` : import d’une vraie image, position/rotation/échelle, enregistrement local, export JSON, restauration, préservation d’un instrument, rejet d’image corrompue et nouvelle session temporaire réussis.
- `tests/stages/wam-stage.browser.mjs` : catalogue réel, création au sol Y=-1,49999979 m, deux reconstructions sans disparition, déplacement de 4 m, largeur divisée par deux et nettoyage final réussis. 72 maillages pour Festival, avec une borne de non-régression sous 150.
- Builds de production et vérifications TypeScript des deux applications réussis. Les avertissements de dépendances WAM (`use client`, imports dynamiques et taille des chunks) ne bloquent pas le build.

Vite précompile ensemble les imports Babylon de la bibliothèque liée et ceux de l’hôte. Sans cette précaution, le mélange de builders bruts et de classes optimisées empêchait les tests `instanceof` et les fusions : 445 maillages au lieu de 72. Le dossier des catalogues générés est exclu de la surveillance ; une actualisation explicite recharge le catalogue.

## Limites de cette recette

Ces preuves ne mesurent pas la fréquence d’affichage d’un Meta Quest et ne valident pas ses contrôleurs. La signalisation distante était inaccessible depuis la sandbox : le comportement multi-utilisateur n’est pas couvert. Les erreurs 401 de rafraîchissement d’un invité et le favicon 404 proviennent de l’application hôte et n’ont pas empêché les recettes locales. La persistance ajoutée sauvegarde les décors, pas le graphe audio complet ni les comptes.

La publication GitHub est distincte de l’enregistrement local dans Git et du lancement du prototype. Les dépôts de travail restent sur leurs branches dédiées ; les fichiers de livraison fournissent les correctifs à transmettre.
