# 0007 — Caméra générale, projection et connexion locale

Date : 19 novembre 2026. Statut : orientation retenue pour T19…T24. Les contrats exécutables sont livrés et testés à T19 ([rapport](../validation/T19.md)) ; la faisabilité du chemin de copie et la recette ne sont pas encore validées. Référence : [spécification v2.3, section 5.5 et tâches T19…T25](../../CAMERAS_VIRTUELLES_SPEC.md).

## Besoin et évolution du plan

Le réalisateur veut filmer l'ensemble du concert par une caméra invisible dans le décor, zoomer et tourner autour de la scène avec confort, puis projeter son image sur un écran ou un appareil récepteur. La caméra possède ses propres commandes ; aucune modification du décor, de l'observateur ou des neuf caméras de captation n'est induite.

À la demande de l'utilisateur, T19 devient l'étape de contrats de projection. T20 produit l'image, T21 les gestes, T22 la sortie écran, T23 la réception réseau et T24 consolide les sessions et l'aide. T25 regroupe la vérification finale, avec toute l'ancienne recette T19 de stabilité/Windows/GPU matériel. Les décisions 0001…0006 et les rapports T01…T18 gardent leur périmètre historique. Les tests de chaque fonctionnalité restent exécutés lors de son implémentation ; la matrice de couverture et la recette croisée sont centralisées dans T25.

## Choix de rendu et de commandes

La caméra générale est hors registre C1…C9 et ne peut pas alimenter les écrans 1…3. Contrairement aux flux de captation, son image inclut les surfaces vidéo de ces écrans. Elle exclut la régie, les aides, le moniteur et les rigs. Le graphe demeure unidirectionnel : captations → composition des écrans → sortie générale. Cette exception explicite ne modifie pas les exclusions des flux historiques.

Une seule source générale est partagée entre l'aperçu dédié et la destination publique ; une destination active au premier lot. Les captations et leurs effets sont dessinés avant cette source, avec propriété et destruction séparées. Elle ajoute au plus une captation : budgets combinés 4/5/6 au lieu de 3/4/5 ; vue principale, copies, présentation et encodage sont comptés séparément. Le chemin de présentation et de capture devra être prouvé à T20/T23 : une RTT n'est pas directement un flux média. Ne jamais transmettre le canvas de régie ni présumer un transfert gratuit entre contextes GPU. Le canvas propre capturable respecte la contrainte d'origine des ressources.

Le zoom optique modifie uniquement le FOV de projection ; orbite et déplacement de cible restent bornés. L'horizon est stable, la vitesse et l'accélération sont limitées, avec mode lent et amortissement indépendant de la cadence. Les obstacles sont configurés explicitement ; la validation suit le chemin réel, y compris l'arc de rotation et le retour général. Le focus de l'aperçu arbitre les gestes. La perte de focus arrête le mouvement ; Échap pendant un geste demande un retour sûr. Le détail normatif des valeurs et états figure en section 5.5, pour éviter une seconde définition divergente ici.

## Connexion : capacités réelles et repli

| Destination | Mécanisme prévu | Limite et repli |
| --- | --- | --- |
| Écran déjà reconnu par le système | Window Management lorsque disponible, autorisation et choix, fenêtre propre | API absente ou refusée : fenêtre à déplacer manuellement ; plein écran peut demander un geste supplémentaire |
| Téléphone ou autre ordinateur | Page réceptrice sur réseau IP local, appairage explicite puis vidéo WebRTC | Aucun balayage universel des voisins ; réseau isolé ou pare-feu peut empêcher la liaison |
| Appareil seulement appairé en Bluetooth | Aucun transport vidéo Bluetooth générique prévu | Proposer écran reconnu par le système ou Wi-Fi/Ethernet |
| Deux ordinateurs reliés en HDMI | Non présumé fonctionnel | Une entrée vidéo/capture compatible est nécessaire ; préférer le mode récepteur réseau |

La détection d'écrans ne révèle pas nécessairement leur technologie de connexion. Absence de permission et absence d'écran sont deux états distincts. L'application ne configure pas les paramètres Bluetooth ou les fonctions de projection sans fil du système. Elle fournit une aide et laisse la connexion matérielle au système.

