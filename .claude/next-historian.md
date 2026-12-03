# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — après la nuit du 02 au 03/12 (fin 02 h 20) : la 1200 revue, le Moyen-Orient fait

**Le détail est dans `files/plans/historian/1200-remaining.md`** (l'inventaire de la 1200, mis à jour le 02/12 au soir)
et sur **CARTO-580** et **CARTO-619**. État : 508 pays, 460 dessinés ; 844 villes en alerte sur 6 446 (87 % bonnes —
**sa règle du 02/12 : une carte passe à ~80 %**, mémoire `a-map-passes-at-80-percent`).

**Poussé** : jusqu'à `cc9c3067` (les côtes). **Commité, PAS poussé** : `313ec9f1` (les débris, 17 villes de l'Orient) —
il est après les commits du site du codeur ; **sa décision : rien du site ne part avant que la page d'accueil soit
finie** ; le codeur prévient, puis tout part ensemble (sur son mot).

**Ses règles du 02/12, toutes écrites** : (1) **une seule chaîne par pays, le seigneur le plus proche** ; (2) **de facto /
de jure** : la carte suit qui tient et encaisse, l'hommage se note à part (glossaire, `/find-sources`, mémoire ; la base
ne sait pas encore les distinguer : **CMS-620**, au codeur) ; (3) **les côtes ne sont jamais suivies** — oubliée toute la
journée par mes poses par script, désormais dans `/clean-map` (`sea_bite.py`) ; (4) **aucun débris** : `debris.py` après
toute pose par script (`/clean-map`, « After cleaning »).

**À faire, dans l'ordre**
1. **Les 11 villes restantes de l'Orient** (sa capture du 02/12, 23 h 58) : 8 dont la zone ne touche pas le détenteur
   (Alanya, Çakırhüyük, Çemişgezek, Gündoğan, Kafartab, Kars, Margat, Şebinkarahisar) — la frontière voisine est fausse
   plus loin, à reprendre par zone ; 3 chaînes coupées dans la base (Birecik, Masyaf, Nusaybin).
2. **Le reste du Moyen-Orient** : le Chirvan réduit (479 km²) ; al-Bira à dessiner ; le Kerman (trois lectures) ; le
   Gilan, le Hadramaout, le Nadjd, la Cyrénaïque sans détenteur lu ; les trois coupes droites autour d'Antioche.
3. **La Galicie-Volhynie** : Przemyśl, Sanok, Czerwień, Polonne encore sous la Hongrie, Sandomierz, Kiev.
4. **Les points B à D de l'inventaire, à revoir AVEC LUI, expliqués** (il ne savait pas ce que c'était : toujours dire le
   contenu, jamais « point B »).
5. **Le reste des cadres disparus** : Solms, Magenheim, Bade, Diez non lus ; Arezzo, Colle, Poggibonsi sans lien ; Moore
   1987 (JSTOR, la prétention du pape sur la Toscane) à lire.

**À vider sur son mot (Acer)** : `1200/moyen-orient/travail/` (72 Mo), `1200/cadres-disparus/travail/`,
`1200/toutes-zones/travail/revue-2026-12-02/`, et les copies de `cartes/1200/` de ce jour (`SAUVEGARDE-…`,
`moyen-orient-provinces`, `avant-point-2-…`, `avant-cadres-…`, `debris-*`, `lissage-…`, `villes-orient-…`,
`dessin-pays-manquants-…`, `nettoyage-2026-12-0*`), plus celles du 30/11 (liste plus bas). Les ouvrages rangés par les
deux zones sont à réindexer dans l'oracle (le chef de zone les liste sur CARTO-619 et dans la note des cadres).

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
