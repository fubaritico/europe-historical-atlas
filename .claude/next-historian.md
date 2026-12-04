# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — 05/12 : les liens de 1100 à relire ; tout le reste de la nuit du 04/12 est fait

**Fait le 04/12 au soir** (le détail : `completed.md`) — les vassalités de 1200 et 1300 relues lien par lien, la carte
écrite depuis la base. Les règles posées par le dev ce soir-là, toutes écrites dans `/find-sources` (« Never ») :
un titre = une chaîne ; alliance / hommage seul / sujétion effective (CMS-620, champ `nature`) ; une commune indépendante
de fait se montre indépendante ; l'appartenance à l'Empire suffit à y placer un pays. Les outils : `chain_check.py`,
`chain_fix.py` (`enter-in-cms/scripts/`), le registre `/Volumes/Acer/atlas-historien/liens-relus.tsv`, et la **garde de
`sync_with_cms.py`** : elle n'écrit aucun changement de suzerain fondé sur un lien non relu. Dates : lues comme le cœur
(`dateCoversYear`, sa décision du 30/10 : une date seule couvre son année).

**Commité, PAS poussé** : `33180073` (la 1200 sans le nœud de la Schlei) ; tout le reste est en ligne, la 1300 du tour 3
comprise. Pousser **sur son mot**, la CI libre (`gh run list -L 1`).

**À REPRENDRE AVEC LUI (sa remarque, 04/12, 20 h 45)** : une même personne tient plusieurs terres dont l'allégeance peut
différer — jamais une terre sous une autre parce que le même homme les tient. Refait ce soir-là à revoir à cette aune :
Novare et Verceil sous Milan (liens 1419-1420, Matteo Visconti) et les Plantagenêts sous l'Angleterre (1415-1418, qu'il a
pourtant voulus « comme tout le monde »). À écrire dans `/find-sources` et à vérifier par `chain_check.py`.

**À faire, dans l'ordre**
1. **La 1100** : `sync_with_cms.py 1100` (plan) puis la relecture de ses liens comme 1200 et 1300 (`chain_check.py --year
   1100`, `chain_fix.py`), avant toute écriture — la garde la refuse tant qu'un lien n'est pas relu. Sa carte est la sienne :
   lui montrer les changements avant d'écrire.
2. **Les 1300 restés hors de l'Empire faute de source** : Mansfeld, Barby, Oldenbourg, Tecklembourg, Lippe, Heinsberg,
   Brenz, le comté de Schwerin ; Waldeck, Chiny, Sulz, Hungen écartés ; les livres qui répondraient : `1300/maillons/travail/
   a-lire.jsonl` et les `report.json` de `travail/r3/`. Emsigerland et la liberté frisonne laissées libres (sa règle).
3. **Le nœud de l'Elbe (1300, Holstein / Brême, 9,6-9,9° E)** : `cartes/noeuds-2026-12-04/fix_knot.py` casse une forme du
   Holstein vers 9,573, 53,632 même à 300 m — un redessin à la main de la bande, ou laisser : le code du codeur le rend
   gratuit (0,5 s). Le détail de 1300 est refait par `cartes/1300/chaine.sh`.
4. **Défauts de la base vus par les lots** : titres en double d'Oettingen (1215/1412, et 1270/1271) ; Trauchburg au nom
   d'Eberhard († 1292) au lieu de Johannes ; la commanderie de Fribourg (titre 1715 de 1297) et l'ordre de Saint-Jean sans
   titre juste ; Schwarzbourg à créer (avoué de Saalfeld) ; Glatz à mettre sous la Bohême ; la Serbie en double (1300).
5. **Ses tickets** : CARTO-582, 583, 585, 586, 587 faits (27-28/11), dits au codeur pour « À valider » — vérifier qu'ils y
   sont ; le ménage d'Acer (`travail/` des zones) et l'index de l'oracle attendent son mot.
