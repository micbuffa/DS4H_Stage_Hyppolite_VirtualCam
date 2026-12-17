# Spécification - Éditeur de décors 3D pour WAM JAM Party

## Statut et périmètre
Spécification et suivi. Premier prototype de bureau autorisé par Aya le 12 novembre 2026, en cours de validation. Voir POINT_PROF.md et la décision 0005 ; les étapes détaillées ci-dessous ne sont pas toutes accomplies.
Objectif : un éditeur web spécialisé BabylonJS pour assembler, positionner, redimensionner et texturer des décors low-poly destinés à WAM JAM Party.
Le premier livrable est une expérimentation sur ordinateur ; la scène exportée devra ensuite être évaluée dans le navigateur d’un Meta Quest 3.
Ce projet ne vise pas à remplacer Blender, ni à développer un moteur audio ou une nouvelle plateforme collaborative.

## Ressources et éléments à confirmer
- Éditeur existant : https://github.com/Jempasam/3d_wam_editor
- Démonstration à tester : https://jempasam.github.io/3d_wam_editor/app/
- Autre dépôt fourni : https://github.com/micbuffa/DS4H_Stage_Hyppolite_VirtualCam
  Ce dépôt héberge un laboratoire de caméras virtuelles. Son README décrit T01 à T06 comme implémentées ; ces validations antérieures n’ont pas été réexécutées ici. Cette spécification de décors est ajoutée sur aya-scene-et-decore ; l’intégration avec l’éditeur WAM reste à confirmer.
- Article à lire : https://insa-lyon.hal.science/hal-05627990/
- Vidéo à regarder : https://www.youtube.com/watch?v=6dYesOW6qhc&list=PLNUy77gRLMkw&index=2
- Deux articles transmis par Aya ont été consultés ; les vidéos et Ten years of Web Audio Modules restent à étudier.
Le README de l’éditeur décrit des interfaces 3D WAM et un export JSON. Cela ne prouve pas que cet export accepte déjà des mondes complets.
L’intégration WAM JAM Party et le rôle du logiciel appelé « 3DCoder » dans les échanges doivent être clarifiés.

## Parcours utilisateur cible
Ouvrir l’éditeur > choisir un modèle de scène > ajouter un décor > le sélectionner à la souris > le déplacer, tourner ou redimensionner > modifier son apparence > prévisualiser > sauvegarder > exporter.
Les commandes souris constituent la première cible. L’édition immersive aux contrôleurs et la coédition réseau sont hors première version.

## Articulation avec le laboratoire existant
Les tâches T0 à T10 ci-dessous appartiennent au volet décors, distinct des tâches T00 à T11 de CAMERAS_VIRTUELLES_SPEC.md. Leur statut ne modifie pas celui du laboratoire. La variante à un écran, les trois spots RGB, la persistance et la cible Quest sont des objectifs du volet décors, pas des changements déjà appliqués au laboratoire à trois écrans. L’architecture racine reste la référence pour toute modification de son code.

## Convention de validation
Chaque fonctionnalité future comprend ses tests unitaires, écrits lors de son implémentation, avant son passage à « terminé ».
Les tests unitaires ne valident pas seuls un rendu visuel, un geste souris réel ou les performances d’un casque : prévoir aussi les contrôles d’intégration et manuels indiqués.
Les étapes complètes ci-dessous ne sont pas déclarées terminées. Le prototype en couvre un sous-ensemble ; voir VALIDATION_PROTOTYPE.md.

## T0 - Comprendre et établir la référence
Actions : lire les articles, regarder les vidéos, tester la démonstration ; relever les entrées/sorties WAM ; identifier le dépôt de développement et celui d’intégration ; inventorier les scripts et versions existants.
Livrable : notes d’expérimentation, procédure de lancement vérifiée et exemple réel de chargement/export.
Critères : chaque dépôt a un rôle confirmé ; le comportement de référence et les erreurs observées sont consignés.
Tests : inventorier et exécuter les tests existants si disponibles, sans inventer de commandes ni de résultats. Aucune nouvelle feature à tester à ce stade.
Dépendance : aucune.

