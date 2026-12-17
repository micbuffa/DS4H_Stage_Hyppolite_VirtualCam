# Instructions communes aux assistants IA

## État et mandat

Ce dépôt prépare un laboratoire pédagogique BabylonJS de réalisation de concert avec caméras virtuelles. L'implémentation incrémentale est autorisée depuis la demande du 6 novembre 2026, en commençant par T01. Les tests décrits dans la spécification sont obligatoires pour chaque étape implémentée.

Au 15 novembre 2026, T00 à T18 sont terminées selon leurs comptes rendus. Les effets 2D sont validés dans `docs/validation/T13.md` à `T15.md` ; la prévisualisation dans `docs/validation/T16.md` ; les trajets dans `docs/validation/T17.md` ; les séquences, leurs commandes et exercices dans `docs/validation/T18.md`. T18 consigne 402 tests locaux et 54 parcours navigateur couverts sous Windows/Chrome/SwiftShader : 53/54 lors de la longue sélection, puis réussite du parcours d'aperçu rejoué isolément. Les cinq nouveaux parcours et le scénario 19 enrichi passent ; la capture est inspectée. Mise à jour du 19 novembre 2026 : T19 (contrats, `docs/validation/T19.md`), T20 (image générale propre et aperçu dédié, `docs/validation/T20.md`) T21 (cadrage confortable, `docs/validation/T21.md`) et T22 (écran externe et fenêtre locale, `docs/validation/T22.md`, 514 tests ; écran réel non essayé, ouvert pour T25) sont terminées. Mise à jour du 20 novembre 2026 : T23 (récepteur réseau local, `docs/validation/T23.md`) est terminée ; le service `npm run receiver` et le parcours WebRTC sont validés entre deux contextes Chrome du même ordinateur, l'essai avec un vrai téléphone et un autre ordinateur restant ouvert pour T25. T24 (consolidation, profils et mesures, `docs/validation/T24.md`) est terminée ; ses mesures sont faites sous SwiftShader seulement. T25, recette finale sur matériel, est l’étape courante et en cours (`docs/validation/T25.md`). La non-régression, la longue série et les mesures sur le GPU de la machine de régie sont faites. Elles ont corrigé un défaut majeur : la liste de rendu était reconstruite à chaque image. L’écran externe réel, le téléphone, le second ordinateur et le parcours de confort restent à faire avec l’utilisateur. L’ancienne recette T19 est déplacée et étendue à T25, dernière tâche de vérification globale, stabilité et mesures sur GPU matériel. Consulter la spécification version 2.3 ; aucune nouvelle fonction n’est validée par cette mise à jour documentaire.

## Documents à lire avant toute intervention

1. `CAMERAS_VIRTUELLES_SPEC.md` : comportement attendu, tâches et critères de recette.
2. `ARCHITECTURE.md` : découpage obligatoire et dépendances autorisées.
3. `docs/BABYLONJS_BONNES_PRATIQUES.md` : règles de développement et de rendu.
4. Les instructions locales éventuelles du dossier concerné.

## Méthode de travail

- Lire `HANDOFF.md` à la reprise et le mettre à jour après chaque modification avec l’état du code, les tests réellement exécutés et les limites/blocages. Les demandes ultérieures d’Aya autorisent l’intégration dans le dépôt officiel WAM voisin sur la branche Aya ; elles remplacent l’ancienne attente du 16 décembre. Les enceintes audio et la régie distante restent hors implémentation à ce stade. Le relais du 17 décembre dans `../../outputs/RELAIS_IA_AYA_17_DECEMBRE_2026.md` décrit le WIP et le défaut visuel écran encore ouvert.

