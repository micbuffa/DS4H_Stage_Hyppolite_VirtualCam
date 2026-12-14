# 0006 - Entrée WebXR dans l’atelier de décors

Le 14 décembre 2026, Aya demande explicitement un bouton VR dans l’atelier. Cette demande étend le prototype de bureau sans modifier le laboratoire des caméras ni l’application WAM voisine.

## Choix

Réutiliser le moteur, la scène et le document courants. Un adaptateur BabylonJS prépare `WebXRDefaultExperience` avant le clic ; le bouton peut ainsi demander une session immersive dans le geste utilisateur. Le port de session expose des états explicites et nettoie ses abonnements. Les erreurs et refus laissent le bureau utilisable.

Le rendu VR est continu, sans temporisation d’inactivité ni plafond FPS de bureau. Dans BabylonJS 9.34, `maxFPS = undefined` retire le plafond ; zéro arrêterait les images. Les contrôleurs utilisent les profils intégrés et des rayons, sans téléchargement de leurs modèles.

Un sol de navigation invisible autorise la téléportation même pour un paysage sans terrain. Un panneau spatial situé sous le regard permet de revenir à l’atelier après un déplacement. Les gizmos du bureau sont suspendus pendant l’immersion ; la sélection et les données restent conservées. Il ne s’agit pas encore d’un éditeur intégral aux contrôleurs ni d’un moteur musical.

## Validation

Tests de commandes pour l’autorisation, la réentrance et les réponses tardives ; recettes navigateur avec un vrai rendu WebGL et IWER (Meta, MIT) comme dépendance de développement. La fixture de test démarre la vraie interface après l’injection WebXR. Elle vérifie les deux yeux, le rendu continu, la sélection et les sorties. Le build de production exclut l’émulateur et les diagnostics.

Le test sur un casque réel et les mesures de confort, mémoire et fréquence restent distincts et à effectuer. Le déploiement n’est pas inclus dans cette modification.
