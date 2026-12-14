# Surfaces de téléportation et accès au concert

Le retour matériel fourni par Aya et M. Buffa montre que l’entrée XR fonctionne mais que seul le sol est téléportable. Les marches et le plateau ne sont pas enregistrés ; une arrivée sous la scène reste possible. L’escalier rectangulaire est aussi encombré par les caissons de basses et les escaliers ajoutés commencent à Y=1,5 m.

Les factories de la bibliothèque partagée marquent explicitement les surfaces praticables et les volumes solides. Ces métadonnées de rendu ne modifient pas les JSON. L’optimisation conserve les surfaces praticables séparées et transmet le rôle des obstacles aux maillages fusionnés. Les petits détails solides gardent leur optimisation par matériau.

L’adaptateur XR possède un registre des obstacles et des maillages auxiliaires limités aux faces supérieures. Ces derniers sont invisibles, exclus du picking de sélection et parentés à leur géométrie source ; déplacer, tourner ou redimensionner un escalier met donc à jour ses destinations. Ajouter ou supprimer un objet synchronise les listes publiques BabylonJS `addFloorMesh`, `removeFloorMesh`, `addBlockerMesh` et `removeBlockerMesh`. Chaque ressource auxiliaire est retirée au démontage.

Une règle pure refuse les normales trop inclinées et interroge un adaptateur de dégagement autour du point d’arrivée. La hauteur du casque est conservée ; un rayon vertical prolongé vérifie aussi qu’un point ne se trouve pas déjà dans un volume haut. Le cercle devient rouge et `skipNextTeleportation` empêche une arrivée occupée. Le recul instantané natif est désactivé : il ignore ces contrôles et conserve l’ancienne altitude. La rotation et la visée suivie du relâchement restent actives.

Les escaliers intégrés des scènes rectangulaires sont déplacés au centre, hors des caissons, avec une ouverture de barrière en face. Ceux de la passerelle sont placés à son extrémité. Un escalier ajouté part du sol. Les normales de la plateforme en éventail sont corrigées pour identifier réellement son dessus.

Cette étape protège les déplacements virtuels par téléportation. Elle n’arrête pas un déplacement physique de l’utilisateur dans sa pièce et ne constitue pas un moteur de marche avec gravité ni une édition immersive complète. Les ajouts/suppressions restent dans l’atelier de bureau ; le panneau VR l’indique. Aucun nouveau contrôleur n’est injecté dans WAM JAM Party, dont l’adaptateur XR reste distinct.

Références : API installée BabylonJS 9.34.0, `IWebXRTeleportationOptions` et `WebXRMotionControllerTeleportation` ; [documentation des options](https://doc.babylonjs.com/typedoc/interfaces/_babylonjs_core.IWebXRTeleportationOptions), [collisions](https://doc.babylonjs.com/features/featuresDeepDive/cameras/camera_collisions/). Tests géométriques sans GPU et recette IWER complètent les tests métier ; une nouvelle recette matérielle reste séparée.
