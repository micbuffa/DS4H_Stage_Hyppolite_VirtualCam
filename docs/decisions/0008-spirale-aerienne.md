# 0008 — Passage « Spirale aérienne »

Date : 30 novembre 2026. Ajout demandé par l'utilisateur à partir de la vidéo `movement.mp4`, pendant T25. Le mode `drone-spiral` devient le treizième passage et complète la décision 0006 sans en changer les budgets.

## Mouvement observé dans la vidéo

Vidéo de 11,03 s (758 × 514, 30 images/s), examinée image par image et par flot optique :

| Phase | Temps | Observation |
| --- | --- | --- |
| Spirale | 0 à 1,9 s | Plongée aérienne ; l'allée derrière l'artiste passe en haut, à gauche, en bas, à droite, puis en haut : tour complet en descendant, rapide au départ puis décéléré |
| Tenue | 1,9 à 5,6 s | Plan large au ras du public, presque fixe |
| Avancée | 5,6 à 8,3 s | Avancée continue jusqu'au plan rapproché |
| Fin | 8,3 à 11 s | Plan rapproché stable : c'est la caméra B qui prend le relais |

Seul le mouvement est repris. Ni les images, ni les personnages, ni le son de la vidéo ne sont utilisés, et le fichier n'est pas lu par l'application.

## Choix

- Mouvement 3D filmé par la caméra temporaire existante, et non un effet d'image : même pool, même plafond de cinq captations que le trajet, mêmes annulation et relais vers B.
- Proportions conservées : spirale jusqu'à 23 % de la durée, tenue jusqu'à 67,5 %, puis avancée. Durée de 8,5 s par défaut, réglable de 4 à 10 s par pas de 500 ms.
- Départ directement sur la vue aérienne, comme dans la vidéo : le passage ne raccorde pas le cadrage A. Il finit exactement sur la pose et le FOV de B, sans saut.
- Adaptation au décor : l'artiste est sous un toit. La spirale entre par l'ouverture avant, entre les pylônes et les enceintes, passe derrière l'artiste à environ 5 m, ressort par l'avant et finit dans l'allée centrale, entre les panneaux de régie.
- Une seule image partagée : toutes les cibles montrent la même vue en même temps. L'ordre décalé n'a pas de sens et est désactivé avec une explication.
- La courbe entière (400 segments) est vérifiée contre les obstacles déclarés avant toute acquisition. Un mouvement bloqué est refusé (« Spirale bloquée : … »). Les musiciens et le public ne sont pas des obstacles déclarés.

## Limites

Le mouvement n'est pas réglable, hors durée, et vise la position du chanteur dans l'implantation par défaut. Une caméra d'arrivée déplacée peut rendre l'avancée impossible. Le départ est très rapide, comme dans la vidéo : le confort est à juger par une personne en T25. Le public est moins dense que dans la vidéo.
