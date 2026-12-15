## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-15 (16 h 39 → 18 h 39) — europe-map-bf, codeur : les plaques de près corrigées et en ligne, l'adresse par année, la fenêtre avec OK

Le dev présent. Plage de 2 h, dans le chantier des performances (ATLAS-635, ATLAS-598, ATLAS-618).

- **`41fcb700`** (poussé, CI verte, **en ligne**, vu par lui sur le site construit) : chaque tuile à l'étage que sa distance demande, un pixel de tuile au plus par pixel d'écran, 80 au plus — une vue inclinée en demandait 240 pour 40 places. `ef3bb294`, `6aea693b`, `3c0d1bf2` poussés avec.
- **`32437860`** : « Générer la texture » — le ménage des `.part` descend dans les dossiers des tuiles, les messages disent ce qui reste, le focus sur l'échec ; son scénario écrit dans `s19`.
- **`e8920951`, `405f71e2`** : `/atlas/1200` ouvre 1200 ; sans année, la plus ancienne (sa décision) ; une année sans carte, la plus proche, la plus ancienne à égalité, dite dans **`MessageDialog`** (cadre « Sceau », OK — sa décision) ; les fichiers de l'année démarrent avec le relief ; `_redirects` en ligne. **Pas de vue dans l'adresse** (sa décision) : le partage est **ATLAS-734**.
- **Mes fautes** : revenu vers lui avec une table de revue et des « je commite ? » au lieu de finir ; **repris le travail après qu'il a appuyé sur ‹échap›** ; un `?vue=` écrit sans qu'il l'ait voulu.

### 2026-12-15 (9 h 55 → 16 h 36) — europe-map-bf, codeur : les outils des historiens, le changement de date allégé, le ménage des tuiles — un défaut de près vu par le dev, rien poussé

Le dev présent, puis à distance une à deux heures. Plage de 6 h 41. Détail sur ATLAS-635, ATLAS-394 et REPO-733.

- **`cfa5ac14`** (poussé, rattaché à REPO-733 par un commentaire) : `ajouter_commons.py` n'écrit plus un fichier vide sur un 429 ; `verify_batch.py` passe sur les événements ; `cms:batch` refuse un `meta.path` relatif (`batch/sourceAddress.ts`, ma décision, le dev à distance).
- **`ef3bb294`** : les sommets des tribus partagés (1400 : 2,07 M → 350 551), `year.ready.bin` version 6 (3,3 → 1,9 Mo) ; la médiane des noms par sélection (`core/utils/median`). 1400 sans rien de prêt 1,56 s en ligne → 0,62 s sur une construction locale.
- **`6aea693b`** : le code des triangles des pays retiré (84 fichiers, −5 952 lignes, `BAKE_VERSION` 2) ; **`3c0d1bf2`** : « Failed to fetch » dit « n'ont pas pu être chargées » (ATLAS-394). Les trois **non poussés**.
- **KO vu par le dev à 16 h 30** : de près, les tuiles fines ne couvrent pas toute la vue (l'étage grossier par plaques, différentes à chaque fois) — d'avant aujourd'hui, de l'étape 2 ; piste lue dans le code, non mesurée (`known-issues/atlas.md`).
- **Mes fautes** : arrêté mon serveur du port 4790 sous sa page (il a cru à un défaut de 1300) ; comparé les images à la vue d'ensemble seulement ; proposé de pousser avant qu'il ait vu ; deux `cd` ; deux variables non découpées par zsh (un commit incomplet, complété).

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
