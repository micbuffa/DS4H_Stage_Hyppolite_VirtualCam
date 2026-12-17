# Retours de démonstration VR et intégration des menus

## Décision

Le retour de Michel et le choix explicite d’Aya conduisent aux changements suivants, sans ajouter de magasin VR autonome :

- Garder la téléportation et la rotation par crans. Les contrôles portent sur l’arrivée virtuelle ; ils ne bloquent pas les déplacements physiques du casque.
- Appliquer une échelle uniforme de 0,8 aux musiciens et à leurs instruments. Les coordonnées d’ancrage utilisent la même échelle ; les pieds restent sur leur support. Les personnages debout mesurent environ 1,72 à 1,81 m.
- Donner aux personnages des volumes fermés invisibles, indépendants de leurs petites pièces visuelles. Enregistrer aussi le groupe et le public dans la navigation. Les amplificateurs gardent leurs volumes solides.
- Filtrer les obstacles voisins une fois par destination avant les sondes d’espace libre ; ne pas parcourir tout le public pour chaque rayon. Conserver les volumes auxiliaires distincts des fusions visuelles et de la sélection.
- Traiter l’écran cylindrique comme un volume extérieur non traversable. Sa surface externe est éclairée, avec une émission réduite à 12 %, une doublure intérieure sombre et deux cadres d’extrémité. Un volume fermé interdit une arrivée au centre même si le rayon d’espace libre reste entièrement à l’intérieur.
- Masquer le panneau à chaque entrée immersive. A sur la manette droite le bascule à l’appui, sans répétition au maintien, au toucher ou au relâchement. Désabonner les contrôleurs retirés et libérer les observateurs au démontage.

## Suite dans WAM

Réutiliser le catalogue, les menus et les gestes de WAM JAM Party. Le panneau local est une aide de démonstration et de retour au bureau. Aya a indiqué que Michel et Adam n’ont pas encore confirmé la branche cible ; ne pas modifier un autre dépôt par supposition. Les points d’adaptation sont décrits dans `../decors/INTEGRATION_WAM.md`.

## Validation et limites

Les dimensions et ancrages se vérifient en logique et avec NullEngine ; les gestes A et joystick se vérifient en navigateur avec IWER. Le rendu de la matière exige un examen visuel. Ces vérifications ne mesurent pas la cadence du Quest et ne clôturent pas la recette matérielle T12.

API vérifiées dans BabylonJS 9.34.0 installé : [composants de contrôleurs](https://doc.babylonjs.com/features/featuresDeepDive/webXR/webXRInputControllerSupport), [WebXRControllerComponent](https://doc.babylonjs.com/typedoc/classes/_babylonjs_core.WebXRControllerComponent), [StandardMaterial](https://doc.babylonjs.com/typedoc/classes/_babylonjs_core.StandardMaterial).
