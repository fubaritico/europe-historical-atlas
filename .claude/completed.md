## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-11-27/28 — l'historien : l'Empire de 1200 en cadres, ton ordre de travail dans la skill

Plage 22:34 → 00:45 (dans celle de 17:20, partagée avec le codeur), au journal. Le détail : CARTO-580, 585, 586, 587, 588.

- **CARTO-585** (la reprise, 498 fiches) saisi et exporté (`803d4a96`) ; **CARTO-586** (Bavière, Méranie) et **CARTO-587**
  (Lorraine, Bar, Brabant, Limbourg, Gueldre) lancés, saisis (0 défaut), exportés (`7fa8f7d3`) ; poussé sur son mot.
- **`/draw-from-plate`, « The order of work »** : ses mots (N-1 d'abord, frontières entre souverains retracées, précision
  par zone, sa 1100 pour un vassal sans fiches, pas de trous : les duchés en cadres) ; `compose.py` : communes d'Europe
  (GISCO LAU), `take`, `districts_in`, `accept_all`, `over`, `extend`. La mention Shepherd pl. 72 (calque).
- **La carte de 1200** (non commitée) : ~45 duchés, cadres, princes et enclaves posés ; alertes 1 636 → ~1 130.
- **CARTO-588** créé et passé au codeur (un pays caché dans l'atlas, replié dans son suzerain).
- **Mes fautes** : « les duchés d'abord » réinterprété en « tous les N-1 » (38 comtés avant les duchés, un fouillis) ; le
  royaume de Germanie lancé sans sa demande (défait, 40 gestes) ; 5 comtés posés sans lien en base ; deux refus
  d'enregistrer non vus (`territory` vide, `wikidata` absent) ; deux poses qu'il avait refusées ont tout de même eu lieu.

### 2026-11-27/28 — le codeur : les onglets de « Vérifier cette année », « chaîne hiérarchique » partout

De 23:02 à 02:50 (dans la plage 17:20 → 02:33 du journal, partagée avec l'historien). Le détail est sur les tickets.

- **CARTO-568** (`ccd4eaab`) : les groupes en onglets, le nombre en pastille, seul le contenu défile ; toutes les modales
  gardent leur en-tête et leurs boutons quand le corps est long. Réglé avec lui à l'écran, capture par capture.
- **REPO-589** (`3fa15b89`) : « vassalité » devient « hiérarchique » dans les libellés, le code et la base — la
  collection `hierarchy-links`, migration écrite à la main, prouvée sur une copie et par un test, appliquée sur sa base.
- **CARTO-588** : sa règle « Montrer dans l'atlas » écrite (`7b41a6d4`, `vassal-lod.md`), le glossaire ; le code reste.
- Poussé sur son mot, CI verte (`fd3ca5e1`).
- **Mes fautes** : des propositions en trop sur CARTO-588 (un geste « à partir de N » deux fois) quand il voulait
  être écouté ; un commit sur l'arbre où tourne le CMS, qui a cassé les maillons jusqu'à la migration ; un remplacement
  qui a touché une citation du dev et une note de l'historien (rétablies) ; « avec toi demain » sans raison.

