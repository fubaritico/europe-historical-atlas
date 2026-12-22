## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-22 (9 h 28 → 14 h 30) — europe-map-a9, codeur : CMS-776 à CARTO-780, la base nettoyée

Une plage de 5 h au journal ; le dev présent, pressé et injurieux.

- **Fusionnées par le dev** : CMS-776 (PR #25, qui remplace la #23 fusionnée dans la branche de CMS-775), CMS-777 (PR #26
  et #27, la page d'un territoire), CMS-778 (PR #28, la fiche d'une ville), et la PR #29 de l'autre instance (CMS-779).
  **CARTO-780** (PR #30) attend sa fusion. CMS-777 et CMS-778 sont fermés sur le tableau.
- **La base** : migrée à 12 h 43, rechaînée à 12 h 51, puis **nettoyée à 13 h 43 sur sa décision** (CMS-776, son
  commentaire) : le rechaînage avait donné aux éléments la durée des règnes. Il reste 0 élément, aucun « Sous l'autorité
  de », 28 226 « Tenue par (personne) » sourcés. `.backups` réduit à deux copies (21 anciennes supprimées sur son accord).
- **Mes fautes** : la #23 visait encore une branche et a été fusionnée hors de `main` ; CMS-777 commencé sans son « go » ;
  les durées des éléments tirées des règnes sans qu'aucune source ne les dise, puis un remède proposé par script ; deux
  scripts lancés depuis le disque externe sans leurs dépendances ; un rebase lancé sur `main` sans vérifier la branche
  courante (sans effet) ; des alertes sur le site alors qu'il n'est pas public.

### 2026-12-22 (01 h 25 → 11 h 06) — europe-map-cd, second codeur : REPO-782 et REPO-783

Le dev présent, à bout ; aa codeur principal à côté (CMS-775, CMS-777).

- **REPO-782** (PR #22) : la liste des territoires déjà recherchés pour l'année (`releve.py`), la jonction dans `chasse.py`,
  les questions par territoire, `chasse_zone.py`, `bilan_base.py --territoires` ; nature non dite → « de fait » marquée.
- **REPO-783** (PR #24) : `saisie-cms.json` en vrai `cms:batch`, `base_periodes.py`, contrôles et mesures sur les éléments
  « sous l'autorité de », reprise et zone d'influence sur les territoires ; `garde_influence` garde son refus (sa décision a).
- **Mes fautes** : l'arbre demandé trois fois au lieu de travailler ; une demande d'autorisation pour entrer dans l'arbre ;
  un remplacement de mots qui a cassé des apostrophes (rattrapé avant le commit) ; des réponses trop longues.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
