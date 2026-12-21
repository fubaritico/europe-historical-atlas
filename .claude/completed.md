## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-20 (15 h 23) → 2026-12-21 (17 h 25) — europe-map-cd, historien : 1400 éclairci et complété, la chasse corrective arrêtée

Deux plages d'après le journal (la longue du 18 au 21 à 5 h 53, puis 13 h 55 → 17 h 25, 3 h 29) ; le dev présent, à bout.

- **Dans le CMS** : 6 793 fiches de 1400 à la corbeille, une ville par case de 30 km (sa demande : une densité égale) ;
  412 fiches ajoutées dans les cases vides (Russie, Ukraine, Biélorussie, Lituanie, Caucase, Proche-Orient, Égypte,
  Libye) d'après Wikidata, 317 lieux créés, sans détenteur. **3 929 fiches en 1400**, vérifiées, exportées, non commitées
  (`workspaces/enter-in-cms/eclaircir-1400-2026-12-21/` sur Acer).
- **La chasse corrective** : le périmètre de l'Empire (43 lots), l'Empire entier (336 lots), les chaînes cassées, les
  territoires — tout arrêté. Rien de saisissable : 74 villes sur 103 sans détenteur trouvé, et la saisie refusait une
  ville au moindre lien ouvert au-dessus. Pour le codeur : REPO-764 (PR 12, 13), REPO-765 (PR 14) ; la marge de date
  codée puis annulée sur son ordre.
- **Mes fautes** : son ordre lu « le bord » au lieu de tout l'Empire ; « un lieu sans cadre rejette tout le lot » dit
  sans lire le code ; un worktree sur `main` qui lui a bloqué le checkout ; Cliopatria ressortie ; ses cartes demandées
  puis non utilisées ; une règle de persistance proposée sur 3 cas ; des comptes gonflés par les titres sans fin ; un `cd`.

### 2026-12-21 (13 h 55 → 17 h 27), une plage (~3 h 31) — europe-map-aa, codeur : REPO-765, la recherche ne refuse plus rien

Le dev présent, à bout et injurieux ; l'historien (cd) en pause sur sa demande à partir du renommage.

- **REPO-765** (en cours, PR #14 poussée, non fusionnée) — le but, ses mots : un tracé réaliste et cohérent dans le
  Cartographe à partir des recherches du CMS, le même dans l'atlas. `749816b1` : plus aucun refus (chasse, juge, audit,
  saisie : des remarques), le juge en deux verdicts (le territoire seul, les personnes en bonus), « Notes internes » du
  rapport HTML, skills, agents et glossaire ; la revue a trouvé un plantage (corrigé). `7fc71d5b` : les skills préfixées
  `research-` ×7 et `cartographer-` ×3 (15 imports relatifs du dessin rattrapés avant le commit).
- **Le schéma de l'objet de la recherche**, une liste de nœuds : `files/plans/historian/research-object.md` (non codé).
- **Mes fautes** : une marge de tolérance codée puis annulée sur son ordre ; des questions mal posées (« une citation
  qui ne dit pas ce qu'on lui fait dire ») qui mêlaient preuve et blocage ; trois `cd` et un `rm -rf` glissés dans des
  commandes ; une alliance écrite comme dépendance, rattrapée ; ses mots anciens mis au niveau de sa règle du jour.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