WebRTC transporte la vidéo mais ne fournit pas le canal d'appairage/signalisation de l'application. Un petit service local, démarré volontairement pour le mode récepteur, sert la page et échange les informations de connexion. Il remplace l'hypothèse « aucun backend » uniquement pour ce mode ; la régie et la projection écran restent utilisables sans ce service. Aucun hébergement, relais public, STUN/TURN distant ni télémétrie n'est ajouté par défaut. Le LAN ne garantit pas la connexion directe : documenter les échecs plutôt qu'ajouter un service externe silencieux.

La configuration doit rendre le service joignable depuis le récepteur, avec origine sécurisée et permissions adaptées aux navigateurs réellement ciblés. Le serveur actuel lié à 127.0.0.1 n'est pas une solution multiappareil. QR et adresse/code ouvrent une session temporaire, approuvée côté réalisateur avant envoi de vidéo. Expiration, révocation et remplacement du récepteur sont obligatoires ; aucune commande de régie n'est exposée au récepteur. Webcam, microphone, capture du bureau et son ne sont pas requis.

## Continuité, coût et recette restante

Les profils de projection sont explicites, standard 1280 × 720 et réduit 640 × 360, visant 30 images/s. La cadence, les copies et la latence reçue restent à mesurer. Les restrictions de lecture/plein écran côté récepteur sont traitées avec une commande locale. Les navigateurs peuvent ralentir une régie masquée ; aucune continuité en arrière-plan n'est garantie. Le fonctionnement de référence maintient la régie visible, sans récupération de mouvement au retour d'onglet.

Le propriétaire de session invalide toutes les tâches asynchrones à l'arrêt ; il ferme connexions/fenêtres, termine les pistes et nettoie ressources/timers/observateurs. L'image générale est libérée après son dernier consommateur. La perte réseau ou GPU est un état d'interruption explicite, jamais un indicateur de direct conservé sur une image figée. La recette T25 vérifiera la non-régression complète, le confort, les matériels externes, les ressources et la performance ; cette décision n'en constitue pas une preuve.

## Contrats revus à T19

Les contrats sont fixés dans `src/domain/projection/`, `src/domain/rendering/projectionBudget.ts`, `src/application/ports/projection.ts` et `src/application/commands/projectionController.ts`. Ils restent compatibles avec les ports existants : la vue générale réutilise `TravelPose`, le budget s'appuie sur `sourceBudget` sans en changer les plafonds, et les annulations reprennent `abortable`.

- Identifiants : la caméra générale n'a pas d'identifiant numérique, ses leases sont nommés `projection-preview` et `projection-destination-<révision>`, et les destinations sont `external-screen`, `local-window` ou `receiver`. Aucune n'est un `CameraId` ni un `ScreenId`.
- Cadrage : FOV 20…90° (60°), élévation 10…80° (20°), rayon 4…45 m, hauteur ≥ 0,5 m, marge 0,3 m, cible dans X −22…22, Y 0…12, Z −12…20. La vue générale est calculée avec 8 % de marge en 16:9.
- Session : révision par demande, une seule préparation, résultat périmé ignoré et handle tardif fermé. Délais 10/15/120/10 s. La destination précédente est conservée pendant un remplacement tant qu'elle est en direct.
- Récepteur : code à six chiffres valable 120 s, cinq essais, usage unique, accord du réalisateur avant toute vidéo, et révocation de l'ancien récepteur au remplacement comme à l'arrêt.
- Capacités : `prompt`, `denied`, `unsupported` et `granted` sont distinguées. Un nombre d'écrans n'est accepté qu'après une détection autorisée, et la fenêtre locale reste toujours proposée.

## Sources officielles consultées le 19 novembre 2026

- [Chrome — Window Management](https://developer.chrome.com/docs/capabilities/web-apis/window-management) : écrans exposés par le système, permission et placement de fenêtres ; vérifier le support du navigateur ciblé à T22.
- [WebRTC — Peer connections](https://webrtc.org/getting-started/peer-connections) : échanges de connexion et signalisation applicative distincte du transport ; le projet retient un service local sans relais distant par défaut.
- [W3C — Media Capture from DOM Elements](https://www.w3.org/TR/mediacapture-fromelement/) : capture d'un canvas et contrainte d'origine propre ; ne garantit pas la conversion ou le coût d'une RTT BabylonJS.
- [Spécification Web Bluetooth](https://bluetooth.spec.whatwg.org/) : services GATT ; ne fournit pas une API générale de projection vidéo.

Les choix de budgets, de cadrage et d'appairage ci-dessus sont ceux du projet, pas des garanties de ces API. Vérifier les signatures dans BabylonJS 9.34.0 et les capacités navigateur installées avant chaque implémentation.
