# Architecture du laboratoire de caméras virtuelles

## Concert partagé Aya / Hyppolite (15 décembre 2026)

(Depuis le 17 décembre 2026, la [décision 0010](docs/decisions/0010-ecrans-du-decor-et-ecrans-ajoutes.md) remplace le partage des trois sorties : chaque écran vidéo du décor est son propre écran au pupitre.) La décision [0009](docs/decisions/0009-atelier-et-regie-partages.md) réunit l’atelier et la régie `hippolyte_branch_virtual_cam` dans un même monde BabylonJS. `domain/concert/concertSource.ts` valide les documents et les affectations vidéo. `engine/createConcertContent.ts` possède la géométrie remplaçable ; `createConcertScene` conserve l’observateur et les trois sorties logiques. `rendering/createDecorVideoOutputs.ts` prête leurs matériaux aux surfaces plates/cylindriques, sans nouvelle captation et sans modifier les exclusions vidéo. `concertGeometryObstacles.ts` mesure les éléments avant leur fusion géométrique.

`app/attachConcertEditorBridge.ts` transmet le document depuis l’atelier ; `attachDirectorConcertControls.ts` ouvre l’éditeur enfant et remplace les modèles dans le runtime existant. Les messages sont limités à l’origine et à la fenêtre attendues. `infrastructure/persistence/concertWorkspace.ts` conserve le décor localement. `main.ts` assemble ces responsabilités. Le registre des caméras, les transitions, les aperçus et la projection conservent leurs propriétaires ; le bouton VR affiche ce même concert. Les tests et limites matérielles sont consignés dans `docs/validation/AYA_REGIE_FUSION.md`.

Accès VR au plateau (T15) : les factories partagées déclarent les rôles géométriques dans `models/navigation.ts`. `xr/createNavigationWorld.ts` possède les surfaces de destination et les obstacles, synchronisés explicitement par le runtime. `domain/navigation/teleportLanding.ts` valide les arrivées sans dépendre de BabylonJS. Voir la décision 0007 ; les règles de téléportation de l’atelier restent distinctes du contrôleur XR du projet WAM.

Extension atelier VR du 14 décembre 2026 : `application/commands/createVRSession.ts` orchestre les sessions via `application/ports/decorVR.ts`, `app/attachVRControls.ts` projette leurs états dans le bouton HTML et `infrastructure/babylon/xr` possède l’expérience WebXR et le panneau spatial. Le runtime conserve une seule scène et suspend ses optimisations d’inactivité pendant l’immersion. IWER reste dans les fixtures de tests, sans import dans les entrées de production. Voir la décision 0006 et `docs/decors/VR_ATELIER.md`.

Les volets atelier et réalisation sont réunis dans cette branche de travail ; leurs recettes matérielles restent distinctes.

T23 décors : `UprightDecorDragBehavior` étend les points protégés du comportement SixDof pour conserver le suivi natif et commander explicitement l’orientation. `bindVRDecorControls` réserve le joystick de la seule main porteuse, applique une distance bornée et un delta de rotation autour de Y pendant grip. L’autre manette conserve la téléportation existante. `createDecorHover` possède les cadres de survol, indépendants de la sélection et du document. Les abonnements aux contrôleurs sont libérés à la destruction ; un retrait du contrôleur termine la saisie. Ces adaptateurs restent dans l’atelier ; ils ne sont pas copiés dans WAM.

Extension du 16 décembre : `packages/stage-kit/src/projectDocument.ts` possède le format complet versionné et sa conversion vers le rendu partagé. `app/attachProjectLibrary.ts` possède la bibliothèque de projets nommés ; les images sont validées avant de remplacer le document courant. `models/lighting/createDecorLight.ts` possède une seule lumière réelle par luminaire, recréée uniquement lors d’un changement de type. `domain/concert/physicalScreens.ts` projette les surfaces physiques sur les trois sorties conservées par la régie.

`xr/createVRDecorManipulation.ts` adapte `SixDofDragBehavior` aux racines saisissables et à l’historique ; la navigation reste celle de l’atelier. `engine/observeSceneStatistics.ts` compte la géométrie activée avec ses instances et les lumières, sans mesure de pourcentage CPU/GPU. Les données de poids sont calculées après stabilisation des modifications ; le DOM est actualisé au plus quatre fois par seconde. Chaque adaptateur libère ses observateurs et ressources.

La nouvelle cible officielle WAM reste un dépôt voisin, consulté en lecture seule. La bibliothèque partagée et les fichiers exportés feront le lien ; ni l’éditeur ni sa locomotion ne doivent y être copiés. La compatibilité BabylonJS 8/9 et la branche cible restent à régler. Le contrat de caméras exportables et la régie distante sont décrits dans `docs/decors/INTEGRATION_WAM_ET_REGIE_DISTANTE_SPEC.md`, sans implémentation réseau dans cette étape.

Statut au 19 novembre 2026 : T00 à T18 en place selon la [spécification version 2.3](CAMERAS_VIRTUELLES_SPEC.md). Les effets 2D sont validés dans les rapports [T13](docs/validation/T13.md), [T14](docs/validation/T14.md) et [T15](docs/validation/T15.md), le moniteur et les tests hors direct [à T16](docs/validation/T16.md), les trajets, points de passage et leur test sur moniteur [à T17](docs/validation/T17.md), les commandes multiécrans et exercices [à T18](docs/validation/T18.md). Le rapport T18 consigne aussi le blocage de démarrage de la longue sélection et la réussite du cas rejoué isolément. T19 livre les contrats de projection ([rapport T19](docs/validation/T19.md)) ; T20 l'image générale terminale et son aperçu dédié ([rapport T20](docs/validation/T20.md)) ; T21 le cadrage confortable ([rapport T21](docs/validation/T21.md)) ; T22 l'écran externe et la fenêtre locale ([rapport T22](docs/validation/T22.md)) ; T23 le récepteur réseau local ([rapport T23](docs/validation/T23.md)) ; T24 la consolidation des sessions, des profils et des mesures ([rapport T24](docs/validation/T24.md)). L'ancienne recette T19, dont la stabilité en longue série et les mesures matérielles, est conservée dans la recette finale T25. Cette réorganisation documentaire ne valide aucune fonctionnalité nouvelle.

Extension décors validée sur PC le 13 décembre 2026 : `packages/stage-kit/src/domain/decors` porte les modèles, configurations de public, textures et kits sans DOM ni Babylon ; `assetComposition.ts`, `stageAsset.ts` et `stageWorld.ts` définissent les contrats portables. Les modèles de rendu restent regroupés par thème dans `infrastructure/babylon/models`. Le stockage IndexedDB est isolé dans `browser/localStore.ts`. L’interface de l’atelier (`src/app`) utilise le moteur via ses ports ; l’ancien prototype WAM de Dorian utilise la même bibliothèque liée et son propre adaptateur `src/stages`, sans copie du moteur de rendu. Cette recette historique ne valide pas le nouveau dépôt WAM officiel. La persistance des décors n’ajoute pas de moteur audio ni de service distant.

## Principes obligatoires

Le projet doit être clairement architecturé : fichiers séparés par responsabilité, dossiers regroupant les modèles thématiques, dépendances explicites et ressources maîtrisées. Le fichier principal assemble les composants ; il ne construit pas tout le concert et ne contient pas les règles de réalisation.

Le choix proposé est TypeScript strict avec Vite, BabylonJS modulaire, Vitest pour les tests unitaires et Playwright pour les parcours navigateur. Ces outils sont installés depuis T01, avec des versions compatibles verrouillées.

## Arborescence cible

```text
AGENTS.md
CLAUDE.md
GEMINI.md
CAMERAS_VIRTUELLES_SPEC.md
ARCHITECTURE.md
docs/
  BABYLONJS_BONNES_PRATIQUES.md
  decisions/                     décisions techniques motivées
  validation/                    recettes, captures et mesures
public/assets/
  stage/                         décors et structures
  musicians/                     personnages
  instruments/                   instruments et accessoires
  audience/                      ressources du public
  lighting/                      textures des éclairages
  licenses/                      provenance et licences
src/
  main.ts                        démarrage et arrêt uniquement
  app/                           composition, configuration, cycle de vie
  domain/
    cameras/                     identifiants, poses, objectifs, contraintes
    screens/                     identifiants et affectations
    direction/                   état et commandes de réalisation
    concert/                     descriptions des éléments du concert
  application/
    commands/                    sélectionner, déplacer, diffuser, réinitialiser
    ports/                       contrats de rendu et d'interaction
  infrastructure/
    babylon/
      engine/                    création moteur/scène, resize, disposal
      cameras/                   observer, rigs, représentation des caméras
      rendering/                 flux RTT, listes de rendu, matériaux d'écrans
      interaction/               picking, gizmos, arbitrage des entrées
      models/
        stage/                   factories du plateau et des structures
        musicians/               factories des personnages et animations
        instruments/             factories guitare, basse, batterie, micros
        audience/                factories et instances du public
        lighting/                factories et animation des lumières
        screens/                 géométrie des écrans
      ui/                        panneau 3D, labels, retour d'état
    persistence/                 extension facultative, hors socle
    network/projection/          signalisation, capture vidéo propre et WebRTC (T23)
  receiver/                      page réceptrice, construite à part (T23)
  shared/                        utilitaires réellement transversaux
server/receiver/                 service local du mode récepteur, lancé par npm run receiver (T23)
tests/
  unit/                          logique pure et adaptateurs isolés
  integration/babylon/           assemblages sous NullEngine
  e2e/                           navigateur, interactions et rendu
```

Les chemins ci-dessus sont une cible, pas une invitation à créer des dossiers vides. Chaque modèle procédural a sa factory et sa configuration dans son thème ; chaque fichier reste centré sur une responsabilité. Le dossier `shared` ne doit pas devenir un dépôt de logique sans propriétaire.

## Frontières et sens des dépendances

- `domain` ne dépend ni de BabylonJS, ni du DOM, ni de l'interface. Positions, rotations et réglages y sont des données sérialisables.
- `application` dépend de `domain` et de ports ; elle orchestre les commandes et la validation sans créer de mesh.
- `infrastructure` implémente les ports et traduit les données en objets BabylonJS.
- `app` compose les implémentations concrètes ; l'interface invoque les commandes et observe leurs résultats.
- Aucun import circulaire ; pas de singleton global exposant moteur, scène et état à tous les modules.
- État métier autoritaire unique ; les meshes et boutons en sont des projections. Pendant un glissement, une pose candidate est validée puis propagée, sans boucle d'événements entre gizmo et état.

## Modèles et contrats

| Modèle / port | Responsabilité |
| --- | --- |
| CameraDefinition | ID, nom, pose, FOV vertical, clipping, cible facultative |
| ScreenDefinition | ID, nom, emplacement, format 16:9 |
| DirectorState | caméra sélectionnée, ensemble d'écrans cibles, affectation par écran, mode d'édition |
| CameraRegistry | neuf définitions et leurs poses initiales |
| ScreenRouting | validation et application atomique des affectations |
| CameraRenderPort | projection des poses et des paramètres dans les caméras BabylonJS |
| ScreenRenderPort | acquisition, partage et libération des flux par caméra |
| InteractionPort | sélection et gestes traduits en commandes |
| SceneElementFactory | création d'un thème, racine de transformation et destruction associée |

Les contrats détaillés seront écrits à leur étape, avec tests associés, avant leurs implémentations. Aucune méthode d'un autre thème ne doit être atteinte en recherchant arbitrairement un mesh par son nom.

## Organisation du rendu

