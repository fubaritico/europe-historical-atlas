# La recherche compare des territoires, plus des personnes — REPO-788

22/12/2026. Dossier : `.claude/skills/research-bulk-entry/scripts/`.

## `chasse.py`

| Avant | Après |
| --- | --- |
| Deux personnes différentes ouvrent un conflit | Seuls deux territoires, à la même époque, ouvrent un conflit ; la personne renforce |
| La première réponse est suivie, même sans territoire | La meilleure est suivie : territoire nommé, époque juste, le plus proche de la ville, date la plus proche de l'année |
| L'existence de chaque ville est demandée | Elle ne l'est plus quand la base la source déjà |
| Le lecteur ne sait pas où est la ville | Il reçoit sa position et ses deux voisines du lot |
| Notes, noms et pistes sans limite | Dix mots par note, trois noms et une piste par question |

## `chasse_zone.py`

| Avant | Après |
| --- | --- |
| Le contrôle entre les lots compare les personnes | Il ne compare que les territoires |
| Un arrêt demandé relance une seconde passe | Il arrête tout (code 5) |

## Tests

`chasse_territoires.test.py` (nouveau), `chasse_zone.test.py` (modifié). Tous verts.

## Mesure

Lot fr-03, dix villes, 1400 : 19 minutes de modèle au lieu de 53 ; 8,30 $ au lieu de 16,60 $.

## Reste

Une phrase d'une autre époque sert encore de preuve quand rien de plus proche n'est lu (Lectoure).
