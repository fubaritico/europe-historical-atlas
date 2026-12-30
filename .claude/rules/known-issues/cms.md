---
paths:
  - 'packages/cms/**'
---

# Known issues — the CMS

Open issues of `packages/cms`, the contribution system (Payload). Loaded by path; indexed in `.claude/known-issues.md`.

- **La base est repartie de zéro le 25/12 au soir** (ses ordres) : villes, liens, personnes, livres et territoires effacés, sauf ce qui vient des cartes de la Pologne et de la Hongrie
  de 1400. Plusieurs entrées plus bas parlent de fiches qui n'existent plus. **Sévérité : à savoir.**
- **`cms:batch` peut perdre des écritures sur « database is locked »** (25/12) : 1 940 opérations refusées d'un coup sur 4 492, pendant que d'autres lisaient la base. Les refus sont
  dans le résultat. **Remède** : relancer les seules refusées. **Sévérité : gênant.**
- **Les migrations du CMS, trois pièges qui restent** (15/11, CMS-276, CMS-422) : (1) **un renommage** de table ou de
  colonne fait poser sa question à `migrate:create` (drizzle-kit) — une telle migration s'écrit à la main, prouvée par
  `src/migrate/migrateBase.test.ts` et sur une copie de sa base ; (2) **jamais de DROP TABLE** dans une migration : les
  clés étrangères de sa base sont actives (`PRAGMA foreign_keys` = 1, mesuré), et `PRAGMA foreign_keys=OFF` ne fait rien
  dans la transaction de Payload — une reconstruction de table efface en cascade (noms, liens d'événements). **Le cas
  sûr** : supprimer une table **enfant** que rien ne référence, comme une table de traductions (`*_locales`) une fois
  ses lignes recopiées — la suppression ne remonte jamais vers le parent (`plain_french_names`, 23/11). **La
  descente générée en écrit une même pour une simple colonne ajoutée** (`holder_title`, 15/11 : `place_periods`
  reconstruite, ses lignes de source effacées en cascade) — relire chaque `down`, l'écrire à la main en `DROP INDEX`
  puis `DROP COLUMN`, et la prouver sur la copie (`payload migrate:down`). **Depuis le 24/11 (CMS-280)**,
  `migrate:create` nomme une reconstruction, une suppression ou un renommage et échoue ; `migrate` refuse une migration
  qui en a, dans un sens ou dans l'autre, tant qu'elle ne porte pas `// dangers reviewed: <why>`
  (`src/migrate/migrationDangers.ts` — un garde-fou, pas une preuve : un mot-clé assemblé à l'exécution n'est pas lu) ; (3)
  drizzle-kit écrit une clé ajoutée sans son `ON DELETE` : `migrate:create` la complète (`finishMigrations`), dit celles
  qu'il n'a pas pu compléter et échoue alors. **Sévérité : à savoir.**
- **Supprimer une personne ou un territoire qu'un élément ou une fiche cite est refusé par un crochet**
  (`collections/claimDependants.ts`, 15/11, CMS-422) : les clés de la base sont `ON DELETE set null`, et un élément
  vidé changerait de sens. Le refus tient par Payload seul — un SQL écrit à la main sur la base le contourne.
  **Sévérité : à savoir.**
- **Un élément « sous l'autorité de » en double n'est refusé par rien dans l'admin** (`cms:batch`, lui, retrouve l'élément existant ; 22/12, vu en retirant les titres, CMS-784) : le refus
  des doublons (le dev, 15/11 : _« there must never again be duplicates »_) ne tenait que les titres et les maillons
  (`refuseDuplicateClaim`, parti avec eux) ; la collection `authority-elements` ne l'a jamais eu. Deux éléments de même
  territoire, même suzerain, même nature et mêmes années passent ; la chaîne n'en montre qu'un chemin, mais la frise en
  montre deux et les sources se partagent. **Remède, à décider par le dev** : le même crochet sur ces cinq valeurs — une
  lecture divergente (un autre suzerain) passe toujours. La base n'a aucun élément ce jour-là. **Sévérité : gênant.**
