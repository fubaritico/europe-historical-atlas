## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-03 (soir) — le codeur : l'interstitiel en ligne, les héros commencés

Une plage, 19:32 → 23:57 (4 h 25), dans celle de 15:06 → 23:57.

- **ATLAS-523 fait et poussé** (`cbe55a58`, CI verte jusqu'au déploiement) : l'écran du lot B mesuré sur `MainB` (planche
  du lot B, pas le PNG 31 du lot A — ma faute de la soirée), le Λ en pastille qui tourne sans arrêt (`AtlasLogo` :
  `variant`, `motion`, `turnSeconds`), le pourcentage en gras, l'interface dessous inerte ; **préchargé** : l'écran en HTML
  dans la page au build, la première image tirée et demandée par la page, les polices, l'atlas qui démarre après le premier
  affichage (1,48 → 0,52 s en dev) ; la CSP couvre le script de l'atlas (il aurait été refusé en ligne) ; `pnpm
  preview:site` sert le site assemblé comme Netlify. Revue en quatre dimensions, ouvert : A11Y-002 et A11Y-004 (ATLAS-394).
  Partis avec : ATLAS-616, ATLAS-615, la 1200 de l'historien.
- **ATLAS-626 commencé** (les héros) : voir `next.md`.
- **Mes fautes** : le PNG du lot A pris pour la maquette ; un fondu en 3–4 images compris comme un diaporama ; mon arbre
  non commité a bloqué deux fois le crochet de l'historien (une donnée de test oubliée) ; deux `cd` ; un serveur de
  l'aperçu laissé ouvert jusqu'à la fin.

### 2026-12-03 — l'historien : la Vénétie rendue, les 11 villes de l'Orient, le Moyen-Orient lu et dessiné (CARTO-580, 619)

Deux plages, 12:04 → 13:04 et 15:06 → 20:36 (6 h 30).

- **Le vide de Vénétie** (ma faute de la veille : la marche de Vérone supprimée sans rendre sa terre) : 15 000 km² rendus aux
  communes, commune moderne par commune moderne (GISCO) ; **les 11 villes de l'Orient** sur la terre de leur détenteur
  (couloirs calés sur les districts, enclaves, al-Bira dessinée) — `73624916`, poussé.
- **Deux défauts de `partition.py` corrigés** (un passage par zone refaisait un pays lointain d'un seul morceau ; le trou d'un
  vassal hors zone pris pour un vide) ; `debris.py --fix-in` ; `corridor.py` et `give_ground.py` ajoutés à `/clean-map`.
- **Le tour 3 du Moyen-Orient** (5 lots, la note de région « Tour 3 ») : Kerman au Khwarazmshah, la Cyrénaïque aux Banu
  Sulaym, le Hadramaout aux Ayyoubides du Yémen (fragile), le Chirvan entre le Gök Çay et la Caspienne (pris à la Géorgie),
  Derbent à ses maliks, Fuman aux Is-haqi, Antioche par ses districts ; 52 opérations saisies (OK) ; 826 villes en alerte sur
  6 455 — `6c7bbb80`, **commité, non poussé** (il part avec le push du site du codeur).
- **Les huit portraits d'ATLAS-523** sur Acer (`portraits-atlas-523/`, domaine public, sur son accord).
- **Mes fautes** : la page de Rabino écrite « p. 87 » sans l'avoir lue (corrigée en p. 93 avant l'écriture) ; une portée de
  150 km qui donnait le désert aux Banu Sulaym (refaite à 80 km) ; les QID des agents pris sans contrôle (Fuman était un
  chef jurchen, Shabran un district).
