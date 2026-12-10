# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶▶▶ 10/12, 15 h 30 — LE DISQUE ACER EST DÉBRANCHÉ PAR LE DEV (donc plus d'oracle, plus de recherche)

**Fait cet après-midi, non commité** (le dev a validé le dictionnaire avec `places` comme format de lot) : `find-sources` v4.2 (étape du cadre
`cadre.tsv`, étape 13b = le rapport HTML), `audit_lot.py` (cadre par identifiants de pays, rejette `missing_top_polity` et
`unknown_district_ref`), `cadre.py` (mots entiers, deux pays = erreur, n'écrit rien tant que tout n'est pas étiqueté),
`build_saisie.py` (rejoue l'audit, sort en erreur sans rapport accepté), **`rapport_html.py`** (la page que le dev lit,
essayée sur 1100/anatolie), docstrings partout, `scripts/README.md` généré par `doc_index.py`, cinq suites de tests.
**Ce qui reste, dans l'ordre que je lui ai proposé** : (1) l'oracle — l'image `qdrant-store.sparsebundle` ne se monte pas
(`hdiutil: no mountable file systems`), probablement abîmée par le `kill -9` de Qdrant ; diagnostic en lecture seule
au rebranchement, reconstruction (`index build` puis `embed`) seulement à son mot ; (2) `cadre.tsv` avec l'accord entre
cartes calculé, une colonne par carte ; (3) un contrôle de citation (le détenteur et le lieu dans la citation ; l'auditeur
lit un échantillon en contexte) ; (4) l'essai sur **l'Ibérie 1400** : le flux signale-t-il les onze villes portugaises ?
(durée, tokens, taux de refus par cause) ; (5) le niveau des vassaux directs seulement si l'essai tient.

## ▶▶ 10/12, 0 h 08 → 15 h 39 — LA COLLECTE DES CARTES (CARTO-696) : LE REGISTRE DES CARTES À 1 522 CARTES

**Le plan** : `/Volumes/Acer/atlas-historien/cartotheque/PLAN-NUIT.md`. **Le registre des cartes** (son mot, 10/12 vers
10 h, pas « catalogue ») : `cartotheque/registre-des-cartes.tsv`, une ligne par carte, produit par
`_outils/cataloguer.py` ; `_outils/verifier.py` = 0 sur tout ; `couverture.md` = le tableau siècle × région.

- **Session A (europe-map-f5)**, reprise : `cartotheque/_travail/europe-map-f5/reprise.md` (le détail : `journal.md`).
  **Faits (669 cartes)** : Shepherd 1911 (PCL, 88 + 10), Spruner-Menke 1880 (169), Spruner 1854 (David Rumsey, NC, 60),
  *Atlas antiquus* 1865 (17), Dow 1909 (archive.org, 43), Freeman 1903 (56), Poole 1902 (77), Muir 1911 (44),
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

**Le rattrapage des chaînes** (sa demande « Ok go », `/Volumes/Acer/atlas-historien/rattrapage-chaines/fiche.md`) : 5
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
