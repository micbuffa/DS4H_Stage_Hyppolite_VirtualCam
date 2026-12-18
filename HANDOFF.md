# Passation — Atelier de décors Aya / régie Hyppolite

## Mise à jour prioritaire du 18 décembre 2026

L’intégration WAM voisine continue sur Aya : six plateaux, quatre assemblages complets et vingt éléments issus de ce catalogue, avec plusieurs assemblages simultanés (demande explicite d’Aya, sans suppression du premier). Lire `../WAM-Jam-Party/HANDOFF.md` pour le statut courant. Le défaut d’écrans blancs signalé le 17 est **corrigé et vérifié dans la vue finale sur PC** ; les anciennes mentions suivantes sont historiques. `renderConcertEnvironmentAsset` expose les liaisons d’écrans externes et un biais de profondeur pour les terrains superposés ; le lecteur reste unique, lié depuis ce dossier. Le catalogue et les nouveaux parcours WAM sont en recette, pas encore publiés.

La suite complète de ce dépôt repasse : **859 tests / 103 fichiers**, le 18. TypeScript, lint, build principal et récepteur réussis. WAM : 30 tests ciblés, TypeScript, builds recette/production et trois parcours navigateur réussis. Production normale vérifiée sur http://localhost:5180, avec images réelles sur les écrans. Les passages ci-dessus indiquant une recette en cours sont remplacés par ce résultat. Garder `package-lock.json` modifié tel que trouvé à la reprise : ses métadonnées libc ne sont pas un changement requis par cette fonctionnalité, ne pas les écraser ni les inclure sans examen.

## État prioritaire au 17 décembre 2026 — concert portable W2

Lire **`../../outputs/RELAIS_IA_AYA_17_DECEMBRE_2026.md`** (copie suivie dans `../WAM-Jam-Party/RELAIS_IA_2026-12-17.md`) : état détaillé, bonnes branches, fichiers, tests, limites, blocage GitHub et reprise. Les anciens mandats contradictoires ci-dessous sont historiques : Aya autorise maintenant l’intégration dans le **WAM officiel voisin sur Aya**.

La bibliothèque unique `packages/stage-kit` possède désormais `concertEnvironmentAsset.ts`, les définitions/rigs caméra partagés, les liaisons d’écrans et `renderConcertEnvironmentAsset.ts`. Les anciens chemins caméra/labels/liaisons de l’atelier réexportent ces implémentations. Le nouveau bouton dans la régie `index.html` exporte le décor complet, les **caméras réelles du registre**, leurs FOV/poses, les routes et une capture PNG. Le chargement de ce nouveau format en sens inverse dans l’éditeur auteur n’a pas été ajouté.

859 tests/103 fichiers ont passé, ainsi que TypeScript et lint ; deux tests renderer ciblés ont repassé après isolation lumineuse. Le build final W2 reste à faire. Le parcours Chrome a réellement exporté le fichier de cet atelier et l’a chargé/sauvé/rechargé dans WAM en conservant la NoteBox. **Les surfaces vidéo restent visuellement blanches dans WAM malgré les RTT actifs** : défaut prioritaire, pas une intégration écran terminée. Aucun essai Quest de cette version.

Dernier souhait : porter le catalogue de l’atelier dans WAM avec assemblages, scènes dont la **circulaire**, et décors individuels. Pas de caméra orbitale à créer. Le catalogue élargi n’est pas encore codé. La pause du sol clignotant vient d’être branchée côté WAM ; un test de bail passe, son branchement réel reste à vérifier.

Le travail du jour est conservé comme **WIP local** ; lire les derniers commits pour son SHA. W1 WAM est `4c9b8fb`. La publication reste bloquée par 403 du connecteur et l’authentification Git indisponible : ne pas annoncer un push ni un déploiement Pages. Préserver les deux dépôts séparés, sans copie de la bibliothèque, ni nouvelle locomotion ni protocole de régie distante.

Mis à jour le 16 décembre 2026. Lire ce fichier, AGENTS.md et les spécifications avant de continuer. Mettre ce fichier à jour après chaque modification : résultat, tests exécutés et limites restantes.

## Mandat actuel

### Point vérifié le 17 décembre — W1 autorisé et testé localement

Après W0, Aya a explicitement demandé d'ajouter sa première stage au catalogue officiel sur la branche Aya, avec les outils de placement existants. Cette demande remplace les anciennes restrictions WAM ci-dessous. Le dossier voisin `../WAM-Jam-Party` contient maintenant une intégration locale Décors / Stages, le JSON compact et son PNG, une dépendance `file:` vers **la même** bibliothèque `packages/stage-kit`, et un adaptateur vers les Node3D natifs. Aucune copie de l'éditeur ni nouvelle locomotion.

Cinq tests passent sous Babylon hôte 8.56.2 ; TypeScript sans erreur. Recette Chrome du 16 décembre relue le 17 : choix de l'imagette, instanciation, saisie, déplacement de 1,055 m et relâchement réussis, dimensions locales conservées, aucune erreur JavaScript non interceptée ; captures inspectées. Des appels aux services externes sont bloqués par le réseau : pas de validation multiutilisateur. Voir `../WAM-Jam-Party/HANDOFF.md`, `STAGES_AYA.md` et `test-results/stages/result.json`.

L'intégration reste non commitée et non publiée sur Aya (HEAD WAM `e99117c`). La compilation de recette inclut la dernière correction de boîte englobante ; reconstruire la production et vérifier la non-régression instrument avant livraison. Les sessions outils précédentes ne sont plus actives : contrôler les ports avant de proposer un lien en fonctionnement. Aucun essai Quest de cette intégration. L'atelier conserve sa branche ; aucun modèle partagé n'a été modifié pendant W1.

