# Épique [CMS] — Les chaînes par territoires

## Contexte

Aujourd'hui la chaîne d'une ville passe par les personnes : ville → titre (personne + territoire) → maillon (titre →
titre) → … → titre souverain. Le dev (22/12, `~/Desktop/Refactorisation de la base….md`) la remplace par une chaîne de
territoires : la ville à une année est **sous l'autorité d'un territoire** ; chaque territoire porte sa **séquence
datée « sous l'autorité de »** ; la chaîne se calcule en remontant depuis le fief. Les titres et les maillons sont déduits, puis supprimés.
**Bloquant pour l'historien** : il ne saisit plus rien tant que la base n'est pas changée. Le but : la même chaîne,
juste, dans le CMS, le Cartographe (tracé et contrôle) et l'atlas.

## Les décisions du dev (22/12)

- **Un élément « sous l'autorité de »** (« un bloc ») : un territoire, ce qui est au-dessus (un territoire suzerain · **aucun**,
  souverain · **inconnu**), une date de début, une nature (de fait, hommage), les personnes en bonus. Un élément par
  suzerain, **jamais un par personne** (la Bretagne : souveraine, puis sous le royaume de France = deux éléments).
- **La fin d'un élément se saisit quand on l'a. Si on ne l'a pas, l’élément dure jusqu'au début du suivant** —
  elle ne se poursuit jamais dans le suivant ; le dernier, sans fin, dure jusqu'à la fin du territoire (`existsTo`),
  ouverte sinon.
