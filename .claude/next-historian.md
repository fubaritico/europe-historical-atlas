# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — mercredi 02/12 au matin (fin le 30/11, 21 h 05) : les shires faits, l'Empire en attente

**Le dev, 30/11 au soir** : pas de travail le 01/12 (son budget), reprise mercredi matin. **Tout est commité et poussé**
(`b29d8405`, `4c291d16`, `d9046f2f`, `5e1ac137`, `62f35974`) ; `years/` et `content/` propres.

**Fait le 30/11** (le détail dans `completed.md`) : les shires d'Angleterre, 34 en 1100 et 39 en 1200, dans la base (37
territoires « shire de … », 69 titres du roi, 69 maillons, source Morris n° 6277) et dessinés par script (Historic
County Borders Project, mention sur ATLAS-152) ; les fiches recâblées (8 545 au roi sur son shire, 419 du Cheshire et du
Shropshire à leur comte, déduites « source requise ») ; **1100 : 0 alerte** ; 1200 : enclaves de Durham, Man au royaume
de Man, Galloway réduite, Berwick à l'Écosse, **25 enclaves royales** (sa décision : « des enclaves, oui » — jamais de
règle dans la vérification des villes, CARTO-604 annulé). Il reste 6 alertes britanniques : chaînes incomplètes (Chirk,
Llangollen, Llandovery, Pilleth, Iona, Kintyre) — un maillon à lire.

**À faire, dans SON ordre** (« le 1 puis le 3 puis le 2 », 30/11) :
1. **Les 191 enclaves de seigneurs dans l'Empire** (villes tenues par un seigneur dessiné ailleurs : Bamberg, Méranie,
   Hohenlohe, Savoie, Gorizia… ; un cercle de 3 km à son seigneur) : **la copie est prête**,
   `/Volumes/Acer/atlas-historien/cartes/1200/enclaves-seigneurs/` (0 forme cassée, 131 pays redessinés). **L'écriture a
   été refusée deux fois par le contrôle des permissions** : lui demander son mot explicite (« écris les enclaves de
   l'Empire »), puis `clean_map.sh 1200 --write`, la chaîne, l'export, `cities:alerts`, le commit. La ville de l'évêché
   de Luni (pas dessiné) reste listée.
2. **La vraie lecture de l'Empire**, région par région, `/find-sources` — sur son mot, zone par zone (le coût : agents,
   jours, jetons — le dire avant).
3. **Les 607 fiches rouges de l'Empire** (aucun détenteur) : déduites des voisines lues, « source requise » (sa règle
   du 28/11), par script.

**À vérifier par une lecture** (fait de mémoire le 30/11, dit à lui) : Galloway en 1200 limitée au Wigtownshire et au
Kirkcudbrightshire (Carrick détaché en 1186) ; l'île de Man au royaume de Man ; les 4 villes de la Tees données à
l'évêque de Durham (Mickleton, Romaldkirk, Ovington, Yarm), aujourd'hui en enclave royale. **Ses questions ouvertes** :
le camaïeu de rouge pour les shires (à lui) ; l'autonomie des princes d'Empire en 1100–1200 (une recherche, sur son mot) ;
les seigneuries de la Marche galloise, laissées au royaume (~11 000 km² en 1200).

**À vider sur son mot** (Acer) : `1200/shires-angleterre/travail/` (68 fichiers, 40 Mo) ; `cartes/1100/shires`,
`shires-net` ; `cartes/1200/shires`, `enclaves-durham`, `enclaves-roi`, `ile-de-man`, `ecosse`, `nettoyage-2026-11-30-*`
(et `enclaves-seigneurs` après l'étape 1). La recherche est rangée (`archive.py close`).

**La méthode apprise** (`/clean-map`, commitée) : après toute découpe d'une carte, `cities:alerts` et le recâblage des
fiches avant de la lui montrer ; une carte sans détail (1100) se nettoie par `partition.py` sur un cadre, jamais
`clean_map.sh`.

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
   Barcelone sous la France, la Serbie sous Byzance — ces deux-là douteux dans la base) : `align_suzerains.py` les liste.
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