Une scène de concert et une caméra d'observation contrôlent la vue principale. Les neuf caméras de captation restent indépendantes des entrées de navigation. Une représentation manipulable porte la pose de chacune ; la caméra réelle se synchronise avec elle sans transformation appliquée deux fois.

Dans le socle, le gestionnaire de flux possède au maximum une `RenderTargetTexture` par caméra actuellement diffusée. Plusieurs écrans réutilisent cette texture. Avec trois écrans, au plus trois flux distincts sont rendus simultanément. La sélection seule ne crée pas de flux lorsque l'aperçu est désactivé. Les consommateurs de transition et d'aperçu sont implémentés à T13/T16, avec quatre captations actives au plus selon les budgets décrits plus bas.

Les listes de rendu des flux C1…C9 et de la caméra temporaire contiennent uniquement le concert filmable. Elles excluent les surfaces vidéo des trois écrans, le panneau de régie, les représentations des caméras, les frustums et les gizmos. Les couches utilitaires sont configurées pour la vue d'observation ; leur exclusion est également vérifiée dans le navigateur. Cette règle évite les boucles de rendu et les accessoires visibles à l'antenne. La future sortie de projection possède une liste distincte incluant les écrans ; elle reste terminale, comme précisé plus bas, et ne modifie pas les exclusions des flux existants.

## Propriété et destruction

L'application possède moteur et scène. Chaque thème possède ses nœuds et observateurs. Le gestionnaire de flux possède les RTT partagées et compte leurs consommateurs ; les écrans possèdent leurs matériaux, sans détruire une texture partagée. L'interface possède son gestionnaire GUI ; l'éditeur possède ses gizmos et ses abonnements.

Une réaffectation met à jour l'état et les consommateurs ; une RTT sans consommateur est retirée des cibles actives puis libérée. La dernière libération d'un flux ne doit pas intervenir pendant une passe GPU en cours : différer au point sûr de la boucle de rendu. L'arrêt est idempotent ; aucun callback, contrôle de caméra ou événement DOM ne reste actif.

## Évolution et décisions

Conserver le socle et la projection sur écran local sans backend. Les transitions, l'aperçu et les trajets temporaires sont implémentés à T12…T18 ; T19…T24 planifient la projection et T25 rassemble la recette finale. La réception réseau nécessite une signalisation explicitement locale, démarrée par l'utilisateur, sans service distant implicite. La sauvegarde locale, le travelling permanent et le suivi automatique restent facultatifs. Une modification des frontières, du pipeline de rendu ou du format de pose nécessite une décision courte dans `docs/decisions/`, accompagnée des conséquences pour les tests. La [décision 0006](docs/decisions/0006-transitions-previsualisation-et-budgets.md) conserve le périmètre historique des transitions ; la [décision 0007](docs/decisions/0007-projection-et-camera-generale.md) documente la cible de projection, encore non implémentée.

## Architecture des transitions — T12 à T18, recette finale T25

### Répartition des responsabilités

Le tableau situe les responsabilités de l'extension, implémentée à T12…T18 et détaillée dans les sections de mise en place. La recette matérielle finale reste à T25. Aucun dossier vide n'est requis pour représenter la cible.

| Couche / emplacement cible | Responsabilités à ajouter |
| --- | --- |
| `domain/direction/` | Catalogue et paramètres, état de transition, plan de passage par écran, ordre/délai et règles de concurrence |
| `domain/cameras/` | Interpolation position/quaternion/FOV, points de passage et validation de trajectoire contre des volumes sérialisables |
| `domain/rendering/` | Budget des sources et politique de qualité explicite, sans dépendance GPU |
| `application/commands/` | Orchestration de diffusion et d'aperçu ; capture de commande, horloge injectable, annulation et restauration globale |
| `application/ports/` | Préparation/possession des sources, composition A/B, présentation, caméra temporaire et signal de visibilité |
| `application/presentation/` | État du pupitre : réglages préparés, routes validées, images présentées, participants et progression |
| `infrastructure/babylon/rendering/` | Réutilisation des flux, matériaux de transition et shaders locaux rangés par effet |
| `infrastructure/babylon/cameras/` | Adaptateur de caméra temporaire, sans entrée utilisateur et hors registre 1…9 |
| `infrastructure/babylon/ui/` et `interaction/` | Commandes 3D, moniteur, picking et restrictions d'édition observant l'état applicatif |
| `app/` et composition du runtime | Injection des adaptateurs, branchement visibilité/horloge et destruction dans l'ordre inverse de création |

Le domaine reste indépendant du DOM, de BabylonJS et des shaders. Le choix de T12 est d'étendre `RoutingDirector` avec un `TransitionOperation` pour l'exécution, tout en conservant `FeedRouter` comme propriétaire des ressources. Les futurs drivers doivent réutiliser cette autorité unique sur les sources ; aucun deuxième gestionnaire concurrent n'est admis.

### État transactionnel et présentation

Séparer explicitement les réglages de la prochaine commande, la table d'affectation validée, le plan capturé de l'opération et les images effectivement présentées. Cette séparation est nécessaire en mode décalé : un écran peut déjà montrer B alors que l'opération complète reste annulable. Le statut expose les étapes présentées sans faire passer l'opération globale pour terminée.

Une seule diffusion suit préparation → passage → présentation finale → validation globale. Enregistrer les routes et consommateurs initiaux pour restaurer toutes les cibles en cas d'annulation ou d'échec, y compris les étapes déjà présentées. Ne libérer les anciennes sources qu'après réussite de l'opération complète. Les écrans non ciblés conservent leur source. Les changements de sélection ne modifient pas le plan capturé.

L'horloge de transition est indépendante du spectacle ; elle continue pendant sa pause, se suspend quand l'onglet est masqué et ne rattrape pas le temps caché. Le blur conserve sa signification pour l'édition et n'annule pas la transition. Les caméras participantes sont verrouillées pour les mutations de pose/FOV ; aucun lancement pendant un drag, aucune deuxième diffusion ou modification de profil pendant l'opération.

### Pipeline et budgets cibles

| Situation | Plafond de RTT de captation actives | Consommateurs |
| --- | ---: | --- |
| Direct au repos sans aperçu | 3 | Sources des écrans |
| Direct et aperçu simple ou test d'effet 2D | 4 | Sources du direct et au plus une source sélectionnée distincte |
| Préparation et passage par effet 2D | 4 | Au plus trois sources initiales et une destination B |
| Préparation, test ou diffusion d'un trajet virtuel | 5 | Sources initiales, B et une caméra temporaire ; trajets séquentiels |

L'aperçu simple et les tests hors direct sont interrompus avant une diffusion. Leurs consommateurs distincts sont retirés avant d'acquérir ceux du passage ; les sources encore partagées restent possédées. Lors d'un remplacement d'aperçu, suspendre le rendu de l'ancien aperçu distinct avant de préparer le nouveau, tout en conservant sa texture et son ID pour un retour en cas d'erreur. Aucun pic de cinq sources actives n'est permis pour ce simple remplacement.

Chaque source partagée a une RTT et plusieurs consommateurs possibles : écrans au direct, départs conservés pour rollback, destination, aperçu. Le point de vue temporaire est un consommateur technique distinct. Une référence de restauration peut conserver une allocation sans forcément imposer une passe une fois sa contribution visuelle terminée ; en cas de rollback, préparer sa reprise avant présentation. Une source encore visible dans un mélange doit rester en direct.

Les effets 2D composent A/B dans les matériaux des surfaces vidéo ; aucune RTT de composition par écran n'est prévue. La caméra d'observation reste inchangée. Compter les passes de captation séparément de la vue principale, des dessins de surfaces et des allocations conservées. Les plafonds sont des contraintes de conception à vérifier, pas une garantie de cadence. Un changement de qualité au repos suspend aussi l'aperçu avant la transaction existante, puis le rétablit.

La caméra temporaire réutilise les exclusions de captation et ne modifie aucune pose C1…C9. Les obstacles sont fournis par références/configurations explicites ; ne pas rechercher arbitrairement des meshes par nom. La validation du trajet et l'interpolation sont pures ; l'adaptateur projette la pose candidate dans BabylonJS.

### Propriété et validation à venir

Le gestionnaire de flux possède les textures et leurs abonnements ; l'orchestrateur possède les réservations temporaires et l'horloge ; les écrans et le moniteur possèdent leurs matériaux sans détruire les textures partagées ; l'adaptateur de trajet possède sa caméra temporaire. Chaque préparation asynchrone doit pouvoir être abandonnée : un résultat devenu périmé est libéré et ne remplace jamais une sélection plus récente ou un runtime démonté.

Les tests purs couvrent les commandes, erreurs, horloges, trajectoires et budgets. NullEngine vérifie assemblages et destruction compatibles. Les tests WebGL2 vérifient shaders, images intermédiaires, absence de saut aux extrémités, exclusions et rollback visible. T25 rassemble la recette Windows, les 100 opérations variées/20 cycles et les mesures matérielles avec la projection. Les rapports T01 à T18 restent des validations historiques de leur périmètre ; les tests nécessaires à chaque implémentation demeurent obligatoires avant de déclarer son étape validée.

## Architecture cible de la projection — T19 à T24, recette finale T25

Les contrats sont livrés à T19 (voir « Mise en place à T19 » ci-dessous) ; aucune caméra, commande visible ou connexion n'est encore disponible avant les adaptateurs T20…T24. La projection est distincte de la diffusion vers les trois écrans du concert et de l'aperçu d'une caméra numérotée.

### Responsabilités et contrats

| Couche / emplacement cible | Responsabilités |
| --- | --- |
| `domain/projection/` | Pose de la caméra générale, cible, angles orbitaux, rayon, FOV, limites, mouvements et état de session sérialisables |
| `domain/rendering/` | Budget global incluant la sortie générale, profils de résolution et compteurs séparés de rendu et d'encodage |
| `application/commands/` | `ProjectionController` : préparer le cadrage, projeter, choisir la destination, arrêter et reprendre après une erreur explicite |
| `application/ports/` | Ports de vue générale, présentation propre, capacités d'affichage, destination locale et transport vidéo, sans type DOM ou BabylonJS dans le domaine |
| `application/presentation/` | État de la page PROJECTION, cadrage réellement présenté, état de connexion et raisons d'indisponibilité |
| `infrastructure/babylon/cameras/` | Caméra générale hors registre 1…9, sans boîtier ni label ni frustum dans le décor |
| `infrastructure/babylon/rendering/` | Passe générale terminale, liste de rendu dédiée, ordre après les flux des écrans et export de son image seule |
| `infrastructure/babylon/interaction/` et `ui/` | Prévisualisation générale dédiée, gestes focalisés, commandes de cadrage et page de projection du pupitre |
| `infrastructure/browser/projection/` | Détection de capacités, autorisation, fenêtres, plein écran, pont de présentation et événements d'écran |
| `infrastructure/network/projection/` | Capture vidéo propre, WebRTC, appairage, signalisation locale et nettoyage de session |
| `app/` | Assemblage explicite et destruction des propriétaires ; aucune scène métier reconstruite dans la fenêtre ou le récepteur |

Ces noms sont des contrats cibles, pas des signatures supposées disponibles. Le contrôleur de projection ne possède ni les routes des écrans ni les sources du `FeedRouter`. Les commandes de zoom, orbite, déplacement de cible et retour à la vue générale portent uniquement sur cette caméra. Sélectionner C1…C9 ou diffuser ne change pas le cadrage général.

### Graphe de rendu et budget

