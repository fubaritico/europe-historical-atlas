# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — 03/12, 20 h 40 : la 1100, la côte libanaise (son mot : « tu vas faire les corrections sur la 1100 »)

**La prochaine session corrige la 1100** — la côte libanaise et palestinienne est dessinée **seldjoukide** alors qu'en 1100
elle était **fatimide** (Acre jusqu'en 1104, Beyrouth et Sidon jusqu'en 1110, Tyr), et Tripoli et Jablé aux **Banu Ammar**.
Ce qui est écrit : `/Volumes/Acer/atlas-historien/1100/levant/resultats/note-de-region.md`, « Where the map and the sources
part » — Acre est saisie sous le pays dessiné, sa phrase (Nasir Khusraw, 1047) ne dit rien du détenteur : **à lire
avant de la déplacer** ; Tibériade dessinée seldjoukide, Tancrède en Galilée dès 1099 (de mémoire, **à lire**) ; Apamée,
Salamya, Alep (Ridwan), Damas (Duqaq), Shaizar (Munqidhites) sans titre propre. **L'ordre** : `/find-sources` d'abord
(1100, levant — les ouvrages déjà rangés : l'oracle ; Ibn al-Athir trad. Richards part 1 ; Runciman ; Prawer ; la TIB 15
pour la côte), la saisie par `cms:batch`, puis la carte. **La 1100 est sa carte, retouchée par lui, sans détail**
(`years/1100`, pas de `-dessin`) : **lui demander avant de redessiner**, ou lui donner les lectures ; si c'est moi,
`partition.py` sur une boîte autour de la côte seulement (`/clean-map`, « A map with no detail »), `pnpm cities:alerts --map
1100` avant de le lui montrer.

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
