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

## Prochaine intégration avec Adam : cible à confirmer

Aya a confirmé que le dépôt et la branche de cette nouvelle intégration ne sont pas encore désignés. Aucune modification du projet WAM voisin n’est faite au titre de T16. Les validations de la branche locale `Aya` documentées plus haut ne prouvent pas le fonctionnement dans la future branche d’Adam.

La consigne finale de Michel remplace la proposition d’un magasin VR propre à l’atelier : réutiliser les menus et les gestes de WAM. Les points existants dans le prototype sont `src/menus/ShopMenu.ts` (catégorie Stages), `src/stages/stageCatalog.ts` (catalogue JSON et thumbnails) et `src/stages/StageN3D.ts` (adaptateur vers les objets manipulables du logiciel). Le rendu commun reste `packages/stage-kit`, référencé comme dépendance ; ne pas en recopier les sources dans WAM.

Après confirmation de la cible :

1. Préparer une branche Aya depuis la base indiquée et lancer une session temporaire sans décor ajouté.
2. Vérifier les API actuelles du catalogue et du positionnement ; adapter le chargeur commun sans recréer ces outils.
3. Afficher une imagette dans le catalogue hôte, choisir un modèle et le poser au sol avec la souris, puis avec les contrôleurs.
4. Tester taille, orientation, suppression et changement de modèle sans supprimer les instruments ni modifier leurs connexions.
5. Valider sur ordinateur puis sur Quest l’échelle, les déplacements, les collisions et les budgets de rendu. Distinguer cette recette de celle de l’atelier autonome.

Le bouton A de l’atelier ouvre seulement son aide et son retour provisoires. L’intégration devra adopter la convention de menus du logiciel hôte.

## Retour suivant : une seule stage et contrainte au sol

Le retour de Michel transmis le 15 décembre demande de vérifier la base du projet avec l’équipe : le dossier local `musical-multiverse-vr` est toujours sur `Aya`, avec `origin` vers Dorian et le remote `aya` vers le fork d’Aya. Cela ne désigne pas le nouveau dépôt de travail. Ne pas créer un fork supplémentaire ou reporter les modifications dans ce dépôt par supposition ; demander le lien de la base choisie par l’équipe. Les invitations GitHub exigent également le dépôt et les identifiants des personnes concernées.

### Première recette dans le dépôt confirmé

1. Une seule imagette dans le catalogue hôte permet de choisir une stage simple. Aucun menu concurrent dans l’atelier.
2. Le choix crée une stage horizontale sur le sol du logiciel, en mètres, sans public ni musiciens. La bibliothèque JS/TS partagée dessine les données JSON ; le JSON ne contient pas une copie de la bibliothèque.
3. La stage reste au sol après déplacement, changement de taille et rotation autour de l’axe vertical. Les déplacements en hauteur et le basculement sont contraints pour les stages, sans imposer cette règle aux écrans et éclairages suspendus.
4. La sauvegarde du logiciel hôte conserve modèle, position horizontale, orientation et taille ; le rechargement reproduit le résultat. Utiliser son mécanisme de persistance plutôt qu’un second système isolé. Dans l’ancien prototype, IndexedDB ne constitue pas une persistance partagée des sessions.
5. Valider d’abord sur ordinateur, puis avec les contrôleurs VR. Ajouter ensuite les éclairages et autres décors.

Dans l’ancien prototype, `src/stages/placeStage.ts` corrige le point bas uniquement à l’ajout au menu ou à l’import. `N3DHandleInstance.applyFrame` applique ensuite directement position, rotation et taille ; `Node3DInstance.updatePosition` transmet l’état sans réappliquer de contrainte. La restauration dans `stagePersistence.ts` applique aussi la pose sauvegardée directement. L’analyse du code établit les endroits à reprendre ; elle ne constitue pas une validation dans la nouvelle base.

La contrainte devra être appelée par les chemins de manipulation et de restauration du nouvel hôte, avant la synchronisation de la pose. Après recalcul des matrices : `positionY += hauteurDuSol - minimumYDuModèleDansLeMonde`. La hauteur appartient à l’hôte ; ne pas coder dans le JSON la valeur `-1,5` de l’ancien prototype. Conserver X/Z et le cap, neutraliser le basculement et recalculer le point bas après changement de taille. Vérifier notamment une origine de modèle décalée, deux tailles différentes, un cap à 90°, un sol différent et une sauvegarde ancienne en hauteur. Les instruments existants doivent garder leurs interactions.

### Modèle minimal portable

`scripts/prepare-wam-simple-stage.mjs` utilise l’export réel de l’atelier pour préparer `public/assets/stages/aya-stage-simple.json` et son PNG : plateau Club, finition bois, aucun décor ajouté, musiciens et public exclus. Le script contrôle le contrat v2, les options et l’imagette de 640 × 360, puis charge le fichier dans le visualiseur indépendant. Il n’écrit pas dans le dépôt WAM et ne remplace pas son catalogue. Cette recette vérifie le modèle et la bibliothèque commune, pas le menu du nouvel hôte.

Après génération avec l’atelier local lancé : `node scripts/prepare-wam-simple-stage.mjs`. Adresse de contrôle : http://127.0.0.1:5184/stage-viewer.html?asset=/assets/stages/aya-stage-simple.json . L’ajout de l’entrée de catalogue et de sa contrainte attend le dépôt confirmé.
