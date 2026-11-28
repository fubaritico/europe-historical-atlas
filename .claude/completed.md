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

### 2026-11-28 — le codeur : le MCP remplacé par cms:batch, les copies automatiques coupées, CARTO-591

Plage 14:14 → 17:54 (3 h 39, 370 actions), à la suite de la nuit. Le détail est sur les tickets.

- **CARTO-590** (`cfd05a9c`) : les copies `<carte>.autosave.<date>` à cocher dans *Fichier*, décochées par défaut ; la
  carte s'enregistre toujours seule. Les anciens dossiers supprimés par lui.
- **CMS-592** (`23cc85b4`, `5f1aefc9`) : `pnpm cms:batch essai|ecrire` remplace le MCP, sur son ordre (« ça vire ») —
  un fichier, une commande, tous les contrôles du CMS, pas de jeton (pas de porte réseau, dit et accepté). Le MCP retiré,
  la table de sa clé supprimée par une migration prouvée sur une copie, montée et descente, puis appliquée.
- **CARTO-591** (`ecfe82d1`) : un pays sans Wikidata relié par son territoire du CMS, partout ; dans le filtre de
  `{Cities}`, chaque ville sous une case, lue par les comptes et le filtre. L'export refait par l'historien (`00aa3a16`).
- Les scripts du manifeste par sections ; le Cartographe du port 5180 coupé sur son ordre ; poussé, CI verte.
- **Mes fautes** : un essai qui a écrit dans sa vraie base (`payload run` avale `--essai`) — la source n° 6249, à la
  corbeille ; « ne pas offrir la case à un souverain », du jargon ; un refus inventé pour un cas que l'interface ne
  permet pas ; deux tickets mis « à valider » quand le test est à moi ; un `cd` dans une sous-commande.

