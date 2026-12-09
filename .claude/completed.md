## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-09/10 (nuit) — l'historien : les cartes de l'an 1000, les chaînes rattrapées, le couronnement d'Étienne

Deux plages après un `/clear`, 09/12 19 h 47 → 22 h 03 et 10/12 0 h 08 → 0 h 54, sur `main`, le codeur à côté (CMS-676).

- **L'an 1000, les cartes** (CARTO-671) : Channon découpé ; le texte des 7 atlas scannés du dev mis dans l'oracle (533
  passages — introuvables avant) ; 22 cartes Commons, Gourmaud en grand, Pogonowski, Haldon, Haywood, Duby, GEO ;
  `1000/toponymie.md` (les noms, la liste des lectures, la plupart tranchées en ouvrage), `1000/souverains.md`. Sa
  décision : la Hongrie de 1000 est une principauté ; l'événement « Couronnement d'Étienne Iᵉʳ » saisi (`d695f891`).
- **CMS-676 de mon côté** : l'export relancé à chaque format (11, 12, 13), `cartographer.json` retiré ; une source dont
  l'adresse était une phrase vidée ; Pauler I en double fondu.
- **Le rattrapage des chaînes** (sa demande) : 25 souverains de fait cochés, 34 fins de titre, 30 vassaux décochés (dont
  mes 7 marches de l'an 1000) ; chaînes sans souverain 1 784 → 810 ; CARTO-694 et CMS-695 nés de mes remarques. Poussé
  jusqu'à `47e452c5`.
- **Mes fautes** : il a dû me dire deux fois de travailler au lieu d'attendre la CI (« pourquoi tu t'arrêtes ») ;
  des heures fausses dans les titres de `toponymie.md` (corrigées) ; deux commandes cassées par le shell (une apostrophe,
  une ligne de commit trop longue) ; mes 7 marches de 1000 cochées souveraines le 09/12 malgré leur lien.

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
