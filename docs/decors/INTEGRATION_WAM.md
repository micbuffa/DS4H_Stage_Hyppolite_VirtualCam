# Export de stages et bibliothèque commune

La demande écrite de M. Buffa du 20 novembre précise T9 : exporter une stage et la charger dans WAM JAM Party, avec une petite application de test indépendante et la même bibliothèque de rendu dans les deux projets. Cette expérimentation n’exige pas la persistance WAM ni les ports audio de T8.

La bibliothèque est dans packages/stage-kit ; les anciens modules de l’atelier réexportent ses modèles. stage-viewer.html et WAM chargent les contrats wam-stage v1 et v2. Le nouvel export conserve positions, rotations, tailles, couleurs, intensités, faisceaux et textures embarquées. Le public et les musiciens sont optionnels. Le sol de l’hôte est préservé. Le JSON atelier aya-decors reste importable.

Améliorations de l’atelier : six formes de plateau, seize types de décor et trois kits thématiques, avec paramètres indépendants ; raccourcis G (déplacer), R (tourner), S (taille), Suppr, Ctrl+Z et Ctrl+Maj+Z ; historique borné à 50 modifications. Les raccourcis ne détournent pas la saisie dans les formulaires. Le public se configure en rangées, demi-cercle ou disposition organique (0 à 240 personnes). Les textures PNG/JPEG/WebP sont optimisées à 512 px, puis embarquées dans le modèle.

## Extensions du 13 décembre 2026

`wam-stage` v2 ajoute `kind` (stage, decor, assembly ou audience), `origin` en mètres et `include.stage`. Un décor isolé ne recrée pas de plateau. L’assemblage stocke ses éléments et leurs transformations relatives à son origine. La réinsertion dans l’atelier attribue des identifiants neufs et mutualise les images identiques. La v1 continue de charger un plateau complet avec son origine historique [0,0,10].

Les objets, le sol et leurs répétitions UV utilisent des textures indépendantes. Le document accepte huit images de 1024 px maximum (l’import par l’interface produit au plus 512 px), 100 éléments et 6 Mo de données atelier. Un modèle autonome est limité à 8 Mo, avec son imagette ; le décodeur WAM vérifie aussi les dimensions réelles des images avant création.

L’atelier enregistre le projet et jusqu’à 32 modèles dans IndexedDB, séparément par origine de navigateur. Choisir le contenu de l’export permet de conserver un objet, une sélection d’éléments, les spots ou le public. Le visualiseur indépendant cadre automatiquement la taille du modèle, même pour un petit décor isolé.

WAM propose le panneau « Mes décors · sauvegardes locales » : importer un modèle, enregistrer les décors du monde, restaurer un enregistrement ou exporter/importer une sauvegarde JSON autonome. `aya-wam-world` v1 contient les modèles embarqués avec position, quaternion et échelle uniforme. Limites : 24 modèles et 20 Mo par sauvegarde. La restauration prépare les nouveaux modèles avant de retirer les anciens et préserve les instruments. La fermeture d’une session temporaire n’efface pas la sauvegarde locale explicite.

Cette persistance concerne les décors sur cet ordinateur et cette adresse. Elle ne constitue pas un nouveau service de sauvegarde des comptes, du graphe musical ni une validation de synchronisation multi-utilisateur. Les URL/ports de développement distincts possèdent des bibliothèques locales distinctes.

Le catalogue de démonstration contient dix exports : Festival, Club, Horizon, Orbit, Luna, Prisme, les trois assemblages et le public en arc. Les ressources et visuels sont procéduraux, créés dans le projet ; aucune photographie ni modèle externe soumis à une autre licence n’est ajouté. `scripts/create-creative-catalog.mjs` permet de régénérer les nouveaux modèles et leurs captures depuis l’atelier lancé.

Pour le chargement côté WAM et les vérifications, consulter AYA_INTEGRATION.md dans le dépôt musical-multiverse-vr. Les captures et tests PC ne constituent pas une validation casque.
