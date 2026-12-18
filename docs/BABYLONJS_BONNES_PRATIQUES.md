# Bonnes pratiques BabylonJS

Ce document guide le développement du socle, des transitions et de la projection décrits dans la [spécification version 2.3](../CAMERAS_VIRTUELLES_SPEC.md). Au 19 novembre 2026, les contrats T12, les effets 2D T13 à T15, la prévisualisation T16, les trajets T17 et les commandes multiécrans T18 restent validés selon leurs comptes rendus ; T19 à T24 planifient la projection, sans implémentation commencée. La stabilité en longue série, les mesures matérielles et la recette complète sont regroupées en dernière étape T25, qui reprend l'ancienne recette T19. Les API BabylonJS citées sont des pistes vérifiées dans les sources officielles le 6 novembre 2026 ; vérifier leurs signatures avec les versions effectivement installées avant de coder. La [décision 0006](decisions/0006-transitions-previsualisation-et-budgets.md) conserve les contrats historiques 9.34.0 ; la [décision 0007](decisions/0007-projection-et-camera-generale.md) décrit la cible de projection, encore non implémentée.

## Projet et dépendances

- Employer les modules npm `@babylonjs/core` et `@babylonjs/gui` avec versions compatibles et fichier de verrouillage. Ajouter les loaders uniquement si des assets importés le nécessitent.
- Version installée depuis le 18 décembre 2026 (branche `integration-regie-decors`) : `@babylonjs/core` et `@babylonjs/gui` **8.56.2**, versions exactes, alignées sur la ligne 8.56 de WAM JAM Party. Les comptes rendus antérieurs restent ceux de 9.34.0. En 8.56.2, modifier une propriété d'un matériau (par exemple `backFaceCulling`) parcourt les sous-maillages et crée paresseusement `scene.defaultMaterial` pour un maillage sans matériau. Ce matériau appartient à la scène et est libéré par `scene.dispose()` ; les tests de libération l'excluent par `tests/helpers/sceneMaterials.ts` au lieu d'exiger `scene.materials` vide.
- Vérifier les imports nécessaires aux enregistrements et effets de bord pour la version choisie ; ne pas appliquer aveuglément une recette de tree shaking d'une autre version.
- Garder des caches Vite distincts pour le serveur interactif et les tests : les imports dynamiques des shaders ne doivent pas pointer vers des chunks supprimés par un autre prébundling.
- Ne déclarer le rendu prêt qu’après la préparation des shaders et une image complète ; gérer également les erreurs asynchrones de compilation et nettoyer les observateurs temporaires.
- Utiliser un seul moteur, une scène principale et une boucle de rendu. Brancher le redimensionnement, le ratio de pixels plafonné et l'arrêt dès le démarrage.
- Garder l'inspecteur et les diagnostics optionnels en développement ; ne pas les inclure systématiquement au démarrage.

## Repère, modèles et animation

- Fixer le repère gauche BabylonJS : Y vers le haut, scène vers +Z depuis le public, unités en mètres. Le document de spécification donne les dimensions initiales.
- Utiliser un `TransformNode` racine par ensemble thématique. Distinguer coordonnées locales et monde.
- Employer des quaternions cohérents pour les rotations de rigs ; éviter le mélange concurrent Euler/quaternion.
- Construire les musiciens et instruments avec primitives pour le socle. Partager géométries et matériaux quand possible ; les modèles GLB détaillés viendront ensuite si nécessaire.
- Piloter les animations avec le temps écoulé et une source de temps injectable ; plafonner les grands pas après retour d'un onglet masqué.
- Définir explicitement les objets sélectionnables ; décors et public ne doivent pas intercepter la sélection des caméras ou des boutons.

## Caméras et manipulation