Les flux C1…C9 ou temporaire alimentent les matériaux des écrans ; la caméra générale filme ensuite le concert et ces écrans, y compris leur composition pendant un passage. L'image générale alimente uniquement l'aperçu dédié et la destination externe. Elle ne peut être sélectionnée comme source d'un écran, d'un effet ou du moniteur T16. Ce graphe acyclique permet de montrer les trois images du concert dans la projection, sans récursion ni régie à l'image.

Le propriétaire de sortie générale possède au plus une RTT de projection, sa caméra et les ressources de présentation. Il réutilise cette image pour l'aperçu, la fenêtre locale et le récepteur ; aucune nouvelle passe de scène par destination. Il n'existe pas de partage implicite de texture GPU entre fenêtres : le pont de présentation doit choisir un mécanisme compatible, vérifier sa première image et mesurer ses copies. Ne pas capturer le canvas de régie. Le canvas ou la surface exportée contient exclusivement l'image générale, jamais les aides ou contrôles.

| Situation avec aperçu général ou projection actif | Flux du pool existant | Passe générale | Total maximal de passes de scène hors vue d'observation |
| --- | ---: | ---: | ---: |
| Repos sans aperçu T16 | 3 | 1 | 4 |
| Aperçu T16 ou effet 2D | 4 | 1 | 5 |
| Trajet séquentiel, en test ou en direct | 5 | 1 | 6 |

Sans aperçu général ni destination active, la passe générale s'arrête et ses ressources inutilisées sont libérées. Les plafonds historiques 3/4/5 restent ceux du pool de captation ; ils ne doivent pas masquer le coût supplémentaire de la projection. Compter séparément textures allouées, copies et dessins de présentation, mémoire, pistes vidéo et encodeurs. La première version accepte une seule destination de projection à la fois, en plus de l'aperçu local ; toute extension multi-récepteur exige un budget explicite.

### Manipulation confortable et arbitrage des entrées

La caméra reste indépendante de l'observateur et des neuf caméras. Son état décrit une cible bornée, des angles orbitaux sans roulis, un rayon borné et un FOV vertical borné ; le zoom optique change le FOV, tandis que l'orbite conserve le rayon. Un éventuel réglage de distance porte un libellé distinct. La navigation ne transforme jamais la racine du concert.

Les mouvements utilisent un temps monotone injectable, des vitesses plafonnées et un amortissement indépendant de la cadence. Vérifier continûment les segments parcourus et l'enveloppe du plan proche contre les obstacles fixes déclarés ; arrêter avant l'obstacle, sans saut de l'autre côté. La collision ne promet pas la visibilité permanente des artistes. Le cadrage initial et le retour VUE GÉNÉRALE incluent plateau et trois écrans, avec marge au format 16:9. Un retour animé suit un chemin validé ; une impossibilité garde le dernier cadrage sûr avec explication.

Les gestes n'agissent que depuis la prévisualisation générale focalisée ou ses boutons. Ils n'activent ni picking de rig, ni gizmo, ni navigation de l'observateur. Les champs de saisie conservent leurs touches. Échap pendant le geste demande un retour borné et validé au cadrage antérieur ; la perte de focus, `pointercancel` et le masquage arrêtent entrée et inertie à la dernière pose sûre, selon la section 5.5.2. Le transfert de focus vers la fenêtre de projection ne doit pas laisser un mouvement actif.

### Écran externe et récepteur réseau

