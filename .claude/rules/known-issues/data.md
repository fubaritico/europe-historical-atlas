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
  (`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/<year>/`), never beside it. **Severity: à savoir.**
- **Since 2026-11-28 `years/1200` is made from `years/1200-dessin`, never drawn in directly**: the detail (472 territories,
  318 868 ring points) lives in `1200-dessin` (ignored by git); the atlas's `1200` is its half-simplified, folded copy
  (153 809 points), written by `/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1200/hre/_outils/atlas_from_detail.sh 1200`, which
  refuses to write while a shape fails. The atlas's `1200` is committed and published (drawn, since `12fdbe05`); `1200-dessin` stays ignored. A
  simplification past one half draws straight borders (44 km of tolerance at one quarter). **Severity: à savoir.**
- **Since 2026-12-04 `years/1300` is drawn from a blank map out of the CMS's sheets of 1300** (the dev's call, `9f3df210`):
  its detail is `years/1300-dessin` (ignored), made by `/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1300/chaine.sh`; the former
  map, from Cliopatria, is kept as `years/1300-cliopatria-avant-2026-12-04` (ignored, never to publish). **GISCO settled by the dev, 2026-12-04, 11 h** (relayed by the coder): the maps
  with GISCO's communes go in the free access, the paid maps will be drawn without GISCO; nothing changes in LICENSE.
  Pushed (`871f6400`). **Severity: à savoir** — a paid map is never drawn on GISCO.
- **Les cartes portent des numéros CMS qui n'existent plus** (25/12) : le champ `cmsId` des registres de 1100 à 1500 nomme des territoires effacés de la base ; seule 1400 est juste, en entier (26/12) ; restent 1100, 1200, 1300 et 1500. La base numérote à la suite, donc aucun ancien numéro ne resservira tant que le plus grand (2593 et plus) reste en base. **Remède** : relier chaque pays quand il
  est refait (`files/plans/cartographer/map-rules.md`). **Sévérité : gênant.**
- **L'Écosse porte l'identifiant Wikidata d'Alba** (Q1991742) dans les registres de 1100, 1200, 1300 et 1500 ; corrigé en Q230791 dans 1400 le 26/12. Une couleur suivie d'un siècle à
  l'autre par Wikidata la manque. **Remède** : corriger quand ces cartes sont refaites. **Sévérité : à savoir.**
- **`sync_cms.py` s'arrête sur une licence qu'il ne sait pas lire** (27/12, CARTO-800) : 21 cartes trouvées dans la nuit du 26 au 27/12 portent « inconnue » dans le registre de la cartothèque, et le script lève une erreur plutôt que de deviner.
  **Remède** : trancher ces licences avant l'envoi au CMS ; ne rien envoyer avant la décision du dev sur l'étendue de l'envoi. **Sévérité : à savoir** — l'atlas n'est pas touché.
- **Des villes romaines portent en base une date trop tardive pour 200** (28/12, CMS-809) : Cluj (1213), Pécs (871), Soissons (457), Silistra (376), Malatya (259) — la première mention de la ville actuelle, pas la ville antique ;
  elles manquent donc en 200. De même le territoire des Sames, daté de 1000, porte un lien en 200. **Remède** : corriger ces dates avec lui, puis ajouter les fiches. **Sévérité : à savoir.**
- **L'export du contenu ne tient plus que 200, 500 et 1400** (28/12 ; 500 est la nouvelle, 211 villes, l'ancienne en avait 337) : la base est repartie de zéro le 25/12, donc `content/atlas.json` passe de 413 villes à 184, les sources de 10 090 à 48, et cinq fichiers par année ont disparu. Le site publié sert encore l'ancien export.
  **Tranché par le dev le 28/12 : l'export est commité et poussé** (`9cf9a556`), les cartes sont en train d'être refaites. **Remède** : les villes et les sources reviennent carte par carte. **Sévérité : à savoir** — à la prochaine mise en ligne, 1100, 1200, 1300 et 1500 perdent leurs villes.

- **L'atlas écrit le nom de la fiche du CMS, pas celui du registre de la carte** (30/12, CARTO-848, CARTO-850) : un
  territoire qui garde son identifiant d'une carte à la suivante mais change de nom (les Pictes devenus le royaume
  d'Alba) s'affiche sous son ancien nom tant qu'il est relié à l'ancienne fiche. **Remède** : la règle du dev, un
  territoire qui change est une autre fiche — l'historien remplit `validation/renommes.tsv` (relier, créer, garder),
  `cms_sheets.py` écrit le lot ; les écarts de 900 et de 1000 sont listés dans leurs `validation/ecarts-noms.tsv`.
  **Sévérité : gênant** (un nom faux à l'écran).

