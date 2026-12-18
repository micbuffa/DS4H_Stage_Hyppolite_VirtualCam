# Utiliser les décors Aya avec les caméras Hyppolite

## Préparer puis réaliser le concert

1. Ouvrir [l’atelier publié](https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/). Choisir une stage, ajouter les décors et placer les écrans.
2. Sélectionner un écran. Dans **Diffusion en régie**, choisir la sortie vidéo 1, 2 ou 3. **Automatique** les répartit successivement ; **Couleur ou texture uniquement** conserve le contenu décoratif. Un écran cylindrique reçoit aussi une sortie vidéo.
3. Cliquer sur **Régie sur ce décor**. La régie s’ouvre avec ce même concert, les caméras de Hyppolite et leurs commandes.
4. Ouvrir **Pupitre de régie**, choisir une caméra, cocher les écrans cibles puis **DIFFUSER**. Depuis le 17 décembre 2026, chaque écran vidéo du décor a sa propre touche (« ÉCRAN n ») et sa propre image ; voir la décision 0010.
5. Pour changer le décor, cliquer sur **Atelier de décors**, faire les modifications, puis **Appliquer à la régie**. Les positions des caméras et les affectations vidéo restent en place. Fermer l’atelier sans appliquer abandonne ces modifications pour la régie.

Les effets et trajets restent ceux de Hyppolite. Pendant un fondu, les surfaces du décor montrent le même fondu que leur sortie logique. Les caméras ne refilment pas les surfaces vidéo pour éviter les images récursives. La réalisation publique, les fenêtres et le récepteur réseau sont décrits dans [le guide de régie](../GUIDE_UTILISATEUR.md).

## Sauvegarde et import

Le décor transmis à la régie est conservé dans ce navigateur et se recharge au prochain lancement. Il reste recommandé de télécharger un JSON dans l’atelier. Un autre navigateur ou un autre casque possède son propre stockage : utiliser **Importer un décor** pour y charger le JSON.

Une stage complète remplace le décor courant. Un JSON de décor seul ou d’assemblage ajoute ses objets au concert. Un fichier invalide affiche une erreur et conserve le décor en place. Cette sauvegarde concerne le décor ; elle ne sauvegarde pas les réglages de la régie et n’est pas une synchronisation WAM JAM Party.

## Voir le concert dans un casque

Depuis la **régie**, ouvrir la même adresse HTTPS dans Meta Quest Browser puis cliquer sur **VR**. Le casque affiche le concert et les images des caméras, avec les commandes de téléportation de l’atelier. Les aides caméra et le pupitre de bureau sont masqués. **A** affiche le panneau spatial, **Retour à la régie** quitte l’immersion. Modifier le décor et préparer la réalisation sur ordinateur.

Le bouton VR de l’atelier reste une prévisualisation du décor. Pour voir les captations de Hyppolite, utiliser celui de la régie. Sur ordinateur sans casque ni émulateur WebXR, le bouton affiche des explications. Les essais PC et l’émulation sont distingués du test sur un casque réel dans [le rapport de fusion](../validation/AYA_REGIE_FUSION.md).

## Reprendre le développement

Le dépôt reste `DS4H_Stage_Hyppolite_VirtualCam`, branche de publication `aya-scene-et-decore`. La régie intégrée provient de `hippolyte_branch_virtual_cam` au commit `21ef812`. Les modèles restent regroupés dans `packages/stage-kit` ; le code des caméras n’est pas copié dans chaque décor. Le nouveau dépôt/branche de WAM JAM Party reste à confirmer avec Michel et Adam.
