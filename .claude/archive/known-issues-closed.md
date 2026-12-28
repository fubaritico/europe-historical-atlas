# Known issues — closed

### Fermée le 2026-12-25 : la base vidée

- **Aucune bannière sur une province** (28/12, CORE-812) : le rang « province » n'a pas de score (`core/data/ranks.ts`), donc `bannerHover` refuse, un avertissement par territoire en console ; 65 provinces en 200.
  **Remède** : le score, à donner par le dev. **Sévérité : gênant.** **Fermé le 28/12** : le dev donne 4, le score et la bannière du duché.
- **Presque aucune fiche de ville n'a de territoire** (22/12, CMS-784 ; mesuré le 25/12 au soir) : 1 166 sur 13 762, toutes de 1400. L'ancien rattachement de 1100 à 1300
  est perdu : le dev a vidé `packages/cms/.backups` le 25/12. Les fichiers publiés de 1100 à 1300 n'avaient déjà plus de chaîne, donc l'export n'y perd rien.
  **Sévérité : à savoir** — les villes ne servent plus à tracer (sa conclusion du 25/12).

- **Laissé ouvert par la revue du 16/11 au soir** (ma décision, tout faible) : (1) changer le titre « Tenue par » pendant
  les millisecondes d'un enregistrement de la chaîne afficherait l'erreur sous la case du nouveau titre — rien d'écrit de
  travers dans la base ; (2) la région annoncée aux lecteurs d'écran de la chaîne est plus large que ses messages, et l'aide
  de la case « Souverain » n'est pas reliée à elle (outil local, courtoisie) ; (3) `refusalOf` est rangé dans
  `saveHierarchyLink.ts` alors qu'il lit tout refus de Payload. **Sévérité : cosmétique.**
  **Clos le 22/12** : le champ « Tenue par » (titre), la chaîne saisie sur la fiche et `saveHierarchyLink.ts` sont partis
  avec CMS-778 et CMS-784.

- **Un titre ou un maillon en double est refusé par un crochet, pas par la base** (`collections/refuseDuplicateClaim.ts`,
  15/11) : un index unique de SQLite tient deux fins vides pour différentes, et c'est le cas de presque tous les titres
  de 1100. Le refus n'est **pas atomique** : deux créations envoyées en même temps (des appels MCP en parallèle)
  passent toutes deux la recherche. **Remède si ça mord** : un index sur des expressions (`coalesce` des fins), migration
  écrite à la main — ou des saisies en série. **Contrôle** : la requête de doublons en lecture seule après chaque passe
  de l'historien. **Sévérité : à savoir.**
  **Clos le 22/12** (CMS-784) : les titres et les maillons n'existent plus ; ce qui en reste pour les éléments « sous
  l'autorité de » est une entrée neuve de `rules/known-issues/cms.md`.

- **`verify_batch.py` fails on an `events` operation** (2026-12-13, f5, the Sirmium event n° 13): it re-reads every id with
  `deleted_at is null`, and the table `events` has no such column — « no such column: deleted_at ». The writes were right
  (checked by hand). **Remedy**: skip the bin clause for collections without a bin. **Severity: gênant** (a check that cannot
  pass on events).
  **Closed 2026-12-15** (the coder): a table without a bin is read for the record alone; « trashed » on one is a defect;
  `verify_batch.test.py` (12 tests) added.

- **`meta.path` written relative by one session, absolute by the other** (2026-12-13, a5 saw it): `cms:batch` finds a source by
  equality, so each session would create the other's sources again. 12 sources of f5 rewritten absolute the same night (0 left).
  **Remedy**: `cms:batch` compares both forms (said to the coder) ; until then, always the absolute path
  `/Volumes/Acer/atlas-historien/atlas et livres/livres/<folder>`. **Severity: gênant.**
  **Closed 2026-12-15** (the coder, the dev remote): `cms:batch` refuses a source whose `meta.path` — in its data, its `match` or a
  `where` — is neither absolute nor a link (`batch/batchFile.metaPathFault`); never completed, the CMS does not know where the disk is.