## T1 - Préparer le socle de développement
Actions : appliquer AGENTS.md, architecture modulaire et conventions BabylonJS ; identifier le moteur de tests et ajouter un test de référence pertinent.
Critères : commandes réelles de lancement, tests et build documentées ; séparation données/rendu.
Tests unitaires : création et nettoyage d’une scène minimale sans objets résiduels ; validation d’une transformation valide/invalide.
Contrôle navigateur : ouverture, redimensionnement de la fenêtre, fermeture propre.
Dépendance : T0.

## T2 - Première scène et variantes
Features : plateau, sol, escalier ; modèle avec écran arrière seul et modèle avec écrans gauche, droit et arrière ; largeur paramétrable.
Critères : modèles distincts sélectionnables ; éléments identifiés ; dimensions cohérentes ; les écrans sont initialement des surfaces visuelles, sans flux vidéo.
Tests unitaires : nombres et rôles des écrans ; dimensions strictement positives ; position relative des écrans ; mise à l’échelle du groupe ; absence de doublons après changement de modèle.
Contrôle visuel : visibilité depuis le public, accès à la scène et absence d’intersections manifestes.
Dépendance : T1.

## T3 - Bibliothèque de décors
Features : haut-parleurs latéraux, pylônes, lampes, cabine de sonorisateur, musiciens et instruments simplifiés, public low-poly.
Critères : chaque modèle possède identifiant, catégorie, origine/licence, dimensions et paramètres ; musiciens/public sont des représentations visuelles sans moteur audio ajouté.
Tests unitaires : catalogue sans identifiants dupliqués ; création et suppression par catégorie ; instances indépendantes pour les paramètres éditables ; modèle inconnu traité explicitement.
Contrôle visuel : silhouettes lisibles et public ne masquant pas la scène.
Dépendance : T2.

## T4 - Éclairage de concert
Features : trois spots rouge/vert/bleu sur les pylônes ou au-dessus de la scène ; orientation vers les musiciens ; représentation visible des faisceaux.
Critères : distinguer la lumière qui éclaire les surfaces du volume visuel simulant son faisceau ; puissance, couleur, angle et visibilité réglables ; aucun effet volumétrique coûteux obligatoire.
Tests unitaires : couleurs et cibles initiales ; intensité non négative ; angles dans les bornes définies ; activation indépendante du spot et du faisceau ; nettoyage des ressources à la suppression.
Contrôle visuel : orientation, faisceaux visibles et transparences acceptables.
Dépendance : T2 ; T3 pour les supports détaillés.

## T5 - Manipulation à la souris
Features : ajouter plusieurs décors, sélectionner, déplacer, tourner, redimensionner, dupliquer et supprimer ; gizmos ; panneau de valeurs.
Critères : sélection du décor complet même si un sous-maillage est cliqué ; navigation caméra suspendue pendant le geste ; identifiant neuf à la duplication ; aucun changement après annulation.
Tests unitaires : résolution sous-maillage/objet ; transformations locales ; valeurs non finies et échelles nulles rejetées ; duplication sans mutation de l’original ; suppression de la sélection ; commande annulée.
Intégration : clic dans le vide, glisser-déposer, relâchement hors canvas et gestion des conflits caméra.
Dépendance : T3.

## T6 - Matériaux et propriétés
Features : textures du sol et des écrans, couleurs et réglages des lampes ; import limité de textures.
Critères : formats et taille maximale définis après mesure ; erreur lisible si fichier invalide ; modification ciblée même si deux décors partagent un matériau initial.
Tests unitaires : validation type/taille ; paramètres normalisés ; indépendance des objets ; référence de texture manquante ; libération des textures inutilisées.
Intégration : chargement réussi/échoué et prévisualisation après modification.
Dépendance : T4, T5.

## T7 - Persistance locale
Features : sauvegarder, lister, rouvrir et supprimer un projet ; signaler les erreurs de stockage.
Critères : document versionné, identifiants stables, transformations et paramètres conservés ; stratégie explicite de stockage des images ; aucune perte silencieuse du travail courant.
Tests unitaires : aller-retour données équivalentes ; document corrompu ; version inconnue ; quota dépassé via stockage simulé ; isolation des projets ; annulation de l’ouverture.
Intégration : sauvegarder, recharger la page, rouvrir et comparer la scène.
Dépendance : T6.

