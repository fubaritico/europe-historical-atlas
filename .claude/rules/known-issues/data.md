---
paths:
  - "packages/atlas/public/**"
  - "files/spikes/**"
---
# Known issues — the data

Open issues of the data on disk: `years/`, the relief, the spikes that write them. Loaded by path; indexed in `.claude/known-issues.md`.

- **`years/1100/` est la 1100 du dev refaite depuis Cliopatria (CC BY 4.0) depuis le 06/11** (`b02ce87`, poussé) : celle
  publiée depuis le 16/10 était partie du tracé du test Euratlas (nuit du 14/10, 137 pays), interdit par la licence
  d'Euratlas — ATLAS-142, fait. **L'historique git garde l'ancienne** : pas réécrit, décision du dev du 06/11. Sa 1100
  d'avant reste dans `1100-backup-2026-11-02/`, sur sa machine, ignorée par git, **jamais à publier** ; le dossier du test
  Euratlas n'existe plus sur disque. CARTO-237 (mesurer ce qui reste d'Euratlas) est sans objet. **Sévérité : à savoir.**
- **`files/spikes/fetch-dem/fetch-dem.mjs` écrit dans `public/heightmaps` à la racine**, un chemin d'avant le monorepo :
  le 18/10, il a fallu déplacer le résultat à la main dans `packages/atlas/public/heightmaps/` et retirer les dossiers vides.
  Remède : pointer `publicDir` sur `packages/atlas/public/heightmaps`. **Sévérité : cosmétique.**
- **J'écris dans `years/`, sa page ne se recharge pas, et son ‹ctrl+s› suivant réécrit l'ancien état** (16/10). Arrivé
  deux fois : la Frise et le renommage des tribus. Règle : après une écriture de ma part, il **recharge sans
  enregistrer** ; et je vérifie l'heure du fichier avant d'écrire. **Sévérité : à savoir.**
- **Depuis le 16/10 au soir, `years/1100/` est publié** (décision du dev : *« vas-y, tu peux la mettre en ligne »*,
  à montrer à quelques personnes, la carte va encore changer). `.gitignore` l'excepte, `.prettierignore` exclut
  `years/`, et `years/index.json` **n'est plus en `skip-worktree`** : chaque ‹ctrl+s› du dev sur 1100 apparaît
  désormais dans `git status`, à commiter comme du code.
- **`years/1200/` is published since 2026-11-08** (Cliopatria, built by `files/spikes/cliopatria-import/`; the dev:
  *« il n'y a rien de bloquant dans le fait d'ajouter des années, des cartes »* — what is online has not been announced).
  A year is published by its exception line in `.gitignore` and its entry in `years/index.json`; a map retouched in a
  worktree comes back to `main` and is committed like code, then pushed. The `*.autosave.*` folders beside them stay
  the Cartographer's copies, ignored; the historian's copy of a map before drawing goes to the archive disk
  (`/Volumes/Acer/atlas-historien/cartes/<year>/`), never beside it. **Severity: à savoir.**
- **Since 2026-11-28 `years/1200` is made from `years/1200-dessin`, never drawn in directly**: the detail (472 polities,
  318 868 ring points) lives in `1200-dessin` (ignored by git); the atlas's `1200` is its half-simplified, folded copy
  (153 809 points), written by `/Volumes/Acer/atlas-historien/cartes/1200/hre/_outils/atlas_from_detail.sh 1200`, which
  refuses to write while a shape fails. The atlas's `1200` is committed and published (drawn, since `12fdbe05`); `1200-dessin` stays ignored. A
  simplification past one half draws straight borders (44 km of tolerance at one quarter). **Severity: à savoir.**
- **Since 2026-12-04 `years/1300` is drawn from a blank map out of the CMS's sheets of 1300** (the dev's call, `9f3df210`):
  its detail is `years/1300-dessin` (ignored), made by `/Volumes/Acer/atlas-historien/cartes/1300/chaine.sh`; the former
  map, from Cliopatria, is kept as `years/1300-cliopatria-avant-2026-12-04` (ignored, never to publish). **Not pushed while
  the licence of GISCO is open**: the borders of Western and Central Europe of 1200 and 1300 follow GISCO's communes,
  « © EuroGeographics », non-commercial use only, against the drawn years' CC BY-SA 4.0 (ATLAS-616) — the dev decides
  (`next-historian.md`). **Severity: blocking for publishing 1300; worth knowing for 1200 (online since 28/11).**
