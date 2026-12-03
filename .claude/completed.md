## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-03 — le codeur : le gabarit du site, la licence des tracés, l'interstitiel commencé

Deux plages, 12:04 → 13:04 et 15:06 → 19:16 (5 h 09).

- **ATLAS-616 fait, commité, non poussé** (`7c642917`) : le gabarit commun des pages (`PageLayout`), le thème « lot 2 (b) »,
  la barre fixe qui chevauche le bandeau, les textes balisés (`core/i18n/richText`, une liste d'interdits — sa décision),
  la légende dessinée par les signes de la carte (icônes et marques des villes déplacées dans `core/data`), « Les
  commandes », Contribuer et Mentions légales, la licence des tracés en CC BY-SA 4.0 (LICENSE, README, pied de page),
  l'icône d'onglet ; revue en quatre dimensions, tout corrigé.
- **`pnpm dev:site` lance le site et l'atlas** et ouvre l'accueil (`218bd6d4`, non poussé).
- **ATLAS-523 commencé** (l'interstitiel) : voir `next.md`.
- **Mes fautes** : « toutes les pages marchent » dit sans avoir regardé la version en ligne ; `files/` et `.claude/`
  nommés dans un texte public ; trois `cd` dans mes commandes.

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