- Réserver l'`ArcRotateCamera` d'observation à la navigation ; ne pas attacher les entrées utilisateur aux caméras de captation. La future caméra de projection reçoit uniquement les commandes validées depuis sa prévisualisation dédiée ; elle ne réutilise pas les entrées globales de l'observateur.
- Pour ZQSD/flèches, supprimer le plugin clavier orbital par défaut, lire les lettres via `event.key`, appliquer une translation horizontale relative au regard et normaliser les diagonales. Limiter le pas après une interruption, libérer les touches sur blur/onglet masqué et laisser Cmd/Ctrl/Alt aux raccourcis.
- Conserver le contrôle molette BabylonJS pour les défilements de trackpad à petits deltas ; son `preventDefault` empêche le défilement de la page dans le canvas. Le trackpad physique et les variantes Safari nécessitent une recette sur matériel réel.
- Attacher les gizmos aux représentations dédiées, jamais à un mesh choisi arbitrairement. Désactiver leur attachement automatique non filtré.
- Gérer explicitement le début et la fin d'un glissement, l'annulation, `pointercancel` et la perte de focus. Restaurer la navigation dans tous les cas.
- Valider les poses, le FOV et les plans de clipping dans le métier avant de les appliquer au moteur.
- Employer un FOV vertical en radians dans le moteur, présenté en degrés dans l'interface. Valider les conversions par tests.

## Flux vidéo sur surfaces 3D

- Employer une `RenderTargetTexture` par source consommée, avec caméra de captation explicitement associée. Dans le socle, ces consommateurs sont les écrans ; la phase transitions ajoute aperçu, départs, destination et caméra temporaire. L'enregistrer une seule fois dans le mécanisme de rendu retenu.
- Conserver la caméra d'observation pour la vue principale ; ne pas lui substituer la caméra sélectionnée pour produire un flux.
- Préparer une liste de rendu explicite incluant les objets filmables créés ultérieurement. Pour les flux C1…C9 et le trajet, exclure toutes les surfaces vidéo pour empêcher les dépendances circulaires, ainsi que les aides et le panneau. **Ne jamais vider ni remplir une `renderList` à chaque image.** BabylonJS observe ce tableau (constaté en 9.34.0 ; même observateur `_renderListHasChanged` en 8.56.2) : chaque `push` invalide les matériaux du maillage (`markAsLightDirty`) et force leur préparation complète dans toutes les passes. Constaté à T25 : environ 65 % du temps processeur de la régie, 10,9 images/s au lieu de 31 sur GPU matériel. Comparer la liste filtrée à la liste en place et ne la reconstruire qu'en cas de changement réel. La projection possède une liste terminale distincte, détaillée plus bas, sans élargir ces listes de captation.
- Partager une RTT si plusieurs écrans diffusent la même caméra. Libérer le flux après le départ de son dernier consommateur, y compris aperçu et réservation pour restauration dans la phase transitions.
- Utiliser une surface vidéo émissive/non éclairée, sans teinte du matériau. Avec `StandardMaterial`, la couleur émissive constante s’ajoute à la texture : la mettre à noir pour une image non blanchie. Vérifier gamma, exposition et rendu des couleurs avec une mire ; ne pas corriger arbitrairement par des facteurs magiques.
- Fixer surfaces et RTT en 16:9 ; ne pas étirer les images. Tester une mire asymétrique pour détecter miroir, retournement UV et mauvais cadrage.
- Valider que le ratio de projection de chaque caméra de flux correspond à sa RTT, indépendamment du ratio du canvas. Éviter qu'une matrice de projection en cache conserve le ratio de la vue principale.
- Distinguer « prêt », « sans signal » et « erreur ». Une réaffectation ne montre pas un tampon GPU non initialisé : afficher le nouveau flux après son premier rendu valide.
- Ne pas utiliser les événements RTT de bind/unbind ou `onAfterRenderObservable` comme preuve de dessin : ils peuvent aussi venir des vérifications de disponibilité. Employer l’événement de dessin de `ObjectRenderer`, puis vérifier la disponibilité hors passe GPU. Si le renderer est fourni à la RTT, le libérer explicitement.

## Interface 3D et entrées

