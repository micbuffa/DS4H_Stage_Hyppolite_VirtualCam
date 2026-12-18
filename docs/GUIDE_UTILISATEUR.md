# Réaliser le concert virtuel

Ce guide décrit le socle, les onze passages 2D, le trajet virtuel, leur test hors direct et les commandes de séquence multiécran de la [spécification version 2.3](../CAMERAS_VIRTUELLES_SPEC.md). La coupe reste le mode initial. Les mesures de performance sur GPU matériel restent prévues à T25 (ancienne recette T19).

> **Depuis le 30 novembre 2026**, les deux tableaux de gauche de la régie (« PROJECTION · IMAGE PUBLIQUE » et « PRÉPARATION · HORS DIRECT ») sont retirés de l'application. PRÉVISUALISER, TESTER L'EFFET et APERÇU PROJECTION ne sont donc plus accessibles, ni les gestes dans l'aperçu. SORTIE, PROJETER, le profil et l'autorisation d'un appareil restent dans le panneau latéral ; le cadrage se fait sur la page PROJECTION du pupitre ; pour voir le cadrage, projeter vers une fenêtre locale. Les passages de ce guide qui citent ces tableaux décrivent l'ancienne interface.

## Ouvrir et déplacer le pupitre

Depuis le 14 décembre 2026, le pupitre de régie est **masqué au lancement**. Le bouton **Pupitre de régie**, sous **Effets de transition**, l'affiche par-dessus la vue (le bouton passe en jaune) ; un nouveau clic le masque. Pour le **déplacer**, glisser son boîtier (le titre ou un bord, pas une touche) n'importe où dans la fenêtre ; il garde sa place au rechargement. Un **double-clic** sur son boîtier le remet en bas à droite.

L'**aide** ouverte se ferme d'un clic n'importe où en dehors de son texte ; ce clic ne fait rien d'autre. Un clic dans le texte la laisse ouverte.

Le panneau d'état en bas à gauche (« Sélection : Cn », **Vue régie (R)**, **Aide**) est **plié au lancement** : cliquer sur la ligne « Sélection » pour le déplier et voir les écrans, la projection et ses boutons.

## Projection générale — aperçu, cadrage, écran externe et appareil récepteur