## T8 - Points de connexion WAM
Features : métadonnées d’entrées/sorties sur les décors compatibles, notamment table de mixage.
Critères : type audio/MIDI/autre confirmé avec l’existant ; positions locales suivant les transformations ; aucun graphe audio fonctionnel simulé.
Tests unitaires : identifiants uniques ; sens/type des ports ; position mondiale après rotation/échelle ; références cassées rejetées.
Intégration : branchement visuel et validation avec un composant réel du logiciel cible.
Dépendance : T0, T5.

## T9 - Export et import cible
Actions : examiner un fichier réel et le loader de WAM JAM Party ; décider du contrat ; écrire un adaptateur séparé.
Proposition à valider : JSON versionné pour les paramètres éditables, accompagné de références aux ressources ; GLB seulement si le loader cible le justifie. Ce n’est pas encore un format compatible validé.
Critères : export portable, ressources résolubles, erreurs explicites ; scène exportée puis chargée dans WAM JAM Party.
Tests unitaires : schéma/version ; transformations et ports conservés ; ressources manquantes ; migration explicitement supportée ; refus des versions incompatibles ; aller-retour sur une fixture convenue.
Intégration : chargement réel dans le logiciel cible ; vérifier l’absence de régression des interfaces WAM existantes.
Dépendance : T7, T8 et contrat validé.

## T10 - Validation et optimisation casque
Actions : mesurer sur PC puis Meta Quest 3 ; ajuster géométrie, textures, instances, éclairages et ombres.
Critères : budgets de triangles, draw calls, mémoire, temps de chargement et fréquence d’affichage fixés après référence sur matériel réel ; résultats datés avec navigateur et matériel.
Tests unitaires : choix des profils de qualité ; comptage et limites du catalogue lorsque les budgets sont approuvés ; activation/désactivation des détails.
Contrôles : sessions répétées, croissance mémoire, entrée/sortie XR, confort et stabilité ; aucun succès Quest annoncé après un simple test PC.
Dépendance : T9.

## Ordre de validation
Le plan initial ci-dessus reste la référence pour les points de connexion audio et la recette casque. L’intégration desktop et les extensions autorisées sont suivies ci-dessous.


## T9a [DONE] - Intégration desktop statique demandée le 20 novembre

Export wam-stage v1 avec imagette et options, rendu partagé, visualiseur indépendant et catalogue Stages de WAM validés sur PC. Tests métier/intégration et deux recettes navigateur ciblées exécutés. T9a ne clôture pas les ports audio de T8 ni la persistance du logiciel cible, explicitement différés par M. Buffa. Le reste de ce document conserve la portée du plan initial. T10 est la prochaine étape : non commencée sur casque, matériel réel requis. Voir INTEGRATION_WAM.md et ../validation/AYA_WAM_PC.md.

## T11 [DONE] - Compositions, décors créatifs et sauvegardes locales (12–13 décembre)

Demande explicite d’Aya : exporter un élément seul, réutiliser des assemblages, configurer le public, importer des textures et sauvegarder les décors dans WAM.

Implémentation validée sur PC : six plateaux (rectangle, compact, passerelle croisée, cercle, éventail, losange), sept accessoires procéduraux supplémentaires, trois kits thématiques, export wam-stage v2 compatible avec v1 et stockage IndexedDB. Une seule bibliothèque JS/TS fournit les données et le rendu aux deux applications.

Critères : export isolé sans plateau ; assemblage avec positions relatives et identifiants renouvelés ; public en rangées, demi-cercle ou disposition organique ; texture autonome conservée à l’import ; bibliothèque locale réutilisable ; sauvegarde WAM conservant le modèle, la position, la rotation et la taille après une nouvelle session temporaire. Une restauration invalide ne doit pas supprimer les décors courants. Les instruments existants restent présents.

Validation : tests unitaires des schémas, compositions, public et limites ; tests Babylon NullEngine pour la construction et le nettoyage ; recettes navigateur avec vrais fichiers, images, rechargement et import WAM. Le test casque reste distinct (T10). La sauvegarde ajoutée concerne les décors locaux, sans modifier la gestion des comptes ni promettre une synchronisation collaborative.