- **Les lectures internes du CMS gardent tous les droits, sans vérifier ceux de l'appelant** (revue SEC-001, 15/11 et 22/12) : les noms
  automatiques de la fiche de ville et des éléments « sous l'autorité de » (CMS-775), le refus d'une boucle qui nomme ses
  territoires, les listes et validations « couvert à la date » (`authorityElements/coverage.ts`) — ces lectures gardent tous
  les droits, seul le message se taira ; et les deux routes que lit la fiche d'une ville,
  `GET /api/authority-elements/covered` et `/chain` (CMS-778) — elles, à la mise en ligne, passent `user` et
  `overrideAccess: false` depuis la route seule, jamais dans `authorityElementsOfBase`, que les gardes de l'enregistrement
  lisent aussi. Sans effet tant que le CMS est local, à un seul contributeur, sans lecture restreinte. **Déclencheur** : la
  mise en ligne et ses comptes (CMS-228). **Sévérité : à savoir.**
- **Le serveur du CMS est au codeur et à l'historien depuis le 23/11 au soir** (le dev : _« c'est pas à moi, c'est à
  vous »_ ; il était le sien depuis le 25/10, quand mes relances coupaient ses saisies). Avant de le couper : demander à
  l'historien qu'aucun de ses agents n'écrive — une relance coupe leurs écritures. Le relancer détaché
  (`/Volumes/Acer/atlas-historien/outils/start-cms.sh`), vérifier `/admin`, le dire à l'historien. **Sévérité : à savoir.**
- **Lancer le CMS depuis une session Claude** (17/11, l'historien) : le contrôleur de permissions refuse `pnpm dev:cms`
  tant que l'ordre du dev n'est pas écrit en toutes lettres dans la conversation (deux refus ; une note de reprise ne
  suffit pas) ; une fois accepté, une tâche de fond est tuée (SIGTERM, code 143) à la fin de l'appel, le serveur déjà prêt.
  Seul un lancement **détaché** tient (`setsid` par perl, `nohup`, `/Volumes/Acer/atlas-historien/outils/start-cms.sh` depuis le 23/11, journal dans le dossier
  temporaire). Le même soir, le codeur note que le dev a coupé trois fois son serveur parce que la session de
  l'historien le relançait : deux sessions ne lancent jamais le CMS chacune de leur côté. **Remède** : il le lance
  lui-même, ou il en donne l'ordre en toutes lettres ; je dis au premier refus d'où il vient. **Sévérité : à savoir.**
  **Pour un essai, depuis le 25/11 (REPO-542)** : `pnpm --dir <arbre>/packages/cms trial:start` **depuis un arbre de
  travail**, jamais l'arbre principal (refusé : son `.env` porte ses clés) — une copie de sa base (dossier `0700`, copie
  `0600` : elle porte les empreintes des mots de passe), un compte jetable (jamais d'identifiant lu : la lecture de
  `.env.test-user` a été refusée, à raison), un secret à lui, un CMS détaché sur un port libre dès 3110 — puis
  `trial:stop`, qui ne coupe que son serveur (`next dev` sur son port, vérifié avant tout signal). **Toujours sur `127.0.0.1`, jamais `localhost`** : le
  cookie de Payload est celui de l'hôte, quel que soit le port ; le soir du 25/11, l'essai de CARTO-535 sur `localhost`
  a remplacé puis effacé la session de son admin. **Son geste**, pour que l'essai tourne sans lui : deux règles de
  permission, `Bash(pnpm --dir /Users/stephanecottereau/Desktop/WebstormProjects/europe-map/.claude/worktrees/*/packages/cms trial:start)`
  et la même en `trial:stop`.
- **Les fichiers que Payload écrit lui-même ne se lintent pas** : `src/app/(payload)/**` et `src/payload-types.ts`
  (_« do not modify it »_), plus `next-env.d.ts` de Next. Ignorés dans la config du CMS **et** dans celle de la racine,
  parce que lint-staged lance ESLint depuis la racine. Après un changement de champ : `pnpm --filter
@europe-historical-atlas/cms generate:types` et `generate:importmap`. **Sévérité : à savoir.**
- **`payload-types.ts` et `importMap.js` restent dans le format de Payload** (CMS-290, clos le 30/10) : ils sont dans
  `.prettierignore` et commités tels qu'il les écrit. Ne jamais les reformater — une réécriture du serveur redonnerait
  un diff. Après un changement de champ, `generate:types` / `generate:importmap` et commiter leur sortie telle quelle.
  **Sévérité : à savoir.**