- **`ajouter_commons.py` leaves an empty file in the cartothèque on a Commons 429** (2026-12-14, a5 and f5): it opens the file before the
  download; upload.wikimedia.org then refused full-resolution downloads even at one map every 30 s (« use the thumbnails »). 7 empty files
  removed by hand (`vider-tmp`), `verifier` back to 0 errors. **Remedy**: download into a temporary file, put it in place only once full and
  readable by PIL; fall back to the 3 840 px thumbnail on a 429. **Severity: gênant** (a broken map the verifier counts as an error).
  **Closed 2026-12-15** (the coder): the bytes are written to `.part` once all arrived, then moved in place; an empty file left
  behind is fetched again. **Left to the dev**: the 3 840 px thumbnail on a 429 (a lesser map filed in the original's place).

- **The site answered 502 on every path — the CSP header was ~190 KB** (2026-12-13 20 h 38 → 2026-12-14 ~1 h 45, closed by `09c00389`):
  `packages/site/deploy/assemble.ts` put every page's inline-script hashes in one header on `/*`; with the Sources pages (ATLAS-678)
  ~3 500 of them. The deploy said « ready », Netlify's edge answered 502, even on a deploy's own URL. Found by Netlify's assistant, not by
  me (I first blamed Netlify). **Fixed**: a `<meta>` policy per HTML file, the header small and fixed, the assembly stops past 8 KB.
  **Lesson**: when a deploy is ready and every path fails, look at what our build puts in the response headers first.

- **Closed 2026-12-13** (`bd340670`, ATLAS-678; found and fixed the same day, never a slice entry) — **a lint that reads
  generated types must generate them itself**: the site's Sources routes import React Router's types (`./+types/…`, in the
  git-ignored `.react-router/`). `type-check` ran `react-router typegen`, `lint` did not; locally the folder was there, so
  the lint was green, while the CI's lint job, alone on a fresh runner, met 146 unresolved types — red on three pushes
  (11 to 13/12), the site not deployed. Reproduced by setting `.react-router/` aside; `"lint": "react-router typegen &&
  eslint ."`. **The rule**: a package whose lint is typed reads only what its own script produces or what git holds — test
  it with the generated folders set aside.

- **Closed 2026-12-02** (since 2026-11-09 `.husky/pre-commit` runs `turbo test --concurrency=1`, one package at a time,
  as the CI — ATLAS-399; archived by the prompt audit of 2026-12-02) — from `rules/known-issues/tooling.md`, the REPO-260
  entry:
- **Revenu le 29/10 au contrôle avant commit** (`.husky/pre-commit` lance `pnpm run test`, les cinq suites ensemble) : des
  tests du Cartographe au-delà de 5 s, verts seuls ; le même commit relancé une fois est passé (Turbo rejoue de son cache les
  paquets déjà verts). Relancer **une** fois, jamais `--no-verify`.

- **Closed 2026-11-24** (measured, read-only, by `files/spikes/year-overlaps/measure.ts` on the dev's working copy of
  `years/1200/`: 112 polities, 66 pieces covered twice, every one under 1 % of the smaller polity, the largest 916 km²
  between the Qara Khitai and the Kimek Khanate; Mann over Alba 7 km² — border slivers, no epoch laid over another) —
  from `rules/known-issues/data.md`:
- **`years/1200/` superposes polities of several years** (seen by the dev on 2026-11-08 in the Cartographer: Kingdom of
  Mann, Kingdom of Alba, Old Kingdom of Norway over one another), though he believed it cleaned to one date. Published
  as it is the same evening. **Remedy**: the script that keeps only the polities of a year — ask the main instance where it
  is and how it was run (`files/spikes/cliopatria-import/`?), run it at 1200, publish the result. First step of the next
  session. **Severity: gênant** — the retouch of 1200 is blocked until it is done.

- **Closed 2026-11-15** (no push since CMS-276, `f49efbb`: a schema change goes through a migration before the server starts) — from `rules/known-issues/cms.md`:
- **Un ajout de champ pur peut figer le serveur, sans question dans le terminal** (03/11, `49a623d`) : une collection
  ajoutée au plugin MCP a ajouté une colonne à la table des clés. Le push l'a créée (`importance_reasons_find`), puis a
  échoué sur `CREATE INDEX payload_preferences_rels_order_idx` — *already exists* ; l'initialisation de Payload est restée
  en échec, chaque requête attendait derrière (admin, API, `/api/mcp` : 20 à 90 s). Une première relance du dev a
  redonné l'erreur. **Mesuré ensuite sur une copie identique de la base** (`pushSchema` sans `apply`) : plus aucune
  instruction en attente ; relancé à 13:21, le serveur répond (admin 200, MCP 401 sans clé en 7 ms). **Reproduit le 13/11
  à coup sûr, dans un seul processus** (CMS-433, une collection ajoutée, sur une copie de sa base) : le premier démarrage
  pousse, le **deuxième** échoue sur `CREATE INDEX payload_locked_documents_rels_order_idx` — *already exists* —, le
  troisième et les suivants passent ; mêmes comptes dans dix tables, `integrity_check` ok. L'hypothèse de deux pushes
  concurrents est donc **fausse** : c'est le push de Drizzle qui recrée une table (une colonne de relation ajoutée) et
  bute sur son propre index. **Le 14/11, sur une copie de sa base d'aujourd'hui** (CMS-433 entier : une collection et une
  relation ajoutée aux lignes) : **quatre démarrages** — le 2ᵉ bute sur `place_periods_testimonies_order_idx`, le 3ᵉ sur
  `payload_locked_documents_rels_order_idx`, le 4ᵉ passe ; une table refaite par démarrage, mêmes comptes, `integrity_check`
  ok. **Remède** : après un changement de schéma qui ajoute une collection ou une relation, le lui dire avant : relancer
  tant que l'admin répond 500 ou que le terminal montre *already exists* — le nombre mesuré d'abord sur une copie, jamais
  sur sa base. Durable : les migrations, CMS-276. **Sévérité : gênant.**

- **Closed 2026-11-15** (CMS-276, `f49efbb`, his base adopted at his relaunch) — from `rules/known-issues/cms.md`:
- **En mode push, un changement de schéma pose une question dans le terminal, et tout le serveur attend** — CMS-276
  (25/10, mesuré). En développement, l'adaptateur SQLite pousse le schéma à la connexion (`db-sqlite/src/connect.ts`
  l. 60–67, Payload 3.92.0 dans `opensrc/`). Une colonne retirée et une autre ajoutée dans la même table : Drizzle ne
  sait pas si c'est un renommage et **demande** (`drizzle/src/utilities/pushDevSchema.ts` l. 47) ; un avertissement de
  perte de données répondu « non » **arrête le serveur** (`process.exit(0)`). Payload ne se connecte qu'à la première
  requête : la question tombe au milieu d'un clic, chaque requête attend derrière (2 min mesurées, puis plus rien). Sa
  base a été supprimée le 25/10, avec son accord (elle ne tenait que son compte). **Remède en place, le 15/11** : les
  migrations (`push: false`, `src/migrate/`, `packages/cms/README.md` « The schema changes by migrations ») — `pnpm
  dev:cms` copie la base puis applique les migrations avant que Next démarre ; sa base, bâtie par le push, est adoptée à
  la première relance une fois prouvée identique aux collections (mesuré sur une copie : 0 écart, 2 s). **L'entrée part
  aux archives quand il aura relancé son serveur avec.** **Reste un piège, celui de `migrate:create`** : un renommage de
  table ou de colonne y pose la même question — une telle migration s'écrit à la main, prouvée par
  `migrateBase.test.ts`. **Sévérité : à savoir.**

Entries closed and moved out of `known-issues.md`. Kept for the lessons they carry.

- **Les années enregistrées en local ne sont jamais commitées, et `years/index.json` est en `skip-worktree`
  sur la machine du dev — clos le 16/10** (1100 publié, `skip-worktree` levé ; archivé le 21/10). Sa décision, 12/10 : *« ils sont pour nous pour travailler »* — retrouver ses
  tracés, déboguer les outils, maîtriser le format. Les dossiers `packages/atlas/public/years/<année>/` sont
  dans `.gitignore`. Le manifeste, lui, est **suivi** (commité avec `"years": []`, l'atlas en ligne le lit) et
  une sauvegarde y ajoute l'année : d'où `git update-index --skip-worktree packages/atlas/public/years/index.json`,
  pour que git ignore cette modification locale. **Trois conséquences** : (1) `git status` ne montre plus ce
  fichier, même modifié — `git ls-files -v` l'affiche avec un `S` ; (2) **en local, l'atlas lit l'année
  dessinée** pour 1100 au lieu du payload GPL, puisque le manifeste local la liste — voulu, c'est ce qui
  permet de vérifier le format ; (3) le jour où une année doit vraiment être publiée, il faut d'abord
  `git update-index --no-skip-worktree` sur ce fichier, sinon il ne partira pas. Réglage **par clone** :
  une autre machine ne l'a pas. **Sévérité : à savoir.**
- **Le contour de l'étendue et les frontières dérivées coûtaient des secondes sur la Norvège — réglé le 17/10** (CARTO-240).
  Ses 16 235 points (fjords, Islande, Groenland) faisaient marcher chaque test « ce point est-il dans ce pays ? » sur
  tous ses sommets : 4,6 s pour l'étendue, 4,8 s pour les frontières, à chaque geste. Remède : `indexRings` /
  `pointInIndexedRings` (`core/geo/pointInRing.ts`), les arêtes rangées par bandes de latitude, construit une fois par
  calcul — **55 ms et 118 ms**, sortie identique à l'octet sur les 137 pays (vérifié contre l'ancien code). L'index
  spatial que cette entrée annonçait le 15/10 est celui-là. **À surveiller** : le seul calcul encore en `n` par
  geste est la sérialisation du brouillon (~20 ms). **Fermé le 17/10** : testé par le dev (« Bravo, félicitations, c'est parfait »), commit `218910a`.
- **Les fleuves sont vérifiés contre la boîte du relief dans les deux applications — fermé le 12/10.**
  Le Cartographe depuis le 11/10 (`loadVectorLayers`), l'atlas depuis le 12/10 (`settleRivers`, quand
  le second des deux arrive) : des fleuves recadrés autrement sont refusés en `semantic`, la carte vient
  sans eux et le dit — la réponse déjà prise pour le masque.
- ~~**`CLAUDE.md` dit « No React, no monorepo, no design system »**~~ — **CORRIGÉ 2026-10-01** (`7f75624`),
  au moment où React est entré dans le dépôt. `rules/architecture.md` et `rules/troubleshooting.md` ont été
  corrigés dans le même commit : le premier affirmait encore « No Turbo and no Lerna », le second disait
  « Plain three.js (no React/R3F) » **une section au-dessus** de l'édition Turbo qui venait d'y être faite.
  **La leçon de procédure** : la revue a trouvé que `CLAUDE.md` et `architecture.md` affirmaient que `core`
  est interdit de React **par ESLint** alors que la garde ne connaissait que `three`. Écrire la doc avant la
  garde produit la pire des deux situations — **une promesse qu'aucun outil ne tient.** Ne jamais décrire une
  garde au présent avant de l'avoir cassée exprès.
