# WAM JAM Party — analyse initiale en lecture seule

16 décembre 2026. Dépôt fourni par Aya : [WAM-Jam-Party/WAM-Jam-Party](https://github.com/WAM-Jam-Party/WAM-Jam-Party). Branche par défaut observée : `main`, commit `e99117c8afc9f958ca933392ddf3d2caa1ed4dc6`. La branche d’intégration reste à convenir. Aucun clone, installation, lancement ou changement de WAM n’a été effectué dans cette intervention ; les sources ont seulement été consultées via GitHub.

## Séparation des projets

Conserver l’atelier et WAM dans deux dossiers/dépôts différents. L’atelier produit les JSON et la bibliothèque commune `packages/stage-kit`. WAM recevra un adaptateur au format existant, après analyse et lancement du socle. Le prototype local atelier/régie ne constitue pas un participant réseau WAM. Les enceintes audio restent exclues.

## Compatibilité à résoudre avant le branchement

Le [package de WAM à cette révision](https://github.com/WAM-Jam-Party/WAM-Jam-Party/blob/e99117c8afc9f958ca933392ddf3d2caa1ed4dc6/package.json) déclare BabylonJS `^8.56.0`, Vite `6.3.4` et TypeScript `^5.8.2`. Depuis le 18 décembre 2026, la branche `integration-regie-decors` est alignée sur BabylonJS `8.56.2` (auparavant `9.34.0`) ; les autres branches restent en 9.34.0. Cet alignement ne valide pas le loader dans WAM. Ne pas supposer que le loader est déjà compatible et ne pas installer deux moteurs en parallèle. Il faut tester la bibliothèque avec la version hôte, ou convenir d’un alignement avec l’équipe ; ne pas modifier les dépendances WAM maintenant.

Le README demande que les Node3D passent par leur `Context`, sans imports de moteur dans leurs implémentations. Le point d’adaptation devra respecter cette séparation : chargement/rendu côté système hôte et factory/contexte appropriés. Ne pas copier toute l’application standalone dans un Node3D.

## Menu et placement existants

- [`src/app/menu/ShopMenuSystem.ts`](https://github.com/WAM-Jam-Party/WAM-Jam-Party/blob/e99117c8afc9f958ca933392ddf3d2caa1ed4dc6/src/app/menu/ShopMenuSystem.ts) ouvre le magasin et relaie les sélections. Son commentaire parle du bouton A, mais le raccord effectif observé utilise `InputManager.y_button.onDown`. Le mapping réel doit être vérifié sur ordinateur/casque, sans annoncer A par supposition.
- [`src/menus/ShopMenu.ts`](https://github.com/WAM-Jam-Party/WAM-Jam-Party/blob/e99117c8afc9f958ca933392ddf3d2caa1ed4dc6/src/menus/ShopMenu.ts) construit catégories/sous-catégories à partir des factories et de leurs tags ; il protège déjà contre la double instanciation. La future entrée « Décors / Stages » doit s’insérer dans ce système.
- [`src/app/node3d/Node3dManager.ts`](https://github.com/WAM-Jam-Party/WAM-Jam-Party/blob/e99117c8afc9f958ca933392ddf3d2caa1ed4dc6/src/app/node3d/Node3dManager.ts) crée les Node3D et leurs imposteurs/boîtes de placement, puis les ajoute au gestionnaire réseau. Il expose déjà des événements de saisie et de libération.
- [`src/xr/inputs/InputManager.ts`](https://github.com/WAM-Jam-Party/WAM-Jam-Party/blob/e99117c8afc9f958ca933392ddf3d2caa1ed4dc6/src/xr/inputs/InputManager.ts) centralise mains, pointeur écran et capacités de déplacement. Réutiliser ces entrées et les interactions Node3D ; ne pas transférer la navigation standalone dans WAM.

Ces observations identifient les points d’entrée, sans constituer encore une proposition de patch validée ni un test fonctionnel.

## Lancement à vérifier lors de W0

Le package définit `npm run all` pour client + serveur, `npm run dev`, `npm run server`, `npm run all_local`, `npm run build` et `npm run preview`. Le README mentionne aussi `all_headset`, qui n’apparaît pas dans les scripts observés : vérifier les scripts réels avant de guider la démonstration. La configuration Vite utilise une origine HTTPS locale et des proxys API/voix/événements vers le serveur ; ne pas désactiver la sécurité du navigateur pour contourner un montage local incomplet.

La prochaine recette devra cloner la branche convenue, lire ses consignes, lancer **sans modification**, choisir une session temporaire et tester le magasin/placement. Ce démarrage n’a pas été exécuté ici.

## Ordre retenu avec les consignes de Michel

1. Sauver/recharger des projets complets dans l’atelier ; afficher leur complexité et maintenir `HANDOFF.md`.
2. Terminer l’analyse et le lancement de la bonne base WAM, sans patch d’intégration.
3. Charger une stage depuis une nouvelle catégorie du magasin, puis placer l’objet avec les outils existants.
4. Charger un environnement complet, conserver les offsets, ajouter les contraintes de sol et les lumières. Préparer les caméras statiques et leurs métadonnées portables ; elles ne sont pas encore exportées dans les projets actuels.
5. Tester une commande locale des trois sorties vidéo avant la régie distante, participant sans avatar, avec protocole et droits de session convenus.

Le détail incrémental et ses critères de test sont dans [la spécification séparée](INTEGRATION_WAM_ET_REGIE_DISTANTE_SPEC.md).
