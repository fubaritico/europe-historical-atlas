# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — 10/12, 0 h 50 : L'AN 1000, LES CARTES FAITES, LES SOUVERAINS ÉBAUCHÉS, 15 LECTURES TRANCHÉES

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

**Commits** : jusqu'à `3df9c78e` ; poussé jusqu'à `81bda6c6` ; le reste à pousser après la CI en cours.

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
   l'Espagne (*Atlas de historia de España*), les îles Britanniques, les Balkans, la Méditerranée, Duby, l'Atlas GEO,
   et **l'*Atlas historique de la Russie* de Channon et Hudson**, scanné aujourd'hui à 15 h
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

## Avant — 09/12, 17 h : LES CARTES PUBLIÉES SONT FAUSSES PAR ENDROITS ; LES CORRIGER, 1400 D'ABORD (CARTO-675)

**Ce qui s'est passé** (le dev, furieux, à juste titre) : la 1400 publiée montrait Constantinople ottomane, Byzance sans
contour. La recherche avait juste (Kaldellis) ; **la chaîne de dessin** l'a perdue : un vote des villes par circonscription
d'aujourd'hui (des quartiers modernes d'Istanbul, déduits « par district », ont mis Byzance en minorité) et **des pays de
la base sans pays dans le registre de la carte** (absorbés par un voisin ou leur suzerain). Personne n'a regardé la carte
d'ensemble. **Ses règles du jour, toutes écrites** : partir de ce que l'on sait (1ʳᵉ couche) ; sa priorité de recherche
(ce que je sais, les cartes de ses scans, Wikipédia/Commons ; archive.org, la bibliothèque, les livres et leurs
bibliographies ; BnF, JSTOR, Gallica) ; les cartes cadrent, on challenge ; du plus grand au plus petit (souverains
d'abord, les villes précisent et vérifient) ; **toujours confronter la carte produite à toutes les cartes recueillies**
(cohérente, exacte si possible) ; pas d'interdits secs, des principes avec leur raison. `/find-sources` réécrite (v3,
117 lignes, sous 5 000 tokens, une checklist à cocher, la case R : lire les 8 fichiers de référence), **testée quatre
fois sur pièces** (le 4ᵉ test passe). `region_gate.py` refuse une année sans `evidents.md`.

**Fait aujourd'hui** (copies et outils dans `cartes/<année>/correction-2026-12-09/`, contrôle `1400/controle-ensemble/capitales.py`) :
- **1400** : Byzance (Constantinople + Héraclée ; Sélymbria, Mésembria, Anchialos ottomanes 1396/1399-1403, TIB), la
  Serbie morave (vassale ottomane), Chypre aux Lusignan (Famagouste génoise).
- **1300** : Venise et sa lagune (prises au débord de mer de Trévise + un trou de 85 km²), Vladimir à Vladimir-Souzdal,
  Tlemcen zianide (siège mérinide) ; **Asti** corrigée dans la base (commune libre 1300-1303, Montferrat 5/5/1303-1304 ;
  `1300/corrections-2026-12-09/asti-1300.json`, verify 6/6) et dans le registre.
- **1200** : le sultanat ayyoubide en double (Cliopatria) rendu aux voisins de la base ; Médine reliée ; des « États
  pontificaux » en Syrie (la chaîne ordre → pape) rendus aux ordres du Temple et de Saint-Jean (pays ajoutés) ; Vladimir ;
  le duché de Cracovie et la principauté de Polotsk rétablis. 50 + 11 capitales justes.
- Les quatre années écrites dans `years/`, au format d'origine (`outils/format_annee.py`, vérifié octet par octet),
  `bake:year` fait. **Rien commité** : le dev regarde l'atlas (1200, 1300, 1400).
- **Le sommaire de toutes les cartes** : `/Volumes/Acer/atlas-historien/cartes-sommaire.md` — ses 6 atlas scannés (205
  pages en PNG, un sommaire par atlas), les 20 livres de `bibliotheque/` (~1 500 cartes listées), Commons, ses 24
  captures Kings and Generals (Slaves ; la Rus' 945-1223). Les trous de ses scans sont dans chaque sommaire.

**À FAIRE, dans l'ordre :**
1. **Les pays de la base sans pays sur la carte** (mesuré à 17 h ; ≥ 5 fiches) — juger chacun : un fief intérieur fondu
   dans son royaume est juste (Cornouailles, Lancastre, Santiago…) ; un État ou un vassal à montrer se rétablit (registre
   relié à son territoire, terrain partagé par les fiches, comme Cracovie/Polotsk). **1400** : Trinacrie (90 fiches, fondue
   dans l'Aragon), ordre livonien (35), comté de Bourgogne, Teschen, Schweidnitz-Jauer, Haute-Lusace… ; **1100** : Ostmark
   (36), marche d'Istrie (38), Capoue, Tarente, émirat de Damas, Silésie, Grande-Pologne, Hainaut, Nantes ; **1200** :
   Ratibor, Arménie zakaride, Ankara, Loutsk, Brecknock, Pembroke. Le script de mesure est dans cette session (à ranger
   dans `outils/`).
2. **Les anachronismes de Cliopatria à lire** : 1100 « Hamdanid Emirates », Mirdassides ; 1200 « Great Seljuk Empire »,
   « Kimek Khanate » ; 1400 « Blue Horde » ; le doublon zianide (base / « Zayyanid dynasty ») en 1300 et 1400.
3. **La 1100 au contrôle des capitales et aux cartes** (pas encore faite).
4. Puis le commit (années + skills `find-sources`, `draw-from-plate`, `bulk-entry`, rôle), sur son mot, et le push.
5. **L'an 1000** : l'Empire écrit puis mis à la corbeille (2 686 fiches déduites ; 27 lues gardées) ; la Pologne-Hongrie
   préparée, non écrite (`1000/pologne-hongrie/travail/saisie-pologne-hongrie-1000.json`, 258/292 déduites — à refaire
   au filtre « existence lue »). À reprendre avec la nouvelle skill, ses scans d'abord. `evidents.md` de 1000 écrit et
   vérifié en partie. Coût mesuré : 82,5 M tokens (`outils/mesures/2026-12-09-1000.tsv`) ; son compteur de la semaine à demander.
6. L'oracle : 5 livres classés hors index (`index build` puis `embed`). Arrêté à 17 h 08, port libre.
7. À ranger sur son mot : `1300/test-venetie`, `test-venetie-2`, `test-lombardie`, `test-piemont` (les tests de la
   skill ; Trévise est aux da Camino dans la base — juste ; Novare et Verceil milanaises 1299-1301 — juste).

## Avant — 09/12, 11 h : LANCER L'AN 1000, DEUX ÉQUIPES, DEPUIS CETTE SESSION NEUVE

**Sa décision** (09/12, 11 h) : l'an 1000 avec **deux équipes à la fois**, depuis une session neuve et courte qui ne
fait qu'**orchestrer** (la session d'hier a pris 78 % des tokens de la nuit : ne rien dessiner ni relire d'autre ici).
**Son objectif : ≤ 15 % de sa semaine par carte**, deux ou trois cartes par semaine ; il note son compteur avant —
lui demander le chiffre d'après à la fin, pour le rapport tokens / % (CARTO-664, commentaire du 09/12).

**Du codeur, 11 h** : deux commits non poussés sur `main` (`76f37616` lockfile, `53334b5d` ATLAS-566) — un push de
l'historien les emporte : le lui dire avant. Le fichier préparé est en **version 4** : après une carte écrite, `bake:year`.

**Faire, dans l'ordre, sans rien d'autre** :
1. L'oracle : `node /Volumes/Acer/atlas-historien/outils/oracle/src/cli.ts start` (Node 24), prouvé (port 6333 + `readyz` 200).
2. Noter l'epoch de départ (`date +%s`) dans `1000/fiche.md` (« Coût »).
3. Deux stories sous l'épique **CARTO-671** (`/jira`, gabarit de CARTO-670) : **l'Empire** (boîte 3,43,20,56 :
   duchés souches, marches, Bohême, peuples slaves de l'Elbe), **la Pologne, la Hongrie et la Moravie** (boîte
   14,44,27,56).
4. Deux `zone-lead` en arrière-plan, YEAR 1000, ZONE `empire` / `pologne-hongrie`, le prompt de CARTO-670 (`git log`
   n'en garde rien : le relire dans `1500/scandinavie/fiche.md` et ici) **avec ces limites** : 4 agents à la fois par
   équipe, lots de 12-15 lieux, 2 tours au plus, l'oracle et les scripts avant tout agent, les livres derrière la BnF,
   JSTOR ou Gallica dans `resultats/dette-de-lecture.md`, `cities:alerts` sauté (pas de carte de 1000), le coût compté
   dans la note. **Ses axes et ses ressources** : `1000/fiche.md` (lus : Beidler p. 59-60 = Putzger 1905 pl. 15, domaine
   public, l'original à trouver). La difficulté qu'il nomme : l'amalgame des tribus et des États en formation à l'est.
5. À leur retour : `index build` + `embed` détaché, `region_gate`, `cms:batch essai` puis `ecrire` (prévenir le codeur
   avant, CMS-593), `verify_batch`, `chain_check`, `check_dropped`, `names:check`, l'export, un commit par zone, non poussé.
6. La mesure : `nuit_cout.py ~/.claude/projects <epoch> outils/mesures/2026-12-<jj>-1000.tsv`, par type et par zone ;
   le dire au dev avec son compteur.

## Avant — 09/12, 10 h 30 : LA PROCHAINE CARTE EST L'AN 1000 ; LA 1500 GARDÉE EN L'ÉTAT

**Sa décision du 09/12, 10 h 30** : garder ce qui est fait de 1500 (la Scandinavie, CARTO-670) et **partir sur l'an
1000**, de zéro (la base : 0 fiche entre 990 et 1010 ; le vieux dessin Cliopatria de `years/1000` du worktree ne sert
pas — rien de Cliopatria en Europe). **Ses ressources à venir** : des scans en PDF de *The Historical Atlas of the
British Isles* et de l'*Atlas de historia de España*, dans `/Volumes/Acer/ATLAS-BOOKS/` (ses dossiers déjà là, à lui,
jamais touchés : copiés dans `1000/<zone>/donne/`), et des captures de cartes de Kings and Generals, pistes pour les
tribus — **à lire, jamais à calquer** (des atlas sous droit, comme Duby). Plus on remonte, plus d'entités tribales.
Quand il les donne : la question unique de la mise en place, puis les zones avec les limites de la nuit (4 agents,
2 tours), le coût mesuré par `nuit_cout.py`. **Poussé à 10 h 23** : `7c857ddf..d46c96cf` (les quatre commits de la nuit).

## Avant — 09/12, 4 h 25 : LA SCANDINAVIE DE 1500 SAISIE, 4 FOIS MOINS CHÈRE QUE EN 1400

**Fait** : 190 fiches de 1500 saisies (237 opérations, 0 refus, 0 perdu), export commité `d46c96cf` ; **cinq commits
non poussés** (`63f59bd1`, `c2da7f62`, `002beafb`, `d46c96cf`, plus rien d'autre) — à pousser sur son mot, après son œil
sur les vides de 1100–1400. **Le coût** : 16,5 M tokens pour la zone contre 64 M en 1400 (`outils/mesures/2026-12-09-1500-scandinavie.tsv`).
**Suite** : les 4 cas de `1500/scandinavie/resultats/besoin-de-toi.md` ; la dette de lecture (Styffe sur Gallica, à lire
dans son Chrome, onglet ouvert) ; les neuf autres zones de 1500 (mêmes limites : 4 agents, 2 tours) ; l'embed de 3 h 20
(log `oracle-data/embed-run.log`) — vérifier qu'il a fini et que Qdrant répond, sinon `stop`/`start`.

## Avant — 09/12, 3 h 45 : LA 1500 COMMENCE (CARTO-669), LA SCANDINAVIE EN TEST DU COÛT

**Sa demande de 3 h 30** (puis il dort, autonomie) : commiter sans pousser ; revoir et commiter les scripts non indexés ;
relancer l'oracle ; lancer la recherche de 1500 ; tester si l'on consomme moins de tokens ; la BnF autorisée au clic ;
sinon noter la dette de lecture. **Fait** : commits `63f59bd1` (les vides, CARTO-668), `c2da7f62` (scripts `bulk-entry`
du codeur, CARTO-652), `002beafb` (outils `clean-map`, CORE-429) — **non poussés**, son œil d'abord. L'oracle relancé
(3 h 38). BnF, JSTOR (proxy) et Gallica ouverts dans son Chrome (un onglet laissé ouvert). Épique CARTO-669, story
CARTO-670 (Scandinavie, boîte -25,54,32,72) lancée à 3 h 41 avec un chef de zone, limites de coût : 4 agents à la fois,
2 tours. **La mesure** : `python3 outils/mesures/nuit_cout.py ~/.claude/projects 1796783920 <out.tsv>` contre les 64 M
tokens de la même zone en 1400 (`2026-12-06-nuit-1400.tsv`). La dette de lecture : `1500/scandinavie/resultats/dette-de-lecture.md`.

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