T22 utilise l'API Window Management uniquement si disponible et autorisée. Elle énumère les écrans reconnus par le système, pas tous les appareils proches ni leur câble. L'ouverture de fenêtre et le plein écran respectent les activations et permissions exigées par le navigateur ; l'interface peut demander un second clic explicite si nécessaire. En cas d'API absente, de refus ou de popup bloquée, proposer une fenêtre déplaçable manuellement. La fermeture, la sortie du plein écran et le débranchement produisent des états distincts ; rien ne déclenche une nouvelle permission en boucle. Voir la [documentation officielle de Window Management](https://developer.chrome.com/docs/capabilities/web-apis/window-management).

T23 propose une page de réception ouverte volontairement sur un téléphone ou un ordinateur du même réseau Wi-Fi/Ethernet, reliée par QR code ou adresse et code de session. Le récepteur rejoint la session et le réalisateur autorise son appairage avant envoi de vidéo ; aucun balayage général d'appareils proches n'est supposé possible. Les codes expirent, la destination est explicite et le réalisateur peut révoquer la session. La vidéo passe par WebRTC ; l'échange de descriptions et de candidats ICE reste une responsabilité de signalisation séparée, comme l'indique la [documentation WebRTC](https://webrtc.org/getting-started/peer-connections). Sans connexion directe disponible, afficher l'échec et la solution écran local, sans ajout automatique de relais distant.

Le serveur de développement actuel sur `127.0.0.1` ne suffit pas à recevoir depuis un téléphone. L'accès au réseau local, l'origine sécurisée requise par les API retenues, le service local de signalisation et les règles de pare-feu doivent être décrits et activés explicitement. Aucun service distant, STUN/TURN public, publication ou télémétrie n'est introduit implicitement. Bluetooth seul et un simple câble HDMI entre deux sorties d'ordinateurs ne constituent pas des transports pris en charge.

### Session, visibilité et destruction

Les états applicatifs distinguent inactif, préparation, choix de destination, connexion, projection, interruption et erreur. Une destination n'est annoncée comme active qu'après réception et présentation de sa première image. Préparation, reconnexion et changement de profil ont un identifiant de révision et une annulation ; une promesse périmée ne publie ni image ni nouvelle session. Une erreur ne modifie pas le routage des trois écrans.

Le contrôleur possède la session et les demandes ; le renderer possède caméra, RTT et attentes ; l'adaptateur de fenêtre possède sa fenêtre et ses écouteurs ; le transport possède pistes, connexions WebRTC, signalisation et abonnements. Arrêter, fermer ou démonter retire chacun de ces éléments une seule fois, y compris les allocations partielles et les résultats tardifs. Le récepteur ne reçoit aucun contrôle de caméra et ne construit pas une deuxième scène BabylonJS.

T24 doit rendre explicite l'état lorsque la page de rendu est masquée, minimisée ou suspendue. Un navigateur peut ralentir ou arrêter ses callbacks de rendu en arrière-plan : ni une fenêtre externe ni WebRTC ne garantissent une animation continue de la page source. Ne pas remplacer silencieusement les règles de visibilité des transitions. Signaler une image interrompue et reprendre sans saut de mouvement selon le contrat ; la continuité réelle sur plusieurs fenêtres et appareils reste une condition de recette T25, avec configuration de visibilité documentée.

La matrice finale de T25 rassemble les vérifications métier, adaptateurs, rendu GPU, permissions, matériel externe, réseau réel, confort et stabilité. Les tests propres à chaque implémentation sont écrits et exécutés à son étape ; la dernière tâche consolide leurs preuves et les recettes transversales, sans faire passer un test simulé pour une détection d'écran ou une transmission réelle.

## Mise en place à T02

Les dimensions et emplacements sont regroupés dans `src/domain/concert/concertLayout.ts`, les contraintes des écrans dans `src/domain/screens/screenDefinition.ts`. Les groupes `models/stage` et `models/screens` construisent et libèrent leurs ressources ; `models/modelGroup.ts` porte leur propriété commune. Les surfaces vidéo ont la catégorie `video-surface`, distincte des cadres `concert`, pour préparer les exclusions des futurs flux.

La translation ZQSD/flèches sépare le calcul pur (`domain/cameras/observerMovement.ts`) de l'adaptateur d'événements et d'animation (`infrastructure/babylon/interaction/attachObserverKeyboard.ts`). Le clavier orbital BabylonJS est retiré afin d'éviter deux actions sur les flèches. La molette et les événements de trackpad restent gérés par le contrôle BabylonJS existant. La grille temporaire de T01 a été retirée.

## Mise en place à T03

`domain/concert/bandLayout.ts` décrit les quatre rôles, leurs instruments, leurs poses et les ancrages locaux. Les poses sont validées sur le plateau ou l'estrade ; les coordonnées monde peuvent être calculées sans BabylonJS. La description de l'estrade est partagée avec la factory de scène pour éviter des hauteurs divergentes.

`models/musicians/createBand.ts` assemble quatre groupes indépendants construits par `createMusician.ts`. Chaque groupe possède ses matériaux, son personnage et les instruments qui lui sont parentés. Les factories de guitare/basse, batterie, micro et amplificateur vivent dans `models/instruments/` et reçoivent les matériaux du propriétaire. Elles ne détruisent pas les matériaux partagés au sein du musicien. Supprimer un musicien supprime tous ses éléments ; supprimer le groupe libère les quatre propriétaires de façon idempotente.

`models/modelGeometry.ts` regroupe les primitives utilisées par ces modèles, en conservant leur catégorie filmable et leur thème. Aucun mesh musical n'intercepte le picking. Les poses sont statiques à T03 ; l'animation reste prévue à T10.

Une fixture navigateur dans `tests/e2e/fixtures/` utilise la scène de production avec un cadrage fixe pour la recette rapprochée, sans interface de diagnostic ni globale ajoutée à l'application. Elle ne constitue pas une entrée du build de production.

## Préparation asynchrone et serveurs de développement

Le port `RenderRuntime` expose `whenReady(): Promise<void>`. La composition renvoie cette disponibilité via `app.ready`, libère le runtime en cas d'échec et conserve la cause technique. Le point d'entrée traite l'erreur et ne présente le statut prêt qu'après une image complète. `watchSceneReadiness.ts` possède les observateurs de démarrage et les retire à la résolution, au rejet ou au démontage. Depuis le passage à BabylonJS 8.56.2 (18 décembre 2026), il écoute aussi `unhandledrejection` de la fenêtre pendant le démarrage seulement : un import dynamique de module (shader) en échec y fait échouer la préparation, car cette version ne le signale pas par `onEffectErrorObservable`, contrairement à 9.34.0. Les autres rejets sont ignorés.

Les caches Vite du développement, des unitaires et des tests navigateur sont distincts. Voir [la décision 0001](docs/decisions/0001-vite-cache-et-preparation-du-rendu.md) pour le défaut observé, les choix et le scénario de non-régression à deux serveurs.

## Mise en place à T04

Le domaine `cameras/` contient les définitions sérialisables, neuf préréglages, leur registre et le calcul du frustum. `CameraRegistry` possède la sélection, les poses et la visibilité des aides ; ses abonnements projettent cet état vers le rendu et l'aide HTML. La pose de régie est également une configuration pure (`observerView.ts`).

`createBabylonRuntime.ts` assemble la scène de concert et son observateur, puis le registre, `createCaptureCameras.ts` et `attachCameraControls.ts`. La factory de scène de base reste utilisable sans les représentations pour les recettes du concert. Les caméras de captation sont parentées aux rigs et ne reçoivent aucune entrée utilisateur. Le point de vue principal ne change pas lors d'une sélection.

Le renderer possède les boîtiers, labels, textures et le frustum unique ; l'adaptateur d'interaction possède le picking, les raccourcis et les abonnements aux boutons. Leur destruction est appelée par le runtime et reste idempotente. Les helpers utilisent le bit de couche 2, les caméras de captation uniquement le bit 1. Les détails du contrat sont décrits dans [la décision 0002](docs/decisions/0002-poses-et-selection-des-cameras.md).

## Mise en place à T05

`createConcertScene` expose les références des écrans et groupes thématiques ; le raccourci `createObservationScene` conserve les recettes de scène de base. Le runtime branche directement le handle de C1 sur celui de l'écran gauche, sans recherche par nom de mesh.

`domain/rendering/cameraFeed.ts` valide les dimensions et définit la règle des catégories filmables. Les ports génériques `CameraFeedPort` et `ScreenTexturePort`, ainsi que `bindPreparedFeed`, isolent la liaison différée de BabylonJS. L'adaptateur `rendering/createCameraFeed.ts` possède le renderer, la RTT, sa liste réutilisée et ses observateurs ; `createFirstScreenFeed.ts` assemble la liaison et attend sa première présentation.

La route est fixe C1 → écran 1 à cette étape. Le partage entre consommateurs et les routes interactives restent à T06. La disponibilité d'une image réelle est distinguée des contrôles de disponibilité du moteur, comme décrit dans [la décision 0003](docs/decisions/0003-premier-flux-sur-ecran.md).

## Mise en place à T06

`domain/direction/screenRouting.ts` calcule une nouvelle table complète après validation de tous les identifiants. `application/commands/routingDirector.ts` possède les cibles et routes validées ; la sélection reste celle de `CameraRegistry`. Une commande capture caméra et cibles à son invocation, interdit une deuxième coupe concurrente et laisse préparer les sélections suivantes.

`FeedRouter` possède les flux via des ports génériques, sans dépendance BabylonJS. La préparation réutilise les sources existantes ; la validation remplace toutes les textures dans une opération synchrone, attend leur présentation puis libère les sources sans consommateur. Le rollback restaure les textures et les sources suspendues. L'adaptateur `createRoutingRenderer` fournit les ports de matériaux, les mires « SANS SIGNAL » et les factories natives. L'interface `ui/attachRoutingControls.ts` traduit les gestes HTML en commandes et reflète l'état validé ; elle ne possède aucun flux.

Pour conserver au plus trois passes vidéo actives pendant une coupe depuis trois sources, un ancien flux devenu inutile dans la prochaine table peut être suspendu. Sa dernière image reste lisible jusqu'au remplacement ; sa texture est libérée après présentation. La commande publique ajoute au maximum une nouvelle source et peut donc conserver temporairement quatre textures allouées, avec au plus trois rendues. Voir [la décision 0004](docs/decisions/0004-routage-transactionnel.md).

## Expérimentation décors - entrée séparée
La page decors.html utilise src/decors.ts et src/app/createDecorEditor.ts.
Les données pures vivent dans domain/decors ; le contrat de rendu dans application/ports/decorRenderer.ts ; le runtime et les modèles dans infrastructure/babylon ; le stockage dans infrastructure/persistence/decorStorage.ts.
Le JSON du prototype est distinct du graphe WAM. Le panneau HTML de l’atelier ne remplace pas la régie 3D des caméras.
Voir docs/decisions/0005-atelier-decors-experimental.md et docs/decors/VALIDATION_PROTOTYPE.md.

## Mise en place à T07

`domain/cameras/cameraEditing.ts` contient les conversions angulaires, l'écrêtage des positions/FOV et la visée. `CameraRegistry.updateCamera` valide et copie une définition complète pour les changements d'objectif et la restauration exacte d'une transaction. L'application `CameraEditor` possède l'outil actif et la définition antérieure au geste ; elle applique les candidats validés en direct, valide au relâchement ou restaure après interruption. Elle ne modifie jamais le routage.

`interaction/createCameraGizmos.ts` possède une couche utilitaire explicite et les gizmos natifs de position/rotation attachés au rig sélectionné. Translation monde, rotation locale, aucune mise à l'échelle. Les événements de glissement alimentent le port d'édition ; la couche ne se rend qu'avec l'observateur principal. `createEditingNavigation` suspend les entrées orbitales et annule l'inertie ; le clavier ZQSD possède en plus un prédicat d'autorisation. Le canvas garde son focus pendant cette suspension pour éviter le pointer-up synthétique produit par BabylonJS lors d'un blur.

`ui/attachEditingControls.ts` possède les commandes HTML et interruptions : Échap, blur, document masqué, pointercancel et lostpointercapture. Les annulations de focus/pointeur sont écoutées en capture afin de restaurer la définition avant qu'un événement natif synthétique de relâchement puisse la valider. La destruction retire l'interface, annule le geste, libère gizmos/couche, puis détache les contrôles et détruit la scène. Voir [la décision 0005](docs/decisions/0005-edition-transactionnelle-et-entrees.md).

## Mise en place à T08

`domain/direction/panelLayout.ts` fixe la position du pupitre et la disposition de ses touches. `DirectorPanel` relie les commandes au registre des caméras, au directeur de diffusion et à l’éditeur. `directorPanelModel` projette leurs instantanés en libellés et états de touches. Les souscriptions sont retirées au démontage.

`ui/createDirectorPanel.ts` possède le caisson, les touches et les textures de texte. Le panneau occupe le premier plan à droite. Ses maillages utilisent la couche d’observation et la catégorie `panel`, exclue des flux. Les libellés sont repeints lors d’un changement d’état ou de survol. `panelReadout.ts` répercute l’état et les erreurs dans le bandeau HTML, qui conserve l’accès à l’aide et au retour à la vue régie.

`attachPanelPicking.ts` intercepte les appuis sur le pupitre après les gizmos et avant le picking des caméras. `PanelGesture` valide un seul clic si le pointeur est relâché sur la même touche sans glissement. La commande Pause est grisée jusqu’à T10.

## Mise en place à T09

`domain/concert/audienceLayout.ts` calcule les emplacements, l’orientation, la taille et le modèle de chaque spectateur à partir d’un effectif et d’une graine. La distribution réserve une allée centrale et le volume au sol du panneau. `createConcertScene` accepte cette configuration et utilise 144 spectateurs par défaut.

`models/audience` construit six silhouettes colorées à partir de primitives fusionnées. Chaque spectateur est une instance d’une silhouette. Le groupe possède les géométries et un matériau partagé, ainsi que les instances qu’il peut déplacer individuellement à T10. Le marquage `concert` inclut le public dans les flux. Le picking ignore ses maillages.

## Mise en place à T10 et T11

`concertMotion.ts` calcule les trajectoires sur une horloge de spectacle indépendante du rendu. `attachConcertShow` applique les poses au groupe, au public et aux projecteurs. La pause est transmise par le pupitre et fige les poses du spectacle. L’adaptateur retire son observateur de scène et libère les lumières au démontage.

Le changement de profil vidéo réemploie la transaction du routeur. Les nouvelles textures sont préparées avec la même table d’affectation. Le routeur suspend les anciens flux au besoin pour limiter à trois les passes vidéo actives, puis publie les textures prêtes en une seule opération. En cas d’échec, il réactive les anciens flux et conserve leurs textures.

## Mise en place à T12 — contrats et orchestration

`domain/direction/transitionDefinition.ts` définit les douze modes, durées et paramètres validés. Les réglages normalisés sont copiés et gelés. `transitionPlan.ts` capture routes initiales/finales, cibles uniques, sources participantes et calendrier de chaque écran. Les cibles déjà sur B ne créent aucune étape ; les sources absentes sont représentées par `null`. Le trajet impose une séquence. `transitionFrame` calcule une progression par écran sans moteur 3D.

`transitionClock.ts` accumule le temps visible à partir d'échantillons monotones incluant les changements de visibilité ; il est indépendant du spectacle. `domain/rendering/sourceBudget.ts` compte séparément allocations, sources actives et consommateurs, et vérifie les plafonds 3/4/5. Ce calcul pur ne crée pas de nouvelle autorité sur les textures.

`application/ports/transition.ts` définit `TransitionDriver`, `PreparedTransition`, `SourceLease` et `SharedSourcePort`. Les deux derniers sont le contrat à implémenter dans le gestionnaire de ressources à T13. Un driver prépare une session annulable, reçoit les progressions et garantit la présentation finale avant validation. L'adaptateur de composition et son échantillonneur navigateur restent à réaliser ; aucun driver d'effet n'est branché dans le runtime à T12.

`TransitionOperation` possède l'opération active et son `AbortController`, expose les phases et restaure une session après erreur ou annulation. Il nettoie également une session dont la préparation se termine après abandon. `RoutingDirector` reste propriétaire des seules routes validées ; il utilise cet orchestrateur pour toutes les coupes, capture les réglages de la commande et expose les verrous de caméras et de qualité aux futurs adaptateurs. Le runtime fournit le prédicat de drag pour refuser un lancement pendant un geste.

Le chemin coupe réemploie `RoutingRenderPort.prepare(routes, signal)`. `createRoutingRenderer` transmet le signal à `FeedRouter`, qui libère le candidat et réactive les sources suspendues lors de l'annulation. Il retire le listener d'annulation et l'attente de présentation au règlement de la transaction. Le budget GPU courant demeure trois sources actives ; la présence du catalogue n'alloue aucune RTT. Les modes sans driver sont refusés explicitement, y compris une séquence de coupes différées qui exige le futur adaptateur multiécran.

## Mise en place à T13 — effets fondamentaux et pupitre

`FeedRouter` implémente `SharedSourcePort` avec `retain`, des leases annulables et un comptage par propriétaire. Les consommateurs des écrans restent présents pendant la préparation et le mélange ; `prepareTransition` conserve les sources initiales et prépare B sans les suspendre, avec quatre sources actives au maximum. La composition reçoit une paire de textures par écran modifié. Après présentation réussie, les routes changent ensemble, les leases sont retirées et les sources sans consommateur sont libérées. Une annulation ou une erreur restaure les textures et matériaux antérieurs avant de libérer le candidat. Le changement de profil et les coupes concurrentes sont refusés tant que cette transaction est ouverte.

`createTransitionComposition` possède les `ShaderMaterial` temporaires, les observateurs de compilation, l'attente de présentation et leur libération. Les shaders GLSL locaux se trouvent dans `rendering/shaders/basicTransitionShaders.ts` : échantillons directs aux extrémités, progression douce (smoothstep, 14 décembre 2026), mélange en espace linéaire pour les fondus et bord adouci de ±0,04 UV pour le volet dans quatre directions ; `basicTransitionWeights` en est la référence pure. Il n'existe pas de RTT de composition par écran. Les matériaux directs des écrans retrouvent leur place avant la présentation finale.

La préparation appelle `isReady(mesh)` depuis un observateur possédé de scène, sans boucle de timers. Le cinquième argument de `ShaderMaterial` est `false` : l'effet est détenu par le matériau, en cohérence avec cet appel sans sous-maillage. Cela évite qu'un effet de préparation en échec survive à la destruction et rende `engine.areAllEffectsReady()` faux. Les textures partagées ne sont jamais détruites par le matériau temporaire.

`createTransitionDriver` relie les fins d'image et les événements de visibilité du document à l'horloge T12. Chaque attente retire ses observateurs/listeners après résolution, annulation ou destruction de scène. Le runtime branche ce driver à `RoutingDirector`. Les verrous de participants sont injectés dans `CameraEditor`, répercutés aux gizmos et aux touches ; le contrôle de qualité observe le directeur et reste désactivé pendant l'opération.

Le pupitre conserve ses dimensions et la position des commandes existantes. `panelLayout.ts` ajoute une bascule de page et six touches de transition. `directorPanelModel` projette la visibilité, les raisons de désactivation, les participants et la progression ; les maillages et labels des touches de l'autre page sont désactivés pour le picking. `DirectorPanel` prépare mode/durée/direction sans toucher au direct et transmet diffusion/annulation aux commandes applicatives. Le bandeau HTML n'ajoute qu'un état de transition préparée en lecture seule.

## Mise en place à T14 — grilles procédurales

Implémentation validée selon le [compte rendu T14](docs/validation/T14.md). `domain/direction/gridTransitions.ts` définit le catalogue des grilles, les préréglages du pupitre et le calendrier pur des cases. Le hash entier est reproduit en GLSL avec des opérations exactement représentables en haute précision ; les 32 bits de graine sont repliés dans un domaine de 4 093 valeurs. Des graines distinctes peuvent donc produire le même ordre, sans aléatoire lié aux images ou à l'horloge système.

`rendering/shaders/gridTransitionShaders.ts` fournit les fonctions des trois effets au shader de composition existant. Rolling Cubes projette orthographiquement les deux faces adjacentes d'un cube par case, avec ombrage de relief et un quart de tour adouci (smoothstep) ; Mosaïque mélange les cases dans leur ordre déterministe ; Grid Morph déplace les UV des deux images en sens opposés avant mélange linéaire. L'enveloppe de déformation s'annule aux bords des cases et aux extrémités temporelles. Les UV sont bornées dans l'image, et les faces des cubes couvrent chaque case. Les branches terminales reprennent directement A ou B.

La composition transmet grille, graine repliée et intensité une fois à la préparation ; seul `progress` change pendant le passage. Elle conserve la propriété de ses matériaux et effets, sans nouvelle RTT ni maillage par case. Le routeur, les leases et les annulations restent ceux de T13. Les valeurs des uniformes utilisent les API du paquet officiel installé (`setArray2` pour le vec2 de grille ; vérifiée en 9.34.0, revérifiée en 8.56.2 le 18 décembre 2026).

Le pupitre propose sept passages. Pour les trois effets de grille, la touche contextuelle ouvre quatre réglages aux emplacements des commandes effet/durée : grille, amplitude ou relief, graine − et graine +. RETOUR EFFETS retrouve ces commandes. ANNULER TRANSITION reste visible sur les deux pages. Les touches masquées et leurs labels ne sont pas sélectionnables ; aucun réglage ne modifie une commande déjà capturée.

## Mise en place à T15 — effets complémentaires

Implémentation validée selon le [compte rendu T15](docs/validation/T15.md). `domain/direction/graphicTransitions.ts` définit les références pures : hash entier et décalage des bandes Glitch, échelles du Zoom, masque de luminance continu et pondération, calendrier et coordonnées de l'écran partagé. `rendering/shaders/graphicTransitionShaders.ts` les traduit en GLSL et réutilise le mélange linéaire existant. Le point d'entrée de composition distingue les quatre modes avant la branche des grilles ; aucun autre gestionnaire de ressources n'est introduit.

Glitch utilise huit phases et un déplacement horizontal borné avec enveloppe temporelle, sans gain de luminosité ni écran de flash. Zoom transforme les UV autour du centre, sans accès aux caméras. Le masque est un bruit de valeurs lissé calculé à la demande ; aucune texture de masque supplémentaire n'est allouée. Le split distribue la largeur entre A/B, ajuste chaque image complète avec une échelle identique sur X/Y et dessine des bandes noires explicites. Les samplers A/B partagés restent les seules entrées vidéo ; les branches 0/1 renvoient directement leurs images.

Le pupitre parcourt onze modes. Sa page de paramètres existante sert aussi au Glitch, au Zoom et au volet de luminance, avec libellés et raisons de désactivation adaptés : bandes/graine/amplitude, amplitude seule, détail/graine/douceur. L'écran partagé utilise uniquement la durée. Aucune nouvelle touche ni ressource GUI n'est nécessaire. L'acquisition des sources, les verrous, l'horloge, la présentation et le rollback restent ceux de T13/T14.

## Mise en place à T16 — aperçu et test hors direct

Implémentation validée selon le [compte rendu T16](docs/validation/T16.md). `PreviewController` possède les acquisitions d'aperçu, la préparation courante, son numéro de révision et une opération de test distincte ; il ne possède ni les flux ni les routes validées. Il observe uniquement les changements de sélection du registre. Le port `SharedSourcePort` est exposé par le gestionnaire existant : une caméra déjà diffusée est partagée, une caméra distincte ajoute au plus une captation active.

Lors d'un remplacement, le consommateur précédent est suspendu, sa texture reste conservée pour récupération et le candidat est préparé. Le moniteur indique la source réellement liée, puis la première présentation réussie libère l'ancien consommateur. Une erreur réactive l'ancien flux et conserve son image/ID. Une nouvelle sélection ou un arrêt annule immédiatement le candidat ; les révisions empêchent toute publication asynchrone périmée. Avec trois sources du direct, le remplacement peut conserver cinq textures de captation, dont quatre seulement rendues. Les sources du direct restent animées.

`PreviewViewPort` reçoit les images et la composition à présenter ; `createPreviewMonitor` possède le caisson, la surface 16:9, la texture vide initialisée et ses textes. Il emprunte les textures vidéo sans les détruire. Tous ses maillages sont exclus des flux. L'extension gauche du pupitre et ses trois boutons utilisent `previewPlacement` ; le caisson et son raccord consomment les clics comme le panneau principal. Les positions des commandes antérieures ne changent pas. La texture du statut est initialisée à la création, sans dépendre d'un premier rafraîchissement de l'interface.

Le test capture destination, réglages et plus petit écran cible. Il partage les sources A/B et réutilise `TransitionOperation` avec un adaptateur qui compose uniquement sur le moniteur ; sa validation ne modifie aucune route du direct. `createTransitionComposition` accepte désormais une liste minimale de surfaces pour servir aux écrans et au moniteur. Le cas Sans signal emprunte l'image réelle de l'écran de référence au renderer. Annuler ou terminer le test retrouve l'aperçu B. Sans cible, la prévisualisation reste possible et le test est refusé avant acquisition.

`RoutingDirector` reçoit un `PreviewCoordinator` optionnel : la diffusion attend sa suspension, puis rétablit l'aperçu de la dernière sélection après succès, annulation ou erreur. `changeQuality` applique la même politique et exclut les diffusions concurrentes ; le profil peut conserver les allocations de remplacement habituelles du socle, sans consommateur d'aperçu supplémentaire. Les caméras participant au test sont verrouillées via le directeur et l'éditeur existants. Le runtime détruit d'abord contrôleur et moniteur, puis panneau et routeur ; les abonnements et ressources de tests tardifs sont annulés.

Une affectation identique arrête seulement le test éventuel et conserve la lease d'aperçu existante, sans suspendre/recréer sa texture. `TransitionOperation.assertCanStart` vérifie notamment le drag avant toute suspension ; les participants du plan en attente sont déjà verrouillés jusqu'au règlement de la commande.

## Premier lot T17 — calcul et validation

`domain/cameras/travelPath.ts` possède la capture immuable des vues, la limite de trois points, la géométrie et son interpolation. Depuis le 14 décembre 2026, la position suit une spline Catmull-Rom centripète passant par les nœuds (départ, points, arrivée ; extrémités prolongées par réflexion), échantillonnée à 32 points par tronçon et bornée à `travelSpace`. Les segments droits sont d'abord validés (même refus qu'avant) ; chaque corde de la courbe est ensuite balayée contre les obstacles, et si seule la courbe touche, le trajet garde les segments droits (`straight`). La distance parcourue suit une seule progression smootherstep (`travelEase`) sur toute la longueur : vitesse et accélération nulles au départ et à l'arrivée, aucun arrêt aux points. La rotation suit le SLERP quaternion court ; FOV et clipping suivent la même progression. Les points consécutifs confondus ne créent pas de division par zéro ; un trajet réduit à une rotation reste possible. Les vues capturées sont retournées exactement aux bornes temporelles.

`travelCollision.ts` décrit les volumes sérialisables et l'intersection continue segment/boîte dilatée. L'enveloppe conservatrice est une sphère centrée sur l'origine optique, contenant le plan proche 16:9 pour le plus grand FOV et le plus grand clipping proche des deux vues, avec 25 cm de marge supplémentaire. Elle protège tout le mouvement, indépendamment de la cadence de rendu. Elle ne valide pas la visibilité permanente du sujet. Les boîtes alignées au monde des structures et du pupitre incliné peuvent refuser certains chemins pourtant libres près de leurs coins.

`domain/concert/travelObstacles.ts` déclare explicitement les enveloppes fixes à partir des configurations du concert et du pupitre : sol, plateau, toit, treillis, fond, estrade, escaliers, enceintes, barrière, écrans/supports, pupitre et moniteur. Les musiciens, instruments, public et projecteurs restent hors de cette détection. Un test d'intégration compare ces enveloppes avec les bornes mondiales des géométries natives concernées, sans découverte arbitraire de meshes dans le code de production. Modifier le décor impose de revoir ces volumes et ce test.

`captureTravelPlan` associe un chemin capturé à chaque étape du plan, dans son ordre effectif. Tous les chemins sont validés avant de retourner le plan, y compris ceux des étapes ultérieures. `RoutingDirector` l'appelle après la garde de drag et avant de suspendre l'aperçu ou d'acquérir les sources. Les réglages et les poses natifs ultérieurs ne peuvent pas retoucher la commande. Une source initiale Sans signal est refusée explicitement pour un trajet. Les erreurs de validation sont exposées sans modifier les routes ni l'aperçu.

Ce premier lot n'ajoute aucun propriétaire de RTT. Le catalogue du pupitre reste limité aux onze passages 2D ; un driver sans trajet continue de refuser ce mode. Les tests de calcul et de volumes ne prouvent pas la continuité des pixels. Le deuxième lot ci-dessous introduit la source temporaire ; la composition et la recette complète restent ouvertes à T17.

## Deuxième lot T17 — source temporaire

`createTravelCameraFeed` possède un rig et une `FreeCamera` sans entrées, hors registre 1…9, sous la même racine que les rigs de captation. Le constructeur ne prend jamais la place de la caméra d'observation. La pose, le FOV vertical et le clipping utilisent les mêmes contraintes métier, extraites dans `validateCameraView`, et la même hiérarchie native que les sources numérotées. Le flux réutilise `createCameraFeed`, ses exclusions, son ratio et sa programmation unique dans les RTT de scène. Son propriétaire libère flux, caméra, rig et attentes à l'arrêt ou en cas d'échec de construction.

`TravelFeed` et `TravelSourceLease` exposent `setPose` et `waitForFrame`. Cette attente exige un événement de dessin du renderer puis une fin d'image avec texture disponible ; un bind de RTT ou une vérification de disponibilité seule ne suffit pas. Annuler, changer la pose, rencontrer une erreur de shader ou arrêter la scène rejette les attentes et détache leurs observateurs. La modification de pose valide d'abord toutes les données, avant toute mutation native.

`FeedRouter` reste le propriétaire unique des ressources. Son pool accepte aussi la clé technique `temporary`, avec réservation exclusive par `retainTemporary` ; une deuxième réservation ne peut pas partager un point de vue mutable. Les consommateurs de trajet utilisent le contexte à cinq sources, qui interdit tout consommateur d'aperçu, même partagé ou suspendu. Les acquisitions et changements d'activité vérifient le budget avant mutation. Les anciennes sources du direct restent rendues ; la ressource temporaire est libérée à la fin de sa lease et une référence périmée ne peut plus déplacer une caméra ultérieure.

`createRoutingRenderer` fournit la factory temporaire au pool, avec la résolution courante et les dépendances de flux existantes. Aucun second pool ni RTT de composition n'est ajouté. Les tests métier couvrent cinq sources, conflits, erreurs, réservations abandonnées et rollback ; les tests NullEngine couvrent la hiérarchie, les exclusions et le nettoyage, sans preuve de pixels. La recette WebGL2 de source compare les extrémités au concert réel. Le troisième lot ci-dessous ajoute la composition et sa présentation ; les commandes et le test hors direct restent ouverts.

## Troisième lot T17 — composition et présentation séquentielles

`application/commands/createTravelPass` possède la session de trajet, ses attentes annulables, les textures initiales et une réservation de la source temporaire. Ses dépendances sont le port de sources partagé, une table de surfaces et un port de présentation ; elle ne dépend pas de BabylonJS. `createTravelComposition` traduit ces surfaces vers les matériaux natifs existants, sans shader ou RTT de composition supplémentaire. Le driver natif choisit explicitement cet adaptateur pour `virtual-travel` ; le compositeur 2D refuse ce mode.

`PreparedTransition.render` peut retourner une promesse. `FeedRouter` la transmet et `TransitionOperation` attend son règlement avant tout nouvel échantillon ou validation. Les effets 2D gardent leur rendu synchrone. Le trajet interdit les appels de rendu concurrents ou les progressions rétrogrades. Après une attente annulée, les gardes empêchent une publication tardive ; les observateurs de présentation sont libérés exactement une fois.

La session présente le point de départ, échantillonne le chemin capturé, attend le dessin de la pose et présente le cadrage temporaire final avant de basculer vers B. B est ensuite présenté avant que la caméra puisse être déplacée vers le départ de l'écran suivant. Pendant un délai, les surfaces futures conservent leurs images initiales. Un saut d'horloge franchissant plusieurs étapes les termine successivement et présente chacune de leurs extrémités ; aucune surface ne conserve la texture temporaire lors de sa réutilisation ailleurs.

La validation globale reste après la dernière présentation. Les sources initiales restent possédées et rendues jusque-là ; annulation ou erreur restaure toutes les cibles, y compris celles déjà passées sur B, avant destruction de la source temporaire. `FeedRouter` reste seul propriétaire du pool. La recette sur concert compare les pixels des RTT aux extrémités et le framebuffer principal avant/après le relais, en conservant les neuf caméras et l'observateur. Le quatrième lot ci-dessous ajoute les commandes, les points éditables et le test hors direct.

## Quatrième lot T17 — pupitre et test de trajet hors direct

`PreviewController` capture et valide le chemin du plus petit écran ciblé avant de modifier l'aperçu. Le plan en attente verrouille immédiatement ses participants, puis les révisions invalident annulation, sélection ou préparation périmée. Avant acquisition du trajet, la source d'aperçu simple est libérée. A est réservée comme source de trajet et B comme source de retour à l'aperçu ; elles utilisent le même pool que le direct. `createPreviewMonitor` reçoit une factory dédiée injectée par le renderer, qui adapte `createTravelComposition` à sa seule surface et à l'ID de référence, sans modifier les surfaces du direct.

La session vidéo libère la caméra temporaire avant de retirer le consommateur de trajet A. B reste alors détenue pour restauration et peut recevoir une lease d'aperçu sans recréation de sa RTT ; ce consommateur de retour est ensuite retiré. La même promotion intervient après une annulation ou erreur si B est prête et si la demande reste courante. Une préparation interrompue avant session est nettoyée, puis l'aperçu est repris seulement si la révision reste valide ; une diffusion, une qualité en cours ou un arrêt interdit cette reprise. Le budget reste de cinq captations pendant le trajet, puis quatre avec l'aperçu simple.

Le statut distingue la destination B du point de vue temporaire non numéroté. Les ports exposent explicitement la capacité du moniteur à tester le trajet ; un moniteur sans factory dédiée le refuse. Le contrôleur conserve la priorité du direct et de la qualité et ne modifie ni routes ni poses de captation ni observateur.

Le driver natif suit aussi la visibilité pendant les attentes asynchrones de dessin/présentation, indépendamment de `nextSample`. Son horloge retranche les intervalles masqués même si leurs deux événements surviennent entre deux lectures. Le suivi est initialisé au premier échantillon et possédé jusqu'à la destruction de la scène, qui retire son listener. Le `TransitionClock` métier reste indépendant du spectacle et conserve ses propres règles de suspension ; les temps fournis par le driver empêchent tout rattrapage à l'issue d'une attente d'image masquée.

Le catalogue du pupitre ajoute le trajet après les onze passages 2D, ce qui conserve leurs indices de shader. Le driver filtre sa capacité réelle sans doublon ; le compositeur 2D continue de refuser le trajet. Le changement de famille rétablit les durées par défaut 2 000/600 ms ; depuis T18, le pupitre mémorise l'ordre simultané/décalé choisi avant le trajet et le restaure au retour aux effets 2D, tandis que le domaine impose la séquence des trajets. Les points sont édités dans une page distincte : huit touches réutilisent l'espace des réglages, le texte d'état de transition est masqué sur leur quatrième rangée et les commandes d'aperçu restent accessibles. Les touches antérieures conservent leurs coordonnées.

La page propose trois points au maximum, sélection du point et de l'axe, ajout/suppression et déplacement de 0,5 m borné par les contraintes des caméras. Le premier ajout utilise le milieu de A/B de référence ; les suivants copient le dernier point. Ces commandes modifient les réglages suivants, sans retoucher un plan déjà capturé, les rigs ou le direct. Les libellés annoncent le mode effectif séquentiel avant diffusion. Le guide et l'aide décrivent les limites des volumes, les occultations possibles et l'usage du moniteur avant diffusion.

## T18 — commandes de séquence multiécran

`domain/direction/screenSequence` possède six permutations immuables et leur parcours cyclique. `DirectorPanel` expose une page SÉQUENCE distincte des effets et des points de trajet ; elle modifie uniquement les réglages de la prochaine commande. Les coordonnées des touches précédentes restent stables ; seul le titre est réduit pour placer l'accès SÉQUENCE. Le pupitre compte 53 touches, dont les groupes masqués selon la page.

`application/presentation/sequencePanelModel` réutilise `planTransition` pour afficher l'ordre filtré et le total ; il ne recalcule pas une deuxième règle de calendrier. Les écrans non ciblés ou déjà sur B ne consomment ni étape ni délai. Pour n étapes, le total décalé vaut n × durée + (n − 1) × délai ; le simultané vaut une durée. Le délai est borné à 0…1 000 ms par pas de 100 ms. Le mode effectif apparaît dans le libellé préparé ; pendant le passage, la progression par écran provient du plan capturé, indépendamment des réglages suivants.

Les coupes décalées de durée totale positive passent par la même transaction de transition que les effets 2D : le driver annonce aussi `cut`, les shaders n'échantillonnent que les extrémités 0/1 et conservent les sources A vivantes avec B, au plus quatre captations. Une coupe instantanée conserve le chemin du socle et son budget de trois captations. Aucun pool ni RTT de composition supplémentaire n'est créé. Les routes ne sont validées qu'après la dernière présentation ; toutes les images initiales restent restaurables après une première étape terminée. Le trajet réutilise sa seule caméra temporaire, impose la succession et garde son plafond de cinq sources. L'aperçu hors direct reste un test de la seule référence, sans chorégraphie multiécran.

## Mise en place à T19

`domain/projection/projectionFraming` possède le cadrage orbital, ses limites et la vue générale calculée à partir de l'enveloppe du plateau et des trois écrans. Il produit une pose `TravelPose` sans roulis et valide le chemin réel (arc compris) avec `segmentHitsBox`, extrait de la collision des trajets sans en changer les bornes historiques. `projectionSession` est un réducteur pur à révisions : les résultats périmés sont ignorés, une seule préparation est admise, et la destination précédente est conservée pendant un remplacement tant qu'elle présente des images en direct. `receiverPairing` fixe la politique du récepteur unique ; `projectionCapabilities` traduit les capacités rapportées par les adaptateurs, sans détection supposée.

`domain/rendering/projectionBudget` ajoute la passe générale aux plafonds historiques (4/5/6), sépare les compteurs, déclare les profils de sortie et valide le graphe captations → écrans → projection → aperçu/destination. `application/ports/projection` définit `GeneralViewPort`, `DestinationPort`, `DisplayPort`, `ReceiverPort` et `ProjectionClock`. `application/commands/projectionController` possède la session, les leases d'aperçu et de destination et les demandes ; il ne reçoit ni routes ni `FeedRouter`. Il est assemblé à T20 dans le runtime BabylonJS.

## Mise en place à T20

`infrastructure/babylon/rendering/createGeneralView` possède la caméra `projection-camera` (hors registre, sans rig, sans entrée, couche 1) et une seule RTT créée au premier consommateur. Ses leases (`projection-preview`, `projection-destination-<révision>`) partagent cette image ; la dernière libérée supprime la RTT. La liste de rendu utilise `isProjectable` (`concert` + `video-surface`) ; `createCameraFeed` reçoit la règle d'inclusion en paramètre, `isFilmable` restant celle des captations. À chaque image, `onBeforeRenderTargetsRenderObservable` replace la RTT générale à la fin de `scene.customRenderTargets`, que BabylonJS dessine dans l'ordre du tableau (constaté en 9.34.0, même boucle en 8.56.2) : captations et effets d'abord, sortie générale ensuite.

`ui/createProjectionPreview` est un panneau de régie (couche 2, `preview-surface`/`panel`) placé à gauche du moniteur T16. Il affiche directement la RTT générale lorsque `ProjectionController.snapshot().previewReady` est vrai. Le bouton `projection-preview` du pupitre ouvre ou ferme l'aperçu par `ProjectionPanelActions`, sans accès aux routes. `infrastructure/browser/projection/createProjectionClock` fournit l'horloge du contrôleur. Aucune destination n'est encore enregistrée.

## Mise en place à T21

`domain/projection/projectionMotion` est l'intégrateur pur du cadrage. Il compare un cadrage courant à un cadrage cible et produit une réponse amortie, avec vitesse et accélération bornées. Il intègre en sous-pas fixes de 1/120 s et plafonne chaque image à 0,1 s. Il gère aussi un chemin scripté pour les retours validés. Chaque pas passe par `checkFramingPath`. `domain/projection/projectionCommands` définit les douze commandes discrètes et leurs pas ; le pupitre et les boutons HTML s'en servent tous deux.

`ProjectionController` possède ce mouvement. `nudge` modifie la cible ; `beginGesture`, `endGesture` et `cancelGesture` gèrent Échap ; `interrupt` arrête net ; `tick(now)` est appelé par `onBeforeRenderObservable` avec l'horloge monotone. Seule la vue générale reçoit les poses. `infrastructure/babylon/interaction/attachProjectionControls` s'enregistre en tête de `onPrePointerObservable` et marque `skipOnPointerObservable`. Le picking du pupitre, la sélection de caméra et les entrées de l'observateur (y compris la molette, qui passe par le même observable) ignorent donc les gestes sur l'aperçu. Un écouteur `wheel` en phase de capture empêche le défilement de la page au-dessus de l'aperçu. `infrastructure/browser/projection/attachProjectionButtons` relie les boutons natifs du panneau HTML. La page PROJECTION du pupitre partage l'emplacement d'onglet de SÉQUENCE ; les deux ne sont jamais visibles ensemble.

## Mise en place à T22

Pont de présentation : `GeneralView.readFrames(listener, fps)` installe, tant qu'au moins un lecteur existe, un observateur `onAfterRenderObservable`. Il lit la RTT générale avec `readPixels` dans un tampon réutilisé, au plus à la cadence demandée, et partage cette copie unique entre les lecteurs. `counters()` rapporte `copies` et `presentationDraws`, et `presentationStats()` les durées de copie. `registerView` de BabylonJS n'est pas utilisé : il rejouerait toute la boucle de rendu par vue.

`infrastructure/browser/projection/createDisplayPort` adapte Window Management (`getScreenDetails`, permission `window-management`, `screenschange`), et `createWindowDestination` implémente `DestinationPort` pour `external-screen` et `local-window`. La fenêtre, ouverte avec `window.open('', …)` au geste PROJETER, contient un canvas 2D, un message et le bouton de plein écran. Elle possède ses écouteurs et les retire à la fermeture. `application/commands/projectionOutputs` choisit la sortie et pilote `ProjectionController.project` et `stop`. `ProjectionController.project` appelle `port.open` de façon synchrone avant toute attente, pour rester dans l'activation utilisateur. `showsGeneralImage` affiche l'image publique dans l'aperçu de la régie pendant la projection. Le contrôleur reste sans accès aux routes ; le runtime détruit les fenêtres par `projection.dispose()`.

## Mise en place à T23

Le mode récepteur se compose de quatre parties, chacune avec son propriétaire :

- **Domaine.** `projection/receiverProtocol` fixe le vocabulaire relayé et sa validation, les adresses et le code transmis dans le fragment. `projection/receiverView` est le réducteur de la page réceptrice, avec des reconnexions explicites et bornées. `projection/qrCode` encode l'adresse. `receiverPairing.expirePairing` complète la politique de T19.
- **Application.** `ports/receiver` définit `SignalingPort`, `SignalingSession`, `PeerLink` et `PeerFactory`, sans type DOM. `commands/receiverDestination` implémente `DestinationPort` pour `receiver` et `ReceiverLinkActions` (AUTORISER, REFUSER, NOUVEAU CODE). Sa session possède le canal de signalisation, l'appairage, les minuteries d'expiration, de compte à rebours et de reconnexion, ainsi que le pair WebRTC ; `close` libère le tout une seule fois. Le contrôleur de projection est inchangé : il attend `paired`, puis la première image présentée.
- **Infrastructure.** `network/projection/createSignalingClient` (côté régie, sur `127.0.0.1`) envoie les messages un par un, pour qu'une description précède toujours ses candidats ; une erreur de flux est traitée comme une perte, sans reconnexion silencieuse. `createPeerSender` produit l'image : copie partagée `readFrames`, canvas dédié, `captureStream(0)` et `requestFrame`, puis `RTCPeerConnection` sans serveur ICE, avec la résolution maintenue. `createReceiverConnection` est le côté appareil. `createReceiverMode` assemble le tout et n'est proposé que si le navigateur sait capturer un canvas et utiliser WebRTC. `browser/projection/attachReceiverPairing` est le complément HTML : QR en SVG, adresse, code et compte à rebours.
- **Service et page réceptrice.** `server/receiver/relay` est le relais pur : une session de régie, au plus quatre appareils, files d'attente et débit bornés. `createReceiverServer` y ajoute HTTP, les flux `text/event-stream`, les fichiers statiques sous une politique de sécurité stricte, et réserve les points de régie au bouclage local. `start.ts` est le point d'entrée en ligne de commande. `src/receiver/` est construit par `vite.receiver.config.ts` et ne contient ni scène BabylonJS ni code de régie.

Pupitre : deux touches, `projection-receiver` (AUTORISER / NOUVEAU CODE) et `projection-reject` (REFUSER), sous PROJETER. Elles ne sont visibles qu'avec la sortie APPAREIL RÉSEAU ou une session ouverte. L'enveloppe d'obstacle de l'aperçu de projection est abaissée à −3,85 m dans le repère du pupitre pour contenir ces touches. Le runtime reçoit `receiverService` en option (`VITE_RECEIVER_SERVICE`, par défaut `http://127.0.0.1:8787`). Aucune requête n'est envoyée au service avant PROJETER.

## Mise en place à T24

- **Domaine.** `projection/projectionRecovery` décrit les pauses de l'image générale (`gpu`, `hidden`, `profile`), leurs messages et la politique de changement de profil (`planProfileChange` : inchangé, immédiat, reconstruction avec profil précédent, ou refus). `rendering/projectionMeasures` accumule les durées et les compteurs du cycle, et calcule une cadence sur fenêtre glissante. `receiverProtocol` et `receiverView` ajoutent `paused` et `resumed`.
- **Application.** `GeneralViewPort` gagne `reconfigure(profile, signal)`, qui reconstruit la passe et rétablit le profil précédent en cas d'échec, et `nextImage(signal)`. `DestinationHandle` gagne `pause` et `resume`, optionnels. `ProjectionController` possède les pauses (`pauseSource`, `resumeSource`), la reprise sur image valide, `setProfile` et `measurements()`. Il distingue l'interruption signalée par la destination de la pause de l'image : la projection ne reprend que lorsque les deux sont levées. `ReceiverDestination` transmet la pause au seul appareil autorisé.
- **Infrastructure.** `createGeneralView` libère l'ancienne RTT avant de créer la nouvelle (jamais deux passes), suit `allocations()` et `copiesPerSecond`. La texture d'un bail suit la reconstruction. `createWindowDestination` affiche « Projection interrompue » pendant une pause, `createPeerSender` dimensionne le canvas de capture sur l'image reçue et lit `encoding()`. Le runtime relie `engine.onContextLostObservable` et `onContextRestoredObservable`, ainsi que `visibilitychange`, aux pauses, et les retire au `dispose`. Il expose `onDiagnostics` (mesures en lecture seule). `attachProjectionButtons` relie le bouton **Profil** du panneau HTML.
- **Page réceptrice.** La phase `paused` masque la vidéo et explique l'interruption ; elle revient en lecture sans nouvel appairage.

## Spirale aérienne (30 novembre 2026)

`domain/cameras/spiralShot` calcule le mouvement (`spiralPose`) et le valide contre les obstacles (`createSpiralPath`, qui produit un `TravelPath` de nature `spiral`). `isTravelMode` et `durationRange` (`transitionDefinition`) remplacent les tests répétés sur `virtual-travel`. `createTravelPass` regroupe les écrans en étapes : une par écran pour le trajet, une seule pour toutes les cibles de la spirale. Aucun nouveau propriétaire de ressource ni changement de plafond. Voir la [décision 0008](docs/decisions/0008-spirale-aerienne.md).

## Retrait des tableaux latéraux (30 novembre 2026)

À la demande de l'utilisateur, l'application n'affiche plus le moniteur hors direct (T16) ni l'aperçu de projection (T20). `RuntimeOptions.sideBoards`, faux par défaut, désactive leurs groupes, les touches `sideBoardButtons` et leurs volumes d'obstacles. Le code et ses contrats restent couverts par les tests ; la fixture `projection.ts` active l'option pour exercer les commandes du pupitre.

## Mouvements de caméra enregistrés (30 novembre 2026)

`domain/cameras/cameraMovement` construit, valide, sérialise et rejoue un mouvement (poses et FOV) dans le cap de la caméra choisie. `application/commands/cameraRecorder` propose l'enregistrement à chaque appui sur DÉPLACER ou ORIENTER (`CameraEditor.subscribeTool`), écoute le registre, écarte les gestes annulés et rejoue par `tick`. Une caméra rejouée est verrouillée en édition ; un passage qui la verrouille arrête le mouvement. `infrastructure/browser/movements/attachMovementList` porte la question, la galerie et le stockage local versionné.

Révision du 16 décembre 2026 : la liste dépliante devient la galerie `dialog#movement-gallery`, ouverte par `#movement-gallery-open` (sous `#camera-preview-open`, compteur ou REC, masqué sans mouvement). Chaque carte `li.movement-card` garde les commandes `data-movement-command`. `movementPreviewViews` (pur, `cameraMovement`) donne 12 vues de la relecture depuis la vue de départ enregistrée ; `movementPreviewCycle` et `movementPreviewFrame` règlent la boucle (durée bornée à 2–5 s). `createCameraShots.captureViews` les capture avec une `FreeCamera` temporaire du calque concert, réutilisant le chemin des captures fixes (JPEG 256 px) puis la libère. `attachDraggablePanel` accepte une poignée (`handle`) : la galerie se déplace par sa barre de titre (clé `virtual-concert-movement-gallery`), sa liste défilante restant utilisable. Elle hérite des dimensions de `.transition-gallery` ; `movementCardSize(n)` (pur, exporté par `attachMovementList`) donne `data-size` à la grille (`large` jusqu'à 2 mouvements, `medium` pour 3, `small` au-delà) et le CSS en déduit la largeur minimale des cartes (180, 120 puis 92 px comme `.effect-grid`). La galerie demande les images seulement ouverte, une carte à la fois, et les garde en cache par nom, caméra, durée et nombre d'échantillons ; un intervalle de 100 ms anime les vignettes tant qu'elle est ouverte.

Cadre de la caméra sélectionnée (16 décembre 2026) : `CameraRegistry.pick(id)` sélectionne une autre caméra en affichant ses aides, ou bascule `aidsVisible` si elle l'est déjà. `attachCameraControls` l'appelle pour un clic sur un boîtier ou un label ; le pupitre et la galerie continuent d'appeler `select`.

## Image projetée : caméras de captation (14 décembre 2026)

`domain/projection/projectionSource` définit la source projetée (`general` ou `camera` 2…18 ; C1 refusée par `cameraSource` et `isProjectableCamera`), ses clés, libellés, le refus de cadrage et `cameraProjectionPose`, qui copie position, rotation, FOV et plans d'une `CameraDefinition`. `ProjectionController.setSource` change la source à tout moment, y compris en projection, sans nouveau bail ni nouvelle destination ; les caméras viennent du `CameraRegistry` (option `cameras`, lecture seule par `camera(id)`). À chaque `tick`, une source caméra est suivie : la pose n'est transmise à `GeneralViewPort.setPose` que si elle a changé ; une caméra disparue rend la vue générale avec une notice. Même caméra de projection et même RTT terminale : aucun propriétaire de ressource ni plafond nouveau. Le runtime ajoute « Cn est projetée. » aux refus de suppression du catalogue.

`application/presentation/projectionMenuModel` construit les commandes de projection du clic droit sur un boîtier (`projectCameraItem` : projeter, coupe directe, déjà projetée, rien pour C1 ; `stopProjectionItem`). Elles sont intégrées au menu de scène décrit ci-dessous ; « Projeter » appelle `setSource` puis, sans projection, `ProjectionOutputs.toggle` dans le même clic.

## Enregistrement de la projection (15 décembre 2026)

`domain/projection/projectionRecording` est pur : nom de fichier daté, format préféré (`chooseRecordingType` : WebM VP9, VP8, WebM, puis MP4), durée maximale de 30 min, libellés courts et visibilité du cadre. `infrastructure/browser/projection/createProjectionRecorder` lit les images de `GeneralView.readFrames` (la même copie que la fenêtre publique), les retourne dans un canvas à la taille du profil, le capture (`captureStream(0)` + `requestFrame`, sinon cadence fixe) et l'encode avec `MediaRecorder`. À l'arrêt, le `Blob` est téléchargé et gardé en URL objet pour la relecture ; la prise suivante libère la précédente. `attachProjectionRecorder` porte le cadre `#projection-recorder` (déplacé par `attachDraggablePanel`, clé `virtual-concert-projection-recorder`), l'arrêt automatique à la fin de la projection et le lecteur `#recording-player`. Aucune passe de rendu, cible ou route nouvelle.

## Curseurs FOV et ZOOM du pupitre (15 décembre 2026)

`domain/direction/panelSlider` est pur : plages (`fov-slider` 20°–90°, `projection-zoom` sur les bornes FOV de la projection, inversé), piste dessinée de 36 % à 94 % de la face, conversions entre position, fraction et valeur entière. `panelLayout` place `fov-slider` sur toute la dernière ligne de la grille d'édition, sous AIDES et PAUSE, et `projection-zoom` sur toute la dernière ligne de la page PROJECTION, sous les quatre touches CIBLE ; ZOOM − / ZOOM + restent des commandes clavier. Le modèle du pupitre donne `slider` (position du curseur) ; `createDirectorPanel` le dessine (`panelLabel`) et expose `sliderAt(id, rayon)`, qui coupe le plan de la face dans le repère de la touche, y compris au-delà de ses bords pendant un glisser. `attachPanelPicking` suit le pointeur de l'appui au relâchement et appelle `DirectorPanel.slide`, qui passe par `CameraEditor.setFov` ou `ProjectionController.zoomTo` (but de FOV absolu, suivi amorti ; `goalFovDegrees` dans l'instantané).

Révision du 16 décembre 2026 : les touches ORBITE et PLUS HAUT/BAS quittent `panelLayout` (`panelFramingCommands` liste les commandes de cadrage restées sur le pupitre) ; les commandes de `projectionCommands` restent disponibles au clavier. `ProjectionController.orbitTo` (azimut absolu, chemin court par `shortestAzimuthDelta`) et `elevateTo` (élévation bornée) passent par `nudge`, comme `zoomTo` ; l'instantané donne `goalAzimuthDegrees` et `goalElevationDegrees`. `application/presentation/framingSlidersModel` (pur) dit si le cercle est visible (`projectionActive`), actif (`framingRefusal`) et donne plages et valeurs. `infrastructure/browser/projection/attachFramingSliders` relie `#projection-framing` (deux `input type=range` natifs, le vertical par `writing-mode`) au contrôleur et le rend déplaçable par `attachDraggablePanel` (clé `virtual-concert-projection-framing`) ; il ne réécrit pas un curseur ORBITE déjà à la même place (−180° = 180°).

## Aperçu caméra et navigation façon Blender (16 décembre 2026)

`domain/cameras/viewNavigation` est pur : choix du geste selon la touche (`navigationFor` : rien = orbite, Maj = panoramique, Ctrl = travelling), axes d'une caméra depuis son quaternion, pivot devant la caméra (`pivotDistance`, `orbitPivot`) et poses candidates (`orbitPose`, `panPose`, `travellingPose`, `wheelPose`), toujours calculées depuis la pose du début du geste. `domain/rendering/previewSurface` place un plan dans le repère de l'observateur sous un rectangle d'écran. `CameraEditor.beginNavigation` ouvre la même transaction qu'un gizmo sans outil actif (`preview`, `finish`, `cancel`, verrou de passage). `application/presentation/cameraPreviewModel` donne titre, pastille d'antenne, Diffuser (raison du pupitre) et Projeter (`projectCameraItem`). `infrastructure/babylon/ui/createCameraPreview` possède un `createCameraFeed` 960 × 540 dont la caméra active suit la sélection, retiré de `customRenderTargets` quand la fenêtre est fermée, et un plan enfant de l'observateur (groupe de rendu 2, au-dessus du pupitre, catégorie non filmable). `infrastructure/browser/preview/attachCameraPreview` gère la fenêtre HTML (zone vidéo transparente, déplaçable par `attachDraggablePanel`), les gestes pointeur/molette et expose `data-position` pour les tests.

## Régie complète et décors réunis (17 décembre 2026)

La branche `integration-regie-decors` fusionne `hippolyte_branch_virtual_cam` et `aya-scene-et-decore`. Les modèles d'écran sont ceux de `packages/stage-kit` : `screenDefinition` y porte `screenLimits` (6 écrans, numéros 1 à 99) et `ScreenDefinition.id` entier ; `createScreens` y porte `ScreenSurface` et `screenName`. `src/domain/screens/screenDefinition.ts` et `src/infrastructure/babylon/models/screens/createScreens.ts` réexportent la bibliothèque ; `domain/direction/screenRouting` réexporte `screenLimits`. Écrans du décor (décision 0010, « tous indépendants ») : `domain/concert/decorScreens.decorScreenSlots` numérote les écrans vidéo du décor ; `rendering/createDecorVideoOutputs` prête aux écrans 1 à 3 le matériau de l'écran de la régie de même numéro et expose `channels()` (numéro et maillage) ; `engine/attachDecorScreens` aligne le pupitre sur le décor après chaque `replaceSource` (retrait/retour des écrans 1 à 3 de la régie dans `createRoutingRenderer` et `RoutingDirector`, renommage « Écran n », adoption des écrans 4 à 6 par `attachAddedScreens.adoptAs`, image de départ par `prime`). `addedScreenMark` ignore toujours les surfaces `theme: 'decors'` : seule cette liaison les adopte, donc aucun matériau n'est écrit deux fois. `domain/concert/physicalScreens` décrit le volet « Écrans du décor » avec la même numérotation.

## Écrans ajoutés par un autre code (16 décembre 2026)

Le nombre d'écrans n'est plus figé à trois. `domain/direction/screenRouting` : `ScreenId` est un entier (1 à 99), une table de routage liste exactement les écrans présents (`routedScreens`, `withScreen`, `withoutScreen`, 6 écrans au plus via `screenLimits`), `planRouting` refuse un écran absent. `screenSequence` produit les ordres pour n'importe quel ensemble (`screenOrderPresetsFor` : rotations croissantes puis décroissantes, identiques aux six permutations historiques pour 1, 2, 3) et complète un ordre enregistré (`screenOrderFor`), utilisé par `planTransition`. `sourceBudget` accepte le nombre d'écrans (`sourceLimitsFor`). `domain/screens/addedScreen` lit la marque (`addedScreenMark`), choisit le numéro (`nextScreenId`) et le nom de touche (`screenKeyName`). `panelLayout.screenKeys` / `panelButtonsFor` placent les touches ÉCRANS CIBLES.

`FeedRouter.addScreen` / `removeScreen` et `RoutingDirector.addScreen` / `removeScreen` (avec `screens` dans l'instantané) suivent les écrans ; une transaction ne touche que les écrans encore présents. `createRoutingRenderer` tient une liste vivante de surfaces partagée avec les compositions 2D et de trajet (lues à chaque passage) et expose `addScreen` / `removeScreen` / `screens`. `models/screens/adoptScreenSurface` pose le matériau vidéo sur le maillage d'un autre code. `engine/attachAddedScreens` observe `scene.onNewMeshAddedObservable` (notification différée par BabylonJS) puis vérifie la marque à chaque image pendant 300 images, branche l'écran (moteur, directeur, annonce), lui donne l'image du premier écran à l'antenne quand la régie est libre et le retire sur `onDisposeObservable`. `createDirectorPanel` reconstruit les touches d'écran quand l'ensemble change (groupe de rendu recopié du boîtier pour le mode superposé). Les flux de captation excluent déjà toute `video-surface` et la vue générale l'inclut : rien à changer côté rendu.

## Pupitre superposé à la vue (14 décembre 2026)

`domain/direction/panelOverlay` est pur : place du pupitre en coordonnées normalisées de la vue, bornage pour qu'il reste visible (`clampOverlay`), glisser en pixels (`moveOverlay`) et transformation dans l'espace de l'observateur (`overlayTransform` : distance 2 m, 41 % de la hauteur de vue). `infrastructure/babylon/interaction/attachPanelOverlay`, utilisé quand l'application n'a pas de tableaux latéraux, rattache la racine du pupitre à l'observateur, le dessine dans le groupe de rendu 1 (jamais masqué), rend ses matériaux indépendants de l'éclairage, l'ouvre et le ferme avec `#director-panel-open` (fermé au lancement ; ouvert si la page n'a pas ce bouton) et le déplace par son boîtier. Il est attaché avant `attachPanelPicking`, qui ignore les appuis qu'il prend. La place est gardée dans `localStorage`. L'obstacle « pupitre » des trajets et la réserve de sol du public (`layoutAudience`, option `panelReserved`) n'existent plus qu'avec les tableaux latéraux, où le pupitre reste posé dans le concert.

`infrastructure/browser/attachHelpDismiss` ferme l'aide ouverte au premier appui hors de `#help-text` : écoute en capture sur la fenêtre, appui, relâchement et clic consommés, pour que ce clic n'atteigne ni la scène, ni le pupitre, ni un bouton.

## Caméras ajoutées et menu de scène (14 décembre 2026)

`domain/cameras/cameraDefinition` borne les identifiants à 1…18 (`defaultCameraCount` = 9, `maxCameraCount` = 18, `isDefaultCamera`). `domain/cameras/cameraPlacement` est pur : `placementPosition` calcule la position d'ajout depuis le rayon de l'observateur et le point/normale touchés (normale tournée vers l'observateur, décalage 1,5 m, 12 m dans le vide, bornage à `cameraSpace`) ; `addedCamera` donne la définition neutre (rotation identité, FOV 50°). `CameraRegistry` reste propriétaire des caméras : `addCamera` (plus petit numéro libre 1…18, préréglage enregistré pour RÉINITIALISER, sélection), `removeCamera` (toute caméra sauf la dernière ; une caméra sélectionnée rend d'abord la sélection au plus petit autre numéro), `has`, `nextFreeId` ; les commandes sur un identifiant absent sont refusées et le bouton de grille d'une caméra absente est grisé.

`application/commands/cameraCatalog` applique les règles d'usage avant le registre : refus de la dernière caméra, d'une caméra à l'antenne (routes du `RoutingDirector`) ou occupée (passage en attente, verrou, enregistreur, glisser de l'éditeur, fournis par le runtime) ; après suppression, `DirectorPanel.forgetCamera` oublie l'effet attaché. Les ressources vidéo ne demandent rien de plus : une caméra sans route ni bail n'a pas de flux dans le `FeedRouter`.

`createCaptureCameras` crée et libère les rigs au fil des instantanés du registre (boîtier, label, matériau et texture propres à chaque caméra ; la map `rigs` reste partagée avec le rendu). `cameraLabel` dessine « C1 »…« C99 ».

`application/presentation/sceneMenuModel` compose le menu de scène, sans titre : pour chaque caméra visée, sa projection puis sa suppression (grisée si refusée, raison en infobulle), ajout ici, arrêt de la projection. `infrastructure/babylon/interaction/attachSceneContextMenu` distingue un clic droit d'un glisser, fait un `multiPick` depuis l'observateur, traverse les aides de caméra (`scenePointingOf`), s'arrête sur le pupitre et affiche un menu HTML natif. Ses comptes rendus passent par `DirectorPanel.announce`, affichés dans le message de régie jusqu'à la commande suivante.

## Galerie des effets de transition (29 novembre 2026)

`infrastructure/browser/transitions/attachTransitionGallery` remplace la page TRANSITIONS du pupitre 3D par une galerie HTML non modale, ouverte par `#transition-gallery-open`. Son état ouvert est la page de transition de `DirectorPanel`, qui reste la seule source des règles (durées, ordre, refus). `domain/direction/transitionCatalog` donne la famille (Essentiels, Grilles, Graphiques, Trajet) et la phrase d'explication de chaque effet. Les vignettes sont des animations CSS, sans passe de scène ; `setShots` y place deux images fixes réelles (A : source du premier écran coché, B : caméra sélectionnée) produites par `createCameraShots`. `prefers-reduced-motion` montre A et B côte à côte. `DirectorPanel.cameraEffects` garde un effet par caméra (aucun par défaut : coupe directe) ; un second clic sur la carte choisie l'enlève, et `forgetCamera` l'oublie à la suppression de la caméra.
