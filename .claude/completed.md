## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-04 (jour) — le codeur : les portraits recadrés, l'erreur des styles en dev corrigée (ATLAS-626, non commité)

Deux plages : 07:58 → 12:30 et 14:07 → 16:25 (6 h 50 avec celles de l'historien sur la même machine).

- **Mesure en « Fast 4G »** (Playwright sans fenêtre sur `pnpm preview:site`, `/atlas`, cache vidé, 3 passages) : les
  images du premier héros reçues à 1,1 s, héros 1 prêt en 0,05–0,15 s, héros 2 en 1,4–1,6 s, héros 3 en 0,5 s ; le
  plancher de 4 s n'attend jamais le réseau ; 43–100 Ko par image.
- **H11, la décision du dev** (« c'est pas un médaillon que je veux ») : le portrait posé comme une carte, une large place
  et le fondu du lot B, ses images **recoupées des originaux d'Acer** sur le visage et le haut du buste (les boîtes dans
  le plan) ; `PORTRAIT_ASPECT`, la case en `vh` de `slotSizes` et `HERO_BAND_VH` retirés ; images refaites (66).
- **L'erreur « Failed to resolve module specifier …/ui/styles/sheets »** vue par l'historien sur son serveur de dev :
  défaut d'ATLAS-523 (`cbe55a58`), le script des styles injecté en `post`, après la réécriture des imports par Vite
  (lu dans `createDevHtmlTransformFn`) ; corrigé par une extension `pre` de dev, `loadingShellSheets`, prouvé en passant
  la page par le serveur de Vite en mémoire. Les arrêts de son serveur n'en venaient pas (cause inconnue).
- **Poussé sur son mot** : les deux commits de l'historien (`9f3df210`, `871f6400`).
- **Mes fautes** : sa décision sur GISCO transmise à l'historien sans qu'il le demande (mémoire
  `he-talks-to-the-historian-himself`) ; une règle « gratuit avec GISCO, payant sans » déduite et classée comme la sienne
  (corrigée par une autre session) ; la question de la licence posée deux fois ; deux `cd`.

### 2026-12-04 (jour) — l'historien : la carte synchronisée avec le CMS, une seule source de vérité (CARTO-572)

Deux plages : 07:58 → 12:30 et 14:07 → 16:23 (6 h 48, la machine partagée avec le codeur).

- **Sa décision** : la base est la seule source de vérité, dès le départ, dans le Cartographe comme dans l'atlas.
  `sync_with_cms.py` remplace `align_suzerains.py`, obligatoire dans la chaîne : 1300 (78 pays liés, 336 suzerains
  corrigés), 1200 (68, 72) ; la 1100 attend son regard. **Indexé, pas commité** (contrôle refusé, machine saturée).
- **Ses retours sur la 1300 en ligne** expliqués : l'Empire défait par un suzerain perdu (faute d'outil, corrigée), la
  Pologne sous l'Empire (erreur de saisie de chaîne, à corriger dans la base).
- **La compression des points** : outil de comparaison sur Acer, essai non abouti ; son idée des tuiles sur ATLAS-598.
- **Mes fautes** : une décision « gratuit / payant » sur GISCO qu'il n'avait pas prise ; « un point sur 13 » dit sans
  lire l'outil ; une sortie avalée par `| tail` 48 min ; l'atlas lancé attaché à ma session, coupé deux fois ; un `grep`
  d'agent oublié 12 h ; Qdrant à 560 % deux jours, dit arrêté ; un commentaire posté sur le mauvais ticket (EHA-584).