Disponible depuis T20 : le bouton **APERÇU PROJECTION**, sous le panneau « PROJECTION · IMAGE PUBLIQUE » à gauche du moniteur, affiche l'image propre de la caméra générale. On y voit le plateau, les musiciens et les trois écrans avec leurs images réelles, sans régie ni aides. Cette caméra n'appartient pas à C1…C9 et n'alimente aucun écran. Le témoin « Local uniquement » indique que rien n'est envoyé au public. Depuis T21, l'onglet **PROJECTION** du pupitre et les gestes dans l'aperçu permettent de cadrer, comme décrit ci-dessous. Depuis T22, **SORTIE** et **PROJETER** (sous l'aperçu de projection, ou dans le panneau latéral) envoient l'image vers un écran externe ou une fenêtre locale, comme décrit ci-dessous. Depuis T23, la sortie **APPAREIL RÉSEAU** envoie l'image à un téléphone ou à un autre ordinateur du réseau local. Depuis T24, le **profil** de projection se choisit, et les interruptions (onglet masqué, perte du contexte graphique) sont signalées puis reprises proprement. La recette complète, avec des appareils réels, sera effectuée en dernière étape T25.

Le parcours prévu consiste à préparer le cadrage dans un aperçu dédié, puis à cliquer sur **PROJETER** et choisir un écran externe ou un appareil récepteur. Le public verra le concert et les images de ses trois écrans, sans la régie ni les aides. **DIFFUSER** conservera son rôle pour les écrans du concert ; **PROJETER** aura sa propre destination.

Pour cadrer : glisser avec le bouton gauche dans l'aperçu pour tourner autour de la scène, avec le bouton droit pour déplacer le point visé, et utiliser la molette pour zoomer (le FOV va de 20° à 90°). Sur la page PROJECTION, chaque appui sur CIBLE avance d'un pas ; le curseur **ZOOM** se glisse (vers la droite pour zoomer) et la caméra suit en douceur. Pendant la projection, un cercle apparaît à droite, au-dessus du pupitre : son curseur horizontal **ORBITE** fait tourner la caméra autour de la scène, son curseur vertical **HAUTEUR** la monte ou la descend (10° à 80°). Glisser le fond du cercle le déplace ; un double-clic le remet en place. Quand une caméra Cn est projetée, ses curseurs sont grisés ; **VITESSE** passe en mode lent (25 %). Les mouvements sont progressifs et limités : l'horizon reste droit et un obstacle déclaré arrête le mouvement avec une explication. **Échap** pendant un glisser revient au cadrage du début du geste. **VUE GÉNÉRALE** retrouve le cadrage de départ par un chemin vérifié, ou explique pourquoi c'est impossible. Pendant la projection, les mouvements seront visibles par le public ; préparer d'abord un plan large, puis effectuer les gestes lentement. Perdre le focus ou masquer l'onglet arrête le mouvement.

Pour un écran externe : le brancher (HDMI, DisplayPort ou USB-C) et choisir « Étendre » dans les paramètres d'affichage du système (Windows : Win + P). Appuyer ensuite sur **SORTIE** : le navigateur peut demander l'autorisation de gérer les fenêtres sur tous les écrans. L'écran détecté est alors proposé, et un nouvel appui sur SORTIE passe à **FENÊTRE LOCALE**. Appuyer sur **PROJETER** : une fenêtre publique s'ouvre sur l'écran choisi ; y cliquer sur « Afficher en plein écran » si nécessaire. Les commandes restent dans la régie, dont l'aperçu montre l'image envoyée au public. Si la détection est indisponible (API absente ou autorisation refusée), choisir FENÊTRE LOCALE puis déplacer la fenêtre vers l'écran voulu. Sans écran détecté, le message « Aucun écran externe disponible » propose de brancher un écran puis de réessayer, d'ouvrir une fenêtre locale ou de connecter un appareil. Fermer la fenêtre, débrancher l'écran ou quitter le plein écran est signalé dans la régie ; **ARRÊTER LA PROJECTION** ferme la fenêtre. Garder la régie visible (voir « Interruptions et limites » ci-dessous).

Pour un téléphone ou un autre ordinateur, disponible depuis T23 :

1. Relier l'ordinateur de régie et l'appareil au même réseau Wi-Fi ou Ethernet. Un réseau invité ou public peut isoler les appareils les uns des autres ; dans ce cas, aucune image ne passe.
2. Sur l'ordinateur de régie, démarrer volontairement le service local dans un second terminal : `npm run receiver`. Le terminal affiche les adresses du réseau local (par exemple `http://192.168.1.20:8787/`). Windows peut demander d'autoriser Node.js : n'accepter que pour les **réseaux privés**. Le service n'est utile qu'à ce mode ; l'écran externe et la fenêtre locale fonctionnent sans lui.
3. Dans la régie, appuyer sur **SORTIE** jusqu'à **APPAREIL RÉSEAU**, puis sur **PROJETER**. Le panneau latéral affiche le QR code, l'adresse et un code à six chiffres valable 120 s ; le pupitre en rappelle l'adresse et le code.
4. Sur l'appareil, scanner le QR code (le code est alors prérempli) ou saisir l'adresse, puis toucher **Se connecter**. Le message « en attente de l'autorisation du réalisateur » s'affiche.
5. Dans la régie, appuyer sur **AUTORISER** (ou **REFUSER**). Aucune image n'est envoyée avant l'autorisation. L'appareil peut demander de toucher **Afficher** pour lancer la vidéo ; **Plein écran** est proposé sur l'image.

Un seul appareil reçoit l'image. Pour en changer, appuyer sur **NOUVEAU CODE**, saisir ce code sur le nouvel appareil puis l'autoriser. L'ancien appareil garde l'image jusqu'à cette autorisation, puis affiche « Accès retiré ». Après cinq codes erronés, ou à l'expiration du code, demander un **NOUVEAU CODE**. Si le réseau est coupé, la régie indique « Projection interrompue » et l'appareil propose **Reconnecter** (trois essais au plus) ; au-delà de 30 s, la projection est arrêtée et un nouvel appairage est nécessaire. Si le service n'est pas démarré, la régie affiche « Service local de réception injoignable ».

**ARRÊTER LA PROJECTION** ferme la session, révoque l'appareil et ne change pas les affectations du concert. L'appareil ne reçoit aucune commande de cadrage ou de régie. Le Bluetooth seul et un simple câble HDMI entre deux ordinateurs ne sont pas des liaisons de projection prises en charge.

### Projeter une caméra (clic droit)

On peut envoyer au public **ce que voit une caméra**, sauf C1 :

1. Dans la vue 3D, faire un **clic droit** sur le boîtier de la caméra voulue.
2. Choisir **Projeter Cn**. Sans projection en cours, elle démarre sur la SORTIE choisie (fenêtre locale par défaut). Pendant la projection, le public voit une **coupe directe** vers cette caméra, dans la même fenêtre ou sur le même appareil.
3. Un nouveau clic droit sur un autre boîtier propose une autre caméra, ou **Arrêter la projection**. Échap ou un clic ailleurs ferme le menu.

L'image suit la caméra : la déplacer, l'orienter, changer son FOV ou rejouer un mouvement se voit aussitôt dans la projection. Une caméra projetée ne peut pas être supprimée. Un glisser du bouton droit continue de déplacer la vue d'observation, sans ouvrir de menu.

Le choix ne change ni la caméra sélectionnée ni les écrans du concert. Pendant qu'une caméra est projetée, les commandes de cadrage sont refusées avec une explication ; **VUE GÉNÉRALE** (page PROJECTION du pupitre) rend l'image à la caméra générale. Le panneau indique « Cn projetée ».

### Aperçu caméra (régler une caméra comme dans Blender)

**Aperçu caméra**, dans l'en-tête, ouvre une petite fenêtre qui montre ce que filme la caméra choisie, même si elle n'est pas à l'antenne. On la déplace par sa barre de titre.

1. Choisir la caméra dans la liste (ou au pupitre). La pastille indique **Hors antenne** ou où l'image est vue.
2. Dans l'image : **glisser** pour tourner autour de la scène, **Maj + glisser** pour un panoramique, **Ctrl + glisser** pour un travelling avant/arrière, **molette** pour avancer ou reculer. **Échap** pendant le geste remet la caméra où elle était.
3. Quand le plan convient : **Diffuser** l'envoie sur les écrans cibles, **Projeter** l'envoie à la projection (sauf C1).

Attention : une caméra déjà à l'antenne bouge en direct pendant le réglage. Pour préparer un plan, régler une caméra hors antenne.

### Enregistrer la projection

Pendant une projection, un cadre **● Enregistrer** apparaît en haut de la vue. On le déplace par sa poignée ⋮⋮ (double-clic pour le remettre en place).

1. Cliquer **● Enregistrer** : la vidéo filme exactement ce que voient les spectateurs sur l'écran de sortie. Le bouton indique la durée.
2. Cliquer de nouveau (**■ 0:12**) : la vidéo est sauvegardée sur l'ordinateur, dans le dossier des téléchargements (`projection-2026-12-15_14-05-09.webm`). Arrêter la projection pendant un enregistrement le sauvegarde aussi.
3. **Rejouer** ouvre un lecteur sur la dernière vidéo. **Ouvrir un fichier…** relit une vidéo déjà sauvegardée. Le fichier se lit aussi dans un lecteur vidéo ordinaire (VLC, navigateur…).

### Ajouter ou supprimer une caméra (clic droit)

Depuis le 14 décembre 2026, on peut **ajouter** des caméras (18 au total au plus) et **supprimer** n'importe laquelle, C1…C9 comprises :

1. Dans la vue 3D, faire un **clic droit** à l'endroit voulu : sur le sol, le plateau, le public, un écran, ou dans le vide.
2. Choisir **Ajouter une caméra ici**. La caméra prend le plus petit numéro libre (C10 si C1…C9 sont présentes), apparaît à 1,5 m devant le point visé et devient la caméra sélectionnée.
3. Elle regarde droit devant : l'orienter avec **ORIENTER** ou **VISER LA SCÈNE**, la placer avec **DÉPLACER**, régler le curseur **FOV**. Elle se diffuse, se prévisualise et reçoit un effet comme les autres. **RÉINITIALISER** la ramène à sa pose d'ajout.

La grille du pupitre reste limitée à 1…9 : pour sélectionner C10 et au-delà, cliquer sur le boîtier. Le bouton d'une caméra supprimée est grisé.

Pour **supprimer** une caméra : clic droit sur son boîtier, puis **Supprimer Cn**. La commande est grisée si la caméra est à l'antenne (diffuser d'abord une autre caméra), en passage, en test, en enregistrement de mouvement, projetée, ou si c'est la dernière ; survoler la commande pour voir la raison. Ajouts et suppressions sont oubliés au rechargement de la page.

