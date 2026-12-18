# Caméras virtuelles — spécification et tâches incrémentales

> **Pour reproduire l'application telle qu'elle est aujourd'hui**, lire d'abord la section 11 (état actuel, écran par écran) et la section 12 (valeurs exactes d'interface). Les sections 4 et 5 gardent l'historique des décisions et des révisions datées ; en cas d'écart, la section 11 prévaut.

Version 2.3 du 19 novembre 2026. T00 à T18 restent réalisées et validées selon leurs comptes rendus. Les onze passages 2D, le trajet virtuel, la prévisualisation et les séquences multiécrans sont disponibles. T18 consigne 402 tests locaux et 54 parcours navigateur couverts sous Windows/SwiftShader, avec un blocage de démarrage lors de la longue sélection puis réussite du cas rejoué isolément. À la demande de l'utilisateur, la phase projection est engagée : T19 livre ses contrats purs et testés ([rapport T19](docs/validation/T19.md)) T20 l'image générale propre avec son aperçu dédié ([rapport T20](docs/validation/T20.md)) T21 son cadrage confortable ([rapport T21](docs/validation/T21.md)) T22 la sortie vers un écran externe ou une fenêtre locale ([rapport T22](docs/validation/T22.md)), T23 le récepteur réseau local ([rapport T23](docs/validation/T23.md)) et T24 la consolidation des sessions, des profils et des mesures ([rapport T24](docs/validation/T24.md)). T25 est l'étape active ; la recette globale auparavant prévue à T19 est déplacée et étendue à T25, dernière tâche. T25 a mesuré la stabilité en longue série et les performances sur le GPU de la machine de régie ([rapport T25](docs/validation/T25.md)) ; les appareils réels restent à essayer. Documents associés : [instructions IA](AGENTS.md), [architecture](ARCHITECTURE.md), [bonnes pratiques BabylonJS](docs/BABYLONJS_BONNES_PRATIQUES.md), [décision projection](docs/decisions/0007-projection-et-camera-generale.md).

## 1. Objectif pédagogique

Créer un laboratoire interactif BabylonJS où l'utilisateur réalise la retransmission d'un concert : il observe une scène 3D, positionne et oriente des caméras virtuelles avec la souris, puis distribue leurs images en direct sur trois écrans du concert.

L'expérience doit rendre compréhensibles la différence entre point de vue d'observation et caméra de captation, l'effet de la position, de l'orientation et du champ de vision, ainsi que la relation entre source vidéo et écran de destination.

Le décor évoque un festival rock en plein air, avec structures métalliques, instruments et éclairages colorés. Il ne reproduit pas une marque ou une scène réelle. Une esthétique low poly suffit ; le fonctionnement des caméras est prioritaire.

## 2. Hypothèses retenues et périmètre

- Application locale dans un navigateur de bureau compatible WebGL2, clavier et souris, interface française. Le socle et la projection sur écran du même ordinateur ne requièrent aucun backend. La réception sur un autre appareil ajoute à T23 un service local explicite de session et de signalisation, sans service distant ni télémétrie.
- Neuf caméras de captation disponibles dès le démarrage, numérotées de 1 à 9, toutes éditables. Une caméra d'observation supplémentaire n'appartient pas à cette liste. T19 à T24 prévoient une caméra générale de projection distincte, hors numérotation, sans boîtier ni aide visible dans le concert.
- Trois écrans physiques dans le monde 3D : écran 1 gauche, écran 2 droite, écran 3 central au-dessus du fond de scène. Gauche et droite sont définies du point de vue du public face à la scène.
- Sélectionner une caméra ne change pas la diffusion. L'utilisateur choisit les écrans cibles et le passage, puis appuie sur « DIFFUSER ». La coupe reste le mode initial ; T13 à T15 ajoutent les dix effets 2D du catalogue décrit en section 5.4 et T17 le trajet virtuel, ses points éditables et son test hors direct.
- Une affectation validée associe au maximum une caméra à chaque écran ; une caméra peut alimenter un, deux ou trois écrans. Pendant une transition, l'image présentée peut combiner les deux sources de départ et d'arrivée. Les trois écrans peuvent recevoir des sources distinctes.
- Socle avec modèles procéduraux, quatre musiciens et un public stylisé. Les assets détaillés sont facultatifs et ne doivent pas bloquer l'expérimentation.
- Aucun son, enregistrement vidéo, webcam réelle, VR, multijoueur ou montage temporel requis. Le streaming réseau reste hors socle ; seule la réception vidéo locale explicitement appairée devient requise à T23. Les nouvelles exigences ne modifient pas rétroactivement les recettes du socle et des transitions.
- Sauvegarde des réglages, travelling permanent et suivi automatique : extensions futures. Le trajet temporaire entre deux cadrages appartient à la phase transitions.

Ces choix résolvent les ambiguïtés initiales et peuvent être ajustés avant l'implémentation sans changer l'objectif.

## 3. Implantation et contenu du concert

### 3.1 Repère et dimensions de départ

Unité : mètre ; Y vertical ; repère gauche BabylonJS. La scène est vers +Z depuis le public. Plateau d'environ 20 × 12 m, hauteur 1,5 m, centre à X=0, Z=10 ; sol d'environ 80 × 80 m. Le public occupe la zone Z négative, séparée du plateau par une barrière.

Les écrans latéraux, environ 8 × 4,5 m, sont placés vers X=-17 et X=17, Z=10, centres à Y=7, tournés vers le public. L'écran central, environ 6,4 × 3,6 m, est placé au fond du plateau, vers Z=15, centre à Y=8. Leur pose finale sera ajustée pour la lisibilité ; le format 16:9 reste invariant.

Le panneau de réalisation est au premier plan à droite, à Z = −12. La vue initiale surélevée doit montrer simultanément le panneau, le plateau et les trois écrans. Une commande « VUE RÉGIE » rétablit cette vue sans changer les caméras ni la diffusion. La position et la disposition du panneau sont définies dans `src/domain/direction/panelLayout.ts`.

### 3.2 Éléments requis

- Plateau, toit, piliers/treillis, fond de scène, barrières et enceintes.
- Chanteur au centre avec micro, guitariste à gauche, bassiste à droite, batteur au fond sur une estrade.
- Guitare, basse, batterie reconnaissable avec cymbales, pieds de micro et amplificateurs. Les instruments sont de vrais volumes 3D, pas des images planes.
- Au moins 100 spectateurs stylisés, construits de façon déterministe et répartis sans pénétrer la barrière ni le plateau.
- Éclairage ambiant assurant la visibilité, éclairage de scène et au moins quatre projecteurs colorés représentés visuellement. Les faisceaux peuvent être des volumes stylisés sans simulation volumétrique.
- Animation légère des musiciens, de quelques spectateurs et des projecteurs. Un mode pause/reprise fige ces animations tout en gardant navigation, édition et diffusion actives.

## 4. Caméras et gestes à la souris

### 4.1 Caméra d'observation

Navigation orbitale autour du concert à la souris ; déplacement horizontal relatif au regard avec ZQSD (lettres AZERTY) ou les flèches ; zoom à la molette ou par défilement à deux doigts sur le trackpad. Le pincement traduisant un événement Ctrl+wheel suit également le zoom BabylonJS. Les commandes sont indiquées dans l'aide. Le canvas reçoit le focus au démarrage ; les touches ne sont capturées que lorsqu'il est actif, sans détourner la saisie des autres contrôles. La perte de focus ou le masquage de l'onglet arrête le déplacement ; les raccourcis avec Cmd/Ctrl/Alt sont préservés. Les commandes sont bornées pour éviter de passer sous le sol. Le clic sur un bouton ou un rig ne doit pas déclencher l'orbite. Le panneau reste fixé dans le monde ; « VUE RÉGIE » est toujours accessible via une aide 2D et la touche R hors champ de saisie.

### 4.2 Caméras de captation

Chaque caméra a un ID, un nom, une position, une orientation, un FOV vertical et des plans de clipping. Un boîtier 3D et un label C1…C9 matérialisent sa présence pour l'observateur. La caméra sélectionnée affiche son axe de visée et son frustum, activable/désactivable par « AIDES ».

**Caméras ajoutées (ajout du 14 décembre 2026, à la demande de l'utilisateur).** Les neuf caméras C1…C9 restent présentes au démarrage. Le réalisateur peut en ajouter et **supprimer n'importe quelle caméra**, C1…C9 comprises, par clic droit dans la vue d'observation. Cet ajout étend la numérotation à 1…18 : une caméra ajoutée prend le plus petit numéro libre (18 caméras au plus).

- **Clic droit** sur une surface du concert (sol, plateau, public, décor, écran) ou dans le vide : « Ajouter une caméra ici ». La caméra est posée à 1,5 m devant le point visé, du côté de l'observateur, ou à 12 m le long du rayon visé dans le vide, puis bornée à l'espace des caméras. Les boîtiers de caméra ne masquent pas la surface située derrière eux ; le pupitre 3D masque la scène et n'offre aucun ajout.
- La caméra ajoutée est nommée « Caméra n », regarde droit devant (vers +Z, horizon droit), avec un FOV de 50°. Elle est **sélectionnée** : le réalisateur la place et l'oriente lui-même (DÉPLACER, ORIENTER, VISER LA SCÈNE, FOV). RÉINITIALISER la ramène à sa pose d'ajout. Elle se diffuse, se prévisualise et reçoit un effet comme C1…C9 ; la grille 3 × 3 du pupitre reste limitée à C1…C9, une caméra ajoutée se sélectionne en cliquant son boîtier.
- **Clic droit sur un boîtier** : « Supprimer Cn », pour toute caméra. La commande est grisée tant que la caméra est à l'antenne, en préparation de passage, en test, verrouillée, en enregistrement ou en lecture de mouvement, en cours de déplacement, projetée, ou si c'est la dernière caméra ; la raison, courte, n'apparaît qu'au survol. Une caméra sélectionnée rend la sélection au plus petit autre numéro avant d'être retirée. Son effet attaché est oublié ; un numéro libéré est réutilisé. Le bouton de la grille d'une caméra C1…C9 supprimée est grisé.
- Au maximum de 18 caméras, l'ajout est grisé. Les ajouts et suppressions ne sont pas conservés au rechargement de la page.
- Textes d'interface courts : le menu n'a ni titre ni note ; le message de régie indique seulement « Cn ajoutée. », « Cn supprimée. » ou la raison d'un refus.

| Caméra | Préréglage initial |
| --- | --- |
| C1 | Plan d'ensemble frontal, scène complète |
| C2 | Plan côté gauche vers chanteur et guitariste |
| C3 | Plan côté droit vers chanteur et bassiste |
| C4 | Plan rapproché chanteur |
| C5 | Plan rapproché guitariste |
| C6 | Plan rapproché bassiste |
| C7 | Plan batterie depuis un côté de l'estrade |
| C8 | Vue haute en plongée sur le plateau |
| C9 | Contrechamp depuis la scène vers le public |

Ces préréglages donnent des plans distincts et testables, sans imposer une précision artistique aux coordonnées.

### 4.3 Édition

1. Cliquer sur un boîtier ou sur un bouton caméra du panneau sélectionne la même caméra. Révision du 16 décembre 2026, à la demande de l'utilisateur : cliquer le boîtier (ou le label) d'une autre caméra la sélectionne et affiche son cadre jaune (axe et frustum) ; un nouveau clic sur le boîtier de la caméra déjà sélectionnée masque le cadre, un troisième le réaffiche, sans passer par « AIDES ». Les aides restent visibles au lancement ; « AIDES » et H gardent leur rôle sur le même réglage.
2. Choisir « DÉPLACER » ou « ORIENTER » affiche le gizmo approprié sur son rig. Un second clic sur le même bouton désactive l'outil (révision de décembre 2026, à la demande de l'utilisateur).
3. Glisser les axes/plans du gizmo déplace la caméra ; glisser les anneaux modifie son orientation. Aucun gizmo d'échelle.
4. Le déplacement utilise le repère monde ; la rotation est locale. Le frustum et tout écran diffusant cette caméra se mettent à jour pendant le geste.
5. Le curseur « FOV » (révision du 15 décembre 2026, à la place des boutons « FOV − » et « FOV + ») règle le champ vertical entre 20° et 90°, au degré près : appuyer place la valeur sous le pointeur, glisser la change en continu. La vue d'observation n'est pas touchée.
6. « VISER LA SCÈNE » oriente la caméra vers le centre des musiciens, sans déplacer son origine. Refuser une cible confondue avec l'origine.
7. « RÉINITIALISER CAMÉRA » restaure uniquement le préréglage de la caméra sélectionnée ; les affectations d'écrans restent actives.

Contraintes initiales : X dans [-35,35], Y dans [0,5;25], Z dans [-35,25]. Écrêter les déplacements aux bornes ; rejeter les coordonnées non finies et les orientations invalides. Le FOV demandé hors bornes est écrêté. Clipping initial proposé : proche 0,1 m, lointain 200 m ; exiger 0 < proche < lointain. Pas de détection de collision avec le décor dans le socle ; l'aide explique qu'une caméra peut traverser un objet et perdre son cadrage.

Pendant un geste, la navigation d'observation est suspendue. Relâchement valide la pose ; Échap annule le geste et restaure la pose antérieure. Perte de focus ou `pointercancel` annule également et réactive les entrées. Sans geste actif, Échap quitte l'outil d'édition sans effacer la sélection. La caméra reste sélectionnable depuis le panneau même si son boîtier est masqué par le décor.

**Aperçu caméra et navigation façon Blender (ajout du 16 décembre 2026, à la demande de l'utilisateur).** Le bouton « Aperçu caméra » de l'en-tête ouvre une fenêtre déplaçable (barre de titre ; double-clic : retour en place) qui montre l'image de la caméra sélectionnée, en direct ou non, pour vérifier un plan avant de le diffuser ou de le projeter. C'est le remplaçant applicatif du moniteur T16, dont le tableau latéral n'existe plus dans l'application.

- Une liste choisit n'importe quelle caméra, ajoutées comprises ; c'est la sélection du pupitre. Une pastille indique « Hors antenne » ou où l'image est vue (« À l'antenne · écrans 1, 3 », « projetée ») ; les écrans du concert ne changent pas.
- Dans l'image, comme dans Blender avec la caméra verrouillée sur la vue : glisser (bouton gauche ou milieu) fait tourner la caméra autour d'un pivot placé devant elle (le centre de la scène vu dans l'axe, entre 2 et 40 m ; 10 m si la scène est derrière), horizon droit, élévation limitée à ±85° ; **Maj** + glisser fait un panoramique dans le plan de l'image (la scène suit le pointeur) ; **Ctrl** + glisser fait un travelling dans l'axe (vers le haut : en avant) ; la molette avance ou recule d'un dixième de la distance au pivot (au moins 25 cm). La touche est lue au début du geste.
- Chaque geste est une transaction de l'éditeur, comme un gizmo : bornes de l'espace caméra, Échap ou perte de focus pendant le geste remettent la pose de départ, caméra participant à un passage refusée avec son explication, diffusion bloquée pendant le geste. Une caméra à l'antenne bouge en direct sur ses écrans.
- « Diffuser » est la commande DIFFUSER du pupitre (même effet, mêmes refus) ; « Projeter » est « Projeter Cn » du clic droit (jamais C1).
- L'image est un flux hors direct 960 × 540 de la caméra choisie, rendu seulement quand la fenêtre est ouverte, affiché sur un plan devant l'observateur exactement sous la zone vidéo de la fenêtre ; il n'est filmé par aucune caméra ni par la projection.

**Enregistrement des mouvements de caméra (ajout de décembre 2026, à la demande de l'utilisateur).** Un mouvement fait à la main sur une caméra peut être gardé puis rejoué, sur elle ou sur une autre.

- Appuyer sur DÉPLACER ou ORIENTER pose la question « Enregistrer le mouvement de Cn ? ». « Ne pas enregistrer » laisse l'édition normale ; un second appui sur l'outil retire la question.
- Pendant l'enregistrement, déplacements, rotations, FOV, VISER LA SCÈNE et RÉINITIALISER sont gardés ; les attentes sont raccourcies à 0,5 s et un geste annulé par Échap n'est pas gardé.
- L'enregistrement se termine seul 1,5 s après la fin des gestes (l'outil se désactive), ou tout de suite par un second clic sur l'outil, Échap, le choix d'une autre caméra ou « Arrêter l'enregistrement » ; 120 s au plus. Les mouvements sont nommés `movement_1`, `movement_2`…
- « ▶ Cn » rejoue toujours le même mouvement : sur la caméra d'origine depuis le point de départ enregistré, sur une autre caméra depuis sa propre position et dans sa direction. « Diffuser » envoie d'abord la caméra sur les écrans cibles avec son effet, puis joue le mouvement à l'antenne. La caméra garde sa pose finale ; RÉINITIALISER la ramène.
- 50 mouvements au plus, gardés dans ce navigateur seulement. Le mouvement est borné à l'espace des caméras mais ne vérifie pas les obstacles, comme l'édition.

**Galerie des mouvements enregistrés (révision du 16 décembre 2026, à la demande de l'utilisateur).** Les mouvements enregistrés (DÉPLACER ou ORIENTER, puis « Enregistrer ») ne sont plus dans une liste dépliante : le bouton « Mouvements enregistrés » de l'en-tête, sous « Aperçu caméra », ouvre une galerie fermable, comme celle des effets de transition. Le bouton n'apparaît qu'une fois un mouvement enregistré (ou pendant l'enregistrement : REC) et indique leur nombre.

- Chaque mouvement est une carte : un aperçu animé, son nom, la caméra d'origine et la durée, puis « ▶ Cn » (l'appliquer à la caméra sélectionnée), « Diffuser » et × (supprimer), inchangés.
- La galerie a la taille de celle des effets. Les cartes rapetissent quand les mouvements s'ajoutent : 2 par ligne jusqu'à 2 mouvements, 3 pour 3, puis 4 par ligne au-delà, à la taille par défaut des vignettes d'effets ; elles forment alors une liste qui défile, comme les effets. Les cartes réduites passent le nom sur deux lignes et « Diffuser » sous « ▶ Cn » et ×.
- L'aperçu montre ce que la caméra d'origine a filmé pendant le mouvement : 12 images fixes réelles de la scène, du point de départ à la pose finale, rejouées en boucle sur la durée du mouvement ramenée entre 2 et 5 s, avec une barre d'avancement. Elles sont calculées une seule fois, l'une après l'autre et seulement galerie ouverte, par une caméra temporaire qui ne filme que le concert (ni aides, ni pupitre, ni surfaces vidéo) ; l'image reste celle de l'enregistrement, même si la caméra a bougé depuis.
- La carte du mouvement en lecture est surlignée. La question d'enregistrement et « Arrêter l'enregistrement » restent inchangées.
- La galerie se déplace en glissant sa barre de titre ; sa place est gardée dans ce navigateur, même fermée ; un double-clic sur la barre la remet en place.

## 5. Panneau de réalisation et diffusion

### 5.1 Interface 3D

**Pupitre superposé et panneau d'état plié (ajout du 14 décembre 2026, à la demande de l'utilisateur).** Dans l'application, le pupitre 3D n'est plus posé dans le concert : il s'affiche par-dessus la vue, comme une fenêtre, à 41 % de la hauteur de la vue, en bas à droite par défaut. Il est **masqué au lancement**. Le bouton « Pupitre de régie », sous « Effets de transition », l'ouvre et le referme ; il est surligné en jaune quand le pupitre est ouvert. Le pupitre se **déplace n'importe où** en glissant son boîtier (hors touches), reste entièrement visible, garde sa place au rechargement et revient en place par un double-clic sur son boîtier. Il suit l'observateur, n'est jamais masqué par le concert et reste exclu de tous les flux ; il n'est plus un obstacle des trajets, et sa place au sol est rendue au public (toujours 144 spectateurs par défaut, répartis aussi sur cette zone ; visible dans la projection). Le panneau d'état en bas à gauche (« Sélection : Cn ») est **plié au lancement** ; le déplier reste le choix de l'utilisateur. Les pages de test avec tableaux latéraux gardent le pupitre posé dans le concert. L'aide ouverte se ferme d'**un clic n'importe où en dehors de son texte** ; ce clic sert seulement à fermer (il ne sélectionne rien, ne déplace pas la vue et n'appuie sur aucune touche), tandis qu'un clic dans le texte la laisse ouverte.

Panneau spatial assez grand pour lire les labels depuis la vue initiale sur un viewport de 1280 × 720. Il comporte :

- Une grille 3 × 3 de boutons numérotés 1 à 9, titrée « CAMÉRAS ».
- Une rangée de boutons 1 à 3, titrée « ÉCRANS CIBLES », avec les labels Gauche, Droite, Centre.
- Les commandes « TOUS LES ÉCRANS », « DIFFUSER », « DÉPLACER », « ORIENTER », le curseur « FOV », « VISER LA SCÈNE », « RÉINITIALISER CAMÉRA », « AIDES » et « PAUSE/REPRENDRE ».
- Une zone d'état : « Caméra sélectionnée : Cn », FOV, cibles cochées et trois lignes « Écran n ← Cn » ou « Sans signal ».

La caméra sélectionnée a un contour et le texte « SÉLECTION ». Les cibles portent une coche ; les caméras effectivement diffusées portent un indicateur « EN DIFFUSION ». Une légende explique ces états sans dépendre uniquement des couleurs. Les commandes indisponibles sont visiblement désactivées avec une explication textuelle.

La régie est visible dans la vue principale ; elle n'apparaît dans aucune image de captation. Révision du 16 décembre 2026, à la demande de l'utilisateur : l'étiquette d'état en haut à droite (« WebGL2 · Prêt à explorer ») n'est plus affichée ; elle reste annoncée aux lecteurs d'écran et ne réapparaît qu'en cas d'erreur de démarrage ou de rendu. La zone de statut affiche les erreurs de commande sans fenêtre bloquante. L'aide 2D complémentaire reste discrète et ne remplace pas les boutons 3D.

**En-tête de l'application (révisions du 29 novembre au 16 décembre 2026, à la demande de l'utilisateur).** Sous le titre, en haut à gauche, les boutons s'empilent dans cet ordre, alignés sur le titre et de même largeur : « Effets de transition » (avec l'effet de la caméra sélectionnée, « Aucun » sinon), « Pupitre de régie », « Aperçu caméra », puis « Mouvements enregistrés » (absent tant qu'aucun mouvement n'existe). Chacun ouvre et referme sa fenêtre. Les textes visibles restent courts ; les explications passent par les info-bulles. Révision du 17 décembre 2026 (fusion avec les décors d'Aya) : au-dessus de ces boutons, une rangée « Atelier | Importer | VR » occupe la largeur de la colonne (trois boutons égaux, écart 6 px). Le sélecteur de fichier natif n'est plus visible : tout le bouton « Importer » l'ouvre. Les phrases d'état du décor et de la VR passent dans les info-bulles (« Atelier de décors · nom du décor », état du casque sur « VR ») ; seule une erreur de décor reste écrite sous les boutons. Le volet repliable « Écrans du décor · n » suit la colonne. Seconde révision du même jour, à la demande de l'utilisateur (« qu'on distingue les choses, et les mêmes tailles ») : la colonne forme deux groupes, **DÉCOR** (rangée Atelier / Importer / VR, puis « Écrans du décor ») et **RÉGIE** (Effets de transition, Pupitre de régie, Aperçu caméra, Mouvements enregistrés). Chaque groupe porte un titre court et une couleur (vert pour le décor ; bleu et ambre pour la régie). Tous les contrôles ont la largeur de la colonne et la même hauteur, y compris « Écrans du décor », qui débordait. Le sur-titre, le sous-titre et les titres de groupe reposent sur un petit fond sombre, et les textes ont une ombre : ils restent lisibles sur un décor clair (ciel). Le cadre sombre de la branche décors est rendu transparent. Avant cette révision, l'en-tête fusionné recouvrait la gauche de la scène (écran 1, caméra C2).