- **Un interrègne** (l'Angleterre de 1649 à 1660) : une fin saisie avant le début du suivant laisse un trou ; dans le
  trou, aucun élément ne couvre la date — le territoire n'est pas proposé et sa chaîne finit « inconnu », jusqu'à ce
  qu'un élément y soit saisi (le Commonwealth, souverain). La frise montre le trou.
- **Indépendant ≠ inconnu** : « souverain » demande une lecture ; « inconnu » est l'état d'un territoire sans lecture.
- **Une fiche de ville vaut une année** (31 425 fiches, aucune fin) : le territoire choisi doit avoir un élément qui la couvre.
- **La liste de choix** (ville ou territoire, à une date) ne propose que les territoires dont un élément couvre la date.
- **Les sources ne conditionnent rien** ; un élément s'enregistre sans source.
- **Les titres et les maillons sautent** : ils se déduisent des éléments. DROP TABLE autorisé par lui, en dernier.
- **La recherche va territoire par territoire, de bas en haut ; la jonction** : le territoire où une remontée rejoint une
  chaîne déjà reconstituée pour l'année — au premier cran (deux villes du même comté) ou plusieurs crans plus haut ; tout
  ce qui est au-dessus est repris, jamais recherché deux fois.

**Ma décision, à ton regard** (la fin par défaut et les deux lectures gardées) : « le suivant » s'entend **dans la même
nature** — un élément de fait sans fin dure jusqu'au début de l’élément de fait suivant, un d'hommage jusqu'à
l'hommage suivant ; deux éléments de même nature et de même début sont **deux lectures** (histoire divisée, hachurée), qui
finissent ensemble au suivant. Les 21/12 restent : le de fait l'emporte, l'hommage compte seul à défaut.

## La terminologie (`files/plans/glossaire.md`, premier geste)

« sous l'autorité de » · « élément “sous l'autorité de” » (le bloc ; `authority-elements`) · « suzerain inconnu » · « jonction » ·
« la liste des territoires déjà recherchés pour une année, que les lots de recherche se partagent pour ne pas
rechercher deux fois le même territoire » (sans autre nom, le dev, 22/12) · « titre déduit » (territoire + élément + personne, lu, jamais stocké) · « personne en bonus ».

## Le modèle

- **Collection `authority-elements`** (nouvelle, sa propre table) : `territory` (vassal) · `answersTo` : `suzerain` |
  `sovereign` | `unknown` · `suzerain` (territoire, requis si `suzerain`) · `nature` (`effective`, `homage`) · `start`
  et `end` facultative (le champ de date historique de `fields/`) · `persons` (bonus : personne, depuis quand). Une
  collection plutôt qu'un tableau dans `territories` : le filtre « un élément couvre la date » doit porter sur une
  même ligne, et `cms:batch` la crée comme le reste.
- **`place-periods`** : `underAuthorityOf` (territoire, requis à terme) et `holderPerson` (personne, bonus) remplacent
  `holderTitle`. `holderName`/`holderQid` et les témoignages « holder » restent (la personne en bonus).
- **Gardes** : refus à l'enregistrement d'une boucle (A sous B sous A à une même date) et d'un suzerain qui n'existe pas
  à la date ; un territoire cité par un élément ou une ville ne se supprime pas (le modèle de `refuseRemovingCited`).
- **La chaîne** : un module pur de `core` (`territoryChain`) — depuis un territoire et une année, remonte les éléments qui
  couvrent l'année ; fins `sovereign` · `unknown` · `loop` (le `ChainEnd` existant) ; deux lectures donnent deux chemins.
- **Le filtre de la liste** : `filterOptions` asynchrone de Payload (renvoie un `Where`, vérifié dans `opensrc/…/payload/
  packages/payload/src/fields/config/types.ts:325`) — les ids des territoires couverts à la date de la fiche.

## La migration des données (« rechaînage »)

Un script idempotent `pnpm rechain` (`packages/cms/src/rechain/`), prouvé sur une copie (`sqlite3 .backup`,
`DATABASE_URL=file:…`), puis lancé sur la base, l'historien en pause :
1. chaque maillon vivant (2 370) → un élément : territoire du titre vassal, territoire du titre suzerain, nature, début
   et fin du maillon quand il en a une, la personne du titre vassal en bonus ; chaque titre souverain (359) → un élément `sovereign` ;
2. par territoire et par nature, triés par début, les éléments consécutifs au même suzerain **fusionnent** (les dix ducs
   de Bretagne = un élément, dix personnes) ;
3. un territoire cité sans aucun élément → un élément `unknown` depuis sa première année connue ;
4. chaque ville (29 299) : `underAuthorityOf` = le territoire de son titre, `holderPerson` = sa personne ;
5. **la preuve** : pour chaque ville à son année, la chaîne des éléments comparée à l'ancienne chaîne lue en territoires
   — tout écart est listé.
**Le rapport** (dossier ignoré `packages/cms/.rechain/`, transmis à l'historien qui arbitre) : les 4 maillons d'un
territoire vers lui-même (non repris), les 169 maillons d'une même personne des deux côtés (unions personnelles
possibles), les 58 titres souverains qui ont un suzerain, les 426 villes au détenteur seulement écrit, les villes sans
chaîne, les écarts de l'étape 5. La table orpheline `territory_links` (0 ligne, sans collection ni migration) est retirée.

## Les tickets, dans l'ordre

Chaque ticket : une branche depuis `main`, sa PR, `/review`, `/commit` (pratique de REPO-765 à CARTO-769). On commence
après la fusion de la PR #18 (CARTO-769), l'arbre ramené sur `main`. Numéros Jira donnés à la création.

1. **[REPO] Le vocabulaire et le plan** — le glossaire (ci-dessus) ; ce plan en `files/plans/cms/chains-by-territory.md`,
   lié depuis l'épique. *Codeur.*
2. **[CORE] Les éléments « sous l'autorité de » et la chaîne des territoires** — types `AuthorityElement`, fin saisie ou par défaut
   (même nature), trous d'interrègne, `territoryChain`, chemins multiples ; tests unitaires. Pur, sans CMS. *Codeur.*
3. **[CMS] Le schéma** — `authority-elements`, `underAuthorityOf`, `holderPerson`, gardes (boucle, suzerain absent,
   suppression), `cms:batch` qui l'accepte (`batch/batchFile.ts`, `unknownFields.ts`), migration écrite par
   `migrate:create`, son `down` relu, `migrateBase.test.ts` vert. Les titres restent, intacts. *Codeur.*
4. **[CMS] Le rechaînage** — le script, son rapport, sa preuve ; sur copie, puis sur la base (pause de l'historien,
   sauvegarde de `migrate`). *Codeur.*
5. **[CMS] La page d'un territoire** — une vue propre : la frise en couloirs (une bande par élément, un second couloir
   au chevauchement), la liste des éléments, « Ajouter un élément » (suzerain filtré par la date), les villes sous son
   autorité (l'outil `TitleCities` déplacé ici). *Codeur.*
6. **[CMS] La fiche d'une ville** — « Sous l'autorité de » filtré par l'année, la chaîne lue des éléments sous le champ,
   « Tenue par » réduit à la personne ; retrait de `HolderChain`, `ChainLinks`, `SovereignBox`, `saveHierarchyLink`,
   `saveSovereign` et de leurs tests. *Codeur.*
7. **[CMS] L'export et la fusion** — `links.json` remplacé par les éléments (`YEAR_CONTENT_VERSION` 14), `city.chain` en
   territoires et `holder` en personne (`CONTENT_FORMAT_VERSION` 11) ; `toContentChain`, `toContentLinks`,
   `toContentCity`, `readContent` ; `mergeRecords` déplace éléments et villes ; le seed de 1100. *Codeur.*
   → **Après 3, 4, 6 et 7, et le ticket 10, l'historien saisit de nouveau.**
8. **[CARTO] Le Cartographe sur les éléments** — `territorySuzerains` et `territoriesOfYear` lisent les éléments ;
   `cityLoad`, « Importer des pays », `cityVerdict`, `{Cities}` (la chaîne en territoires, la personne en bonus),
   `cities:alerts`. Preuve : sur 1400, l'arbre d'import identique avant et après, sauf les écarts du rapport. *Codeur.*
9. **[ATLAS] Le site et l'atlas** — les pages des sources (`vassalsIndex`, `sourcesIndex`, `sampleExport`) ; l'atlas lit
   la nouvelle version de `atlas.json`. Publication après l'export de l'historien. *Codeur.*
10. **[REPO] La recherche par territoires** — la liste des territoires déjà recherchés pour une année, que les lots se
    partagent (un module, son verrou, lu et écrit par tous les lots), la montée qui s'arrête à la jonction, les lots de territoires de `bilan_base.py`, la question « sous
    l'autorité de quel territoire » (ville) et « depuis quand, de quel territoire, quelle nature » (territoire), la
    personne en bonus ; `chasse.py`, `chasse_zone.py`, les prompts, les trois agents, `research-object.md`. Ne dépend
    pas de la base : **commence tout de suite**. *Second codeur.*
11. **[REPO] La saisie par éléments** — `build_saisie.py` émet de vraies opérations `cms:batch` (éléments, villes →
    territoire) ; `chain_check.py`, `chain_fix.py`, `rapport_html.py`, `rattrapage.py`, les gardes ;
    `research-enter-in-cms` et `research-bulk-entry` réécrites. Dépend de 3. *Second codeur.*
12. **[CMS] Retirer les titres et les maillons** — sauvegarde, migration qui supprime `titles`, `hierarchy_links`, leurs
    lignes et `holder_title_id`, le code et les tests qui restent ; ton accord au moment de le lancer. *Codeur.*

## Le partage avec l'historien devenu codeur

Il prend 10 puis 11 (les skills de recherche et de saisie, en Python, fichiers disjoints des miens), dans son arbre
`coder-2` (la règle du rôle) ; je prends le reste. Je lui envoie la liste des tickets dès leur création, et le format
`cms:batch` des éléments dès que le ticket 3 est fusionné.

## Vérification

- À chaque ticket : type-check, lint et tests du paquet, puis la gate entière et `/review` au commit.
- Ticket 4 : la preuve de l'étape 5 sur la copie — zéro écart hors rapport ; un retour arrière par la sauvegarde essayé.
- Ticket 8 : l'import de 1400 dans le Cartographe comparé avant et après ; `pnpm cities:alerts` comparé.
- À toi, dans le CMS (`pnpm dev:cms`) : la page du duché de Bretagne (deux éléments), la fiche de Nantes en 1400 (liste
  filtrée, chaîne affichée) ; dans le Cartographe : « Importer des pays » en 1400.