- ~~**Deux défauts de `@fubaritico/react@0.2.0`**~~ — **TRAITÉS le 09/10**, par la `0.2.1` et un réglage.
  1. **Les imports sans `.js` : corrigés côté DS** (`0.2.1`, 636 chemins complétés, et leur build charge
     désormais les 33 points d'entrée sous Node). Le contournement `server.deps.inline` est retiré, et
     `Button` se charge sous Node pur.
  2. **Le registre GitHub perd `peerDependenciesMeta`**, et c'est une limite du registre, confirmée par
     le DS : republier n'y peut rien. **Remède chez nous : `autoInstallPeers: false` dans
     `pnpm-workspace.yaml`** — pas dans `.npmrc`, qui est ignoré par git et n'atteindrait pas la CI.
     Next et React Router sont sortis du lockfile.
  **Ce que ce réglage a coûté, et c'est le piège à retenir** : deux peers que pnpm installait tout seul
  ont disparu du lockfile avec eux — `@testing-library/dom` (exigé par `@testing-library/react`) et
  `@types/node` (exigé par le chargeur de config de commitlint). **En local rien ne cassait**, ils
  restaient sur le disque ; une install neuve en CI aurait fait tomber tous les tests de composants.
  Déclarés explicitement, au catalogue. **Tout peer exigé doit désormais être déclaré par le paquet qui
  en a besoin** — un nouvel avertissement « missing peer » à l'install est à traiter, pas à ignorer.
  **Plus tard, côté DS** : les adaptateurs Next et React Router sortiront de `@fubaritico/react`, ou les
  paquets passeront sur npmjs. **Sévérité : à savoir.**
- ~~**Zustand détecte un changement par identité de référence, et notre document est muté en place.**~~ —
  **FERMÉ 2026-10-05** par `packages/cartographer/src/state/editionSlice.ts`, et l'entrée ne connaissait que
  **la moitié** du problème. La moitié écrite : le document est muté en place (`yearDocument.ts`, « Mutable on
  purpose »), donc après une édition l'objet a la même référence et un sélecteur `s => s.document` ne voit
  rien. Remède, le compteur de version — en place, incrémenté par **chaque** action.
  **La moitié qui manquait, et elle casse dans l'autre sens** : le côté lecture de `History` est fait de
  **getters sur une cellule mutable**, et `rows`/`markers` appellent `.map()` à chaque lecture — donc un
  tableau **neuf** à chaque fois. Un sélecteur dessus fait que `getSnapshot` rend une valeur neuve à chaque
  rendu, ce que React refuse ; `useShallow` ne sauve pas, les rangs étant eux aussi des objets neufs. Et
  `History` lui-même est une référence **stable**, donc un sélecteur dessus ne se déclenche jamais.
  **Les deux moitiés échouent** : d'où l'instantané plat pris à chaque action, la ligne vivant dans la
  fermeture de la fabrique et non dans l'état.
  **Le piège dans le piège, à ne pas re-découvrir** : `Object.assign` et le spread **évaluent les getters et
  en copient la valeur**. Donc mettre des getters dans l'état *marche par accident*, et le sabotage qui le
  fait ne casse **aucun test** — l'aplatissement se fait en aval de `snapshot`. Ce qui fait tomber la garde
  (9 tests) est un `publish` qui n'incrémente que le compteur sans relire la ligne.
- ~~**`4d-3` est à moitié livré : où vivent les assets partagés ?**~~ — **FERMÉ 2026-10-07**, et l'entrée
  contenait une **affirmation fausse qu'il faut avoir lue une fois** : elle disqualifiait le `publicDir`
  partagé au motif qu'il « publierait du GPL ». **Faux**, et `completed.md` portait déjà la correction du
  05/10 sans que cette entrée soit reprise : les 21 payloads sont **gitignorés**, donc ils n'atteignent
  jamais le checkout de la CI et aucun build CI ne peut les copier. Ce que le raccourci fait réellement,
  c'est **étendre une surface que la garde ne couvrait pas** — et le remède tient en une ligne.
  **La leçon de procédure, qui vaut plus que le fait** : une entrée de `known-issues.md` qui a été
  corrigée ailleurs est pire qu'une entrée absente, parce que ce fichier est relu à chaque session et
  qu'elle fait re-trancher une décision déjà prise. Quand une correction atterrit dans `completed.md`,
  **rouvrir l'entrée correspondante dans le même pas.**
  **Ce qui est en place** : `publicDir: '../atlas/public'` dans `packages/cartographer/vite.config.ts` —
  zéro octet dupliqué, Vite servant ce dossier en dev et le recopiant dans `dist` au build ; et la garde
  GPL de `build.yml` **élargie à `packages/*/dist`** plutôt qu'au seul atlas. Prouvée en la faisant tirer :
  localement, où les fichiers GPL existent, elle trouve **les deux** `dist/borders`.
  **Mesuré** : Cartographe 219,65 → **240,74 ko / 76,30 ko gzip** (+7,67 ko pour tout le fond), et son
  chunk worker sort à **13 490 o avec le même hash que celui de l'atlas** — donc littéralement le même
  code, toujours sans three.js.
- ~~**`RENDER_FRAME` déclare les métadonnées du DEM à la main**~~ — **FERMÉ 2026-10-07 (ARCH-102)**, au
  déclencheur nommé, qui était `4d-3`. L'application prend désormais la taille de la grille et la bbox du
  `.json` du DEM, par le lecteur qui le parse déjà : `frameFromHeightmap(dem.meta)` dans
  `backdropSource.ts` — trois champs, aucun littéral.
  **La question de `node:fs` ne s'est jamais posée**, et c'est le point à retenir : l'entrée disait qu'il
  faudrait lire le fichier depuis le disque, donc `@types/node` dans un paquet navigateur, donc rompre le
  contrat de la scission. **Faux cadrage.** Le fichier est déjà lu — par `fetch`, au démarrage, par le
  port. Il n'y avait rien à ouvrir, seulement à ne pas re-déclarer ce que le port rapportait.
  **Le littéral survit comme fixture de test** (`view/testFrame.ts`, `TEST_BACKDROP_FRAME`) : six suites
  ont besoin du *vrai* repère pour que leurs assertions de projection veuillent dire quelque chose, et
  les laisser le redéclarer est ce qu'ARCH-102 avait corrigé en premier. **Un test interdit à la
  production de l'importer** — `backdropSource.test.ts`, par `import.meta.glob` sur les sources, avec un
  second test qui vérifie que le glob voit bien les modules (sinon la garde passerait à vide, défaut de
  tous les tests qui parcourent un arbre).
  **Et `boundsMatch` est branché**, enfin : `boundsDisagreement` refuse un masque qui ne couvre pas le
  même sol que le relief, en `semantic`, avant toute cuisson. C'était le remède écrit depuis le 17/09 et
  jamais appelé.
- ~~**`favicon.svg` existe en deux exemplaires**~~ — **FERMÉ 2026-10-07**, et par l'inverse exact de
  l'argument qui l'avait justifié. L'entrée disait : *« Vite ne sert qu'un seul `publicDir` par paquet, et
  celui de l'atlas porte aussi le DEM — pointer le Cartographe dessus lui ferait servir les assets de
  l'atlas »*. Le raisonnement était juste et **la conclusion est devenue fausse le jour où le Cartographe
  a eu besoin de ces assets-là** : `4d-3` lui demande précisément le DEM, le masque et les fleuves, donc
  ce qui était un couplage à éviter est devenu le câblage voulu. Un seul `publicDir`, donc un seul favicon,
  et la copie du 05/10 est supprimée.
  **La leçon, qui se répète dans ce fichier** : un arbitrage est daté par ses contraintes, pas par sa
  qualité. Celui-ci a tenu deux jours et il était bon les deux jours.
  **Le piège qui reste vrai, lui, et qui n'a rien à voir** : **Vite ne retire pas les commentaires HTML.**
  Une première version de l'explication, écrite dans `index.html` à la densité habituelle du dépôt,
  faisait passer le fichier servi de 0,35 à **1,12 ko** — 770 octets de raisonnement livrés à chaque
  visiteur. Le raisonnement vit ici, le HTML garde une ligne.
- ~~**Le Cartographe n'a aucune ligne dans la table des frontières ESLint.**~~ — **FERMÉ 2026-10-05** à
  l'étape 4b, et la fermeture a trouvé **une cause plus grosse que le trou**.
  **Un `files` de la config racine est résolu contre le répertoire de la config CHARGÉE, pas contre le
  fichier où il est écrit.** Donc une ligne écrite dans `eslint.config.js` pour
  `packages/cartographer/src/view` matche depuis la racine et **matche rien** depuis le paquet — qui est
  exactement d'où son `lint` tourne. Mesuré à `--print-config`, pas déduit : avec la config racine seule et
  `basePath` = le paquet, la règle est **absente**. C'est la sœur de « flat config n'a aucune cascade », un
  cran plus loin : **une ligne de frontière ne se partage pas avec un paquet qui possède sa config.**
  **Et une config morte est pire que pas de config, parce qu'elle a l'air d'une garde.** La première version
  de cette ligne a été écrite dans la table racine et n'a **rien** attrapé — trouvé en la cassant, pas en la
  relisant.
  **Remède en place** : `eslint.config.js` **exporte** `layerBoundary` et `LAYER` ; le Cartographe compose
  ses propres lignes avec des globs **relatifs au paquet**. Et chacune **recompose l'interdit `three`**,
  parce que `no-restricted-imports` est une règle unique — un bloc paquet-large posé après les lignes de
  répertoire les effacerait en silence, ce qui était **déjà le cas** avant cette correction.
  Prouvé en cassant : `view/` → `state/`, `state/` → `main`, `three` dans `main.ts`, et `three` **dans**
  `view/` — ce dernier étant la preuve que la composition tient. Le lint vert prouve l'autre moitié :
  `view/` lit toujours `core/geo`, dont `resolution.ts` a besoin.
  **Une direction a été relâchée après revue, et la faute est nommable** : ma première ligne interdisait
  aussi `state/` → `view/`, soit **une symétrie là où le principe est une direction**. `view/` est une
  **feuille** d'arithmétique pure, lue d'en haut exactement comme `geo/` et `utils/` le sont par `data/`
  dans `core` ; et `4d` met le viewport **arrêté** dans une slice, que le canevas statique relit. La ligne
  symétrique aurait bloqué le cas voulu, et l'aurait fait découvrir à `4d`. Ce qui tient le pan et le zoom
  **par frame** hors du store est une règle sur *quand* on appelle `set` (`rules/troubleshooting.md`), pas
  un interdit d'import — un interdit bloquerait aussi la valeur commitée.
  **Les cinq couches ont leur ligne** : `view/` et `state/` (4b), `geometry/` (4c), `canvas/` et
  `components/` (4d-1) — la phrase qui disait *« reste `canvas/`, à ajouter quand le répertoire naîtra »*
  était périmée dès le 05/10 au soir.
  **Les chargeurs de la racine ont la leur depuis le 07/10**, et mon arbitrage de deux heures plus tôt
  était faible : j'avais écrit qu'ils s'en passaient « comme les neuf modules de composition de l'atlas ».
  La revue a nommé ce qui rend la comparaison fausse — **l'atlas n'a pas de `boundaries.test.ts`**, et ce
  paquet en a un justement pour qu'une ligne manquante ne redevienne pas silencieuse. Et
  `backdropSource.ts` / `vectorLayers.ts` ne sont pas du câblage : ils portent de la logique et des tests.
  Ligne posée (`forbid: ['state', 'canvas', 'components', 'main']`), prouvée en important le peintre dedans.
  **Et la pose a révélé un défaut du test lui-même, plus grave que le trou.** `components` n'existait pas
  dans la table `LAYER` racine, donc le `group` contenait un `null` et la config devenait **invalide** —
  sur quoi `boundaries.test.ts` a affiché **13 tests “skipped”**, pas un échec. *Une garde qui se tait
  quand elle casse* est exactement la forme contre laquelle elle est écrite. Fermé par un test qui assère
  que la config a chargé et que chaque couche a bien été résolue ; vérifié en remettant une couche inconnue
  dans un `forbid` — quatre tests tombent au lieu de se sauter.
  **Et la preuve manuelle n'est plus la seule** : `packages/cartographer/src/boundaries.test.ts` interroge
  la **résolution** de la config (`calculateConfigForFile`) sur un fichier réel de chaque couche et assère
  les options auxquelles `no-restricted-imports` aboutit. C'est le bon niveau, parce que ce qui s'est cassé
  n'était pas que la règle ne tirait pas — c'était qu'elle **ne s'appliquait pas**, résolue sans aucun
  `patterns`. Vérifié en reproduisant l'état du soir : la ligne `view/` retirée du paquet fait tomber
  **4 tests** là où la gate était verte, et le retour de `LAYER.main` à `'**/main.ts'` en fait tomber un.
  **Deux approches écartées, et pourquoi** : `lintText` sur un chemin virtuel échoue avant la règle
  (*« was not found by the project service »*, le lint typé refusant un fichier hors tsconfig) ; écrire des
  fichiers jetables dans `src/` marcherait et a été refusé, parce qu'un run interrompu les laisserait là et
  le `lint` suivant échouerait sur un fichier que personne n'a écrit.
  **À savoir pour la suite** : `calculateConfigForFile` rend **`undefined`** pour un chemin ignoré, pas un
  objet sans règles. « Aucune config » et « la règle est absente » sont deux faits différents.
- ~~**Le quota Sonar de l'organisation est presque plein, et le Cartographe le fera déborder.**~~ —
  **ARRIVÉ le 2026-10-06**, exactement comme prédit, au push qui a livré l'étape 4 du Cartographe
  (~1 317 lignes de code hors tests). Le message de SonarCloud, mot pour mot : *« **Number of lines
  exceeded** — Your analysis failed because the total number of lines of code in **your organization**
  exceeds your current subscription limit. »*
  **Ce que ça ne fait pas : ça ne bloque rien.** La CI a été écrite pour ce cas le 24/09 et le dit
  elle-même dans `validate.yml` — *« Sonar did not complete. That is an availability problem (quota,
  token, service), not a verdict on the code, so it does not stop the release. »* Le déploiement passe ;
  ce qui est perdu, c'est l'analyse.
  **Le piège de diagnostic, et c'est la partie qui vaut d'être relue.** La page d'onboarding affiche en
  premier un message **visible, plausible et faux comme cause** : *« Automatic analysis… the last attempt
  wasn't successful because this project didn't meet the **compatibility criteria** »* — ce qui ressemble
  à un monorepo pnpm que l'analyse automatique ne sait pas lire. **J'ai affirmé cette cause.** La vraie
  est derrière le bouton *View details*, et c'est le quota. **Deux messages, deux sujets : celui qu'on
  voit d'abord n'est pas celui qui bloque.** Aller chercher *View details* / *Background Tasks* avant de
  conclure.
  **Le levier n'est pas ce projet.** Le message dit *« your organization »* : mesuré le 24/09, les autres
  projets de `fubaritico` consomment **42 666 lignes** des 50 000 du palier gratuit, celui-ci **~7 500**.
  Réduire ce dépôt ne rendrait presque rien.
  **Les trois issues, inchangées** : délier un vieux projet privé de l'organisation (deux clics, et c'est
  là qu'est la place) · **rendre ce dépôt public**, ce qui le sort entièrement du compteur — gratuit et
  illimité pour le public, et c'est déjà la direction annoncée · payer.
  **Et une seconde chose à faire, qui ne rendra aucune ligne** : l'« Automatic analysis » du projet est
  sur **ON**, et SonarCloud demande de la couper avant une analyse par CI (*« Turn off automatic analysis
  before configuring this project for CI-based analysis »*). À faire, mais ne pas en attendre le
  déblocage.
  **Sévérité : à savoir, non bloquant.** La *quality gate* avait été corrigée le 24/09 précisément pour
  qu'un problème de quota ne soit jamais un verdict sur le code.
- **L'historique de l'entrée précédente, gardé parce qu'il porte la mesure d'origine.** Le palier
  gratuit couvre **50 000 lignes de code privé par organisation**. Mesuré le 24/09 : **42 666 lignes**
  consommées par les autres projets de `fubaritico`, **~7 500** par celui-ci une fois les données
  générées exclues — soit **~50 200 au total**, sur le fil.
  **Ce que ça veut dire** : chaque millier de lignes du Cartographe rapproche du mur, et l'échec prend la
  forme d'un `403` au scan, pas d'un message clair.
  **Trois issues, aucune urgente** : délier un vieux projet privé de l'organisation (deux clics, libère
  largement) · rendre ce dépôt public, ce qui le sort entièrement du compteur (gratuit et illimité pour
  le public) · payer. **Sévérité : à savoir, pas bloquant** — la *quality gate* a été corrigée le 24/09
  pour que Sonar ne bloque plus une mise en ligne, un problème de quota n'étant pas un verdict sur le
  code.