- Construire les contrôles spatiaux avec `GUI3DManager`, conteneurs et boutons 3D, ou une solution équivalente justifiée. Les boutons restent dans l'espace 3D ; le HUD 2D éventuel n'est qu'une aide.
- Définir la caméra de référence des couches utilitaires pour l'observation et vérifier l'absence des contrôles dans les flux.
- Le picking du panneau prime sur les rigs ; le drag de gizmo prime sur la navigation. Un événement consommé ne déclenche pas une seconde action métier.
- Les labels textuels complètent les couleurs pour sélection et diffusion. Prévoir un retour à la vue régie si le panneau quitte le champ.

## Performance et ressources

- Réutiliser matériaux et géométries ; instancier le public. Ne pas allouer vecteurs, matériaux ou meshes à chaque image sans nécessité.
- Commencer sans ombres pour le public et avec une seule source d'ombres pour la scène. Limiter les lumières affectant simultanément un matériau ; utiliser des faisceaux stylisés pour l'ambiance.
- Ne geler une matrice ou un matériau qu'après avoir vérifié que l'objet ne sera plus animé ou édité.
- Réduire d'abord résolution des RTT, densité du public et ombres si nécessaire ; mesurer avant d'optimiser.
- Identifier qui détruit chaque texture, matériau, mesh, gestionnaire GUI, gizmo et abonnement. Retirer les callbacks de rendu et les écouteurs DOM au démontage.
- Lancer les contrôles dans un vrai navigateur WebGL2. WebGPU constitue une évolution, pas un prérequis du prototype.

## Tests

- Tester les commandes et calculs en mémoire avec Vitest et des adaptateurs simulés ; pas de GPU pour les invariants métier.
- Utiliser `NullEngine` pour les assemblages de scène et cycles de vie compatibles. Injecter ou simuler les parties exigeant canvas, GUI ou GPU.
- Tester en navigateur le picking, les drags, les RTT, les couleurs, les ombres, le ratio et les couches utilitaires : un moteur sans GPU ne valide pas ces résultats.
- Rendre l'animation et le public déterministes pour les captures ; comparer avec une tolérance documentée et garder une recette humaine du rendu.

## Références officielles