### Historique — W0 et consignes antérieures

Dernier mandat d’Aya : travailler sur la base officielle WAM dans une branche Aya, **analyser et lancer avant toute intégration**. W0 est réalisé sur PC : copie séparée `C:/Users/PC/Documents/Codex/2026-11-06/cr/work/WAM-Jam-Party`, branche locale `Aya` depuis main `e99117c`, sources Git propres. Node 24 ; installations verrouillées, bibliothèque compilée explicitement avec Vite `--configLoader runner`, TypeScript et build WAM réussis. API 3000 (session outil 3936), preview 5173 (session outil 35238) doivent rester actifs. Chrome utilisateur contient la session temporaire avec un NoteBox ajouté depuis le magasin. Aucun décor Aya intégré, aucun essai casque déclaré.

Le rapport et les commandes de reprise sont dans `C:/Users/PC/Documents/Codex/2026-11-06/cr/outputs/WAM_Aya_ANALYSE_LANCEMENT.md` ; l’espace VS Code est `outputs/WAM-Aya.code-workspace`. Le mode dev/optimiseur esbuild reste bloqué par la lecture du parent privé Windows ; la version compilée fonctionne. Les tentatives de dossier extérieur n’ont déplacé aucun fichier. Les versions installées WAM sont BabylonJS 8.56.2 et TypeScript 5.9.3. Le mandat ci-dessus remplace l’interdiction antérieure de cloner/lancer WAM, et ne déclenche pas encore W1. Les enceintes audio restent en suspens.

Nouveau retour : T23 validée sur PC — survol indépendant de la sélection, joystick de la main porteuse pour la distance, grip pour rotation Y uniquement. La téléportation de l’autre main est conservée, aucun fichier WAM modifié. 845 tests/101 fichiers, TypeScript, ESLint, build et sept parcours navigateur réussis ; voir `docs/validation/AYA_VR_ROTATION_Y.md`. La recette Quest reste T12. La publication T23 doit être vérifiée ; le dernier site vérifié avant cette opération était `8eb3421` (déploiement réussi `49771339982`). L’état final de publication est dans `../aya-regie-integration-state.json`.

Aya demande de **ne pas toucher à WAM JAM Party pour le moment**. Elle a depuis fourni le dépôt `WAM-Jam-Party/WAM-Jam-Party`, consulté en lecture seule : `main` au commit `e99117c`. La branche d’intégration reste à convenir. WAM utilise BabylonJS `^8.56.0`, contre `9.34.0` ici : compatibilité à vérifier avant tout branchement. Le clone de Dorian présent à côté est une ancienne base ; ne pas le modifier. Les enceintes audio restent en suspens. Voir `docs/decors/WAM_ANALYSE_LECTURE_SEULE.md`.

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

`createConcertScene` conserve la scène, l’observateur et les trois sorties logiques. `createConcertContent` remplace seulement la géométrie ; `createDecorVideoOutputs` prête les matériaux, y compris les shaders de transition, aux écrans physiques. Les captations excluent les surfaces vidéo pour éviter la récursion. Plusieurs surfaces peuvent partager une sortie. La projection publique reste terminale.

L’atelier s’ouvre dans un iframe depuis la régie, avec validation de l’origine/fenêtre des messages. Les caméras/flux restent vivants pendant l’édition. IndexedDB conserve le décor localement ; cela ne sauvegarde pas les réglages caméra et ne synchronise pas une session WAM.

Le VR standalone utilise `createDecorVR`, la téléportation existante et `SixDofDragBehavior`. Le hook public `teleportation.setSelectionFeature(null)` évite de relâcher les objets pendant un portage ; la sélection normale est rétablie à la dépose. Le décor porté est retiré temporairement des obstacles. La régie VR reste une vue du concert et de ses flux, sans édition des caméras.

## Vérification et publication

Node doit être ≥ 22.18. Sur cette machine le `npm.cmd` système lance un ancien Node ; préférer le runtime fourni :
`C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe` avec `--preserve-symlinks-main`, puis les CLI locaux TypeScript, ESLint, Vitest, Vite et Playwright.

Le serveur canonique de démonstration 5184 doit être conservé. Les serveurs de tests 5189 et Pages 5198 ont été arrêtés après la recette finale. L’ancien serveur 5188 de l’intégration est aussi arrêté. Le test Pages sous le chemin du dépôt est local ; ce n’est pas une publication en ligne.

Tests ciblés : `playwright.assets.config.ts`. Régressions : `playwright.concert.config.ts`, `playwright.fusion-regression.config.ts`, `playwright.decors.config.ts`, `playwright.vr.config.ts`, `playwright.pages.config.ts`. `CONCERT_GPU=hardware` utilise ANGLE/D3D11 ; la sonde de cette machine identifie Intel HD Graphics 520. L’émulation ne prouve pas les performances Quest.

**Publication reprise le 16 décembre** : VS Code est restauré. L’envoi natif vers `origin` est confirmé au commit fonctionnel `bfc51412899cd0613ddbb0ebb562f086eeb718a1`. La mise à jour documentaire suivante et le fork Pages doivent ensuite être envoyés ; vérifier les SHA et le déploiement avant d’annoncer la mise en ligne. L’état final de cette opération est aussi consigné hors dépôt dans `../aya-regie-integration-state.json`. Ne pas automatiser l’application Codex, ses extensions, un terminal UI ni une authentification. Ne pas enregistrer les onglets utilisateur non sauvegardés dans Downloads. Utiliser des push normaux, sans force.
