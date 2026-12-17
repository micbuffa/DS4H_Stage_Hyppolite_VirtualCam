# 0010 — Écrans du décor et écrans ajoutés par un autre code

Date : 17 décembre 2026. Décision d'intégration demandée par Hyppolite : réunir la régie (`hippolyte_branch_virtual_cam`) et les décors d'Aya (`aya-scene-et-decore`) sur la branche `integration-regie-decors`.

## Contexte

Deux règles se recouvraient :

- côté décors ([décision 0009](0009-atelier-et-regie-partages.md)), les surfaces d'écran d'un décor empruntent l'une des **trois sorties vidéo** logiques (`videoChannel` 1, 2 ou 3, ou 0 pour un écran décoratif). Le tuteur demande de garder trois sorties vidéo ;
- côté régie (ajout du 16 décembre 2026), tout maillage marqué `metadata.category === 'video-surface'` posé par un autre code devient un écran routable de plus (4 à 6), avec ses touches au pupitre.

Les surfaces des décors portent aussi `category: 'video-surface'` (avec `theme: 'decors'` et `decorId`). Sans règle commune, chaque écran du décor serait devenu un écran 4, 5, 6, et deux modules auraient écrit son matériau à chaque image.

## Décision

1. Un maillage `video-surface` qui porte `theme: 'decors'` n'est **jamais** adopté comme écran ajouté (`addedScreenMark` renvoie `null`). Il suit son `videoChannel` et affiche la sortie 1, 2 ou 3, transitions comprises.
2. La détection des écrans ajoutés reste active pour tout autre code (par exemple WAM JAM Party plus tard) : jusqu'à six écrans au total.
3. Les limites des écrans (`screenLimits`, 6 écrans, numéros 1 à 99) sont définies une seule fois dans `packages/stage-kit/src/domain/screens/screenDefinition.ts`. `src/domain/direction/screenRouting.ts` les réexporte. `ScreenDefinition.id` devient un entier, au lieu de `1 | 2 | 3`. Cet élargissement reste compatible avec les documents et appels existants.
4. `createScreens` de la bibliothèque porte `ScreenSurface` et inscrit `screenName` dans les métadonnées des surfaces intégrées. Les anciens chemins de `src/` réexportent la bibliothèque, comme l'a voulu Aya.

## Conséquences

- Charger un décor ne change ni la liste des écrans du pupitre (1, 2, 3) ni les routes. L'inventaire « Écrans du décor » d'Aya montre la sortie de chaque surface.
- Un test d'intégration NullEngine (`tests/integration/babylon/addedScreens.test.ts`) vérifie ce câblage : décor chargé, aucun écran 4 à 6, matériau emprunté à la sortie 1, et un écran externe toujours détecté à côté. Il ne vérifie pas l'image affichée.
- Les numéros de décision 0005 à 0008 existent deux fois (une série par branche). Les liens utilisent les noms complets de fichier, donc aucun lien n'est cassé ; les fichiers ne sont pas renommés.
