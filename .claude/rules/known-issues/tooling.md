---
paths:
  - 'package.json'
  - '**/package.json'
  - 'pnpm-workspace.yaml'
  - 'pnpm-lock.yaml'
  - 'turbo.json'
  - '**/eslint.config.js'
  - '**/tsconfig*.json'
  - '**/vitest.config.ts'
  - '.github/**'
  - '.husky/**'
  - '**/.gitignore'
  - '.npmrc'
  - '.nvmrc'
  - 'scripts/**'
  - 'packages/eslint-plugin-eha/**'
  - '.lintstagedrc.json'
  - 'commitlint.config.*'
  - 'sonar-project.properties'
  - '.prettierrc'
  - '.prettierignore'
---

# Known issues — the tooling

Open issues of the repository's tooling: install, lint, Turbo, CI, commits, ignores. Loaded by path; indexed in `.claude/known-issues.md`.

- **Un test qui lance `git` hérite du `GIT_DIR` du commit en cours** (13/11, corrigé) : le crochet de commit lance les tests
  des crochets de Claude, et `statusline.test.mjs` faisait un `git init` dans un dossier temporaire. Depuis un commit fait
  dans un arbre secondaire, `GIT_DIR` désigne `.git/worktrees/<arbre>` : le `git init` réinitialisait ce dépôt au lieu du
  dossier temporaire et écrivait `core.bare = true` dans la configuration commune — l'arbre de `main` n'était plus un
  arbre de travail (« this operation must be run in a work tree »). Reproduit sur un dépôt jetable. **Remède appliqué** :
  ce `git` part sans aucune variable `GIT_*`. **La règle** : tout `git` lancé par un test reçoit un environnement sans
  `GIT_*`. **Si ça revient** : `git -C <racine> config core.bare false`. **Sévérité : bloquant quand ça arrive.**