- ~~**The activity-log hook writes to a _relative_ path, so a `cd` splits the journal in two.**~~ —
  **FIXED 2026-09-24**, and it had cost more than the one stranded line this entry knew about.
  `~/.claude/hooks/session-log.sh` built its path from the payload's `cwd`, so any session working in a
  subdirectory started a second journal there. **Five** had accumulated, holding **68 actions** between
  them — `files/plans/files/` alone held 62.
  **What it actually cost, measured**: the evening of 2026-09-22 was logged as **99 actions** and is in
  truth **166**. Durations were right (the span's endpoints had been captured either way), the volume of
  work was not. `/timeline` and `/start-session` read these figures, so the project's own record of
  itself was wrong by a third on that span.
  **The fix** walks up from `cwd` to the nearest directory holding `.git` and logs there; outside a git
  repository the old behaviour is kept. The report's title was reading the same wrong variable, so it
  announced `cartographer-design` as the project. Both verified by running the report from the offending
  subdirectory. The strays were merged back, deduplicated (exactly **one** duplicate — the line this
  entry says was merged by hand), and removed; a backup sits at `/tmp/session-log.backup.jsonl`.
  **Residue, cosmetic**: the recovered lines carry paths relative to the _old_ working directory, so the
  "most touched files" list shows `scenarii/s99-holes.md` and `files/plans/cartographer/scenarii/s99-holes.md` as two
  entries for one file. Counts and durations are unaffected. Rewriting those paths would mean editing
  history for a ranking nobody decides anything on — left alone deliberately.
- ~~**Political borders are interrupted where states are small**~~ — **FIXED**, and the recorded cause was
  wrong. It was never about polity size: `separatesRegions` probes **2** DEM cells either side of a ring,
  while `snapToCoast` lets `expandRegionsOverLand` grow every claim by up to **its own value** (5–12).
  Wherever the expansion moved the frontier further than the probe reaches, both samples land in the same
  polity and the stretch is discarded — structural, and guaranteed, not a tuning matter. The real defect
  was having **two sources of truth for one object**: fills from the raster, borders from the rings.
  `extractRegionBorders` derives the line from the raster itself, so it _is_ the boundary of the
  fills — gapless by construction. **The ring path and its `border source` toggle were deleted on
  2026-09-17**, the comparison having been settled on screen. With them went `separatesRegions` and, more
  usefully, the political grid's trip back to the main thread: nothing on this side read it any more, and
  at the 4× raster that copy cost **45 MB a year**.
- ~~**The texture bake is one indivisible synchronous block, and it is where the tab still freezes**~~ —
  **FIXED 2026-09-17** by moving the whole compute into a worker (`src/pipeline/`). The bake was never
  splittable; it had to leave the thread. Two ports rather than one, because **the bake is not political**
  — it is what the relief load, the mask load and the texture tunables trigger, and folding it into a
  political port would have left a second bake behind for the other four callers. Consequence worth
  keeping: **the texture sliders stopped freezing the tab too.**
  The enabling fact was that `composeTerrainRgba` is pure — extracting it out of `scene/` into a
  three-free `pipeline/` layer is what keeps the worker chunk at **12.6 kB with no three.js in it**
  (measured on `pnpm build`; without the split, three ships twice).
  **Still true**: scrubbing centuries _smoothly_ is a separate problem, needing a second transparent
  surface above the relief at the cost of `overlay` and `softLight`, which only exist in the CPU
  compositor. And **4× is no longer ruled out** — it was rejected for blocking 825 ms, which is no longer
  this thread's problem. Not yet tried.
- ~~**`devPanel.ts` has no tests** (it imports lil-gui and would need a DOM)~~ — **WRONG, and fixed
  2026-09-17.** The claim was never checked. lil-gui runs under jsdom; the only thing missing is
  `window.matchMedia`, which is three lines to stub. Two sets of sliders were lost to a file that was
  testable all along.
  What now guards it: **every one of the 117 controls is moved and must trigger at least one callback**,
  against an allow-list of the ones that are deliberately inert because the render loop reads them every
  frame. Verified by breaking a wiring on purpose — the test named `revealStart`, the exact shape of
  both past failures. The subtlety it cost: most controls bind `onFinishChange`, not `onChange`, since a
  rebuild must not run on every drag frame — a test that fires only the first finds the panel inert and
  is itself the thing that is wrong.
  The dispatches are covered too: a border paint redraws, border smoothing re-traces, a change of year
  rebuilds in full, and the sea level rebuilds the coastline and the rhumbs that share it.
  **Still true**: the widths and reveal thresholds are captured when a layer is built, so every river
  tunable needs a rebuild and only the colour has a live setter.
- ~~**`composeTerrainRgba` is long**~~ — **FIXED 2026-09-17**. Split into a row compositor over
  `snowLineDropByRow`, `createShadeSampler`, `seaColorInto` and `writeTerrainPixel`; the declaration half
  of the file moved to `pipeline/terrainOptions.ts`, re-exported so no call site changed.
  **A real defect surfaced in the split**: `createShadeSampler` clamped the indices it read but not the
  interpolation weight, so a position outside the field extrapolated away from it instead of stopping at
  the edge. It looked like a guard and was not. No caller ever passes one, and the fix is bit-identical
  inside the field — `meshSurfaceY` already got this right, which is how the contrast showed.
- ~~**No asset payload is validated, and no failure reaches the user**~~ (SEC-001) — **DONE 2026-09-17**,
  following `files/plans/atlas/07-robustness.md`. All four payloads now go through hand-written readers
  (`data/assetError.ts`) behind one shared helper, as the chapter recommended over a schema library. The
  taxonomy it asked for is real and load-bearing: `transport | schema | consistency | semantic`, carried
  on the error as fields rather than only in a string.
  **What the chapter left open, and how it was settled**: a missing relief is **blocking** — its own
  degraded-mode policy already said "relief missing → there is no map", so the splash stays up and the
  message lands on it. Validation runs **always**, not only in dev, on the chapter's own argument that
  production is when a corrupt asset most deserves a message.
  **Still open from chapter 07**: nothing validates the compass SVG; the contribution tooling (chapter 06) will need the same readers pointed at hand-imported files, which is the case the chapter says
  justifies revisiting the schema-library question.
- **Une tribu n'a pas de remplissage dans le Cartographe, mais l'atlas la remplit encore** (15/10) — **fermé le
  16/10** : l'atlas lit les tribus comme le Cartographe (`exactBordersOf` écarte leurs frontières et rend leurs
  contours, `settleYearBorders` retire leur teinte, `tribeStrokes` les trace en tirets dans leur couleur). Reste
  le rendu par grille du panneau, qui les teint encore (`known-issues-atlas.md`).
