# 0010 — Écrans du décor : chacun son écran au pupitre

Date : 17 décembre 2026. Décision d'intégration de Hyppolite sur la branche `integration-regie-decors`, qui réunit la régie (`hippolyte_branch_virtual_cam`) et les décors d'Aya (`aya-scene-et-decore`).

## Historique

Une première version du même jour suivait la consigne du tuteur notée dans HANDOFF.md (« garder trois sorties vidéo ») : les écrans du décor partageaient les sorties 1, 2, 3 et n'apparaissaient pas au pupitre. Hyppolite a constaté qu'un écran ajouté dans l'atelier n'avait ni touche ni route au pupitre, et a choisi « tous indépendants ». Cette décision remplace donc, pour les décors chargés dans la régie, le partage des sorties de la [décision 0009](0009-atelier-et-regie-partages.md). **Ce choix s'écarte de la consigne du tuteur ; il est à lui présenter.**

## Décision

1. Les écrans d'un décor qui montrent une vidéo (`videoChannel` différent de 0) sont numérotés 1, 2, 3… dans l'ordre du décor. Ce calcul est fait par `decorScreenSlots`, dans `src/domain/concert/decorScreens.ts`. Il y a six écrans au plus ; au-delà, un écran reste décoratif. Une valeur `videoChannel` de 1, 2 ou 3 veut seulement dire « vidéo » ; elle ne regroupe plus les écrans.
2. L'écran n du décor est l'écran n du pupitre : il a sa touche dans ÉCRANS CIBLES (« ÉCRAN n »), sa ligne « Écran n ← Cn » et sa propre route. Il est pris en compte par DIFFUSER, TOUS LES ÉCRANS, les effets, la séquence, le test hors direct et la projection.
   - Écrans 1 à 3 : ils reprennent les écrans 1 à 3 de la régie, masqués sous le décor. Leur matériau est prêté par `createDecorVideoOutputs`, transitions comprises, sans nouvelle captation.
   - Écrans 4 à 6 : ils sont adoptés comme les écrans ajoutés par un autre code (`attachAddedScreens.adoptAs`), avec un matériau propre. Leurs incrustations décoratives sont masquées.
3. `attachDecorScreens` fait correspondre le pupitre au décor après chaque changement de décor.
   - Les écrans de la régie au-delà de n quittent le pupitre.
   - Ils reviennent quand un décor en demande plus, avec l'image du plus petit écran à l'antenne.
   - Les écrans 1 à 3 du pupitre prennent le nom « Écran n » et gardent leur route.
   - Sans décor, ou avec un décor sans écran vidéo, le pupitre montre les trois écrans GAUCHE, DROITE, CENTRE.
4. « Couleur / texture » (`videoChannel: 0`) retire un écran du pupitre ; les écrans suivants avancent d'un numéro. Le volet « Écrans du décor » de la régie et l'atelier proposent « Vidéo · touche au pupitre » ou « Couleur / texture ».
5. Les écrans posés par un autre code (`category: 'video-surface'`, sans `theme: 'decors'`) restent détectés et prennent le numéro libre suivant, dans la limite de six.
6. Les limites `screenLimits` (6 écrans, numéros 1 à 99) sont définies une seule fois dans `packages/stage-kit/src/domain/screens/screenDefinition.ts` et réexportées par `src/domain/direction/screenRouting.ts`.

## Conséquences

- Supprimer un écran dans l'atelier renumérote les écrans suivants, et leurs routes suivent les numéros.
- Plusieurs écrans du décor ne peuvent plus montrer la même image d'office : il faut les cocher ensemble (ou TOUS LES ÉCRANS) puis DIFFUSER.
- Le plafond de flux vivants ne change pas (au plus quatre sources pendant un passage).
- Tests :
  - `tests/unit/physicalScreens.test.ts` : numérotation ;
  - `tests/integration/decorVideoOutputs.test.ts` : prêt de matériau par écran ;
  - `tests/integration/babylon/addedScreens.test.ts` : passage de 4 écrans à 1, puis retour à 4, plus un écran externe ;
  - `tests/e2e/decorCameras.spec.ts` : décor à quatre écrans dans Chrome.
- Les tests de fusion d'Aya (`concert-integration`, `asset-modules`) sont adaptés au nouveau modèle.