Résultats : 218 tests dans la suite complète, puis quatre tests d’erreur du stockage ; deux recettes navigateur atelier et deux recettes WAM. La restauration dans une nouvelle session temporaire est vérifiée avec une vraie texture. Les instruments existants sont préservés et une image corrompue est rejetée avant suppression du décor courant. Voir ../validation/AYA_DECORS_COMPOSITIONS_PC.md.

## T12 [CURRENT] - Recette matériel et validation du tuteur (nouvel essai requis)

Premier essai casque rapporté par Aya et M. Buffa dans la transcription transmise le 14 décembre : immersion et téléportation au sol fonctionnent, mais les marches et le plateau ne sont pas accessibles et une arrivée sous la scène est possible. Ce retour matériel motive T15. Il ne valide ni les performances ni la correction à venir. Confirmer les budgets de rendu et la priorité des ports audio (T8). Les effets réactifs au son et la sauvegarde partagée du graphe musical restent des travaux distincts.

## T13a [DONE] - Ambiances et lisibilité du concert

Demande explicite d’Aya du 13 décembre : réaliser les propositions de nouveaux décors et d’ergonomie, rendre les éclairages plus lisibles, ajouter jour/nuit/sunset, gazon/jardin et davantage d’options.

Étape active : contrat portable des ambiances, éclairage de remplissage et terrain procédural partagé. Tests : conservation du réglage à l’export, refus des valeurs invalides, nettoyage des ressources et captures comparables jour/nuit/sunset.

Réalisé : jour, sunset, nuit avec remplissage lisible ; terrain gazon, jardin, esplanade, sable et neige ; qualité économique/équilibrée/détaillée. Données conservées dans le JSON, même bibliothèque pour le visualiseur et les rendus WAM. Validation : 11 tests unitaires, deux tests d’intégration de construction/nettoyage, une recette navigateur avec trois captures et export, TypeScript réussi. Les images ont été examinées et l’éclairage équilibré pour éviter un terrain surexposé.

## T13vr [DONE] - Bouton VR dans l’atelier (validation PC en émulation, 14 décembre)

Demande explicite d’Aya : entrer directement dans le décor courant depuis un bouton VR, avec le casque. Cette extension autorisée dépasse le périmètre desktop initial ; elle ne remplace pas l’intégration WAM.

Critères : bouton préparé avant le clic, détection WebXR et origine sécurisée, message sans casque/refus, même scène à l’échelle réelle, contrôleurs et téléportation, panneau de retour spatial, restauration du bureau sans perte. Pendant la VR, rendre en continu à la cadence du casque ; au retour rétablir les gizmos et la cadence desktop. Aucun émulateur dans le build livré.

Validation : huit tests de gestion de session ; suite complète 243 tests ; trois recettes navigateur avec IWER (absence de casque, refus d’autorisation, deux yeux, rendu continu après inactivité, sélection contrôleur, retour spatial et sortie du navigateur, deux entrées/sorties sans perte). Les cinq recettes de bureau sont vérifiées, dont le déplacement réel avec le gizmo après remplacement d’une ancienne coordonnée fixe par une projection. TypeScript, lint et build réussis ; IWER absent des fichiers livrés. La vérification matérielle Quest reste T12. Voir VR_ATELIER.md et ../validation/AYA_VR_ATELIER.md.

## T14 [DONE] - Publication Pages depuis le fork Hyppolite (14 décembre)

Demande explicite : conserver la publication dans le dépôt de M. Buffa et la branche Aya. Construire les trois entrées avec des chemins relatifs, préparer `docs/site` et une entrée `docs/index.html`, puis publier les sources et les fichiers compilés sur `aya-scene-et-decore`. Vérifier le build sous un chemin de dépôt, la sauvegarde visible et l’aide VR sur ordinateur.

Après la préparation initiale dans le dépôt de M. Buffa, Aya a demandé de passer par un fork. Le fork `Aya0507/DS4H_Stage_Hyppolite_VirtualCam` contient les trois branches ; Pages publie `aya-scene-et-decore`, dossier `/docs`. Le déploiement `49300326092` du commit `1c5b47b` est réussi ; la redirection d’entrée, le rendu 3D prêt et l’aide VR ont été vérifiés en ligne dans Edge. Adresse : https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/ . Le dépôt d’origine conserve les sources ; sa propre rubrique Pages reste désactivée. Voir DEPLOIEMENT_GITHUB_PAGES.md.