- **Next 16 écrit son propre `AGENTS.md` et `CLAUDE.md` dans le paquet** au premier `next dev` — `agentRules: false`
  dans `next.config.ts` l'en empêche (25/10) ; depuis Next 16.5 (09/12), `experimental.agentUpgrade` en écrit un autre
  (des rappels de mise à jour) à chaque `next dev` — coupé de même. Et le CMS n'a pas de page à la racine : `/` renvoie vers `/admin` par une
  redirection de `next.config.ts`. **Cosmétique.**
- **Deux pièges de Payload 3.92, payés le 30/10 sur l'écran « Ville à une date »** : (1) une vue d'édition à nous reçoit une
  **nouvelle fiche comme `null`**, pas `{}`, quoi que dise le type (`@payloadcms/next`, `views/Document/index.js`) — la page
  de création plantait ; (2) le crochet `beforeChange` **d'une collection passe avant les règles des champs**, pas après
  (`collections/operations/utilities/update.ts`). Et Payload ne pose le **verrou d'édition** que depuis son propre formulaire :
  le nôtre ne le pose pas — sans effet tant que le CMS est local et à lui seul. **Sévérité : à savoir.**
- **Depuis le 13/11, son serveur du CMS n'écoute que sur `127.0.0.1`** (`3337dbc`) : un mot de passe que Chrome avait
  enregistré pour une autre adresse ne se remplit plus, et un mot de passe tapé de mémoire est refusé — vécu le 14/11 à sa
  première relance, sans que je l'aie prévenu. **Remède** : ouvrir `http://127.0.0.1:3100/admin` et laisser Chrome y
  enregistrer le compte ; son mot de passe se retrouve dans `chrome://password-manager`. **Sévérité : à savoir.**
- **Une validation à soi (`validate`) remplace celle de Payload, `required` compris** (16/11, `84e227e`) : l'année de
  début obligatoire n'était jamais vérifiée, un titre sans année partait jusqu'à SQLite (NOT NULL, erreur 500). Corrigé
  dans `validateMoment` ; **tout `validate` d'un champ `required` doit tester le vide lui-même**. **Sévérité : à savoir.**
