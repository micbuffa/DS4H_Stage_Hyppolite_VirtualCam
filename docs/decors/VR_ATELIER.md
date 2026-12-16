# Bouton VR de l’atelier Aya

L’atelier possède une entrée WebXR pour visiter le décor courant en immersion. Le passage ne recharge pas le projet et ne demande pas d’export vers WAM. L’édition complète au clavier/souris reste disponible au retour. Depuis T20, la gâchette maintenue permet de saisir et déplacer les accessoires ; relâcher les pose et conserve leur transformation. Les gizmos de bureau sont masqués. Ajouter ou supprimer un objet reste une opération de bureau ; le plateau reste fixe.

## Sur le casque

La version Pages se trouve sur https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/ . Ouvrir cette adresse dans Meta Quest Browser, attendre le rendu puis cliquer sur **VR**. Le serveur du PC et le câble USB ne sont pas nécessaires pour cette version publiée. Les sauvegardes de localhost ou d’un autre appareil ne sont pas transférées automatiquement.

Pour développer en local avec un câble USB :

1. Lancer l’atelier sur le PC : `http://127.0.0.1:5184/decors.html`.
2. Activer le mode développeur du Quest, connecter un câble USB de données et accepter le débogage. Android Platform Tools doit fournir `adb` sur le PC.
3. Exécuter `adb devices`, puis `adb reverse tcp:5184 tcp:5184`.
4. Dans Meta Quest Browser, ouvrir `http://localhost:5184/decors.html`. Garder le serveur du PC ouvert.
5. Attendre la préparation puis cliquer sur **VR** dans la barre au-dessus de la vue. Accepter la session si le navigateur le demande.

Le décor, les textures et l’ambiance courants sont réutilisés. Le point de départ se trouve devant le concert, à hauteur humaine. Les unités restent des mètres.

- Joystick vers l’avant : viser une destination sur le sol, une marche ou le plateau, puis relâcher pour se téléporter. Viser plus haut permet d’utiliser l’arc pour atteindre un niveau supérieur.
- Joystick latéral : tourner par crans.
- **A, manette droite** : afficher ou masquer l’aide et le bouton de retour. Le panneau est masqué à chaque entrée en VR pour dégager le concert.
- Rayon et gâchette maintenue : saisir un accessoire, le déplacer, puis relâcher pour le poser. Avec l’autre manette, la téléportation existante permet de se déplacer en le portant. Le panneau spatial affiche sa catégorie. Ce parcours est validé en émulation PC ; le nouvel essai Quest reste requis.
- Joystick de la main porteuse : pousser vers l’avant éloigne l’objet, tirer vers soi le rapproche. Cette manette ne déclenche pas la téléportation pendant la saisie ; l’autre conserve la navigation.
- Grip (bouton latéral) maintenu pendant la saisie : tourner la main horizontalement fait pivoter l’objet autour de Y. Sans grip, la rotation de la manette ne fait pas basculer le décor. Le survol du rayon ou de la souris montre un cadre sans modifier la sélection.
- Bouton spatial **Retour à l’atelier**, ou sortie immersive du navigateur : revenir au bureau avec le document et sa sélection conservés.

Les musiciens debout mesurent environ 1,72 à 1,81 m, accessoires de coiffure inclus. Leurs instruments suivent la même échelle ; leurs pieds restent sur le plateau ou l’estrade. Les musiciens, amplificateurs et spectateurs possèdent des volumes de collision : une place occupée ne sert pas de destination. Ces volumes simples suivent leur modèle ; ils ne constituent pas une simulation physique anatomique.

L’écran cylindrique est un écran extérieur non traversable, conformément au choix d’Aya. Le contour, la doublure sombre et une émission réduite permettent à l’éclairage de montrer sa courbure. Sa partie centrale n’est pas un espace de visite ; elle est interdite à la téléportation, même après rotation et redimensionnement.

Le dessus des six plateaux, des passerelles, de l’estrade et des escaliers est une destination. Un escalier ajouté suit sa position, sa rotation et son échelle. Les murs, cadres et autres objets solides bloquent le rayon ; un espace occupé à l’arrivée est refusé avec un indicateur rouge. Le petit recul instantané natif est désactivé pour ne pas contourner ces contrôles. Les accès intégrés sont dégagés des caissons de basses et une ouverture centrale est prévue dans les barrières.

Ces contrôles concernent les déplacements virtuels. Ils ne constituent pas une marche automatique avec gravité et ne peuvent pas empêcher une personne de se déplacer physiquement dans sa pièce.

Le parcours ne crée pas de graphe audio : les instruments de l’atelier restent des représentations visuelles. Les outils musicaux sont dans WAM JAM Party.

## Disponibilité et récupération

Sans prise en charge immersive, le bouton **VR · connecter un casque** ouvre les explications et indique l’adresse à ouvrir sur le Quest. Une origine HTTPS est nécessaire pour un site distant ; le transfert USB permet l’exception de développement localhost. Le refus d’autorisation laisse l’atelier utilisable et autorise un nouvel essai. Il n’y a pas d’entrée VR automatique au chargement de la page.

## Tests

`npm run test:vr` lance les recettes Playwright avec IWER (Meta, licence MIT), uniquement comme dépendance de développement. La fixture injecte l’émulateur avant le vrai démarrage de l’atelier. L’application livrée ne charge pas IWER.

Les tests vérifient l’absence de casque, le refus d’autorisation, une session stéréoscopique, le rendu continu après le délai d’inactivité, la sélection par contrôleur et deux entrées/sorties conservant le décor. Les tests de commandes couvrent aussi les arrivées tardives et le démontage.

Un premier essai matériel a été rapporté par Aya et M. Buffa : immersion et sol fonctionnels, mais accès aux marches et au plateau défaillant. Il motive la correction T15. L’émulation ne valide pas les performances ni le confort ; un nouvel essai du casque est requis pour valider cette correction.

Le retour suivant motive T16 : vérifier sur le Quest l’échelle des personnages, la lisibilité du cylindre et A (ouvrir, fermer, rouvrir puis Retour à l’atelier). Tester une place occupée par un musicien, un spectateur et le cylindre, puis une place libre et les quatre marches. La future édition immersive doit utiliser le catalogue et les outils de WAM JAM Party ; le panneau de l’atelier reste une aide provisoire, sans magasin concurrent.

Références : [BabylonJS WebXR](https://doc.babylonjs.com/features/featuresDeepDive/webXR/introToWebXR/), [connexion USB Meta](https://developers.meta.com/vr/documentation/web/browser-remote-debugging/), [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime).