- **Le canevas du Cartographe a deux boîtes géographiques et une seule image.** La **bbox de rendu** (celle
  du DEM : W −45 / S 11 / E 78,75 / N 76,84) est ce à quoi la texture cuite est géoréférencée ; la **zone
  éditoriale** déclarée par le document est lon −45…60, lat 20…76. Elles ne coïncident pas. Projeter contre
  l'une en dessinant le fond contre l'autre fait **tout glisser, sans erreur nulle part** — même famille que
  le manifeste dont la bbox n'est vérifiée par personne (entrée ci-dessous).
  **Décidé le 29/09, avant d'écrire une ligne** : le repère du canevas est celui **du fond**, seul
  géoréférencé par construction ; la zone éditoriale est un **cadre dessiné par-dessus**, ce que le glossaire
  dit déjà d'elle (« la planche, nommée au-dessus de son cadre ») et ce que `s12` sépare.
  **Sévérité : bloquant si oublié, réglé si appliqué.** À relire au début de `4b`.
  **Fermé le 18/10** : la zone éditoriale est supprimée (décision du dev, `s12`) — il ne reste qu'une boîte, celle du fond.

- **Deux gênes du Cartographe relevées par le dev le 16/10 au soir, à déboguer** — CARTO-233, CARTO-235 (*« ça fait peur pour l'expérience
  utilisateur »*). (1) **Les outils s'activent trop tard au zoom** : il faut trop se rapprocher avant de pouvoir
  sélectionner ou dessiner (seuil de `s17`, « les outils attendent le zoom ») — l'abaisser. (2) **‹P› et ‹A› ne
  répondent pas sur un pays neuf ou vide** : il faut cliquer l'outil dans la barre. **Le dev donnera le cas exact** ;
  le reproduire avant de toucher au code. **17/10** : (1) seuil passé à 20 km, non commité, le dev le jugera sur un très grand pays. **18/10** : (2) fermé — le dev : *« le P et le A s'activent bien maintenant au raccourci clavier »*, sans code écrit (CARTO-235, Fait). Reste (1). **Sévérité : gênant.**
  **Fermée le 18/10** : (1) commité à 20 km à la demande du dev (`8921dc4`, CARTO-233) ; (2) fermée le 18/10 sans code (CARTO-235).