- **Le type de territoire « Évêché » mêle le diocèse et le pouvoir temporel de l'évêque** (16/11) : 12 maillons ont un
  diocèse pour suzerain (Soissons → diocèse de Soissons), 150 fiches sont tenues par un « évêché ». **Décidé par lui le
  16/11 au matin** (`files/plans/contribution/vassals/saisie-et-exploitation-des-chaines-de-vassalité.md`, qui remplace le
  « Diocèse » refusé de la nuit) : l'évêché d'une ville est sa **raison**, jamais un rang ; le pouvoir temporel d'un clerc
  prend les rangs « Seigneurie épiscopale » et « Seigneurie archiépiscopale » (codés, avec le patriarcat et les rangs des
  trois mondes) ; « Évêché (à reclasser) » reste tant que l'historien n'a pas reclassé ses fiches — puis il est retiré
  (une valeur retirée d'une liste, sans migration : `kind` est un `text`). CMS-422. **Reclassé par l'historien le 16/11
  après-midi** (plus aucun territoire « bishopric », contrôlé par le codeur) : reste au codeur à retirer la valeur de la
  liste. **Sévérité : à savoir.**
- **1 546 citations sont du code wiki, pas la phrase de la page** — CMS-459 (16/11, relevé par le codeur) : « [[comté de
          Toulouse|comtes de Toulouse]] », « {{s-|XI|e}} » — les agents de l'historien ont copié le texte source de Wikipédia.
          Un lecteur ne retrouve pas la phrase, et le passage surligné (CMS-441) ne peut pas la trouver. **Le dev : bloquant, à
          corriger maintenant.** Remède en cours : la phrase de la page, produite par l'analyseur de Wikipédia et vérifiée sur la
          page (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1100/toutes-zones/recherches/avant-2026-11-23/chaines/chains-1100-verify/render_quotes.py`), appliquée d'un coup par le codeur sur une copie de la base ;
          et les agents citent désormais la page lue, jamais son code. **Sévérité : bloquant.**
- **Une mise à jour groupée (`where`) est faite en parallèle par Payload** (3.92, `operations/update.js:324`) : si la
  liste tient les deux territoires d'un même élément « sous l'autorité de », le crochet qui rafraîchit les éléments
  dépendants (`refreshElementsOfTerritory`) le réécrit deux fois à la fois, et l'une peut échouer sur un identifiant de ligne
  en double (vécu le 16/11 sur les titres 29 et 11, retirés depuis). Rien de perdu. Remède : ces territoires un par un ; la
  correction côté code reste à décider. **Sévérité : à savoir.**
- **Une mise à jour qui porte `lines` les remplace toutes** — par `pnpm cms:batch` comme hier par le MCP (16/11, historien) : `updateTitles` du MCP (aujourd'hui un `update` qui porte `lines`) avec une seule ligne
  nouvelle a effacé les deux lignes de source du titre 251 ; Payload n'a pas de versions, rien à restaurer dans la base
  (remises d'après un export du 15/11). **Remède** : lire les lignes existantes et les renvoyer avec la nouvelle.
  **Sévérité : bloquant pour les sources quand ça arrive.**
- **L'historien met à la corbeille par `pnpm cms:batch`, et rien ne dit quelles fiches il a créées** (CMS-454 le 18/11,
  la corbeille CMS-508 le 24/11, le MCP remplacé par la commande CMS-592 le 28/11) : la commande ne supprime rien ; sur
  les fiches de ville, les lieux, les noms d'époque, les sources et les éléments « sous l'autorité de », son geste `trash` écrit
  `deletedAt` comme l'admin, une fiche à la fois par son numéro. Ce qu'une autre fiche cite est refusé
  (`claimDependants.refuseTrashingCited`, `refuseDeletingCited`) ; la sortie se fait dans l'ordre inverse
  (`refuseRestoringOverBin`) ; un lieu dont le double au même Wikidata est à la corbeille est renvoyé à « Restaurer »
  (`refuseBinnedTwin`). **Pas tenu** : la commande peut mettre à la corbeille une fiche saisie par le dev — il la restaure
  dans l'admin. **Remède si ça mord** : un champ « créé par » (une migration). **Sévérité : à savoir.**
- **La fiche d'une ville n'a pas de bouton « Supprimer »** (24/11, CMS-508) : sa vue d'édition est la nôtre
  (`CitySheetView`), sans les actions de Payload. La corbeille passe par la liste (cocher, « Supprimer » qui déplace à la
  corbeille), puis l'onglet « Corbeille » et « Restaurer » — essayé sur une copie. **Sévérité : cosmétique.**
- **Un test de descente monte la base jusqu'à la dernière migration, puis défait la sienne comme si elle était la
  dernière** (24/11, CMS-508 : `periodNamesDown.test.ts` est tombé quand la migration de la corbeille a retiré une colonne
  que sa descente retire aussi). Les autres (`holderTitleDown`, `uniqueWikidata`…) ont la même forme. **Remède appliqué
  là** : défaire d'abord la migration plus récente qui touche les mêmes colonnes. **Sévérité : à savoir** — le prochain qui
  tombe se lit ainsi.
- **Le serveur du CMS n'écrit dans aucune transaction** (24/11, CMS-509, trouvé par le test de la fusion) : l'adaptateur
  SQLite de Payload n'en ouvre une que si `transactionOptions` est donné (3.92, `db-sqlite/index.ts` →
  `defaultBeginTransaction`, qui ne fait rien). Un geste qui écrit plusieurs fiches — un crochet qui réenregistre les
  éléments d'un territoire renommé (`refreshElementsOfTerritory`) — peut donc s'arrêter à mi-chemin. **Remède appliqué là où ça
  compte** : la fusion des doublons se construit avec `cmsConfig({ transactions: true })` (mode `immediate`) et refuse de
  partir sans transaction. **Pour le serveur** : décision à prendre si un geste à moitié fait apparaît — des transactions
  pour tout le CMS veulent un verrou d'écriture par requête, à mesurer avec les agents qui écrivent en parallèle.
  **Sévérité : à savoir.**
- **Les quatre registres ont leur corbeille, et `pnpm cms:batch` n'y met rien** (le MCP avant le 28/11) (24/11, CMS-509) : territoires, personnes,
  confessions et raisons d'importance ont `trash: true` ; ce qui les cite est lu dans le schéma (`schemaCiters`), pour
  leurs refus (`registerRefusals`) comme pour la fusion — une maison qui nomme son fondateur compte, ce que l'ancienne liste
  des seuls titres ratait. Par la commande, une fiche de registre ne va pas à la corbeille (`batch/batchFile.TRASHABLE`, refusée à la lecture du fichier) : les retirer
  reste au dev, ou à `pnpm cms:merge`, tant qu'il n'a pas ouvert ce geste à l'historien
  (`files/plans/historian/autonomy-and-1200.md` § 7 d). **Sévérité : à savoir.**
- **A record without its English line is refused at its next save** (2026-11-23, CMS-495): English is required on
  places, territories, people and the four registers — wanted (the dev, 2026-11-22: _"a translation field is never
  left empty"_), never loosened. Since the same evening no record lacks it; a new one is given its English line in the
  same save. **A trap met on the way**: a Local API read handed `req` with another `locale` writes that language into
  the request — inside a `beforeChange` the save under way then goes on in it (a name typed in English overwrote the
  French one, caught by a test). **Severity: à savoir.**
- **The seed cannot build a new base any more** (2026-11-23, CMS-495, CMS-279): every place, person, event type,
  importance reason and siege engine now requires an English line, and the seed's data gives French names only — its
  Wikidata reading takes the French label alone (`wikidata/wikidataPlace.ts`). `pnpm seed:cms` on an empty base is
  refused at its first place. Never run on the dev's base, so nothing of his is touched. **Remedy**: the seed reads
  the English label too, and its short lists carry their English forms — with CMS-279. **Severity: à savoir.**
- **A CMS command run from the `coder` tree reads the base's relative path and makes a new base there** (2026-11-23):
  `DATABASE_URL` in `packages/cms/.env` is relative, so `pnpm migrate` run with `--dir` on the tree built an empty
  base in `.claude/worktrees/coder/packages/cms/` and migrated it, leaving the dev's base as it was — caught by the
  counts, the stray file removed. **Remedy**: always pass `DATABASE_URL=file:<absolute path>` to a command of the CMS
  run outside `main`'s tree. **Severity: worth knowing.**
- **The « + » of « Nom d'époque » is ours, a copy of Payload's** (2026-11-23, CMS-495): Payload's own « + »
  (`elements/AddNewRelation`, 3.92) hands its drawer no initial data, so `CitySheet/internal/PrefilledAddNew.tsx` stands in
  its place to open the drawer on the sheet's place. It copies Payload's classes (`relationship-add-new*`,
  `relationship--allow-create`) and `citySheet.css` lays it out by Payload's structure (`.field-type__wrap`,
  `.relationship__wrap`): a Payload upgrade that renames them breaks the layout without an error. It also skips Payload's
  check of the right to create (`permissions.collections[slug].create`) — no effect while the CMS is local, with one
  contributor. **Remedy**: look at the field after each Payload bump; with accounts (CMS-228), read `useAuth()` and hide
  the button without that right. **Severity: worth knowing.**
- **« Exporter la base » writes to the disk for any signed-in user** (2026-11-24, CMS-499, reviews SEC-001 and SEC-005):
  the route `POST /api/export-content` checks only that a user is signed in — `users` has no role to check — and relies
  on Payload's session cookie with no `csrf` list of origins set. No effect while the CMS is local, on `127.0.0.1`, with
  one contributor. **Trigger**: going online (CMS-228) — a role allowed to export, with its migration, then the check on
  the route; the `csrf` and `cors` origins set; and online the export cannot write the atlas's folder anyway (`names.md`).
  Also left by the review: while the export runs (about 12 s), the greyed button is not announced to a screen reader;
  the toast that ends it is (A11Y-001, the same as the Wikidata button). **Severity: worth knowing.**
- **« Rattacher » on a territory's page writes with every right** (2026-11-24, CMS-507, reviews SEC-001 and ARCH-002; the
  territory's page since 2026-12-22, CMS-777; the title's went with CMS-784): the route `POST /api/territories/:id/cities`
  (`attach/attachHandler.ts`) checks a signed-in user only, then `authorityElements/attachCitiesUnder` reads and writes
  through the Local API without `user` nor `overrideAccess: false` — the same family as « Exporter la base » above. No
  effect while the CMS is local, with one contributor. **Trigger**: going online (CMS-228) — pass the request's user to every call,
  keeping the hooks that read with full rights on purpose, and no other `locale` carried into the write (the trap of
  2026-11-23). Also left: its two writes pass their data `as never`, Payload's generated row type requiring the fields a
  condition hides (population on a holder line); a field renamed in `PlacePeriods` shows only as a city « failed ».
  **Severity: worth knowing.**
- **La base ne redescend plus avant `period_names` (21/11) une fois passé le retrait du MCP** (28/11, CMS-592) : la
  migration `20261128_150311_mcp_removed` reconstruit les tables de relations des verrous et des préférences (la forme
  que Payload génère), qui déclarent alors leurs clés sur la table ; la descente écrite à la main de `period_names`
  (`ALTER TABLE … DROP COLUMN period_names_id`) est refusée par SQLite sur une telle table. Sans effet au quotidien : on
  ne redescend jamais si loin, et les copies de `.backups/` d'avant le 28/11 le peuvent encore. Le test de cette
  descente construit sa base sans le retrait. **De même, depuis le 22/12 (CMS-784)**, la base ne redescend plus avant
  `20261222_020458_authority_elements` une fois passé `20261222_154228_titles_removed`, qui reconstruit la table des verrous
  (« unknown column "authority_elements_id" in foreign key definition », essayé sur une copie) : le retour arrière est la
  copie de `.backups/`, essayée le même jour. **Sévérité : à savoir.**
- **`payload run` garde pour lui tout `--drapeau`** (28/11, CMS-592) : un script lancé par `payload run` ne reçoit que
  les mots sans tiret (3.92, `bin/index.js`). Le 28/11, un `--essai` avalé a fait écrire l'essai de `cms:batch` dans la
  vraie base (une source de test, n° 6249, mise à la corbeille aussitôt). **Remède appliqué** : les options d'une commande
  du CMS sont des mots (`essai`, `ecrire`, `rythme=`), et le mode est obligatoire. **Sévérité : à savoir.**
- **Les copies de `.backups/` d'avant le 28/11 sont lisibles par tout compte de la machine** (28/11, revue SEC-001) :
  elles portent les empreintes des mots de passe. Depuis CMS-592, `copyBase` écrit une copie `0600` dans un dossier
  `0700` ; la copie que fait `migrate` (`migrateBase`) garde la sienne, en `0644`. Sans effet sur un Mac à un seul
  compte. **Remède** : `chmod 700 packages/cms/.backups && chmod 600 packages/cms/.backups/*.db`, et `migrateBase` sur
  `copyBase`. **Sévérité : cosmétique.**
- **`pnpm cms:batch ecrire` can announce records the base gave back** — CMS-593 (2026-11-28, cause found 2026-12-06):
  each operation is its own `immediate` transaction, and when its COMMIT fails — SQLite busy, another program reading
  `cms.db` (the base is in `journal_mode = delete`) — Payload 3.92 swallows the error (`@payloadcms/drizzle`
  `beginTransaction.js`: `done`'s `.catch` calls a `transactionFailed` already settled), so `create` returns an id
  the rollback freed and the next operation takes it again. Seen: ops 758–770 of the 1400 Hungary-Poland entry, 13
  records, all « created » under two ids; again on 2026-12-09, four sheets of the year 1000 under n° 39097.
  **Fixed on 2026-12-09**: each created record is read back by its id at once (`batch/runBatch.isKept`, the bin
  searched too); one the base did not keep is a refusal — « introuvable à la relecture », the line `REFUSÉ`, what cites
  it refused, the next operation run (the dev's brief of 2026-11-28). The connection already waits on a busy base
  (`busyTimeout`, 2026-11-28). **Still open**: an `update` or a `trash` whose COMMIT is swallowed is not read back —
  the same cause, not seen yet; `verify_batch.py` after each `ecrire` stays the historian's check. **Severity: à
  savoir** (was critical).

- **The base has no form for an institution as a holder, nor for a bishop whose name is not known** (2026-12-10): the sheets of Porto and Arouca
  (1400) cannot be given a title, so the CMS still says « Aragon » for them — 500 km off — because a title needs a person and a territory,
  and a monastery holding a place (Arouca) or the bishop of Porto in 1400 (no work names him) is neither. The old wrong title is the only thing
  the base can hold. **Remedy** (the dev's call — « a case that does not fit changes the model »): a title whose holder is an institution,
  with no named person; then the sheets are entered. **Also open**: 116 sheets of 1400 (2 011 over all years) whose holder QID contradicts the
  territory of their title (`/Volumes/Acer/atlas-historien/diagnostics/fiches-dont-le-titre-contredit-le-detenteur-2026-12-10.tsv`); the guards
  `research-bulk-entry/scripts/garde_titre.py` and `garde_influence.py` refuse them at entry, wired into `/research-find-sources` step 13c since 2026-12-10 (before `region_gate`, not inside it). Porto (sheet 31239) and Arouca (35916) were corrected that evening: Porto under its bishop D. Gil Alma, Arouca under the crown of Portugal, its monastery kept in the line's `holderAsWritten` until the model can carry it. **Severity: à savoir**
  (three places of Iberia in 1400; probably other abbeys and bishoprics elsewhere).

- **`cms:batch` finds an existing source by its address and its title** (2026-12-13, after CMS-711, `batch/batchMatch.ts`): the
  address is `meta.path`, else `url` — CMS-711 had moved the key to `meta.path` alone, and the zone scripts on Acer that give only
  `url` (`1200/…/build_batch.py`, `1300/…/saisie.py`) created their sources again at each run; seen by the historian, fixed by the
  coder the same day. **The title is part of the key** because one address can carry two sources: two plates on one page of an atlas
  (Freeman's n100, sources 8956 and 8957; 79 such addresses that day). **Still open**: a source with no address, or no title, is not
  looked for and is created — give it `match`; a title written otherwise on a second run makes a second source. Also met that day:
  the work Longnon, _Atlas historique_ (texte), twice (sources 48 and 8170) — the historian's. **Since 2026-12-15** a
  relative `meta.path` (in the data, a `match` or a `where`, by equality) is refused at the file's reading
  (`batch/sourceAddress.ts`): the base keeps absolute paths and links only. **Severity: à savoir.**

- **A territory's colour field sets the design system's colour roles a second time** (2026-12-23, CMS-796): `components/ColourField/colourField.css`
  repeats part of `citySheet.css`, whose names a test checks against Payload's; the copy has none. **Remedy**: one shared sheet, and the test on
  it, at the third component of the design system in the admin. **Severity: cosmétique.**
- **The export does not carry the colour nor « proposé »** (2026-12-23, CARTO-794; the short names are carried since CARTO-840): `export/toContentTerritory.ts` and
  `toContentElements.ts` leave them out, so a proposed suzerain would leave the base as one read. **Trigger**: the next export, already blocked by the
  cities without a territory (first entry). **Severity: gênant at the export.**
- **A territory's kind has no date** (2026-12-25, met on Poland): one « Sorte » a record, while a land changes rank — the record 942, 1138 to 1320, says
  « Royaume » and was held by dukes in 1200. A map keeps its own rank, so 1200 can write a duchy; a synchronisation of « Rang » would then show the two as different.
  **Remedy**: the dev's call — a dated kind, or a record a period; until then, leave « Rang » unticked there. **Severity: à savoir.**
- **Left open by the review of CMS-803** (2026-12-25): the keyboard's focus is lost after « Réessayer » and after a search in Wikidata, on a place's form too; `lookupClient` still
  lives in `components/WikidataLookup/` though two forms read it. **Severity: cosmétique.**
- **Une fiche partagée par deux cartes leur impose le même nom** (28/12) : l'atlas écrit le nom de la base, pas celui de la carte ; Venise s'affichait « république de Venise » en 800 parce que sa fiche était celle de 1400. **Remède** : une fiche par état
  (« duché de Venise », n° 3984, pour 800), et relire les noms venus de la base avant de montrer une carte. **Sévérité : à savoir.**
