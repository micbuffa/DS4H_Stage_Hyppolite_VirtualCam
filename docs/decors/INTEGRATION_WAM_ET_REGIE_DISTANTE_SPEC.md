# Plan d’intégration WAM et régie distante

**État actualisé le 17 décembre 2026 :** WAM officiel voisin, branche Aya autorisée ; W0/W1 vérifiés sur PC, W2 en WIP avec export caméra et Save/Load. Les RTT sont actifs mais les écrans sont encore blancs dans la vue finale. Dernier branchement de pause du sol à vérifier. Le catalogue élargi de l’atelier, dont la scène circulaire et les objets isolés, reste à porter. Voir les HANDOFF et `../../../../outputs/RELAIS_IA_AYA_17_DECEMBRE_2026.md`. Les paragraphes suivants conservent la spécification et ses étapes historiques, pas le statut final.

16 décembre 2026 — spécification, pas une intégration réalisée. Aya demande de ne pas modifier WAM pour le moment. Elle a fourni le dépôt `WAM-Jam-Party/WAM-Jam-Party` ; la branche d’intégration reste à convenir. L’[analyse en lecture seule](WAM_ANALYSE_LECTURE_SEULE.md) identifie notamment la différence BabylonJS 8/9 et les points d’entrée du magasin. Les deux applications doivent rester dans des dossiers et des dépôts séparés ; la bibliothèque et les fichiers exportés font le lien.

## Priorité locale : projets complets et charge des modèles

Un projet complet conserve la stage, les accessoires, le public, toutes les transformations, les textures, les réglages de lumière et l’ambiance. Charger « Projet 1 » doit retrouver exactement, par exemple, ses trois escaliers et quatre écrans. Les compteurs de triangles, de maillages, de lumières actives et le poids des données aident à préparer le casque. Ils ne mesurent pas seuls une charge CPU/GPU ou le confort VR.

Les objets et assemblages isolés restent réutilisables. Le fichier complet pourra plus tard référencer des assets séparés ; le format actuel autonome permet déjà de transporter les données sans dépendre de chemins locaux. `HANDOFF.md` doit décrire les contrats, les commits, les tests et les limites à chaque reprise.

## W0 — Analyser la bonne base sans la modifier

Quand la cible est confirmée, la cloner dans un dossier voisin et créer une branche dédiée à partir de la branche convenue. Produire un relevé des versions BabylonJS, des scripts de lancement, des sessions temporaires, du menu A, de ses catégories et de ses outils existants de sélection/placement. Identifier l’import minimal d’assets et les contraintes de persistance/réseau. Ne pas copier l’éditeur dans WAM, ni y réécrire les interactions déjà fournies.

Livrable : carte des fichiers et plan d’adaptation. Aucun code d’intégration avant cette analyse. Validation : build et lancement **sans modifications**, parcours invité sur ordinateur. Le dépôt ancien de Dorian ne remplace pas une cible confirmée.

## W1 — Afficher et positionner une stage depuis le catalogue

Ajouter la catégorie « Décors », sous-menu « Stages », avec imagettes. Commencer par une stage exportée et la bibliothèque commune. Sélectionner l’imagette fait apparaître un objet positionnable avec les outils de WAM. L’affichage, même encore imparfait, est le premier critère. Reporter les réglages avancés.

Tests : format invalide, chargement d’une stage, unités/origine, nettoyage, conservation des instruments existants ; parcours PC puis casque réel. L’émulation n’est pas une recette Quest.

## W2 — Charger un environnement complet et ses caméras statiques

Charger l’environnement complet comme un ensemble cohérent : stage, décors, public et lumières. Poser l’ensemble au sol, garder le plateau horizontal et appliquer une transformation commune qui conserve les positions relatives. Définir des points de repère et un pivot explicites avant d’ajouter des ajustements de taille.

Inclure une configuration initiale de caméras issue de Hyppolite (environ neuf, identifiants stables, positions relatives à l’environnement, orientations, FOV). Les représenter d’abord statiquement, sans prétendre qu’elles diffusent. Les modifications futures devront conserver leurs métadonnées à la sauvegarde. Ce contrat caméra portable n’est pas encore ajouté au JSON de l’atelier ; le runtime local de régie possède déjà les caméras de Hyppolite.

Tests : origine/échelle, position au sol, horizontalité, conservation des offsets, public/options/textures/lumières et caméras statiques après rechargement. Comparer les compteurs avant/après import et mesurer sur casque.

## W3 — Activer les lumières puis tester les écrans localement

Vérifier les vrais types de lumière et leurs paramètres, puis les éventuelles animations légères. Garder trois sorties vidéo au départ. Ajouter un boîtier de test local pour choisir une caméra et l’affecter à une sortie, avec les commandes de WAM déjà disponibles. Les écrans physiques peuvent partager une sortie. Conserver les exclusions vidéo des captations pour éviter la récursion.

Tests : lumière active/éteinte et ressources bornées, vraie image caméra, affectation, absence de récursion, partage des flux et nettoyage. Cette étape précède le contrôle distant.

## R0 — Spécifier le participant réalisateur

La régie de Hyppolite reste une application extérieure à la VR. Elle se connecte à une session WAM avec un rôle de réalisateur, sans avatar visible. Les caméras appartiennent au monde de la session ; leurs poses et identifiants sont accessibles au réalisateur autorisé. Définir avec l’équipe le protocole existant, les droits et les messages avant de coder. Aucun serveur supplémentaire ou transport générique ne doit être ajouté par supposition.

Commandes à étudier : lister/sélectionner les caméras, modifier une pose/FOV, affecter une caméra à une sortie, déclencher un effet autorisé, suivre l’état validé. Prévoir les versions du protocole, l’ordre des messages, la reconnexion, les commandes refusées et la conservation de la dernière configuration valide lors d’une coupure. L’autorité d’une session et la résolution de commandes concurrentes sont des décisions d’équipe ouvertes.

## R1 — Relier progressivement la régie distante

D’abord lecture de l’état et commande d’une seule caméra/sortie, puis trois sorties et changements de poses. Tester à deux contextes locaux avant deux appareils. Préserver les plafonds de captation et la séparation de la projection publique. Ne pas exposer un service de contrôle sans les règles d’accès convenues.

Tests : réalisateur autorisé/refusé, absence d’avatar, état partagé cohérent, reconnexion, message ancien/invalide, caméra supprimée, absence de duplication de ressources, puis recette réseau réelle.

## Démonstration et capture vidéo

Préparer un projet nommé, le recharger devant le tuteur et montrer ses compteurs. Faire ensuite la démonstration standalone en VR, puis celle de WAM après W1/W2. Pour l’accès local, le `localhost` du casque désigne le casque : utiliser une liaison USB configurée ou une adresse HTTPS accessible, selon le montage validé avec Nesrine. Le mirroring/casting du casque et l’enregistrement restent une préparation matérielle à effectuer avec l’utilisateur ; aucun logiciel ou abonnement n’a été installé pour cela.
