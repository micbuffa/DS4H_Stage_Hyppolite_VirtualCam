# Fusion de l’atelier Aya et de la régie Hyppolite

15 décembre 2026 — validation sur ordinateur ; nouvel essai du casque requis.

## Résultat

Le décor Aya et les caméras de Hyppolite fonctionnent dans le même concert BabylonJS. Le bouton **Régie sur ce décor** transmet la création de l’atelier. Depuis la régie, **Atelier de décors** permet de modifier ce concert puis de l’appliquer sans recréer les caméras ni leurs flux. Les écrans plats et cylindriques affichent une sortie vidéo et ses transitions ; plusieurs écrans peuvent partager la même sortie.

La fusion part de la version Aya `da6294c` et de la branche `hippolyte_branch_virtual_cam` de Hyppolite au commit `21ef812`. Les fonctions avancées de cette branche sont conservées : caméras ajoutables, édition, transitions, aperçus, projection et récepteur réseau. La branche de Hyppolite n’est pas modifiée.

```mermaid
flowchart LR
  A[Atelier de décors] -->|JSON validé| G[Géométrie commune Stage Kit]
  G --> M[Concert 3D de la régie]
  C[Caméras Hyppolite] --> R[Sorties vidéo 1 à 3]
  R -->|Matériaux et transitions partagés| E[Écrans du décor]
  E --> M
  M --> V[Vue ordinateur ou VR]
```

Les captations excluent les surfaces vidéo pour éviter les images récursives. La projection publique conserve son rôle terminal. Les unités, les ambiances, les textures et la bibliothèque de modèles restent partagés avec l’atelier.

## Vérifications exécutées

| Vérification | Résultat observé |
| --- | --- |
| TypeScript strict et ESLint | Réussis |
| Suite unitaire/intégration complète | **824 tests réussis, 94 fichiers** |
| Transmission atelier → régie, vraie image caméra, édition intégrée, fichier invalide et rechargement | Réussi dans Chrome |
| Écran plat + cylindrique pendant un fondu | Même matériau de transition sur les deux surfaces ; zéro surface vidéo dans les captations ; plafond de quatre flux respecté |
| Régie en WebXR émulé | Deux yeux, appels de dessin et images successives, mêmes flux, panneau masqué, retour à l’observateur sans perte |
| Commandes de réalisation existantes | 11 parcours réussis dans la sélection ; contrôle d’alignement adapté aux nouveaux boutons puis réussi séparément, soit 12 parcours couverts |
| Atelier : duplication, sauvegarde/restauration et glissement réel du gizmo | Deux parcours réussis |
| Atelier VR : marches/plateau et destinations occupées | Deux parcours réussis avec les axes réels des contrôleurs émulés |
| Build de production et build du récepteur | Réussis |
| Build Pages sous `/DS4H_Stage_Hyppolite_VirtualCam/` | Sauvegarde visible, aide VR sur PC et ouverture de la régie sur le décor : réussies |

Les trois nouveaux parcours de fusion passent dans Chrome sur le GPU de l’ordinateur (`CONCERT_GPU=hardware`, ANGLE/D3D11 ; sonde indépendante : Intel HD Graphics 520). Les deux premiers ont également réussi avec SwiftShader avant les derniers ajouts aux diagnostics de test. L’émulation WebXR utilise IWER uniquement dans les fixtures. Les globals de diagnostic ne figurent pas dans les bundles livrés. Aucune cadence Quest n’est déduite de ces essais.

Les tests ont aussi permis de corriger les enveloppes des escaliers de la régie, désormais alignées sur les escaliers centraux de l’atelier, et la fusion géométrique des musiciens : leurs positions restent relatives à leur racine, ce qui conserve leurs animations et leur échelle humaine.

Commandes reproductibles depuis la racine, avec Node ≥ 22.18 et les dépendances installées :

```sh
npm run typecheck
npm run lint
npm test -- --maxWorkers=1 --testTimeout=20000
CONCERT_GPU=hardware npx playwright test --config playwright.concert.config.ts
CONCERT_GPU=hardware npx playwright test --config playwright.fusion-regression.config.ts
CONCERT_GPU=hardware npx playwright test --config playwright.pages.config.ts
npm run build:pages
npm run build:receiver
```

Sous PowerShell, définir `$env:CONCERT_GPU='hardware'` avant les commandes Playwright. Le mode par défaut reste SwiftShader. Les journaux détaillés sont locaux dans `.cache` et `test-results`.

## Captures inspectées

La caméra C2 diffuse sur l’écran du décor ; ses réglages et ses flux sont conservés après une modification dans l’atelier.

![La régie diffuse une caméra sur le décor Aya](captures/aya-regie-ecran-camera.png)

Un écran plat et un écran cylindrique partagent la sortie 1 ; le fondu de la régie a été observé sur les deux surfaces avant cette image finale.

![Écrans plat et cylindrique dans le même concert](captures/aya-regie-cylindrique.png)

La capture suivante provient de l’émulation PC : elle montre les deux vues, les écrans vidéo et l’absence du pupitre de bureau pendant l’immersion.

![Vue stéréoscopique émulée du concert](captures/aya-regie-vr-emulee.png)

## Limites et prochaine démonstration

La sauvegarde automatique conserve le décor dans le navigateur courant. Elle ne sauvegarde pas les caméras et n’est pas une persistance collaborative WAM. Un autre appareil doit importer son JSON. Modifier le décor depuis l’atelier nécessite de terminer une transition ou une projection et de quitter la VR.

À essayer dans le Meta Quest : ouvrir le lien HTTPS, transmettre un décor à la régie, entrer en VR, vérifier la hauteur des musiciens, monter sur le plateau, regarder les écrans et revenir avec A. Mesurer ensuite la cadence et le confort. La recette matérielle des sorties publiques de Hyppolite demeure T25 ; elle n’est pas remplacée par cette validation. Le nouveau dépôt/branche WAM reste à confirmer avec Michel et Adam.

Voir [le guide utilisateur](../decors/ATELIER_ET_REGIE.md) et [la décision d’architecture](../decisions/0009-atelier-et-regie-partages.md).
