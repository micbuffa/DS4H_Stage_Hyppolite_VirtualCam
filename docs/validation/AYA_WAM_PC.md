# Validation PC de l’intégration Aya

Vérifications achevées le 12 décembre 2026. Node 24, Chrome installé, rendu WebGL logiciel SwiftShader pour les tests automatisés. Ce contexte ne mesure pas les performances d’un casque.

## Résultats

- Atelier : 24 fichiers, 181 tests unitaires/intégration passés avec Vitest, un seul worker et une limite de 20 secondes par test. Les premiers lancements concurrents ont atteint des limites de temps sur cette machine ; le passage séquentiel est le résultat retenu.
- Atelier : lint ESLint et TypeScript passent ; build Vite 8 réussi.
- Recette Playwright stage-export.spec.ts : passée (ajout écran cylindrique/tapis/bâton fluorescent, Ctrl+Z/Ctrl+Maj+Z, raccourci rotation, export JSON avec imagette sans musiciens/public, chargement indépendant).
- WAM : TypeScript et build Vite 6 réussis. Les avertissements use client et les gros chunks viennent notamment des dépendances de l’inspecteur, des polices et des composants musicaux existants.
- Recette WAM wam-stage.browser.mjs : passée en session temporaire. Stages/Stages présente les modèles, un clic d’interface crée un Node3D de 72 maillages ; la boîte est à Y=-1,49999979 m (sol=-1,5 m). Le modèle survit à deux reconstructions de poignée, conserve sa transformation, se déplace de 4 m et sa largeur est divisée par deux ; il est ensuite supprimé.

La recette WAM invoque les événements des contrôles du magasin et les transformations Node3D existantes. Des clics réels de souris ont aussi servi à vérifier la navigation Stages/Stages et la sélection. Aucun contrôleur VR physique testé.

## Corrections trouvées par la recette

La reconstruction du hitbox supprimait son modèle enfant. Le modèle est détaché avant l’ancienne boîte et les reconstructions ne replacent plus automatiquement l’objet devant l’utilisateur. Une stage enregistre une boîte englobante unique, évitant les recalculs successifs qui annulaient sa pose initiale. La pose initiale utilise le sol réel de WAM et une orientation horizontale.

## Captures

![Stage réelle dans WAM, après redimensionnement](aya-wam/stage-dans-wam.png)

![Nouveaux décors rechargés dans le visualiseur](aya-wam/atelier-nouveaux-decors.png)

## À vérifier ensuite

Validation Meta Quest, ergonomie et performances matérielles ; validation de M. Buffa ; partage du catalogue à tous les participants. La persistance WAM reste différée. Les tests ne valident pas la latence réseau, l’édition simultanée ou les performances XR.