- [Gizmos : attachement, rotations et couches utilitaires](https://doc.babylonjs.com/features/featuresDeepDive/mesh/gizmo).
- [GUI 3D : gestionnaire et contrôles dans l'espace](https://doc.babylonjs.com/features/featuresDeepDive/gui/gui3D).
- [API RenderTargetTexture](https://doc.babylonjs.com/typedoc/classes/BABYLON.RenderTargetTexture).
- [API Scene, dont customRenderTargets](https://doc.babylonjs.com/typedoc/classes/BABYLON.Scene).
- [Sources officielles du moteur NullEngine](https://github.com/BabylonJS/Babylon.js/blob/master/packages/dev/core/src/Engines/nullEngine.ts).

La stratégie de partage des flux et la séparation métier/moteur sont des choix de ce projet, fondés sur ces mécanismes ; elles ne constituent pas des prescriptions de BabylonJS.

### Coupes multiécrans et budget de rendu

Cette section décrit la coupe du socle. La suspension d'une source remplacée ne doit pas être réutilisée pour figer une image encore visible dans un mélange de transition.

Préparer une première image avant de modifier les textures des matériaux. Remplacer les références de tous les écrans ciblés entre deux images et conserver les anciennes ressources jusqu'à la première présentation réussie. En cas d'échec, restaurer l'affectation complète. La suppression d'un consommateur ne détruit pas un flux encore utilisé ailleurs.

Distinguer textures allouées et RTT programmées dans `scene.customRenderTargets`. Pour préparer une coupe depuis trois sources sans quatrième passe active, suspendre une source devenue inutile dans la prochaine table en conservant sa dernière image ; la reprendre si la préparation échoue. Le renderer possède et nettoie aussi les allocations partielles en cas d'échec GPU. Les écrans ne détruisent jamais les textures partagées.

### Effets et aperçu — exigences de la phase transitions

- Préparer les deux flux et le shader avant de lancer la progression. Mélanger uniquement sur les surfaces vidéo, avec A et B en direct pendant leur contribution visible ; conserver la vue d'observation et les exclusions du socle, y compris le futur moniteur.
- Respecter les plafonds de RTT de captation actives : trois au repos sans aperçu, quatre avec aperçu ou pendant un effet 2D, cinq pour un trajet séquentiel. Suspendre l'aperçu avant diffusion, test de trajet ou changement de profil. Lors de son remplacement, suspendre l'ancienne source distincte avant d'acquérir la suivante ; conserver l'image et l'ID précédents pour récupération.
- Distinguer sources actives, allocations conservées, vue principale et dessins de composition. Éviter une RTT intermédiaire par écran. Ne pas allouer matériaux, vecteurs ou tableaux à chaque image sans nécessité.
- Vérifier les espaces de couleur au mélange : la décision T12 prévoit décodage gamma, mélange en espace linéaire et réencodage unique, avec échantillons directs aux extrémités. Vérifier cette politique avec une mire à T13, sans appliquer deux fois gamma/exposition ni corriger l'apparence par une constante arbitraire. Les extrémités doivent correspondre aux images directes.
- Pour les UV déformées, définir le traitement des bords et des zones hors image ; aucun échantillonnage non initialisé. Garder un rendu déterministe à progression et graine fixes. Le split conserve le ratio avec bandes si nécessaire ; le zoom graphique ne change pas le FOV métier.
- Pour les grilles T14, conserver un shader par surface et une paire de sources partagées, sans allocation par case. Le hash entier GLSL reste dans le domaine exactement représentable ; comparer son calendrier au métier sur GPU. `setArray2` transmet le vec2 de grille (BabylonJS 9.34.0, même signature en 8.56.2). Les références du concert utilisent des temps d'animation connus ; un délai de capture adapté au rendu logiciel ne doit pas assouplir les tolérances de pixels.
- Pour T15, traiter explicitement la douceur nulle du masque, sans `smoothstep` à bornes égales. Garder le Glitch sans gain de luminosité ni flash ajouté et borner ses UV ; le Zoom ne touche pas aux caméras. Ajuster les deux cadrages complets du split avec une même échelle X/Y, des bandes définies et des tests des coins sur GPU. Comparer les neuf poses/FOV natifs avant, pendant et après les effets.
- Pour T16, initialiser toutes les textures du moniteur, y compris ses textes, avant d'attendre la disponibilité de scène. Emprunter les flux via leases, conserver l'ancien aperçu suspendu pendant le remplacement et invalider les préparations périmées. Libérer l'aperçu avant les acquisitions du direct ou de qualité ; pour une affectation identique, arrêter seulement le test et conserver la texture. Vérifier les gardes de drag avant suspension et les verrous dès le plan en attente. Exclure aussi caisson, raccord et textes des captations. Inspecter la visibilité depuis la vue régie, pas seulement le ratio d'un moniteur isolé.
- Avec `ShaderMaterial` (constaté en 9.34.0 ; même cinquième argument en 8.56.2), une préparation par `isReady(mesh)` sans sous-maillage doit détenir l'effet au niveau du matériau (cinquième argument `storeEffectOnSubMeshes: false`). Sa destruction libère alors aussi l'effet de préparation en échec ; sinon le cache peut garder un programme non prêt et bloquer `scene.isReady(true)` lors d'une transition suivante. Vérifier ce cas dans un vrai navigateur.
- Préparer les shaders avec des observateurs possédés et annulables. La boucle native de `forceCompilationAsync` n'expose pas d'annulation de ses timers ; T13 utilise une vérification par fin d'image, avec retrait sur disponibilité, erreur, annulation et arrêt.
- Les effets utilisent une progression indépendante de l'horloge du concert. La pause du spectacle n'arrête pas le passage ; l'onglet masqué le suspend sans saut au retour. Nettoyer tous les abonnements de visibilité au démontage.
- Préserver les ressources de restauration jusqu'à la présentation finale de l'opération entière. Une erreur de shader/source ou une annulation restaure toutes les cibles ; un résultat asynchrone périmé ne doit ni remplacer l'aperçu courant ni recréer des ressources après arrêt.
- Pour T18, réutiliser le calendrier métier pour le résumé du pupitre, filtrer les cibles inchangées avant le calcul du délai et montrer le mode effectif. Une coupe décalée utilise la transaction 2D à quatre sources vivantes, avec des progressions par écran exclusivement 0/1 ; le chemin de coupe instantanée garde son budget de trois sources. Tester les pixels de chaque écran séquentiellement si la caméra d'inspection est partagée, puis annuler ou injecter une panne après la première étape. Ne pas geler les sources d'attente ou de restauration et ne pas allouer une nouvelle caméra temporaire à chaque écran.
- Conserver les règles d'édition pour Échap et les pertes de focus. Pendant une transition, les mutations des caméras participantes et le changement de profil sont refusés explicitement ; les réglages de la prochaine commande ne retouchent pas celle en cours.
- Tester sur GPU les images à 0, 25, 50, 75 et 100 %, avec mire puis concert animé, ainsi que les annulations tardives et erreurs. Les captures Windows doivent être inspectées avant adoption et rester distinctes des références macOS.

### Caméra de trajet — exigences de la phase transitions

La caméra temporaire possède sa durée de vie, reste hors registre 1…9 et n'a aucune entrée utilisateur. Interpoler le quaternion par le chemin court ; appliquer une progression douce à la position et au FOV. Vérifier l'arrivée par comparaison avec le cadrage B sans modifier les rigs.

Déclarer les volumes d'obstacles par configuration ou références explicites. Valider l'enveloppe du trajet entre les points, pas seulement ses sommets. Refuser un chemin bloqué avec explication et laisser choisir un autre passage. La prévisualisation permet d'inspecter les occultations restantes ; elle ne garantit pas un sujet constamment visible. Aucun planificateur universel de chemin n'est présumé disponible.

Premier lot T17 : les calculs purs et les volumes explicites sont implémentés. Les intersections continues portent sur des segments droits, avec enveloppe sphérique du plan proche plus 25 cm, testée contre des boîtes dilatées. Ne pas remplacer ces segments par une courbe qui dépasse leurs enveloppes sans adapter la validation. Conserver la capture des poses avant toute suspension asynchrone de l'aperçu. Le test NullEngine d'inclusion des géométries dans les volumes vérifie uniquement leur correspondance spatiale.

Deuxième lot T17 : la source temporaire réutilise `createCameraFeed` et le pool existant avec une réservation exclusive. Garder la même hiérarchie de pose que les rigs numérotés, le FOV vertical et les exclusions. Après chaque changement de pose, attendre un dessin réel puis une fin d'image ; rejeter les attentes périmées avant de déplacer de nouveau le point de vue. Un bind de RTT ne valide pas le dessin. Annulation, erreur et arrêt retirent tous les observateurs. La comparaison des flux aux extrémités ne valide pas à elle seule la présentation finale vers B.

Troisième lot T17 : la composition attend la présentation de la caméra temporaire à B, puis présente le flux B avant de réutiliser la caméra pour un autre écran. Même après un grand saut d'horloge, terminer les étapes successivement en présentant leurs extrémités. Transmettre et attendre les promesses de `PreparedTransition.render`, sans modifier le calendrier des rendus synchrones 2D. Conserver les sources initiales jusqu'à la validation globale ; restaurer leurs références sur toutes les cibles avant de libérer la RTT temporaire. Comparer le framebuffer principal avant/après le relais, en plus des pixels des sources, et vérifier les annulations/pannes après une étape déjà visible.

Quatrième lot T17 : le moniteur reçoit la même factory de composition, adaptée à sa seule surface. Libérer la lease d'aperçu simple avant les acquisitions de trajet ; conserver B pour son retour, libérer la caméra temporaire puis A avant d'acquérir la lease d'aperçu de B. Ne pas recréer cette texture déjà prête à la promotion. Une révision périmée, un arrêt, une diffusion ou un changement de qualité interdit cette reprise. Verrouiller les participants dès le plan de test en attente et permettre son annulation avant la première acquisition. Distinguer explicitement « Vue temporaire » et l'aperçu d'une caméra numérotée. Garder les indices des effets 2D inchangés en ajoutant le trajet à la fin du catalogue et masquer le texte d'état natif lorsqu'une rangée de réglages réutilise son emplacement.

Le suivi natif de visibilité doit rester actif pendant une attente de rendu asynchrone, même quand aucune demande `nextSample` n'est en cours. Retirer le temps masqué à la lecture suivante et nettoyer ce suivi au démontage de la scène. Un couple caché/visible entièrement compris dans une attente ne doit pas produire de saut de progression. Tester aussi un démarrage masqué.

### Mesures de la nouvelle phase

Comparer coupe, fondu, effets complexes, trajet et aperçu avec le protocole de la spécification, sur les deux profils vidéo. Consigner passes et allocations au pic, temps de préparation, moyenne et P95 des temps d'image, résolution réelle, machine et backend graphique. Un lancement de Chrome installé ne prouve pas l'utilisation du GPU matériel : vérifier le backend effectif. La configuration Playwright actuelle force SwiftShader ; la mesure matérielle de T25 nécessite un protocole distinct vérifié, sans présenter les chiffres logiciels comme résultats GPU. Ajouter les cas de projection inactive, sur écran local et vers un récepteur, en séparant rendu général, présentation, copie et encodage.

### Projection générale — exigences prévues à T19…T24

Ces règles décrivent la cible à implémenter. La recette finale est rassemblée dans T25 ; les tests métier et d'adaptateurs restent dus lors de chaque implémentation.

- Créer une caméra générale distincte de l'observateur, de C1…C9 et de la caméra temporaire de trajet. Aucun boîtier, label, frustum ou aide de cette caméra ne figure dans le décor. Ne pas modifier les rigs, la racine du concert ou les routes des trois écrans lors d'un cadrage général.
- Construire une liste de projection dédiée incluant les décors, artistes, public, lumières et les trois surfaces vidéo du concert, tout en excluant panneau, moniteur de prévisualisation, rigs, gizmos et aides. Conserver les exclusions de toutes les captations existantes. Interdire de router la sortie générale vers les écrans ou vers sa propre liste de rendu : dépendances des sources vers les écrans, puis vers la projection, sans cycle.
- Dessiner la passe générale après les flux et les compositions des écrans pour montrer leur état de la même image. Valider cet ordre lors des coupes, mélanges et trajets. Partager une unique image générale entre sa prévisualisation et la destination choisie ; l'ouverture de l'aperçu ne justifie pas une deuxième captation générale.
- Compter la projection comme au plus une passe 3D supplémentaire : budgets globaux au plus 4 au repos sans aperçu, 5 avec aperçu ou effet 2D, 6 avec trajet, hors vue d'observation et présentation. Conserver les plafonds 3/4/5 du pool de captation historique. Distinguer allocations conservées, passe générale, copies vers canvas, présentation et encodeur ; aucune passe ne disparaît des mesures parce qu'elle est hors pool.
- Fixer un cadrage général 16:9 et conserver les proportions par bandes lors d'un affichage de ratio différent. Mettre à jour la projection native selon le ratio de sortie, indépendamment de la fenêtre de régie. Comparer les couleurs et l'orientation avec une mire asymétrique, puis vérifier la lisibilité des écrans du concert dans la projection.
- Le zoom optique modifie le FOV borné ; la rotation est une orbite autour d'une cible bornée, sans roulis et avec élévation limitée. Un déplacement de cible ou de distance possède une commande distincte. Utiliser vitesses plafonnées et amortissement fondés sur le temps écoulé, sans dépassement des bornes ni inertie après annulation.
- Réutiliser les volumes fixes explicitement déclarés et valider continûment l'enveloppe du déplacement, y compris le plan proche et les marges. Ne pas vérifier uniquement le point final d'une orbite ou d'un retour animé. Adapter la subdivision ou l'enveloppe au chemin réel si celui-ci est courbe ; un segment droit validé ne prouve pas la sûreté d'un arc. Arrêter avant l'obstacle et expliquer la limite ; cela ne garantit pas l'absence d'occultation par les artistes ou le public.
- Isoler les gestes dans la prévisualisation générale focalisée, sans picking du panneau ou des rigs par transparence. Respecter les champs de saisie et raccourcis système. Échap pendant un geste demande un retour borné et validé au cadrage antérieur ; `pointercancel`, pertes de focus et masquage arrêtent entrée et inertie à la dernière pose sûre, selon la section 5.5.2. Changer de fenêtre ne doit pas laisser une touche ou une rotation active.
- Préparer une première image générale complète avant d'annoncer « Projection prête ». Une fenêtre ouverte ou une connexion établie ne prouve pas la présentation d'une vidéo. Capturer uniquement la surface propre : ne pas utiliser une capture du canvas de régie contenant aides et interface. Le pont de présentation doit mesurer les éventuelles lectures GPU/copies et ne pas supposer le partage de textures entre deux contextes WebGL.
- Détecter l'API Window Management avant usage, demander sa permission depuis l'action utilisateur et lister uniquement les écrans reconnus par le système. Prévoir une ouverture manuelle si API absente, permission refusée ou popup bloquée. Le plein écran peut nécessiter un autre geste dans la destination ; sa sortie ne doit pas couper les trois écrans du concert. L'application ne peut ni transformer une sortie HDMI d'ordinateur en entrée, ni énumérer tout appareil proche.
- Pour un téléphone ou un autre ordinateur, proposer une page réceptrice appairée volontairement sur réseau local Wi-Fi/Ethernet. Décrire séparément l'accès LAN, l'origine sécurisée, l'échange de signalisation et WebRTC. Ne pas considérer `localhost` du téléphone comme l'adresse du PC. Ne pas ouvrir de service distant ni ajouter de relais STUN/TURN public par défaut. Le Bluetooth n'est pas un transport générique de vidéo prévu par cette phase.
- Utiliser une session et un code temporaires, vérifier l'origine des messages de fenêtre, limiter le récepteur aux images et révoquer la session à l'arrêt. Le code/QR donne accès à la session choisie, pas à des commandes de réalisation. Sans liaison directe possible, proposer une explication et le repli sur écran local.
- Posséder et libérer explicitement caméra, RTT, fenêtres, textures de présentation, pistes de capture, connexions WebRTC, signalisation, timers et écouteurs. Invalider les demandes périmées au changement de destination et à l'arrêt ; fermer une fenêtre ou perdre le réseau ne doit pas recréer automatiquement une session abandonnée.
- Traiter les restrictions de rendu en arrière-plan comme un état observable. Une page masquée peut perdre ses callbacks d'animation même si son flux est envoyé ailleurs ; aucune continuité n'est garantie par la seule présence de WebRTC. Conserver les contrats d'horloge des transitions, arrêter les gestes et signaler une interruption. Vérifier sur matériel réel les configurations où régie, projection et réception restent visibles.
- Offrir des profils explicites et un arrêt accessible depuis la régie. Une adaptation demandée ou nécessaire est indiquée ; ne pas masquer une cadence insuffisante par une baisse silencieuse de résolution. T25 centralise les essais réels de permissions, débranchement, fermeture, pertes réseau, reprise, lisibilité, confort et fuite de ressources.

Références consultées le 19 novembre 2026 : [Window Management](https://developer.chrome.com/docs/capabilities/web-apis/window-management), [signalisation WebRTC](https://webrtc.org/getting-started/peer-connections), [capture d'un canvas](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/captureStream) et [restrictions de visibilité](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API). Vérifier la compatibilité et les contraintes de chaque API au moment de l'implémentation ; ces références ne constituent pas une recette exécutée.

### Annulation des gestes d'édition

Posséder explicitement la couche utilitaire et son observateur de référence. Les comportements natifs des axes ne doivent pas réattacher indépendamment la navigation si un port applicatif gère déjà cette responsabilité. Ne pas retirer le focus du canvas au démarrage d'un geste : le système de périphériques peut synthétiser un relâchement et valider prématurément la pose. Écouter les interruptions en capture, restaurer la pose avant le relâchement synthétique, puis libérer le drag natif. Tester le blur du canvas en plus de celui de la fenêtre, ainsi que pointercancel avec `pointerType: 'mouse'` pour activer le vrai chemin de traitement natif.