## Moved from `rules/known-issues/atlas.md`, 2026-10-23 (prompt audit: a fixed entry)

- **The dismiss button's two accessibility defects are fixed** (A11Y-201, A11Y-202, found 2026-09-17).
  The glyph was drawn at `opacity:0.65`, compositing to **3.71:1** against the panel — under the 4.5:1
  floor of WCAG 1.4.3 for 19px non-bold text. Fixed by dropping the alpha entirely rather than picking a
  better number: the ink is caller-supplied, so full ink means the control reads exactly as well as the
  notice title above it, whatever ink is passed. The hit area was sized to the glyph, about 19×23 px; it
  is now 32×32 with the glyph centred. **Note the criterion**: the familiar 44×44 is WCAG 2.5.5, which is
  **AAA**. The AA bar is 2.5.8 (WCAG 2.2) at **24×24** — the old box failed that too. Both are guarded by
  tests, so a restyle cannot quietly undo them.

## Moved from `rules/known-issues/atlas.md`, 2026-10-27 (ATLAS-293: closed)

- **`buildTitle` in `scene/sheet/mapFrameLayer.ts` (`mapLayerBuilders.ts` until 2026-10-27) is reached by no test** (QUAL-021, found 2026-09-18, **left
  open**). It is the only code turning the `frame.title*` tunables and `MAP_TITLE` into the mesh laid on
  the sheet, and it is reachable only through `rebuildFrame`, which `mapLayers.test.ts` never calls.
  `mapTitle.test.ts` covers `buildMapTitleSvg` and `createMapTitle` in isolation, so what is untested is
  the **wiring** — the outer edge, the offset, the lift. Open rather than fixed because the file is in
  the blast radius of the rename, not in its diff; it was already untested before. The atlas's name
  growing from 16 to 23 characters passed through it with no test exercising the path.
  **Narrowed 2026-10-27 (ATLAS-291)**: `mapLayers.test.ts` now builds the frame and the rose — the four objects laid,
  a rebuild replacing rather than stacking, the old vellum freed, the two switches honoured, each guard broken on
  purpose. What stays unasserted is the title's **position** (outer edge, offset, lift). **Severity: cosmetic.**
  **Closed 2026-10-27 (ATLAS-293)**: the title's position is tested too — it moves back by exactly its offset, the
  band's thickening and the label lane's widening, and floats a hair above the sheet; each guard broken on purpose.

- **Every islet of a polity carries its name** (2026-10-28, ATLAS-301): with names no longer refused for their size, Norway's
  coast shows a « NORWAY » on many islands once zoomed in. It follows the dev's call that every piece carries the name, now
  that nothing is too small. **Remedy if it clutters**: name a piece only above a share of the largest, or only the largest
  piece of an island group. **Severity: cosmetic, to judge on the map.**
  **Closed 2026-10-29** (ATLAS-301): a country's pieces are gathered into realms across straits, and a far realm is named
  only from a fifth of the largest or 2 000 cells (`nameRealm`) — Norway is named on its mainland, Iceland and Greenland.
- **The CMS server rewrote `payload-types.ts` and `importMap.js` without the repository's format** — CMS-290 (26/10,
  measured): at every reload of its config, and at every `payload run` (the seed, the export). Payload writes double
  quotes and no trailing comma; Prettier wanted the opposite. So git showed both files modified with nothing changed
  but quotes, and `format:check` stayed red while the server ran. The remedy of the time was to format and stage them
  by hand at each commit. **Closed 2026-10-30**: both in `.prettierignore` and committed as Payload writes them
  (`generate:types` rerun; the output proven to differ from the committed file by format only — Prettier over it gives
  the old file byte for byte). A reload now writes the same bytes, so no diff.


## The atlas

