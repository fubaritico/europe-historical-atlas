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

### 2026-12-09 (soir) — le codeur : l'export coupé par année, l'audit des instructions, les épaisseurs de surcharge

La suite de la plage du jour après un `/clear`, 17 h 48 → 21 h 10, sur `main`, l'historien à côté.

- **CMS-676, en cours** : le fichier unique de 59,6 Mo n'existe plus. L'export écrit un fichier par année, un registre
  et chaque source une fois, avec son genre et sa licence (format 12) ; le Cartographe et les scripts de l'historien
  lisent l'année ouverte. `3b1987a4`, `111ca68e`, `ff9ae9ca`, `763b372d`, **non poussés**. Restent le pays et la région
  d'aujourd'hui, les liens de suzeraineté.
- **L'audit des instructions** (`/doctor prompt-audit`, `911945a3`) : douze constats, aucun texte daté. Ses deux
  arbitrages : on travaille ensemble sauf s'il dit que je travaille seul ; le CMS se relance sans contrainte.
- **Les épaisseurs d'une frontière surchargée** (`d540187b`, en ligne) : une épaisseur, pas un facteur — 3, 4, 5, 6.
  Le reste de sa critique est CARTO-690.
- **Tickets créés** : CARTO-690, ATLAS-691 (une ville en paysage avec Blender, à mûrir), CMS-692, CARTO-693, CARTO-694.
  Sa règle pour l'épique Sources, sur ATLAS-617 : du texte n'attend jamais.
- **Mes fautes** : l'épaisseur conçue comme un facteur sans lui demander (« tu demandes rien ») ; un commit croisé avec
  celui de l'historien ; deux lignes de commit trop longues ; une commande sans effet (la même variable zsh qu'hier).

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
