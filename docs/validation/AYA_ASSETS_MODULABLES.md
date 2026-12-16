# Assets modulables — suivi du 16 décembre 2026

## T21 : projets complets nommés — validé sur PC

La rubrique « Mes projets complets » conserve plusieurs configurations sous leur nom, dans IndexedDB, et télécharge un fichier `aya-concert-project`. Le lecteur/validateur et la conversion vers le rendu sont dans la bibliothèque partagée. L’ancien JSON atelier reste accepté. Le public et tous les décors, textures, lumières, positions et ambiances sont conservés ; les réglages caméra ne sont pas encore exportés.

Validation : 14 tests ciblés, TypeScript/lint et parcours Chrome avec trois escaliers, quatre écrans, texture PNG, public en demi-cercle, éclairages et jardin de nuit. La sauvegarde nommée est retrouvée après rechargement, un fichier corrompu est refusé sans perte et le même projet se charge dans le visualiseur autonome et la régie locale. Aucun fichier WAM n’a été modifié.

Aya demande de poursuivre les éclairages, les écrans et la manipulation VR, sans toucher pour le moment à WAM JAM Party. Le dépôt/branche cible de WAM n’est pas confirmé. Les enceintes audio restent en suspens.

## T18 : éclairages réglables — validé sur PC

Quatre types réels BabylonJS : spot, ponctuel, directionnel et ambiant hémisphérique. Le spot existant reste le défaut des anciens JSON. Le champ optionnel `light` conserve type, portée, angle en degrés, concentration et couleur côté sol ; les champs existants conservent couleur, intensité, taille et orientation.

Les curseurs actualisent la même lumière. Changer de type libère l’ancienne lumière sans ajouter de matériaux. Un geste sur un curseur est annulé en une fois. Les commandes inutiles pour un type sont masquées. La taille concerne le luminaire ; la portée est exprimée en mètres. Le cône visible est indicatif, limité à dix mètres, et ne crée pas d’ombres dynamiques.

Validation exécutée : 13 tests unitaires/intégration nouveaux, 19 tests existants de modèles, TypeScript, lint ciblé et un parcours Chrome sur le GPU de l’ordinateur. Ce parcours vérifie les quatre classes Light, les valeurs réelles, l’absence d’accumulation, l’annulation/rétablissement et le rechargement du JSON. Une capture a été inspectée. Ce n’est pas une recette Quest. Les budgets existants des matériaux restent applicables ; aucun nombre illimité de sources simultanées n’est promis.

Référence : [Introduction aux lumières BabylonJS](https://doc.babylonjs.com/features/featuresDeepDive/lights/lights_introduction). Les sources surfaciques rectangulaires et leurs tables LTC ne sont pas incluses dans cette étape.

## T19 : écrans physiques — validé sur PC

La rubrique « Écrans du décor » liste les surfaces plates/cylindriques, leur sortie vidéo et la caméra diffusée. Une sortie peut être partagée ; le choix « Couleur / texture » conserve une surface décorative. Les ajouts et suppressions sont suivis après application depuis l’atelier. Le cas sans écran est explicite et conservé au rechargement. Les trois sorties logiques et leurs ressources restent celles de la régie.

Validation : deux tests métier et les deux tests existants de cycle de vie du runtime, TypeScript ; un parcours Chrome effectue affectation, ajouts, suppressions jusqu’à zéro, vérifie les identités des caméras/flux et recharge le décor. Aucun objet caméra n’est supprimé par la suppression d’un écran.

## T20 : manipulation immersive — validée sur PC

Le comportement BabylonJS `SixDofDragBehavior` déplace les décors depuis une manette. L’autre manette conserve la téléportation existante ; son hook public de sélection maintient la saisie pendant le déplacement. Une dépose valide la transformation dans le document et son historique. La visite VR de la régie reste distincte de l’édition des décors dans l’atelier. Le branchement aux interactions de WAM reste exclu de cette intervention.

Validation : 21 tests ciblés de modèles et ressources, TypeScript, lint ; un parcours Chrome/IWER saisit avec la gauche, déplace l’objet, se téléporte avec la droite, le pose, quitte la VR et vérifie annulation/rétablissement et export JSON. L’erreur initiale de relâchement à la téléportation est corrigée avec `setSelectionFeature`, sans remplacer la locomotion. Le test sur un casque réel reste à effectuer.
