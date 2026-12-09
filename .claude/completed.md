## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-09 (soir) — l'historien : les îles de 1400, l'Égypte de 1200, les surcharges cassées puis refaites

Une plage, 17 h 11 → 19 h 40, la suite de la précédente après un `/clear`, sur `main`.

- **La 1400 et la 1200 corrigées, poussées** (`b56b3ecd`) : Lemnos, Imbros, Thasos byzantines, Samothrace et Enez à la
  seigneurie d'Ainos (Koder, TIB 10 ; la carte de Commons « Byzantium1400 » montre l'état d'après 1403) ; l'Égypte et la
  Cyrénaïque de 1200 coupées à la terre habitée, plus de traits à la règle. Saisies : 4 lieux, 4 fiches 1400 (CARTO-675).
- **Ses retouches poussées** (`2fcb68b0`, `e5f6dfac`) : les frontières du Saint-Empire, les couleurs d'un siècle à l'autre.
- **Mes fautes** : les surcharges de 1200 à 1400 cassées par mes scripts (renumérotation sans `remap_borders.py`, 105 sur
  112), refaites par lui à la main ; une durée annoncée sans mesure (« une demi-heure », 6 min) ; un commit qui a
  emporté sept fichiers du codeur (défait par `reset --soft`) ; une page inventée dans `evidents.md` (rattrapée).

### 2026-12-09 — le codeur : les versions, le débord des frontières, CMS-593, la rubrique Sources en épique

Une plage, 9 h 49 → 17 h 50 (8 h), sur `main`, l'historien à côté (les cartes, l'an 1000).

- **Les versions** (`files/versions/2026-12-09.md`) : les 8 alertes Dependabot fermées. `76f37616` (cross-spawn, ws),
  `4fa1a986` (les mineures), `ccd10e54` (les correctifs), `6eefd79d` (Payload 3.95, Next 16.5.1, **le Mac en Node
  24.24.0**, le CMS relancé), `ee7b62a9` (jsdom 31, fontkit 3), `e50bc0af` (TypeScript 5.9), `602322a7` (Storybook 11).
  Restent : three 0.187 (son regard), ESLint 10 (bloqué par trois greffons).
- **ATLAS-566** (`53334b5d`) et **CMS-593** (`5a1bc0f2`, son second sujet devenu CMS-688) : faits, en ligne.
- **ATLAS-617 devient l'épique « La rubrique Sources »**, douze tickets (CMS-676 à ATLAS-687) : le volume mesuré, la
  recherche sur les professionnels, la navigation, les scénarios (`s18`), le plan de génération
  (`files/plans/atlas/sources-pages.md`). Trois commits de plans, **non poussés**.
- **Le ménage du tableau** : ATLAS-304 et ATLAS-649 fermés (le tableau était en retard), ATLAS-646 à valider par lui,
  ATLAS-136, 635, 639 et REPO-645 au Backlog, ATLAS-689 créé (des lettres absentes de la police des noms).
- **Mes fautes** : six « décisions » renvoyées au dev sur un système qui est le mien, dont un fichier tenu à la main
  (mémoire `my-design-my-decisions-automate`) ; le volume des sources pas anticipé ; une commande sans effet (une
  variable non découpée par zsh, rattrapée) ; une CI suivie sur le mauvais run.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