Retour utilisateur traité : confirmation de sauvegarde visible avec téléchargement JSON et copie de secours en cas d’erreur ; bouton VR cliquable sur ordinateur pour ouvrir les explications, sans simuler une immersion réelle. Les erreurs asynchrones ne restent plus uniquement sous le canvas.

## T15 [DONE] - Accès VR au plateau et aux marches (validation PC en émulation)

Retour matériel transmis par Aya : pouvoir viser une marche et le plateau, ne plus arriver sous la scène ou à l’intérieur d’un décor. Corriger la téléportation de l’atelier avant les autres extensions.

Critères : destinations sur les faces supérieures des six plateaux, passerelles, estrades et escaliers ; surfaces suivant les transformations des escaliers ajoutés ; obstacles bloquant le rayon et validation d’un volume libre pour l’arrivée ; hauteur réelle du casque conservée ; joystick avant pour viser puis relâcher, rotation par crans, aucun petit recul d’un mètre qui contourne les contrôles. Accès central dégagé des caissons et des barrières. Le panneau précise que les opérations d’édition restent sur ordinateur.

Validation obtenue : 269 tests unitaires/intégration, TypeScript, ESLint et compilation Pages réussis. Le parcours IWER utilise les vrais axes du joystick : montée des quatre marches, arrivée sur le plateau à 1,5 m en conservant la hauteur du regard, puis refus d’une destination occupée. Les trois recettes VR existantes réussissent également, dont le retour spatial et deux cycles d’entrée/sortie. Deux recettes de bureau réussissent : modification/duplication/sauvegarde/restauration après rechargement et vrai glissement du gizmo avec Échap. La branche comprend la nouvelle version compilée dans `docs/site` pour son déploiement Pages. Le nouvel essai du casque demeure requis après publication (T12) ; ne pas assimiler l’émulation à cette recette. Voir la décision 0007 et ../validation/AYA_VR_ESCALIERS_COLLISIONS.md.

## T16 [DONE] - Retours de démonstration (validation PC) et préparation de l’intégration

Retour transmis le 14 décembre : conserver la téléportation et la rotation par crans ; réduire les musiciens à une taille humaine ; interdire les arrivées dans les personnages et les décors ; rendre la courbure de l’écran cylindrique lisible ; masquer le panneau provisoire à l’entrée et le basculer avec A. Aya confirme un écran extérieur non traversable. Critères : pieds conservés sur leur support, instruments à la même échelle, places occupées refusées après optimisation et transformations, espaces libres accessibles, aucun affichage du panneau avant A, retour spatial et réentrée sans perte.

Consigne finale de Michel : réutiliser les catégories du catalogue et les outils de manipulation de WAM JAM Party. Ne pas développer un second magasin VR dans l’atelier. Aya indique que le dépôt et la branche à utiliser avec Adam ne sont pas encore confirmés ; cette intégration reste en préparation. L’adaptateur et la bibliothèque partagée existants ne constituent pas une validation de cette future branche.

Validation PC obtenue : 280 tests unitaires/intégration, TypeScript, ESLint et compilation Pages ; trois scénarios VR vérifiés individuellement (marches/plateau, refus des personnages et du cylindre, A et retour au bureau) et deux recettes de bureau (sauvegarde/restauration et gizmo). Les vues jour/nuit du cylindre ont été examinées : cadre opaque, surface courbe et ombrage distinct sont visibles. Le nouvel essai du casque reste T12. Une stage minimale JSON avec son imagette a aussi été générée par l’export réel, puis chargée dans le visualiseur indépendant ; aucun changement du dépôt WAM voisin. Voir ../validation/AYA_VR_RETOURS_DEMO.md.

## T17 [DONE] - Atelier et régie Hyppolite dans un même concert (validation PC)