- Respecter les instructions explicites de l'utilisateur et signaler les contradictions documentaires.
- Distinguer le comportement actuel du socle, des contrats T12, des effets 2D T13 à T15, de la prévisualisation T16, des trajets T17 et des commandes multiécrans T18 des fonctions de projection planifiées T19…T24 et de la recette finale T25. La décision 0006 encadre les contrats, budgets et propriétaires des effets ; les rapports précisent les validations réellement exécutées. Les décisions et rapports historiques conservent leur périmètre. Une mise à jour documentaire seule ne valide aucune fonctionnalité.
- Dans la spécification, marquer les tâches terminées et validées `[DONE]` et conserver un seul marqueur `[CURRENT]` sur l’étape active ; préciser si son implémentation n’a pas encore commencé.
- Implémenter une tâche incrémentale à la fois, dans l'ordre des dépendances ; annoncer les hypothèses et mettre à jour son statut après validation.
- Pour chaque fonctionnalité implémentée, créer ses tests unitaires métier et les tests d'adaptateurs prévus ; compléter avec intégration ou navigateur lorsque le comportement dépend de BabylonJS ou du GPU.
- Tester les résultats observables et les erreurs pertinentes, sans recopier simplement les détails internes.
- Ne jamais présenter un test `NullEngine` comme une preuve de rendu visuel correct.
- Ne pas déclarer une fonctionnalité terminée si ses critères d'acceptation ou ses tests requis ne sont pas satisfaits. Expliquer toute vérification non exécutée.
- Maintenir des fichiers séparés et des dossiers thématiques ; ne pas concentrer la scène, l'interface et la logique métier dans un fichier principal.
- Consulter les API officielles pour la version installée, garder les paquets BabylonJS compatibles et ne pas inventer de signatures.
- Conserver les modifications existantes de l'utilisateur. Ne pas supprimer d'assets ou modifier l'historique Git sans demande.
- Documenter les ressources externes et leur licence. Privilégier les primitives procédurales pour le premier prototype.
- Ne pas publier, déployer ni ajouter de service distant ou de télémétrie sans demande.

## Conventions futures

- Documentation et interface en français ; identifiants du code en anglais.
- TypeScript strict, modules ES, logique métier testable sans DOM ni moteur 3D.
- Identifiants stables : caméras `1..18` : C1…C9 au démarrage, ajout et suppression de n'importe quelle caméra par clic droit (ajout du 14 décembre 2026), écrans `1..3` ; caméras d’observation et de projection hors de cette numérotation ; la projection n’est pas une source affectable aux écrans 1…3.
- Les changements de sélection, d'édition et de diffusion sont des commandes distinctes.
- Chaque ressource BabylonJS a un propriétaire et un cycle de libération explicites.
- Pour la phase transitions, compter les consommateurs d'aperçu et les ressources de rollback ; vérifier les plafonds prévus par la spécification (3 sources au repos sans aperçu, 4 pour aperçu/effet 2D, 5 pour trajet séquentiel). Aucun gel caché d'une source visible pendant un mélange.
- Pour la projection planifiée, compter séparément sa passe terminale (+1 : plafonds combinés 4/5/6), les copies et l'encodage. Elle peut filmer les surfaces vidéo du concert mais ne les alimente jamais ; ne pas modifier les exclusions des captations. La décision 0007 et la section 5.5 précisent permissions, repli manuel et appairage réseau local, sans transport vidéo Bluetooth générique ni service distant implicite.
- Séparer horloge du spectacle et horloge de transition. Les caméras temporaires restent hors numérotation 1..9 ; les restrictions de commande et les annulations suivent la spécification.
- Ne pas assimiler les mesures macOS/SwiftShader du socle à une recette Windows ou à une mesure sur GPU matériel ; ces vérifications restent prévues à T25.
- En fin d'intervention : résumer les changements, les validations réalisées et les limites restantes ; référencer les fichiers concernés.

## Utilisation selon l'assistant

Ce fichier `AGENTS.md` constitue le guide commun, avec la casse conventionnelle attendue notamment par Codex. `CLAUDE.md` et `GEMINI.md` y renvoient pour éviter de dupliquer les règles. Si un outil ne charge pas ces fichiers automatiquement, lui fournir explicitement les quatre documents ci-dessus dans son contexte.

## Volet décors

Intégration du 15 décembre 2026 : l’atelier et la régie `hippolyte_branch_virtual_cam` sont réunis dans le même concert. Lire la décision 0009, `docs/decors/ATELIER_ET_REGIE.md` et `docs/validation/AYA_REGIE_FUSION.md` pour les canaux vidéo, l’édition intégrée, la propriété des ressources et les essais exécutés. Validation PC : 824 tests unitaires/intégration et les recettes navigateur détaillées dans ce rapport. Ne pas confondre cette fusion avec la nouvelle intégration WAM à confirmer avec Michel/Adam ni avec les recettes matérielles ouvertes T25 et T12 décors.

Pour une demande concernant l’éditeur de décors, lire aussi docs/decors/Decors.md et les documents associés. Ce volet documentaire possède son propre plan de tâches et ne remplace ni la spécification de caméras, ni l’architecture racine.
