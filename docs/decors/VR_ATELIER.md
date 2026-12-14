# Bouton VR de l’atelier Aya

L’atelier possède une entrée WebXR pour visiter le décor courant en immersion. Le passage ne recharge pas le projet et ne demande pas d’export vers WAM. L’édition complète au clavier/souris reste disponible au retour. En immersion, les rayons sélectionnent les objets ; les gizmos de bureau sont masqués.

## Sur le casque

1. Lancer l’atelier sur le PC : `http://127.0.0.1:5184/decors.html`.
2. Activer le mode développeur du Quest, connecter un câble USB de données et accepter le débogage. Android Platform Tools doit fournir `adb` sur le PC.
3. Exécuter `adb devices`, puis `adb reverse tcp:5184 tcp:5184`.
4. Dans Meta Quest Browser, ouvrir `http://localhost:5184/decors.html`. Garder le serveur du PC ouvert.
5. Attendre la préparation puis cliquer sur **VR** dans la barre au-dessus de la vue. Accepter la session si le navigateur le demande.

Le décor, les textures et l’ambiance courants sont réutilisés. Le point de départ se trouve devant le concert, à hauteur humaine. Les unités restent des mètres.

- Joystick vers l’avant : viser une destination au sol puis relâcher pour se téléporter.
- Joystick latéral : tourner par crans.
- Rayon et gâchette : sélectionner un décor. Le panneau spatial affiche sa catégorie.
- Bouton spatial **Retour à l’atelier**, ou sortie immersive du navigateur : revenir au bureau avec le document et sa sélection conservés.

Le parcours ne crée pas de graphe audio : les instruments de l’atelier restent des représentations visuelles. Les outils musicaux sont dans WAM JAM Party.

## Disponibilité et récupération

Le bouton est désactivé avec un message si le navigateur n’annonce pas de prise en charge immersive. Connecter le casque puis recharger. Une origine HTTPS est nécessaire pour un site distant ; le transfert USB permet l’exception de développement localhost. Le refus d’autorisation laisse l’atelier utilisable et autorise un nouvel essai. Il n’y a pas d’entrée VR automatique au chargement de la page.

## Tests

`npm run test:vr` lance les recettes Playwright avec IWER (Meta, licence MIT), uniquement comme dépendance de développement. La fixture injecte l’émulateur avant le vrai démarrage de l’atelier. L’application livrée ne charge pas IWER.

Les tests vérifient l’absence de casque, le refus d’autorisation, une session stéréoscopique, le rendu continu après le délai d’inactivité, la sélection par contrôleur et deux entrées/sorties conservant le décor. Les tests de commandes couvrent aussi les arrivées tardives et le démontage.

L’émulation ne valide pas les performances, le confort ni les gestes sur le matériel réel. La recette Meta Quest reste à effectuer avec M. Buffa.

Références : [BabylonJS WebXR](https://doc.babylonjs.com/features/featuresDeepDive/webXR/introToWebXR/), [connexion USB Meta](https://developers.meta.com/vr/documentation/web/browser-remote-debugging/), [IWER](https://github.com/meta-quest/immersive-web-emulation-runtime).
