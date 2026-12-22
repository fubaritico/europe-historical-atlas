## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-21 (17 h 37) → 2026-12-22 (00 h 01) — europe-map-aa, codeur : REPO-765 à CARTO-769, `main` mis à plat

La fin de la plage 13 h 55 → 23 h 46 du journal, puis minuit ; le dev présent, à bout et injurieux.

- **Fusionnées par le dev** : REPO-765 (PR #14, l'import aligné sur les règles de chaîne), CARTO-766 (PR #15, la fiche de
  ville en portail — _« à moitié résolu »_ selon lui), REPO-767 (PR #16, `netlify-cli` verrouillé dans `.github/netlify/`,
  la production déployée par lui), REPO-768 (PR #17, l'aperçu filtré par chemins, `dorny/paths-filter`).
- **`main` mis à plat** par le dev (`2f119cfa`, réécrit et poussé en force) ; son `reset --hard` précédé de mon stash,
  tout remis ; ses réglages GitHub n'autorisent plus les commits de fusion.
- **CARTO-769** (PR #18, ouverte, l'arbre sur sa branche) : le choix multiple dans `{Polities}` (s26 écrit d'abord), sa
  suppression en un pas et la fenêtre d'erreur, sa copie. **Son essai** : suppression et annulation OK, copier-coller KO
  (« ça colle que le premier ») — corrigé (`3be454fb` : « Copier » grisé sur un choix, les refus du collage dans la
  fenêtre d'alerte), **non réessayé** ; la couleur à plusieurs **pas faite**.
- **Mes fautes** : le remède SEC-001 de la revue appliqué sans juger (la PR #16 impossible à prouver avant sa fusion) ;
  les PR #16 et #17 non rebasées sur `main` avant la fusion (le graphe croisé) ; un `git add` d'une variable que zsh ne
  découpe pas ; la copie testée seule et pas par le chemin réel ; les refus du collage laissés à la barre d'état seule.

### 2026-12-22 (00 h 10 → 10 h 55) — europe-map-aa, codeur : l'épique des chaînes par territoires, CMS-772

Une plage d'environ onze heures ; le dev présent, puis sur son téléphone, à bout et injurieux.

- **Son document lu** (`~/Desktop/Refactorisation de la base…md`) ; ses décisions point par point : un élément « sous
  l'autorité de » par suzerain, jamais par personne ; la fin saisie, sinon le début du suivant ; l'interrègne ;
  indépendant ≠ inconnu ; les sources facultatives ; titres et maillons à supprimer (DROP autorisé) ; la jonction.
- **L'épique CMS-772** et ses douze tickets (REPO-773 à CMS-784), plus CARTO-785 (la couleur de plusieurs pays).
- **Fusionnées par le dev** : PR #18 (CARTO-769), #19 (REPO-773), #20 (CORE-774).
- **Fusionnées le 22/12 à midi** : #21 (CMS-775, le schéma), #22 (REPO-782), #24 (REPO-783), #25 (CMS-776, le rechaînage ;
  la #23 avait été fusionnée dans la branche de CMS-775).
- **Le rechaînage, prouvé sur une copie de la base** : 2 291 éléments, 0 refusé, 29 299 fiches ; une deuxième exécution
  n'ajoute rien ; 715 chaînes changent, aucune chaîne connue perdue.
- **Mes fautes** : des mots à moi au lieu des siens (« période de dépendance », « relevé de l'année »), écrits dans le
  code, l'admin, le glossaire, Jira et chez le second codeur, retirés à sa demande ; des objections avant d'avoir
  reformulé sa pensée ; des compléments laissés implicites ; des questions déjà tranchées reposées.

### 2026-12-22 (01 h 25 → 11 h 06) — europe-map-cd, second codeur : REPO-782 et REPO-783

Le dev présent, à bout ; aa codeur principal à côté (CMS-775, CMS-777).

- **REPO-782** (PR #22) : la liste des territoires déjà recherchés pour l'année (`releve.py`), la jonction dans `chasse.py`,
  les questions par territoire, `chasse_zone.py`, `bilan_base.py --territoires` ; nature non dite → « de fait » marquée.
- **REPO-783** (PR #24) : `saisie-cms.json` en vrai `cms:batch`, `base_periodes.py`, contrôles et mesures sur les éléments
  « sous l'autorité de », reprise et zone d'influence sur les territoires ; `garde_influence` garde son refus (sa décision a).
- **Mes fautes** : l'arbre demandé trois fois au lieu de travailler ; une demande d'autorisation pour entrer dans l'arbre ;
  un remplacement de mots qui a cassé des apostrophes (rattrapé avant le commit) ; des réponses trop longues.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