- **The map's thickness is cut at the wrong edge.** `createMapEdge` builds two walls and only one of them
  belongs where it is:
  - the **section** — sea level up to the land's surface — exists only where there is land at the map's
    boundary. That is the "épaisseur de l'Afrique" the dev asked for, and it is correctly placed.
  - the **board** — a uniform skirt below sea level, the whole way round, open ocean included. On screen
    _downward_ and _outward_ are the same direction as soon as the camera tilts, so it projects across
    the margin and fills the graduated band's transparent blocks with its own flat colour. **Measured:
    0.06 of depth covered 23 px against a 17 px band; at 0.165 it swallowed the band and part of the
    label lane.** Any positive depth intrudes — it is geometry, not tuning.
    `edgeDepth` is therefore **0**. The board can only come back once the thickness is carried by the
    **sheet's outer edge** instead of the map's — which is what the dev's own drawing showed: the _paper_
    has a thickness, not the inner rectangle. Not built.
  **Closed 2026-11-06 by the dev's call (ATLAS-161 archived)**: as built today all is well — the board's depth stays 0, so
  the graduated band is never eaten, and the land's section is kept where land meets the map's edge. A thickness on the
  sheet's outer edge is not wanted: the sheet matches the page on purpose, so that no second edge shows (`scene/sheet/paperSheet.ts`).

- **The panels' layout is written to `localStorage` with no guard** (2026-11-02, CARTO-342, review ARCH-003): storage
  blocked by the browser, or full, throws — at opening it would stop the Cartographer, after a drag it would surface as
  an error. Never seen in the dev's Chrome.
  **Closed 2026-11-07 by the dev's call, with CARTO-371** (*"si le navigateur refuse, on ne le fait pas"*): the page's
  storage goes through `persistence/guardedStorage` — a refusal keeps nothing, the Cartographer carries on as at first,
  the console says it once. The cities' filters use the same guard.

- **A map prepared in the background may be stamped with settings changed during its cut** (review ARCH-006 of
  2026-11-08, ATLAS-333, `loading/stages/prepareAside.ts`): the cut reads the grid, the palette and the tribes' settings
  before the worker's wait, the shelf stamps the map when it is laid. A setting of the dev panel moved during that wait,
  its own rebuild done, leaves a neighbour built under the old one and taken for current. **Only the dev panel reaches
  it** — no reader can. **Remedy if it bites**: read the stamp before the cut and hand it to the shelf. **Severity:
  cosmetic.**
  **Closed 2026-11-10 (ATLAS-396, reviews ARCH-004 and QUAL-001)**: the compute ahead carries the stamp it was started
  under, and `prepareAside` compares it with the map's before laying — changed, the compute is let go and computed again.
- **[Clos le 12/11, CORE-421 : le Cartographe cuit son fond sur le relief de l'atlas, `main.tsx`] Depuis le 18/10, l'atlas lit le relief du niveau 6 (1 920 de large) et le Cartographe celui du niveau 5 (1 280)** —
  les deux fonds de carte ne sont plus cuits du même relief, ce que la table de parité promet (`0ee299d`). **Le dev garde le
  niveau 6** (19/10 : *« ça fonctionne »*). Remède : une ligne dans `packages/cartographer/src/main.tsx`
  (`/heightmaps/europe-dem-z6-1920`), puis son test. **Sévérité : à savoir.**
- **[Closed 2026-11-17, ATLAS-469: every model fitted in one box, its real height read from the model (`IconModel.reach`)] The crown stands lower than its unit, and what stands about it does not know** (2026-11-17, review ARCH-001): its
  model is brought to 0.44 of the icon's unit (`meshes/iconModel`, `MODEL_TALL`), while its halo, its flat drawing's
  middle and its place before a city's name are still told from `ICON_SIZE`. Judged as it is on the map. **Remedy**:
  ATLAS-469, every model fitted in one box. **Severity: cosmétique.**

- **A place's and a territory's English name have two places to be typed, and one is not exported** (2026-11-22,
  CMS-495, reviews ARCH-001 · QUAL-002; places since 2026-11-23): their names in the other languages live in the table
  `otherNames`, which the export reads and which requires English, but their field « Nom » is still translatable — an
  English name typed after switching the page's language is stored and never exported. The fields' descriptions say
  so; the English rows written before the table were copied into it by the migrations (`territory_other_names`,
  `place_other_names`), and stay where they were. **Remedy**: make « Nom » a plain French field — not by Drizzle's
  generated migration, which rebuilds `places` and would cascade onto the sheets (`migrateBase.test.ts` refuses a base
  that differs from the collections, so the localized table cannot simply be left behind): a hand-written migration
  that adds the column and keeps the base equal to the collections, proved on a copy. **Severity: worth knowing.**
  **Closed 2026-11-23**: « Nom » is French alone, the two tables of translations dropped by the migration
  `plain_french_names` (hand-written: column added, names copied, then the tables dropped; proved on a copy).

- **Under the content language « English », an event reads « Sans titre » and cannot be found by typing** (2026-11-22,
  CMS-495): its title and description are still translated, and none of the eleven has an English title. Every name
  is French alone since 2026-11-23 — the places, the territories (`plain_french_names`), the people and the four
  registers (`plain_french_register_names`), their other languages in their table. **Remedy**: the events' English
  title and description, to write. **Until then**: keep the selector on « Français ». **A trap met on the way**: a
  Local API read handed `req` with another `locale` writes that language into the request — inside a `beforeChange`
  the save under way then goes on in it (a name typed in English overwrote the French one, caught by a test).
  **Severity: gênant.**
- **A record without its English line is refused at its next save** (2026-11-23, CMS-495): English is required on
  places, territories, people and the four registers, and Wikidata did not name them all — 159 places, 77 territories
  and 128 people have none (`files/plans/contribution/noms-anglais-a-faire.md`). Any save of one — the admin, an MCP
  update setting a house or a holder — is refused with « Le nom en anglais est obligatoire » until its English line is
  given in the same save. Wanted (the dev, 2026-11-22: _"a translation field is never left empty"_), never loosened.
  **Remedy**: the historian fills the list. **Severity: à savoir.**
  **Closed 2026-11-23**: every record has its English name, the eleven events their English title and description
  (`files/spikes/english-names/write_events.py`).

- **An address with `?map=` that cannot be a map's name leaves the Cartographer blank** (2026-11-02,
  `persistence/openingMap.ts`; was `?year=` the same morning): it throws before anything mounts, said on the console —
  **my choice**, never answered by the dev: opening 1100 in its place would have him drawing on 1100 while believing it
  another map. A well-formed name with no folder opens nothing, saving blocked, said in the alarm (`noSuchMap`). Only
  _Open…_ and _Save as…_ write the address. **Severity: cosmétique.**
  **Closed 2026-11-25 (CARTO-536)**: the address names no map any more — the dev: « je veux plus de variables d'URL ».

## Closed 2026-11-28 — the CMS's MCP removed (CMS-592)

- **L'outil MCP `updateTitles` ne décrit pas le champ `sovereign`** (16/11, rapporté par l'historien) : le serveur
  l'accepte, mais un agent qui lit la description ne sait pas qu'il existe. Remède : regarder comment le greffon MCP de
  Payload dérive ses descriptions (relance du CMS, ou description à la main). **Sévérité : à savoir.**
  **Closed 2026-11-28 (CMS-592)**: the MCP is removed, replaced by `pnpm cms:batch`.