### 5.2 Règles de sélection et routage

- Démarrage : C1 sélectionnée, écran 1 seul coché, trois écrans diffusant C1. Les commandes d'édition sont inactives tant qu'aucun outil n'est choisi.
- Cliquer un bouton caméra remplace la sélection et le gizmo actif ; ne change aucune affectation.
- Cliquer un bouton écran inverse uniquement son appartenance à l'ensemble des cibles. Un ensemble vide est autorisé ; « DIFFUSER » est alors désactivé.
- « TOUS LES ÉCRANS » sélectionne les trois cibles, de façon idempotente.
- « DIFFUSER » capture la caméra sélectionnée, les cibles et les réglages du passage. La table validée change en une commande atomique après présentation finale ; pendant un effet, les anciennes routes restent indiquées avec les participants et la progression. Les autres écrans conservent leur affectation. Les cibles restent cochées après le passage.
- Une nouvelle affectation identique est un succès sans création de ressource supplémentaire.
- Un ID caméra ou écran invalide provoque un refus sans modification partielle.
- Hors verrou de transition, une modification de pose ou de FOV se voit sur tous les écrans diffusant cette source, sans nouvelle coupe. Pendant un passage, les caméras participantes sont verrouillées ; les autres restent éditables.
- Une erreur technique de création d'un flux conserve les affectations précédentes et affiche un message. Au démarrage, un flux indisponible laisse les écrans « Sans signal » avec un état d'erreur explicite.

