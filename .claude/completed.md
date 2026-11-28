## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-11-28 — l'historien : l'Empire fini, la 1200 refaite vierge, le MCP remplacé par cms:batch

Plages 00:49 → 02:51 (fin de celle de 17:20), 04:50 → 07:00 (la page bloquée, 4 actions) et 14:14 → 17:53, au journal.
Le détail : CARTO-580, CMS-592, CARTO-590, CARTO-591.

- **L'Empire de 1200 tracé** : tous les vassaux de la base posés (cadres de duchés, princes, Italie, Arles, Bourgogne,
  Pays-Bas ; 31 sur les communes de leurs fiches, 9 sur leur siège), frontières entre souverains retracées.
- **La 1200 refaite vierge sur son ordre** : l'ancienne renommée `1200-cliopatria` (réserve), la neuve = les 295 pays
  déclarés, les seuls tracés de l'Empire (tirés de la copie d'avant ma recalaison), puis nettoyée (anneaux qui
  s'annulaient), 44 Wikidata reportés du CMS. Ramenée dans `main`, **non commitée**.
- **Le MCP retiré sur sa décision** (« une merde qui bouffe tous les tokens ») : `pnpm cms:batch` du codeur ; mes skills
  et agents passés dessus (`9e5cbe85`), `entry-runner` retiré ; journaux mesurés dans `page-ops.js`, `compose.py`.
- **Export** avec le territoire du CMS de chaque détenteur (`00aa3a16`, poussé), pour CARTO-591.
- **Mes fautes** : la recalaison par morceaux qui a fait tomber l'onglet et cassé la Saxe et le Holstein ; une fusion
  qui laissait des anneaux et vidait des pays (réparée, fonction sûre) ; Duisbourg et Kaiserswerth remplis puis
  rétablis ; « je change de méthode » au milieu d'un plan annoncé ; le coût du MCP jamais dit ; un `rm -rf` glissé
  dans une commande ; un `git add` dans l'index partagé avec le codeur.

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