Demande d’Aya du 15 décembre : fusionner les décors avec le projet du réalisateur pour que ses caméras s’affichent sur les écrans. La base caméra est `hippolyte_branch_virtual_cam`, commit `21ef812`. Le document partagé construit la géométrie dans la régie ; les écrans plats et cylindriques réutilisent ses sorties et transitions. L’atelier s’ouvre depuis la régie sans perdre les caméras. Le décor est conservé localement et la VR de la régie montre la même scène et ses flux. Tests, captures et limites : [AYA_REGIE_FUSION](../validation/AYA_REGIE_FUSION.md) ; utilisation : [ATELIER_ET_REGIE](ATELIER_ET_REGIE.md). T12 reste la recette casque courante. Le nouveau dépôt/branche WAM demeure à confirmer avec Michel/Adam.

## T18 [DONE] - Lumières modulables (validation PC, 16 décembre)

Ajouter aux spots existants les types ponctuel, directionnel et ambiant hémisphérique. Régler la couleur, l’intensité, la taille du luminaire, la portée et l’angle/concentration du spot avec des commandes directes. Conserver les anciens JSON et enregistrer les nouveaux paramètres dans la bibliothèque partagée. Prévisualiser les curseurs en direct et annuler un geste complet. Critères : vrais objets Light BabylonJS, paramètres contextualisés selon le type, nettoyage lors d’un changement de type, export/rechargement et rendu navigateur vérifiés. Les sources surfaciques rectangulaires avec leurs tables LTC restent une extension distincte ; aucun faux panneau émissif présenté comme un RectAreaLight.

Validation T18 : 13 tests ciblés de schéma/ressources, 19 tests existants de modèles, TypeScript et lint ciblé ; parcours Chrome sur GPU avec quatre vraies classes Light, curseurs, annulation d’un geste, export/rechargement et capture inspectée. La validation sur casque reste ouverte. Voir ../validation/AYA_ASSETS_MODULABLES.md.

## T19 [DONE] - Écrans ajoutés et supprimés suivis dans la régie (validation PC)

La régie doit lister les écrans physiques du décor, leur type et leur sortie vidéo. Ajouter/supprimer depuis l’atelier met cette liste à jour après application ; changer une affectation conserve les caméras et les flux existants. Préserver les trois sorties logiques et leurs budgets, partager une sortie entre plusieurs écrans et couvrir aussi le cas sans écran. Vérifier la restauration locale et le rejet d’un document invalide.

Validation T19 : deux tests de projection métier de la liste, deux tests de cycle de vie du runtime, TypeScript et parcours Chrome avec affectation, écran plat/cylindrique ajouté, suppressions jusqu’à zéro, conservation des caméras/flux et rechargement. Les trois sorties logiques restent partagées ; le nombre d’écrans physiques est indépendant.

## T20 [DONE] - Manipulation des décors depuis l’atelier VR (validation PC)

Réutiliser les comportements BabylonJS et la navigation existante pour saisir, déplacer et poser un décor, puis conserver sa transformation dans le document. Ne pas développer un autre système de locomotion. Vérifier les contrôleurs émulés, la libération de l’objet, le retour au bureau et l’export. Le branchement aux interactions de WAM attend son dépôt/branche confirmé. Aya demande explicitement le 16 décembre de ne pas toucher à WAM pour le moment ; les enceintes audio restent en suspens.

Validation T20 : comportement SixDof BabylonJS sur les racines des décors, actif seulement en immersion ; téléportation conservée. Le hook public de sélection évite que la téléportation relâche l’objet porté. 21 tests ciblés de modèles/ressources, TypeScript, lint et parcours Chrome/IWER : saisie, déplacement, téléportation avec l’objet, dépose, retour au bureau, annulation/rétablissement et export. La stage reste fixe. Le nouvel essai du casque demeure requis.

## T21 [DONE] - Sauver et charger des projets complets nommés (validation PC)

Priorité du dernier retour du tuteur : retrouver stage, accessoires, public, positions, textures, lumières et ambiance d’un projet. Réutiliser IndexedDB et les validateurs existants, conserver les anciens JSON et la sauvegarde rapide. Ajouter une bibliothèque de projets nommés et un fichier complet portable. Vérifier plusieurs configurations, rechargement du navigateur et rejet d’un projet corrompu sans perte.

