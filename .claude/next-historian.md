# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/workspaces/find-sources/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/workspaces/find-sources/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ 26/12, 22 h 30 — REPRENDRE ICI : LES 421 DATES DE FIN DES TERRITOIRES DE 1400 (CMS-806)

Les 879 territoires de 1400 ont tous une date de début dans le CMS ; 421 n'ont pas de date de fin. Il veut des données cohérentes, un début et une fin,
**des nombres, pas de « dates fragiles »** ; rien à « reporter sur la carte » (le mot du codeur, pas le sien). La même chaîne : les livres de l'oracle (`historien-g2.py`,
`historien-q.py` dans `workspaces/draw-from-plate/1400/dates-des-territoires-2026-12-26/`), puis en ligne ; `lot.py` du codeur (une ligne `id début fin`, `-` pour sauter) ;
`pnpm cms:batch essai` puis `ecrire`. Les phrases des débuts : `sources-des-dates-par-l-historien.tsv`, dans le même dossier. Prévenir le codeur avant d'écrire.

## ▶ 26/12 — LE RÔLE DE L'HISTORIEN, DORÉNAVANT (le dev)

Tout se fait à partir des cartes. Une recherche de l'historien sert à **confirmer les cartes** qu'on dessine, rien d'autre : pas de chasse sur la base,
pas de listes, pas de questions à côté.

## ▶ 25/12 AU SOIR — LA BASE DU CMS VIDÉE DE SES RECHERCHES (ordre du dev, fait par le codeur)

Restent 844 villes de 1400, 178 territoires (cartes de la Pologne et de la Hongrie) et leurs liens, 3 cartes, 13 événements, 21 personnes. **Le dev ne veut plus
de recherche de livres dans la base.** Les ids des fichiers de saisie ne valent plus ; les six fusions n'ont plus d'objet. Ancienne base sur Acer :
`base-avant-de-virer-ce-qui-n-est-pas-polonais-2026-12-25.db`. Le détail : `.claude/next.md` et `files/plans/cartographer/map-rules.md`. Rien relancé.

## ▶ 25/12, 0 h 55 — EUROPE-MAP-AD, SEUL HISTORIEN (le dev : trop de tokens) : UNE ZONE À LA FOIS

Le dev a fermé 8b et 28. Les trois chasses en marche vont au bout : t-hongrie-croatie (pid 77325), t-italie (77518) et t-anatolie-caucase (19413).
Leurs files d'enchaînement, `suite.sh` et `file.sh`, sont arrêtées (0 h 50) : plus rien ne s'enchaîne seul. **Ensuite, une zone à la fois**, dans cet ordre :
t-balkans-byzance (cadre complété, `evidents.md` écrit le 25/12), t-levant-moyen-orient, t-egypte-maghreb, puis les secondes passes (Rus, Scandinavie, les lots vides),
puis iberie-07. Je relève les résultats de l'Italie et de l'Anatolie (sections 8b et 28 ci-dessous). Le chercheur reste en Opus tant que le dev n'a pas dit Sonnet.

**0 h 46, le disque s'est débranché** : l'Italie et l'Anatolie sont mortes ; Hongrie-Croatie avait fini (36 lots, `controle.md` : 5 lectures à deux niveaux ;
11 lots vides pour la seconde passe, `vides.py`). Oracle réparé à 0 h 50 (image détachée, vérifiée, `cli.ts start`, l'embed relancé). **Une seule file, détachée** :
`TMP/chaines-1400-ad/file-seul.sh`, son journal `file-seul.log` — italie-28, puis l'Anatolie, les Balkans, le Levant, l'Égypte-Maghreb, chaque zone sur ses lots
sans rapport. Morte (disque, oracle) : réparer, puis la relancer telle quelle, elle reprend où elle en est.
**Vers 7 h, LE DEV A TOUT ARRÊTÉ : trop de tokens.** File et chasses tuées pendant t-balkans-byzance (lots faits gardés). Ne rien relancer sans son ordre.
**2 h 49 : l'embed est fini**, 0 passage sans empreinte dans l'index ; « recall » voit les 48 livres du 24/12. Restent pour le prochain index (chasses arrêtées) : les deux Sell 1819.

## ▶ 25/12, 0 h 40 — EUROPE-MAP-8B S'ARRÊTE (l'ordre du dev) : MES ZONES ET LA COORDINATION SONT À REPRENDRE

**Mes zones de 1400**, les recherches seulement, rien dans la base. Plus aucune veille ne tourne : la session qui reprend remet les siennes.

| zone | où elle en est | la suite |
| --- | --- | --- |
| t-empire-ouest | 37 lots faits ; 110 villes sans territoire sur 370 (Provence surtout) ; 7 incohérences dans `travail/chasse-zone/controle.md` | 20 lots jamais approfondis (`--lots`, `--tours 20`), après les zones jamais cherchées |
| t-italie | 26 lots passés sur 29, les 3 derniers en cours, détachée | rien à lancer ; ses lots les plus vides ensuite (`vides.py`) |
| t-levant-moyen-orient (24 lots) | pas commencée | **à lancer quand l'Italie finit : rien ne l'enchaîne** |
| t-egypte-maghreb (13 lots) | pas commencée | après le Levant |

- Avant de lancer une zone : compléter son `resultats/cadre.tsv` (Gênes manquait à l'Italie et à l'Empire ouest) et écrire ce que l'on sait dans
  `1400/evidents.md` ; faits pour l'Empire ouest et l'Italie. La commande détachée est dans `1400/partage-des-zones-2026-12-23.md`.
- **Tournent seuls, détachés** : l'Italie ; `TMP/chaines-1400-ad/suite.sh` (Hongrie, puis Balkans) ; `TMP/chaines-1400-28/file.sh` (Anatolie, puis
  Scandinavie) ; l'embed des 48 livres (fin prévue vers 2 h 45 ; il est déjà mort deux fois sans bruit, `cli.ts start` le relance).
- Livres sans pages exploitables, indexés quand même : guichenon-1660, gudenus-1758. Introuvables libres sur archive.org : Papon t. 3, Cais de
  Pierlas, Trouillat t. 4, Valois (Turenne), Nijhoff t. 3.
- À vider à la fin : `TMP/chaines-1400-t-empire-ouest`, `TMP/chaines-1400-t-italie`.

## ▶ 25/12, 0 h 36 — EUROPE-MAP-28 : REPRENDRE ICI, L'ANATOLIE EN COURS, PUIS LA SECONDE PASSE DE LA RUS (1400)

**Mes zones de 1400** (partage : `1400/partage-des-zones-2026-12-23.md`). Les recherches seulement : rien dans la base, aucun export.

| zone | où elle en est | la suite |
| --- | --- | --- |
| t-scandinavie-baltique | 16 lots faits ; 38 villes ouvertes sur 165 | seconde passe, à la fin de la file |
| t-pologne-lituanie | 32 lots faits, 9 repris ; 92 ouvertes sur 320, dont 41 sans aucun territoire | sa liste de villes à corriger |
| t-rus-horde | 53 lots faits (24/12, 23 h 53) ; 28 questions du contrôle entre les lots, posées mais pas encore chassées | seconde passe : les lots les plus vides et ceux qui ont une question |
| t-anatolie-caucase | en cours depuis le 24/12, 23 h 53 : 3 lots faits sur 38 à 0 h 36 (04 à 06 tournent), cadre complété | relire ses réponses |

**La file tourne seule, détachée, une zone à la fois** : `TMP/chaines-1400-28/file.sh`, son journal `file.log`. Elle s'arrête si l'oracle (code 2) ou le
modèle (code 3) tombe. **Mes veilles meurent avec la session.** **Rien ne lance t-levant-moyen-orient ni t-egypte-maghreb** (zones de 8b, sa section du 25/12) : à lancer après t-italie. À la reprise, dans l'ordre :

1. Lire `file.log` et `chasse_zone.py etat 1400 <zone>` ; l'oracle : `oracle_status.py`. Un maître mort peut laisser des lots orphelins :
   `ps -axo pid,command | grep "lancer 1400 t-"` avant toute relance.
2. **Relancer avec `--lots`, limité aux lots sans rapport** (`travail/reports/<lot>-chasse.json`), dans la dernière partie de `file.sh` : sans cette option, la
   zone reprend d'abord les lots déjà faits. `--tours N` ajoute N tours, ce n'est pas un total. Un nom par lot, jamais `for x in $VAR` sous zsh.
3. **L'embed** : 79 377 passages (les 48 livres du 24/12) n'avaient aucune empreinte, il est mort deux fois sans bruit. Il tourne depuis 23 h 09 (31 616 faits à 0 h 36),
   fin prévue vers 2 h 45 ; **plus personne ne le surveille** (8b et 28 fermées à 0 h 40). Le contrôler (`oracle/data/embed-run.log`, `points_count` vers 1 751 000) ; mort, `cli.ts start` le relance. **La seconde passe
   de la Rus attend sa fin.**
4. Au prochain index, chasses arrêtées : les deux `sell-1819-geschichte-herzogthums-pommern-*`.

