# Survol et manipulation VR — 16 décembre 2026

Retour de Michel transmis par Aya : un écran doit pouvoir être placé sur un côté sans basculer. Les mêmes gestes concernent tous les accessoires manipulables.

- Survol souris/rayon : cadre de prévisualisation, sans changement de sélection ou d’historique.
- Gâchette maintenue : saisie et déplacement natifs ; relâcher pose et enregistre la transformation.
- Joystick de la main porteuse : avant pour éloigner, arrière pour rapprocher, à deux mètres/seconde, avec zone morte et distance de 0,6 à 60 mètres. Cette main ne téléporte pas pendant le réglage ; l’autre conserve la téléportation.
- Grip latéral maintenu : rotation horizontale avec la main, uniquement autour de l’axe vertical Y. Les inclinaisons déjà enregistrées sont conservées ; les mouvements de la manette sans grip ne basculent plus l’objet. Relâcher grip arrête la rotation sans poser l’objet.

Le plateau reste fixe. L’ajout et la suppression restent sur ordinateur. Le panneau A rappelle les commandes. Aucun changement de WAM, du graphe audio ou du système de locomotion.

## Validation exécutée

845 tests unitaires/intégration passent dans 101 fichiers ; TypeScript, ESLint, build et préparation Pages réussissent. Les tests de survol couvrent sélection distincte, départ du rayon et retrait d’un modèle ; ceux de manipulation couvrent la validation et la libération forcée sans double commande.

Sept parcours Chrome passent : cinq recettes VR existantes (absence/refus, escaliers/plateau, obstacles/personnages/cylindre, panneau et retour), le geste complet étendu et le site compilé sous le chemin du dépôt. Le geste émule un vrai contrôleur : survol avant sélection, déplacement, joystick avant/arrière sans déplacement de la tête, mouvement incliné sans grip, rotation avec grip et absence de nouveau basculement après relâchement, portage avec téléportation de l’autre main, dépose, retour, annulation/rétablissement et export de la rotation.

L’essai initial a révélé que le chemin near-drag de Babylon tournait malgré `rotateWithMotionController=false`. L’adaptateur conserve son déplacement natif mais remplace le delta de rotation automatique par l’identité ; la rotation Y est appliquée explicitement au maintien de grip. Les assertions n’ont pas été assouplies.

![Écran tourné autour de Y en VR émulée, vues des deux yeux](captures/aya-vr-rotation-y.png)

Cette validation PC avec IWER ne valide pas le confort ou les performances Quest. À vérifier sur casque : sens du joystick, grip latéral gauche/droite, survol lisible, prise et dépose d’un écran puis d’un arbre, accès au plateau, A et retour au bureau. Les accès de test et IWER sont absents des bundles livrés.