**Écrans ajoutés par un autre code (ajout du 16 décembre 2026, à la demande de l'utilisateur).** L'application n'offre pas de commande pour ajouter un écran : un autre code, combiné au projet, peut en poser dans la scène. La régie les **détecte** et les branche d'elle-même, sans autre réglage.

**Écrans du décor (révisions du 17 décembre 2026, fusion avec les décors d'Aya).** Première version : les écrans du décor partageaient les sorties 1 à 3 sans touche au pupitre. Seconde version, à la demande de l'utilisateur (« pourquoi l'ajout d'un nouvel écran n'apparaît pas sur le pupitre, et les connexions qui vont avec », choix « tous indépendants ») : chaque écran vidéo du décor (`videoChannel` différent de 0) est un écran du pupitre, numéroté 1, 2, 3… dans l'ordre du décor (six au plus). Il a sa touche « ÉCRAN n » dans ÉCRANS CIBLES, sa ligne « Écran n ← Cn » et sa propre route, et il est pris en compte par DIFFUSER, TOUS LES ÉCRANS, les effets, la séquence et la projection. Les écrans 1 à 3 du décor reprennent les écrans 1 à 3 de la régie, masqués, dont ils empruntent le matériau ; les écrans 4 à 6 sont adoptés comme des écrans ajoutés. Avec un décor de n écrans, le pupitre ne montre que les écrans 1 à n. Un écran retiré du pupitre revient, si un décor suivant en a besoin, avec l'image du plus petit écran à l'antenne. Sans décor, ou avec un décor sans écran vidéo, le pupitre montre GAUCHE, DROITE, CENTRE. « Couleur / texture » retire un écran du pupitre, et les suivants avancent d'un numéro. Les écrans posés par un autre code restent détectés à côté. Ce choix s'écarte de la consigne du tuteur « garder trois sorties vidéo ». Voir la [décision 0010](docs/decisions/0010-ecrans-du-decor-et-ecrans-ajoutes.md).

- **Contrat** : un maillage de la scène est un écran du concert dès que ses métadonnées portent `category: 'video-surface'`, comme les trois écrans d'origine. `screenName` (facultatif) donne le nom affiché sous son numéro sur le pupitre ; `screenId` (facultatif) demande un numéro, accordé s'il est libre, sinon l'écran prend le plus petit numéro libre (4, puis 5…). La marque peut être posée juste après la création du maillage : elle est cherchée pendant 300 images. Les cadres et supports à filmer portent `category: 'concert'`.
- **Branchement** : la surface reçoit un matériau non éclairé de la régie (le sien lui est rendu si l'écran est oublié alors que le maillage existe encore). L'écran montre aussitôt l'image du premier écran à l'antenne (coupe), ou l'attend si un passage est en cours. Il entre dans la table de routage, DIFFUSER, TOUS LES ÉCRANS, les effets 2D, le trajet virtuel, la spirale, la séquence (ajouté à la fin de l'ordre choisi ; ORDRE DES ÉCRANS propose les rotations dans les deux sens), le test hors direct et la projection générale. Il n'est filmé par aucune caméra de captation (pas de boucle).
- **Pupitre** : une touche par écran dans ÉCRANS CIBLES (numéro et nom, en majuscules, 12 caractères au plus), sur une seule rangée ; à partir de quatre écrans, les touches se partagent la même largeur. Une ligne « Écran n ← Cn » par écran. Le message du pupitre annonce « Écran n ajouté : prêt pour la diffusion. ».
- **Budget** : chaque écran au-delà de trois autorise une caméra distincte de plus à l'antenne (et en passage). **Six écrans au plus** : un septième est refusé avec son explication et reste hors régie.
- **Retrait** : quand le maillage est détruit, l'écran quitte la régie (routes, cibles, touche, ligne) ; un passage en cours l'ignore et se termine sur les autres écrans ; une source que plus aucun écran ne montre est libérée.

### 5.3 Contrat visuel et technique des flux

Il s'agit d'images recalculées de la scène courante, pas de vidéos préenregistrées. Le flux ne contient ni boîtiers de caméras, ni frustums, ni gizmos, ni panneau, ni surfaces vidéo des écrans. Les cadres et structures des écrans peuvent être filmés. Toutes les surfaces vidéo sont exclues, même si elles utilisent une autre source, afin d'éviter les boucles indirectes.

Une RTT partagée par source diffusée, initialement 1024 × 576, format 16:9. Le réglage « Qualité vidéo » du panneau d'aide propose Standard (1024 × 576) ou Réduite (512 × 288) : le changement garde les affectations, remplace les images ensemble quand le nouveau profil est prêt, conserve les images précédentes si une source échoue, et il est désactivé pendant un passage. Dans le socle, au plus trois RTT actives pour les écrans ; les neuf caméras existent sans imposer neuf passes vidéo. Le budget supplémentaire de la phase transitions est défini en section 5.4. La caméra d'observation reste indépendante. La création d'une source et sa première image précèdent la bascule visible, au plus tard à l'image de présentation suivante après disponibilité ; une erreur de préparation annule la commande de routage.

Le socle T00 à T11 n'avait pas de moniteur de prévisualisation. Depuis T16, le moniteur hors direct permet d'inspecter un cadrage sans le diffuser ; il compte explicitement comme consommateur partagé ou distinct selon la section 5.4.

### 5.4 Nouvelle phase — Transitions et préparation du plan suivant

**Statut : contrats T12, effets 2D T13 à T15, prévisualisation T16, trajets T17 et chorégraphie T18 validés selon leurs rapports.** Les douze passages sont disponibles, avec aperçu et test sur le moniteur hors direct, ordre et délai au pupitre. La recette finale de stabilité et de performance matérielle est déplacée à T25. Les limites à trois passes figurant dans les décisions historiques concernent la coupe du socle ; les effets 2D, les coupes décalées et l'aperçu autorisent quatre sources actives, les trajets cinq. L'architecture et les bonnes pratiques distinguent l'implémentation de la cible ; la [décision 0006](docs/decisions/0006-transitions-previsualisation-et-budgets.md) consigne les contrats, budgets, politique de couleurs et propriété des effets.

#### 5.4.1 Intention et catalogue

Apprendre à choisir un plan, le moment du changement et son traitement visuel. Un effet spectaculaire attire l'attention sur le passage ; il ne garantit pas que le changement devienne imperceptible. Les raccords et le choix des cadrages restent des techniques de réalisation manuelles.

| Mode / identifiant stable | Comportement attendu | Exemple pédagogique |
| --- | --- | --- |
| Coupe / `cut` | Remplacement direct après préparation de B ; fonctionnement du socle conservé | Entrée du solo, accent musical |
| Fondu enchaîné / `dissolve` | Mélange des images A et B, toutes deux en direct | Plan général vers chanteur, passage calme |
| Fondu au noir / `dip-black` | A descend au noir, puis B apparaît ; noir au milieu de la durée | Fin de morceau ou changement d'ambiance |
| Volet / `wipe` | B est révélée par un bord progressif et adouci (fondu sur 8 % de l'image, ajout du 14 décembre 2026) ; directions gauche, droite, haut, bas | Passage graphique simple |
| Rolling Cubes / `rolling-cubes` | Une grille de blocs donne l'illusion de pivoter pour révéler B | Scénographie dynamique |
| Mosaïque / `mosaic` | Des cases révèlent B dans un ordre déterministe | Fragmentation graphique |
| Grid Morph / `grid-morph` | Une grille déforme les deux images pendant leur remplacement | Transformation visuelle stylisée |
| Glitch / `glitch` | Décalages et distorsions temporaires, sans clignotements plein écran répétés | Accent visuel bref |
| Zoom de transition / `zoom` | Transformation de l'image accompagnant le remplacement par B | Accent dynamique, sans modifier le FOV des caméras |
| Volet de luminance / `luma-wipe` | Un masque procédural de luminance révèle B | Apparition par zones claires ou sombres |
| Trajet virtuel / `virtual-travel` | Un point de vue temporaire rejoint le cadrage B depuis A | Déplacement continu dans le concert |
| Spirale aérienne / `drone-spiral` | Vue aérienne, tour complet autour de l'artiste en descendant, plan large tenu, puis avancée jusqu'au cadrage B | Grand mouvement d'ouverture ; voir la [décision 0008](docs/decisions/0008-spirale-aerienne.md) |
| Écran partagé / `split` | A et B apparaissent côte à côte, puis B occupe tout l'écran | Montrer deux musiciens pendant le passage |

Paramètres des grilles T14 : 8 × 4 cases, graine 0 et intensité 0,3 par défaut. Borner la grille à 1…32 colonnes et 1…18 lignes, la graine entière à 0…2³²−1 et l'intensité à 0…1. Le pupitre propose les grilles 4 × 2, 8 × 4, 16 × 9 et 32 × 18, des touches de graine −/+ et une intensité par pas de 0,1 avec retour à zéro après 1. La page RÉGLAGES GRILLE remplace les commandes effet/durée ; RETOUR EFFETS les retrouve et ANNULER TRANSITION reste accessible.

Le calendrier des cases est déterministe, avec départs répartis sur les premiers 40 % et progression locale sur 60 % de la durée. Le hash entier, son repli de graine dans 4 093 valeurs et ses collisions possibles sont définis dans la [décision 0006](docs/decisions/0006-transitions-previsualisation-et-budgets.md). Rolling Cubes simule un quart de tour orthographique et utilise l'intensité comme relief d'ombrage ; Mosaïque utilise un petit fondu local et ne propose pas d'amplitude ; Grid Morph déplace les UV de A/B en sens opposés, jusqu'à 0,8 × intensité case. Les bords de cases et les extrémités temporelles annulent la déformation ; les UV restent dans l'image. Aucun mesh ni RTT par case.

Ces noms définissent les comportements du projet et n'imposent aucune bibliothèque. Les variantes graphiques exactes doivent être fixées par captures de référence lors de leur tâche. Le zoom est un effet 2D ; le trajet virtuel est un mouvement 3D. Pour l'écran partagé, conserver le ratio des images avec bandes si nécessaire, sans étirement ni perte implicite de cadrage.

Variantes retenues à T15 : le Glitch décale horizontalement des bandes en huit phases déterministes, avec enveloppe nulle au départ et à l'arrivée, déplacement maximal de 0,08 × intensité largeur d'image et UV bornées ; il n'ajoute aucun flash ni multiplicateur de luminosité. Le nombre de bandes utilise les lignes de la grille. Le Zoom mélange A/B avec progression douce et transforme leurs UV autour du centre ; ses échelles sont `1 + intensité × progression douce` pour A et `1 + intensité × (1 − progression douce)` pour B. Aucun FOV ni pose de caméra ne change.

Le volet de luminance utilise un bruit de valeurs interpolé sur la grille, normalisé entre 0 et 1 et déterminé par la graine ; les zones claires révèlent B en premier. L'intensité règle une douceur de seuil de 0 à 0,1, avec seuil dur à zéro. Le seuil dépasse les bornes du masque aux extrémités pour éviter une apparition brusque. L'écran partagé réserve le premier quart de la durée à l'ouverture de B, la moitié centrale aux deux images à parts égales, puis le dernier quart à l'agrandissement de B. Chaque image est ajustée dans sa région avec la même échelle X/Y et des bandes noires définies, en conservant son cadrage complet. Ces paramètres restent capturés à DIFFUSER ; le partage n'a pas de réglage supplémentaire hors durée.

#### 5.4.2 Commandes et états de la régie

- Ajouter au panneau 3D le choix « TRANSITION », « DURÉE − / + », « PRÉVISUALISER », « ANNULER TRANSITION » et le mode de passage « SIMULTANÉ / DÉCALÉ ». Une pagination thématique est autorisée si tous les boutons ne restent pas lisibles à 1280 × 720. L'aide 2D explique les modes et durées.
- Au démarrage, `cut` est choisi. Pour les effets 2D, durée par défaut de 600 ms, réglable de 100 à 3 000 ms par pas de 100 ms. Pour `virtual-travel`, 2 000 ms par défaut, de 500 à 10 000 ms par pas de 500 ms. La coupe a une durée effective nulle. Refuser les valeurs non finies et les modes inconnus ; écrêter les durées finies aux bornes du mode.
- Changer la sélection, les cibles ou les réglages prépare le prochain passage sans modifier les écrans. « DIFFUSER » capture destination, cibles, mode, paramètres, durée et ordre de passage au moment de la commande.
- La zone d'état distingue « Préparation », « Transition Cn → Cm : n % », « En diffusion », « Annulée » et « Erreur ». Pendant le mélange, indiquer les deux sources participantes ; l'affectation validée demeure A jusqu'à la présentation finale de B. Les écrans non ciblés restent inchangés.
- Une seule opération de diffusion est active pour toute la régie. Une deuxième commande est refusée explicitement, sans file cachée. Les sélections peuvent préparer la suivante sans retoucher l'opération en cours.
- Si toutes les cibles diffusent déjà B, succès immédiat sans effet ni nouvelle ressource. Dans un ensemble mixte, seules les cibles dont la source change participent à la transition. Un état « Sans signal » utilise une image procédurale définie comme départ, sans lire de texture absente.
- Pendant une transition, interdire les commandes modifiant la pose, le FOV ou le préréglage des caméras participantes ; les autres caméras restent éditables. Refuser le lancement pendant un drag actif. Désactiver le changement de profil vidéo pendant l'opération, avec explication.
- « ANNULER TRANSITION » restaure ensemble les affectations antérieures des cibles, y compris celles déjà passées en mode décalé. Une erreur de préparation ne modifie aucun écran. Une erreur pendant le passage restaure les routes précédentes et affiche sa cause ; si une ancienne source est elle-même indisponible, afficher « Sans signal » avec erreur explicite.
- Les transitions possèdent une horloge injectable indépendante de celle du concert. La pause du spectacle ne les arrête pas. Le masquage de l'onglet suspend leur horloge sans rattrapage au retour ; un simple blur ne les annule pas. Le démontage annule et libère toutes les ressources temporaires. Échap conserve les règles d'édition existantes ; l'annulation de transition utilise sa commande dédiée.

**Galerie des effets de transition (ajout du 29 novembre 2026, à la demande de l'utilisateur).** Cette révision remplace, pour l'application, la page TRANSITIONS du pupitre 3D et le choix initial de `cut` décrits ci-dessus :

- Le bouton « Effets de transition » de l'en-tête ouvre une galerie HTML en haut à droite ; un nouvel appui, × ou Échap (dans la galerie) la ferme. Elle ne bloque pas la régie : caméras, écrans cibles et DIFFUSER restent utilisables sur le pupitre.
- Chaque effet est une carte avec une vignette animée, classée en Essentiels, Grilles, Graphiques et Trajet ; le survol affiche une phrase d'explication. Galerie ouverte, cliquer une caméra fait rejouer chaque vignette avec deux images fixes réelles : A, la source du premier écran coché, et B, la caméra sélectionnée (prises au moment du choix, sans suivre le concert). Si le système demande moins d'animations, A et B sont montrées côte à côte, sans mouvement.
- **Un effet par caméra** : cliquer une carte choisit l'effet pour la caméra sélectionnée ; recliquer la même carte l'enlève. Aucun effet n'est choisi par défaut : une caméra sans effet passe à l'écran par une coupe directe. Chaque caméra garde son effet et ses réglages (durée, direction, grille) ; la ligne sous le titre confirme « Effet de Cn : … » et « Autres caméras » rappelle ceux des autres. Supprimer une caméra oublie son effet.
- En haut de la galerie, sous l'effet choisi : DURÉE − / +, DIRECTION (volet), RÉGLAGES GRILLE ou RÉGLAGES EFFET (BANDES, GRAINE −/+, AMPLITUDE ou RELIEF, DÉTAIL DU MASQUE, DOUCEUR selon l'effet), POINTS DU TRAJET, SÉQUENCE (avec le pourcentage de chaque écran pendant la diffusion) et ANNULER TRANSITION. Un réglage grisé reste cliquable et explique pourquoi il ne s'applique pas. Rien ne part à l'antenne avant DIFFUSER ; pendant le passage, les caméras participantes portent « EN TRANSITION ».

#### 5.4.3 Composition des images et ressources

- Pour un effet 2D, composer les textures A et B sur les surfaces vidéo uniquement, sans effet sur la vue d'observation. Les deux flux restent animés durant le passage, même si A n'est plus la destination finale d'aucun écran. Aucun gel caché d'une ancienne image pour tenir le budget.
- À progression 0, retrouver exactement A ; à progression 1, exactement B. Le fondu enchaîné utilise une progression continue et monotone ; depuis le 14 décembre 2026, fondu, fondu au noir et volet suivent une progression douce (smoothstep) et chaque cube de Rolling Cubes démarre et s'arrête en douceur ; les autres effets ont des paramètres bornés et un résultat déterministe à temps et graine identiques. Pas de pixel non initialisé, d'inversion UV, d'étirement, de récursion ou de saut de couleur aux extrémités. Le noir intermédiaire de `dip-black` est intentionnel.
- Une seule source B est demandée par commande. Avec au plus trois anciennes sources, autoriser au maximum **quatre RTT de captation actives pendant une transition 2D**, puis revenir à trois au plus. Partager chaque RTT entre ses consommateurs ; les surfaces composent les textures sans imposer une RTT de composition supplémentaire par écran.
- Le trajet virtuel est exécuté séquentiellement par écran : au maximum trois anciennes sources, une source B et un point de vue temporaire, soit **cinq RTT de captation actives** au pic. Leurs durées de possession sont explicites, même si certaines ressources peuvent être réutilisées.
- La prévisualisation décrite ci-dessous est suspendue et sa consommation distincte libérée avant la préparation d'une diffusion. Hors transition, elle ajoute au maximum une source aux trois sources du direct, soit quatre RTT de captation actives. Lors du remplacement de l'aperçu, suspendre son ancienne source distincte avant de préparer la suivante, en conservant sa texture et son ID pour récupération. Suspendre aussi l'aperçu pendant un changement de profil vidéo au repos, puis le rétablir. Aucun cumul non borné entre prévisualisation, préparation et trajet.
- Compter séparément les passes de scène, les textures allouées et la composition sur les écrans. Les plafonds ci-dessus portent sur les passes de captation ; toute allocation temporaire supplémentaire doit être documentée dans la décision T12 et vérifiée. Conserver les exclusions de captation du socle pour tous les nouveaux flux.
- Préparer les shaders, textures et premières images nécessaires avant le départ. Conserver les anciennes ressources jusqu'à la première présentation finale réussie ; revenir à l'état antérieur en cas d'échec. Une ressource partagée n'est détruite qu'après le départ de son dernier consommateur, à un point sûr du rendu.
- Commencer par des effets procéduraux locaux ; toute reprise de shader, masque ou bibliothèque externe exige provenance et licence documentées. Vérifier les API de la version BabylonJS installée avant l'implémentation ; aucune signature ni dépendance nouvelle n'est présumée ici.

#### 5.4.4 Prévisualisation avant diffusion

Un moniteur sur le pupitre montre la caméra sélectionnée après activation de « PRÉVISUALISER », sans changer le direct. Il est exclu de tous les flux. La sélection suivante remplace son aperçu après disponibilité ; les échecs conservent l'aperçu précédent avec son ID clairement affiché et un message d'erreur.

À T16, l'extension gauche porte aussi « MASQUER L'APERÇU » et « ARRÊTER LE TEST ». Les textes distinguent demande, source réellement liée, référence, test, suspension et erreur. Le test couvre les onze passages 2D et, depuis T17, le trajet décrit ci-dessous. Une affectation identique interrompt un éventuel test sans recréer la texture de l'aperçu simple. Les gardes de drag sont vérifiées avant suspension et les participants sont verrouillés dès l'attente de préparation.

Un mode « TESTER L'EFFET » joue l'effet choisi uniquement sur le moniteur à partir de la source de l'écran cible de référence : plus petit ID ciblé, indiqué textuellement. Il utilise les sources du direct partagées et au plus une source sélectionnée supplémentaire. Sans cible, la prévisualisation simple reste possible, mais le test de transition est désactivé. Le trajet est testé pour ce seul écran avec la même politique de budget que la diffusion, après suspension de l'aperçu simple. Aucun aperçu ne modifie les routes, les poses de C1…C9 ou la caméra d'observation. La diffusion interrompt le test et restaure l'aperçu simple à sa fin ou après annulation.

**Retrait des tableaux latéraux (révision du 30 novembre 2026, à la demande de l'utilisateur).** L'application n'affiche plus les deux tableaux à gauche du pupitre (« PRÉPARATION · HORS DIRECT » et « PROJECTION · IMAGE PUBLIQUE »). PRÉVISUALISER, TESTER L'EFFET, MASQUER L'APERÇU, ARRÊTER LE TEST, APERÇU PROJECTION et les gestes dans l'aperçu de projection n'y sont donc plus accessibles ; leur code et leurs contrats restent, couverts par les tests et activés dans les pages de test. SORTIE, PROJETER, le profil de projection et l'autorisation d'un appareil sont dans le panneau d'état HTML en bas à gauche ; le cadrage se fait sur la page PROJECTION du pupitre et se voit en projetant vers une fenêtre locale. L'« Aperçu caméra » de l'en-tête (section 4.3) remplace le moniteur hors direct pour vérifier un plan.

#### 5.4.5 Trajet virtuel et chorégraphie multiécran

Le trajet emploie une caméra temporaire hors numérotation 1…9, sans commandes de navigation. Ses positions et FOV sont interpolés avec départ et arrivée progressifs ; ses orientations utilisent une interpolation quaternion par le chemin court. Les poses de départ et d'arrivée sont capturées au lancement, sans modifier les préréglages ni les rigs. La dernière image temporaire correspond au cadrage B, puis le flux B prend le relais sans saut visible.

Prévoir un trajet direct et des points de passage réglables avant lancement. Valider l'enveloppe du mouvement contre le sol et les volumes d'obstacles explicitement déclarés (plateau, structures, écrans et pupitre), avec une marge documentée. Refuser un trajet bloqué et proposer une coupe ou un effet 2D ; ne jamais changer silencieusement de mode. Les occultations par d'autres objets restent possibles et doivent être visibles en prévisualisation. Le système ne promet pas une recherche automatique universelle de chemin ni une visibilité permanente du sujet.

Révision du 14 décembre 2026, à la demande de l'utilisateur : le trajet suit une courbe lisse qui passe par les points sans s'y arrêter, avec repli sur les segments droits si seule la courbe touche un obstacle (détail dans T17). Les points se règlent dans la galerie (POINTS DU TRAJET) : AJOUTER UN POINT crée d'abord le milieu entre départ et arrivée puis copie le dernier point, POINT SUIVANT, AXE X/Y/Z, −/+ 0,5 m et SUPPRIMER POINT ; trois points au plus. Marge d'obstacle : 25 cm plus l'enveloppe optique proche.

Pour les effets 2D, le mode simultané lance toutes les cibles sur la même horloge, chacune depuis sa source A vers B. Le mode décalé utilise par défaut Centre → Gauche → Droite, filtré selon les cibles ; le panneau permet de choisir l'ordre. Chaque passage commence après la fin du précédent et un délai réglable de 0 à 1 000 ms, par pas de 100 ms, nul par défaut. Le trajet virtuel impose cette séquence même si « SIMULTANÉ » avait été choisi, avec explication avant lancement. L'opération complète reste unique et annulable jusqu'à sa dernière présentation.

La spirale aérienne (ajout du 30 novembre 2026) emploie la même caméra temporaire et le même plafond de cinq captations. Elle dure 8 500 ms par défaut, de 4 000 à 10 000 ms par pas de 500 ms. Toutes les cibles montrent simultanément la même vue, puis B. Elle part de sa propre vue aérienne, sans raccord avec A, et finit exactement sur B. La courbe complète est validée contre les obstacles déclarés avant lancement.

#### 5.4.6 Situations de réalisation à enseigner

| Situation | Proposition de plans et de passage |
| --- | --- |
| Début du concert | Plan général, puis chanteur à son entrée |
| Couplet calme | Plan rapproché, fondu modéré vers un autre cadrage |
| Début d'un solo | Coupe sur le guitariste ou le batteur au moment de son intervention |
| Refrain énergique | Coupes sur les accents, alternance groupe, chanteur et public |
| Applaudissements | Scène → public → plan général tenu |
| Fin de morceau | Plan général puis fondu au noir |
| Deux plans trop proches | Intercaler un plan du public ou de la batterie pour éviter un saut de cadrage |
| Continuité de geste | Préparer deux cadrages cohérents puis couper pendant le même mouvement |
| Coupe masquée | Préparer une sortie et une entrée derrière un obstacle ou un panoramique rapide cohérent |
| Scénographie | Rolling Cubes, Mosaïque, Grid Morph, écran partagé ou passage décalé entre écrans |

Ces exemples sont des exercices manuels, pas une synchronisation musicale automatique. Le projet n'a pas de son ni d'analyse de rythme. Les raccords dans le mouvement, par obstacle et par panoramique rapide sont documentés comme pratiques ; leur détection ou génération automatique n'est pas requise.

### 5.5 Phase projection — caméra générale et confort de réalisation (cible T19 à T24)

**Image générale et aperçu dédié implémentés à T20, cadrage confortable à T21, écran externe et fenêtre locale à T22, récepteur réseau local à T23 ; consolidation, profils et mesures à T24.** Le réalisateur dispose d'une caméra générale nommée « Caméra de projection », indépendante de l'observateur, de C1…C9 et du trajet temporaire. Elle n'est ni sélectionnable dans la grille 1…9, ni affectable aux écrans 1…3. Aucun boîtier, label, frustum ou gizmo ne matérialise sa présence dans le concert. Son image initiale montre le plateau, les musiciens et les trois écrans, sans prétendre cadrer tous les objets du monde à tout instant.

#### 5.5.1 Image destinée au public

- La sortie montre le concert animé **avec les images réellement présentées sur les trois écrans**, y compris leurs transitions. Elle exclut régie, boutons, aides, rigs, moniteur hors direct et diagnostics. Les commandes et états restent sur l'ordinateur du réalisateur.
- Cette sortie possède une liste de rendu distincte de celle des captations : les exclusions de la section 5.3 restent inchangées pour C1…C9 et la caméra temporaire. La projection ne devient jamais une source des écrans du concert ; le graphe est captations → écrans → projection, sans boucle.
- Une seule image générale 16:9 est partagée entre aperçu local et destination. Les formats différents conservent le cadrage complet avec bandes, sans étirement. La sortie est publiée après une première image valide ; une préparation en échec ne remplace pas le direct existant.
- Au premier lot, une seule destination active à la fois : écran externe ou appareil récepteur. Un changement de destination est explicite et conserve la précédente jusqu'à disponibilité de la nouvelle lorsque possible. La projection locale seule et l'aperçu de cadrage restent possibles sans périphérique externe.

#### 5.5.2 Commandes confortables et indépendantes

Une page « PROJECTION », accessible depuis la régie (révision du 16 décembre 2026, à la demande de l'utilisateur : la touche du haut du pupitre nomme la page affichée dessous, « ÉDITION » ou « PROJECTION », surlignée sur la page PROJECTION ; un clic passe à l'autre page), comporte un aperçu propre dédié et les commandes « PROJETER », « ARRÊTER LA PROJECTION », « VUE GÉNÉRALE », zoom −/+, rotation gauche/droite/haut/bas, déplacement de la cible et vitesse lente/normale. La page reste utilisable quand la destination est en plein écran. Le bouton de projection est distinct de « DIFFUSER » ; aucune de ces commandes ne modifie les routes des trois écrans.

- Dans l'aperçu dédié : glisser à gauche pour orbiter autour de la cible, glisser à droite pour déplacer cette cible sur un plan horizontal borné, molette/trackpad pour zoomer. Des boutons accessibles au clavier offrent les mêmes actions avec labels et focus visible. Les gestes sur cet aperçu ne pilotent jamais la caméra d'observation ni les gizmos de C1…C9 ; aucune capture globale de touches.
- Le zoom optique agit uniquement sur le FOV vertical de projection, de 20° à 90° (60° par défaut), sans modifier la distance ni confondre ce réglage avec l'effet 2D Zoom. La rotation déplace la caméra autour de sa cible ; le concert lui-même ne tourne pas. Pas de roulis ; horizon stable. L'azimut est continu, avec interpolation par le chemin court ; l'élévation reste entre 10° et 80° au-dessus du plan horizontal.
- Le domaine possède les paramètres de la pose générale, les bornes de cible/distance et les volumes d'obstacles explicites adaptés au décor. La distance de la vue générale est calculée pour cadrer l'enveloppe du plateau et des trois écrans au format 16:9 avec marge. La hauteur minimale est 0,5 m ; la cible reste dans l'enveloppe configurable du concert. Aucun passage sous le sol ou à travers un obstacle déclaré : valider continûment le déplacement et arrêter au dernier état sûr avec explication. Ces limites ne promettent pas une visibilité permanente de tous les sujets.
- Les commandes produisent des mouvements amortis, avec vitesses et accélérations bornées, indépendants du nombre d'images/s. Réglages initiaux proposés : rotation maximale 30°/s, déplacement de cible 2 m/s, zoom 15°/s ; mode lent à 25 %. Ces valeurs devront être ajustées par la recette de confort T25, sans masquer les réglages adoptés.
- Un aperçu affiche toujours le cadrage courant envoyé au public ; un témoin textuel distingue « Local uniquement », « Connexion en cours » et « En projection ». Avant projection, le réalisateur règle librement son plan. Pendant projection, tout mouvement validé est visible en direct : le témoin doit le rappeler, sans confirmation répétée à chaque geste.
- Relâcher arrête l'entrée continue et termine l'amortissement prévu. Échap pendant un geste restaure sa pose initiale, par un retour borné et validé ; perte de focus, `pointercancel` et onglet masqué arrêtent immédiatement l'entrée et l'inertie à la dernière pose sûre. Hors geste, Échap ne ferme pas la projection ; dans la fenêtre publique, il peut quitter le plein écran selon le navigateur. Le retour d'onglet ne rattrape aucun mouvement caché.
- « VUE GÉNÉRALE » restaure le cadrage initial par un mouvement doux dont le chemin est validé. Si le retour traverse un obstacle, conserver la pose et expliquer le refus ; une réinitialisation instantanée explicite reste possible après arrêt de la projection. La pause du spectacle n'empêche pas de cadrer.

**Image projetée (ajout du 14 décembre 2026, à la demande de l'utilisateur ; révisé le même jour : caméras au lieu des écrans).** Le réalisateur choisit l'image envoyée au public : la vue générale cadrée ci-dessus (choix initial) ou **ce que voit une caméra de captation**, C1 exceptée. Cet ajout précise le paragraphe d'introduction de la section 5.5 : la caméra de projection reste hors de la numérotation des caméras et n'est toujours pas affectable aux écrans 1…3 ; elle prend seulement la pose et l'optique de la caméra choisie. Les écrans du concert ne sont plus proposés comme source de projection.

- **Clic droit** sur le boîtier d'une caméra, dans la vue d'observation : le menu propose « Projeter Cn » avant « Supprimer Cn ». **C1 n'est jamais proposée.** Un glisser du bouton droit reste un déplacement de l'observateur. Sans projection en cours, le choix démarre la projection sur la SORTIE choisie ; pendant la projection, c'est une coupe directe. Le menu propose aussi « Arrêter la projection ». Échap ou un clic ailleurs le ferme.
- La caméra de projection prend, à chaque image, la position, l'orientation, le FOV vertical et les plans de la caméra projetée : le public voit ce qu'elle voit, y compris pendant DÉPLACER, ORIENTER, un réglage de FOV ou la lecture d'un mouvement. Les aides de régie restent absentes de l'image publique.
- Une caméra projetée ne peut pas être supprimée (« Cn est projetée. » au survol). Si elle disparaît malgré tout, l'image revient à la vue générale avec une explication.
- Le choix ne sélectionne aucune caméra et ne touche pas aux routes des écrans. L'image reste celle de l'unique passe générale terminale, sans nouvelle préparation ni nouvel appairage ; aucun plafond de rendu ne change.
- Pendant qu'une caméra est projetée, les commandes de cadrage (boutons, gestes, `frame`) sont refusées avec une explication. « VUE GÉNÉRALE » rend l'image à la vue générale, à son dernier cadrage. Un mouvement de cadrage en cours s'arrête au changement de source.
- Le libellé d'état indique « Cn projetée » ; le témoin (« En projection »…) reste visible.

**Enregistrement de la projection (ajout du 15 décembre 2026, à la demande de l'utilisateur).** Pendant une projection, un bouton « ● Enregistrer » apparaît en haut de la vue, dans un petit cadre déplaçable par sa poignée (double-clic : retour en place, position gardée dans ce navigateur).

- Un clic filme **exactement l'image publique** : les mêmes images de la vue générale que la fenêtre de sortie, retournées de la même façon, à la taille du profil (1280 × 720 ou 640 × 360), sans régie ni aide. Le bouton affiche alors la durée (« ■ 0:12 ») ; un second clic arrête et **sauvegarde la vidéo sur l'ordinateur** (téléchargement `projection-AAAA-MM-JJ_hh-mm-ss.webm`, ou `.mp4` si le navigateur ne sait pas produire de WebM).
- Arrêter la projection pendant un enregistrement le termine et le sauvegarde. Durée maximale : 30 minutes, puis arrêt et sauvegarde automatiques.
- « Rejouer » ouvre un lecteur sur la dernière vidéo ; « Ouvrir un fichier… » y relit n'importe quelle vidéo sauvegardée. Le cadre reste visible après la projection tant qu'une vidéo peut être rejouée.
- L'enregistrement ne change ni la projection, ni les écrans du concert, ni les caméras ; il ajoute une lecture de la même copie GPU→CPU et un encodeur vidéo du navigateur. Navigateur sans `MediaRecorder` : « Enregistrement vidéo indisponible dans ce navigateur. »

**Curseurs FOV et ZOOM du pupitre (révision du 15 décembre 2026, à la demande de l'utilisateur).** Sur la page PROJECTION, un curseur « ZOOM » remplace « ZOOM − » et « ZOOM + » sur toute la dernière ligne, sous les quatre touches CIBLE (le curseur « FOV » occupe de même la dernière ligne de la page d'édition). Glisser vers la droite resserre le champ (FOV de 90° à 20°) ; la caméra générale rejoint la valeur choisie avec ses vitesses et son amortissement habituels, sans déplacer sa position. Le curseur est refusé, avec son explication, quand une caméra de captation est projetée. Les boutons clavier ZOOM − / ZOOM + restent disponibles hors du pupitre.

**Cercle ORBITE / HAUTEUR de la projection (révision du 16 décembre 2026, à la demande de l'utilisateur).** « ORBITE ← », « ORBITE → », « PLUS HAUT ↑ » et « PLUS BAS ↓ » quittent le pupitre et deviennent deux curseurs, comme ZOOM, réunis dans un cercle :

- un curseur horizontal « ORBITE » (vert) choisit l'azimut de la caméra générale de −180° à 180° (0° : vue depuis le public), par le chemin court ; −180° et 180° sont la même place ;
- un curseur vertical « HAUTEUR » (bleu) choisit l'élévation entre 10° et 80°, en haut la plus haute ;
- la caméra rejoint la valeur choisie avec ses vitesses et son amortissement habituels, comme pour ZOOM ; les curseurs natifs restent utilisables au clavier (flèches) ;
- le cercle n'apparaît que pendant la projection (lancée, en connexion ou interrompue). Il se place par défaut à droite, au-dessus du pupitre ; on le déplace en glissant son fond, un double-clic le remet en place, et sa place est gardée dans ce navigateur ;
- pendant la projection d'une caméra de captation, les curseurs sont grisés et leur info-bulle donne la raison ;
- la page PROJECTION du pupitre garde VUE GÉNÉRALE et VITESSE sous DIFFUSER, puis les quatre touches CIBLE et le curseur ZOOM, sans ligne vide.

#### 5.5.3 Écran externe du même ordinateur

Après clic sur « PROJETER », proposer le mode écran externe et demander l'autorisation du navigateur lorsqu'elle est nécessaire. Sur navigateur compatible, énumérer les écrans exposés par le système avec Window Management, permettre le choix, puis ouvrir une fenêtre de sortie propre. Une action « Afficher en plein écran » peut être nécessaire dans cette fenêtre : ne pas promettre qu'un seul clic contourne les permissions, bloqueurs de fenêtres ou contraintes d'activation utilisateur.

Sans écran externe exposé, afficher « Aucun écran externe disponible » et proposer « Brancher un écran puis réessayer », « Connecter un téléphone ou un ordinateur » ou « Ouvrir une fenêtre locale ». Si l'API est absente ou la permission refusée, indiquer « Détection automatique indisponible » et proposer de déplacer manuellement la fenêtre sur l'écran souhaité. Une absence de permission ne prouve pas une absence d'écran. Distinguer les cas : déconnexion, fenêtre fermée, sortie du plein écran, refus et erreur technique. Ne jamais laisser la régie basculer automatiquement vers la sortie publique.

Seuls les affichages reconnus par le système sont détectables ; le navigateur ne peut pas déduire leur câble ni promettre une liste universelle d'appareils voisins. HDMI/DisplayPort/USB-C conviennent si le matériel fournit une liaison d'affichage compatible. Un autre ordinateur relié par HDMI n'est pas présumé avoir une entrée vidéo. Une liaison sans fil déjà configurée comme écran dans le système peut apparaître comme affichage ; son établissement dépend du système.

#### 5.5.4 Téléphone ou autre ordinateur récepteur

Le mode « Connecter un appareil » crée une session locale à appairage explicite : QR code **et** adresse saisissable avec code temporaire, ouverture d'une page réceptrice, puis autorisation du récepteur par le réalisateur. Le QR facilite l'ouverture ; il ne scanne ni ne connecte silencieusement les appareils voisins. Un seul récepteur peut être autorisé ; remplacer celui-ci révoque son accès précédent.

Le récepteur est relié par un réseau IP commun (Wi-Fi ou Ethernet ; partage réseau USB seulement si le système le fournit). La vidéo propre est transportée par WebRTC ; la signalisation est assurée par un petit service local, démarré volontairement pour ce mode, sans service distant, STUN/TURN public ni télémétrie ajoutés par défaut. L'implémentation devra fournir une configuration LAN et une origine sécurisée adaptées : le serveur de développement lié actuellement à 127.0.0.1 n'est pas accessible depuis un téléphone, et `localhost` sur ce téléphone ne désigne pas l'ordinateur. Documenter les certificats, permissions réseau et pare-feu réellement nécessaires, sans désactivation globale des protections. Un réseau isolant ses clients peut empêcher la liaison ; afficher un délai d'échec borné et une aide de reconnexion, sans garantir la portée Internet.

La page réceptrice n'affiche que la vidéo et ses commandes locales de lecture/plein écran/reconnexion ; elle ne commande ni le cadrage ni la régie. Le flux est produit par l'application, sans capture du bureau, demande de webcam ou microphone. L'utilisateur du récepteur peut devoir toucher « Afficher » pour lancer lecture ou plein écran. Pas de son dans ce lot.

Le Bluetooth générique n'est pas un transport de projection vidéo dans cette application ; aucun bouton ne promet une diffusion par Bluetooth. Proposer les alternatives écran reconnu par le système ou réseau local. Le code et la session expirent, ne sont pas journalisés avec leurs secrets et sont invalidés à l'arrêt ; aucun flux n'est envoyé avant autorisation. Une déconnexion ne déclenche pas de nouvel appairage silencieux.

Valeurs retenues à T23 : service local démarré par `npm run receiver` (adresses du réseau local affichées dans le terminal ; régie jointe sur 127.0.0.1) ; code à six chiffres valable 120 s, prérempli par le QR ; après cinq codes erronés ou à l'expiration, NOUVEAU CODE est nécessaire ; AUTORISER / REFUSER / NOUVEAU CODE dans le panneau d'état et sur le pupitre (pages de test). L'ancien appareil garde l'image jusqu'à l'autorisation du nouveau, puis affiche « Accès retiré ». Réseau coupé : « Projection interrompue » dans la régie, « Reconnecter » sur l'appareil (trois essais au plus) ; au-delà de 30 s, la projection s'arrête et un nouvel appairage est nécessaire. Service non démarré : « Service local de réception injoignable ».

#### 5.5.5 Budgets, visibilité et arrêt

La projection générale ajoute au plus **une passe de captation propre**, active uniquement pour son aperçu ou sa destination. Avec projection active, les plafonds de captations deviennent 4 au repos sans aperçu C1…C9, 5 avec cet aperçu ou effet 2D et 6 pendant un trajet ; sans projection les plafonds 3/4/5 restent ceux de la section 5.4. Compter séparément composition, copie vers la sortie, capture du canvas, encodage WebRTC, mémoire et vue principale. L'aperçu dédié ne redessine pas une deuxième fois la scène. Le propriétaire de sortie possède et libère cette ressource sans modifier les leases historiques des captations.

Profils explicites de sortie : standard 1280 × 720 à 30 images/s visées, réduit 640 × 360 à 30 images/s visées, sans garantie avant T25. Toute copie GPU/CPU doit être mesurée ; ne pas présumer qu'une RTT devient directement un `MediaStream` ni capturer le canvas de régie. Un changement de profil prépare l'image avant bascule, conserve le cadrage, annonce le profil effectif et reste annulable. Aucune réduction silencieuse de qualité ni gel d'une source visible pour respecter un budget.

Une régie masquée ou minimisée peut être ralentie par le navigateur, même si un récepteur est visible. Afficher cette limite avant lancement ; ne pas promettre la continuité en arrière-plan. Le fonctionnement de référence garde la régie et la sortie visibles. Une perte de contexte GPU signale l'interruption au récepteur (écran d'attente plutôt qu'image figée prétendue en direct) ; une reprise demande une image valide. Fermer la sortie ou arrêter la projection retire ses consommateurs, connexions, pistes média, timers et abonnements ; la source reste seulement si l'aperçu dédié la consomme encore. « Arrêter » invalide aussi les préparations et appairages en attente. Le direct du concert reste indépendant.

Valeurs retenues à T24 : le bouton « Profil : 720p » / « Profil : 360p », à droite de PROJETER dans le panneau d'état, bascule entre standard et réduit ; il n'est jamais changé automatiquement, est refusé pendant une préparation ou un appairage, et un échec garde l'ancien profil avec une explication. Pendant le changement, la sortie affiche brièvement « Projection interrompue ». Onglet masqué : « Projection interrompue » (sur l'appareil : « Image momentanément interrompue par la régie »), reprise sur une nouvelle image sans rattrapage ni nouvel appairage. Perte du contexte graphique : même interruption ; sans image valide en 10 s, « Image de projection non rétablie dans le délai : projection arrêtée. ». La projection est muette.

Les limites des API et les sources officielles sont consignées dans la [décision 0007](docs/decisions/0007-projection-et-camera-generale.md). La matrice complète de vérification est regroupée en dernière tâche T25.

## 6. Scénarios d'acceptation globaux

1. À l'ouverture, voir le concert, quatre musiciens et leurs instruments, le public, les lumières, trois écrans actifs sur C1 et le panneau lisible.
2. Sélectionner C4 : constater le changement de sélection et le maintien des trois images C1.
3. Cibler l'écran 1 seulement puis diffuser : écran 1 sur C4, écrans 2 et 3 sur C1.
4. Déplacer et orienter C4 à la souris : sa représentation et l'image de l'écran 1 changent, la vue principale ne tourne pas durant le geste.
5. Sélectionner C7 et cibler les écrans 2 et 3 : diffuser C7 sur les deux ; écran 1 reste C4. Les écrans 2 et 3 partagent le même flux.
6. Faire diffuser respectivement C2, C5 et C9 : obtenir trois images distinctes en simultané.
7. Diffuser C8 sur tous les écrans : obtenir un flux unique partagé ; modifier son FOV et vérifier les trois cadrages.
8. Annuler un déplacement par Échap, puis par perte de focus : retrouver la pose précédente et pouvoir naviguer à nouveau.
9. Mettre le concert en pause, déplacer une caméra et changer la diffusion : le décor animé reste figé, la réalisation fonctionne.
10. Revenir à « VUE RÉGIE » : retrouver la vue initiale sans changer les poses ni les affectations.

### Scénarios complémentaires de la phase transitions

11. Conserver les dix scénarios du socle en mode coupe ; choisir un effet sans changer le direct.
12. Diffuser C4 depuis C1 par fondu de 600 ms sur l'écran 1 : contrôler début, mélange et fin ; les deux autres écrans restent sur C1.
13. Partir de C2, C5 et C9 sur les trois écrans, puis diffuser C8 sur tous : départs distincts, arrivée commune, au plus quatre sources actives pour un effet 2D et une seule après retour au repos sans aperçu.
14. Pour chaque effet du catalogue 2D, inspecter des images déterministes à 0, 25, 50, 75 et 100 % avec mire asymétrique, puis avec concert animé. Vérifier noir intentionnel, directions, ratio et absence d'aides.
15. Prévisualiser une autre caméra et tester l'effet sans toucher aux écrans ; lancer la diffusion, vérifier la suspension puis le retour de l'aperçu et les plafonds de ressources.
16. Refuser une commande concurrente, une durée non finie et un mode invalide ; annuler un passage, puis simuler un échec de shader/source avant et pendant le passage. Vérifier restauration et erreurs explicites.
17. Mettre le concert en pause pendant un fondu ; le fondu continue. Masquer puis réafficher l'onglet ; la transition reprend sans saut de progression.
18. Réaliser un trajet autorisé, constater la continuité à l'arrivée et l'absence de modification des neuf poses ; refuser un trajet passant dans un obstacle déclaré.
19. Tester l'écran partagé puis la séquence Centre → Gauche → Droite ; annuler après le premier écran et retrouver toutes les routes antérieures.
20. Répéter au moins 100 transitions variées et 20 cycles de montage/démontage avec aperçu ; contrôler libération et mesures sur GPU matériel selon T25 (recette finale déplacée depuis l'ancien T19).

### Scénarios complémentaires de projection (recette T25)

21. Ouvrir PROJECTION : voir le plateau et les trois écrans animés dans l'aperçu propre, sans régie ni aides ; confirmer l'absence de dixième boîtier et le maintien de C1…C9 et des routes.
22. Zoomer, orbiter et déplacer la cible par souris, trackpad et clavier ; constater un horizon stable, l'amortissement, les limites et l'indépendance de l'observateur. Tester Échap, perte de focus, interruption du pointeur et VUE GÉNÉRALE, y compris un chemin bloqué.
23. Projeter sur un écran externe Windows : choix de destination, autorisation et plein écran ; conserver la régie sur l'ordinateur. Vérifier format, absence d'interface publique et animation pendant une transition/trajet sur les écrans filmés.
24. Sans écran externe, avec API absente, permission refusée ou fenêtre bloquée, obtenir le message exact et la solution manuelle ou réseau adaptée, sans fausse détection Bluetooth.
25. Appairer un téléphone puis un autre ordinateur, un à la fois, par QR ou adresse/code : autorisation, lecture et plein écran côté récepteur ; aucun flux avant accord, code incorrect/expiré refusé, ancien récepteur révoqué au remplacement.
26. Débrancher l'écran, fermer la fenêtre, interrompre le réseau ou perdre le contexte GPU : états exacts, fin de flux explicite, reconnexion contrôlée et aucune régression des routes. Tester l'onglet masqué sans promettre de cadence en arrière-plan.
27. Alterner profils et destinations, répéter les démarrages/arrêts et mesurer les budgets 4/5/6 avec projection, puis le retour 3/4/5 sans consommateur de projection ; relever cadence et latence de bout en bout sur le matériel identifié.

## 7. Stratégie de tests

Chaque tâche fonctionnelle ci-dessous comprend des tests unitaires à créer lors de son implémentation. Ils portent sur une logique ou un contrat observable. Les tâches documentaires n'exigent pas de tests exécutables. Les tests d'intégration et navigateur complètent les unitaires ; ils ne les remplacent pas.

- **U — unitaires** : Vitest, état pur et ports simulés ; fixtures déterministes et erreurs contrôlées.
- **I — intégration** : BabylonJS `NullEngine` pour hiérarchie, synchronisation et cycle de vie compatibles, avec dépendances GUI/canvas isolées si nécessaire.
- **B — navigateur** : Playwright avec WebGL2 disponible, interactions réelles et contrôles visuels. Un environnement sans WebGL2 est signalé comme non validé, jamais comme une réussite implicite.
- **M — recette humaine** : lisibilité du panneau, qualité des plans et reconnaissance des instruments. Captures et environnement consignés.

Ne pas tester des pixels avec `NullEngine`. Les tests unitaires de gestion des flux utilisent un port simulé pour vérifier réutilisation, préparation, échec et libération ; le navigateur vérifie que l'image existe et correspond à la bonne caméra. Les animations sont figées à un instant connu pour comparer les captures. La mire asymétrique est un outil de test temporaire, absent du concert final.

## 8. Tâches incrémentales obligatoires

Les cases ne seront cochées qu'une fois les critères et tests satisfaits. Chaque étape doit laisser une application utilisable ; les fixtures provisoires nécessaires aux étapes initiales sont retirées quand leur remplacement est validé.

Suivi : `[DONE]` indique une tâche terminée et validée ; le marqueur d'étape active désigne la tâche à traiter. T00 à T24 sont terminées (T22 sans écran externe réel, T23 sans téléphone ni second ordinateur réels et T24 sans GPU matériel, à essayer en T25). T25, recette finale, est l'étape active, en cours : partie automatisable faite, essais sur matériel réel et parcours de confort à faire.

### T00 [DONE] — Préparer la documentation pour les assistants

Livrables : ce document, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `ARCHITECTURE.md` et les bonnes pratiques.

- [x] Documentation créée, sans code ni dépendance installée.
- Validation documentaire : cohérence des identifiants, dépendances des tâches et liens locaux.

### T01 [DONE] — Initialiser le socle exécutable

Dépendance : T00. Implémentation autorisée le 6 novembre 2026. Créer l'outillage TypeScript/Vite, les scripts de développement, build, typecheck, lint, tests unitaires et navigateur. Créer le moteur, une scène vide éclairée et la caméra d'observation ; gérer resize et démontage.

- [x] Critères : démarrage reproductible documenté, erreurs WebGL compréhensibles, vue navigable, aucun callback restant après arrêt.
- Validation : 18 tests unitaires/intégration et 2 tests navigateur réussis ; voir [compte rendu T01](docs/validation/T01.md).
- **U** : configuration validée ; échec de création du moteur propagé proprement ; resize routé une seule fois ; arrêt idempotent retirant les abonnements via ports simulés.
- **I/B** : bootstrap/démontage, canvas redimensionné et scène visible sans erreur console.

### T02 [DONE] — Construire la scène et les trois écrans

Dépendance : T01. Créer plateau, structures, barrières, enceintes et les trois écrans nommés. Utiliser une texture de mire statique provisoire pour régler leurs faces et UV.

- [x] Critères : géométrie thématique séparée, positions conformes au repère, trois écrans 16:9 visibles depuis la vue régie.
- Extension demandée : déplacement ZQSD/flèches et zoom molette/trackpad, validés avec T02 ; voir [compte rendu T02](docs/validation/T02.md).
- **U** : validation dimensions et IDs ; calcul du ratio ; factories créant les trois définitions attendues sans doublon.
- **I** : racines, transformations et destruction des ensembles ; surfaces identifiées distinctement des cadres.
- **B/M** : mire non inversée, bon côté visible et implantation lisible.

### T03 [DONE] — Ajouter les musiciens et instruments

Dépendance : T02. Quatre personnages, leurs instruments et accessoires procéduraux ; assembler chaque musicien dans son thème.

- [x] Critères : volumes reconnaissables, placés sur le plateau, batterie sur estrade, aucune dépendance à un téléchargement externe.
- Validation initiale : 71 tests unitaires/intégration et 12 tests navigateur. Après correction d’un cas révélé par l’essai utilisateur (cache Vite partagé et chargement asynchrone des shaders), la suite comprend 75 tests unitaires/intégration et 14 tests navigateur ; voir [compte rendu T03](docs/validation/T03.md).
- **U** : descriptions des quatre rôles et leurs instruments ; validation des poses et calcul des ancrages locaux.
- **I** : présence des groupes attendus, parentage correct et suppression complète d'un groupe.
- **B/M** : reconnaissance des instruments et absence d'interpénétration majeure.

### T04 [DONE] — Créer les neuf caméras et leurs représentations

Dépendances : T03. Registre, préréglages, boîtiers, labels, sélection unique et retour à la vue régie ; sélection provisoire par clic sur boîtier avant le panneau T08.

- [x] Critères : neuf plans distincts, observation indépendante, aide/frustum de la sélection activable.
- Validation : 101 tests unitaires/intégration et 17 tests navigateur réussis ; voir [compte rendu T04](docs/validation/T04.md).
- **U** : IDs uniques 1..9 ; ID invalide refusé ; sélection unique ; sélection sans effet sur routage ; réinitialisation du préréglage ciblé uniquement.
- **I** : neuf caméras plus observation ; synchronisation pose/rig ; un seul frustum de sélection (gizmos d’édition à T07) ; aucun contrôle souris attaché aux caméras de captation.
- **B** : picking des boîtiers, retour régie sans modification métier.

### T05 [DONE] — Établir un premier flux de captation

Dépendance : T04. Afficher C1 sur l'écran 1 via une RTT ; les autres écrans gardent la mire pendant cette étape. Introduire le gestionnaire de flux et le filtrage des éléments filmables.

- [x] Critères : image en direct, pas de récursion, pas d'aide dans le flux, format correct même avec canvas non 16:9.
- Validation : 113 tests unitaires/intégration et 19 tests navigateur réussis, contrôle direct du serveur 5188 ; voir [compte rendu T05](docs/validation/T05.md).
- **U** : constitution du filtre par catégorie ; exclusion des trois surfaces vidéo et de toutes les aides ; inclusion d'un musicien ajouté après initialisation ; configuration du ratio.
- **I** : caméra du flux et liste de rendu correctes ; enregistrement unique de la RTT ; caméra principale conservée avant/après la passe.
- **B** : mire asymétrique temporaire, projection cohérente et mouvement visible en direct ; aucune erreur GPU liée à une lecture/écriture de la même texture.

### T06 [DONE] — Généraliser le routage sur trois écrans

Dépendance : T05. État de réalisation, cibles multiples, commande atomique, partage des RTT et états sans signal/erreur. Démonstration via adaptateur de commande provisoire avant T08.

- [x] Critères : 1→N et trois sources simultanées ; sélections indépendantes ; initialisation finale des trois écrans sur C1.
- Validation : 141 tests unitaires/intégration et 23 tests navigateur réussis ; contrôle direct du serveur 5188 sans erreur et shaders HTTP 200. Voir [compte rendu T06](docs/validation/T06.md).
- **U** : table d'affectation pour tous les sous-ensembles non vides des trois écrans ; cibles vides ; IDs invalides ; idempotence ; préservation des écrans non ciblés ; source partagée ; suppression du dernier consommateur ; échec de préparation sans effet partiel.
- **I** : une RTT pour trois écrans sur C1 ; trois RTT pour trois sources ; retour à une RTT après regroupement ; arrêt détruisant une seule fois les ressources partagées.
- **B** : scénarios globaux 2, 3, 5, 6 et 7 ; aucune image noire transitoire issue d'un tampon non initialisé lors d'une coupe prête.

### T07 [DONE] — Manipuler les caméras à la souris

Dépendance : T06. Gizmos de position et rotation, FOV, visée scène, annulation et réinitialisation ; commandes provisoires accessibles en attendant T08.

- [x] Critères : édition à la souris dans les trois axes, effet en direct sur tous les écrans concernés, navigation restaurée après toute sortie de geste.
- Validation : 153 tests unitaires/intégration et 29 tests navigateur réussis ; contrôle des outils sur le serveur 5188, sans erreur de shader. Voir [compte rendu T07](docs/validation/T07.md).
- **U** : bornes spatiales/FOV ; rejets NaN et infini ; quaternion invalide ; conversions degrés/radians ; cible dégénérée ; clipping invalide ; commit/annulation d'une pose ; arbitrage des modes d'entrée et restauration après erreur.
- **I** : pose réelle synchronisée sans double transformation ; attachement au seul rig sélectionné ; frustum mis à jour ; réinitialisation sans changement d'affectation.
- **B** : drag position/rotation ; FOV ; Échap ; perte de focus et `pointercancel` ; caméra d'observation immobile pendant le geste et navigable après.

### T08 [DONE] — Construire le panneau de réalisation 3D

Dépendances : T06 et T07. Remplacer les contrôles provisoires par le panneau complet décrit en section 5 ; ajouter aide et état accessibles à tout moment.

- [x] Neuf boutons caméra et trois boutons écran distincts, commandes lisibles et états de sélection, de cibles et de diffusion séparés. Pause est grisée jusqu’à T10.
- 159 tests unitaires et d’intégration, 31 tests navigateur et build réussis. [Compte rendu T08](docs/validation/T08.md).
- **U** : modèle de présentation des 12 boutons numérotés ; basculement des cibles ; sélection de toutes ; DIFFUSER désactivé si aucune cible ; correspondance de chaque commande ; labels après réussite/échec ; un clic consommé produit une seule commande.
- **I** : souscriptions état/interface nettoyées ; boutons synchronisés après sélection via boîtier.
- **B/M** : cliquer les vrais boutons par picking ; survol puis clic sans mouvement parasite ; contrôle à 1280 × 720 ; absence du panneau dans chaque flux ; scénario complet sans console ni outil de développement.

### T09 [DONE] — Ajouter le public

Dépendance : T08. Public déterministe, distribué dans les zones autorisées et basé sur des ressources partagées.

- [x] 144 spectateurs par défaut, visibles depuis C9. Effectif et graine configurables, picking des caméras et du pupitre vérifié.
- 177 tests unitaires et d’intégration, 32 tests navigateur et build réussis. [Compte rendu T09](docs/validation/T09.md).
- **U** : même graine donnant la même distribution ; nombre demandé ; zones interdites et marges respectées ; zéro population accepté et nombre négatif refusé.
- **I** : instances/matériaux partagés et destruction complète ; public ajouté aux éléments filmables.
- **B/M** : contrechamp C9 avec public et absence d'interception indésirable du picking des contrôles.

### T10 [DONE] — Ajouter éclairages et animations

Dépendance : T09. Ambiance rock, projecteurs, mouvements légers, pause/reprise ; commencer avec budget d'ombres limité.

- [x] Quatre projecteurs et animations visibles dans les flux. La pause conserve les commandes de réalisation. [Compte rendu T10](docs/validation/T10.md).
- **U** : couleurs/intensités dans les bornes ; trajectoires à temps connu ; équivalence de deux découpages temporels ; pause sans saut à la reprise ; pas de progression pendant pause ; plafonnement du delta après onglet masqué.
- **I** : transformations attendues ; observateurs désabonnés au démontage ; éléments animés conservés dans les listes des flux.
- **B/M** : quatre projecteurs représentés, animation visible sur écrans, absence de surexposition majeure ; scénario global 9.

### T11 [DONE] — Stabiliser, mesurer et documenter l'expérimentation

Dépendance : T10. Exécuter les scénarios globaux, traiter les erreurs et documenter les commandes ainsi que les mesures.

- [x] Les dix scénarios, 100 coupes et 20 cycles de montage et démontage sont vérifiés. Le guide, la capture des trois sources et le bilan des deux profils sont disponibles. [Compte rendu T11](docs/validation/T11.md).
- 184 tests unitaires et d’intégration, 37 tests navigateur, une recette de performance séparée et build réussis.
- **U** : états dégradés sur perte de disponibilité d'un port ; refus de commande après arrêt ; politique de qualité avec valeurs bornées ; changement de résolution sans changement d'affectation ; aucune double libération après réaffectations répétées.
- **I/B** : 100 coupes alternées entre une et trois sources, puis 20 cycles de montage/démontage ; pas d'accumulation d'observateurs, de RTT ou de ressources possédées après stabilisation.
- **B/M** : recette des dix scénarios globaux, resize du canvas, clavier/souris, absence d'erreurs console/GPU ; consigner toute limitation.

### T12 [DONE] — Définir le contrat et l'orchestration des transitions

Dépendance : T11. **Implémentation et validation réalisées le 13 novembre 2026.** Données pures, commandes et ports de la section 5.4 définis ; décision 0006 adoptée pour les contrats, les budgets et la politique de couleurs. L'architecture et les bonnes pratiques sont alignées. Le runtime reste utilisable en mode coupe ; les adaptateurs d'effets seront ajoutés à partir de T13.

- [x] Critères : catalogue et paramètres validés ; cycle préparation → passage → présentation → validation, annulation et erreur ; capture des paramètres de commande ; une opération active ; comptage des consommateurs et plafonds explicites.
- Validation : `npm run check` réussi avec 227 tests unitaires/intégration et build ; 37 parcours navigateur validés sous Chrome/Windows/SwiftShader, dont deux parcours d'édition relancés avec un délai adapté. Le benchmark séparé est exclu. Voir [compte rendu T12](docs/validation/T12.md).
- **U** : durées, valeurs non finies, IDs, modes inconnus, cibles vides/mixtes, identité A=B, horloge indépendante, pause/visibilité, concurrence, rollback et arrêt idempotent via ports simulés.
- **I/B** : non-régression de la coupe et des dix scénarios existants ; absence de nouvelles ressources au repos avant activation d'un effet.

### T13 [DONE] — Ajouter les transitions fondamentales et leurs commandes 3D

Dépendance : T12. **Implémentation validée ; clôture le 14 novembre 2026.** Fondu enchaîné, fondu au noir et volet, choix du mode et de la durée, progression et annulation sont disponibles sur la page Transitions du pupitre. DIFFUSER demeure l'unique lancement du direct.

- [x] Critères : deux images en direct, première image prête avant départ, cibles synchronisées, conservation des écrans non ciblés, quatre RTT de captation au plus pendant un effet 2D et retour au budget de repos.
- Validation : `npm run check`, 239 tests unitaires/intégration et build réussis ; 42 parcours navigateur réussis, benchmark exclu. Les cinq parcours de transitions ont été relancés le 14 novembre après dégagement de la mire de recette et renforcement du contrôle de couleur. Captures inspectées ; voir [compte rendu T13](docs/validation/T13.md).
- **U** : progression monotone, bornes et extrémités, instant du noir, directions, restrictions d'édition/qualité et restauration après annulation/échec.
- **I** : partage A/B, abonnements et libération des consommateurs ; ressources temporaires nettoyées après succès, échec et démontage.
- **B/M** : scénarios 11 à 13, 16 et 17 ; comparaison des images intermédiaires, respect des couleurs et ratio, vrai picking du panneau et lisibilité à 1280 × 720. Aucun résultat NullEngine ne remplace ces vérifications.

### T14 [DONE] — Ajouter Rolling Cubes, Mosaïque et Grid Morph

Dépendance : T13. **Implémentation et validation réalisées le 14 novembre 2026.** Implémenter les trois effets prioritaires avec paramètres bornés. Définir et documenter la grille, l'ordre des cases, la graine et l'amplitude des déformations ; des valeurs par défaut doivent suffire pour les utiliser.

- [x] Critères : variantes visuelles identifiables, résultat déterministe, A exacte au départ et B exacte à l'arrivée, aucun trou non initialisé, choix accessible sur le pupitre.
- Validation : `npm run check`, 265 tests unitaires/intégration et build réussis ; 13 parcours navigateur T13/T14 réussis sans mise à jour des références. Trente références Windows sur mire et concert inspectées, avec contrôles de sources en direct, paramètres, erreurs et picking du pupitre ; voir [compte rendu T14](docs/validation/T14.md). La suite navigateur complète n'a pas été relancée à cette étape.
- **U** : validation des paramètres, graines, progression et erreurs transmises par le port de rendu.
- **I** : possession des matériaux/shaders et nettoyage ; pas de duplication de RTT par case.
- **B/M** : scénario 14 pour chacun des trois effets, concert animé et mire ; comparaison de captures de référence et cas d'échec de compilation. Documenter toute ressource externe et sa licence.

### T15 [DONE] — Compléter les effets graphiques et l'écran partagé

Dépendance : T14. **Implémentation et validation réalisées le 14 novembre 2026.** Ajouter Glitch, Zoom, Volet de luminance et Écran partagé. Le masque de luminance est procédural ; l'aléatoire du glitch est reproductible. Le zoom n'altère pas les définitions des caméras.

- [x] Critères : modes distincts, paramètres bornés, absence de clignotements plein écran répétés pour le glitch, cadrages préservés pour l'écran partagé et extrémités conformes.
- Validation : `npm run check`, 292 tests unitaires/intégration et build réussis ; 26 parcours T13/T14/T15 réussis sans mise à jour des références, dont treize nouveaux parcours T15. Quarante références Windows sur mire et concert inspectées ; couleurs, coins du split, neuf poses/FOV, partage des sources et erreurs vérifiés. Voir [compte rendu T15](docs/validation/T15.md). La suite navigateur complète n'a pas été relancée à cette étape.
- **U** : paramètres, répartition temporelle du split, validation de masque et déterminisme.
- **I** : partage des sources et destruction des ressources spécifiques.
- **B/M** : scénario 14 pour les quatre modes, première partie du scénario 19, inspection du split en 16:9 et vérification des neuf poses/FOV inchangés.

### T16 [DONE] — Prévisualiser la caméra et tester un effet hors direct

Dépendance : T15. **Implémentation et validation réalisées le 14 novembre 2026.** Ajouter le moniteur de préparation sur le pupitre et les commandes de la section 5.4.4. Expliquer la distinction sélection, aperçu, sources participantes et diffusion validée.

- [x] Critères : aperçu sans coupe, source de référence affichée, erreurs identifiées, aperçu suspendu avant diffusion et rétabli après, quatre RTT de captation actives au plus au repos avec aperçu.
- Validation : `npm run check`, 308 tests unitaires/intégration et build réussis ; 46 parcours navigateur de transitions, aperçu et non-régression réussis. Les douze parcours T16 ont été relancés et réussis sur le code final après renforcement des gardes et conservation des textures lors d'une affectation identique. Références et pupitre inspectés ; voir [compte rendu T16](docs/validation/T16.md). La suite navigateur complète n'a pas été relancée.
- **U** : consommateur d'aperçu partagé ou distinct, changement de sélection pendant préparation, rejet d'un résultat asynchrone périmé, absence de cible et priorité de la diffusion.
- **I** : moniteur exclu des listes de captation ; destruction des textures et abonnements sans double libération ; récupération après échec d'aperçu.
- **B/M** : scénario 15, absence du moniteur dans les flux, test d'effet sans changement du direct, lisibilité de l'ID réellement prévisualisé.

### T17 [DONE] — Ajouter le trajet virtuel entre cadrages

Dépendance : T16. **Implémentation terminée et validée.** Le domaine interpole les poses capturées et valide continûment les segments ; les obstacles fixes et la marge sont déclarés. Le directeur effectue cette validation avant suspension de l'aperçu. La source temporaire dans le pool, la composition séquentielle, les relais présentés vers B, les commandes des trois points de passage et le test hors direct sont implémentés, avec attentes de rendu annulables et restauration globale. Le pupitre propose les douze passages, dont le trajet. Validation : `npm run check`, 389 tests dans 47 fichiers, puis 49 parcours navigateur sélectionnés réussis sur Windows/Chrome/SwiftShader ; captures inspectées. Voir le [compte rendu T17](docs/validation/T17.md). Les performances matérielles restent à T25 (ancien T19 de recette).

Choix du premier lot : au plus trois points de passage, soumis aux bornes spatiales des caméras. Géométrie en segments droits, temps proportionnel à leurs longueurs et progression cubique douce sur chaque segment, sans dépassement ; arrêt progressif de la position aux points. **Révision du 14 décembre 2026, à la demande de l'utilisateur (passages jugés rigides) :** la position suit une courbe lisse (spline Catmull-Rom centripète) qui passe par chaque point sans s'y arrêter ni y faire d'angle, parcourue avec une seule progression smootherstep (vitesse et accélération nulles au départ et à l'arrivée) ; les segments droits restent validés d'abord, puis la courbe échantillonnée ; si seule la courbe touche un obstacle, le trajet garde les segments droits, toujours sans arrêt. Orientation par SLERP court, FOV et clipping interpolés avec la même progression. L'enveloppe est une sphère conservatrice englobant le plan proche 16:9, augmentée de 0,25 m ; intersection continue avec les boîtes d'obstacles dilatées. Le sol, le plateau, le toit, les treillis, l'estrade, les escaliers, la barrière, les enceintes, les écrans/supports et le pupitre/moniteur sont déclarés. Les coins des boîtes et les ensembles de treillis peuvent produire des refus conservateurs ; musiciens, public, instruments et projecteurs ne sont pas des obstacles de ce premier lot et peuvent occulter l'image.

- [x] Critères : aucune modification des neuf caméras, continuité position/orientation/FOV, arrivée sans saut, refus explicite des chemins bloqués, un seul trajet actif à la fois, cinq RTT de captation actives au plus.
- **U** : interpolation aux bornes, quaternion par chemin court, points non finis, limites spatiales/FOV, trajectoire à temps connu et validation du trajet complet entre points, pas uniquement de ses sommets.
- **I** : caméra temporaire hors registre 1…9, synchronisation du rendu, mêmes exclusions de captation, destruction après annulation/échec/arrêt.
- **B/M** : scénario 18, trajets proches du sol et des structures, test hors direct, arrivée conforme à B et inspection du confort visuel. Les limites de détection d'obstacles sont consignées.

### T18 [DONE] — Orchestrer les passages entre plusieurs écrans et documenter les exercices

Dépendance : T17. **Implémentation terminée et validée selon le [rapport T18](docs/validation/T18.md).** La page SÉQUENCE expose les six ordres, le délai de 0 à 1 000 ms et le mode simultané/décalé ; le trajet conserve sa séquence obligatoire. Le résumé filtre les cibles déjà sur B et affiche le total ; l'annulation reste globale. Le guide complète les situations de la section 5.4.6, dont les raccords manuels, sans synchronisation audio automatique. `npm run check` réussit avec 402 tests dans 49 fichiers. Les cinq nouveaux parcours navigateur réussissent ; la sélection de non-régression termine à 53/54, puis le parcours d'aperçu bloqué au démarrage réussit isolément. Le scénario 19 enrichi est également rejoué avec succès. Le rapport conserve cette limite de stabilité, à traiter désormais à T25 (ancien T19 de recette).

- [x] Critères : ordre filtré selon les cibles, sources de départ distinctes conservées, commande globale unique, rollback complet même après le passage du premier écran, indication claire du mode effectif avant lancement.
- **U** : permutations, cibles partielles, délai borné, durée totale, sources identiques, annulation après une étape et panne tardive.
- **I** : réutilisation des flux et de la caméra temporaire, aucune accumulation d'allocations au fil de la séquence.
- **B/M** : scénario 19 complet, trois sources initiales vers une destination commune, exercices plan général → chanteur → solo → public, sans outils de développement.

### T19 [DONE] — Définir les contrats de caméra générale et de projection

Dépendance : T18. **Contrats terminés et validés selon le [rapport T19](docs/validation/T19.md).** Domaine `domain/projection/`, budget `domain/rendering/projectionBudget.ts`, ports `application/ports/projection.ts` et `ProjectionController` testé avec des ports simulés ; `npm run check` réussit avec 457 tests dans 53 fichiers. Aucun élément visible n'est ajouté ; l'ancien T19 de recette reste reporté à T25.

- [x] Livrer le modèle pur de cadrage orbital et ses contraintes, les commandes distinctes de cadrage/projection, les états de session et les ports de sortie, affichages, capture propre et signalisation locale.
- [x] Fixer la séparation des identifiants : C1…C9 inchangés, observation et projection hors registre, destination publique hors écrans 1…3. Décrire les états inactif, local, préparation, attente d'appairage, connexion, projection, interruption et erreur, avec annulation et délais bornés.
- [x] Formaliser les budgets de la section 5.5, le graphe acyclique et les propriétaires, ainsi que la politique d'autorisation d'un récepteur unique. Les capacités navigateur sont rapportées par les adaptateurs, sans dépendance DOM dans le métier.
- [x] Résultat attendu : contrats et configuration revus dans la décision 0007, compatibles avec les ports existants. Couverture requise : matrice T25, ligne T19.

### T20 [DONE] — Produire l'image générale propre et son aperçu

Dépendance : T19. **Terminée et validée selon le [rapport T20](docs/validation/T20.md).** `createGeneralView` implémente `GeneralViewPort` ; l'aperçu APERÇU PROJECTION partage la même RTT. `npm run check` réussit avec 467 tests ; la suite navigateur complète donne 92 réussites et 1 benchmark ignoré.

- [x] Créer la caméra dédiée sans rig visible et son cadrage général initial ; produire une seule source 16:9 avec les images des trois écrans mais sans régie, aides ni moniteur.
- [x] Ordonner les rendus : captations et effets, puis sortie générale ; interdire tout routage inverse vers les écrans. Préserver les exclusions des captations historiques.
- [x] Alimenter un aperçu local dédié par la même image, sans deuxième captation ; préparer une première image valide et libérer les acquisitions échouées ou périmées.
- [x] Résultat attendu : image générale propre disponible localement sans appareil connecté, sans modification de la sélection ni du direct. Couverture requise : matrice T25, ligne T20.

### T21 [DONE] — Ajouter le cadrage confortable au pupitre

Dépendance : T20. **Terminée et validée selon le [rapport T21](docs/validation/T21.md).** Mouvement amorti et borné indépendant de la cadence (`projectionMotion`), gestes sur l'aperçu, page PROJECTION du pupitre et boutons HTML accessibles ; `npm run check` réussit avec 500 tests.

- [x] Ajouter la page PROJECTION, les gestes et boutons accessibles de la section 5.5.2 ; conserver DIFFUSER, l'annulation de transition et le retour de régie accessibles sans surcharge du panneau.
- [x] Implémenter zoom optique, orbite, translation bornée de cible, vitesses lente/normale, accélération et amortissement indépendants de la cadence. Valider continûment les mouvements contre les obstacles configurés et conserver l'horizon.
- [x] Implémenter l'arbitrage du focus, les interruptions, Échap et VUE GÉNÉRALE, avec arrêt sûr et retour validé. Les boutons restent utilisables sans drag ni molette ; aucun raccourci ne détourne un champ de saisie.
- [x] Résultat attendu : cadrage préparé hors projection et modifiable en direct avec témoin explicite, sans agir sur l'observateur ou C1…C9. Couverture requise : matrice T25, ligne T21.

### T22 [DONE] — Projeter vers un écran externe avec repli manuel

Dépendance : T21. **Terminée et validée pour le périmètre logiciel selon le [rapport T22](docs/validation/T22.md)** : fenêtre publique propre alimentée par une copie GPU → CPU unique et mesurée, Window Management avec permission au geste, repli en fenêtre locale, états distincts (aucun écran, permission, API absente, erreur, fenêtre bloquée, fermée, écran retiré, plein écran quitté). Window Management simulé en recette ; **l'essai sur un écran externe réel reste ouvert pour T25**.

- [x] Ajouter PROJETER/ARRÊTER, choix d'écran et fenêtre publique propre, avec autorisations demandées au geste approprié et contrôle de plein écran dans la sortie si nécessaire.
- [x] Détecter les affichages exposés par le système lorsque l'API est disponible ; différencier aucun écran externe, permission refusée, fonctionnalité absente et erreur. Fournir une fenêtre déplaçable manuellement et une aide de connexion physique.
- [x] Prendre en charge fermeture, retrait d'écran et sortie du plein écran ; garder les commandes sur l'ordinateur de régie. Ne pas promettre la détection des câbles ni de périphériques Bluetooth voisins.
- [x] Résultat attendu : écran externe exploitable avec choix et statuts exacts, alternative locale utilisable sans détection automatique. Couverture requise : matrice T25, ligne T22.

### T23 [DONE] — Connecter un téléphone ou un ordinateur récepteur sur le réseau local

Dépendance : T22. **Terminée et validée pour le périmètre logiciel selon le [rapport T23](docs/validation/T23.md)** : service local `npm run receiver` (Node, sans dépendance ni service distant), relais de signalisation dont les points de régie n'acceptent que le bouclage local, page réceptrice séparée, QR code et adresse/code de 120 s, accord AUTORISER/REFUSER, remplacement avec révocation, vidéo WebRTC sans STUN/TURN depuis la copie unique de l'image générale. Parcours navigateur réel entre deux contextes Chrome du même ordinateur ; **l'essai avec un vrai téléphone et un autre ordinateur, en Wi-Fi et Ethernet, reste ouvert pour T25**.

- [x] Ajouter le mode récepteur de la section 5.5.4 : service local de signalisation activé explicitement, configuration LAN/origine sécurisée, page réceptrice, QR et adresse/code expirant, accord du réalisateur et révocation.
- [x] Produire un flux média depuis l'image propre et l'envoyer par WebRTC à un récepteur autorisé, sans capture du bureau ni serveur distant. Définir le chemin RTT → image capturable sans supposer une API BabylonJS inexistante ; mesurer ses copies.
- [x] Afficher attente, lecture, reconnexion et échecs bornés ; gérer lecture/plein écran par geste du récepteur, perte réseau, réseau isolé et refus de connexion. Ne pas présenter Bluetooth ou un simple câble HDMI entre ordinateurs comme une liaison vidéo fonctionnelle.
- [x] Résultat attendu : un téléphone ou ordinateur sur réseau compatible reçoit uniquement la vidéo autorisée ; mode écran externe utilisable sans démarrer le service réseau. Couverture requise : matrice T25, ligne T23.

### T24 [DONE] — Consolider les sessions, les profils et l'aide de réalisation

Dépendance : T23. **Terminée et validée pour le périmètre logiciel selon le [rapport T24](docs/validation/T24.md)** : pauses explicites de l'image générale (perte du contexte WebGL réelle, onglet masqué simulé, changement de profil) et reprise uniquement sur image valide, sans nouvel appairage ; profils standard 1280 × 720 et réduit 640 × 360 avec reconstruction de l'unique passe et retour au profil précédent ; mesures de préparation, de reprise, de copie, d'allocation et d'encodage exposées pour T25 ; guide complété. `npm run check` réussit avec 578 tests. **Mesures sous SwiftShader seulement ; cadence, latence et coût sur GPU matériel restent à mesurer en T25.**

- [x] Unifier arrêt idempotent, remplacement de destination, annulation des opérations en attente, révocation de session et nettoyage des ressources/pistes/connexions. Reprendre après panne uniquement avec image valide et état explicite.
- [x] Implémenter les profils standard/réduit de projection, indépendants des profils des écrans du concert, les compteurs de passes/allocations/copies/encodage et les mesures de préparation/cadence/latence nécessaires à T25. Préserver le profil précédent en cas d'échec.
- [x] Exposer clairement limitations d'arrière-plan, absence de son, connexion locale et erreurs ; compléter le guide avec la préparation du cadrage, les mouvements doux, la projection câblée et l'appairage QR/adresse/code.
- [x] Résultat attendu : cycle complet exploitable et documenté, sans réduction silencieuse de qualité ni perturbation du direct. Couverture requise : matrice T25, ligne T24.

### T25 [CURRENT] — Vérifier l'ensemble et effectuer la recette finale sur matériel

Dépendance : T24. **Étape active, en cours ; dernière tâche obligatoire.** Avancement du 20 novembre 2026, détaillé dans le [rapport T25](docs/validation/T25.md). La partie automatisable sur la machine de régie est faite. Elle a révélé un défaut majeur, corrigé : la liste de rendu était reconstruite à chaque image (10,9 → 31,3 images/s pour le concert seul sur GPU matériel). L'objectif de 30 images/s n'est pas atteint pendant un passage (17 à 20) ni pendant la projection (16,5 à 20,3) ; une proposition fondée sur les mesures est consignée. Les essais sur écran externe réel, téléphone et second ordinateur, ainsi que le parcours de confort par une personne, restent à faire. Cette étape regroupe toute la matrice de vérification de la projection et reprend intégralement l'ancienne recette T19 du socle/transitions. Les tests associés à chaque fonctionnalité sont écrits et exécutés lors de son implémentation, avant de la marquer terminée ; leur définition est centralisée ici. T25 exécute la non-régression complète et la recette croisée sur les appareils réels, sans repousser la détection des erreurs jusqu'à la fin.

| Étape couverte | U — métier et ports simulés | I — adaptateurs et cycle de vie | B/M — navigateur, rendu et appareils réels |
| --- | --- | --- | --- |
| T19 — contrats | États, commandes distinctes, IDs invalides, nombres non finis, budgets et droits du récepteur | Capacités absentes, refus, délais, annulations et résultats périmés | Aucune capacité indisponible présentée comme détectée |
| T20 — image | Comptage des consommateurs et indépendance des routes | Caméra hors registre, propriétaire unique, liste de rendu propre, acquisition/échec/libération ; NullEngine pour assemblage uniquement | Mire asymétrique, ratio/couleurs, image générale avec écrans animés et effets à jour, sans régie/aides/retard d'une image systématique ni boucle |
| T21 — confort | Bornes FOV/cible/élévation, chemin court, continuité contre obstacles, amortissement et vitesses à différentes cadences | Focus exclusif, relâchement, Échap, blur, pointercancel et masquage, restauration des entrées | Souris/trackpad/clavier ; mouvements doux, horizon, arrêt sûr, retour général bloqué/autorisé ; poses/routes et observation inchangées |
| T22 — écran externe | États sans écran, inconnu, refus et erreur distincts | Ouverture/fermeture, autorisation, fenêtre bloquée, écran retiré et plein écran quitté | Windows/Chromium avec écran réel ; repli manuel/API absente ; régie visible séparément ; cadrage conservé après resize |
| T23 — récepteur | Expiration, code incorrect, autorisation, révocation et remplacement unique | Signalisation, ICE, délais, piste média interrompue, réseau perdu et résultat périmé | Un téléphone et un autre ordinateur réels, alternativement ; QR/adresse/code, lecture et plein écran, refus avant accord, Wi-Fi et Ethernet selon équipement ; réseau isolé en erreur explicite |
| T24 — robustesse | Profil capturé, rollback et arrêt idempotent | Nettoyage des pistes, connexions, fenêtres, textures, observateurs et timers ; échec pendant changement de profil | Passage entre destinations/profils, onglet masqué, perte de contexte GPU et retour ; aucune reconnexion non autorisée |

- [ ] **Non-régression complète** (en cours : `npm run check` réussi ; suite navigateur à 105/106 puis `cacheIsolation` corrigé et réussi seul ; détail scénario par scénario non encore rédigé) : `npm run check` et suite navigateur complète ; scénarios 1 à 27 validés avec résultats détaillés. Rechercher le blocage de démarrage T18 lors d'une longue sélection entièrement réussie ; la seule relance isolée ne ferme pas cette observation. Conserver les rapports et décisions historiques sans en modifier les conclusions.
- [x] **Longue série** (rapport T25 : 110 transitions, 20 cycles de projection, 20 cycles du runtime, ressources revenues à leur niveau) : au moins 100 transitions variées incluant annulations et échecs, avec aperçu, projection active/inactive et destinations alternées ; au moins 20 cycles de montage/démontage du runtime et 20 cycles projection/arrêt. Compteurs revenus au niveau attendu après retrait du dernier consommateur, sans fuite de matériaux, textures, caméras, observateurs, pistes média ou sessions.
- [ ] **Rendu et ergonomie** : recette Windows/Chromium WebGL2, picking et lisibilité, effets à 0/25/50/75/100 %, trajet et relais vers B, caméra générale pendant les passages, absence de boucle, profils du concert et de projection. Inspecter les captures Windows avant adoption, sans écraser les références macOS. Faire réaliser un parcours général → zoom → rotation lente → retour général → projection par une personne et consigner les réglages de confort retenus.
- [ ] **Matériel et réseau** : identifier OS, versions de navigateurs, CPU/GPU, backend effectif, écran/câble/adaptateur, téléphone/ordinateur récepteur et réseau. Distinguer résultats simulés, SwiftShader, GPU réel et appareils non disponibles ; aucun test simulé ne remplace la recette multiappareil. Tester l'invalidation des codes et l'absence de diffusion à un récepteur révoqué.
- [ ] **Performance** (mesurée sur GPU matériel pour la coupe, le fondu, l'effet complexe, le trajet, l'aperçu, la projection en fenêtre et WebRTC ; objectif de 30 images/s manqué avec projection et pendant les passages, proposition à décider) : appliquer la section 9 à coupe, fondu, effet complexe, trajet, aperçu, projection écran externe et WebRTC, avec trois sources initiales distinctes. Relever pics de captations (3/4/5 sans projection, 4/5/6 avec), allocations, copies, encodage, préparation, temps d'image moyenne/P95, images reçues/perdues et latence de bout en bout. Ne déduire aucune performance matérielle de SwiftShader ou de NullEngine.
- [ ] **Livrable final** : rapport `docs/validation/T25.md`, captures inspectées, mesures par profil/destination et guide à jour. Toute cible manquée, instabilité ou combinaison non testée reste explicitement ouverte avec proposition fondée sur les mesures ; ne pas déclarer T25 terminée tant que les critères obligatoires ne sont pas satisfaits.

## 9. Objectifs de performance et définition de terminé

Cible indicative : au moins 30 images/s en moyenne sur une séquence de 60 secondes après 10 secondes de chauffe, canvas 1280 × 720, ratio de pixels plafonné à 1,5, 100 spectateurs et trois sources vidéo distinctes à 1024 × 576. La machine de référence n'étant pas encore définie, cette cible doit être confirmée et mesurée sur la machine d'expérimentation ; aucune garantie universelle n'est avancée.

Consigner OS, navigateur/version, CPU/GPU, ratio de pixels, résolution réelle du canvas, qualité des ombres, nombre de meshes/draw calls et RTT actives. Rapporter moyenne et 95e percentile du temps d'image. Tester avec onglet visible. En cas de cible manquée, documenter la cause et un profil réduit proposé, par exemple RTT 512 × 288 ; ne pas masquer une baisse de qualité dans les résultats.

Le socle est terminé quand T01 à T11 sont validées, que les dix scénarios fonctionnent, que chaque feature possède ses tests unitaires et ses validations complémentaires, que l'architecture est respectée et que le guide permet à un nouvel utilisateur de manipuler une caméra et de diffuser son image sur plusieurs écrans. Toute vérification non exécutée reste indiquée comme telle.

La phase transitions est implémentée à T12…T18 ; sa recette finale est désormais intégrée à T25. Elle est entièrement validée lorsque ces étapes et la partie transitions de T25 satisfont les scénarios 11 à 20 avec non-régression du socle, et que le guide distingue effets, trajets et raccords manuels. Les plafonds de la section 5.4 sont vérifiés en préparation, pendant le passage, après annulation et après retour au repos.

Mesurer également des séquences répétées de transitions sur 60 secondes après chauffe, avec trois sources initiales distinctes, ainsi que le cas d'aperçu au repos. Conserver la cible indicative de 30 images/s et publier moyenne/P95, pics de ressources et temps de préparation pour chaque profil. La cible reste à confirmer sur la machine matérielle choisie ; les résultats logiciels historiques de T11 ne constituent pas une validation matérielle de cette nouvelle phase. Aucune baisse automatique et silencieuse de qualité n'est admise pour masquer un dépassement.

Pour la projection, appliquer le même protocole de 10 secondes de chauffe et 60 secondes de mesure, avec et sans projection, puis séparément pour écran externe et WebRTC. Identifier la résolution et la cadence réellement reçues, le profil de sortie, le coût d'encodage et les copies, ainsi que les caractéristiques du réseau. Viser 30 images/s pour la régie et la sortie, sans les confondre ; relever la latence de bout en bout avec un événement visuel commun et une méthode documentée (pas une soustraction d'horloges non synchronisées). Consigner moyenne/P95 et interruptions ; fixer le seuil de latence jugé confortable et les valeurs de mouvement à partir des essais T25, avant de conclure la recette. Le profil réduit doit être proposé explicitement si le profil standard manque sa cible.

La phase projection est terminée quand T19…T24 et la recette T25 sont validées, que les scénarios 21 à 27 passent avec la non-régression 1 à 20, que l'écran externe et au moins un téléphone et un autre ordinateur ont été essayés comme récepteurs alternatifs, et que le guide décrit les connexions et limites réellement constatées. Un équipement indisponible ou un parcours non exécuté reste une limite ouverte ; la planification documentaire seule ne termine aucune de ces étapes.

## 10. Extensions possibles après le socle

### T26 [DONE] — Réunir l’atelier de décors et la régie (validation PC, 15 décembre 2026)

Extension explicitement demandée par Aya : utiliser ses décors dans la régie de Hyppolite et afficher les captations sur ses écrans. La géométrie commune est remplaçable sans recréer les caméras ; les écrans plats/cylindriques empruntent les trois sorties vidéo et leurs transitions, sans nouvelle captation ni récursion. L’atelier intégré modifie ce même concert ; le décor est conservé localement et le bouton VR affiche la même scène. Critères vérifiés par 824 tests unitaires/intégration, trois nouveaux parcours de fusion et les régressions/browser/build détaillées dans [le rapport](docs/validation/AYA_REGIE_FUSION.md). La recette matérielle T25 reste courante et ouverte ; cette étape ne valide pas le nouveau dépôt WAM ni la cadence du Quest.

Les transitions, le moniteur de prévisualisation et les trajets entre cadrages sont implémentés à T12…T18. La caméra générale et la projection sont planifiées à T19…T24 ; leur recette et celle des transitions terminent le plan à T25. Ces fonctions ne figurent plus parmi les idées sans tâche.

Restent facultatifs : sauvegarder/restaurer les poses et affectations dans un format versionné ; travelling permanent et suivi d'un musicien ; assets GLB détaillés ; son et synchronisation musicale ; enregistrement ; profils de qualité supplémentaires ; détection automatique de raccords ou recherche générale de chemins. Chacune de ces extensions nécessitera sa propre tâche, ses critères et ses tests avant implémentation.

### T27 [DONE] — Combiner la régie complète et les décors d'Aya (17 décembre 2026)

Demande de Hyppolite : réunir toutes les fonctions de `hippolyte_branch_virtual_cam` (galeries, aperçu caméra, mouvements enregistrés, cercle ORBITE / HAUTEUR, écrans ajoutés…) avec `aya-scene-et-decore` (atelier de décors, import JSON, VR, projets sauvegardés, inventaire des écrans du décor, lumières). La fusion est faite sur la branche locale `integration-regie-decors` ; les deux branches d'origine restent intactes. Critères : les deux suites unitaires/intégration passent ensemble ; chaque écran vidéo d'un décor chargé est son propre écran au pupitre (1 à 6, touche et route) ; un écran posé par un autre code reste détecté ; l'en-tête garde tous les boutons des deux branches. Le parcours `tests/e2e/decorCameras.spec.ts` (Chrome, décor « festival » importé) vérifie les actions caméra sur un décor : sélection au pupitre et par le boîtier, FOV, DÉPLACER (question d'enregistrement refusée), VISER, RÉINITIALISER, diffusion en fondu sur les trois sorties et les écrans du décor, trajet virtuel à travers les obstacles du décor, ajout puis suppression d'une caméra au clic droit, aperçu caméra. Revue complète du 17 décembre 2026 (« revoir toutes les actions sur les caméras ») : Vitest (900 tests), toute la suite navigateur de la régie et les cinq configurations d'Aya (fusion, régressions, VR, atelier, modules) passent sur Chrome. Les captures de référence qui montrent les musiciens ou la scène (groupe rapproché, caméras C4, C7, C8, C9, effets Glitch, Zoom, Volet de luminance, Écran partagé, Rolling Cubes, Mosaïque et Grid Morph sur le concert) ont été renouvelées, après inspection, pour les modèles de scène et de musiciens de la bibliothèque commune ; seuls les musiciens et les escaliers diffèrent. Les délais de démarrage à froid sont allongés dans trois tests (page plus lourde). Le test du pupitre déplacé en haut à gauche clique la touche 9, car les touches de gauche passent alors sous le groupe RÉGIE de l'en-tête. Règle des écrans : [décision 0010](docs/decisions/0010-ecrans-du-decor-et-ecrans-ajoutes.md). Les limites `screenLimits` (6 écrans, numéros 1 à 99) sont désormais définies dans `packages/stage-kit` et réexportées par la régie.

### T28 [DONE] — Aligner la régie et les décors sur BabylonJS 8.56.2 (18 décembre 2026)

Demande de Hyppolite : passer le projet de BabylonJS 9.34.0 à **8.56.2**, uniquement sur la branche `integration-regie-decors` (ligne 8.56 de WAM JAM Party). Les autres branches restent en 9.34.0 ; aucun fichier WAM n'est modifié. `@babylonjs/core` et `@babylonjs/gui` sont fixés en version exacte 8.56.2 ; `packages/stage-kit` accepte déjà `>=8.56.0 <10`. Aucun chemin d'import ni signature n'a changé ; les mécanismes cités par l'architecture et les bonnes pratiques (liste de rendu observée, ordre de `customRenderTargets`, `setArray2`, cinquième argument de `ShaderMaterial`, `maxFPS`) ont été revérifiés dans les sources 8.56.2.

Deux écarts de comportement de la 8.56.2 sont traités :

- **Échec de téléchargement d'un shader** : en 8.56.2, l'import dynamique raté des shaders reste une promesse rejetée non gérée, sans `onEffectErrorObservable` ; la page restait sur « Préparation des shaders et du rendu… ». `watchSceneReadiness` écoute désormais `unhandledrejection` pendant le démarrage et affiche « Impossible de préparer le rendu » comme avant. Deux tests unitaires et le parcours `shaderLoading` le vérifient.
- **Matériau par défaut de la scène** : en 8.56.2, modifier une propriété d'un matériau crée paresseusement `scene.defaultMaterial`, possédé et libéré par la scène. Les tests de libération l'excluent par `tests/helpers/sceneMaterials.ts` ; aucun code applicatif n'est modifié pour cela.

Validation PC (Windows, Chrome installé, SwiftShader) : TypeScript, ESLint, build et build du récepteur réussis ; 903 tests unitaires/intégration dans 108 fichiers. Parcours navigateur : 150 parcours exécutés, 4 ignorés par conception (Pages, trois mesures de performance). Lors de la première exécution groupée, 14 échecs : `shaderLoading` (régression corrigée ci-dessus) et 13 dépassements de délai, dont des fichiers lancés hors de leur configuration dédiée. Tous ont réussi relancés seuls avec un navigateur : `asset-modules` (configuration assets, 5/5), `editing`, `headerAlignment`, `routing` (configuration fusion-regression, 12/12), `shaderLoading` et `panel`, `longSeries` (20 cycles de projection), `movements` et deux parcours `transitions`. Aucune mesure sur GPU matériel ni essai VR sur casque n'a été refait avec cette version : les recettes T25 et T12 décors restent ouvertes.

## 11. État actuel de l'application (au 17 décembre 2026)

Cette section décrit **uniquement le comportement en vigueur**, écran par écran, pour reproduire l'application sans relire l'historique. En cas d'écart avec un paragraphe plus ancien des sections 4 et 5, cette section prévaut ; les valeurs exactes d'interface sont dans la section 12.

### 11.1 Vue d'ensemble de l'écran

- Plein écran : la vue 3D du concert occupe toute la fenêtre. Par-dessus : l'en-tête en haut à gauche, le panneau d'état en bas à gauche, et, selon l'usage, le pupitre, les galeries, l'aperçu caméra, le cadre ● Enregistrer et le cercle ORBITE / HAUTEUR.
- Aucune étiquette d'état visible au lancement ; seule une erreur de démarrage ou de rendu s'affiche en haut à droite.
- Textes visibles courts ; les explications et raisons de refus passent par les info-bulles (survol) ou le message du pupitre.

### 11.2 Vue d'observation

- Glisser (bouton gauche) : orbite. Glisser (bouton droit) : déplacer la vue. Molette ou deux doigts : zoom. ZQSD ou flèches : déplacement. R ou « Vue régie (R) » : vue initiale. H : afficher/masquer le cadre jaune de la caméra sélectionnée.
- Clic sur un boîtier de caméra : la sélectionne et affiche son cadre jaune (axe et frustum) ; second clic sur la même : masque le cadre ; troisième : le réaffiche.
- Clic droit (sans glisser) : menu de scène sans titre. Sur une surface ou dans le vide : « Ajouter une caméra ici ». Sur un boîtier : « Projeter Cn » (jamais C1) puis « Supprimer Cn » (grisée avec raison au survol si refusée). Pendant une projection : « Arrêter la projection ». Échap ou un clic ailleurs ferme le menu.
- Caméras : C1…C9 au lancement, jusqu'à 18 ; toute caméra est supprimable sauf la dernière et sauf si elle est à l'antenne, en passage, en test, enregistrée ou rejouée, en cours de geste ou projetée. Ajouts et suppressions ne sont pas gardés au rechargement.

### 11.3 En-tête

Sous « DS4H · LABORATOIRE BABYLONJS », « Caméras virtuelles » et « Concert virtuel · Régie 3D », une colonne de contrôles de même largeur et de même hauteur, en deux groupes séparés de 14 px (8 px entre deux contrôles d'un groupe). Chaque groupe commence par son titre court.

**DÉCOR** (titre vert, boutons à bord vert) :

1. Rangée de trois boutons égaux : « Atelier » (ouvre l'atelier de décors dans une fenêtre ; info-bulle « Atelier de décors · » suivi du nom du décor ou de l'état), « Importer » (choisit un fichier JSON de décor) et « VR » (« ◉ VR » quand un casque est prêt, « Quitter la VR » pendant l'immersion ; info-bulle = état du casque). Ces boutons restent inactifs tant que la scène n'est pas prête.
2. « ▸ Écrans du décor · n » : volet repliable qui liste les écrans du décor et leur sortie (voir 11.11) ; la flèche tourne vers le bas quand il est ouvert.

**RÉGIE** (titre bleu) :

1. « Effets de transition » + pastille de l'effet de la caméra sélectionnée (« Aucun ») : ouvre/ferme la galerie des effets (11.6).
2. « Pupitre de régie » : affiche/masque le pupitre (11.4) ; surligné quand il est affiché.
3. « Aperçu caméra » : ouvre/ferme l'aperçu (11.7).
4. « Mouvements enregistrés » + compteur (ou « REC » pendant un enregistrement) : présent seulement s'il existe un mouvement ou un enregistrement ; ouvre/ferme la galerie (11.8).

Sous la colonne : un message d'erreur de décor seulement s'il y en a un (rouge). Les phrases d'état non erronées ne sont pas affichées ; elles restent lisibles par un lecteur d'écran et dans les info-bulles. L'en-tête n'a ni fond ni bord, pour laisser voir l'écran 1 et la caméra C2. Le sur-titre, le sous-titre et les titres de groupe ont un petit fond sombre, et les textes une ombre, pour rester lisibles sur un décor clair.

### 11.4 Pupitre de régie

- Masqué au lancement. Affiché par-dessus la vue, en bas à droite, à 41 % de la hauteur de la vue ; jamais masqué par le concert ni filmé. Glisser son boîtier (hors touches) le déplace ; double-clic sur le boîtier : retour en bas à droite ; place gardée au rechargement.
- En haut : titre « RÉGIE · CONCERT LIVE » à gauche, et la touche de page à droite : « ÉDITION » (page d'édition) ou « PROJECTION » (page de projection, surlignée). Un clic passe à l'autre page.
- Colonne gauche (toutes pages) : « CAMÉRAS », grille 3 × 3 des touches 1…9 (une caméra absente est grisée ; C10…C18 se sélectionnent par leur boîtier), ligne « Sélection : Cn · FOV n° », lignes « Écran n ← Cn » (une par écran), « VUE RÉGIE (R) » et « AIDE ».
- Colonne droite, en haut (toutes pages) : « ÉCRANS CIBLES », une touche par écran (« ✓ 1 / GAUCHE », « 2 / DROITE », « 3 / CENTRE », puis les écrans ajoutés), puis « TOUS LES ÉCRANS » et « DIFFUSER ».
- Page ÉDITION, dessous : « DÉPLACER », « ORIENTER », « VISER LA SCÈNE », « RÉINITIALISER », « AIDES : OUI/NON », « PAUSE/REPRENDRE » (deux colonnes), puis le curseur « FOV n° » sur toute la dernière ligne (20°–90°).
- Page PROJECTION, dessous : « VUE GÉNÉRALE », « VITESSE NORMALE/LENTE », puis « CIBLE ← », « CIBLE ↑ AVANT », « CIBLE ↓ ARRIÈRE », « CIBLE → », puis le curseur « ZOOM / FOV n° » (vers la droite : FOV plus étroit, 90° → 20°). ORBITE et HAUTEUR ne sont pas sur le pupitre (11.10).
- En bas à droite : message de régie (dernier résultat, refus, ou raison de la touche survolée) ; sur la page PROJECTION, état de la projection et « Cibles : … ».
- États des touches : SÉLECTION (caméra choisie), ✓ (écran ciblé), EN DIFFUSION (caméra à l'antenne), EN TRANSITION (pendant un passage), grisée avec raison au survol.

### 11.5 Panneau d'état (bas à gauche)

Plié au lancement sur la ligne « Sélection : Cn · FOV n° » avec « Vue régie (R) » et « Aide ». Déplié : routes des écrans, message, effet en cours, état de projection, « Sortie : fenêtre locale / écran externe / appareil réseau », « Projeter » / « Arrêter la projection », « Profil : 720p / 360p », et, avec un appareil réseau, le QR code, l'adresse, le code et « Autoriser l'appareil », « Refuser », « Nouveau code ». Déplaçable ; place gardée. « Aide » ouvre l'aide, qui se ferme d'un clic hors de son texte ; elle contient aussi « Qualité vidéo » (Standard 1024 × 576 / Réduite 512 × 288).

### 11.6 Galerie des effets de transition

- Fenêtre non modale en haut à droite ; × , Échap (dans la galerie) ou le bouton de l'en-tête la ferment.
- Treize effets en cartes, par familles Essentiels (Coupe, Fondu enchaîné, Fondu au noir, Volet), Grilles (Rolling Cubes, Mosaïque, Grid Morph), Graphiques (Glitch, Zoom, Volet de luminance, Écran partagé), Trajet (Spirale aérienne, Trajet virtuel). Vignette animée ; survol : phrase d'explication. Galerie ouverte, cliquer une caméra rejoue les vignettes avec les images fixes réelles A (source du premier écran coché) et B (caméra sélectionnée).
- Un effet par caméra : clic = choisir pour la caméra sélectionnée ; reclic = enlever. Aucun par défaut (coupe directe). « Effet de Cn : … » et « Autres caméras » sous le titre.
- Réglages en haut : DURÉE − / + (100–3 000 ms par 100 ms, 600 ms par défaut ; trajet 500–10 000 ms par 500 ms, 2 000 ms ; spirale 4 000–10 000 ms, 8 500 ms), DIRECTION (volet), RÉGLAGES GRILLE / RÉGLAGES EFFET (GRILLE ou BANDES ou DÉTAIL DU MASQUE, GRAINE − / +, AMPLITUDE ou RELIEF ou DOUCEUR, RETOUR EFFETS), POINTS DU TRAJET (3 points au plus), SÉQUENCE (MODE SIMULTANÉ/DÉCALÉ, ORDRE DES ÉCRANS, DÉLAI ± 100 ms de 0 à 1 000 ms, EFFETS), ANNULER TRANSITION.
- DIFFUSER (pupitre) joue l'effet de la caméra sélectionnée sur les écrans cochés.

### 11.7 Aperçu caméra

Fenêtre déplaçable par sa barre (⋮⋮, « Aperçu », liste des caméras, pastille « Hors antenne » / « À l'antenne · écrans … » / « projetée », ×). Image 16:9 de la caméra choisie (= sélection du pupitre). Dans l'image : glisser = orbite, Maj + glisser = panoramique, Ctrl + glisser = travelling, molette = avancer/reculer, Échap = annuler le geste. Boutons « Diffuser » et « Projeter ». Place gardée.

### 11.8 Mouvements enregistrés

- DÉPLACER ou ORIENTER ouvre la question « Enregistrer le mouvement de Cn ? » (« Enregistrer » / « Ne pas enregistrer »). L'enregistrement s'arrête 1,5 s après le dernier geste, par un second clic sur l'outil, Échap, un changement de caméra ou « Arrêter l'enregistrement » (120 s au plus). Nom : movement_n ; 50 au plus, gardés dans le navigateur.
- Galerie déplaçable par sa barre de titre (place gardée ; double-clic : retour). Une carte par mouvement : aperçu animé (12 images réelles, boucle de 2 à 5 s, barre d'avancement ; « Préparation… » avant), « movement_n », « Cn · durée », « ▶ Cn » (appliquer à la caméra sélectionnée), « Diffuser », « × ». 1–2 mouvements : 2 cartes par ligne ; 3 : 3 ; 4 et plus : 4, à la taille des cartes d'effets, en liste défilante. Carte en lecture surlignée.

### 11.9 Projection

- « Projeter » (panneau d'état) ou « Projeter Cn » (clic droit) ouvre la sortie choisie : fenêtre locale (par défaut), écran externe détecté, ou appareil réseau (`npm run receiver`, QR, code à 6 chiffres valable 120 s, autorisation). La fenêtre publique montre l'image sans régie ni aides ; « Afficher en plein écran » si nécessaire.
- Image : vue générale cadrée (par défaut) ou ce que voit une caméra Cn (C1 exclue), coupe directe pendant la projection. Avec une caméra projetée, le cadrage est refusé avec explication ; VUE GÉNÉRALE revient à la vue générale.
- Pendant la projection : cadre « ● Enregistrer » en haut au centre (déplaçable par ⋮⋮) qui filme l'image publique et la sauvegarde (`projection-AAAA-MM-JJ_hh-mm-ss.webm`), « Rejouer », lecteur « Projection enregistrée » avec « Ouvrir un fichier… ».

### 11.10 Cercle ORBITE / HAUTEUR

Visible seulement pendant la projection, à droite au-dessus du pupitre. Curseur horizontal vert ORBITE (−180° à 180°) et curseur vertical bleu HAUTEUR (10° à 80°, haut = plus haut) qui se croisent au centre ; depuis le centre, le premier mouvement choisit le curseur. Glisser le fond du cercle le déplace ; double-clic : retour ; place gardée. Grisé (raison en info-bulle) quand une caméra est projetée.

### 11.11 Écrans

Trois écrans (1 gauche, 2 droite, 3 centre) au lancement ; un autre code peut en ajouter jusqu'à six (surface `video-surface`), aussitôt branchés, montrés sur le pupitre et utilisables partout (section 5.2). Quand un décor d'Aya est chargé, les trois écrans de démonstration sont masqués. Chaque écran vidéo du décor devient l'écran n du pupitre (n = son rang parmi les écrans vidéo, six au plus), avec sa touche « ÉCRAN n », sa ligne de route et sa propre image ; le pupitre ne montre que ces écrans (décision 0010). Le volet « Écrans du décor » liste chaque surface (« Écran n · Plat » ou « Cylindrique », « Pupitre · Cn » ou « Couleur / texture »), avec un choix « Vidéo · touche au pupitre » ou « Couleur / texture ». Sans écran vidéo dans le décor, le pupitre garde GAUCHE, DROITE, CENTRE.

## 12. Annexe — Constantes d'interface (au 17 décembre 2026)

Valeurs exactes de l'application, pour une reproduction fidèle. Les unités du pupitre sont celles de son repère 3D (face de 13 × 8,2, origine au centre, x vers la droite, y vers le haut).

### 12.1 Couleurs et typographie

| Usage | Valeur |
| --- | --- |
| Police | `system-ui, sans-serif` ; texte `#e4edf5` sur fond `#101823` |
| Bouton HTML | fond `#1c3442`, bord `#527183`, rayon 6 px, survol `#2b4d5e`, focus contour `#f2b64c` 2 px, désactivé opacité 0,45 |
| Accent « choisi / ouvert » | bord `#f2b64c`, fond `#2c2a1f` (boutons d'en-tête) ou `#5c4424` (commandes) |
| Message positif / erreur | `#93dfc5` / `#ffb5b5` |
| Fenêtres (galeries, aide, aperçu) | fond `#101823f5`, bord `#527183`, rayon 10–12 px, ombre `0 6px 20px #0008` |
| Menu de scène | fond `#121b25`, bord `#3b4b5c`, survol `#9b511c`, largeur min. 220 px, z-index 20 |
| Pupitre : boîtier / touches | `#13232d` / `#355567` |
| Pupitre : face de touche | normale `#203e50`, choisie `#705324`, DIFFUSER `#9b511c`, grisée `#263039` (texte `#82939e`), texte `#f0f7fa` |
| Pupitre : bord de touche | survol `#ffffff`, choisie `#ffd16a`, à l'antenne `#6ee7c4`, normal `#527e91` |
| Pupitre : curseurs | piste de 36 % à 94 % de la face, accent `#6ee7c4` (grisé `#5d6b74`) |
| Pupitre : textes d'état | sélection `#ffd16a`, routes et effet `#a5efd7`, message `#c9e4ec` (erreur `#ffc0b4`, 40 caractères par ligne) |
| Cercle de projection | ORBITE `#64d98a`, HAUTEUR `#5b8cff` (libellé `#8fb0ff`), valeurs `#eef6f8` |
| Enregistrement | bord `#e05b5b`, fond `#3a1d22`, en cours `#a8323c` pulsé 1,2 s |

### 12.2 Positions et tailles

| Élément | Valeur |
| --- | --- |
| En-tête | haut 30 px, gauche 32 px ; titre `clamp(24px, 3vw, 38px)` ; colonne de boutons, écart 8 px, marge haute 12 px ; boutons 13 px, marge interne 7 × 12 px, icône 26 × 15 px ; groupes DÉCOR / RÉGIE : écart 14 px entre groupes, 8 px dans un groupe ; titre de groupe 10 px gras, espacement 0,16 em, sur fond `#101823cc` (marge interne 3 × 7 px, rayon 4 px), DÉCOR `#8fe0b7`, RÉGIE `#9cc8dc` ; sur-titre et sous-titre sur le même fond ; ombre des textes `0 1px 2px #000d, 0 0 10px #000a` ; tous les contrôles hauts de 36 px ; boutons du décor : bord `#3f9a72`, fond `#132a22` (survol `#1b3d30`) ; rangée Atelier / Importer / VR : grille de 3 colonnes égales, écart 6 px, marge interne 7 × 6 px, texte centré ; « Écrans du décor » : 13 px, marge interne 7 × 12 px, flèche ▸ ; l'en-tête garde la marge interne de 16 px et la largeur au plus 390 px de la branche décors, mais **sans fond ni bord** (transparent) : l'écran 1 et la caméra C2 restent visibles derrière |
| Panneau d'état | bas 16 px, gauche 32 px, largeur max. 510 px, police 11 px |
| Aide | haut 155 px, gauche 32 px, largeur max. 420 px, z-index 3 |
| Pupitre superposé | 41 % de la hauteur de la vue, centre par défaut (0,54 ; −0,55) en coordonnées normalisées de la vue, à 2 m de l'observateur |
| Galerie des effets | fixe, 16 px du haut et de la droite, largeur `min(440px, 100vw − 32px)`, hauteur max. 54 % de la vue, défilante, z-index 4 ; cartes `minmax(92px, 1fr)`, écart 6 px, vignettes 16:9 |
| Galerie des mouvements | même taille ; 16 px du haut, 300 px de la gauche ; cartes `minmax(180px)` (1–2), `minmax(120px)` (3), `minmax(92px)` (4 et plus) |
| Question d'enregistrement | 84 px du haut, centrée, z-index 5 |
| Aperçu caméra | 96 px du haut, 24 px de la droite, largeur `min(420px, 100vw − 32px)`, image 16:9 (rendu 960 × 540) |
| Cadre ● Enregistrer | 16 px du haut, centré, largeur max. 360 px |
| Lecteur vidéo | 64 px du haut, centré, largeur `min(720px, 100vw − 32px)`, z-index 6 |
| Cercle ORBITE / HAUTEUR | diamètre 168 px, 30 % de la hauteur depuis le haut, 7 % de la largeur depuis la droite ; curseurs 132 × 16 px croisés au centre ; zone centrale 22 px |

### 12.3 Touches du pupitre (centre x, centre y, largeur × hauteur)

| Touches | Position |
| --- | --- |
| Titre « RÉGIE · CONCERT LIVE » | (−3,2 ; 3,65), 5,4 × 0,5 |
| « CAMÉRAS » / « ÉCRANS CIBLES » | (−3,2 ; 3,05) 5,4 × 0,4 / (2,7 ; 3,05) 6,1 × 0,4 |
| Caméras 1…9 (n = 0…8) | x = −5 + (n mod 3) × 1,8 ; y = 2,15 − ⌊n/3⌋ × 1,4 ; 1,62 × 1,22 |
| Écrans (3 au plus, n = 0…2) | x = 0,6 + n × 2,05 ; y = 2,3 ; 1,87 × 0,85 |
| Écrans (4 à 6) | même ligne de −0,335 à 5,635, écart 0,12, largeurs égales |
| Page ÉDITION / PROJECTION | (1,05 ; 3,65), 2,95 × 0,5 |
| Grille d'édition (n = 0…7 : TOUS LES ÉCRANS, DIFFUSER, DÉPLACER, ORIENTER, VISER LA SCÈNE, RÉINITIALISER, AIDES, PAUSE) | x = 1,05 + (n mod 2) × 3,15 ; y = 1,25 − ⌊n/2⌋ × 0,84 ; 2,95 × 0,65 |
| Curseur FOV | (2,625 ; −2,11), 6,1 × 0,65 |
| VUE GÉNÉRALE / VITESSE | (1,05 ; 0,41) / (4,2 ; 0,41), 2,95 × 0,65 |
| CIBLE ←, ↑ AVANT, ↓ ARRIÈRE, → (n = 0…3) | x = 0,36 + n × 1,527 ; y = −0,43 ; 1,42 × 0,65 |
| Curseur ZOOM | (2,65 ; −1,27), 6 × 0,65 |
| VUE RÉGIE (R) / AIDE | (−4,55 ; −3,55) / (−1,75 ; −3,55), 2,5 × 0,65 |

### 12.4 Textes et info-bulles

| Élément | Texte |
| --- | --- |
| Fenêtres déplaçables | « Glisser pour déplacer · double-clic pour remettre en place » ; aperçu : « Glisser la barre pour déplacer · double-clic pour remettre en place » |
| Cercle | « Glisser le cercle pour le déplacer · double-clic pour le remettre en place » ; ORBITE « Tourner autour de la scène » ; HAUTEUR « Monter ou descendre la caméra » ; centre « Glisser : horizontal = orbite, vertical = hauteur » |
| Question de mouvement | « Enregistrer le mouvement de Cn ? » / « Tous les déplacements, rotations et changements de FOV seront gardés. » / « Enregistrer » / « Ne pas enregistrer » |
| ● Enregistrer | « ● Enregistrer » ; en cours « ■ m:ss » ; info-bulles « Enregistrer ce que voient les spectateurs » / « Arrêter et sauvegarder la vidéo » ; « Rejouer » ; « Vidéo sauvegardée. » |
| Écran ajouté | « Écran n ajouté : prêt pour la diffusion. » ; « Écran n retiré. » ; « 6 écrans au plus. « nom » n'est pas branché. » |
| Caméras | « Cn ajoutée. » ; « Cn supprimée. » ; « Cn est projetée. » |
| Projection d'une caméra | « Cadrage indisponible : la projection montre Cn. Choisir « Vue générale » pour cadrer. » |

### 12.5 Mémoire du navigateur (`localStorage`)

`virtual-concert-director-panel` (place du pupitre), `virtual-concert-state-panel`, `virtual-concert-camera-preview`, `virtual-concert-movement-gallery`, `virtual-concert-projection-recorder`, `virtual-concert-projection-framing` (places des fenêtres), `virtual-concert-movements` (mouvements enregistrés, format versionné). Le décor courant et les projets d'Aya sont conservés dans IndexedDB (voir `docs/decors/ATELIER_ET_REGIE.md`), pas dans `localStorage`.

### 12.6 Effets : ordre, noms et info-bulles

| Ordre | Nom | Famille | Info-bulle |
| --- | --- | --- | --- |
| 1 | Coupe | Essentiels | La nouvelle image remplace l’ancienne instantanément. |
| 2 | Fondu enchaîné | Essentiels | L’ancienne image s’efface pendant que la nouvelle apparaît. |
| 3 | Fondu au noir | Essentiels | L’ancienne image descend au noir, puis la nouvelle en sort. |
| 4 | Volet | Essentiels | La nouvelle image se découvre depuis un bord. |
| 5 | Rolling Cubes | Grilles | Des blocs tournent d’un quart de tour pour montrer la nouvelle image. |
| 6 | Mosaïque | Grilles | La nouvelle image se révèle case par case, par petits fondus. |
| 7 | Grid Morph | Grilles | Chaque case se déforme pendant que la nouvelle image arrive. |
| 8 | Glitch | Graphiques | Des bandes horizontales se décalent pendant que la nouvelle image arrive. |
| 9 | Zoom | Graphiques | Les images se rapprochent de leur centre pendant le fondu. |
| 10 | Volet de luminance | Graphiques | La nouvelle image apparaît d’abord dans les zones claires d’un masque. |
| 11 | Écran partagé | Graphiques | Les deux images côte à côte, puis la nouvelle prend tout l’écran. |
| 12 | Spirale aérienne | Trajet | Un tour complet autour de l’artiste descend sur le public, puis avance jusqu’à la caméra choisie. |
| 13 | Trajet virtuel | Trajet | Un point de vue se déplace en 3D, de l’ancienne caméra à la nouvelle. |

Vignettes : animation CSS en boucle de 2,8 s (A bleu froid, B orange chaud tant qu'aucune image réelle n'est prise), étiquettes A et B en bas des images réelles ; avec « moins d'animations », A à gauche et B à droite, sans mouvement. Badge jaune sur la carte choisie.

### 12.7 Raisons de refus des commandes d'effet (info-bulle ou message)

« Aucune transition en cours. » · « Caméra participante verrouillée pendant le passage. » · « Attendre la fin du changement de qualité. » · « Animations indisponibles. » · « Les trajets imposent une séquence successive. » · « La spirale se joue en même temps sur tous les écrans cibles. » · « Ordre utilisé en mode décalé. » · « La mosaïque utilise seulement la grille et la graine. » · « Le zoom utilise seulement son amplitude. » · « Le zoom est indépendant de la graine. » · « Limite de graine atteinte. » · « Ajouter un point de passage. » · « Ajouter au moins deux points pour changer de point. » · « Trois points au maximum. » · « Limite spatiale atteinte. »

### 12.8 Scène, écrans, observateur et caméras de départ

- Plateau 20 × 12 m, hauteur 1,5 m, centre en Z = 10 ; toit à Y = 11 ; sol 80 × 80 m ; estrade de batterie 5 × 3 m, hauteur 0,6 m, au fond du plateau. Public : 144 spectateurs déterministes (graine 2026).
- Écrans : 1 « GAUCHE » 8 × 4,5 m centré (−17 ; 7 ; 10) ; 2 « DROITE » 8 × 4,5 m centré (17 ; 7 ; 10) ; 3 « CENTRE » 6,4 × 3,6 m centré (0 ; 8 ; 15,7).
- Observateur (VUE RÉGIE) : caméra orbitale, alpha −90°, beta 1,35 rad, rayon 44 m, cible (0 ; 4,5 ; 9).
- Caméras de départ (position → point visé, FOV vertical ; plans 0,1 et 200 m) :

| Caméra | Nom | Position | Visée | FOV |
| --- | --- | --- | --- | --- |
| C1 | Ensemble frontal | (0 ; 9 ; −21) | (0 ; 5 ; 10) | 48° |
| C2 | Côté gauche | (−13 ; 4 ; 1) | (−2 ; 2,8 ; 7,5) | 52° |
| C3 | Côté droit | (13 ; 4 ; 1) | (2 ; 2,8 ; 7,5) | 52° |
| C4 | Chanteur | (0 ; 3,6 ; 2,3) | (0 ; 2,8 ; 6,2) | 34° |
| C5 | Guitariste | (−7 ; 3,4 ; 3,5) | (−5 ; 2,8 ; 7,5) | 34° |
| C6 | Bassiste | (7 ; 3,4 ; 3,5) | (5 ; 2,8 ; 7,5) | 34° |
| C7 | Batterie | (−3 ; 4,3 ; 12,7) | (0 ; 3,1 ; 13,5) | 52° |
| C8 | Plongée plateau | (0 ; 9 ; 9) | (0 ; 1,6 ; 10) | 78° |
| C9 | Contrechamp public | (0 ; 4,5 ; 14) | (0 ; 1,6 ; −8) | 60° |

- Caméra ajoutée : « Caméra n », FOV 50°, regard vers +Z, posée à 1,5 m devant le point visé (12 m dans le vide).
- Projection générale : azimut 0° (depuis le public), élévation 20°, FOV 60°, distance calculée pour cadrer plateau et écrans en 16:9 avec 8 % de marge ; vitesses 30°/s, 2 m/s, 15°/s, lent 25 %.

### 12.9 Ce qui n'est pas dans cette annexe

Les formules des effets (section 5.4.1 et décision 0006), la courbe du trajet (T17), la spirale (décision 0008), la projection (décision 0007) et les règles de budget (sections 5.4.3 et 5.5.5) sont décrites dans leurs sections. Les captures de référence des rapports de validation (`docs/validation/`) montrent le rendu attendu.
