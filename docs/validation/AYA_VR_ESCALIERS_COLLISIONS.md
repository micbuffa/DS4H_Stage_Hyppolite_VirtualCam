# Marches, plateau et collisions de téléportation — 14 décembre 2026

## Retour matériel et périmètre

Dans la transcription fournie par Aya, M. Buffa constate que le joystick permet de viser le sol et de s’y téléporter, mais pas de monter sur les marches ou le plateau. L’utilisateur peut arriver sous la scène. L’identification d’un décor à la gâchette laisse aussi croire à des opérations d’édition qui ne sont pas présentes en VR.

La correction vise l’atelier publié depuis le fork Hyppolite. Elle ne modifie pas le contrôleur XR du dépôt WAM JAM Party et n’ajoute pas un éditeur complet aux manettes.

## Changements

- Faces supérieures du plateau, de la passerelle, de l’estrade, des escaliers et du tapis comme destinations ; silhouettes circulaires et en éventail préservées.
- Surfaces des escaliers ajoutés suivant leurs positions, rotations et échelles ; départ d’un nouvel escalier sur le sol.
- Accès central dégagé des caissons ; ouverture dans les barrières ; escalier de la passerelle à son extrémité.
- Obstacles solides enregistrés auprès de BabylonJS, contrôle d’un volume libre à l’arrivée et refus des destinations sous un volume ou à l’intérieur d’un objet.
- Indicateur rouge en cas d’arrivée occupée ; recul instantané natif désactivé ; rotation et visée suivie du relâchement conservées.
- Joints décoratifs du plancher exclus des obstacles : leur faible relief ne doit pas interdire une arrivée sur le plateau.
- Panneau explicite : la gâchette identifie un objet ; ajout, suppression et transformation se font au retour dans l’atelier de bureau.

## Vérifications exécutées

Environnement : Windows, Node 24, BabylonJS 9.34.0 ; navigateur Chrome avec WebGL/SwiftShader et IWER 2.9.2, profil Meta Quest 3 simulé. Le matériel Meta Quest n’est pas utilisé par ces tests.

- TypeScript et ESLint réussis.
- Suite Vitest complète : **269 tests, 36 fichiers**, réussis. Les nouvelles vérifications portent sur les six formes de plateau, les quatre marches, les transformations et suppressions d’escaliers, les arrivées occupées, la géométrie des joints et un vrai mouvement de caméra arrêté contre un écran par le coordinateur de collisions BabylonJS.
- Recette IWER du joystick réussie : viser chaque marche, relâcher le joystick et vérifier la position du casque ; monter sur le plateau, vérifier la hauteur des pieds et refuser une destination occupée. La mesure de hauteur du test est prélevée pendant le callback XR pour respecter la durée de validité de `XRFrame`.
- Les trois recettes VR précédentes sont réussies : absence de casque, autorisation refusée, deux yeux, sélection, rendu continu, retour spatial et deux cycles sans perte du document.
- Build Vite et préparation de `docs/site` réussis ; le bundle de l’atelier contient la protection de téléportation et ne contient ni `__vrTest` ni IWER.

Traces locales : `test-results/vr-stairs-final-complete` (dont `sur-le-plateau-vr.png`) et `test-results/vr-navigation-regression`. Ces captures sont produites en émulation et ne sont pas des photos d’un casque.

Régression des gestes de bureau : deux tests réussis, couvrant modification, duplication, sauvegarde/restauration après rechargement et vrai déplacement avec le gizmo suivi d’Échap (`test-results/vr-navigation-desktop`). La branche comprend les fichiers compilés de cette correction pour Pages ; vérifier la réussite du workflow du commit publié avant le nouvel essai casque.

## Recette à refaire avec Aya et M. Buffa

Ouvrir https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/ dans Meta Quest Browser après le déploiement de cette correction et recharger l’onglet. Entrer en VR, viser les quatre marches puis une zone dégagée du plateau ; vérifier que le cercle s’y place et que le relâchement amène à la bonne hauteur. Essayer aussi le bord de scène, une arrivée occupée et un escalier ajouté puis redimensionné. Vérifier la lisibilité du panneau et la fluidité.

Les contrôles concernent les déplacements virtuels. Ils ne peuvent pas empêcher le mouvement physique dans la pièce ; la marche avec gravité et les opérations complètes d’édition en VR restent distinctes. Les performances et le confort de cette correction restent à valider sur matériel réel.
