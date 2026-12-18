# Passation — Atelier de décors Aya / régie Hyppolite

Mis à jour le 18 décembre 2026. Lire ce fichier, AGENTS.md et les spécifications avant de continuer. Mettre ce fichier à jour après chaque modification : résultat, tests exécutés et limites restantes.

Intégration du 17 décembre 2026 (Hyppolite) : la branche locale `integration-regie-decors` réunit cette branche et `hippolyte_branch_virtual_cam` (galeries, aperçu caméra, mouvements enregistrés, cercle ORBITE / HAUTEUR, écrans ajoutés par un autre code). Sur demande de Hyppolite (« tous indépendants »), chaque écran vidéo du décor est son propre écran au pupitre (1 à 6, touche et route), au lieu de partager les trois sorties ([décision 0010](docs/decisions/0010-ecrans-du-decor-et-ecrans-ajoutes.md)) ; **ce choix s'écarte de la consigne « garder trois sorties vidéo » et doit être présenté au tuteur**. `packages/stage-kit/screenDefinition` accepte désormais 1 à 6 écrans (élargissement compatible) ; aucun fichier WAM modifié.

Passage à BabylonJS 8.56.2 du 18 décembre 2026 (Hyppolite, branche `integration-regie-decors` seulement) : `@babylonjs/core` et `@babylonjs/gui` 8.56.2 en version exacte (T28 de la spécification). Correctif applicatif : `watchSceneReadiness` écoute `unhandledrejection` au démarrage, car la 8.56.2 ne signale pas l'échec de téléchargement d'un shader. Aide de test `tests/helpers/sceneMaterials.ts` pour le `scene.defaultMaterial` créé paresseusement par la 8.56.2. Tests exécutés : TypeScript, ESLint, build, build récepteur, 903 tests unitaires/intégration ; parcours navigateur sous Chrome installé (`PLAYWRIGHT_CHROMIUM_CHANNEL=chrome`, le navigateur Playwright n'est pas installé sur ce PC) : 107 réussis en exécution groupée à deux navigateurs, puis les 14 échecs (délais, fichiers hors configuration dédiée, régression shader corrigée) tous réussis relancés seuls avec leur configuration. Limites : pas de mesure GPU matériel ni d'essai casque avec cette version ; non commité. Avec 6 navigateurs en parallèle, cette machine sature et les parcours échouent par délai : utiliser `--workers=1` ou `2`.

## Mandat actuel

Nouveau retour : T23 validée sur PC — survol indépendant de la sélection, joystick de la main porteuse pour la distance, grip pour rotation Y uniquement. La téléportation de l’autre main est conservée, aucun fichier WAM modifié. 845 tests/101 fichiers, TypeScript, ESLint, build et sept parcours navigateur réussis ; voir `docs/validation/AYA_VR_ROTATION_Y.md`. La recette Quest reste T12. La publication T23 doit être vérifiée ; le dernier site vérifié avant cette opération était `8eb3421` (déploiement réussi `49771339982`). L’état final de publication est dans `../aya-regie-integration-state.json`.

Aya demande de **ne pas toucher à WAM JAM Party pour le moment**. Elle a depuis fourni le dépôt `WAM-Jam-Party/WAM-Jam-Party`, consulté en lecture seule : `main` au commit `e99117c`. La branche d’intégration reste à convenir. WAM utilise BabylonJS `^8.56.0`. Depuis le 18 décembre 2026, la branche `integration-regie-decors` est en `8.56.2` (voir plus haut) ; les autres branches restent en `9.34.0`. Le branchement réel dans WAM reste à vérifier. Le clone de Dorian présent à côté est une ancienne base ; ne pas le modifier. Les enceintes audio restent en suspens. Voir `docs/decors/WAM_ANALYSE_LECTURE_SEULE.md`.

Dernier retour du tuteur : priorité à sauver/charger une configuration complète, présenter le nombre de polygones/lampes et préparer une intégration incrémentale. Garder trois sorties vidéo. Préparer séparément la future régie distante ; ne pas implémenter son réseau ni les menus WAM maintenant. Ne pas développer un autre système de locomotion.

## Dépôt et branches

- Dépôt : `micbuffa/DS4H_Stage_Hyppolite_VirtualCam`.
- Copie de travail principale : `C:/Users/PC/Documents/Codex/2026-11-06/cr/work/hyppolite-publication-aya`.
- Branche de travail/publication : `aya-scene-et-decore`.
- Fork Pages : `Aya0507/DS4H_Stage_Hyppolite_VirtualCam`, branche identique, dossier `/docs`.
- URL simple : https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/ . Elle ouvre `/site/decors.html`.
- L’ancienne copie `work/DS4H_Stage_Hyppolite_VirtualCam` contient des changements utilisateur : ne pas l’écraser.
- `aya-regie-integration` est le worktree isolé utilisé pour préparer la fusion ; sa tête est le merge `5044034`.

## Avancement vérifié

1. **Fusion locale** `5044034` : merge des parents Aya `da6294c` et Hyppolite `21ef812` (`hippolyte_branch_virtual_cam`). La branche de Hyppolite est préservée. 824 tests unitaires/intégration et 20 parcours navigateur couverts ; TypeScript, lint, builds production/récepteur/Pages réussis. Voir `docs/validation/AYA_REGIE_FUSION.md`.
2. **Lumières modulables** `c6dec76` : quatre types réels, curseurs, couleurs, taille, angle/portée, JSON compatible et annulation groupée. 13 tests nouveaux, modèles existants et un parcours Chrome. Voir `docs/validation/AYA_ASSETS_MODULABLES.md`.
3. **Écrans physiques** `ee72bd2` : inventaire, affectation à une sortie, suivi des ajouts/suppressions, cas zéro écran, conservation des caméras/flux. Deux tests métier, cycle du runtime et un parcours Chrome réussis.
4. **Manipulation dans l’atelier VR** : validée sur PC. Le parcours Chrome/IWER de saisie avec la main gauche, téléportation existante avec la droite, dépose, retour au bureau, annulation et export réussit ; 21 tests ciblés, TypeScript et lint réussissent. Aucun essai physique Quest n’a validé cette version.

T21 est validée (`e908b14`) : bibliothèque nommée et format portable `aya-concert-project` dans la bibliothèque partagée ; 14 tests ciblés et parcours Chrome avec trois escaliers, quatre écrans, texture, public, lumières, rechargement, fichier invalide et lecture dans le visualiseur/régie. Les poses caméra ne sont pas encore exportées. T20 est enregistrée dans `198e890`.

T22 est validée : compteurs de triangles avec instances, maillages, lumières actives, textures et poids UTF-8 du JSON compact. Les bornes des racines Mesh vides et les cônes visuels sous le sol ont été corrigés. À la clôture, 844 tests dans 100 fichiers passent, ainsi que TypeScript, ESLint, build et préparation Pages ; 15 parcours navigateur ciblés passent (5 assets, 3 bureau, 3 navigation VR émulée, 3 fusion, 1 site compilé sous le préfixe du dépôt). Captures inspectées dans `docs/validation/AYA_ASSETS_MODULABLES.md`. Aucun accès de fixture ou IWER dans les bundles. T12 redevient la seule tâche décors courante : recette sur casque réel. Le plan WAM/régie distante décrit du travail futur, pas une intégration réalisée.

La préparation Pages normalise les fins de ligne des seuls fichiers HTML générés ; Vite produisait un mélange CRLF/LF et un CR doublé sous Windows. Les chaînes des bundles/shaders restent intactes.

## Priorités suivantes

- Publier normalement les commits Aya une fois VS Code restauré, puis vérifier les SHA distants et Pages ; ne pas annoncer la nouvelle version en ligne avant ces contrôles.
- Faire la recette physique : sauvegarde/rechargement, accès au plateau, collisions, saisie/portage/dépose, boutons et lisibilité ; mesurer les performances du casque avant de définir ses budgets.
- Attendre la branche WAM convenue et l’autorisation d’y travailler. Suivre ensuite le plan : lancement intact, une stage au catalogue, environnement complet, contraintes de sol, lumières, caméras statiques, test local des écrans, régie distante ensuite. La différence BabylonJS 8/9 doit être résolue sans copier la bibliothèque ni installer un deuxième moteur dans WAM.

## Architecture à préserver

`packages/stage-kit` possède les modèles et les contrats portables. `src/domain` reste sans DOM/moteur ; `src/app` adapte l’interface ; `src/infrastructure/babylon` possède les ressources 3D. Ne pas copier la bibliothèque dans le projet WAM.

`createConcertScene` conserve la scène, l’observateur et les trois écrans de la régie (depuis le 17 décembre 2026, ils servent aux écrans 1 à 3 du décor ; voir la décision 0010). `createConcertContent` remplace seulement la géométrie ; `createDecorVideoOutputs` prête les matériaux, y compris les shaders de transition, aux écrans physiques. Les captations excluent les surfaces vidéo pour éviter la récursion. Plusieurs surfaces peuvent partager une sortie. La projection publique reste terminale.

L’atelier s’ouvre dans un iframe depuis la régie, avec validation de l’origine/fenêtre des messages. Les caméras/flux restent vivants pendant l’édition. IndexedDB conserve le décor localement ; cela ne sauvegarde pas les réglages caméra et ne synchronise pas une session WAM.

Le VR standalone utilise `createDecorVR`, la téléportation existante et `SixDofDragBehavior`. Le hook public `teleportation.setSelectionFeature(null)` évite de relâcher les objets pendant un portage ; la sélection normale est rétablie à la dépose. Le décor porté est retiré temporairement des obstacles. La régie VR reste une vue du concert et de ses flux, sans édition des caméras.

## Vérification et publication

Node doit être ≥ 22.18. Sur cette machine le `npm.cmd` système lance un ancien Node ; préférer le runtime fourni :
`C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe` avec `--preserve-symlinks-main`, puis les CLI locaux TypeScript, ESLint, Vitest, Vite et Playwright.

Le serveur canonique de démonstration 5184 doit être conservé. Les serveurs de tests 5189 et Pages 5198 ont été arrêtés après la recette finale. L’ancien serveur 5188 de l’intégration est aussi arrêté. Le test Pages sous le chemin du dépôt est local ; ce n’est pas une publication en ligne.

Tests ciblés : `playwright.assets.config.ts`. Régressions : `playwright.concert.config.ts`, `playwright.fusion-regression.config.ts`, `playwright.decors.config.ts`, `playwright.vr.config.ts`, `playwright.pages.config.ts`. `CONCERT_GPU=hardware` utilise ANGLE/D3D11 ; la sonde de cette machine identifie Intel HD Graphics 520. L’émulation ne prouve pas les performances Quest.

**Publication reprise le 16 décembre** : VS Code est restauré. L’envoi natif vers `origin` est confirmé au commit fonctionnel `bfc51412899cd0613ddbb0ebb562f086eeb718a1`. La mise à jour documentaire suivante et le fork Pages doivent ensuite être envoyés ; vérifier les SHA et le déploiement avant d’annoncer la mise en ligne. L’état final de cette opération est aussi consigné hors dépôt dans `../aya-regie-integration-state.json`. Ne pas automatiser l’application Codex, ses extensions, un terminal UI ni une authentification. Ne pas enregistrer les onglets utilisateur non sauvegardés dans Downloads. Utiliser des push normaux, sans force.