### Profil de projection

Depuis T24, le bouton **Profil** du panneau latéral (« Profil : 720p » ou « 360p », à droite de PROJETER) choisit l'image envoyée au public : **standard 1280 × 720** (par défaut) ou **réduit 640 × 360**, à 30 images/s au plus dans les deux cas. Ce réglage est indépendant de la « Qualité vidéo » des écrans du concert. Le profil réduit allège la copie et l'encodage sur une machine lente ; il est toujours signalé sur l'aperçu de projection (« réduit 640×360 ») et n'est jamais choisi automatiquement. Pendant le changement, la sortie affiche « Projection interrompue » pendant un court instant (moins d’une seconde mesurée en rendu logiciel), puis reprend dès qu'une image valide existe ; en cas d'échec, l'ancien profil est conservé et la régie l'explique. Le changement est refusé pendant une préparation de projection ou un appairage en cours.

### Préparer et mener une projection

1. **Avant le concert.** Brancher et étendre l'écran externe, ou démarrer `npm run receiver` pour un appareil. Ouvrir **APERÇU PROJECTION** et composer un plan large avec la page PROJECTION, sans le public : tant que le témoin indique « Local uniquement », rien n'est envoyé.
2. **Lancer.** Choisir la **SORTIE**, puis **PROJETER**. Attendre « En projection » (ou autoriser l'appareil). L'aperçu montre toujours exactement ce que voit le public.
3. **Pendant le concert.** Chaque mouvement est visible en direct : utiliser **VITESSE** lente, des pas de bouton plutôt que de grands glissers, et revenir par **VUE GÉNÉRALE**, dont le chemin est vérifié. **DIFFUSER** continue de piloter les écrans du concert, indépendamment de la projection.
4. **Terminer.** **ARRÊTER LA PROJECTION** ferme la fenêtre publique ou la session réseau et libère l'image générale, sans toucher aux écrans du concert.

### Interruptions et limites

- **Onglet de régie masqué ou réduit.** Le navigateur suspend alors le rendu. La régie et la sortie affichent « Projection interrompue » (l'appareil récepteur : « Image momentanément interrompue par la régie »), au lieu d'une image figée présentée comme en direct. Au retour sur l'onglet, la projection reprend sur une nouvelle image valide, sans rattraper le temps passé ni demander un nouvel appairage. Une régie recouverte par la fenêtre publique en plein écran sur le **même** écran peut aussi être considérée comme masquée : placer la sortie sur un autre écran.
- **Perte du contexte graphique** (pilote réinitialisé, carte graphique sollicitée par une autre application) : même interruption explicite jusqu'à la restauration par le navigateur. Sans nouvelle image valide dans les 10 s, la projection s'arrête avec le message « Image de projection non rétablie dans le délai : projection arrêtée. » ; la relancer avec PROJETER.
- **Son.** La projection est muette : ni la fenêtre publique ni l'appareil ne reçoivent de son.
- **Réseau local seulement.** L'appareil reçoit la vidéo directement de l'ordinateur de régie, sans service Internet ni serveur relais. Il faut donc un réseau qui laisse les appareils communiquer entre eux.
- **Erreurs.** Chaque refus ou échec est expliqué dans le message du pupitre et sous l'aperçu : fenêtre bloquée, écran retiré, service injoignable, code expiré, connexion directe impossible, image non rétablie. Une préparation qui échoue ne remplace jamais une projection déjà en cours.

Voir les [exigences et étapes](../CAMERAS_VIRTUELLES_SPEC.md), la [décision de projection](decisions/0007-projection-et-camera-generale.md) et les rapports [T23](validation/T23.md) et [T24](validation/T24.md).

### Écrans d'un décor

L'en-tête range ses boutons en deux groupes : **DÉCOR** (en vert) et **RÉGIE** (Effets de transition, Pupitre de régie, Aperçu caméra, Mouvements enregistrés). Dans le groupe DÉCOR, la rangée **Atelier | Importer | VR** gère les décors : **Atelier** ouvre l'atelier de décors (vos caméras restent en place), **Importer** charge un décor enregistré en JSON, **VR** ouvre la même scène dans un casque. Survoler un bouton donne son état (nom du décor, état du casque) ; seule une erreur reste écrite sous les boutons.

Quand un décor est chargé (**Atelier** ou **Importer**), chaque écran vidéo du décor devient un écran du pupitre, numéroté dans l'ordre du décor (six au plus). Il a sa touche **ÉCRAN n** dans **ÉCRANS CIBLES** et sa ligne « Écran n ← Cn ». On le coche, on choisit une caméra, puis **DIFFUSER** : seul cet écran change. Un décor de deux écrans ne montre que les touches 1 et 2 ; un nouvel écran ajouté dans l'atelier apparaît aussitôt avec l'image de l'écran 1. « ▸ Écrans du décor », sous la rangée du groupe DÉCOR, liste ces écrans et permet de passer un écran en « Couleur / texture » : il quitte alors le pupitre, et les suivants avancent d'un numéro.

### Écrans ajoutés par un autre code

L'application ne crée pas d'écran elle-même. Si un autre code ajoute un écran dans la scène (un maillage marqué `metadata.category = 'video-surface'`, avec un nom facultatif `screenName`), la régie le détecte tout de suite :

1. Le pupitre affiche « Écran 4 ajouté : prêt pour la diffusion. » et une touche **4** apparaît dans **ÉCRANS CIBLES** (les touches deviennent plus étroites) ; une ligne « Écran 4 ← C1 » s'ajoute aux routes.
2. L'écran montre aussitôt l'image de l'écran 1.
3. Il s'utilise comme les autres : le cocher, choisir une caméra, **DIFFUSER** ; **TOUS LES ÉCRANS** l'inclut ; les effets et la séquence le prennent en compte (il passe après les écrans de l'ordre choisi) ; la projection le montre.
4. Quand l'autre code le retire, il disparaît du pupitre et des routes ; les autres écrans continuent.

Six écrans au plus : au-delà, le pupitre explique que l'écran n'est pas branché. Pour qu'il soit filmé, son cadre doit porter `category: 'concert'`.

## Prise en main des fonctions disponibles

Démarrer avec `npm ci` puis `npm run dev`. Ouvrir l’adresse affichée par Vite dans un navigateur de bureau doté de WebGL2. Au départ, les trois écrans montrent C1 et l’écran gauche est la seule cible cochée.

1. Cliquer sur **4** dans la grille des caméras pour préparer un plan du chanteur. Le bandeau indique C4 et les écrans continuent de montrer C1.
2. Cliquer sur **DIFFUSER**. Le plan C4 apparaît à gauche. Pour diffuser C7 à droite et au centre, choisir **7**, décocher **1**, cocher **2** et **3**, puis cliquer sur **DIFFUSER**.
3. Choisir une caméra puis **DÉPLACER** ou **ORIENTER**. Glisser un axe, un plan ou un anneau. Le relâchement valide la pose. **Échap** annule le geste. Le curseur **FOV** se glisse pour changer l’angle vertical en continu (20° à 90°). **VISER LA SCÈNE** et **RÉINITIALISER** aident à retrouver un cadrage.
4. Sélectionner **C9** pour voir le public depuis le plateau. **TOUS LES ÉCRANS** puis **DIFFUSER** permet de partager un seul plan sur les trois écrans. Les témoins **SÉLECTION** et **EN DIFFUSION** indiquent des états distincts.
5. Cliquer sur **PAUSE** pour figer le concert pendant la préparation d’un plan. Les caméras et les écrans restent disponibles. Cliquer sur **REPRENDRE** pour poursuivre les animations.

En haut du pupitre, le bouton indique la page affichée dessous : **ÉDITION** (commandes des caméras) ou **PROJECTION** (cadrage de la caméra générale, bouton surligné) ; un clic passe à l'autre page.

ZQSD et les flèches déplacent l’observateur. Glisser avec le bouton gauche pour orbiter et avec le bouton droit pour déplacer la cible. La molette ou le défilement à deux doigts règle le zoom. Cliquer sur le canvas pour lui rendre le focus. **R** ou **VUE RÉGIE** ramène à la vue initiale. **H** masque ou affiche le frustum de la caméra sélectionnée. Cliquer sur le boîtier d'une caméra la sélectionne et affiche son cadre jaune ; cliquer une seconde fois sur la même caméra masque le cadre, une troisième fois le réaffiche, sans passer par **AIDES**.

Dans **AIDE**, le profil **Réduite** utilise des textures 512 × 288 au lieu de 1024 × 576. Le changement conserve les affectations et remplace les images ensemble lorsque le nouveau profil est prêt. Si une source ne se prépare pas, le panneau affiche une erreur et conserve les images précédentes. Au démarrage, un écran sans source affiche **SANS SIGNAL**.

## Choisir un effet dans la galerie

Toutes les commandes des effets sont réunies dans la galerie **Effets de transition** ; le pupitre 3D n'a plus de page TRANSITIONS. Le bouton, sous le titre en haut à gauche, affiche l'effet choisi (« Aucun » par défaut) et ouvre la galerie en haut à droite. Elle ne bloque pas la régie : les caméras, les écrans cibles et **DIFFUSER** restent utilisables sur le pupitre pendant qu'elle est ouverte.

- **Voir les effets avec les vraies images** : galerie ouverte, cliquer une caméra (sur le pupitre ou son boîtier). Toutes les vignettes rejouent alors chaque effet avec deux images fixes réelles : **A**, la source actuelle du premier écran coché, et **B**, la caméra sélectionnée (étiquettes C1, C4…). Les images sont prises au moment du choix ; elles ne suivent pas le mouvement du concert et ne ralentissent pas la régie. Les cartes sont classées en Essentiels, Grilles, Graphiques et Trajet ; survoler une carte affiche sa phrase d'explication.
- **Choisir l'effet d'une caméra** : sélectionner la caméra, puis cliquer l'effet. La ligne sous le titre confirme « Effet de C4 : Glitch », et « Autres caméras » rappelle les effets des autres. Chaque caméra garde son effet et ses réglages (durée, direction, grille) : en la sélectionnant de nouveau, son effet revient, et **DIFFUSER** le joue. Sans effet, elle passe à l'écran par une **coupe directe**. Rien ne part à l'antenne tant que DIFFUSER n'est pas pressé.
- **Enlever l'effet** : cliquer de nouveau sur l'effet choisi. Aucun effet n'est choisi par défaut ; la carte Coupe se choisit et s'enlève comme les autres ; les effets des autres caméras sont conservés.
- **Régler** : en haut de la galerie, sous le nom de l'effet choisi, se trouvent **DURÉE − / +**, **DIRECTION** (volet), **RÉGLAGES GRILLE** ou **RÉGLAGES EFFET**, **POINTS DU TRAJET** et **SÉQUENCE**. Ils fonctionnent comme décrit dans les sections suivantes. Un réglage grisé reste cliquable et explique pourquoi il ne s'applique pas.
- **Annuler** : **ANNULER TRANSITION** reste dans la galerie pendant le passage.
- **Fermer** : **Échap** (dans la galerie), le bouton × ou un nouvel appui sur **Effets de transition**. L'effet et ses réglages restent choisis.

Si le système demande moins d'animations, les vignettes montrent A et B côte à côte, sans mouvement.

## Passer par un fondu ou un volet

1. Ouvrir la galerie **Effets de transition**. Les caméras, les écrans cibles et les commandes de cadrage restent sur le pupitre.
2. Cliquer la carte **Coupe**, **Fondu enchaîné**, **Fondu au noir** ou **Volet**. Le fondu enchaîné superpose progressivement les deux images ; le fondu au noir marque un noir au milieu du passage ; le volet révèle le nouveau plan depuis un bord, adouci. Ces passages démarrent et finissent en douceur.
3. Régler **DURÉE − / +**, par pas de 100 ms entre 100 et 3 000 ms. La durée initiale d'un effet est de 600 ms. La coupe reste instantanée. Pour le volet, **DIRECTION** parcourt gauche, droite, haut et bas.
4. Choisir la caméra suivante, cocher les écrans et appuyer sur **DIFFUSER**. La sélection et les réglages seuls ne changent pas les images. Pendant le passage, les participants portent **EN TRANSITION** et l'état indique la progression. Les anciennes affectations restent affichées jusqu'à la présentation finale.
5. **ANNULER TRANSITION** restaure les sources précédentes de toutes les cibles. Une erreur conserve également le direct antérieur avec une explication.

Les deux sources continuent à filmer pendant le mélange. Les caméras participantes ne peuvent pas être déplacées, réorientées ou réinitialisées pendant le passage ; leurs gizmos et commandes sont indisponibles. Les autres caméras restent éditables. Le changement de qualité est temporairement désactivé. Un glissement actif doit être terminé avant de diffuser.

**PAUSE** fige le spectacle, mais laisse le passage avancer. Masquer l'onglet suspend l'horloge de transition et son retour ne rattrape pas le temps caché. Échap garde son rôle pour les gestes d'édition ; l'annulation du passage utilise son bouton dédié. Le champ préparé peut être modifié pour la commande suivante sans retoucher celle en cours.

## Rolling Cubes, Mosaïque et Grid Morph

Les trois passages de grille sont dans la famille **Grilles** de la galerie. **Rolling Cubes** simule des blocs tournants qui remplacent chaque portion de A par B. **Mosaïque** révèle les cases par petits fondus successifs. **Grid Morph** déforme les deux images dans chaque case pendant leur remplacement. Ces effets rendent le changement visible et conviennent à une intention graphique.

Les valeurs initiales suffisent : grille **8 × 4**, graine **0**, amplitude ou relief **30 %**, durée **600 ms**. Pour un passage plus lisible, commencer par une durée de 1 500 ms et une grille 4 × 2.

**RÉGLAGES GRILLE** ouvre les réglages du mode choisi. **GRILLE** parcourt 4 × 2, 8 × 4, 16 × 9 et 32 × 18. **GRAINE − / +** change l'ordre des cases ; conserver la graine permet de rejouer le même passage. **AMPLITUDE** augmente la déformation du Grid Morph par pas de 10 points, puis revient à zéro après 100 %. Pour les cubes, cette touche devient **RELIEF** et règle l'ombrage des faces ; la rotation reste un quart de tour. Elle est grisée pour la mosaïque. **RETOUR EFFETS** retrouve le choix du passage et la durée ; **ANNULER TRANSITION** reste accessible.

Ces réglages préparent la prochaine commande. Le direct ne change qu'après **DIFFUSER**, et les changements de réglage pendant un passage ne retouchent pas celui-ci. Les déformations restent dans l'image ; les cubes sont une illusion graphique sur la surface vidéo.

## Glitch, Zoom, volet de luminance et écran partagé

La famille **Graphiques** de la galerie propose **Glitch**, **Zoom**, **Volet de luminance** et **Écran partagé** ; **Spirale aérienne** et **Trajet virtuel** forment la famille **Trajet**. Les quatre effets graphiques utilisent la même durée de 100 à 3 000 ms, la même commande DIFFUSER et la même annulation.

| Effet | Résultat et réglages |
| --- | --- |
| Glitch | Des bandes horizontales se décalent brièvement pendant le mélange. RÉGLAGES EFFET propose BANDES, GRAINE −/+ et AMPLITUDE. L'effet ne superpose pas de flash lumineux. |
| Zoom | Les images se rapprochent autour de leur centre pendant le remplacement. RÉGLAGES EFFET règle seulement AMPLITUDE ; le cadrage et le FOV des caméras restent inchangés. |
| Volet de luminance | B apparaît d'abord dans les zones claires d'un masque procédural. DÉTAIL DU MASQUE et GRAINE changent sa forme ; DOUCEUR règle le bord de révélation, jusqu'au seuil net à 0 %. |
| Écran partagé | Le premier quart du passage ouvre B à droite, la moitié centrale montre A et B côte à côte, puis le dernier quart agrandit B au plein écran. Les deux cadrages sont conservés en entier, avec des bandes noires. Seule la durée se règle. |

Les valeurs initiales suffisent : amplitude ou douceur 30 %, graine 0, quatre bandes pour le Glitch et grille 8 × 4 pour le masque. Les touches de taille parcourent les mêmes préréglages que les grilles ; seules leurs lignes comptent pour le nombre de bandes. RETOUR EFFETS retrouve le choix et la durée ; les réglages sans effet pour le mode choisi sont grisés. Pour observer le maintien des deux images en écran partagé, choisir une durée de 2 000 ou 3 000 ms.

## Prévisualiser et tester hors direct

Le moniteur se trouve sur l'extension gauche du pupitre, sous **PRÉPARATION · HORS DIRECT**. Choisir une caméra puis cliquer **PRÉVISUALISER**. Son image apparaît après préparation ; les écrans du concert conservent leurs affectations. Le libellé **Aperçu Cn** indique la caméra effectivement affichée. Tant que l'aperçu reste actif, une autre sélection remplace son image ; en cas d'échec, l'ancien cadrage et son ID restent affichés avec un message d'erreur.

Cocher au moins un écran, préparer un effet et sa durée, puis cliquer **TESTER L'EFFET**. L'écran ciblé de plus petit numéro sert de référence : son numéro et la caméra A sont indiqués. Le moniteur joue A → caméra sélectionnée, sans modifier les écrans du concert. **ARRÊTER LE TEST** ou la fin du passage retrouve l'aperçu simple de B. Sans cible, l'aperçu reste disponible mais le test est grisé. Pour un effet 2D, un départ Sans signal reprend l'image réelle de cet écran ; un trajet exige une caméra de départ.

Les caméras participant au test sont temporairement verrouillées pour l'édition ; les autres restent éditables. Choisir une autre caméra annule le test et prépare son aperçu. **DIFFUSER** interrompt aussi le test, suspend l'aperçu et lance le passage sur les écrans ciblés. Après fin, annulation ou erreur de diffusion, l'aperçu reprend la dernière caméra sélectionnée. Le changement de qualité utilise la même suspension. Une image indisponible est signalée explicitement.

**MASQUER L'APERÇU** désactive le moniteur et libère sa source si aucun écran ne l'utilise. La sélection, l'aperçu et la diffusion restent trois actions distinctes : voir C4 dans le moniteur ne signifie pas que les spectateurs la voient sur leurs écrans.

## Préparer une réalisation avec les commandes actuelles

Commencer par un plan général C1, prévisualiser C4 pour le chanteur et tester un passage, puis diffuser. Choisir ensuite le cadrage du guitariste ou du batteur au moment de son intervention, puis préparer C9 pour montrer le public. Terminer sur un plan général tenu. Vérifier le cadrage sur le moniteur avant chaque diffusion.

Une coupe peut paraître naturelle si elle correspond à une action ou si les deux cadrages sont cohérents. Un raccord dans le mouvement, derrière un obstacle ou par panoramique rapide se prépare manuellement. L'application ne détecte ni le rythme musical ni le bon instant pour changer de caméra ; elle ne fournit pas de son.

## Réaliser un trajet virtuel

Le **Trajet virtuel** déplace un point de vue temporaire entre le cadrage actuellement diffusé et celui de la caméra sélectionnée. Les neuf caméras restent en place. Le mode rejoint les onze passages 2D dans le catalogue du pupitre.

1. Choisir la caméra d'arrivée, cocher les écrans cibles, ouvrir **Effets de transition** et cliquer la carte **Trajet virtuel**.
2. Régler la durée par écran avec **DURÉE − / +** : 2 secondes par défaut, de 500 à 10 000 ms, par pas de 500 ms. **Séquentiel** indique que les cibles seront parcourues successivement. **SÉQUENCE** choisit l'ordre et le délai, Centre → Gauche → Droite et 0 ms par défaut, filtrés selon la sélection et les écrans déjà sur B. La table des routes ne sera validée qu'à la fin de toute la commande.
3. Sans point intermédiaire, le trajet est direct. **POINTS DU TRAJET** ouvre une page dédiée. **AJOUTER UN POINT** crée d'abord le milieu entre départ et arrivée ; les ajouts suivants copient le dernier point. **POINT SUIVANT** choisit le point à modifier, **AXE X/Y/Z** choisit sa coordonnée et les touches **−/+ 0,5 m** la modifient. **SUPPRIMER POINT** le retire. Trois points au maximum, soumis aux mêmes bornes spatiales que les caméras. **RETOUR EFFETS** retrouve les commandes de durée et de mode.
4. **TESTER L'EFFET** parcourt seulement le moniteur depuis l'écran ciblé de plus petit numéro. Le texte **Trajet Cn → Cm · Vue temporaire** distingue cette vue de l'aperçu simple de B. Le direct reste inchangé. À la fin ou avec **ARRÊTER LE TEST**, l'aperçu de B revient. Modifier la sélection ou lancer une diffusion interrompt ce test.
5. Si le résultat convient, **DIFFUSER** lance la séquence sur les cibles. **ANNULER TRANSITION**, également présent sur la page des points, restaure toutes les images initiales, même si une première cible montrait déjà B. La diffusion et le changement de qualité ont priorité sur le test du moniteur et rétablissent ensuite l'aperçu de la dernière sélection.

Un chemin bloqué est refusé avant de changer les images ou de suspendre l'aperçu. Le message indique l'obstacle et le segment concernés. Modifier les points, ou revenir à une coupe/effet 2D ; l'application ne change pas silencieusement de passage. Le contrôle comprend le sol, les volumes fixes de scène, les écrans et le pupitre, avec une marge de 25 cm augmentée de l'enveloppe optique proche. Il reste conservateur près des coins et des treillis. Personnages, instruments et projecteurs peuvent encore occulter l'image. Les points règlent la position du trajet, sans suivi automatique du sujet : tester le cadrage avant de diffuser.

Le point de vue suit une courbe lisse qui passe par les points intermédiaires sans s'y arrêter ni y tourner sèchement : il démarre et arrive en douceur, sans à-coup. Si cette courbe frôlait un obstacle que les segments droits évitent, le trajet suit les segments droits, toujours sans arrêt. La rotation et le FOV rejoignent progressivement le cadrage B ; le flux B prend ensuite le relais. Les caméras participantes sont verrouillées pour les modifications dès la préparation du test ou du direct. Les autres restent éditables. La pause du spectacle n'arrête pas le passage ; un onglet masqué suspend son horloge sans rattrapage au retour.

## Utiliser la spirale aérienne

La **Spirale aérienne** (famille **Trajet** de la galerie) reprend le mouvement de la vidéo de référence : vue aérienne, tour complet autour du chanteur en descendant, plan large bordé de public, puis avancée jusqu'à la caméra choisie.

1. Sélectionner la caméra d'arrivée. **C4 · Chanteur** donne la fin la plus proche de la vidéo.
2. Cocher les écrans cibles, ouvrir **Effets de transition** et cliquer la carte **Spirale aérienne**.
3. Régler la durée si besoin : 8,5 s par défaut, de 4 à 10 s.
4. **DIFFUSER** la lance. Tous les écrans cibles montrent la même vue. **ANNULER TRANSITION** rétablit les images précédentes.

L'image passe directement à la vue aérienne au départ, puis arrive sans saut sur la caméra choisie. Si une caméra déplacée rend l'avancée impossible, la commande est refusée en indiquant l'obstacle.

## Enregistrer et réutiliser un mouvement de caméra

1. Choisir une caméra, puis appuyer sur **DÉPLACER** ou **ORIENTER**. La question « Enregistrer le mouvement de C4 ? » apparaît.
2. Répondre **Enregistrer**, puis manipuler la caméra : déplacements, rotations, FOV, VISER LA SCÈNE et RÉINITIALISER sont gardés. Les attentes sont raccourcies à 0,5 s et un geste annulé par Échap n'est pas gardé. **Ne pas enregistrer** laisse l'édition normale.
3. L'enregistrement se termine seul 1,5 s après la fin des gestes et l'outil se désactive ; un second clic sur DÉPLACER ou ORIENTER désactive aussi l'outil et termine l'enregistrement ; enchaîner un autre geste avant ce délai le prolonge. **Arrêter l'enregistrement**, Échap ou le choix d'une autre caméra le terminent tout de suite (120 s au plus). Le mouvement devient `movement_1`, puis `movement_2`… Le bouton **Mouvements enregistrés** apparaît alors dans l'en-tête, sous **Aperçu caméra**, avec leur nombre (REC pendant un enregistrement). Un clic ouvre la galerie, un autre clic ou × la ferme. Chaque mouvement y a sa carte, comme les effets de transition : l'aperçu rejoue en boucle ce que la caméra a filmé pendant l'enregistrement (12 images, barre d'avancement), avec le nom, la caméra et la durée. Plus il y a de mouvements, plus les cartes sont petites : à partir de 4, elles ont la taille des vignettes d'effets, 4 par ligne, et la galerie défile comme une liste. Pour déplacer la galerie, glisser sa barre de titre ; un double-clic sur la barre la remet en place.
4. Choisir une autre caméra : **▶ C5** lui applique le mouvement depuis sa position et dans sa direction. Sur la caméra d'origine, le mouvement repart du point de départ enregistré. Chaque lancement refait exactement le même mouvement, sans continuer depuis la fin du précédent ; déplacer une autre caméra à la main change son point de départ. **Diffuser** l'envoie d'abord sur les écrans cibles avec son effet, puis joue le mouvement à l'antenne. La caméra garde sa pose finale ; **RÉINITIALISER** la ramène à sa pose d'origine.

La liste (50 mouvements au plus) est gardée dans ce navigateur seulement. Le mouvement est borné à l'espace des caméras, mais ne vérifie pas les obstacles : une caméra peut traverser le décor, comme en édition.

## Orchestrer plusieurs écrans

Dans la galerie **Effets de transition**, ouvrir **SÉQUENCE**. Le bouton **MODE SIMULTANÉ / MODE DÉCALÉ** bascule entre un départ commun et des passages successifs. **ORDRE DES ÉCRANS** parcourt les six permutations : 3 → 1 → 2, 1 → 2 → 3, 2 → 3 → 1, 3 → 2 → 1, 2 → 1 → 3 et 1 → 3 → 2. **1 = gauche, 2 = droite, 3 = centre**. **DÉLAI − / + 100 ms** règle l'attente entre la fin d'un écran et le début du suivant, de 0 à 1 000 ms. L'ordre et le délai sont grisés en simultané. **EFFETS** retrouve le catalogue et sa durée par écran.

Le résumé affiche les écrans concernés, l'ordre effectif et la durée totale avant **DIFFUSER**, ou indique que la caméra est déjà sur les écrans cibles. Les écrans décochés et ceux déjà sur la destination sont ignorés. Exemple : un fondu de 600 ms, trois écrans à changer et un délai de 200 ms donnent **2 200 ms** en décalé, contre **600 ms** en simultané. Avec seulement deux écrans à changer, le total devient **1 400 ms**. Une coupe a une durée par écran nulle : trois coupes séparées de 200 ms durent 400 ms ; à délai nul elles se produisent ensemble.

Le trajet impose des passages successifs pour partager un seul point de vue temporaire : le bouton de mode est grisé et l'explication est affichée. L'ordre et le délai restent réglables. Revenir à un effet 2D retrouve le choix simultané/décalé préparé auparavant.

Pendant la diffusion, la page SÉQUENCE affiche le pourcentage de chaque écran. Les lignes d'affectation restent celles du départ jusqu'à la présentation finale de toute la commande. **ANNULER TRANSITION** restaure les images de toutes les cibles, même celles déjà passées sur B. Une erreur tardive produit la même restauration. Les anciennes caméras continuent à filmer pendant l'attente. Une modification des réglages prépare la commande suivante ; elle ne modifie pas la séquence en cours.

## Exercices de réalisation et raccords manuels

Ces exercices se réalisent avec les caméras, l'aperçu et DIFFUSER. L'application n'a ni son, ni analyse du rythme, ni choix automatique du moment de coupe.

| Situation | Exercice au pupitre |
| --- | --- |
| Début du concert | Diffuser le plan général C1, préparer C4 sur le moniteur, puis couper sur le chanteur à son entrée. |
| Couplet calme | Préparer deux cadrages rapprochés cohérents et tester un fondu modéré avant diffusion. |
| Début d'un solo | Prévisualiser C5 pour le guitariste ou C7 pour la batterie, puis couper au début de l'intervention. |
| Refrain énergique | Alterner groupe, chanteur et C9 pour le public ; déclencher les coupes manuellement sur les accents observés. |
| Applaudissements | Passer de la scène au public C9 puis revenir au plan général C1 et le tenir. |
| Fin du morceau | Retrouver C1 puis utiliser un fondu au noir pour rejoindre un autre cadrage. Le noir de cet effet est intermédiaire ; il ne maintient pas un écran noir à la fin. |
| Plans trop proches | Insérer un plan du public ou de la batterie entre deux cadrages dont le changement produit un saut gênant. |
| Continuité de geste | Préparer deux angles avec une direction de mouvement cohérente, puis couper pendant le geste. Observer le raccord ; l'application ne le détecte pas. |
| Coupe masquée | Préparer deux cadrages où un obstacle occupe l'image au moment du changement, ou deux panoramiques de même direction et vitesse. Déclencher la coupe manuellement et comparer. |
| Scénographie | Tester Rolling Cubes, Mosaïque, Grid Morph ou Écran partagé ; puis comparer le même effet en simultané et en Centre → Gauche → Droite. |

Pour la séquence complète **général → chanteur → solo → public**, commencer sur C1, préparer C4, choisir un fondu et cocher tous les écrans. Dans SÉQUENCE, choisir DÉCALÉ, 3 → 1 → 2 et 200 ms. Diffuser puis annuler lorsque le centre montre C4 : les trois écrans retrouvent leur départ. Relancer jusqu'au terme, puis revenir en SIMULTANÉ/Coupe pour passer à C5 et à C9. Pour observer trois départs distincts, affecter d'abord C1 à gauche, C2 à droite et C3 au centre, en ne cochant qu'un écran à chaque diffusion.
