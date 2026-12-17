# Publication dans Hyppolite

Dépôt de référence : `micbuffa/DS4H_Stage_Hyppolite_VirtualCam`.
Branche : `aya-scene-et-decore`.

Le 14 décembre 2026, Aya a choisi de publier depuis son fork pour disposer elle-même des droits d’activation de Pages. Le fork est `Aya0507/DS4H_Stage_Hyppolite_VirtualCam`, issu de Hyppolite et contenant la même branche. Le premier déploiement `49300326092` du commit `1c5b47b` est réussi ; la redirection d’entrée et le rendu 3D ont été vérifiés en ligne dans Edge.

Site : https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/ .
Atelier direct : https://aya0507.github.io/DS4H_Stage_Hyppolite_VirtualCam/site/decors.html .

Pages du fork est configuré sur **Deploy from a branch → aya-scene-et-decore → /docs**. Le dépôt d’origine conserve les sources ; sa propre publication Pages reste facultative et réservée à ses administrateurs.

## Construire et mettre à jour le site

Avec Node 22.13 minimum (Node 24 utilisé pour la validation), lancer `npm ci`, puis `npm run build:pages`. Le script conserve les sources et la documentation ; il remplace uniquement son dossier généré `docs/site`. Les chemins sont relatifs pour fonctionner sous l’URL du dépôt. Enregistrer et pousser les changements, y compris les fichiers générés, sur la branche Aya.

Dans la copie locale d’Aya, `origin` pointe vers le dépôt de Michel et `aya-pages` vers le fork. Pour mettre à jour le site, pousser la branche compilée vers `aya-pages` ; pousser seulement vers `origin` ne met pas automatiquement le fork à jour. Vérifier la réussite du déploiement dans l’onglet Actions, puis le chargement du site.

Le dossier `docs` contient `.nojekyll` et une entrée qui ouvre `site/decors.html`. Le laboratoire et le visualiseur indépendant sont également compilés. Aucun serveur Node n’est nécessaire pour cet atelier publié ; les sauvegardes restent dans le navigateur, avec copie JSON téléchargeable.

## Activation facultative de Pages sur le dépôt de M. Buffa

Aya dispose du droit de pousser dans ce dépôt, mais pas de son administration. Pages est désactivé au moment de la préparation du 14 décembre 2026.

Dans **Settings → Pages → Build and deployment** :

1. Source : **Deploy from a branch**.
2. Branch : **aya-scene-et-decore**.
3. Folder : **/docs**.
4. Cliquer **Save** puis attendre le déploiement GitHub.

Adresse prévue après activation : `https://micbuffa.github.io/DS4H_Stage_Hyppolite_VirtualCam/`.
Accès direct à l’atelier : `https://micbuffa.github.io/DS4H_Stage_Hyppolite_VirtualCam/site/decors.html`.

Ces adresses ne sont pas déclarées actives avant vérification. La page HTTPS pourra être ouverte dans Meta Quest Browser ; le bouton VR demande une confirmation utilisateur. Sur PC sans casque, il affiche les explications de connexion. Les sauvegardes créées sur localhost ne sont pas transférées automatiquement : utiliser la copie JSON et l’import de l’atelier.

Référence : [publication depuis une branche et un dossier](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
