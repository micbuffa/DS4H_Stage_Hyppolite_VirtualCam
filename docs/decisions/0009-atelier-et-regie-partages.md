# 0009 — Atelier Aya et régie Hyppolite dans un même concert

Date : 15 décembre 2026. Décision d’implémentation demandée par Aya.

> Le 17 décembre 2026, la [décision 0010](0010-ecrans-du-decor-et-ecrans-ajoutes.md) remplace le partage des trois sorties décrit ci-dessous : dans la régie, chaque écran vidéo du décor est son propre écran au pupitre.

## Contexte

L’atelier et le laboratoire de caméras ont évolué sur des branches différentes du même dépôt. La base Aya publiée est `da6294c` ; la régie développée par Hyppolite est `origin/hippolyte_branch_virtual_cam`, commit `21ef812`. Intégrer seulement l’ancien écran de démonstration aurait perdu les transitions, la projection et les caméras ajoutables. La fusion est préparée dans `aya-regie-integration`, sans modifier la branche de Hyppolite.

## Décision

Le concert de la régie contient la géométrie produite par la bibliothèque commune `packages/stage-kit`. Remplacer le décor remplace seulement ses modèles et ses obstacles ; les caméras, routes, transitions, aperçus et sorties publiques restent propriétaires de leurs ressources.

Les trois écrans logiques de la régie restent les points de sortie. Leurs supports de démonstration sont masqués lorsqu’un décor Aya est chargé. Chaque surface d’écran du décor emprunte le matériau de sa sortie, y compris le shader pendant une transition. Elle ne crée ni texture vidéo ni captation supplémentaire et ne détruit pas les ressources empruntées. Plusieurs écrans peuvent partager la même sortie.

`videoChannel` vaut `1`, `2` ou `3` pour une sortie vidéo et `0` pour conserver le contenu décoratif. En l’absence de valeur, les écrans sont affectés successivement aux trois sorties ; cette affectation devient explicite lors de la transmission à la régie. Retirer un autre écran ne déplace donc pas les canaux déjà enregistrés. Cette propriété optionnelle est compatible avec les anciens JSON.

Les surfaces vidéo sont exclues des captations pour éviter les images récursives. La projection publique conserve son rôle terminal et peut voir les écrans du concert ; elle ne les alimente jamais.

## Édition et conservation

Depuis l’atelier, « Régie sur ce décor » conserve le document dans IndexedDB puis ouvre la régie sur la même origine. Dans la régie, « Atelier de décors » ouvre le même éditeur dans un dialogue. Le rendu principal est suspendu pendant cette édition ; le moteur, le registre des caméras et les routes restent en place. « Appliquer à la régie » remplace les modèles dans la même scène BabylonJS, ferme l’éditeur et reprend le rendu. L’édition est refusée pendant une transition, une projection active ou une session VR.

Les messages de l’éditeur sont acceptés uniquement depuis la fenêtre enfant attendue, avec la même origine, et leur document est validé. Un JSON incorrect conserve le concert courant. Les JSON d’un décor seul ou d’un assemblage ajoutent des éléments avec de nouveaux identifiants ; une stage complète remplace le décor. Le stockage est local au navigateur : il ne sauvegarde pas les réglages caméra et ne synchronise pas une session WAM.

## VR et limites

Le bouton VR de la régie utilise la même scène et les mêmes flux. Les aides caméra et le pupitre de bureau sont masqués pendant l’immersion, puis restaurés. Le panneau spatial de retour reste accessible avec A. Le casque exige une origine HTTPS ou une connexion locale sécurisée.

Cette intégration concerne l’atelier et la régie Hyppolite. Elle ne choisit pas à la place de Michel et Adam le nouveau dépôt de WAM JAM Party. L’émulation WebXR sur PC ne prouve ni le confort ni la cadence d’un Meta Quest ; la recette matérielle reste ouverte.

## Vérification

Les contrats JSON et les canaux sont testés sans moteur. Les adaptateurs BabylonJS vérifient les ressources empruntées, le remplacement de la géométrie et les transformations des musiciens. Les parcours Chrome vérifient une vraie image caméra, l’édition intégrée, le rechargement, les écrans plats/cylindriques et la VR émulée. Les résultats exécutés sont consignés dans `docs/validation/AYA_REGIE_FUSION.md`.
