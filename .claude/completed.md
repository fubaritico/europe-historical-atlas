## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-07 — le codeur : CARTO-665 livrée, la boîte des Surcharges à sa maquette

Deux plages, 13 h 58 → 14 h 26 et 16 h 34 → 19 h 05.

- **CARTO-665** (Fait, `8f411a54`, poussé) : la couleur et l'épaisseur d'une frontière, validées par le dev « telles
  quelles ». Le panneau Trait habille tout tracé sélectionné (l'étendue d'un suzerain, une arête cliquée) ; l'atlas
  dessine l'encre à l'opacité de la règle, le Cartographe opaque ; les Surcharges selon sa maquette (« Surcharge N -
  épaisseur », carré de couleur, infobulle, copier, coller, crayon — son dessin au pixel —, poubelle). Revue : 14
  constats, l'encre perdue sans un mot sur une frontière corrigée, deux tests ajoutés ; le reste ouvert par décision.
- **CARTO-666** (Backlog) : retoucher depuis le suzerain — ses points s'allument, A/R/W ne réagissent pas.
- **Le tableau** : plus d'« Idées » (sa règle, `d7eb4373`, mémoire `the-flow-has-no-ideas`) ; 64 tickets y restent.
- **L'oracle** démarré à 18 h 38 pour sa question (le pape vassal de l'Empire en 1200 : non, Gregorovius sur Neuss),
  repris par l'historien.
- **Mes fautes** : l'entêtement sur le geste du dev au lieu de lire mon code ; une grille de quatre colonnes pour six
  boutons ; les noms de vingt pays dans une ligne ; un script de JSDoc qui a recopié du code dans cinq commentaires
  (réparé) ; deux `cd`.

### 2026-12-06 — le codeur : 1 688 villes de 1400 rattrapées, la zone d'influence, la couleur des frontières

Deux plages, 14:43 → 17:38 et 19:23 → 23:56, et des échanges avec l'historien la nuit (le journal mêle nos actions).

- **CMS-593** : la cause trouvée — Payload 3.92 avale l'échec d'un COMMIT (SQLite occupé par un lecteur), `cms:batch`
  annonce des numéros annulés (13 fiches perdues la nuit). Correctif à faire ; CMS-663 (fusion par lots) en idée.
- **CARTO-664**, repris de l'historien : le coût compté deux fois (2,2 G, pas 4,2) ; `autoCompactWindow: 100000` sur
  les chefs et les chercheurs ; le rendement des tours mesuré ; Sonnet pour la recherche refusé par le dev.
- **Les villes perdues** : `check_dropped.py`, `rattrapage.py`, `influence.py` (bulk-entry) ; « un lieu trouvé n'est
  jamais écarté » et la zone d'influence (1400 : le pays dans 15 km, le n-1 nulle part) dans `evidence-system.md`
  § 2 (11, 12), le glossaire et les skills. L'historien a écrit les 1 688 : 0 perdue, 10 279 fiches de 1400.
- **CARTO-665** : couleur et épaisseur d'une frontière, construites (core, atlas, Cartographe), non commitées.
- **REPO-645** : Qdrant de nouveau bloqué, tué avec l'accord du dev, l'embed relancé à 97 %.
- **Mes fautes** : deux `cd` ; l'explication absurde des villes écartées transmise sans la contester ; le seuil du n-1
  écrit avant d'être mesuré à la barre, corrigé ensuite.
