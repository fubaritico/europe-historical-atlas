# Next — the historian's resume point

> Read **in addition** to `next.md` when a session starts as the historian (`/start-session`, _« en tant
> qu'historien »_); written by `/end-session` in that role. Not imported by `CLAUDE.md`: the code instance never loads
> it. The tasks are the board (`/jira`); this file holds where the historian stopped. Its readings are the team's,
> never attributed to a person (memory `a-reading-is-never-attributed-to-the-dev`).

**À faire dès qu'il a fini ses retouches de 1100** (sa demande, 13/11 : _« il ne faut pas qu'on se retrouve pollué par
plein de trucs »_) : effacer `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/1100-retouches.md`, son document de lecture des sept retouches. Les notes
de `/Volumes/Acer/atlas-historien/1100/` (kosovo, france-empire, lusatia) restent : ce sont la trace des sources.

## ▶ ON REPREND ICI — 28/11, 17 h 55 : les villes du Saint-Empire sur la nouvelle 1200

**Sa demande, au moment de clore** : « tu dois d'abord traiter les villes de HRE » — avant la France. **La mesure faite**
(export du 28/11 16 h 28, `cities:alerts --map 1200 --box=3,43.5,19,55`, fichier
`/Volumes/Acer/atlas-historien/cartes/1200/hre/alerts-hre-new.txt`) : **1 489 villes en alerte sur 3 018** — 411 mal
placées (le pays dessiné n'est pas dans leur chaîne), 314 incomplètes (maillon manquant), 145 à déclarer (titre vérifié non
dessiné), 12 sans rien à comparer, 607 sans détenteur. La boîte déborde sur la France vierge : **à refaire bornée à
l'Empire** (ses villes seules) avant de lire les chiffres. **Il a filtré les villes sur l'Empire dans son Cartographe**
(118 détenteurs cochés, 1 352 villes) : je peux lire ce filtre dans la page (`cityHolders`, `listedCities`), sans y toucher.

**La carte `years/1200` de `main`** (non commitée, sur son mot) : **vierge sauf l'Empire** — les 295 pays déclarés (rang,
suzerain, couleur, Wikidata), les seuls tracés de l'Empire et de ses 141 vassaux ; tirée de la copie saine
`/Volumes/Acer/atlas-historien/cartes/1200/1200.avant-retouche-2026-11-28-0225` (avant ma recalaison), puis nettoyée :
plus d'anneau qui s'annule, 8 chevauchements < 1 km². **`years/1200-cliopatria`** : la réserve des pays qui n'auront pas
le haut détail (git l'ignore, sur le disque seul). Les copies `.autosave.` sont coupées (CARTO-590).

**La méthode de dessin proposée et acceptée dans son principe** (« on avance sur la méthodo ») : **par script, dans le
fichier de la carte, commune par commune** — une commune au pays que nomment ses fiches (le détenteur remonté par les
maillons jusqu'à un pays déclaré), sinon au pays de la carte de référence qui en tient le plus ; chaque pays = l'union
de ses communes, points partagés par position ; la page seulement pour regarder et retoucher. **Le script est écrit,
jamais lancé** : `/Volumes/Acer/atlas-historien/cartes/1200/hre/_outils/build_communes.py <carte> <référence> FR,BE
[--write]` (sans `--write` : le plan seul). Arrêté sur son mot avant le premier essai (la France attend l'Empire). **Avant
d'écrire une carte par script** : aucune page ne doit l'avoir ouverte (mon onglet est sur la 1200, port 5173).

**Les villes de France et d'Espagne** (sa demande : la densité de l'Empire, répartie sans amas) : mesuré — 9 lieux par
case de 50 km, ≈ 2 180 à ajouter en France, ≈ 1 420 en Espagne (`1200/toutes-zones/travail/density.py`). Le gate refuse
encore les détenteurs des deux zones (France : oracle, bibliographie, JSTOR, Gallica, BnF, archive.org ; Ibérie : oracle,
bibliographie). **La saisie passe désormais par `pnpm cms:batch`** (`/enter-in-cms`, « The channel ») : plus d'agent par
fiche.

**Mes outils** (sur Acer, `cartes/1200/hre/_outils/`, pointés sur `main`) : `boot.js` (dans la page :
`import('http://127.0.0.1:8770/_outils/boot.js')` — `layFrame`, `runPairs`, `mergeRingsSafe`, journaux mesurés),
`fixeo.py` (pays dont les anneaux s'annulent), `minus.py`, `merge.py`, `snap.py`, `gaps.py`, `straight.py`, `status.py`,
`undrawn.py`, `auto.py`, `blank_from.py`. **Le serveur des plans** pour la page de `main` : `serve.py … --port 8770
--origin http://127.0.0.1:5173` (tâche de fond de cette session, à relancer). **Leçons** : `pilot.removeRings` refuse un
anneau dont le retrait touche un autre anneau (doublons) — vider un pays par un seul `deleteAnchors` ; un pays posé sous
l'Empire découpe aussi les cadres ; une carte se refait par script en une seconde, jamais par milliers de gestes.

**À lui** : `claude mcp remove cms` ; retirer `CMS_MCP_KEY` de `.env.local` ; vider de la corbeille la source d'essai
n° 6249. **Ma réserve** : `count_chains.py`, `direct_vassals.py` (non commités, lisent `hierarchy_links`, relus par le
codeur avant d'être pris) ; les dossiers de la nuit sur Acer (`x-*`, `m-*`, `a-*`, `s-*`, `c-*`…) à ranger sur son mot.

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