Validation T21 : format `aya-concert-project` dans la bibliothèque partagée, bibliothèque locale de projets nommés, ancien JSON toujours accepté. 14 tests ciblés, TypeScript/lint et parcours Chrome : trois escaliers, quatre écrans, public, vraie texture et nouveaux éclairages conservés après sauvegarde/rechargement ; fichier corrompu refusé ; même fichier chargé dans le visualiseur indépendant et la régie locale. Les poses des caméras de la régie ne font pas encore partie du format projet.

## T22 [DONE] - Indicateurs de charge et préparation de l’intégration (validation PC)

Afficher triangles, maillages visibles, lumières et poids des données, en tenant compte des instances. Distinguer ces indicateurs d’un pourcentage CPU/GPU ou d’une recette Quest. Maintenir HANDOFF.md et la spécification séparée INTEGRATION_WAM_ET_REGIE_DISTANTE_SPEC.md. WAM, caméras exportées et régie distante restent les étapes prévues dans cette spécification.

Validation : compteurs de géométrie activée, instances comprises, lumières actives, textures et taille UTF-8 du JSON compact. Un test d’adaptateur et un parcours navigateur vérifient les mises à jour après changement du public et extinction d’une lampe. À la clôture : 844 tests dans 100 fichiers, TypeScript, ESLint, build et préparation Pages réussis ; 15 parcours navigateur ciblés réussis (assets, bureau, VR émulée, fusion et version compilée sous le chemin du dépôt). Les bornes des racines saisissables et les cônes visuels ont aussi été corrigés. Aucun fichier WAM modifié. Détails et captures : [AYA_ASSETS_MODULABLES](../validation/AYA_ASSETS_MODULABLES.md). La recette physique et les budgets Quest restent T12.

## T23 [DONE] - Survol, distance et rotation horizontale en immersion (validation PC)

Retour du tuteur transmis par Aya : montrer qu’un objet est sélectionnable au survol du rayon ; gâchette pour saisir/poser ; joystick de la main porteuse pour rapprocher/éloigner ; grip maintenu et rotation de la main pour tourner uniquement autour de l’axe vertical Y. Les autres axes conservent leur inclinaison initiale. Ces gestes concernent tous les accessoires manipulables ; le plateau reste fixe. L’autre main conserve la téléportation existante.

Critères : survol indépendant de la sélection et de l’historique, aucune rotation au simple déplacement de la manette, aucun basculement introduit par grip, distance bornée, pas de téléportation de la main occupée pendant son réglage, autre main utilisable, annulation/export conservés. Réutiliser SixDof ; aucun nouveau système de locomotion et aucune modification WAM.

Validation : 845 tests dans 101 fichiers, TypeScript, ESLint et build réussis ; sept parcours navigateur ciblés réussis (cinq VR, geste complet avec grip/distance, site compilé). Le parcours contrôleur vérifie aussi la conservation de la pose après export et annulation/rétablissement. Voir [AYA_VR_ROTATION_Y](../validation/AYA_VR_ROTATION_Y.md). Nouvel essai physique requis à T12.

## T13b - Bibliothèque étendue et scénographies

Scènes hexagonale, en U et double ; gradins, toit de voiles, théâtre, tunnel lumineux, boule à facettes, enceintes suspendues, retours de scène, flight cases, chemins de câbles, dôme étoilé et planètes. Trois ensembles : festival plein air, théâtre de nuit, station orbitale. Géométrie procédurale, paramètres bornés et export de chaque élément.

## T13c - Composition et personnalisation

Sélection multiple, groupes, duplication, grille et verrouillage d’axes ; vues dessus/face/côté et cadrage ; noms, masquage et verrouillage ; matières ; réglages de qualité et mesures. Vérifier les gestes, l’annulation atomique et le rechargement.

## T13d - Éclairage animé et branchements musicaux

Ambiances enregistrables, transitions, animation légère et réactivité à un véritable signal audio ; prévisualisation sur fichier local dans l’atelier, connecteurs audio/MIDI réels via les API existantes dans WAM. Aucun signal simulé présenté comme de la musique analysée ; préserver les instruments et connexions existants.

## T13e - Intégration et démonstration

Mettre les nouveautés dans le catalogue WAM, conserver la compatibilité des anciens JSON, tester la sauvegarde/restauration et les builds, produire des captures et une démo de la version enrichie. La validation matérielle Meta Quest reste T12 ; aucune performance XR promise après une recette PC.
