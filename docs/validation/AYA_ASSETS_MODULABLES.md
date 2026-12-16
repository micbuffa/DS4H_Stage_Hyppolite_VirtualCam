# Assets modulables — suivi du 16 décembre 2026

Aya demande de poursuivre les éclairages, les écrans et la manipulation VR, sans toucher pour le moment à WAM JAM Party. Le dépôt/branche cible de WAM n’est pas confirmé. Les enceintes audio restent en suspens.

## T18 : éclairages réglables — validé sur PC

Quatre types réels BabylonJS : spot, ponctuel, directionnel et ambiant hémisphérique. Le spot existant reste le défaut des anciens JSON. Le champ optionnel `light` conserve type, portée, angle en degrés, concentration et couleur côté sol ; les champs existants conservent couleur, intensité, taille et orientation.

Les curseurs actualisent la même lumière. Changer de type libère l’ancienne lumière sans ajouter de matériaux. Un geste sur un curseur est annulé en une fois. Les commandes inutiles pour un type sont masquées. La taille concerne le luminaire ; la portée est exprimée en mètres. Le cône visible est indicatif, limité à dix mètres, et ne crée pas d’ombres dynamiques.

Validation exécutée : 13 tests unitaires/intégration nouveaux, 19 tests existants de modèles, TypeScript, lint ciblé et un parcours Chrome sur le GPU de l’ordinateur. Ce parcours vérifie les quatre classes Light, les valeurs réelles, l’absence d’accumulation, l’annulation/rétablissement et le rechargement du JSON. Une capture a été inspectée. Ce n’est pas une recette Quest. Les budgets existants des matériaux restent applicables ; aucun nombre illimité de sources simultanées n’est promis.

Référence : [Introduction aux lumières BabylonJS](https://doc.babylonjs.com/features/featuresDeepDive/lights/lights_introduction). Les sources surfaciques rectangulaires et leurs tables LTC ne sont pas incluses dans cette étape.

## T19 : écrans physiques — en cours

Liste et affectations dans la régie, suivi des ajouts/suppressions depuis l’atelier ; validation à consigner après exécution.

## T20 : manipulation immersive — prévue

Réutiliser le comportement BabylonJS de manipulation et la navigation déjà présente. Le branchement aux interactions de WAM reste exclu de cette intervention.