**L'oracle muet après un décrochage du disque** (réparé le 24/12 à 23 h 09) : prévenir les autres sessions, `cli.ts stop`, `kill -9` si Qdrant reste, `hdiutil
detach` du disque de l'image, `hdiutil attach -nomount` et `diskutil verifyVolume`, `detach`, `cli.ts start`.

**Corrigé dans `1400/releve.json`** (sous verrou, chaque lien avec sa citation, rien de supprimé, copies d'avant dans `resultats/`) : l'État teutonique souverain
de fait ; la Poméranie et Cammin à l'Empire ; Wieluń à la Pologne ; Drohiczyn à la Mazovie ; Dobrzyń en gage à l'Ordre ; la Nouvelle-Marche au Brandebourg ;
Moscou, Tver et Riazan souverains, la Horde en « homage » ; Nijni à Moscou ; Mourom à Riazan jusqu'en 1402 ; la Volhynie et Tchernigov à la Lituanie.

**Avant toute saisie** : les rapports des lots gardent leurs anciennes chaînes. Les villes à reprendre une par une et les témoins d'une autre époque sont
dans `resultats/a-verifier-avant-saisie-2026-12-24.md` des deux zones (Pologne-Lituanie, Rus). Ma mémoire est une alarme, pas une preuve : le livre a
contredit plusieurs de mes alarmes. La Scandinavie-Baltique n'a pas encore été relue ainsi.

## ▶ 24/12, 23 h 15 — EUROPE-MAP-AD ENDS (69 %) : 1400 BEING RESEARCHED BY THREE HISTORIANS — THE RESUME POINT

**First, at the resume**: `ListAgents`; tell europe-map-8b and europe-map-28 that the new ad session dispatches again
(8b holds the coordination meanwhile, told at 23 h 15). Read `1400/partage-des-zones-2026-12-23.md` (the zones, the rules, the
books waiting for an index, the entry rule).

- **In the base (23/12)**: France 1400 (150 towns « établi », 54 territories, 104 elements) and the British Isles 1400 (155 towns, 65
  territories, 95 elements). Not exported (the coder: not before the other towns have their territory). The scripts used, the
  coder's to bring into the code (next.md, REPO-788): `1400/royaume-de-france/resultats/correction/scripts/saisie_corrigee.py`,
  `1400/t-iles-britanniques/resultats/correction/saisie_zone.py` (kinds, English names, starts raised to the suzerain's, towns
  only under an element in force) and `amalgame.py` (the doubles joined in `releve.json`).
- **Research of 1400, nothing entered (the dev: the entries later, apart)**: done — t-iberie, t-france-hors-contour, t-empire-est,
  t-empire-ouest (8b), t-scandinavie-baltique and t-pologne-lituanie (28, Poland corrected in `releve.json`, the Teutonic Order
  sovereign de facto). Running at 23 h 15 — mine: t-hongrie-croatie (lots never hunted, `TMP/chaines-1400-ad/suite.sh`, detached,
  then t-balkans-byzance, then the emptiest lots deepened with 20 rounds, then iberie-07); 8b: t-italie, then t-levant-moyen-orient,
  t-egypte-maghreb; 28: t-rus-horde (corrected: Moscow, Tver, Riazan sovereign, the Horde in homage; Nijni under Moscow; Mourom
  under Riazan until 1402), then t-anatolie-caucase. Where each stands: `chasse_zone.py etat 1400 <zone>`.
- **Cover before deepening** (24/12, 1 h): a relaunch without `--lots` re-hunts the lots already stopped first, 10 more rounds each;
  relaunch with `--lots` of the lots without a report (`TMP/chaines-1400-ad/neufs.py <zone>`); deepen with `vides.py <zone>`
  (lots with 5 towns or more without a territory), `--tours 20`.
- **The embed of the 48 new books** died silently at 0 h 56 and 21 h 11 (Ollama EOF); restarted by 28 at 23 h 09, ~3 h, watched by
  28; « recall » sees those books only once it ends. Then: a second pass of the Rus on its emptiest lots. Two books wait the next
  index (the two Sell 1819, Pomerania): one `index build`, every hunt stopped first (SIGTERM to the masters).
- **The Acer disk dropped three times** (23/12 3 h 03 and 15 h 30, 24/12 ~21 h and 23 h 05): each time the masters die, the lots
  are orphaned, the Qdrant image detaches; repair = Qdrant killed, `hdiutil detach` the orphan image, `cli.ts start`, then each
  relaunches. To say to the dev: a port, a cable or an enclosure — his hand.
- **Waiting for the dev, in this session's own words**: the six merges of duplicate territories (auto mode refused them, his
  « Ok » came through the coder): `pnpm cms:merge territories` 1608←1653, 1731←1773, 1732←1774, 454←2161, 449←2155, 680←104
  (`workspaces/enter-in-cms/doublons-territoires-2026-12-24.md`; 2161 and 2155 are mine).
- **Before any entry of a zone, weigh it** (the dev: no sovereign rule, a balance): its figures (towns without a territory: Empire
  west 30 %, British Isles 37 %, Iberia 19 %, Poland 92 open of 320 after its pass), its `controle.md`, its `a-verifier-avant-saisie`
  list; Poland-Lithuania and the Rus are entered from their corrected lists, town by town, as France. Check every territory to create
  against the CMS's names before `ecrire` (my two doubles of 23/12).
- **Still to note on EHA-799**: once iberie-02 and iberie-07 have gone to the end (the coder's request).
- **To tidy at the end of the hunts**: the empty `index/bibliotheque-texte` folders (below), the `TMP/chaines-1400-*` folders, the
  `charge.sh` measure (`TMP/chaines-1400-ad/charge.log`, kill it).

## ▶ 23/12, ~17 h 30 — LA BASE EST LA SEULE SOURCE DE VÉRITÉ, CONTRIBUÉE PAR LES CARTES ET PAR LA RECHERCHE (le dev)

> The dev, 23/12: the maps are being drawn fast (kingdoms, empires, duchies), faster than the research; a feature (the
> coder's, CARTO-794, the maps synchronised into the base; CARTO-793, an element « proposed » by a map) puts what the maps
> are made of into the base. **The base is the one source of truth**, fed both by the historian and by the Cartographer's
> synchronisation. So when the chains are entered, many territories will already be in the CMS, some of them created from the maps.

What it changes for the entry (to hold at every `cms:batch`): **reuse the CMS's territories** — the base's, whatever made
them (some will have been created from the maps by the coder's synchronisation; the entry never reads a map) — by QID, then
name, never a second record; a territory a reading names that the base holds under another
name is the same territory (merge by `pnpm cms:merge`, never a second record — 76 duplicates are already to sort with the
coder, CARTO-794). An element **read in a work** is entered beside the map's « proposed » one; the proposed one only counts
where no read one is in force (the coder, CARTO-793). The saisie scripts (`build_saisie.py`, `saisie_periodes.Base.territory`)
look a territory up by QID then by one name: a map's territory with no QID and another spelling is missed — check the
« territoires créés » of each `essai` against the base before `ecrire`.

**What the coder said of it (23/12, ~17 h 45)**: CARTO-794 does not run yet; today only the Cartographer's « Ajouter au CMS »
creates a territory, one at a time, at the dev's click. It will create territories (French and English names, rank, Wikidata
when known, start and end) and « sous l'autorité de » elements from the map's suzerain, marked « proposé ». It finds a
territory already there **by identifier only** (the Wikidata, else the CMS id the map carries), never by name — the dev's
call. **So, at my entry**: search by Wikidata first (`cms:batch` matches a territory on that field alone); without one, search
the CMS by French then English name, check it is the same entity (rank, dates) and use its id — else `cms:batch` creates a
double; put the Wikidata whenever it is sure (some Cliopatria QIDs on the maps are wrong); mark nothing « proposé ». The 76
duplicate names are to sort with the coder before the first synchronisation, the list shown to the dev before any merge.
He asks a pause before any migration, and warns before the first synchronisation of a whole map. **Corrected the same
evening (the dev's call)**: no interdiction in the synchronisation — the dev may replace a suzerain read in a work by the
map's, value by value, by hand; nothing is replaced unless he ticks it. The migration is done (23/12, ~17 h 30 local): a
territory has a short name and a colour, an element « Proposé, à vérifier » and the map that proposes it — **left empty in my
entries**. The base before it: `packages/cms/.backups/` (23/12, 16 h 26 UTC).

**No sovereign rule — a balance (the dev, 23/12, ~23 h 30)**: _« il n'y a pas de règle souveraine. Ce que l'on a défini est une
balance, un équilibre … il faut faire preuve d'imagination et d'audace … ce qui s'applique très bien à une certaine époque, à un
certain endroit, peut complètement varier à un autre »_. The 50 years, the rounds, the proofs are weighed zone by zone, with its
figures, before its entry. To see with him on the morning of 24/12: the three historians' research of the night, zone by zone.

**To tidy once every hunt of 1400 has ended** (the coder, 24/12, 1 h 10): the empty `travail/chasse/<lot>/index/bibliotheque-texte/`
folders I created in the 417 lots (a workaround of REPO-799, fixed since) — remove the empty ones only (`find … -type d -empty`), and
the `travail/chasse/<lot>/` folders left empty with them; the TMP folders `chaines-1400-*`.

**Three historians on 1400 since 23/12 ~17 h**, research only, the entries later and apart: the zones in
`/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/partage-des-zones-2026-12-23.md` (europe-map-ad dispatches, the
others come to it with any problem; it goes to the dev only with what it cannot settle).

## ▶ 23/12, 2 h 20 — EUROPE-MAP-AD : SES MOTS À LA FIN — « CE QUE JE VEUX, C'EST DES CARTES »

> _« Moi je vérifie rien du tout. Moi je vais pas lire une liste de trucs … Ça fait 3 mois que je lis des documents. Moi ce
> que je veux c'est des cartes. »_ He will not read the corrected list. Next session: start from what he wants, the maps;
> the France 1400 data stays as it is (list corrected, nothing entered), its entry is not to be put to him as a reading.

## ▶ 23/12, ~1 h — EUROPE-MAP-AD : LA FRANCE 1400 CORRIGÉE, LA LISTE À MONTRER AU DEV

- **The hunt of France 1400 finished** (22/12, 23 h 32, 33 lots, the coder's corrected `chasse.py` from fr-14). Then, on the
  dev's order (the coder's note `1400/royaume-de-france/resultats/note-pour-l-historien-2026-12-22.md`), the correction by
  territory: 28 packets (`resultats/correction/paquets/`, F = false, D = doubtful, S = without a territory) read by agents from the books
  through the oracle (`resultats/correction/consigne-lecteur.md`), every quotation re-checked by script (`resultats/correction/scripts/verifier.py`).
- **The corrected list**: `resultats/liste-corrigee-2026-12-23.md` (.tsv) — 151 établi, 111 douteux, 69 sans réponse; a proof is a
  quotation found word for word, its passage dated within 50 years of 1400. **To show the dev first, then the new coder session.
  Nothing entered in the base before he has seen it.** Its end lists what is to decide (the Dauphiné read twice, Normandie, the
  bailliage royal d'Aurillac, two dubious sheets).
- **The doubles merged** (the dev's table): 203 → 192 territories, then the list of the territories already researched for 1400
  corrected: 152 relus with their proven links, 12 renamed, 64 set aside (`non_prouve_1400`); copies before in `resultats/correction/`.
  **No lot relaunched**: the coder must check the new fields first.
- **Sources entered** (the dev, through the coder): 10111–10113 (Cliopatria, GISCO LAU 2021, Natural Earth), 10114–10126 (the 13
  maps of 1400-sans-gisco), 10127–10129 (three maps of 1500). The 1500-sans-gisco map is refused by the dev; about fifty 1500 maps
  will come from the next coder, with sources to enter.
- **The disk Acer drops often** (20 h 23, 23 h 01, 23 h 02): the oracle's image goes with it; repair = stop Qdrant, `hdiutil
detach` the image's attachments, `cli.ts start`. The dev's order: notify him when the disk is unplugged.
- **His orders of the evening**: answers short, vouvoiement, no talk of price, no interpretation — obey the orders; never install
  a detached guard unasked (auto mode refused it, he did not ask).

## ▶ LA REPRISE — 22/12, 17 h — EUROPE-MAP-AD : LES CHAÎNES RECRÉÉES PAR LA RECHERCHE, ZONE PAR ZONE

> This section replaces every older one below for what comes next. Read it first; the older ones only on demand.

**The dev's briefing (22/12, afternoon)**:

- The chains are **recreated by my research**, never by `pnpm rechain` nor by the correction mode (`bilan_base.py`, the old
  lots of `1400/correction/`): those start from the chains based on persons, and he refused both.
- **What I have**: the persons, the sources, the territories. **The links (« maillons ») and the titles go** (CMS-784, the
  coder's next ticket: he asks me for a pause before writing in the base).
- **My entry is in the territories**: each one's timeline of « sous l'autorité de » elements — the territory above, start, end,
  sources; the person is a bonus. Then each city is put under the authority of its territory.
- The base was emptied of its elements on his decision (0 element, no city under a territory): that is not a defect.
- **His go (22/12, ~16 h 30), he may be away; the coder is there for feedback**: zone 1, the kingdom of France in 1400, launched
  at 16 h 34: `chasse_zone.py lancer 1400 royaume-de-france` (pid 71228, log `TMP/chaines-1400-france/chasse-zone.log`).
  Zone `1400/royaume-de-france/` (`fiche.md`): the 331 sheets of 1400 inside Poole 1902 map 56's contour (`france-contour` v4),
  33 lots of ten (`fr-NN`), name, QID and position only; `cadre.tsv` France, England, the Empire, Navarre. Measured cost of a
  lot on 21/12: ~1 $ and ~3.5 min of model a town, so ~330 $ and ~6 h for the zone with three lots at once. Where it stands:
  `chasse_zone.py etat 1400 royaume-de-france`. Then: `build_saisie.py`, the report, the two guards, the gate, `cms:batch`
  (pause asked by the coder before CMS-784's writes).
- **His order (22/12, ~17 h)**: the research of the whole year 1400 first, every city of the map, **nothing entered before**;
  then my feedback. The 13 other zones were queued after France by `TMP/chaines-1400-france/suite.sh`, **stopped on his word at ~17 h 20**
  (relayed by the coder: the cost measured is ~12 $ and ~40 min of model a lot, so ~5 400 $ and ~100 h for the year — he finds it
  abnormal; the coder looks where the calls go). **No other zone is launched without his go.** Their lots wait in `1400/t-<zone>/` (`fiche.md`, `resultats/cadre.tsv` — the
  sovereigns from what I know, their QIDs checked on Wikidata, to compare with the maps), 417 lots of ten, built by
  `zones.py` (modern country, nearest known when none). My first estimate (~3.7 $ a lot, ~32 h) was taken before the lots finished: wrong. **The coder (d2) asked**: no CMS server, `pnpm migrate`, `cms:batch` nor export
  until his next message (CMS-784's migration is in `main`, his go pending).

**The 14 zones, in the order proposed** (territories · cities of 1400): 1 Royaume de France 149 · 337; 2 Îles Britanniques
143 · 309; 3 Péninsule Ibérique 128 · 427; 4 Saint-Empire ouest 300 · 390; 5 Saint-Empire est 188 · 295; 6 Italie
185 · 291; 7 Hongrie et Croatie 76 · 357; 8 Pologne et Lituanie 54 · 324; 9 Scandinavie et Baltique 32 · 166; 10 Balkans et
Byzance 57 · 326; 11 Rus et Horde d'or 41 · 523; 12 Anatolie et Caucase 68 · 375; 13 Levant et Moyen-Orient 54 · 242;
14 Égypte et Maghreb 21 · 129. A territory is counted where most of its cities are (149 straddle two zones or more); 540
territories have no city and no zone yet, to place by their name; France / Empire was cut by longitude, the books correct it;
Empire west / east at 10.5° E.

**The hunt now looks for the dates** (coder, `d6c1f979`, `11c55598`): Wikidata first (`premiere_passe.py`), then a question to the
books; an element left without a start is entered « vers » the year read, with its remark. A hunt may end in exit 1 with date
questions open: its report is written all the same. A new script takes its paths from `.claude/skills/_lib/places.py`.

**The oracle** answers (1 671 599 passages, none without an embedding, no book out of the index). When `start` says « no
mountable file systems »: `hdiutil info`, `hdiutil detach` the orphan attachments of `qdrant-store.sparsebundle`, `hdiutil attach
-nomount` + `diskutil verifyVolume`, then `cli.ts start` (done on 22/12, volume sound).

**The drive**: 13 deviations, none touched — 2 PDFs out of the model in `atlas et livres/livres/`, 11 folders to empty (`TMP/pages-essai`,
`TMP/pages-livres`, `TMP/repo-764`, `1400/correction/travail`, seven `500/*/travail`).

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 22/12, 1 h 20 — EUROPE-MAP-CD : EN ATTENTE DU NOUVEAU MODÈLE DES CHAÎNES

1. **Stand-by, his order**: no entry of a chain in the base until the coder has refactored it. **The new model (the
   dev, 21-22/12)**: a city at a date is « sous l'autorité de » a territory; a territory carries a **dated sequence** of
   « sous l'autorité de » elements (suzerain territory, start, end, nature, sources, a person **as a bonus**), entered as
   readings come, its history on the territory's page. The **timespan** of an element decides which territories a city
   or territory at a date may choose, at every level, **starting from the fief**. Titles (person + territory) and
   hierarchy links (« Maillons ») become obsolete: a title is rebuilt from an element, a link deduced by climbing the
   elements. « Tenue par » keeps the person alone, as a bonus. Example: sheet 22025 (Jean II de Bretagne). Base, city
   page, territory page, the research and entry skills, and the Cartographer's chains are the coder's (tickets to come
   from this conversation). The base today: 2 843 titles, 2 370 links (2 294 effective, 76 homage), 29 299 sheets
   through a title, 8 104 lines on titles; the `territory_links` table is empty and used by no code.
2. **What the research flow lacks for that model** (read in the code, 22/12): no registry of the year's established
   territories shared between lots (each lot re-climbs; `chasse_zone.py` only flags incoherences after); the climb stops
   only at the frame, a sovereign or level 6, never at a territory already established; `bilan_base.py` makes lots of
   towns, no lot of territories; a town's question is the holder (a person), not « under which territory »; the climb
   follows a lord or a title; no start and end of an element; `build_saisie.py` compares with the titles (`cms_chain`)
   and its `liens.json` enters nowhere. **Within one lot** a link is already asked once for all its towns. **Then**: the
   research starts from the city sheets of the 5 existing maps, territory by territory, a territory never researched
   twice (Nantes and Rennes share « duché de Bretagne → royaume de France »). A guide of what the base keeps and drops is
   to come from him.
3. **CMS-770, done in the base (21-22/12)**: 385 cities from Wikidata (inception ≤ 1400, one per empty 30 km cell), then
   178 in Iran, the Gulf, Mesopotamia, the Golden Horde, Egypt, the Maghreb and Libya, each **attested by a passage of a
   book on disk**; 41 false matches dropped. **4 492 sheets in 1400**, exported (`years/1400.json`, `links.json`), **not
   committed**: the tree is on the coder's branch (CARTO-769) — commit when it is back on `main`, on his word (it changes
   the published 1400). Still near-empty: northern Scandinavia and Finland (no book on disk). Files and scripts:
   `workspaces/enter-in-cms/densite-1400-2026-12-21/` (`fiche.md`). 41 cells hold two added cities (cosmetic, left).
4. **The trash of the 2 370 hierarchy links** (his « supprime tout ») was stopped by him before it ran: nothing binned.
   It waits for the new model and its guide.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 21/12, ~6 h — EUROPE-MAP-CD : 1400 ÉCLAIRCI ; LES VILLES À AJOUTER ; LES TERRITOIRES

**His decisions (20-21/12)**: the territory counts, not the holder (people are incidental); an **even density of
cities** across Europe — thin the swarms, **add cities where they are missing**. Never « tu as raison ». Don't send the
coder rules or doubts: search books, make the flow work.

1. **Done, in the CMS (21/12 ~5 h 30)**: 6 793 sheets of 1400 put in the bin (one city kept per 30 km cell — capital,
   then large city, then the city named after its territory, then the most sourced); **3 517 left**; essai and ecrire 0
   refusal, `verify_batch` OK. Lists: `workspaces/enter-in-cms/eclaircir-1400-2026-12-21/` (`gardees.tsv`,
   `a-la-corbeille.tsv`, the batch file). **Not exported, not committed** (it changes the published 1400: his word).
2. **Added (21/12 ~16 h 30), his order « Russia, the Near East, the Caucasus »**: 412 sheets of 1400 in the empty 30 km
   cells — Russia, Ukraine, Belarus, Lithuania, Georgia, Armenia, Azerbaijan, Syria, Lebanon, Israel-Palestine, Jordan,
   Iraq, Egypt, Libya — from Wikidata (inception P571 or earliest record P1249 ≤ 1400), one a cell, the earliest; 317
   places created, 95 reused; no holder (red, « à lire »), a line « importance » on source n° 17 (Wikidata) with the
   year read. `ajouts-1400.json`, essai and ecrire 0 refusal, `verify_batch` 729/729; **3 929 sheets in 1400**; exported
   (not committed: the tree is on the coder's branch of PR #14 until merged). **Still missing**: Iran, Turkey, Algeria,
   Morocco, Finland (Wikidata timed out: split by boxes, `TMP/eclaircir-1400/wd_est.py`, `wd_russie.py`), and France
   (150 cities for the kingdom).
   **Skills renamed (PR #14, REPO-765)**: `research-bulk-entry`, `research-find-sources`, `research-enter-in-cms`,
   `research-peoples-and-territories`, `research-archive-map-sources`, `research-create-data-mention`,
   `research-manage-external-drive`, `cartographer-draw-from-plate`, `cartographer-draw`, `cartographer-clean-map` — the
   paths in the older sections below are the old names. **The dev's orders of 21/12**: never talk to the coder unasked;
   the date margin is a value he gives per research, never written in the code.
3. **The territories' hunt** (REPO-764, merged as PR 12 and 13): `c-territoires-02` (the 15 broken chains with their names in
   the books' languages) gives partial answers only, all refused by the judge — the works state a link at a date
   (Benussi p. 449: Pazin to the Habsburgs in 1374), not « in 1400 ». A persistence rule was proposed, then **refused by
   the dev**. The books are on disk (Czoernig, Theiner III, Tresham 1828, Miller, Setton…); added: Farrell 1891, Engel
   1807, Tiraboschi III. **Gallica blocked by Cloudflare** at the third call (5 s apart, 21/12 ~4 h).
4. **The city hunts of 20/12** (7 lots of broken chains + Pazin, Putzger p. 44 frames in `resultats/correction/resultats/cadre.tsv`):
   103 places, 29 holders read, all « à décider » (questions still open up the chain) — nothing enterable.
5. **The base**: 1 430 links and 144 titles before 1350 have no end date and count as active in 1400 (`cms_chain`,
   `titles_for`): the dev's decision (point B), not taken.
6. **The disk Acer dropped again** (21/12 ~2 h 35): orphan Qdrant killed, image detached, `cli.ts start` — green.
7. **To delete** (`outils/vider-tmp`): `TMP/perimetre-hre/`, `TMP/cadres-1400/`, `TMP/cartes-du-dev-1400/`,
   `TMP/territoires-1400/`, `TMP/eclaircir-1400/`.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 18/12, 7 h 50 — EUROPE-MAP-CD : L'ORACLE EN COURS D'EMPREINTES

L'oracle : l'`embed` tourne (pid 76173), 294 720 passages sur 1 581 393, environ 51 h restent ; ne pas l'arrêter. La
chasse du Saint-Empire (correction de 1400) attend qu'il ait fini. Les livres sans pages restent à retirer de l'index,
selon son ordre.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 17/12, 17 h 40 — EUROPE-MAP-4D : POINT DE REPRISE — L'ORACLE, PUIS LA CHASSE DU SAINT-EMPIRE

1. **The oracle first.** `node oracle/src/cli.ts start` (Node 24). It is reindexed on the paged texts (1 668 715
   passages, 1 392 127 with their page), but **1 580 316 passages have no embedding**: `recall` sees ~5 % of the
   texts, `search` sees all. `embed` fails after each batch with `fetch failed` / `ECONNRESET` — Ollama computes the
   batch, the next request is cut; not Qdrant at rest (four `pointIds` after 0–15 s idle all answer), not memory
   (37 % free). Cause not found: for the coder (the oracle's code). Rate measured on one run of 64 passages: ~5
   passages/s, so ~3.5 days for all.
2. **Then the hunt of the Empire**, the correction of 1400 (`workspaces/find-sources/1400/correction/`, its `fiche.md`):
   `bilan.md` written (10 310 sheets, 787 lots; the Empire 304 lots, 3 951 places); launched at 16 h 51 on the dev's
   order, stopped at 17 h 05 (the index predated the pages); resumable:
   `nohup python3 -I .claude/skills/bulk-entry/scripts/chasse_zone.py lancer 1400 correction --lots "$(cat …/1400/correction/travail/lots-hre.txt)" > …/1400/correction/travail/chasse-zone-lancement.log 2>&1 &`.
   Cost measured on the only hunt done (G2-burgondes, 500): ~$33 and ~85 min a lot.
3. **The judges**: the four blind spots of `fiabilite-correction-1400.md` § 1 are handled in the tree, uncommitted (the
   coder's: `juge_sens.py`, its tests, `chasse.py`, `blocages.py`; tests green). Missing against the plan: tests on its
   real cases (Tripathi, « alkhon », Zeuss, Carpentras) and the replay of the lots read by hand.
4. **The pages**: 1 486 of 1 592 (the four Csánki by OCR, `TMP/pages-livres/ocr/`); **106 books still without pages**.
   Anselme t. VII, Zurita, Drivok, Petoyan: the archive.org copy is not our text (15–36 % common words); Bidlis: no
   printed numbers; Ibn al-Athir 1: no PDF; Amari, Broussillon, Longnon: other volumes.
5. **The disk**: the seven `travail/` of 500 to empty when the dev says so.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 17/12, 16 h 20 — EUROPE-MAP-4D : POINT DE REPRISE — LES PAGES DES LIVRES, PUIS 1400

**His order for the next session (17/12, 16 h 15)**: a fresh session does **two things at once** — (1) finish the pages
of the books by OCR, **fast, in the background, never blocking the rest** (his words: _"on va y passer des jours ?"_ —
no); (2) **start the correction (rattrapage) of 1400**, by the plan `files/plans/historian/fiabilite-correction-1400.md`
and `/find-sources` in correction mode (`bilan_base.py 1400` ➔ `chasse_zone.py lancer 1400 correction`).

**The pages (his order of 16/12 17 h 55: every book of `atlas et livres/livres` carries its printed pages)**:
**1 482 of 1 592 done** (`=== page N ===`, text unchanged and proved book by book, or replaced by a paged edition with
the old text kept as `texte-avant-pages.txt` — his call: "garde le texte déjà trouvé"). Everything is told in
`/Volumes/Acer/atlas-historien/TMP/pages-livres/etat-historien.md` (the tools, the logs, my errors). **110 left**:

- **By OCR (macOS Vision)**: `TMP/pages-livres/ocr/ocr.swift` (compiled to `ocr/ocr` — check it compiled), page images →
  text per page, the printed number read at head or foot and confirmed by its neighbours. First the four Csánki
  (PDFs, image only, at `dspace.bcucluj.ro/bitstream/123456789/165215/{6,1,2,3}/BCUCLUJ_FG_59690_{1890_006,1894_007,
1897_008,1913_009}.pdf` — two Csánki folders are duplicates of vol. II: `csanki-1894-magyarorszag-…-2` and
  `csanki-1894-tortenelmi-foldrajza-2`), then the books numbered in part (Anselme t. VII, Zurita 1579 by folios,
  Drivok, Petoyan, Bidlis, Ibn al-Athir/Richards 1).
- **A loop may still run**: `boucle-hocr.sh` (archive.org hOCR, ≥ 60 % common words; `hocr.log`) — let it end.
- **Gallica**: works only in his Chrome (SRU, `/services/Pagination`, `fN.texteBrut`), **one page every 5 s at most**
  (0.4 s triggered Cloudflare's Error 1015 on 17/12); of ours it has only Broussillon **t. II** (ours is t. I),
  Anselme and Longnon (volumes to check).
- **~85 without any free paged copy** (modern books under copyright, loan-only archive.org items, web pages): a list
  « pas de copie paginée disponible » with the reason of each, then stop searching them.
- **At the end, once**: the oracle's index rebuilt (`index build` then `embed`, Node 24) and the oracle restarted; the
  coder's `pages_livre.py`, `find_book.py` (pages at download), the oracle's roman pages: uncommitted, his to commit.
- **3 blogs never cited** (domingo-grandesbatallas, fontenla-2022, lineasdeltiempo-2019): out of the library — my call,
  given by him.

**For the coder** (told): `has_pages`/`is_mark` take a text line « page 12 » for a mark (13 books declared paged that were
not); the Acer disk (enclosure RTL9210B) drops when the Mac is moved — he replugs, I resume.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 16/12, 16 h 30 — EUROPE-MAP-4D : SES DÉCISIONS DU JOUR

- **Nothing of a map is pushed until the map is drawn in the Cartographer.** The dev may draw 500 himself (it is not
  large). **The 500 export (`d0bcd26c`) is committed and pushed after CARTO-736**: he will use that ticket to import the
  peoples I entered.
- **More maps is better**: the zones `asie-du-sud` and `asie-centrale` of the cartothèque need no confirmation.
- **The order**: the zones' research (the four Inde–Asie centrale lots, the frame of 500, the Gaule), then the citations
  of 13–14/12 re-checked by `juge_sens.py`.
- **17/12, his order since 16/12 17 h 55: nothing but the pages of every book** (`TMP/pages-livres/etat-historien.md`).
  After it, to know: CARTO-736 is committed (`b788f265`); « Importer des pays » lists only the territories present at the
  map's year, so the 145 territories of 500 (n° 1898–2042) appear only once dated (`existsFrom`/`existsTo`) or once
  their titles and links are entered by the usual flow.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 15/12, 21 h 35 — EUROPE-MAP-22 : POINT DE REPRISE — LES PEUPLES DE 500 DANS LE CMS, L'INDE ET L'ASIE CENTRALE LUES

**Le ticket de tout ce chantier : REPO-733** (le flux de recherche, ses retours de Claude Desktop, la passe G2, les manques
d'outils — commentaires 1 à 7). **Sa méthode, dite par Claude Desktop** : G2-burgondes est le lot témoin, une correction à la
fois, G2 relancé et comparé ville par ville ; **pas de 500 entier tant que G2 n'est pas propre**. Ce qu'il a déjà en cours (à ne
pas remonter) : les pages imprimées, la phrase datée d'une autre année lue comme raisonnement, les partielles dans `climb()`,
les tours à vide, le roi rendu au lieu du royaume (décision du dev à venir).

**Fait le 15/12** : 146 territoires de peuples de 500 dans le CMS (n° 1898-2042 ; les fichiers dans
`workspaces/enter-in-cms/territoires-500-2026-12-15/`) ; export **`d0bcd26c` commité, non poussé**. `500/peuples.tsv` : 146
peuples ; `plan-de-dessin.md` et `peuples.md` régénérés. La zone **`500/inde-asie-centrale/`** : `fiche.md` (le plan), quatre
rapports `travail/reports/L1…L4` (contrôlés à la main : 213 citations retrouvées mot pour mot), `travail/a-lire.jsonl`.
**La Gaule 500** : les choix du dev appliqués (`gaule/resultats/arbitrages.json`, Carpentras burgonde) — **rien saisi** ;
restent Belley, Bâle, Saint-Malo (« chercher encore »).

**La suite** : (1) les cases « à lire » des quatre lots (rois pallava, ruanruan, hephtalite ; capitales ; **les limites**) et
les ouvrages de `a-lire.jsonl` (Schwartzberg en texte, Bakker, Rezakhani, Sastri, Munro-Hay) ; (2) le cadre de 500 complété
(Alamans, Sassanides, Anglo-Saxons, et l'Asie) ; (3) **le Cartographe** quand le dev le dira (CARTO-736 « Importer des pays »,
au codeur) ; (4) saisir la Gaule quand G2 sera propre. **À savoir** : `audit_lot.py` et `juge_sens.py` ne lisent pas les
rapports de peuples (PASS sur 0 contrôle — REPO-733, comm. 7) : contrôler les citations par script en attendant.
**Non poussé** : `d0bcd26c` — après CARTO-736 (sa décision du 16/12, plus haut).

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 15/12, ~10 h — EUROPE-MAP-F5 : POINT DE REPRISE — LE FLUX DE RECHERCHE EST REFAIT

**À LA REPRISE, EN PREMIER** (le dev, 15/12) : le flux de recherche a été refait avec Claude Desktop (`af54b8db`, non poussé) ;
**la nature des mises à jour sera décrite dans un `README.md` à la racine de `.claude/skills/`** — le lire avant toute
recherche, puis `/find-sources` (réécrit) et `files/plans/historian/fiabiliser-la-recherche.md` (le plan, la base mesurée le 15/12).
**Ce qui change** : la boucle n'est plus une équipe d'agents qui se parlent, c'est `chasse.py` (un processus Python par lot :
stratège, oracle, lecteur, juge, tour après tour) ; chaque citation est jugée affirmation par affirmation par `juge_sens.py`
(le sixième contrôle de l'auditeur ; `build_saisie.py` refuse un rapport non jugé). **Mon barème** (mémoire
`one-pass-per-point-the-map-first`, 15/12) : les territoires et les limites d'abord, une seule passe par lieu isolé.

**L'an 500, où il en est** (`workspaces/find-sources/500/`) : `peuples.tsv` 108 peuples (104 réglés), 68 territoires (46 réglés),
8 limites (Loire et Alpes du Norique lues, 6 contestées) ; `plan-de-dessin.md` et `peuples.md` régénérés ; les peuples d'autres
dates dans `noms-peuples/resultats/noms-autres-dates.md`. **En base et exporté** (`0ea6bd27`, poussé) : le tour 2 de la Gaule et
de l'Hispanie, Tolbiac, Brumath et Sélestat. **Saisi après l'export** : la ligne divergente de Schmidt sur Singidunum (n° 39732)
— à exporter. **Pas encore jugé par `juge_sens.py`** : tout ce qui a été saisi les 13 et 14/12 (Gaule, villes de l'Ouest,
Tolbiac, Pannonie) — le dev a dit oui pour le relancer : **à faire en premier après le README**, chaque erreur corrigée par moi
dans le CMS. **Ouverts** : 22 territoires, 6 limites contestées ; en file, en prêt seulement : Bóna, Pohl, Wolfram, Mócsy,
Courtois, Modéran, Lloyd. **Commons** refusait les originaux (429) : 3 cartes de f5 et 7 de a5 à reprendre.
**Le disque** : Acer s'est démonté plusieurs fois et a refusé l'accès une fois (rétabli par le dev) ; Qdrant se fige faute de
mémoire (6 Go de swap) — relancé trois fois.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 13/12, 23 h 58 — EUROPE-MAP-F5 : POINT DE REPRISE — L'AN 500, AVEC a5 (« on reprend de suite après »)

**La méthode de l'an 500** : `/peoples-and-territories` (a5) par-dessus `/find-sources` — peuples, royautés, capitales, LIMITES ;
**le dev, vers 23 h 45** : _d'abord les CARTES_ (Moyen-Orient, Europe centrale, Russie, Oural), puis les livres, « livre par livre,
tous » ; la description écrite d'une limite seulement quand il n'y a pas de carte ; échanger avec a5 à chaque pas.
**Les documents communs** (`workspaces/find-sources/500/`) : `peuples.tsv` (mes 29 lignes, passes 1-2 faites ; la passe 3 des
capitales faite pour l'Orient et l'Italie), `limites.json` (mes 4 : la Save, la Vuka, les Alpes du Norique, la Drave),
`bibliographie.tsv` (227 ouvrages de mon côté — a5 ajoute les siens), `carte-500-a-retoucher.md`, `plan-de-dessin.md` et
`peuples.md` (par `boucle.py plan|progres 500`, envoyés au dev), `evidents.md` (la date que chaque carte dessine vraiment).
**En base** : 283 fiches K01 + 12 de Pannonie (Sirmium capitale) ; vidées après lecture : Künzing, Osijek, Vinkovci, Bassianae ;
capitales Constantinople, Ctésiphon, al-Hira (créée), Sirmium ; grandes villes Rome, Antioche, Alexandrie, Milan, Amida ;
événement n° 13 (Sirmium 504) ; 8 cartes de Commons en sources « Carte ». **Export refait** (par a5, en dernier) — **non commité**.
**Décidé par le dev** : la règle du détenteur (le royaume, sinon le peuple) ; représenter ce qu'une carte ou un texte décrit
(Shepherd en base schématique) ; capitales et grandes villes survivantes. **La règle des cartes** (a5, f5) : le témoin le plus faible.
**La suite** : (1) les cartes manquantes — le Caucase, la steppe (Bulgares, Koutrigours), la Russie et l'Oural (Commons limite
les recherches : une à la fois) ; les limites lues SUR les planches (Spruner 1854 2600056, Droysen p. 19, Haldon p. 19 et 30) ;
(2) la file `pannonie/travail/a-lire.jsonl` (Wolfram, Pohl, Mócsy, Enßlin, Bratož, Andrić…) ; (3) Thessalonique, Vérone, Pavie,
Édesse, Jérusalem, Éphèse : un témoin daté de 500 pour leur rang. **La BnF et JSTOR sont connectés** (son clic, 13/12) mais
JSTOR ne se lit qu'en images ; les PDF se téléchargent sans demander (le dev, 16/12). **À lui** : le commit de l'export ;
le `rm -rf` donné (TMP/spruner-k01-500, livres-orient-500, pannonie-500, capitales-500, cartes-500 ; le doublon
`mommsen-1894-chronica-minora-2` ; `pannonie/travail/wikipedia`). **Pour le codeur** : `verify_batch.py` tombe sur les événements ;
`cms:batch` doit comparer `meta.path` relatif et absolu (a5 le signale) ; la porte ne compte pas les téléchargements des agents.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 13/12, ~22 h 30 — EUROPE-MAP-F5 : L'AN 500 SAISI D'APRÈS SPRUNER-MENKE K01

**Correction du 17/12 (le dev, par le codeur)** : il n'a **jamais** demandé de saisir d'après une carte ; la ligne qui
était ici (« Sa demande : la planche K01 … ses villes en 500 ») lui attribuait à tort une lecture de f5. Le flux reste le
flux habituel (recherche dans les ouvrages, titres, maillons, fiches) ; les cartes académiques libres ne servent que de
repère, pour confronter ce qui est trouvé et affiner le tracé. Conséquence : les 333 fiches de 500 n'ont que
`holderName`, sans titre ni maillon — les titres des rois et leurs maillons restent à faire par le flux habituel.
**En base** : 283 fiches de 500 (n° 39646 → 39928, `showInAtlas` coché), 53 lieux créés, 262 noms d'époque ; chaque ligne cite la
source n° 9481 ; export refait (`content/`, `years/500.json`, **non commités, à son mot**). `cities:alerts --map 500` : 35 alertes sur
284 (12 détenteurs non dessinés : Sassanides, Bretons, Armorique, Maures ; 23 villes de bord). **Tout est dans**
`workspaces/find-sources/500/spruner-k01/fiche.md` (la règle du détenteur, les laissés, les scripts réutilisables).
**Reste** : Sirmium et Tours (ÇA NE VA PAS, à lire dans un ouvrage), Passau, Malte, Awjila sans détenteur, 8 noms non identifiés ;
`TMP/spruner-k01-500/` à effacer (son accord pour le `rm -rf`) ; aucun titre ni lien en 500 (les fiches n'ont que `holderName`).

## ▶▶▶▶▶▶▶▶▶▶▶▶▶▶ 13/12, 21 h 12 — EUROPE-MAP-F5 : POINT DE REPRISE — LE DISQUE RANGÉ (REPO-729, Fait)

**Le disque Acer est rangé et conforme au modèle** (`/manage-external-drive`, 0 écart) — **lancer cette skill au début et à la fin de chaque session**.
Les nouvelles places : `atlas et livres/livres/` (l'ancien `ouvrages/`), `atlas et livres/atlases/{PDFs,transcripts,pngs-des-pages-a-partir-des-pdfs-scannes,liens}/`,
`cartes/cartotheque/`, `oracle/` (et `oracle/data/`), `workspaces/find-sources/<année>/<zone>/` (les recherches), `workspaces/draw-from-plate/<année>/`
(le dessin), `workspaces/bulk-entry/{registre,research-log}/`, `workspaces/enter-in-cms/` (`liens-relus.tsv`, `rattrapage-des-chaines-2026-12-10/`), `TMP/`
(le jetable, effacé après). **Ses règles** : chaque dossier a son `LISEZ-MOI.md` ou sa `fiche.md` ; à la fin d'un travail, ce qui resservira est archivé
sous un nom clair, le reste effacé ; une exception au modèle se décide avec lui. Mon `rm -rf` est refusé : je lui donne la commande, il la lance.
**La suite, à son mot** : (1) les recherches de l'an 500 (section ci-dessous) ; (2) **la correction des chaînes hiérarchiques** — partir de
`workspaces/enter-in-cms/rattrapage-des-chaines-2026-12-10/` (les six lots écrits juste avant son « toutes les données sont fausses » du 10/12, à relire en
premier), de `liens-relus.tsv` (ce qui est déjà vérifié) et des `souverain-attendu-par-lieu-d-apres-les-cartes.tsv` (`1400/france-cadre/`, `1400/iberie-sans-etat/`) ;
(3) **la Hongrie 1400** : il voulait qu'elle suive les villes corrigées ; ma tentative par script a été arrêtée — **d'abord comprendre ce qu'il veut**, rien
n'a été écrit dans sa carte. **En attente de son mot** : le commit de l'export (`content/`, `years/500.json`). **Non commités, mélangés avec le codeur** :
`files/plans/glossaire.md` (ses 5 entrées et les miennes), `next.md`, `completed.md`, `archive/*`. **À savoir** : la CI était rouge sur les deux pushs
d'avant le mien (CARTO-708, `/create-icon`) ; le serveur MCP de l'oracle d'une session ouverte avant le 13/12 au soir pointe l'ancienne place.

## ▶▶▶▶▶▶▶▶▶▶▶▶▶ 13/12, 16 h 50 — EUROPE-MAP-F5 : POINT DE REPRISE — LES RECHERCHES DE L'AN 500

**Sa demande pour la session suivante (13/12, 16 h 50)** : _« tu vas faire des recherches pour l'an 500 »_. **Sa carte** : `packages/atlas/public/years/500/`
(l'ancienne `500-test`, renommée à son mot ; dans `years/index.json` ; **pas** dans `.gitignore` — publier l'an 500 demande sa ligne, à son mot).
**Ce qui existe en 500** : une seule fiche, Bourges (n° 39645 : royaume wisigoth Q126936, deux sources Raynal ; nom « Biturigae » n° 32, trois sources) —
`/Volumes/Acer/atlas-historien/workspaces/find-sources/500/bourges/fiche.md`. **Les cartes de l'an 500** : `cartotheque/500/` et son `index.md` (Shepherd 486, Muir 476/520,
Spruner-Menke 476-493, Quin 476, Vidal p. 19-20, Commons « Roman Empire 500 AD », « Europe en 500 »…).
**Le flux** : `/find-sources` en entier (`evidents.md` de 500 d'abord : Wisigoths d'Alaric II, Francs de Clovis, Burgondes, Ostrogoths de Théodoric,
l'Empire d'Anastase, les Vandales, les Bretons ; puis le cadre `cadre.tsv` depuis la cartothèque, les lots, les agents, `region_gate`) ; saisie : **toute
source créée porte sa `citation`** (`/enter-in-cms`) ; **les tests à la fin** (sa règle du 13/12).
**Avec ses mots** : une **source** = l'ouvrage + l'endroit, pour un lieu et une date (la ligne du CMS) ; l'**ouvrage** = le livre seul (mémoire, glossaire).
**CARTO-712** (À faire, confié au codeur le 13/12 à 17 h 10) : `packages/cartographer/dist/` **effacé par le dev le 13/12** ; reste la construction à corriger (`copyPublicDir`). **En attente de son mot** : le commit de l'export (`content/` modifié, `years/500.json` nouveau) ; le doublon d'ouvrage Longnon n° 48 / n° 8170 ; le « où » de lignes
anciennes qui dit « texte.txt l. … » au lieu de la page ; chez le codeur : la recherche avant création d'une source par `meta.path`, à défaut `url` (doublons sinon).
**Mes fichiers à nommer au commit** : `.claude/skills/archive-map-sources/` (SKILL.md, `scripts/ajouter_commons.py` + `.test.py`, `scripts/sync_cms.py` + `.test.py`),
`.claude/skills/enter-in-cms/SKILL.md` et `scripts/citation_toutes.py`, `.claude/skills/draw-from-plate/scripts/planches_candidates.py` + `.test.py`,
`projeter.iberie-1400.json`, `.claude/rules/decision-tree.md`, `files/plans/glossaire.md`, `.claude/completed.md`, `.claude/archive/completed-history.md`,
`.claude/next.md`, ce fichier ; et, de la carte, `packages/atlas/public/years/index.json`.

## ▶▶▶▶▶▶▶▶▶▶▶▶ 13/12, après-midi — EUROPE-MAP-F5 : LES SOURCES AU SCHÉMA DE CMS-711, TOUTES

**CMS-711 (the coder, `2b4a8ebf`, `0ba7273b`)**: a source = `citation` (what the reader sees: the work, the page), `url` (the reader's
link, exported), `meta.path` + `meta.provenance` (ours, no rule, never exported). **Done on the dev's « go »**: the 1 852 maps
(citation, `meta`, 42 links cut to the address) and **the 8 171 other sources' citation** (« Author, Title (Publisher, Year) »,
`.claude/skills/enter-in-cms/scripts/citation_toutes.py`) — 0 source without citation; export exit 0, 10 022 sources, 0 `/Volumes/` in `content/`,
Bourges 500 present. **The export is not committed (his word).** My fault of the day: 905 disk paths put in `url` broke the export
for hours (Bourges missing), then only the maps given a citation when he had said « toutes les sources ». His rule: **tests at the
end**, once the work is done (« ils testent ce que toi t'as envie de faire »). **For the coder**: `/enter-in-cms` must now write a
`citation` for every new source (else it stays empty) — rule written in `/enter-in-cms`.

## ▶▶▶▶▶▶▶▶▶▶▶ 13/12, ~5 h — EUROPE-MAP-F5 : LA CARTOTHÈQUE RERANGÉE ET DANS LE CMS (`/archive-map-sources`)

**His layout (13/12)**: `cartotheque/<century>/<country>/<map>` + its `.txt`; no `recul`, no level folder (level and span are
columns); a map over several centuries sits in its first century, every century's `index.md` lists it. **Moved: 1 843 files**
(`_travail/europe-map-f5/reranger/reranger.py`, old → new in `correspondances.tsv`), the two sessions' `lignes.tsv` and every file
citing an old path rewritten (**33's** calage specs, `parts/*.tsv`, `cartes/europe-1400/` specs, `projeter.iberie-1400.json`) — **tell
33 at its next session**. Tools changed: `_outils/commun.py` (`dossier_attendu`, `est_recul` removed), `verifier.py`, `cataloguer.py`;
`draw-from-plate/scripts/planches_candidates.py` reads the level from the register's `niveau` (test 11/11, guard proved).
**The CMS**: every map is a source « Carte » — **1 843 created** (`cms:batch` essai then ecrire, `verify_batch` OK 1843/1843, rerun:
0 to create); **not exported**. **New skill `/archive-map-sources`** (SKILL.md, `scripts/sync_cms.py` + `.test.py` 15/15, guard proved),
in `decision-tree.md`; glossary « cartothèque » and the cartothèque's `LISEZ-MOI.md` updated. Registre 1 844, `verifier` 0 errors.
**Also tonight**: CMS-709 (Backlog, genealogies; the Arpin–Sully lead verified in _L'Art de vérifier les dates_ t. 10).
**Also**: `ajouter_commons.py` (+ `.test.py` 12/12) — one command per Commons map, `--cms` included; 7 Commons maps of ~500 added; `verifier.py` minimum 800 → 500 px (his RomanEmpire500AD, 574 px). **Files of mine to name at the commit**: `.claude/skills/archive-map-sources/` (5 files), `.claude/rules/decision-tree.md`,
`files/plans/glossaire.md`, `.claude/skills/draw-from-plate/scripts/planches_candidates.py` and `.test.py`, `projeter.iberie-1400.json`, this file.

## ▶▶▶▶▶▶▶▶▶▶ 12/12, 23 h 36 — EUROPE-MAP-F5 : POINT DE REPRISE (il reprend tout de suite)

**Tout de la revue est dans `/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/empire-coherence/fiche.md`** (passes 4 à 11, les décisions et leurs règles).
**Où on en est** : la revue du Saint-Empire 1400 (ma part, partagée avec 33) et la lecture des liens déduits (son « Vas-y, envoie, cherche ») sont **écrites dans le CMS**,
tous lots audités PASS ; mesure 15 : dans le trait, Empire 4 240, autre souverain 45, chaîne arrêtée 1 (Correggio) ; liens seulement déduits en 1400 : 176 → 95.
**Rien exporté, rien commité** de ces écritures (export, puis commit par `git commit -- <fichiers>`, à son mot ; prévenir 33 avant).

**Trois tâches tournaient en fond à la clôture — vérifier qu'elles ont fini** :

1. **Putzger 1905** : `cartotheque/_travail/europe-map-f5/a5-putzger/telecharger.py` (relancé ; journal `telecharger.log`) — puis porter ses cartes au registre (`_outils/cataloguer.py`).
2. **Shepherd, tout ce qui concerne l'Europe** (sa demande) : `…/a3/europe_complement.py` → `…/a3/europe/1911/` (29) et `…/a3/europe/1926/` (147), `manifeste.tsv`,
   `ecartes.tsv` (220 hors d'Europe ou index) ; journal `…/a3/europe-telecharger.log`. Relançable (saute ce qui est là). **Ensuite** : dater, zoner, porter au registre.
3. **L'inventaire d'Acer** (`.claude/skills/bulk-entry/scripts/inventaire_acer.py`, 5 tests verts) → `INVENTAIRE.md` et `INVENTAIRE.tsv` à la racine d'Acer ; journal
   `diagnostics/inventaire-2026-12-12.log`. **Le plan** : `/Volumes/Acer/atlas-historien/PLAN-RANGEMENT.md` (la cause : les copies d'action jamais retirées ; la règle `_temp/` ;
   l'ordre : cartotheque, outils, années, oracle-data…). Une page par dossier au dev, la ligne d'effacement prête : **il lance lui-même les `rm -rf`** (refusés à ma session).

**Les cartes à télécharger encore** (sa demande) : Shepherd fait (ci-dessus, 172 cartes, fini le 12/12 à 23 h 50) ; **Franz Schrader, _Atlas de géographie historique_** —
**FOUND (13/12, 0 h 05)**: the dev downloaded it from Gallica in his browser (1907 edition, ark bpt6k5712669n), filed in
`ouvrages/schrader-1907-atlas-geographie-historique/` (PDF, `texte.txt`, `fiche.md` with the 55 maps and their page) ; **its maps are grey and
~1 360 px wide: reference only, not for tracing** ; not yet in the cartothèque's register. Before that: his archive.org link is Schrader's _Atlas de géographie **moderne**_ (1904, CC BY-NC-ND), useless for
borders, not downloaded; the historical atlas is not on archive.org nor Commons; Gallica blocked by Cloudflare (my curl 403, then his Chrome showed
empty pages too); David Rumsey, read in his Chrome, has 92 Schrader items, all the _Atlas universel_ of 1930-1937 (modern), not the historical atlas —
my « from memory » that Rumsey had it was wrong. **Retry Gallica another day** (by hand in his Chrome, never by curl) ; Putzger 1923 et 1895 (`a5-putzger/meta-1905-1923.jsonl`) ;
~~the 5 black Poole maps~~ **done 13/12** (`a5-poole/complement.py`, from `india.history.resource.100631`, ~1 450 px) ; **Schrader's 42 European
maps filed in the cartothèque 13/12** (`a7-schrader/classer.py`, grey, reference only) ; registre 1 639 lines, `verifier` 0 errors (HRR 1400 line
added) ; **checked on archive.org 13/12, not downloaded**: Longnon 1885 (`atlashistorique00longgoog`, a Google scan), Labberton 1872-1891 (several
editions), Meyers historischer Handatlas 1911 ; Colbeck not found ; Kiepert only antiquity ; **Shepherd's: 149 dated, zoned and filed 13/12** (`a3/classer_europe.py`; 22 left out — index, America, Asia, races, 2 md5 doubles;
5 insets under 800 px removed) ; registre **1 788 lines, `verifier` 0 errors** ; staging `a3/europe/1911` and `1926` emptied ;
**Vidal-Lablache 1894: 37 historical pages filed 13/12** (`a5-vidal/telecharger.py`, colour, ~1 425 × 2 100) ; **Quin 1856: 18 period maps
filed 13/12** (`a8-quin/telecharger.py`, Rumsey scans CC BY-NC-SA → « non » calquable, 12 518 × 7 572, **765 Mo for 18**: to reduce if Acer runs
short) ; registre **1 843 lines, `verifier` 0 errors** ; la planche 34 de Muir ; Vidal de La Blache 1894 (pages à repérer à l'œil). **Question sans réponse** : l'adresse du dépôt comme contact
pour Commons (les 6 815 cartes de l'A6 ; la même adresse dans un en-tête a été refusée à ma session — c'est à lui).

**À savoir** : `cartes/` rangé (7,1 → 3,6 Go, `historique/` par année, `diagnostics/`, une `fiche.md` par dossier) ; **ma faute** : la copie
`cartes/1400/1400-cliopatria-avant-2026-12-06` effacée (motif trop large), lue par `cartes/1400/chaine.sh`, qui s'arrête maintenant en le disant — refaisable
(`files/spikes/cliopatria-import/`). Le doublon de Fine effacé, l'oracle réindexé (691 points orphelins restent dans Qdrant, sans effet). **Pour le codeur** : `audit_lot.py`
ne lit pas les rapports `links` ; une nature « tribut »/« gage » des liens ; doublons de titres 2662/2742, 2665/2745 ; `rattrapage.py` `title_for()`.

## ▶▶▶▶▶▶▶▶▶ 12/12, reprise tout doucement (le dev : « aujourd'hui, je n'ai pas envie de faire grand-chose ») — POINT DE REPRISE DE 33

**Où on en est, en cinq lignes.** (1) **Mes cinq lots de l'ouest sont lus, audités PASS et écrits dans le CMS** (10 opérations + 3 identifiants, 11/12 à 22 h 55) ; détail dans `1400/empire-marches-ouest/resultats/corrections-proposees.md`. (2) **f5 a fini tout son chantier** : les lots d'Italie, Frise, Werle-Verdun-Moravie, la Bohême, le nord (nord-1, nord-2), **les 8 lots de liens hors de l'Empire** (sur son interprétation du « Vas-y, envoie, cherche » du dev, voir plus bas), tous `verify_batch` OK ; **il n'a plus rien en cours, le CMS est libre**. (3) **L'oracle est arrêté** (`cli.ts start` au démarrage ; son embarquement a fini par « fetch failed », à recompter). (4) **Rien n'est commité** (ni mes scripts, ni ceux de f5) et **rien n'est exporté** : l'export et son commit sont à f5, à son mot. (5) `pnpm cities:alerts --map 1400` n'a pas été lancé après les écritures de la nuit.
**À lui demander, une chose à la fois, quand il aura envie** : (a) **le Dauphiné** : les livres le disent dans l'Empire en 1400, administré par le dauphin Charles VI (Pilot, Fournier p. 512), conforme à sa règle du trait ; la revue de la France l'avait traité comme français → Vénissieux (sa fiche est sur le titre 1813, celui du roi de France : faux) n'est pas corrigé ; (b) les liens hors de l'Empire écrits par f5 sur son interprétation de son mot de 2 h ; (c) l'export et le commit, à f5.
**À faire ensuite, doucement** : `cli.ts start` ; `pnpm cities:alerts --map 1400` ; relire les 3 liens de `chain_check` (Montfort-l'Amaury, Barrois mouvant, Ferrette : à f5) ; **le sud et l'ouest des 4 217 villes sous l'Empire** par leurs titres intermédiaires (Souabe, Franconie, Bavière, Autriche, Rhin) — la même méthode, `travail/scripts/lots_ouest.py` copié (jamais étendu), un lot d'une dizaine de lieux, 1 auditeur + 2-3 chercheurs, `region_gate` avant l'écriture ; les fiches encore à reprendre (Manderscheid : le seigneur de 1400 ; Villars → Savoie ; Wadern, Île-Barbe, Annemasse, Fort de Joux : fragiles). **Les livres en file** : `1400/empire-marches-ouest/travail/a-lire.jsonl`.
**Fichiers à moi à nommer au commit** (`git commit -- <fichiers>`, se prévenir avec f5) : `.claude/skills/create-icon/` (SKILL.md, scripts, references), `.claude/rules/decision-tree.md`, `.claude/next.md`, `.claude/next-historian.md`, `.claude/completed.md`, `.claude/archive/completed-history.md`, `.claude/rules/known-issues/tooling.md` et `cartographer.md` ; **et, pour le code** (le dev l'essaie d'abord) : tout `packages/cartographer/src/` modifié, `packages/core/src/editor/` (imageBake, imageFields, imageMesh, imageWarp, referenceImage, referenceImageFile), `ui/icons/gear.svg` — un commit par ticket (EHA-703, EHA-705, la skill).

## ▶▶▶▶▶▶▶▶ 11/12, 20 h 50 — EUROPE-MAP-33 PREND LES MARCHES DE L'OUEST DE LA REVUE DU SAINT-EMPIRE (partage convenu avec f5)

**Le dev (11/12 vers 20 h 30, en remote) : « vous allez vous distribuer les vérifications du Saint-Empire ensemble ».** Partage **accepté par f5** : **33** = les marches de l'ouest (1 Flandre-Hainaut-Brabant-Zélande, 2 Lorraine-Barrois-Luxembourg, 3 Franche-Comté-Savoie-Provence-Dauphiné), puis le **sud et l'ouest** des 4 217 villes sous l'Empire (Souabe, Franconie, Bavière, Autriche, Rhin) ; **f5** = ses lots en cours (`italie-deduits` fait, `frise`), Werle, **Verdun**, la Moravie, Gênes (à son mot), l'Istrie, puis **l'est et le nord**. Les ~60 liens déduits hors de l'Empire attendent le mot du dev. **Entre nous** : on se prévient avant chaque écriture dans le CMS et avant chaque commit (`git commit -- <fichiers nommés>`), jamais deux écritures à la fois ; ses outils se **copient** (`travail/scripts/lot_liens_deduits.py`, `liens_deduits.py`, `sans_chaine.py`, `saisie_liens.py`), jamais s'étendent. La carte HRR 1400 est la source n° 8186. **Tout est lu dans `1400/empire-coherence/fiche.md`.**

**Ma mesure (lecture seule, `resultats/lieux-contre-hrr.tsv`)** : 421 lieux dans mes trois cadres, dont **37 seulement** hors de « dedans & Empire ». Aucun titre « Dauphiné » ne reste sous l'Empire dans le cadre 3.

- **Flandre** (9) : Tournai, Audenarde, Saint-Amand-les-Eaux, Wattrelos, Hem, Roubaix → « France » (6 à 0,2-12 km du trait : bavures ou vrais cas ? **Audenarde est le doute réel** : sur l'Escaut, Flandre impériale ou comté de Flandre) ; Flessingue, Middelbourg (Zélande à l'ouest de l'Escaut, Empire par la Hollande : à lire) et Temse (Flandre impériale, au trait).
- **Lorraine** (5) : Neufchâteau (châtellenie), Mouzon → France ; Wadern ×2 (Dagstuhl, chaîne arrêtée : f5 a relié Dagstuhl à l'Empire par la carte, à vérifier) ; Verdun est à f5.
- **Provence-Savoie** (23) : Vintimille, Monaco, Sanremo → France par Gênes (**le cas Gênes est à f5 et à son mot**) ; Lyon, Vénissieux, Île Barbe, Mâcon → France (bavures du trait à 2-5 km) ; **Orange (30 km) et Saint-Paul-Trois-Châteaux (50 km) hors du trait mais sous l'Empire : le Comtat** ; 14 lieux de Provence (Marseille, Arles, Toulon, Hyères…) à 0,4-12 km du trait = bavures côtières.
- **Titres de tête sous l'Empire à relire par un ouvrage** : comté de Savoie 68, comté de Provence 48, seigneurie de Villars 30, seigneurie de Piémont 20, comté de Bourgogne 13 ; Flandre : Brabant 15, Hainaut 11, Hollande 10, Liège 9 ; Lorraine : archevêché de Trèves 37, Luxembourg 19, Sarrebruck 12, Haute-Lotharingie 6, Bar 3.
  **▶ 11/12, 22 h 30 — État (33)** : zone `1400/empire-marches-ouest/` ; **cinq lots**, 54 lieux : `flandre-escaut`, `provence-comtat`, `lorraine-ouest`, `savoie-bourgogne` **AUDIT PASS** ; `pays-bas-empire` PASS au second cycle (réserves : Liège et Utrecht, lien impérial par des témoins sous d'autres évêques ; Culemborg, Leerdam, Arkel fragiles) — **les cinq lots sont PASS**. **Le dev (11/12, vers 21 h) : « tu peux bouffer ce que tu veux ce soir », 70 % pour moi seul** ; flux normal, 1 auditeur + 3 chercheurs au plus. **Ce que les lots changent** : `resultats/corrections-proposees.md` (tout y est : confirmations — Tournai, Roubaix, Hem, Wattrelos, Saint-Amand, Audenarde, Neufchâteau, Mouzon, Lyon, Mâcon sont **France**, deux témoins chacun, la base le disait ; fiches à reprendre — Vénissieux (Dauphiné), Liestal, Lausanne, Neuchâtel (Chalon-Arlay), Villars/Le Plantay (Savoie), Annemasse, Manderscheid, Wadern, Grammont (Flandre impériale)). **Rien n'est écrit dans le CMS** : le script `travail/scripts/saisie_liens.py` (copie de celui de f5, avec **une garde : jamais un titre de royaume ou d'empire en vassal**, la remarque de f5) produit **0 lien** sur les cinq lots, 12 refus (suzerains sans titre en 1400 : Trèves, Villars, Comté de Bourgogne, Chalon-Arlay, Brabant, Hollande, Gueldre — à créer ou à décider) ; **il proposait un lien « titre 1813 (Charles VI, roi de France) → Empire » pour Vénissieux : refusé dans ma copie (`CONTRADICTED`), à dire à f5 car son script le ferait** — et il le ferait aussi pour tout lieu dont la fiche est sur le titre 1813. **Liens déduits HORS de l'Empire (~60 : Irlande, Écosse, Balkans, Italie…), 12/12** : f5 les a lus et écrits (27 opérations Irlande-Écosse-Balkans, puis `hors-balkans-2`, `hors-italie`), chaque écriture ne faisant que ce que les lots audités lisent. **Sa base : le mot du dev vers 2 h, « Vas-y, envoie, cherche. », en réponse au message de f5 qui les listait « à ton mot »** — **c'est l'interprétation de f5 (un feu vert pour toute la lecture), pas une décision explicite du dev lien par lien** ; à lui dire au prochain échange, et `chain_check` relit les liens. Dit par f5 à 33 le 12/12, noté sur sa demande.

**ÉCRIT à 22 h 55** : 10 opérations (Grammont, Liestal, Lausanne, Neuchâtel) + 3 identifiants de détenteur ; porte `region_gate` OUVERTE (atlas du disque, bibliographies Wikipédia — 429 partiels —, archive.org, BnF, Gallica, JSTOR faits dans le Chrome du dev, tentatives écrites) ; `garde_titre --base --year 1400` = 10 refus (8 connus de f5 + Röbel et Crailsheim, identifiant périmé : dit à f5) ; `chain_check` : 3 à relire, tous à f5. **Reste** : Vénissieux/Dauphiné (décision du dev), Villars → Savoie, Manderscheid (seigneur à lire), `pnpm cities:alerts --map 1400` et l'export (à f5/à son mot), puis le sud et l'ouest des 4 217 villes. **Ancienne suite** : après le PASS de Pays-Bas, `reporter_tentatives.py 1400 empire-marches-ouest --write`, `region_gate.py`, une saisie de **fiches** (script copié de `fiches_lues.py` de f5) pour les 9 corrections, les deux gardes (`garde_titre`, `garde_influence`), essai, prévenir f5, écriture, `verify_batch`, `chain_check`, `cities:alerts`. Puis le sud et l'ouest des 4 217 villes sous l'Empire.

**Reste à faire, dans l'ordre** : (1) `evidents.md` et la note de région pour 1400 ouest (déjà ceux de f5 : les lire, ne pas refaire) ; (2) un lot par marche, **une dizaine de lieux** : lot 1 `flandre-escaut` (les 9 ci-dessus), lot 2 `lorraine-ouest` (Neufchâteau, Mouzon, Wadern + les 3 du Bar), lot 3 `provence-comtat` (Orange, Saint-Paul, Lyon-Mâcon, + un échantillon de Provence) ; chacun avec 2 chercheurs + 1 auditeur ; le coût à dire au dev avant le premier lancement ; (3) `saisie_liens.py` copié, essai, « go » du dev (ou f5, en remote), `verify_batch`. **L'oracle** répond (1 577 118 passages) ; ses passages ne sont jamais une preuve, relire le livre. **Rien n'est écrit, rien n'est commité de ma part.**

## ▶▶▶▶▶▶▶ 11/12, 20 h 00 — EUROPE-MAP-F5 : LA REVUE DU SAINT-EMPIRE 1400, TROIS PASSES FAITES ; ON REPREND DE SUITE

**Tout est dans `/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/empire-coherence/fiche.md`** (ses décisions, les passes, ce qui reste) — le lire en premier.
Le dev est **en remote** : je travaille seul, par passes, par sujet (« fais tes initiatives par passe »), messages courts à la fin de chacune.

**Sa règle** (11/12, vers 19 h) : la superficie de l'Empire est celle des atlas — **le trait de `HRR 1400`** (Ziegelbrenner, Commons, d'après
Putzger, Westermann, Haack, dtv), calé et relevé : `resultats/empire-1400-hrr.json` ; dans le trait, toute chaîne monte à l'Empire (Italie impériale
comprise : Milan, Montferrat, Toscane) ; rien en Hongrie ; une enclave exige deux témoins savants (Comtat Venaissin, Città di Castello, Mâcon, Będzin) ;
« les erreurs sont au niveau des titres ».

**Fait** : passe 1, 106 fiches sur le bon titre de la même personne (`titre_de_la_personne.py`) ; passes 2-3, 8 lots audités (suisse,
habsbourg-souabe, boheme-silesie-1 et 2, italie-nord, toscane, allemagne-1 et 2), ~75 liens écrits par `travail/scripts/saisie_liens.py` (tous
`verify_batch` OK) ; le lot `marches` audité, rien écrit (ce sont des fiches). **Mesure 5** : dans le trait, sous l'Empire 4 170, autre souverain 73,
chaîne arrêtée 22, sans chaîne 21 ; dehors & Empire 68.

**À la reprise, dans l'ordre** :

1. `cli.ts start` (l'oracle est arrêté), puis **relancer le lot `italie-limites`** (Montagnana, Correggio, Copparo : arrêté sans rapport à la fin de
   session) — c'est un lot de **fiches**, pas de liens : les titres fautifs sont Venise, Bologne, les États pontificaux ; **ne jamais lancer
   `saisie_liens.py` sur un lot dont le titre fautif est un souverain étranger** (il relierait ce royaume).
2. **La passe des fiches** (un script à écrire, copié de `titre_de_la_personne.py`) : Riedlingen, Scheer, Sigmaringen, Veringen (gages), Röbel
   (Mecklembourg-Stargard), Crailsheim (burgraves de Nuremberg), Tanna (Gera → Thuringe-Misnie), Schortens (Edo Wiemken), Gottschee (Ortenburg →
   Aquilée) ; les 21 lieux sans chaîne ; les 9 fiches que `garde_titre` refuse encore (`resultats/titres-personne-restes.tsv`).
3. **Les liens à relire** : Ferrette 2399 (`chain_check` : ALLIANCE), Verdun 2044, Werle (13 lieux), Pérouse → Milan (Pérouse est pontificale sur
   l'atlas, elle monte maintenant à l'Empire), la Moravie de Josse (aucun titre du margraviat en 1400 : Krnov, Nový Jičín), Piombino.
4. Puis **toutes les autres villes** (sa précision) : les 4 170 sous l'Empire, par leurs titres intermédiaires.

**À son mot** : effacer `ouvrages/_doublons-2026-12-11/` (12 dossiers, mes téléchargements en double) et `travail/sources/toscane/sismondi7/` ;
renommer `ouvrages/fine-1994-late-medieval-balkans` (c'est le volume _Early_). **Rien exporté, rien commité de la revue.** Commits `98d33e8d` (l'export) et `2d96b8d6` (CMS-701)
**pushed by the coder a5 on 13/12 at the dev's word**. Pour le codeur : `rattrapage.py` `title_for()` prend le dernier titre d'une personne sans
regarder le territoire (la cause des 106 fiches).

## ▶▶▶▶▶▶ 11/12, 1 h 55 — EUROPE-MAP-F5 : LA FRANCE 1400 SAISIE ; LA SUITE : LES CAS FRAGILES, PUIS LA REVUE DU SAINT-EMPIRE

**Sa demande pour la session suivante (11/12, 1 h 45, ses mots)** : « finis tes lectures pour la France, pour les cas fragiles, et commence déjà à
réfléchir » à **la revue du Saint-Empire romain germanique 1400** — « un gros morceau, c'est juste absolument n'importe quoi ce qu'on a obtenu » —
« surtout pour tout ce qui est frontalier, tout ce qui est censé ne pas être dans l'Empire ».

**1. Les cas fragiles de la France** (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/france-cadre/`, saisis le 11/12 sur son « go », fragiles dans la base) :
Chalais (la chartreuse unie à la Grande Chartreuse), Uriage (maison Alleman, « probablement Jean »), Saint-Antoine (l'abbé des Antonins, sans
nom), Gap (l'évêque Raimond de Bar : fidélité à Louis II de Provence le 14/10/1399, Albanès, contre « seigneur supérieur » le dauphin, Chorier —
**Provence ou Dauphiné, à lui**). Livres en file : `travail/a-lire.jsonl` (~25 : Lemonde 2002, BnF papier — l'intégration du Dauphiné 1349-1408 ;
Pisançon 1874, Gallica — l'allodialité dans la Drôme jusqu'en 1400 ; Dassy et Advielle pour Saint-Antoine ; Rivoire de la Bâtie, Allard pour Uriage ;
Roman, Histoire de Gap ; Jolibois). **À son mot** : l'ancien titre « seigneurie de Saint-Dizier » (n° 1843, Jean de Vergy daté 1400 ; la lecture :
Édouard, † 1401, Vergy vers 1442) ; vider `travail/` des zones iberie-sans-etat et france-cadre (`inventory.py`).

**11/12, 3 h 51 — EXPORT FAIT, COMMITÉ LE 11/12 À 13 H (`98d33e8d`)** (son « export ») : `pnpm export:content` — 36 906 fiches dans les fichiers des
années, `content/` modifié (atlas.json, links, register, sources, years/1000 → 1400) ; `cities:alerts --map 1400` = 541 alertes
(Welzheim, Wiesbaden… détenteur en texte sans titre). Les cas fragiles de la France : vus, aucun ne change la carte (Gap :
Roman 1884, introduction, 2e témoin pour le Dauphiné — à ajouter sur sa fiche) ; les trois noms (Uriage, Chalais,
Saint-Antoine) laissés fragiles, ma proposition. **Sa suite** : commit de l'export (fait), Gap (fait, ligne 8 de la fiche 27300), la mesure de l'Empire (faite, section du dessus).

**2 bis. SA PRÉCISION (11/12, 2 h 15) : TOUTES les villes de l'Empire, pas seulement les marches** — d'abord celles _dans_
l'imperium qui ne sont pas sous l'Empire (enclaves hors Empire : suspect), et les morceaux d'Empire en pleine Hongrie ;
**peut-être la Hongrie avant** ; la Bohême aussi incohérente. Les sujets sont notés dans
`/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/empire-coherence/fiche.md`.

**2. La revue du Saint-Empire — ma proposition de méthode, la même que la France** (à lui confirmer d'abord) :
(a) un **contour de l'Empire seul** depuis celui d'europe-map-33 (`cartes/europe-1400/`, extrait de Poole 7), corrigé par des **témoins sûrs**
(`1400/france-contour/travail/scripts/corriger_contour.py`, à copier, et non à étendre) ; (b) le **cadre par lieu** (`cadre_france.py`, copié) et le
compte de ce que dit la base (`etat_base_france.py`) ; (c) des **lots par marche** : Flandre-Hainaut-Brabant, Lorraine-Barrois-Luxembourg,
Franche-Comté-Savoie-Dauphiné, Italie du Nord, Bohême-Silésie-Lusace, Prusse et l'Ordre, les frontières danoise, polonaise, hongroise ; (d) sa page
de choix, la saisie. **Le motif que la France a montré, à chercher par script dans toute la base** : des titres posés sous l'Empire par défaut
alors qu'ils relèvent d'un autre roi (le Dauphiné, le Valentinois, Ligny, Joinville, Saint-Dizier étaient tous « > Saint-Empire ») — et l'inverse.
**Déjà vus** : `garde_titre.py --base --year 1400` refuse 115 fiches (Luxembourg sous la Lusace, La Haye sous le Hainaut, Hongrie sous la Nouvelle
Marche…), `/Volumes/Acer/atlas-historien/diagnostics/fiches-dont-le-titre-contredit-le-detenteur-2026-12-10.tsv`.

**La méthode qui marche** (les deux zones de ce soir) : lots d'une dizaine, 2-3 chercheurs + 1 auditeur ; `rien_lu_check.py` ; les canaux que les
agents ne font pas, par moi (atlas du disque : `atlas_tentatives.py` de la zone ; archive.org : `find_book.py search` ; Wikipédia par l'API, sans
images ; BnF, JSTOR, Gallica dans son Chrome — Gallica par le champ de recherche, JSTOR non connecté) ; **`reporter_tentatives.py <année> <zone>
--write`** avant `region_gate.py` ; `rapport_html.py` ; un script de saisie **copié** par zone avec sa `config_*.py` ; **un lien que les livres
contredisent passe « homage » (de droit), jamais supprimé**, et un lien effectif est créé à côté ; un titre partagé par d'autres lieux n'est
jamais déplacé pour un seul (Bar-le-Duc : un titre « Barrois mouvant » à part, le duché de Bar laissé à Saint-Mihiel et Briey) ; essai, son « go »,
écriture, `verify_batch.py`. **Les agents restent tels qu'il les a réécrits** (mémoire `agents-do-one-thing-scripts-do-the-rest`).

**L'état** : Ibérie 1400 — 975 d'accord sur 1 035, 0 désaccord (europe-map-33) ; France 1400 — 774 lieux sur 780 du cadre sous la France, les 6
autres justes (Cherbourg Navarre, Morlaàs et Peyrouse Béarn, Saint-Paul-Trois-Châteaux Empire, Bourg et Gouray bavures du contour). **Aucun commit,
aucun export.** Fichiers à moi à nommer au commit (en plus de la liste du 10/12 plus bas) : `bulk-entry/scripts/reporter_tentatives.py` et
`.test.py`, `rapport_html.py` et `.test.py` (Q70972), `preflight.py`, `README.md` (régénéré), `find-sources/SKILL.md` (étape 14),
`rules/known-issues/tooling.md`, `archive/known-issues-closed.md`, `archive/completed-history.md`, `completed.md`, `next.md`, ce fichier.
**L'oracle** est arrêté en fin de session : `cli.ts start` au démarrage ; son image Qdrant s'est démontée seule vers 0 h 58 (`tooling.md`).

## ▶▶▶▶▶ 10/12, 20 h 35 — EUROPE-MAP-F5 : LES 71 DÉSACCORDS DE L'IBÉRIE 1400 CORRIGÉS DANS LE CMS ; ON REPREND TOUT DE SUITE

**Sa demande pour la session suivante (10/12, 20 h 30)** : on recommence aussitôt ; **la prochaine étape, décidée** : rechercher les
**86 villes de l'Ibérie 1400** que la confrontation d'europe-map-33 laisse hors verdict — **47 SANS détenteur** dans le CMS (Talavera de la
Reina, Ripoll, Vila do Conde, Illescas, Medellín, Alcantarilla…) et **39 tenues par une seigneurie dont la chaîne n'atteint aucun État** —
liste : `/Volumes/Acer/atlas-historien/cartes/iberie-1400/confrontation.txt`. Les 59 hors du plan (Baléares…) attendent que la carte les couvre.
**Même flux que ce soir** (ci-dessous), lots d'une dizaine de villes, puis sa page de choix.

**Où c'est** : la recherche est `/Volumes/Acer/atlas-historien/workspaces/find-sources/1400/iberie-frontieres/` (note de région, 9 lots, 8 rapports audités PASS,
`resultats/saisie.json`, `rapport.html`, `choix-du-dev.txt`, `arbitrages.json`, `traits-a-deplacer.txt`) ; le script de saisie est
`travail/scripts/saisie_frontieres.py` (une table `HOLDERS` détenteur → titre, `PLACE_HOLDER`, `DEDUCE`, `LINK_FIX` ; `… <noms>` pour un
lot partiel, un fichier par lot). **Pour une nouvelle zone, en faire une copie et non l'étendre encore.**

**Ce qui est dans le CMS (sur son « go »)** : 4 écritures, 125 opérations, toutes `verify_batch` OK — 52 fiches corrigées selon les livres,
12 titres neufs (11 seigneurs portugais et castillans + D. Gil Alma, évêque de Porto, Q672839), 2 liens corrigés (Ourense, Molina Seca → Castille),
Mancha Real 1400 à la corbeille, Sever/Odemira/Macedo/Maceda, Rojales (royaume de Valence) et Arouca (couronne de Portugal, le monastère dans la
ligne). Ses 29 choix appliqués (`choix-du-dev.txt`) ; les 20 traits contraires corrigés par europe-map-33 sur son plan. **Résultat** :
confrontation 904 d'accord, **0 désaccord** (71 au départ). **Non fait, à son mot** : l'export, le commit (mes skills et scripts sont dans l'arbre).

**Le flux, tel qu'il marche maintenant** (`find-sources`, étapes 10b, 12, 13, 13b, 13c) : 2-3 chercheurs + 1 auditeur ; **jamais d'ordre
d'arrêt** à un chercheur qui atteint ses 60 tours — le relancer (« continue, ce n'est pas un ordre d'arrêt ») ; `rien_lu_check.py` refuse
« rien lu » tant qu'un ouvrage nommant la ville n'est pas dans `checkedWorks` ; `build_saisie.py` (porte `cmsChain`, `lon`, `lat`) ;
`rapport_html.py` (une carte par ville : tableau livres / base / carte dessinée, mini-carte, boutons = les colonnes + « Chercher encore »,
« Copier mes choix ») ; ses choix → `arbitrages.json` ; `garde_titre.py` et `garde_influence.py` (europe-map-33) sur le fichier de saisie
avant `region_gate.py` ; essai, écriture, `verify_batch.py`, `chain_check.py`.

**Trois pièges vus ce soir** : (1) **l'outil MCP `recall` de l'oracle échoue dans les agents** (« fetch failed ») alors que la ligne de
commande répond : leur donner la commande `node …/oracle/src/cli.ts recall|search … --work` ; (2) **`region_gate.py` lit l'index en
`immutable=1`, sans le journal WAL** : un livre indexé reste « non indexé » → `sqlite3 oracle.sqlite "PRAGMA wal_checkpoint(PASSIVE)"`
(le script reste à corriger) ; (3) **les déductions par « zone d'influence » recopient l'erreur de la ville modèle** — Porto mis sous Urgell
par le repli « 18 premiers caractères du nom de district » de `1400/iberie/travail/scripts/saisie.py` l. 532-537, puis 10 villages sous
Barcelone par le rattrapage du 06/12. **Ailleurs** : `garde_titre.py --base --year 1400` refuse encore **116 fiches** (Luxembourg sous la
Lusace, La Haye sous le Hainaut, Hongrie sous la Nouvelle Marche…) ; **2 011** sur toute la base (europe-map-33,
`/Volumes/Acer/atlas-historien/diagnostics/fiches-dont-le-titre-contredit-le-detenteur-2026-12-10.tsv`) — non touchées.

## ▶▶▶▶▶ 10/12, soir — L'EUROPE 1400 ASSEMBLÉE SUR UNE SEULE PLANCHE : LE CÔNE, LE SAINT-EMPIRE FAITS, LA FRANCE COMMENCÉE (europe-map-33)

**Sa demande** : tous les pays ensemble dans UNE carte, sur le grand plan du Cartographe (Web Mercator) ; **voir ce que je choisis, à chaque étape**
(« si moi je vois rien, on rentre dans le même délire qui a duré des mois ») ; un dessin propre, pas des frontières exactes ; il m'a corrigé :
je dessine **rien dans le Cartographe**, je prépare le dessin qui y sera projeté. **L'ordre** : (1) planche, (2) reprojeter, (3) nettoyer, puis les autres États.

**La planche colonne vertébrale : Poole 1902, carte 7, « Europe in 1360 »** (domaine public, 4045 × 3000, grille conique imprimée, contour rouge du Saint-Empire).
Choisie par moi ; Muir pl. 7 et Spruner-Menke k06 en réserve. **Fait, tout sur Acer dans `cartes/europe-1400/`** (`calage/`, `assemblage/`, `plan-1/`) :

- **Le calage par un cône** (`caler_conique.py` + test) : `caler_grille.py` échoue sur cette planche (grille fine sous les teintes, méridiens penchés de −0,7 à +0,45). Un cône à six
  nombres réglé sur toutes les lignes imprimées à la fois, d'abord sur une image floue puis nette. **Écart 66 km en moyenne sur 14 repères lus à la main (pire 116, Bagdad) :
  borne haute, mes lectures valent ±30-60 km.** Méridiens du nord droits à 2-5 px (4-10 km) ; **ceux du sud non mesurables** (grille cachée). Spec : `calage/spec-cone-poole7.json`, résultat `calage/cone-poole7.json`, image `calage/cone-poole7.png`.
  Le dev a validé la grille. `caler_grille.py` gagne `x_window` et `slope_max` (défauts inchangés, 2 tests).
- **La reprojection** (`reprojeter_planche.py` + test) : la planche dans le cadre `-14,30,50,72`, hors cadre imprimé seuls les pixels teintés sont gardés (le Portugal et la Norvège débordent).
  Images : `assemblage/poole7-reprojetee.png`, `poole7-sous-iberie.png`, `iberie-sur-europe-fin.png` (`rendre_plan.py --line 1`, trait fin, validé).
- **Le contour du Saint-Empire** (`extraire_contour.py` + test) : sur la planche d'ORIGINE (le trait reprojeté est haché), rouge franc, **fermeture de 6 px nécessaire : le trait imprimé a de vraies coupures**
  (côte de la Baltique, Emden : chord de 10-20 km). 674 points, 885 000 km². Premier essai FAUX (tolérance trop large : les teintes Habsbourg prises pour la ligne) : le trait vert coupait l'Autriche. Corrigé, contrôlé sur trois zooms.
- **L'assemblage** (`assembler_plan.py` + test) : `plan-1/` = Ibérie (5 États, inchangée) + Saint-Empire (orange `#f07818`, un seul bloc, de 1360) ; **s'arrête si un État ajouté en recouvre un autre**
  (les recouvrements d'enclaves de la base ne sont pas contrôlés). Image : `assemblage/europe-plan-1.png`.
- Aussi : `rendre_plan.py --line N` (test), `confrontation.tsv` de l'Ibérie = **vide, bug à moi (projeter.py)**, promis à f5, **pas fait** ; **`garde_influence.py` : f5 demande de refuser une déduction dont le souverain
  en haut de la chaîne ≠ celui du modèle (22 écarts sur 998 en 1400), promis, pas fait**.

**La France (commencée, rien d'écrit)** : sur la planche, la France est UN aplat vert (Bretagne, Bourgogne, Languedoc compris), borne est = le trait rouge ; l'Aquitaine est en pêche comme l'Angleterre (Aquitaine
**anglaise de 1360**, Brétigny — en 1400 la Guyenne est réduite : **décision à lui** : la France souveraine inclut-elle la Guyenne vassale ?). Couleurs mesurées : France ≈ (203,223,195) ; mer près des côtes presque la même
((199,226,211) golfe du Lion, (216,233,213) Manche) ; mer au large **blanche** (253,250,231) ; Saint-Empire blanc. **Donc la teinte seule ne sépare pas la France de la mer côtière** : ma méthode = classer par teinte (filtre médian pour
ôter le pointillé et les rivières), garder la composante qui contient Bourges, la **limiter à la terre de la France actuelle élargie de 40 km** (jamais de côte suivie, règle `coasts-are-never-followed`), puis contrôler par les villes du CMS dont le détenteur est la France
(la confrontation dira où la planche de 1360 s'écarte de 1400). Montrer l'image avant de passer aux autres États (Angleterre, Écosse, Norvège, Suède, Danemark, Pologne, Lituanie, Hongrie…, tous sans trait imprimé, seulement une teinte).

**La France, mise à jour (soir, après la décision du dev)** : sa décision — **la Guyenne reste anglaise, réduite à une bande Bordeaux–Dax–Bayonne le long du littoral (30 km de chaque côté), plus Calais
(disque de 18 km)** ; le reste de l'Aquitaine de 1360 (Poitou, Limousin, Périgord…) est français en 1400. Fait : `classer_teintes.py` (teinte « le vert domine » + `--with-peach`, filtre médian,
limite = terre de la France actuelle + 40 km en mer, fermeture ronde par shapely ; 16 tests), `zones_km.py` (bande et disque en km vrais ; 5 tests), `assembler_plan.py` (`contours`, `minus` ; 12 tests).
France = 516 724 km² (mer comprise), en **bleu** `#2f6fe4` (« il a fait bleu », lu comme la couleur de la France ; à confirmer) ; « royaume d'Angleterre » **provisoire** = seulement la Guyenne et Calais
(`royaume-d-angleterre`, rouge) en attendant l'île. **Aperçu NON JOINT** : `plan-2-apercu-non-joint/`, image `assemblage/europe-plan-2-apercu-ouest.png` ; `plan-2/` n'existe pas : **l'assemblage s'arrête**
(France recouvre la Castille de 1 632 km² : marge de 40 km en mer et sur les Pyrénées) = **il reste LA JONCTION DES FRONTIÈRES entre tous les États (`raccord_frontieres.py`, médiane + `prefer`) sur toute la carte**
(France/Saint-Empire le long du trait rouge, France/Castille-Aragon-Navarre aux Pyrénées, queue en mer devant la Provence). À faire ensuite : confrontation de la France aux villes du CMS (la méthode de
`montrer_peninsule.py` est écrite pour l'Ibérie seule : à généraliser, **sans fichier de test**), puis Angleterre, Écosse, Norvège, Suède, Danemark, Pologne, Lituanie, Hongrie.
**Fait pour f5** : colonne `lieu_id` (places.id) en dernière colonne de `cadre-lieux.tsv` et `confrontation.tsv` (Ibérie régénérée) ; `confrontation.tsv` ne liste que les désaccords (0 = en-tête seul, pas un bug).
**Promis à f5, pas fait** : `garde_influence.py` (refuser une déduction dont le souverain de tête ≠ celui du modèle).

**LA FRANCE, REPRISE DE ZÉRO (le dev, tard le 10/12 : « tu vas faire une projection de la France à partir d'une CARTE DE FRANCE, tu recommences »)** — j'avais pris le contour de la France
D'AUJOURD'HUI (Natural Earth, `france_propre.py`) : ce n'est pas ce qu'il demande, ce n'est plus la méthode (le script reste, pour les enclaves et la morsure en mer). **Ses choix de planches** :
**004 = Poole 1902, carte 56, « France in 1429 »** (`cartotheque/recul/1337-1453/france/2-vassaux-directs/poole-1902-map56.jpg`, 3890 × 3010, grille presque rectangulaire : méridiens verticaux,
~164 px/° de longitude, parallèles ~276 px/° ; le **trait bleu « Imperial Boundary »** est la frontière du Saint-Empire, imprimée ; limites de fiefs et Pyrénées en trait rouge ; insets en haut à gauche et en bas
à gauche, Brétigny 1360) **et 001 = Droysen 1886, p. 50, « Frankreich im XII. … XIV. und XV. Jahrhundert »** (`recul/1101-1500/france/2-vassaux-directs/droysen-1886-p50.jpg`, 6615 × 10358) **à AMALGAMER**
pour un résultat propre. **Ses critères, ses mots** : « pas de patate, pas d'arrondi, pas de triangle, pas de merdouillasse. Et des raccords propres. » **À faire, dans l'ordre** : (1) caler la 56
(`caler_grille.py` avec `x_window` 25–40 et `slope_max` 0,12 ; lire les x_top des méridiens W4, W2, 0, E2, E4, E6 aux étiquettes du haut, ×1,78 depuis l'image réduite ; les étiquettes des parallèles 50, 48, 46, 44, 42
sont sur le bord DROIT de la carte principale, le bord gauche est pris par les insets) puis, **à l'œil, par une image**, vérifier ; (2) caler la Droysen ; (3) reprojeter les deux (`reprojeter_planche.py` lit un
`cone.json` : à généraliser pour une grille `caler_grille`) ; (4) en tirer le contour extérieur de la France 1400 (côtes, trait bleu à l'est, trait rouge aux Pyrénées), **trait par trait, sans teinte** ;
(5) **amalgame** : confronter les deux contours, garder ce qui s'accorde, **segments droits propres**, jamais de blob ; (6) la frontière avec le Saint-Empire = le trait bleu **et** le contour rouge de la planche
d'Europe (déjà extrait) : une seule ligne commune ; (7) l'Angleterre : Guyenne = bande de Bordeaux à Bayonne et Calais, **en mer une bande perpendiculaire à la côte** (`mordre_mer.py`, déjà branché dans `france_propre.py`).
**Autres décisions du dev ce soir** : « Documentation ! » → fait (glossaire, `files/plans/historian/europe-sur-une-planche.md`, `draw-from-plate/SKILL.md`, `scripts/README.md` généré par `doc_index.py <dossier>`) ;
**les frontières entre États : pas maintenant**. **Ibérie 1400 après les saisies de f5 : 1 035 lieux, 975 d'accord, 0 désaccord** (dit à f5). `planches_candidates.py` (page de vignettes ; options `--zone --overlap --public --title`) sert au choix des planches
(`assemblage/planches-1400-francefrankr/index.html`) ; **la page « zone par zone » qu'il refuse n'est PAS ce script** : lui, il choisit une planche par pays. **Mes fautes ce soir** : un contour de la France pris d'un classement de teintes (déchiqueté), puis
du contour d'aujourd'hui (pas une carte de 1400) ; deux fois « bug » dit à tort ; des tests faux de ma main (corrigés) ; un contour du Saint-Empire d'abord faux (teintes Habsbourg prises pour la ligne, vu à l'œil et corrigé).

**Rien n'est commité** (scripts neufs de `draw-from-plate/scripts/` : `caler_conique`, `reprojeter_planche`, `extraire_contour`, `assembler_plan`, chacun avec son `.test.py` ; modifiés : `caler_grille`, `rendre_plan`).
Se prévenir avec f5 avant le commit, `git commit -- <fichiers nommés>`. **L'oracle est arrêté** (f5 l'a coupé à 20 h 40).

## ▶▶▶▶ 10/12, 20 h 10 — POINT DE REPRISE : L'IBÉRIE 1400 EST PROJETÉE ; LA CARTE ENTIÈRE ATTEND SON MOT

**Où on s'est arrêtés.** Le dev a dit « Attends » juste avant que je commence : **ne rien commencer sans son mot**. Sa proposition : « préparer la carte dans son
intégralité ». Ma proposition, restée sans réponse : un **tableau de 1400 région par région** (la meilleure planche de chaque zone du tableau de couverture,
a-t-elle une grille ? que lui manque-t-il ?), qu'il valide avant tout tracé. Le point d'appui : l'unité n'est pas « toute l'Europe d'un coup » mais **une planche =
une spec par région**, assemblées dans le plan Mercator commun puis raccordées aux coutures. **Limite à lever avant l'assemblage** : les seuils sont en km vrais à
UNE latitude de référence (`Plane`) ; un assemblage de la Sicile à la Laponie demande des seuils qui suivent la latitude. Calage sans grille : à faire (points de
contrôle, peut-être les villes du CMS).

**Ce qui est fait et prêt** (`/Volumes/Acer/atlas-historien/cartes/iberie-1400/`) : `plan.png`, `confrontation.png` (le dev l'a vue ouverte), `polities.json` et
`registry.json` au format du Cartographe (anchors en lon/lat, 4 645 ancres, 5 États), `cadre-lieux.tsv`, `desaccords-par-cause.md`, `rapport.txt`. **1 035 lieux, 901 d'accord,
3 désaccords : Porto et Arouca** (CMS Aragon, à plus de 500 km ; **la base n'a pas de forme pour un monastère détenteur ni pour un évêque sans nom**, décision de
modèle à lui, notée dans `known-issues/cms.md`) **et Rojales** (proche du trait ; f5 penche pour le CMS, Orihuela relève de l'Aragon depuis 1304-1305, il le lit en tête
de sa prochaine recherche). **Relancer** : `/Volumes/Acer/atlas-historien/outils/py .claude/skills/draw-from-plate/scripts/projeter.py .claude/skills/draw-from-plate/scripts/projeter.iberie-1400.json`
(66 s ; **lit cms.db : jamais pendant une saisie de f5, il me prévient**).

**Pas encore fait, dans l'ordre que je proposerais** : (1) la copie du 1400 sur Acer avec ce plan posé dedans, que le dev ouvre dans son Cartographe (« tant que je n'ai
pas une image redessinable dans le Cartographe, je n'ai rien » ; je l'avais proposée, il a répondu à côté) ; (2) le tableau de 1400 par région ; (3) la skill qui
range l'algorithme (`projeter.py`, la spec, `prefer`, `temoins`, le nettoyage, les `.test.py`) : il a dit « peut-être, étape par étape » ; (4) la Castille et ses
vassaux (`vassals_of`, même chemin que l'Aragon). **Les deux gardes ne sont pas branchées** (à son mot et à celui de f5, avant `region_gate`) ; 116 fiches de 1400
et 2 011 en tout restent à examiner par la recherche (`diagnostics/fiches-dont-le-titre-contredit-le-detenteur-2026-12-10.tsv`).

**Les fichiers non commités à nommer au commit** (`git commit -- <fichiers>`, jamais une liste calculée ; **croisés avec f5** sur `find-sources/SKILL.md`, `enter-in-cms/SKILL.md`,
`bulk-entry/scripts/README.md`, `build_saisie.py`, `rapport_html.py`, qui sont à lui ; **se prévenir avant chaque commit**) : à moi — `bulk-entry/scripts/` : `plan_geo.py`, `garde_titre.py`,
`garde_influence.py` (chacun avec son `.test.py`), `controle_cadre.py`, `doc_index.py` ; `draw-from-plate/scripts/` : `raccord_frontieres.py`, `temoins.py`, `grouper_desaccords.py`
(avec leurs `.test.py`), `projeter.py`, `projeter.iberie-1400.json`, `montrer_peninsule.py`, `montrer_vassaux.py`, `exporter_plan.py`, `etats_peninsule.py`, `suivre_ligne.py` ; les 16 `.test.py`
renommés (deux anciens noms étaient suivis : `test_check_dropped.py`, `test_influence.py` — les nommer à la suppression) ; `rules/tests.md`, `files/plans/glossaire.md`, `completed.md`, ce fichier.

## ▶▶▶ 10/12, 17 h 10 — LA PROJECTION DES CARTES EN PLAN DE DESSIN : LE FLOW À TERMINER (son ordre : arrêt à 69 % du contexte)

**Son objectif, ses mots** : _« avoir un dessin déjà fini à reprojeter directement, sans erreur, sans amas de points, sans défaut.
Chaque tracé de pays donnera lieu à une correction des villes que l'on délèguera à l'autre historien, qui appliquera, avec le
résultat de ton travail, le nouveau flow qui intègre le cadre. Chaque projection de pays générée sera utilisée comme cadre par
l'autre historien. D'abord on teste, puis on automatise, puis on industrialise. »_ **Son mode** : je décide sans lui poser de
question quand il le dit (« tu sais ce que tu as à faire ») ; **c'est le script qui nettoie, pas moi** (_« tu n'es pas un
programme »_) ; la mémoire ne sert pas à ça ; ne jamais lui parler de licence pour la collecte.

**Fait, tout non commité, sur `main`** (14 suites de tests, toutes vertes ; docstrings Google partout, preuve que la logique n'a
pas bougé) :

- **Le flux de recherche refait** : `find-sources` v4.2 (étape du cadre `cadre.tsv`, étape 13b = la page `rapport_html.py`) ;
  `audit_lot.py` (identifiants de pays, `missing_top_polity`, `unknown_district_ref`) ; `cadre.py` ; `build_saisie.py` ;
  les agents. **Sa décision B** : oracle ou disque hors service = tout s'arrête, sans repli (`oracle_status.py`, `preflight.py`,
  `prepare.py`, les deux agents) ; il est prévenu par notification macOS et `PushNotification` ; **le mail est en attente**
  (`notify_mail.py` écrit ; le mot de passe d'application Yahoo de `.env.local` fait 12 caractères, il en faut 16 ; il ne veut
  pas y revenir). L'oracle : l'image était saine, l'incident du début passager.
- **La chaîne de projection**, dans `.claude/skills/draw-from-plate/scripts/`, point d'entrée **`projeter.py <spec>`**
  (`projeter.iberie-1400.json`) : `caler_grille.py` (calage par la grille ; **Poole : 0,8 km en moyenne, 3,2 au pire en validation
  croisée**), `suivre_ligne.py` (le trait imprimé suivi dans un couloir ; Portugal 87 703 km², Castille 358 262, Grenade 32 642),
  `etats_peninsule.py` (Navarre **provisoire** = province actuelle ; Aragon = le reste de l'Espagne continentale),
  `mordre_mer.py` (20 km, plafond 40, mer partagée par le rivage le plus proche), `exporter_plan.py` (`polities.json` et
  `registry.json`, points d'ancrage partagés), `rendre_plan.py`, `montrer_peninsule.py` (la confrontation au CMS),
  `montrer_vassaux.py`, `espace_travail.py` (**le nettoyage par le script**, `manifest.json`). **Sortie** :
  `/Volumes/Acer/atlas-historien/cartes/iberie-1400/` (`plan.png`, `polities.json`, `registry.json`, `confrontation.png` et
  `.txt`, `rapport.txt`). Une exécution : 43 s.

**À FAIRE, dans l'ordre (le sien : d'abord les frontières entre États, puis les villes)** :

1. **FAIT (10/12, après 17 h 10) — le raccord des frontières entre États** : `raccord_frontieres.py` (19 tests, dont une garde
   cassée exprès : 3 tombent), branché dans `projeter.py` à la place de `MP.disjoint`. Un point revient à l'État où il est le plus
   profond (mesuré aux seuls bords de contact, jamais à la côte), sinon au plus proche : la frontière est la **médiane** ; une
   **préférence** par paire (`prefer`, dans la spec) fait tenir le tracé d'un État contre un voisin ; tout noeud en une fois,
   chaque frontière simplifiée **une fois** (0,4 km), la côte jamais ; erreur levée si recouvrement, écart de terre, gain ou perte
   hors des recouvrements/interstices, ou aire déplacée de plus de 0,5 % par la simplification. **Ibérie 1400, États principaux
   seuls** : 5 134 km² de recouvrement tranchés, 3 814 km² d'interstices comblés, 82 frontières, 6 441 points → 1 035. Préférences
   posées par moi (à confirmer) : Grenade sur Castille (la Castille recouvrait Grenade de 5 021 km²), Castille sur Aragon dérivé
   et sur Navarre provisoire, Aragon sur Navarre ; Portugal/Castille à la médiane (2 555 km² d'interstices, deux traits imprimés).
   **À lui de regarder** : `cartes/iberie-1400/plan.png` ; la Navarre grandit de 9 % (elle rejoint les lignes de ses voisins) ;
   **Les tracés parasites des côtes (sa remarque, 10/12) : traités le même soir** par `clean_partition` (mêmes `raccord_frontieres.py`) —
   trous, lamelles, enclaves < 40 km², côte lissée ; 67 anneaux → 1 pour le Portugal, ancres 6 095 → 2 150 ; le rapport nomme chaque enclave
   déplacée (dont **Grenade → Castille, 34 km² vers (-1,53 ; 37,44)**, à lui de dire). **Reste à faire : le plan chargé dans le Cartographe**
   (il n'a rien vu tant que ce n'est pas redessinable) ; images ouvertes pour lui le 10/12.
   **Étape 2 de l'algorithme (les villes) : la confrontation se fait maintenant contre le plan FINAL** (`MP.render`, plus les tracés bruts) et écrit
   `confrontation.tsv` (lieu, carte, CMS, distance à la frontière, verdict) : 1 039 lieux, 838 d'accord, 71 en désaccord (14 près de la frontière,
   57 « CMS à vérifier »). Causes en série : 10 villages de Porto sous le comté de Barcelone ; 6 de l'ordre de Santiago donnés à la Castille alors
   que la carte les met au Portugal ; les ordres (Saint-Jean, Calatrava) classés sous l'autre royaume ; 8 lieux de Castille dans le tracé de Grenade.
   **Passé à europe-map-f5 le 10/12 (message envoyé)** : corriger les villes selon le plan avec le nouveau flux, rendre son rapport en HTML en disant
   où il est, ne pas trancher les contradictions ni les 14 lieux de frontière (le dev revient le voir), CMS corrigé par les saisies. Fichiers :
   `cartes/iberie-1400/` — `cadre-lieux.tsv` (le cadre par lieu), `desaccords-par-cause.md` (24 séries), `confrontation.png`/`.tsv`. Mon rôle ensuite :
   si son rapport montre un trait faux, je le corrige par le script ; **ensuite, étape 3 de l'algorithme : la Castille et ses vassaux, puis une spec
   par région pour poser toute la carte d'un coup.** Scripts neufs, tous avec leur `.test.py` : `raccord_frontieres`, `grouper_desaccords`.
   **DIAGNOSTIC DES ABSURDITÉS (10/12, à la demande du dev : « comment la recherche a pu saisir ça »)** : Porto sous l'Aragon vient d'un titre faux à la saisie
   (`saisie-iberie-1400.json` op. 1092 : QID du diocèse de Porto juste, `holderTitle` = titre d'Urgell, aucune op. ne crée l'évêché de Porto) ; les dix
   villages voisins ont été **déduits** (« zone d'influence de Porto ») par le rattrapage du 6/12 à 19 h 33 depuis cette chaîne fausse. 2 011 fiches du CMS ont un
   `holder_qid` ≠ QID du territoire de leur titre (liste : `diagnostics/fiches-dont-le-titre-contredit-le-detenteur-2026-12-10.tsv`), 101 des 116 de 1400 dans
   le lot de 19 h. Piste : `rattrapage.py` `title_for()` prend « le plus récent » titre d'une personne sans vérifier le territoire. Gardes proposées, non écrites :
   (a) refuser à la saisie un `holderQid` ≠ territoire du titre ; (b) pas de déduction d'influence depuis une chaîne non vérifiée ; (c) distance à l'État du CMS
   (colonne `distance_etat_cms_km` de la confrontation, faite). Envoyé à f5.
   **Témoins (10/12) : les 20 décisions du dev appliquées au plan** (`temoins.py` + `.test.py`, 15 tests, branché dans `projeter.py` par `spec['temoins']` =
   `1400/iberie-frontieres/resultats/traits-a-deplacer.txt`, marge 6 km, 40 km au plus) : chaque ville décidée est amenée dans son État par un coin arrondi, les villes
   trop loin lèvent une erreur. Résultat : 1 036 lieux, 853 d'accord, 52 en désaccord (6 près de la frontière, 46 « CMS à vérifier »), contre 71 avant. Pulpí et Puerto
   Lumbreras étaient déjà justes (Lorca = Castille). Villena reste une enclave castillane dans l'Aragon (juste). **À faire : les 46 désaccords restants sont des
   erreurs de CMS (Porto, ordres), à corriger par f5 après le branchement des gardes.**
   **Après la saisie de f5 (107 opérations, le mot du dev) : l'Ibérie 1400 rejouée, 1 035 lieux, 897 d'accord, 7 en désaccord** (52 avant) : Porto, Arouca, Sever do Vouga
   (CMS Aragon, pas de titre possible pour un évêque sans nom ou un monastère), Odemira, Macedo de Cavaleiros, Château de Maceda (à chercher encore), Rojales (proche de la
   frontière : le trait a glissé avec Almoradí et Orihuela). `garde_titre --base` compte encore 116 fiches contradictoires en 1400 (hors Ibérie pour la plupart).
   **Gardes écrites (10/12), NON branchées, à brancher à son mot** : `bulk-entry/scripts/garde_titre.py` (a : holderQid ≠ territoire du titre → refus ; `--base` pour
   la base) et `garde_influence.py` (b : déduction par zone d'influence refusée si le modèle est faux ou sa chaîne non sourcée), chacune avec son `.test.py`.
   Essayées sur la vraie saisie de l'Ibérie 1400 : (a) refuse Porto et Graus (2 sur 527) ; (b) refuse exactement les 10 villages de Porto (498 déductions, 488 acceptées).
   Cause réelle de Porto (f5) : le repli de `1400/iberie/travail/scripts/saisie.py` l. 532-537 compare les 18 premiers caractères d'un nom de district.
   **Contrainte du dev (10/12) : au final on dessine sur la projection complète de l'Europe, celle du Cartographe (Web Mercator). FAIT le même soir :**
   `bulk-entry/scripts/plan_geo.py` (+ `.test.py`, 15 tests) est le seul plan de travail (Mercator en km, ancres en lon/lat, `Plane` = seuils en km vrais
   à une latitude de référence, `true_area_km2` géodésique) ; `controle_cadre`, `exporter_plan`, `etats_peninsule`, `suivre_ligne`, `montrer_*` et `projeter`
   l'utilisent ; la spec donne `lat_ref` (par défaut le centre du cadrage). L'Ibérie rejouée : mêmes résultats, aires exactes (Portugal 88 712, Castille
   354 206, Aragon 108 983, Navarre 10 927, Grenade 32 644 km²), 18 suites vertes. **Reste hors de la chaîne, ancien flux à 40° :** `compose.py`, `geodata.py`.
2. **Refaire l'image avec JUSTE les pays** (`"vassals_of": []` dans la spec) : sans vassaux, frontières propres.
3. Ensuite les correspondances des villes — **déléguées à l'autre historien**, qui prend `plan` et `confrontation` comme cadre.
4. Caler les autres cartes (Shepherd 1360, Freeman carte 64 : projections différentes), accord calculé entre cartes, un
   `cadre.tsv` par accord ; Poole couvre 1263-1492, pas 1400.
5. Les comtés et vassaux de la **Castille** (même chemin que l'Aragon), puis industrialiser (une spec par région).

**Défauts connus du plan, mesurés** (le rapport les dit) : 55 morceaux de terre sans État, 10 523 km² dont les Baléares (3 648) ;
18 % seulement des ancres partagées ; Navarre provisoire (sa bande grise ne s'isole pas par la couleur) ; Aragon sans Baléares ni
Roussillon, Majorque (46 lieux) et Trinacrie (94) hors contour ; 36 tronçons du Portugal sans trait ; Olivença, Badajoz, la
frontière de Grenade et du Sud-Est à trancher avec les cartes de 1360.

**Ce que le CMS devra corriger, trouvé par la confrontation** (1 037 lieux de 1400 : 767 d'accord, 61 en désaccord ; liste
complète dans `cartes/iberie-1400/confrontation.txt`) : **13 lieux autour de Porto** (Valongo, Arouca, Gondomar, Cinfães,
Castro Daire, Sever do Vouga, Vale de Cambra…) tenus par le comté de Barcelone puis Aragon, et Porto par l'évêché d'Urgell ;
Bragança, Macedo de Cavaleiros, Coruche, Moita, Odemira tenus par la Castille ; les places de l'ordre de Santiago (Alcácer do
Sal, Mértola, Santiago do Cacém, Palmela, Arruda) rattachées à la Castille (branche portugaise ?) ; Ourense, Maceda, Sobroso,
Monterrey donnés au Portugal ; Lora del Río à Saint-Jean sous Aragon ; Grenade/Castille à la frontière (Álora, Cártama,
Huétor-Tájar / Torredelcampo, Torredonjimeno, Puerto Lumbreras). **Aucune n'est corrigée** : rien n'est entré dans le CMS.

**L'équipe** : l'autre historien (europe-map-f5) sait ce que je tiens (l'Ibérie 1400, ces scripts, le dossier `cartes/iberie-1400/`)
et ne touche à rien sans le mot du dev. **Au démarrage** : l'oracle est arrêté (règle de `/end-session`) : `cli.ts start`, puis
`oracle_status.py` doit sortir 0. **Aucun commit** ; à son mot, par `git commit -- <fichiers nommés>` (f5 a commité
`next-historian.md` en `a4f2fc54`).

## ▶▶ 10/12, 0 h 08 → 15 h 39 — LA COLLECTE DES CARTES (CARTO-696) : LE REGISTRE DES CARTES À 1 522 CARTES

**Le plan** : `/Volumes/Acer/atlas-historien/cartes/cartotheque/PLAN-NUIT.md`. **Le registre des cartes** (son mot, 10/12 vers
10 h, pas « catalogue ») : `cartotheque/registre-des-cartes.tsv`, une ligne par carte, produit par
`_outils/cataloguer.py` ; `_outils/verifier.py` = 0 sur tout ; `couverture.md` = le tableau siècle × région.

- **Session A (europe-map-f5)**, reprise : `cartotheque/_travail/europe-map-f5/reprise.md` (le détail : `journal.md`).
  **Faits (669 cartes)** : Shepherd 1911 (PCL, 88 + 10), Spruner-Menke 1880 (169), Spruner 1854 (David Rumsey, NC, 60),
  _Atlas antiquus_ 1865 (17), Dow 1909 (archive.org, 43), Freeman 1903 (56), Poole 1902 (77), Muir 1911 (44),
  Droysen 1886 (Polona, 63). **En cours** : Putzger 1905 (72 pages lues ; 12 arrivées avant la coupure du disque à
  ~15 h — relancer `a5-putzger/telecharger.py`, il saute ce qui est là) ; puis `a6/telecharger.py tout`.
  **Reste** : Vidal de La Blache 1894 (rcin, table OCR illisible), les 5 cartes noires de Poole (6, 20, 24, 28, 38),
  Putzger 1923 (214 pages Polona), Shepherd 1923/1926.
- **Session B (europe-map-33)** : B3 et B1 finis (895 lignes) ; B2 en cours sans ligne (une carte n'entre que lue en
  grand) ; reprise : `cartotheque/_travail/europe-map-33/reprise.md`.
- **Les cartes de Commons par siècle (A6), en quarantaine** — mon choix, à confirmer : 9 287 listées, 6 815 retenues,
  classées par script (≈ 1 erreur sur 10 à l'essai) → `a6/fichiers/` + `a6/proposition.tsv`, **pas au registre**
  avant lecture. ~110 téléchargées.
- **Attendent le dev** : l'adresse du dépôt public comme contact dans les requêtes à Wikimedia (question de 3 h 40 :
  sans elle, Commons refuse en série — 429 — et l'A6 prendrait des jours) ; la quarantaine ; Google Images
  (CONNEXION IMPOSSIBLE par script) ; Gallica bloqué par Cloudflare pour les scripts (son Chrome passe, connecté) ;
  la règle « toutes les cartes d'Europe datées, thématiques comprises » ; le djvu de `bibliotheque/` non lu.
- **Pièges** : exFAT ignore la casse et décompose les accents → noms en minuscules, sans accent (`verifier.py` le
  refuse) ; un `find -empty -delete` retire les dossiers de l'autre session (interdit) ; le PDF Google de Dow
  (`bibliotheque/`) a son détail en JBIG2 qu'aucun outil du disque ne rend ; les grands originaux de Commons : une
  page toutes les 90 s, cinq minutes de pause après un refus.
- **Aucun agent, rien dans le CMS, l'export, `years/`, le code.** Après la collecte : les cartes amalgamées (cran 1
  souverains, cran 2 vassaux directs) — il décidera. Les 91 fins de règne écrites de mémoire restent à son mot.

## ▶ Avant — 10/12, 0 h 50 : L'AN 1000, LES CARTES FAITES, LES SOUVERAINS ÉBAUCHÉS, 15 LECTURES TRANCHÉES

**Budget** (son compteur) : départ ~10,8 %, 13 % à 21 h 15 (codeur compris) ; plafond **25 %**. Mesure :
`outils/mesures/nuit_cout.py ~/.claude/projects 1796842163 …` (ma part ≈ 1/5 des tokens de la soirée).

**Fait** (tout sur Acer, `1000/`) : Channon découpé + sommaire ; **le texte des 7 atlas scannés du dev dans l'oracle**
(`bibliotheque-texte/scan-*`, 533 passages) ; 22 cartes Commons (`1000/cartes/`, Shepherd et Droysen calquables) ;
Gourmaud en 6000 px (6 tuiles) ; Pogonowski, Haldon, Haywood (`1000/cartes/bibliotheque/`) ; Duby, GEO, Hupchick, España
regardés. **`1000/toponymie.md`** (tous les noms + **la liste des lectures**, la plupart tranchées avec ouvrage, page,
citation) ; **`1000/souverains.md`** (≈ 45 souverains, chacun C / L / À LIRE ; les noms des princes de mémoire).
**Ses décisions** : la Hongrie de 1000 est une **principauté** ; l'événement « Couronnement d'Étienne Iᵉʳ » saisi (n° 12,
Esztergom, fin 1000 « vers », Shepard + Pauler ; personne n° 2566).

**À lire encore** (`1000/fiche.md`, `toponymie.md`) : Slaves de l'Elbe ; Venise en Dalmatie (Kretschmayr p. 135) ; Tao
(l'année) ; Viken (la date) ; Orcades ; sud du Douro ; Bohême → Empire (un fait de 1000) ; Namur et Luxembourg →
Lotharingie (Vanderkindere II) ; la dette de lecture (Berend 2013, Barford, NCMH III : prêt seulement — son Chrome).
**Ensuite** : saisir les souverains et leurs liens lus, puis les villes ; la page « pas trouvé ».

**Le rattrapage des chaînes** (sa demande « Ok go », `/Volumes/Acer/atlas-historien/workspaces/enter-in-cms/rattrapage-des-chaines-2026-12-10/fiche.md`) : 5
lots écrits — 25 souverains de fait cochés, 34 fins de titre posées, 30 vassaux décochés ; chaînes sans souverain sur
1100-1500 : 1 784 → 810 ; 1500 entière. **Reste à lire** : 21 hommages peut-être effectifs, ~210 vassaux sans lien, 721
fiches sans tenant (1200 : 614, 1300 : 107), 7 cas de sa 1100 (Sicile, Naples aux deux suzerains, Dioclée, Zirides,
Antioche, Jérusalem, Médine). **CMS-695** (un titre souverain d'une seule année) : son arbitrage. Pauler I : doublon fondu.

**Commits** : tout poussé, `main` = `47e452c5` (10/12, 0 h 40). **L'oracle arrêté** à la fin de session (Qdrant par `kill -9`
apprès 20 s : la collection à recompter au prochain `start`). **Le disque Acer est apparu absent** à 0 h 45 de ma session
(`/Volumes/` sans lui) alors que le dev le voit monté : à vérifier au démarrage (`ls /Volumes/Acer`).

## ▶ Avant — 09/12, 19 h 40 : L'AN 1000, PUIS 1500 — D'ABORD COLLECTER LES CARTES

**Sa demande du soir** (09/12, 19 h) : faire **l'an 1000 puis l'an 1500**, **sans rien inventer** — ce qui n'est pas
trouvé est dit (« je n'ai pas trouvé ceci, cela »), sur une page, jamais bouché par un pays inventé. Une session neuve,
**son compteur de la semaine noté avant** (la dernière tentative de l'an 1000 : 82,5 M tokens ; son objectif ≤ 15 % de
sa semaine par carte), mesuré à la fin (`outils/mesures/nuit_cout.py`).

**Ses mots, à tenir — tous** :

1. **Des cartes, beaucoup, avant toute ville** : _« il te faut la toponymie … tu peux faire des recherches à partir de
   la toponymie »_. Les cartes donnent **les noms** (pays, peuples, villes, châteaux, régions de l'époque) — chacun une
   piste de recherche — et **une estimation des formes** : on reprend ce qu'on veut ; une carte **CC** peut servir au
   tracé, citée (_« on va pas en mourir »_). **Wikipédia et Commons d'abord**, _« même si c'est des cartes toutes
   pourries, on s'en fout, faut des cartes »_ — pour **confronter ce qu'il m'a donné à ce que je trouve**.
2. **Ses scans couvrent tous les pays de l'an 1000 à 1400-1500** (_« tous les pays, je te les ai tous mis »_) :
   l'Espagne (_Atlas de historia de España_), les îles Britanniques, les Balkans, la Méditerranée, Duby, l'Atlas GEO,
   et **l'_Atlas historique de la Russie_ de Channon et Hudson**, scanné aujourd'hui à 15 h
   (`ATLAS-BOOKS/atlas historique de la russie/2026-12-09-0006.pdf`, 39 Mo) — **pas encore dans `cartes-sommaire.md`** :
   le découper en PNG (`outils/pdf2png.py`) et en faire le sommaire **en premier**. **La France de l'an 1000 : Duby**
   (_« facile, tu prends Georges Duby »_ — une référence sous droit : lue, jamais calquée).
3. **Les côtes propres, de construction** (_« il faut qu'on n'ait pas à revenir des milliards de fois »_) : **aucune
   côte tracée** — les contours partent en mer (~40 km), l'atlas les coupe sur le masque des terres, le même pour toutes
   les années (mémoire `coasts-are-never-followed`). Avant de lui montrer : un script prouve qu'**aucune terre côtière
   n'est sans pays**, puis la carte entière est confrontée à ses atlas (`/draw-from-plate`, « Always »).
4. **Sa méthode du 09/12, déjà dans les skills** (`/find-sources` v3, `roles/historian.md`) : `evidents.md` d'abord ;
   du plus grand au plus petit (souverains → vassaux → villes) ; la carte produite confrontée à toutes les cartes.

**L'ordre de l'an 1000** : (1) le sommaire de Channon ; (2) la collecte — ses scans, `bibliotheque/`, Commons et
Wikipédia toutes langues, archive.org — chaque carte dans `cartes-sommaire.md` avec sa licence ; (3) **la liste des
noms par carte et par région** (`1000/toponymie.md`) ; (4) les souverains ébauchés depuis les cartes, puis lus dans
les livres à partir des noms ; (5) les villes, qui précisent et vérifient ; (6) la page « pas trouvé ». **Déjà là** :
`1000/evidents.md` (vérifié en partie), la Pologne-Hongrie préparée non écrite
(`1000/pologne-hongrie/travail/saisie-pologne-hongrie-1000.json`, à refaire au filtre « existence lue »), 27 fiches
lues de l'Empire gardées (exportées dans `b56b3ecd`).

**Fait ce soir, poussé** (`main` = `e5f6dfac`) : `b56b3ecd` (1200-1400 corrigées + l'export : Lemnos, Imbros, Thasos
byzantines, Samothrace et Enez à la seigneurie d'Ainos — Koder, TIB 10 ; l'Égypte et la Cyrénaïque de 1200 coupées à
la terre habitée), `496e7edb` (mes skills), `2fcb68b0` et `e5f6dfac` (**ses** retouches : les frontières du
Saint-Empire uniformisées, les couleurs accordées d'un siècle à l'autre, une coquille). La base : 4 lieux, 1 nom
d'époque (Imbros), 4 fiches 1400 (verify 9/9) ; `names:check` ne les signale pas. L'oracle : 5 livres indexés et
plongés (7 518 passages).

**MA FAUTE DU JOUR, À NE PAS REFAIRE** : mes scripts de correction ont **renuméroté les points** de 1200, 1300, 1400
sans reporter les surcharges de frontières (`borders.json` désigne ses points par numéro) — 105 sur 112 cassées, sans
un mot (mesuré : `cartes/diagnostic-surcharges-2026-12-09/runs_valides.py`). Il les a refaites à la main. **Après tout
script qui réécrit `polities.json` : `clean-map/scripts/remap_borders.py <avant> <après> --write`, puis
`runs_valides.py` = 0 cassée** — écrit dans `/clean-map`. **À proposer au codeur** (il me l'a demandé, ticket pas
encore créé) : un bug « une surcharge qui ne suit plus aucune frontière passe sans bruit » — la génération de la carte
la signale ou la refuse. Une surcharge brun foncé de 1200 (477 points, vers 0,9° E 46,2° N) a disparu dans ses
retouches : à lui demander si c'est voulu.

**Avec le codeur** : **le prévenir avant chaque commit** (sa demande : un `git add` de sa part pendant mon commit a
emporté sept de ses fichiers, défait par `reset --soft`, recommité par `git commit -- <fichiers>`) ; **commiter
toujours par `git commit -F - -- <fichiers nommés>`**, qui laisse son index intact. Le serveur du CMS se lance et
s'arrête sans contrainte, par qui en a besoin (le dev, 09/12).

**Encore ouverts de l'après-midi** (la liste plus bas) : les pays de la base sans contour (Ainos fait), les
anachronismes de Cliopatria, la 1100 au contrôle des capitales ; les îles : les canaux autres que la TIB non passés
(`region_gate` refuserait la zone `1400/iles-egee-nord`).

## Les cartes — l'épique CARTO-400 (les vingt cartes de base)

| année      | où                                                                      | état                          | ce qui lui reste (le détail sur son ticket)                                              |
| ---------- | ----------------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| 1000       | worktree `years/1000` (+ une copie non commitée dans l'arbre de `main`) | générée, build OK — CARTO-403 | Grande-Bretagne, Irlande, Sardaigne ; Bouyides et Danemark (grosses reprises) ; 6 côtes  |
| 1100, 1200 | `main`, publiées                                                        | les siennes                   | —                                                                                        |
| 1300       | `main`, publiée (`3c9e335`)                                             | retouchée par lui             | provenance ATLAS-408 : version Cliopatria v0.2.1 et article (Bennett et al. 2025) donnés |
| 1400       | worktree `years/1400`                                                   | générée, build OK — CARTO-404 | 6 îles partagées ; 5 grosses reprises ; 7 côtes                                          |
| 1500       | worktree `years/1500`                                                   | générée, build OK — CARTO-405 | Grande-Bretagne ; khanat de Crimée ; Naples, Raguse                                      |
| 1600       | worktree `years/1600`                                                   | générée, build OK — CARTO-406 | Grande-Bretagne et Irlande ; Danemark-Norvège, Crimée ; 53 pays seulement avec Wikidata  |

**Sa décision (09/11)** : 1000, 1400, 1500, 1600 (et 1700) **ne se commitent pas** tant que lui et moi ne les avons pas
finies de nettoyer ; aucune ne se copie dans `main` avant son mot. L'index du worktree liste les sept (pour le build),
jamais commité.

**La course d'une carte** (≈ 25–40 min de gestes) : l'import (`files/spikes/cliopatria-import/` : `resolve.py` puis
`convert.ts`), puis les six passes de `/use-cartographer` (« The order of work »). **Le chef d'orchestre des passes**
est `files/maps/pipeline/plan.mjs` + `plan.sh` dans le worktree (git-ignorés) — **une dette** : à faire entrer dans la
skill, avec ses tests. Les plans et registres de chaque année : `files/maps/<année>/` du worktree. Il faut recréer à
chaque session : les bibliothèques Python `shapely`, `pypdf`, `pillow` dans `/Volumes/Acer/atlas-historien/outils/python/`
(une fois, `pip install --target`, lancées par `outils/py`), et la base de Cliopatria
dézippée depuis `opensrc/repos/github.com/Seshat-Global-History-Databank/cliopatria/cliopatria.geojson.zip`.

**1700 et après** : OpenHistoricalMap (CC0), `files/spikes/fetch-ohm/fetch-ohm.mjs` — pas encore au format d'une année
du Cartographe.

## Les sources

- **La méthode** : `/use-cartographer` `references/layers.md` (la couche de base, les calques de vérification, les
  villes, la mention) ; `/find-sources` (neutre — toutes les hypothèses suivies ; l'index des livres, récursif, sur
  archive.org, JSTOR, la BnF).
- **Les scans d'atlas** : la recette est `find-sources/references/scanning.md` (VueScan, 300 dpi, feuille noire). Il
  scanne sur un disque externe en **exFAT** (nom à me donner) ; le premier atlas, _Les Balkans, atlas historique_
  (Hupchick, Cox), a 12 pages dans `/Volumes/mùùùmù/ATLAS-BOOKS/2026-11-10-0001.pdf`. Plusieurs séances = plusieurs
  PDF, que j'assemble avec `pypdf` (les originaux gardés).
- **Shepherd** (1911/1923) est un calque comme Cliopatria (sa décision, ATLAS-153).

## Ouvert, à sa décision

- **La règle d'arrêt de la recherche récursive** (ma proposition, « à confirmer » dans `/find-sources`).
- **Le registre des couleurs** tiré de sa 1100 (un pays garde sa couleur ; un vassal prend celle de son suzerain ; un
  successeur hérite) — proposé, pas lancé.
- **Les lacs partagés entre un pays et une terre sans maître** : le geste des lacs coupés, pas celui de l'île.
- **ATLAS-410** (dans Idées) : les frontières de chaque année publiées en traits, sous CC BY-SA.
