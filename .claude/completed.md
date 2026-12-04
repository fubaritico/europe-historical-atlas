## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-04 (soir) — l'historien : les vassalités de 1200 et 1300 relues lien par lien, la carte écrite depuis la base

Une plage : 16:44 → 23:56 (7 h 12), la machine partagée avec le codeur.

- **Sa demande, après « des vassalités qui n'existent pas »** (la Normandie sous la France, la Grande-Pologne sous
  l'Empire, nées de ma synchro de l'après-midi) : ses règles écrites dans `/find-sources` et le glossaire — un titre, une
  chaîne ; alliance, hommage seul ou sujétion effective (CMS-620, le champ `nature` du codeur) ; une commune indépendante
  de fait se montre indépendante ; l'appartenance à l'Empire suffit. Outils : `chain_check.py`, `chain_fix.py`, le registre
  des liens relus, la garde de `sync_with_cms.py` (aucun changement sur un lien non relu) ; dates lues comme le cœur.
- **1200** : 60 liens relus (23 à la corbeille, 14 en hommage), les Plantagenêts sous l'Angleterre (sa décision), la
  Mazovie redessinée par les communes (34 villes au bon pays, alertes 832 → 799), le nœud de la Schlei redressé.
- **1300** : 283 liens relus (4 corbeille, 15 hommage), puis le Temple sous le pape, Milan en hommage ; un tour 3 de dix
  lots sur 52 seigneurs d'Empire : 36 placés, 8 titres et 5 détenteurs créés (CARTO-628). Poussé, sauf `33180073`.
- **Avec le codeur** : la simplification ne règle pas la vitesse (le découpage suit la surface) ; les nœuds de points,
  si (ATLAS-598, commentaire). Tickets 582, 583, 585-587 dits faits.
- **Mes fautes** : la synchro de l'après-midi écrite sans relire ses 72 et 336 changements ; une règle de lecture des dates
  présentée comme la mienne alors que c'était la sienne du 30/10 ; Novare et Verceil mises sous Milan par la personne
  (sa remarque) ; des auteurs nommés de mémoire dans des raisons (corrigés) ; le compte des villes du mauvais côté lancé
  sans demander au codeur à quoi il servait.

### 2026-12-04 (soir) — le codeur : CMS-620 et ATLAS-448 faits, les tuiles planifiées

Une plage : 16:43 → 20:26 (3 h 43), la machine partagée avec l'historien.

- **ATLAS-626** revu et validé par le dev dans Storybook (« beaucoup mieux… très très bien »), commité, poussé
  (`8873c392`, avec les commits de l'historien) ; `debug-storybook.log` ignoré par git (sa décision).
- **Contrôle des versions** (`files/versions/2026-12-04.md`) : 41 à jour, 0 montée ; le dev n'a pas voulu trancher.
- **CMS-620** : la nature du lien (`effective` / `homage`), migration appliquée et vérifiée, poussé (`51bd623b`) ;
  l'historien a basculé ses hommages de 1200 et réparé la carte.
- **ATLAS-635** créé à sa demande (les tuiles, « comme Google ») et son plan écrit (`b0c7b3a4`).
- **ATLAS-448** : tout nom posé sur la carte suit la langue de la page, repli anglais puis français (sa décision) ;
  validé par lui en preview (`7b368e6d`, non poussé).
- **Mes fautes** : des backticks dans un `perl` entre guillemets doubles (rien d'écrit) ; un `cd` ; dit à l'historien
  que sa synchro écrivait les noms (elle ne le fait pas) ; un rapport de versions trop long pour lui.