6. **Qdrant** (l'oracle) : `recall` muet toute la soirée ; ses deux jours à 560 % jamais expliqués — mesurer avant de
   relancer.

## Avant — 04/12, 11 h

**D'ABORD, sa remarque du 04/12, 11 h** : _« le Luxembourg a exactement la même forme qu'aujourd'hui sur la 1200 »_. Mesuré : le comté de 1200 couvre 95 % du Luxembourg actuel (1300 : 57 %). Causes : dans l'Empire de 1200, le vote par districts NUTS (le Luxembourg = un seul district) ; et la 1200 dessinée pays par pays, le remplissage des communes sans fiche s'arrêtant aux frontières actuelles. **À faire** : un script qui mesure, par pays de la carte, la part de sa frontière posée sur une frontière d'aujourd'hui (1200 et 1300) ; puis redessiner les zones touchées de la 1200 avec la chaîne de la 1300 (une passe, communes, pas de NUTS). Lui dire le résultat de la mesure, avec les cas.

**La 1300 est en ligne** (`871f6400`, poussé par le codeur).

**La 1300 est posée** (`9f3df210`, poussée) : dessinée depuis une
carte vierge par les fiches (`years/1300-dessin`, chaîne `/Volumes/Acer/atlas-historien/cartes/1300/chaine.sh` — sa tête
dit l'ordre, vassaux compris), simplifiée à 54 987 points (un sur 13 : 588 pays ; passer à ~80 000 si l'atlas tient),
précalculée (`bake:year 1300`) : **314 villes en alerte sur 6 219** (295 sur le détail). Sa carte d'avant :
`years/1300-cliopatria-avant-2026-12-04` (ignorée par git) et sa copie sur Acer. L'image avant/après :
`cartes/1300/comparaison-1300.png`. Les sources listées sur **ATLAS-408** ; reste la mention FR/EN de chaque grille en commentaire et les URL des Domesday et de DataMap Wales à recopier de leurs fiches.

**La recherche de 1300 est finie** (CARTO-623 à 634, tous en Fait sauf ATLAS-408) ; 35 titres sans suzerain et les
lieux hors de 1300 par la règle d'arrêt sont dans les notes de zone. Tour 4 nord : 6 des 54 lectures sur image relues.

**À ranger** (sur son mot) : les `travail/` des zones de 1300 (tour4-sud 1,86 Go avec le dump Wikisource), les copies
`cartes/1300/run-*`, `nettoyage-*`, `debris-*`, `atlas-candidate-*` ; **les ouvrages rangés cette nuit à indexer dans
l'oracle** (listes dans chaque note ; `recall` / Qdrant est arrêté depuis la nuit — à relancer) ; doublons signalés
(Zollern-Schalksburg 1269/1709, Hillesheim 13458/13301, Ibn Khaldoun t. II rangé deux fois, Ohsson t. 4 deux fois,
Schmid 1862 deux fois). **Laissés** : les 7 articles JSTOR de la 1200 (Chrome les ouvre sans les déposer).

**La 1200, où elle en est** : 826 villes en alerte sur 6 455 (87 %). **Poussé** jusqu'à `73624916` (la Vénétie, les 11
villes de l'Orient). **Commité, PAS poussé** : `6c7bbb80` (le tour 3 du Moyen-Orient) — derrière les commits du site du
codeur (`7c642917`, `218bd6d4`), qui ne partent qu'avec l'interstitiel fini (ATLAS-523) : **le codeur pousse le tout**.
Le détail du tour 3 : la note de région du Moyen-Orient, « Tour 3 » ; CARTO-619.

**Ses règles, toutes écrites** : une seule chaîne par pays, le seigneur le plus proche ; de facto / de jure (CMS-620 au
codeur) ; les côtes ne sont jamais suivies (`sea_bite.py`) ; aucun débris (`debris.py`, maintenant `--fix-in` pour borner) ;
**un pays supprimé rend sa terre** (la marche de Vérone, `/clean-map`, Gotchas).

**À faire ensuite, dans l'ordre (la 1200)**
1. **Les lectures du tour 3 à faire par moi** (JSTOR par la BnF, Gallica) : `1200/moyen-orient/travail/a-lire.jsonl` —
   Piacentini 2004 (Kish, Ormuz), Serjeant 1962 (Hadramaout), Minorsky 1945 (Akhsitan), Rabino 1949 (Lahijan, Talish),
   Hiestand 1993 (Antioche et l'Empire), Baadj 2015 (Barqa). **Télécharger un PDF demande son accord.**
2. **Ce qui reste ouvert au Moyen-Orient** : le Nadjd, Taïf, Lahijan sans détenteur ; le nord du Chirvan (Quba) non lu ;
   la coupe droite Cilicie–Alep au nord-est d'Antioche ; Thetford qui bascule à la simplification (pivot Norfolk/Suffolk).
3. **La Galicie-Volhynie** : Przemyśl, Sanok, Czerwień, Polonne encore sous la Hongrie, Sandomierz, Kiev.
4. **Les points B à D de l'inventaire, à revoir AVEC LUI, expliqués** (toujours dire le contenu, jamais « point B »).
5. **Le reste des cadres disparus** : Solms, Magenheim, Bade, Diez non lus ; Arezzo, Colle, Poggibonsi sans lien ; Moore
   1987 (JSTOR) à lire.

**À ranger** : le tome II d'Ibn Khaldoun est rangé deux fois (`ibn-khaldoun-slane-1854-histoire-des-berberes-2` et
`ibn-khaldun-slane-1854-berberes-2`) ; les tomes VI et VII de l'EI2 sont dans `1200/moyen-orient/travail/sources/t3-arabie/`,
pas rangés ; les ouvrages du tour 3 à réindexer dans l'oracle.

**À vider sur son mot (Acer)** : `1200/moyen-orient/travail/` (avec le tour 3), `1200/cadres-disparus/travail/`,
`1200/toutes-zones/travail/revue-2026-12-02/` ; dans `cartes/1200/` : `venetie-2026-12-03/`, `villes-orient-2026-12-03/`,
`moyen-orient-t3-2026-12-03/`, les `atlas-2026-12-03-*` de la chaîne, et les copies des 30/11 et 02/12 (liste plus bas).

**D'avant, encore vrai** : les 607 fiches rouges de l'Empire (déduction « source requise », sa règle du 28/11) ; la
vraie lecture de l'Empire, zone par zone (coût à dire avant) ; Galloway, Man, la Tees faits de mémoire le 30/11.

## Avant — 30/11, 0 h 35


**L'état, rien de commité** (le dev, 30/11 : « demain, que du coding, peu de contributions, mais je te solliciterai ») :

| quoi | où | état |
| --- | --- | --- |
| le détail | `years/1200-dessin` (ignoré par git) | 270 473 points, un seul découpage (`/clean-map`), formes à 0 ; copies d'avant chaque passe dans `/Volumes/Acer/atlas-historien/cartes/1200/1200-dessin.avant-*` |
| la carte de l'atlas | `years/1200`, enregistrée par **lui** dans le Cartographe le 30/11 à 0 h 28 | 54 094 points, 1,5 Mo ; ses noms (51 masqués, `showName` de CARTO-599) |
| le registre | identique dans les deux dossiers depuis 0 h 32 | aligné sur la base ce soir (voir `completed.md`) |

**La chaîne** (`atlas_from_detail.sh`) : vise 55 000 points (`TARGET`), lance `bake:year`, **refuse de tourner si les
deux registres diffèrent** — il règle ses cases et ses noms dans la carte de l'atlas : les reporter dans le détail
d'abord (copier le registre). **Avant toute écriture de carte** : `/clean-map`, puis la chaîne.

**À faire, dans l'ordre**
1. **Les îlots du 2ᵉ niveau de zoom** (annoncé, pas fait) : 14 pays que la base met sous deux suzerains, laissés sous
   l'Empire (Metz, Liège, Strasbourg, Trente, Brixen, Bar, Luxembourg, Gueldre, Hainaut, Bitche, Sarrebruck, Besançon,
   comté de Bourgogne, Istrie) + Crémone, Mantoue, Reggio (sous l'Empire, la base dit Italie), Beichlingen,
   Blankenburg : les trancher par la lecture et les mettre sous leur royaume.
2. **Le 3ᵉ niveau** (la mosaïque de la Germanie, ~100 vassaux directs) : il décide par les cases ; lui proposer une liste.
3. **La base à corriger** : le maillon Weimar-Orlamünde → « Thuringe » (territoire 367, doublon du 589) sur une citation
   qui dit le contraire ; les 61 suzerains de la carte qui diffèrent de la base hors de l'Empire (communes d'Italie,
   Barcelone sous la France, la Serbie sous Byzance — ces deux-là douteux dans la base) : `sync_with_cms.py` les liste.
4. **Des déductions à lire** : le pays de Lebus donné au Brandebourg (silésien en 1200), l'est de la Bosnie et
   l'Herzégovine partagés entre six voisins, l'Aquitaine d'Aliénor (sous l'Angleterre par son oui).
5. **Une question laissée** : des teintes du Danemark pour ses vassaux d'outre-mer (Poméranie, Rügen, Mecklembourg,
   Schleswig), qu'on ne voit pas danois.
6. Puis la liste d'avant (ci-dessous) : la frontière France–Empire et Suède–Danemark (lignes droites de Cliopatria),
   le Slesvig, le Holstein, les peuples du nord-est.

**À ranger sur son mot** (Acer, `cartes/1200/`) : `travail-cotes-britanniques/`, `travail-frontieres-empire/`, les
dossiers `atlas-*`, `nettoyage-*`, `registre.avant-*`, `1200-dessin.avant-*` de ce soir.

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
