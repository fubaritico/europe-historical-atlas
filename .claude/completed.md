## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-04 (soir) — le codeur : CMS-620 et ATLAS-448 faits, les tuiles planifiées

Une plage : 16:43 → 20:26 (3 h 43), la machine partagée avec l'historien.

- **ATLAS-626** revu et validé par le dev dans Storybook (« beaucoup mieux… très très bien »), commité, poussé
  (`8873c392`, avec les commits de l'historien) ; `debug-storybook.log` ignoré par git (sa décision).
- **Contrôle des versions** (`files/versions/2026-12-04.md`) : 41 à jour, 0 montée ; le dev n'a pas voulu trancher.
- **CMS-620** : la nature du lien (`effective` / `homage`), migration appliquée et vérifiée, poussé (`51bd623b`) ;
  l'historien a basculé ses hommages de 1200 et réparé la carte.
- **ATLAS-635** créé à sa demande (les tuiles, « comme Google ») et son plan écrit (`b0c7b3a4`).
- **ATLAS-448** : tout nom posé sur la carte suit la langue de la page, repli anglais puis français (sa décision) ;
  validé par lui en preview (`7b368e6d`, non poussé).
- **Mes fautes** : des backticks dans un `perl` entre guillemets doubles (rien d'écrit) ; un `cd` ; dit à l'historien
  que sa synchro écrivait les noms (elle ne le fait pas) ; un rapport de versions trop long pour lui.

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
