# @aya/stage-kit

Bibliothèque TypeScript minimale partagée par l’atelier Aya et WAM JAM Party. Les fichiers de modèles existent ici une seule fois ; les anciens chemins de l’atelier les réexportent. Aucun moteur, caméra, interface, stockage ou réseau n’est créé par la bibliothèque.

## Contrat v1

Un fichier JSON contient format=wam-stage, version=1, name, thumbnail (PNG/JPEG embarqué ou chemin d’image local), include (performers, audience), content (document aya-decors v1). Les transformations sont en mètres, angles en radians, Y vertical. L’origine est le centre du plateau au niveau du sol. Le grand sol et les barrières du laboratoire sont exclus ; le logiciel hôte fournit son monde.

API : createStageAssetDocument, serializeStageAsset, parseStageAsset, validateStageAsset et renderStageAsset(scene, asset). Le handle rendu expose root, meshes et dispose(). Le logiciel hôte possède la scène et peut déplacer/agrandir root. dispose() ne détruit pas les objets du monde hôte.

BabylonJS est un peer dependency : l’atelier utilise 9.34 et WAM 8.56. Les deux utilisent la même source, chacun avec son moteur. WAM configure resolve.dedupe et preserveSymlinks pour éviter une seconde copie de Babylon.

## Développement local

Conserver les dossiers musical-multiverse-vr et hyppolite-publication-aya côte à côte. WAM déclare une dépendance file:../hyppolite-publication-aya/packages/stage-kit. npm install crée le lien. Si le dossier de l’atelier porte un autre nom, ajuster ce seul chemin dans le package.json de WAM puis réinstaller. Ne pas copier le code de la bibliothèque dans WAM.

## Évolution

Le schéma refuse les versions inconnues. L’ajout d’un type de décor exige une mise à jour commune du validateur et du modèle, avec tests. Cette bibliothèque ne convertit pas un JSON Babylon arbitraire et n’importe pas de modèles externes. Le public actuel est un groupe procédural de 60 figurants, sans configuration individuelle.