- **A Claude session keeps the CMS's MCP tools as it read them at its start** (2026-11-23): Claude Code refreshes a
  server's tools only when the server sends `list_changed` (code.claude.com/docs/en/mcp, « Dynamic tool updates »), and
  Payload's MCP never does — it is built per request by `mcp-handler` (`plugin-mcp/dist/mcp/getMcpHandler.js`) and holds
  no stream. A field added to a collection is therefore unknown to a session already open: the historian's
  `createPeople` refused every person for lack of `otherNames`, which its tool did not offer. **The rule** (the dev:
  _"why do I have to deal with this"_): **the coder changes a collection's fields while no historian session runs**, or
  says the change before the next one starts — a new session reads the new tools. A session already open cannot reconnect itself (`/mcp` is the dev's), and the dev no longer does it (2026-11-23): the
  historian works around it until his next session — the CMS restarted by the coder, a record the stale tool cannot
  carry is kept aside. **Severity: gênant.**
  **Closed 2026-11-28 (CMS-592)**: the MCP is removed, replaced by `pnpm cms:batch`.
- **A key of the MCP plugin does not open Payload's REST API** (2026-11-25, CARTO-498): Payload 3.92 registers an API-key
  strategy for every auth collection **except** `payload-mcp-api-keys` (`payload/src/index.ts`, line 975) — such a key
  opens `/api/mcp` only; on `/api/<collection>` the request is nobody, and the default access refuses it. Proved on a
  copy of the base. **Remedy taken**: the Cartographer acts with the CMS's own session (CARTO-535), « Ajouter au CMS »
  too since 2026-11-26 (CARTO-498) — `CMS_API_KEY` in `packages/cartographer/.env` is read by nothing any more.
  **Severity: à savoir.**
  **Closed 2026-11-28 (CMS-592)**: the MCP is removed, replaced by `pnpm cms:batch`.

- **A suzerain's band would run along a sub-vassal it still wears the colour of** (2026-11-09, ATLAS-398,
  `core/pipeline/vassalBands`): a vassal's band is measured against its own outline, and a sub-vassal is carved out of
  it — so at the level where the sub-vassal still wears its suzerain's colour, the suzerain's half-colour band would
  outline it before its border shows. **No year has a sub-vassal** (1100 and 1200 measured the same day: depth 1 at
  most). **Remedy the day one appears**: one distance per level — at level `L`, measured against the union of the
  polities wearing the same colour (shared edges cancelled), mixed across levels as the tints are. **Severity: worth
  knowing.**
  **Closed 2026-11-30 by ATLAS-603**: 1200 has sub-vassals (Germany's duchies), and the band went missing on every
  inner edge of a colour worn by several polities. Each vertex now carries, at every display level, its distance to
  the outline of the polities wearing its colour there (`pipeline/vassalBands`, `fillShader`'s `kmAt`), the remedy
  this entry named.

- **`fillTriangles` slows sharply on a coarse grid** (measured 2026-10-18, ATLAS-258): the 137 polities of 1100
  cut in ~0.45 s at 1280 or 640 cells across, ~1.1 s at 320, and **~237 s at 32** — a cell then holds hundreds
  of edges, and each of its two planes is split along every one of them. Harmless at the relief's real
  subdivision; it bit a test built at 32 segments (`tribeYear.test.ts` now builds at 640). Remedy if a coarse
  grid is ever wanted (a phone's `segments` step-down, see the first entry): split a cell only by the edges
  that cross the piece being split, or clip the ring to the cell first. **Severity: worth knowing.**
  **Closed 2026-12-04 (ATLAS-638)**: a piece is cut only by the edges that run through it
  (`fillTriangles.crossesPiece`). Measured again the same night, 1100's polities: 0.81 s at 1280, 0.47 s at 640,
  0.46 s at 320, 0.63 s at 128, **1.3 s at 32** (237 s before); 1300: 0.86 s at 1280, 2.1 s at 32.

## Closed 2026-12-06 — ATLAS-304, R3 (`app/renderGate.ts`)

- **The frame loop draws at every refresh, still or not** — ATLAS-304 (`app/frameLoop.ts`, measured 2026-10-29): zoomed out
  and untouched, 7.9 ms of GPU and 1.6 ms of CPU every 16.7 ms, forever — the fan the dev hears at launch. Nothing asks
  for a frame; nothing can skip one. **Remedy**: the ticket's R3, one invalidation gate (camera motion, a rebuild, the
  panel, a resize, a visible animation). **Severity: gênant.**

## Closed 2026-12-09 — CMS-676, the export cut a file a year (`3b1987a4`, `111ca68e`)

- **The export's whole file, `content/cartographer.json`, is 35.7 MB** (measured 2026-12-02; 14.5 MB on 2026-11-18, CMS-223): every city sheet of the
  base (~26 400 lines), written one record a line, so a city changed is one line of a diff. The atlas no longer reads it —
  its own `content/atlas.json` holds the 116 cities it shows, 0.4 MB (79 kB gzipped) — but the built site still
  carries it (the two apps share a public folder) and each export still adds to the repository's history. **Remedy
  if it bites**: one file a year, and the Cartographer's kept out of the atlas's build. **Severity: à savoir** (was
  gênant: one file of 21 MB, read whole at every visit) — **sévérité à rejuger par le dev**: past those 21 MB since.
  **Closed**: the single file reached 59.6 MB; the export now writes a file a year and the sources once, the largest
  15.6 MB, and `cartographer.json` is gone.

- **`preflight.py` failed « l'agent chercheur charge la méthode »** (2026-12-10, `tooling.md`): it wanted `skills:` naming
  `find-sources` in `agents/source-researcher.md`, which the dev's rewrite of 15:37 dropped (the agent is self-contained).
  The rewrite had also lost what the gate needs: the researcher and the book reader logged their attempts only in
  `work/<lot>/attempts.jsonl`, never in `registre/attempts.jsonl`, and searched the oracle alone — `region_gate.py`
  refused 1400/iberie-sans-etat until the attempts were carried over and the channels searched by hand.
  **Closed** (the dev's go, 2026-12-10 ~22 h): the bookkeeping is a script, not a duty of the agents — the dev: « ils
  font un truc et ils le font bien » (more instructions make agents forget). `bulk-entry/scripts/reporter_tentatives.py`
  (+ `.test.py`, 10 tests, its duplicate guard broken on purpose: 3 fall) copies a zone's agent logs and quoted works into
  the register, never twice; `/find-sources` step 14 runs it before the gate, with the channels the agents do not search
  done by the historian. The agents are the dev's rewrite, untouched; the preflight checks that the script is there.

## Closed 2026-12-15 — step 2b of the image tiles (ATLAS-635): the triangle fills and the bands' files removed

- **After a year laid in the worker, the first fill rebuild from the dev panel cuts on the page** (review ARCH-002 of
  2026-11-08, ATLAS-396, `scene/political/fills/mapFillLayer.ts`): the worker hands back the fills' arrays, not their
  cut, so the page's cut cache (`fillCut`) is empty until a fill is laid here; a height-curve slider or a fill switch then
  pays one cut (~0.45 s on 1100, ~1.5 s since the bands are measured on the page — ATLAS-407 bakes them for the worker only), the slides after it reuse it. **Only the dev panel reaches it.** **Remedy if it bites**:
  the worker keeps the year's cut and lays it again on new heights. **Severity: cosmetic.**
- **The bands' distances are measured at the build; the dev server still measures them** (2026-11-10, ATLAS-407):
  `bake/bandsBake` writes `years/<year>/bands.bin`, gzipped (308–399 kB), and the built site lays it — the cut back at
  0.35–0.42 s from 1.3–1.7 s. On the dev server (`bandsSource(false)`, `main.ts`) the worker measures them, ~1 to 1.3 s
  more a map. **No fallback on the site** (the dev, 10/11): a file that does not arrive fails the year. **The file is the
  cut's**: written for the default subdivision (1280), refused loudly on another — so a relief made finer or coarser for
  the machine (ATLAS-165, ATLAS-305) needs one file per level. **Severity: worth knowing.**
