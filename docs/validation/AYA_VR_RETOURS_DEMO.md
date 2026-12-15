# Retours de démonstration — vérifications du 15 décembre 2026

## Résultat sur ordinateur

- 280 tests unitaires/intégration, répartis dans 37 fichiers : échelle et ancrages des musiciens, pieds sur le support, destinations occupées par les personnages, public et cylindre, transformations, retrait des objets et cycle de vie du bouton A.
- TypeScript et ESLint réussis pour le code concerné. Le nouveau script de génération du modèle simple passe aussi ESLint.
- Compilation Vite et préparation de `docs/site` réussies. Les fichiers générés doivent être envoyés sur la branche publiée pour mettre Pages à jour.

Trois scénarios navigateur ont réussi individuellement avec IWER :

1. Joystick : quatre marches, plateau à 1,5 m, hauteur réelle du regard conservée et refus d’une place sous un décor. Le scénario est passé en 4 minutes ; sa capture montre le concert depuis le plateau, sans panneau superposé.
2. Destinations occupées : une place de musicien, une place du public et le volume du cylindre ne déplacent pas le visiteur. Le scénario séparé est passé ; son dossier `test-results/vr-t16-occupied` porte le statut `passed`.
3. Panneau : masqué à l’entrée, ouvert et fermé avec A, sélection contrôleur, retour spatial au bureau et nouvelle entrée sans perte du projet. Ce scénario est passé lors du contrôle ciblé du panneau.

Les premiers essais longs ont été interrompus ou ont perdu le rafraîchissement XR ; ils ne sont pas comptés comme des réussites. Les résultats ci-dessus correspondent aux scénarios effectivement passés. Deux recettes de bureau passent également (`test-results/desktop-t16`) : sauvegarde/restauration et glissement du gizmo avec annulation.

## Contrôle visuel

Le visualiseur indépendant a chargé un export de décor contenant uniquement le cylindre, en jour puis en nuit, sans erreur JavaScript. Les captures locales `test-results/cylindre-day.png` et `test-results/cylindre-night.png` ont été examinées : le cadre d’extrémité opaque, la silhouette et la variation d’éclairage rendent la courbure lisible. Ce contrôle visuel complète les propriétés de matériaux vérifiées avec NullEngine ; il ne valide pas le rendu du Quest.

## Stage minimale pour la suite

Le script `scripts/prepare-wam-simple-stage.mjs` utilise l’export de l’atelier dans un navigateur séparé. Il produit `public/assets/stages/aya-stage-simple.json` et son PNG, sans modifier la session de travail d’Aya. Contrat validé : `wam-stage` v2, `kind: stage`, plateau inclus, zéro décor ajouté, public et musiciens exclus, imagette PNG réelle de 640 × 360. Le modèle a été relu dans `stage-viewer.html` sans erreur JavaScript et son imagette examinée.

Ce fichier prépare la première entrée du futur catalogue WAM. Il n’atteste pas son intégration dans la nouvelle base, qui n’est pas encore fournie. L’analyse des anciens points d’intégration et de la contrainte au sol figure dans `../decors/INTEGRATION_WAM.md`.

## Recette matérielle restant à effectuer

Ouvrir la version publiée dans Meta Quest Browser et tester : échelle des musiciens, marches, plateau, refus d’une arrivée dans un objet, cylindre, A, fermeture/réouverture de l’aide et retour au bureau. Vérifier la lisibilité et la cadence sur le casque. La publication HTTPS permet l’essai ; elle ne remplace pas cette recette et ne transforme pas l’atelier autonome en WAM JAM Party.