- **Le dépôt tourne sous Node 24 depuis le 21/10** (décision du dev : éviter les ennuis de compatibilité à venir).
  `.nvmrc` dit `24` — la CI et le déploiement Netlify le lisent par l'action `setup` — et `engines.node` exige `>=24`.
  En local : **24.24.0** par nvm depuis le 09/12 (`nvm alias default 24` ; Payload 3.95 exige ≥ 24.22.3), les 22.14, 22.23.3 et 24.22.1 restent installées. Gate entière et
  build verts sous la 24, sans cache (`turbo … --force`), le lockfile inchangé. **Le shell de Claude Code démarre sous la 22** (vu le 21/10, malgré `nvm alias default 24`) : préfixer chaque commande de
  `PATH=~/.nvm/versions/node/v24.24.0/bin:$PATH`, ou la gate tourne sous une version que la CI n'a pas. **Un terminal ou WebStorm ouvert
  avant le changement garde la 22** — le relancer ; si WebStorm pointe sur un interpréteur Node explicite, le changer
  dans ses réglages. Node 24 est en maintenance depuis le 20/10, support jusqu'au 30/04/2028 ; **Node 26 est LTS depuis le
  28/10/2026** (support jusqu'au 30/04/2029) — à reconsidérer après quelques mois de LTS. Le seuil d'avant venait
  d'`eslint-plugin-jsdoc` 65 (`engines` ≥ 22.22.2), que la 24 couvre. **Sévérité : à savoir.**
- **Sous `turbo … --force`, des tests dépassent les 5 s de Vitest : la machine est saturée, pas le code** — REPO-260 (18/10, cause
  trouvée). Log capturé : `Error: Test timed out in 5000ms` sur un test de `core/geo/pointInRing` qui passe en **287 ms** au
  repos, pendant une charge moyenne de **71 sur 8 cœurs**. Turbo lance les six suites en parallèle, chaque Vitest ouvre un
  travailleur par cœur, plus les `tsc` et le build : ~40 processus pour 8 cœurs. Le même mal a fait tomber `main.test.tsx`
  (1 sur 17 passages, puis 5 tests d'un coup) — seul, il passe toujours. **Remède** : plafonner les travailleurs de Vitest
  par paquet (`maxWorkers`) ou la concurrence de Turbo, puis remesurer la durée de la gate. **Sévérité : gênant** (une
  gate rouge sur du code juste, dès que tout tourne en même temps).
  **En CI, réglé le 21/10** (`d950e48`) : le job Sonar fait sa couverture paquet par paquet
  (`turbo coverage --concurrency=1`) — deux tests y dépassaient leur délai. Reste la gate locale.
  **Revenu le 06/11 au job `test` de la CI** (run 114510149255) : la fiche de ville du CMS à 5,1 s contre 0,6 s en local, et
  les deux tests suivants tombés avec elle — la frappe du test interrompu continuait dans leur page. **Réglé le 08/11** : le job
  `test` de `validate.yml` lance les paquets un par un (`turbo test --concurrency=1`), comme Sonar ; et le test du CMS colle
  son texte libre au lieu de le taper touche par touche.
  **Revenu le 05/12, deux sessions commitant en même temps** : le crochet du codeur et celui de l'historien lancés l'un sur
  l'autre, charge à 115, sept tests de l'atlas hors délai, les deux commits refusés deux fois. **Réglé le même soir** : un
  verrou dans le crochet (`.husky/commit-lock.sh`) — un seul crochet de commit à la fois sur la machine, l'autre attend et
  le dit ; un verrou dont le processus est mort est repris. Reste, hors crochet : une suite lancée à la main pendant
  qu'un crochet tourne, et le plafond des travailleurs de Vitest.
  **Réglé le 09/11 au contrôle avant commit** : `.husky/pre-commit` lance `turbo test --concurrency=1`, comme la CI — trois
  refus de suite sur trois tests différents, verts seuls, la charge à 97 (ATLAS-399). Sa règle le même jour : le contrôle
  complet avant livraison seulement, le paquet touché pendant le travail.
- **Le design system vient de GitHub Packages, et GitHub exige un token même pour l'installer.**
  `@fubaritico/{tokens,styles,react,behaviors}` en `^0.11.0` (depuis le 09/10 en `0.2.0` ; la 0.7.0 du 21/10 renomme
  les jetons de couleur, CARTO-117). **Après une montée, relancer le serveur de dev** : un Vite déjà lancé garde les
  chemins `.pnpm/…@0.6.0` résolus à son démarrage et sert l'ancienne peau sous le nouveau thème — vu le 21/10. Le `.npmrc` du dépôt ne fait que **router**
  le scope, sans aucun token : une ligne `${NODE_AUTH_TOKEN}` y faisait **ignorer tout le fichier** en
  local (variable absente), donc la requête partait sur npmjs et revenait en 404 — mesuré. Le token vit
  dans `~/.npmrc` en local, et `setup-node` (`registry-url` + `scope`) l'écrit en CI. Le vendoring en tarballs n'a vécu qu'une heure, jamais commité : le DS a publié le
  jour même, et a renommé son scope (`@fubaritico-ds/*` → `@fubaritico/*`, `reference` → `react`).
  **Trois choses à tenir** :
  1. **En local, sans token, `pnpm install` échoue** — pour tout le workspace, atlas compris. Le token
     est un **PAT classic avec le seul scope `read:packages`**, dans `~/.npmrc` (fichier utilisateur,
     jamais commité). **Pas `$(gh auth token)` exporté dans `.zshrc`**, que la passation du DS proposait :
     ce jeton porte `repo` et `workflow`, et il serait dans l'environnement de chaque `postinstall`.
  2. **En CI, c'est `${{ github.token }}` dans l'action composite `setup`, pas `secrets.GITHUB_TOKEN`** —
     une action composite n'a pas de contexte `secrets`. Ça marche parce que chacun des **cinq** paquets
     accorde Read à `europe-historical-atlas` (« Manage Actions access »). Un 403/404 sur un seul paquet
     à l'install veut dire que son accès n'a pas été accordé, pas que le token est faux.
  3. **Depuis le 19/10 le dépôt est public, et un visiteur qui le clone ne peut pas l'installer** sans un
     token GitHub à lui. La sortie est de publier le DS sur npmjs. **À décider à ce moment-là.**
     **Monter de version** : le DS sort ses cinq paquets à la même version, et un composant neuf est une
     mineure. En `0.x` le caret ne franchit pas une mineure, donc `^0.11.0` ne prendra jamais `0.12.0` seul —
     il faut bumper les quatre lignes ensemble.
     **Un arbre de travail secondaire (`.claude/worktrees/*`) n'a pas le `.npmrc`** (17/11, CARTO-465) : le fichier est ignoré
     par git (`.gitignore`), donc absent de tout arbre créé depuis le dépôt, et `pnpm install` y cherche `@fubaritico` sur
     npmjs — « not in the npm registry ». **Remède** : copier le `.npmrc` de l'arbre de `main` (une ligne de routage, aucun
     jeton) dans l'arbre avant d'installer.
     **Sévérité : à savoir.**
- **Depuis le 12/10, `lint` attend `^lint` : si le plugin `eslint-plugin-eha` échoue à son propre lint,
  Turbo n'exécute pas le lint des cinq autres paquets.** C'est le prix de la correction du cache (sans
  `^lint`, un changement de règle laissait le lint des paquets en `cache hit`, vert sur du code que la règle
  n'avait pas lu — voir `troubleshooting.md`). Conséquence : on ne voit que la première panne ; une fois le
  plugin réparé, le reste s'exécute. Remède si ça gêne : `pnpm exec turbo lint --continue`. **Sévérité : à savoir.**
- **`eha/hoist-independent-function` ne réécrit pas quand le nom est déjà pris** (au module, ou par une
  autre fonction du fichier) : il signale, et c'est l'auteur qui renomme. Voulu — un renommage automatique
  toucherait les références. **Sévérité : à savoir.**
- **Un glob `.ts` cesse d'être inoffensif le jour où un `.tsx` existe, et ce dépôt en avait quatre.**
  Trouvés le 01/10 en ajoutant le Cartographe, tous **corrigés** : la table des frontières ESLint
  (`files: '*.ts'`), l'exemption des budgets de lisibilité pour les tests (`**/*.test.ts`),
  `.lintstagedrc.json`, et `vitest`'s `include`. Trois ont été trouvés par la revue ou la gate, **pas** en
  les cherchant.
  **Ce que chacun coûtait** : un lint ou un test **vert sur du code que rien n'avait lu** — la forme d'échec
  la plus chère de ce dépôt, parce qu'elle ne se voit pas.
  **La règle qui en sort** : dans ce dépôt, un glob qui nomme une extension s'écrit `{ts,tsx}` sauf raison
  explicite. **Et le corollaire de procédure** : à l'arrivée d'une extension nouvelle, `grep -rn "\.ts'" `
  sur la config AVANT d'écrire le premier fichier, pas après. **Cosmétique maintenant**, bloquant si on
  ajoute un jour `.vue`, `.mts` ou des composants Stencil.
- **`scripts/merge-coverage.mjs` n'est linté ni testé par rien** — REPO-125 (ARCH-005 / QUAL-003, 01/10, **laissé
  ouvert**). `turbo lint` ne fane que sur les paquets, le fichier est hors de tous les `tsconfig`, et il n'a
  pas de suite. Il porte pourtant de la logique — la réécriture des chemins `SF:` — dont la régression ne
  sortirait **nulle part** : le job Sonar est délibérément non bloquant.
  **Pourquoi ouvert plutôt que corrigé** : les deux remèdes coûtent plus que le défaut aujourd'hui. Un paquet
  `tooling` de plus est propre mais c'est une structure pour 60 lignes ; une invocation ESLint dédiée à
  `scripts/` demande un bloc de config qui désactive le lint typé, le fichier étant hors tsconfig.
  **Cosmétique**, et Prettier le couvre désormais au commit. À reprendre si `scripts/` grossit.
- **Le cache de Turbo ne sert à rien en CI.** — REPO-126 Chaque job part d'un runner neuf et `.turbo` n'est jamais
  restauré, donc les quatre jobs de `validate.yml` sont toujours froids. Localement il marche (mesuré :
  8 ms, `FULL TURBO`, contre 8,4 s à froid). **Cosmétique** — le remède est un `actions/cache` sur `.turbo`
  ou le cache distant, et ça gagnerait des secondes sur une gate qui se compte en secondes. Écrit en tête
  de `validate.yml` pour que personne ne croie le contraire.
- **Toute la ligne ESLint 9 est en fin de support.** — REPO-127 `9.39.5` **est** la dernière 9.x — l'avertissement
  `deprecated` de npm ne dit pas qu'une version plus haute existe, il dit que la 9 n'est plus maintenue
  depuis la sortie de la 10. **Décision du dev, 01/10 : on reste en 9**, et le coût est qu'il n'y aura plus
  de correctif de sécurité dessus. **À savoir**, à reconsidérer quand la 10 aura quelques mois — et noter
  que la 10 change un comportement qui nous concerne : elle résout la config **par fichier** et non depuis
  le répertoire courant, ce qui rendrait les configs par paquet lisibles sans lancer `eslint` depuis chacun.
- **Un clone `opensrc` est local à la machine, jamais au dépôt.** `/opensrc/` est gitignoré, ce qui
  est voulu — three.js, Zustand et Payload y sont, versions dans `opensrc/sources.json`. Conséquence : sur une autre
  machine, il faut relancer `npx opensrc@0.6 <pkg>` (la 0.6 n'a pas de commande `path`), et un agent qui suppose les sources présentes lira du vide. **Cosmétique**,
  mais c'est la raison pour laquelle une affirmation « vérifié dans la source » n'est pas reproductible
  ailleurs sans la commande.
- **`commitlint` avertit `footer-leading-blank` sur tout message long.** Il prend un paragraphe contenant un
  deux-points pour un footer. C'est un **warning**, il ne bloque pas, et il est revenu sur trois commits du
  27/09. **Cosmétique** ; le remède serait de désactiver la règle ou d'éviter les deux-points en fin de
  message, ce qui n'en vaut pas le prix. **Bloquant, lui : `body-max-line-length`** — une ligne du corps de plus de 100
  caractères refuse le commit ; deux refus le 21/10. Écrire le corps en lignes de 90 au plus.
- **Un motif `.gitignore` qui contient une barre oblique est ancré à la racine du dépôt.** C'est la cause
  du seul vrai incident du 24/09 : `public/borders/` a **cessé de matcher** le jour où le passage en
  monorepo a mis `public/` sous `packages/atlas/`, et les 21 fichiers GPL-3.0 sont partis sur GitHub au
  `git add` suivant. **Le motif ne dit rien quand il cesse de s'appliquer.**
  **Remède appliqué** : `**/public/borders/`, qui matche à n'importe quelle profondeur et survit au
  prochain déplacement. **Règle générale** : dans ce dépôt, un motif d'ignore s'écrit avec `**/` sauf
  raison explicite, parce que l'arborescence bougera encore.
  **Et la leçon de procédure, qui vaut plus que la règle** : l'audit « rien d'interdit ne part » avait
  été fait _avant_ le déplacement et jamais rejoué après. Un audit d'ignore se refait **après** tout
  déplacement de dossier, pas avant.
  Résolu : historique réécrit, dépôt supprimé et recréé, et la CI **assère** désormais l'absence de
  `dist/borders`.
- **A push while the CI deploys cancels that deploy** (2026-11-17): a newer push to `main` cancels the run in progress
  (the run of `c27432e9` ended « cancelled » when `79de18d5` was pushed), so what the dev waits to see online is delayed
  by a whole run, about a quarter of an hour. **Remedy**: `gh run list -L 2` before pushing; while a run deploys, commit
  and wait. **Severity: à savoir.**
- **The built site carries the Cartographer's year files, ~47 MB** (2026-12-09, CMS-676): the export is cut a file a
  year (`content/register.json`, `sources.json`, `spans.json`, `years/<year>.json` — the largest 15.6 MB), which only the
  Cartographer and the scripts read; the atlas reads its own `content/atlas.json` (0.7 MB). The two apps share a public
  folder, so the atlas's build copies them all into the site. **Remedy**: keep them out of the atlas's build, or serve
  only what the Sources pages need once they are generated — ATLAS-678. **Severity: à savoir.**
- **The atlas loads its Vite config with the `runner` loader, deprecated since Vite 8.4** (2026-12-09): `dev`, `build`
  and `preview` pass `--configLoader runner` (since `d704875e`, 2026-11-08, when the build began to place the names), and
  Vite 8.4 warns that it goes in Vite 9. **Why it is there**: the config's build plugins import `core`'s sources, whose
  relative imports carry no extension; `bundle` and `native` hand them to Node, which refuses them
  (`ERR_MODULE_NOT_FOUND … core/src/geo/tileGrid`, both tried on 2026-12-09); `runner` resolves them through Vite.
  **Remedy, before Vite 9**: run Vite under `tsx` (as `bake:year` runs) with `native`, or write `.ts` extensions in
  `core`'s relative imports (`allowImportingTsExtensions`). **Severity: cosmétique** — one line of warning at each start.

- **Le shell du Mac lance Python 3.9, qui refuse `X | None` en annotation exécutée** (`list[int]` passe) (10/12) : l'ancien `cadre.py`
  portait `dict | None` et aurait planté dès son premier lancement. **Remède** : `Optional[...]` ou rien, jamais l'union par barre ;
  les scripts de la recherche se lancent par `outils/py` (Python du disque, numpy, pillow, shapely, pyproj). **Sévérité : à savoir.**
- **`outils/py` met ses bibliothèques sur `sys.path`, pas dans l'environnement** (10/12) : un `subprocess` lancé avec `sys.executable`
  ne les voit pas et échoue sur `import numpy`. **Remède** : un script qui en lance un autre appelle `outils/py` lui-même
  (`projeter.py`). Et le disque exFAT écrit un double `._<nom>` à côté de chaque fichier : un nettoyage doit les effacer aussi
  (`espace_travail.py` le fait). **Sévérité : à savoir.**

- **`region_gate.py` reads the oracle's index with `immutable=1`, which ignores the WAL journal** (2026-12-10): a book indexed by the last
  `index build` stays « ORACLE NOT INDEXED » while its rows are still in `oracle.sqlite-wal`. **Remedy now**: `sqlite3
  /Volumes/Acer/atlas-historien/oracle/data/oracle.sqlite "PRAGMA wal_checkpoint(PASSIVE)"`, then the gate again (it opens). **To do**: read with
  `mode=ro` (it worked on 10/12 on exFAT) or checkpoint in `index build`. **Severity: gênant** (a false refusal that looks like a missing step).
- **The oracle's MCP tool `recall` fails in research agents (« fetch failed ») while the command line answers** (2026-12-10, four agents out
  of six; `search` works): not the disk, not Ollama (the CLI's `recall` answers at once). `keep_alive: '24h'` was added to the embedder on Acer
  (`oracle/src/embed/embedder.ts`); it did not cure the agents. **Remedy now**: give the agents the command line
  (`node /Volumes/Acer/atlas-historien/oracle/src/cli.ts recall|search … --work <folder>`, Node 24) — the same index, not a degraded
  mode. **To find**: why the MCP server spawned per agent cannot reach Ollama on 11435. **Severity: gênant** (each failure stopped a lot).
- **`montrer_peninsule.py` is written for Iberia alone and has no test file** (2026-12-10): the five states, their Wikidata ids and the Spanish
  land are in the file; `projeter.py` calls it for the confrontation. **Remedy**: generalise it from the plan's registry (states, colours, QIDs) before the
  France, and give it a `.test.py` (the rule of 2026-12-10). **Severity: à savoir** (a France confrontation cannot be run until then).
- **`caler_grille.py` fails without saying so on a plate whose graticule is hair-thin under the tints** (2026-12-10, Poole plate 7): it
  returns a calibration with a 250–1400 km error that the script *does* print, but its lines are other strokes (coasts, rivers). **Remedy**: the error in km is the
  verdict — never accept a calibration without reading it; `caler_conique.py` for a conic graticule, `caler_grille.py` for a clean one. **Severity: à savoir.**
- **A PIL `ImageDraw.floodfill` on an `L` picture filled nothing, with no error** (Pillow 11.3, 2026-12-10): replaced by a fill by runs of free pixels
  (`extraire_contour.fill_inside`). **Cause found on 2026-12-11** (the historian, `1400/empire-coherence/travail/scripts/contour_hrr.py`): a picture made by
  `Image.fromarray(...)` shares the array's read-only buffer, and `floodfill` writes nothing into it; `Image.fromarray(...).copy()` fills
  (2.98 million pixels, same call). **Remedy**: copy before filling; never trust a fill without a test that asserts the filled pixel.
  **Severity: cosmétique** (found by a test).

- **The oracle stopped by itself, its Qdrant disk image unmounted** (2026-12-11, about 0 h 58): `prepare.py` said « ORACLE HORS SERVICE —
  Qdrant ne répond pas (port 6333, HTTP 0) »; no `qdrant` process, `/Volumes/oracle-qdrant` gone, Acer still mounted. **Remedy now**:
  `node /Volumes/Acer/atlas-historien/oracle/src/cli.ts start` (Node 24) remounts the image and starts Qdrant (green, 1 565 876 points, nothing
  lost); then `oracle_status.py` exits 0. **To find**: why the image unmounted (sleep of the disk? a `hdiutil` eject?). **Severity: gênant** (every
  research stops until it is restarted, by the rule « no oracle, no research »).

- **`saisie_liens.py` of the Empire's review would tie a king's title to the Empire** (2026-12-11, the historian 33, on a copy): for Vénissieux, whose sheet sits on
  title 1813 (« Charles VI — royaume de France », a sovereign), it planned a link 1813 → Empire 1950 and unticked 1813 « souverain » — France under the
  Empire. The sheet is wrong (the Dauphiné, under the dauphin), never the link. **Remedy**: the copy in `1400/empire-marches-ouest/travail/scripts/`
  refuses any vassal whose territory is a `kingdom` or an `empire` (f5's remark); `1400/empire-coherence/travail/scripts/saisie_liens.py` is not changed
  (f5 does not use it any more). **Severity: gênant** if ever run on a sheet of a sovereign title.
- **Wikipedia answers 429 to `wiki_bibliographie.py` at one page a second, and the failed pages are logged « nothing — page non lue »** (2026-12-11): the
  copy in `empire-marches-ouest` waits four seconds, and 24 of 36 attempts still failed. **Remedy**: slower still (one page every ten seconds) or the
  `User-Agent` of a contact address; the attempts of a failed page are not real searches. **Severity: à savoir.**
- **The oracle's `embed` log ends in « fetch failed » after 3 961 of 3 961 passages** (2026-12-11, after `index build` of 7 books): not checked whether the
  last batch reached Qdrant. **Remedy**: at the next `cli.ts start`, count `points_count` against the passages (`catalog`/`index` totals).
  **Severity: à savoir.**

- **`audit_lot.py` checks nothing on a lot of links and still says PASS** (2026-12-12, the historian f5): it reads `places`; a report that keeps its
  data under `links` (the deduced links read, `lot_liens_seuls.py`) gives « checkedCount 0 » and PASS. The auditors checked the quotes with their own
  script. **Remedy**: read `links` (each link's witnesses and chain) in `audit_lot.py`. **Severity: gênant** (a PASS that verified nothing).
  **Since 2026-12-16 (REPO-733) a report in which nothing was checked is REJECT `nothing_checked`**, naming the lists it did not
  read — no more PASS on 0 — and `peoples` and `limits` are read (the lots of India 500 had passed on 0). Still unread, so
  refused: `links` (1200) and the formats of 1100 before 2026-11-23. The book readers' `findings` (500 `noms-peuples`, on
  which `peuples.tsv` rests) are read since the same evening, their format now written in `agents/book-reader.md`. **Severity now: à savoir** (a refusal that says why, never a false PASS).

- **`build_saisie.py` failed on a town new to the year** (2026-12-13, closed the same night): `lot['sheet']` with no sheet ;
  now `lot.get('sheet')` (f5), and a5 added the lookup by QID and year.

- **archive.org's page numbers can be wrong by one through a whole book** (2026-12-16, `pages_livre.py`): Thakur 1967's
  leaf printed « WARS AND CONQUESTS 117 » is 118 in its `_page_numbers.json`, Raychaudhuri 1953's too. The tool checks
  archive.org against the numbers printed on each leaf and shifts the book when the pages say so (ten votes and twice the
  confirmations); a book whose heads the OCR did not read (Krishna Rao 1936: 23 of 328 leaves) keeps « sans numéro ».
  **Remedy for the latter**: read the number on the page image. **The oracle reads the roman and unnumbered marks since
  the same day** (`oracle/src/archive/pages.ts`, uncommitted in its own repository): restart it and rebuild the index once
  every book is paged. **Severity: à savoir.**

- **`timeout` n'existe pas sur le shell du Mac** (21/12) : une commande préfixée de `timeout 300 …` répond « command not
  found » et ne tourne pas ; derrière un `| grep`, l'échec ne se voit pas — deux contrôles de la passe 11 de Paris 1200 ne
  s'étaient jamais lancés. **Remède** : ne pas l'utiliser (le `timeout` de l'outil Bash suffit), ou `gtimeout` des
  coreutils une fois installés. **Sévérité : gênant** (un contrôle muet qu'on croit passé).

- **Le contrôle des skills au commit appelle `claude` et `uv`** (22/12, REPO-787) : `.husky/pre-commit` lance
  `pnpm skills:structure` (`claude plugin validate`, puis `uvx` pour `skills-ref`) et `pnpm skills:test` (`uv run`, Python 3.9)
  dès qu'un fichier de `.claude/skills/` est indexé. Un commit fait depuis un outil dont le `PATH` n'a ni `claude` ni `uv`
  (WebStorm lancé avant) est refusé. **Remède** : `~/.local/bin` (uv) et le `claude` du shell dans le `PATH` de l'outil, ou commiter
  du terminal. Les 63 tests Python prennent environ 60 s, un `uv run` par fichier. **Sévérité : à savoir.**
- **Dependabot lit `.claude/skills/requirements.txt` depuis le 22/12** : 90 alertes sur `main` (29 avant), et sa PR #35 (pillow
  13). Ces versions sont celles du Python du disque d'Acer (`outils/python`) : monter l'un sans l'autre fait tourner les tests
  sur d'autres bibliothèques que la recherche. **Remède** : `/repo-version-manager`, le disque monté du même geste.
  **Sévérité : à savoir.**

- **Le disque Acer se démonte seul, et l'oracle tombe avec lui** (28/12, trois fois en une nuit) : le disque reste visible
  (`diskutil list` : disk4s3) mais n'est plus monté, l'image de Qdrant aussi, et Qdrant reste en vie, bloqué, sans rien
  écrire. Cause probable : `pmset disksleep 10`, la veille des disques après dix minutes sans accès ; les trois chutes ont
  suivi une pause du disque. **Remède immédiat** : `diskutil mount disk4s3`, tuer le Qdrant bloqué (il ne part pas par
  `cli.ts stop`), puis `cli.ts start`. **Remède de la nuit** : `caffeinate -m -t 43200` (sans mot de passe). **Le vrai
  remède**, au dev (mot de passe) : `sudo pmset -a disksleep 0`. Si ça revient malgré lui : le câble ou le port.
  **Sévérité : bloquant** (plus de disque, plus d'oracle).
  **Autre forme, le 28/12 après-midi, deux fois en deux heures** : Acer reste monté, mais l'image `/Volumes/oracle-qdrant` se
  détache seule ; Qdrant garde son port, ne répond plus (`readyz` 000) et monte à environ 500 % du processeur. `cli.ts stop` ne
  l'arrête pas en 20 s : `kill -9`, puis `cli.ts start`. Cause pas trouvée. **Sévérité : gênant** (le processeur
  pris pendant des heures, sans un message).
- **Gallica bannit l'adresse du dev si on ouvre ses adresses de recherche depuis Chrome** (28/12) : deux adresses
  `services/engine/search/sru?…` ouvertes par l'automate de Chrome ont déclenché Cloudflare (« Sorry, you have been
  blocked »), et son adresse IP a été bannie pour des heures, iPhone compris sur la même box. Seule une recherche tapée dans
  la boîte est passée. **La règle** : aucune page de recherche de Gallica ouverte par moi, ni script ni navigateur ; le dev
  y cherche lui-même. **Sévérité : gênant** (il perd Gallica pour la soirée).

- **Le crochet de rôle change le rôle d'une session quand un message d'une autre session cite la commande de début de
  session** (30/12, vu par l'historien, pas corrigé) : `session-role.mjs` (`roleFromPrompt`, `role-state.mjs`) lit tout le
  message reçu, y compris celui qu'une autre session envoie ; mon message citait la commande avec le rôle du codeur, et
  la session de l'historien est passée « codeur », ce qui levait sa garde sur `packages/`. Il a remis son rôle à la main.
  **Remède proposé** : ignorer un message venu d'une autre session (il contient « cross-session-message »). **Pas appliqué
  sans le dev** : un crochet de garde ne se change pas sur la demande d'une autre session. D'ici là, ne citer ni la
  commande ni un nom de rôle dans un message entre sessions. **Sévérité : gênant.**
- **Un agent lancé par `claude -p` depuis le dépôt hérite de l'agent par défaut du projet et du crochet de début de
  session** (30/12, corrigé, `3392a593`) : une case de l'organigramme n8n commençait par une session de travail du codeur,
  et l'une d'elles a redessiné et commité au lieu de faire sa synthèse. **Remède appliqué** (`flow.py`, `agent_command`) :
  l'agent tourne sous son propre agent, déclaré dans la commande, et ne lit que les réglages de l'utilisateur et du
  projet. **Si une session inconnue apparaît dans `ListAgents` pendant un passage** : c'est une case. **Sévérité : à savoir.**

