# Export de stages et bibliothèque commune

La demande écrite de M. Buffa du 20 novembre précise T9 : exporter une stage et la charger dans WAM JAM Party, avec une petite application de test indépendante et la même bibliothèque de rendu dans les deux projets. Cette expérimentation n’exige pas la persistance WAM ni les ports audio de T8.

La bibliothèque est dans packages/stage-kit ; les anciens modules de l’atelier réexportent ses modèles. stage-viewer.html utilise directement le contrat wam-stage v1. Le nouvel export conserve positions, rotations, tailles, couleurs, intensités et faisceaux. Le public et les musiciens sont optionnels. Le sol de l’hôte est préservé. Le JSON atelier aya-decors reste importable.

Améliorations de l’atelier : écran cylindrique, tapis rouge et bâton fluorescent, avec paramètres indépendants ; raccourcis G (déplacer), R (tourner), S (taille), Suppr, Ctrl+Z et Ctrl+Maj+Z ; historique borné à 50 modifications. Les raccourcis ne détournent pas la saisie dans les formulaires. Les textures personnalisées, scènes en croix, végétation et effets audio-réactifs ne sont pas inclus dans cette livraison.

Pour le chargement côté WAM et les vérifications, consulter AYA_INTEGRATION.md dans le dépôt musical-multiverse-vr. Les captures et tests PC ne constituent pas une validation casque.
