# Next — the resume point

> Loaded at session start. **The list of tasks is the board** (`/jira`); this file holds where we stopped and the context that is not a
> task. Its former content is in `archive/next-history.md`, verbatim.

**▶ LE POINT DE REPRISE, 28/12 à 4 h : LA CARTE DE 200 ATTEND SON REGARD.**

- **À valider par lui**, sur http://localhost:5173/atlas/200 : CARTO-811 (les limites), CMS-809 (les villes), CORE-812 (la sorte « province »), et CMS-806 (les dates de 1400).
- **Sa décision** : le score de « province ». Sans lui, aucune bannière ne se lève au survol d'une province ; il y en a 65 en 200.
- **Le contenu n'est pas commité, exprès** : `atlas.json` ne tient plus que 200 et 1400 ; le pousser enlèverait en ligne les villes et les sources de 1100 à 1500. Donc les villes de 200 ne sont que sur sa machine. À décider avec lui.
- **Les limites, si l'une est à reprendre** : Acer, `workspaces/draw-from-plate/200/limites-de-200-2026-12-28/` — `trace.txt` (une ligne par limite), `tracer.py`, qui part de `carte-d-avant` et écrit une copie ; ses chemins pointent vers `TMP/fleuves-200`. Puis `villes.py`, `check_shapes.py`, `bake:year 200`. Faible : le Rhin aux Pays-Bas, les deux Bretagnes, la Galatie et l'Asie, Méroé, le Bosphore, le désert.
- **Les villes** : les capitales de province, deux ou trois villes par province, au moins une par territoire en Orient. `villes-de-200-2026-12-28/`. Pleiades interdit les robots d'Anthropic : ne rien y prendre.
- **La taille de « Roman Empire »** : un chiffre, `OWN_HEIGHT_SHARE` (`core/pipeline/yearNames.ts`), puis `bake:year 200`. **Ne jamais toucher au calcul des autres noms.**
- **La carte de 200 est à lui, dans le Cartographe** : il choisit lui-même le style de chaque peuple. Il recharge la page avant d'y toucher, sinon elle réécrit l'ancien tracé. Les peuples en taches lui vont : le contraste avec l'Empire est voulu.
- **Sa règle pour les siècles** : en 200, pas de zone de couleur pour les petits peuples germaniques ; elles commencent aux IIIe et IVe siècles avec les voisins de Rome (`map-rules.md`).
- **En ligne** : tout le code est poussé, mais **la clé Netlify est à changer, par lui** (`gh secret set NETLIFY_AUTH_TOKEN`), puis relancer le dernier déploiement (`gh run rerun --failed`).

**▶ L'HISTORIEN (europe-map-ad), 26/12** — la base vidée de ses recherches (25/12, 22 h 40, son ordre) ; son rôle dorénavant : confirmer les cartes ; son point de reprise est `next-historian.md`.

**▶ L'état de 1400, au 26/12.** Quand il est en remote, je travaille seul, sur les données, et je réponds en deux phrases.

- **CMS-806, les dates des territoires de 1400** (26/12) : les 879 sont datés, CMS et carte ; l'historien en a trouvé 104 dans les livres du disque. Six sont dessinés alors qu’ils n’existaient pas en 1400, à retirer de la carte sur son mot (Vltava, Podbrdsko, Nemours, Holstein-Kiel, Simmern, Mahdides) : `1400/dates-des-territoires-2026-12-26/reste.tsv`. Une date trouvée : `lot.py` puis `cms:batch`, puis `reste.py` (la reporte sur la carte), `pnpm export:content`, `bake:year 1400`.
- **Six territoires dessinés en 1400 n'y ont pas leur place** : lui en reparler une fois, il n'a pas répondu. **421 territoires n'ont pas de date de fin** ; il n'a pas demandé de les chercher.

**▶ LE CODEUR, 26/12 — 1400 EST TESTÉE PAR LUI DANS L'ATLAS : ELLE EST PLUS PERFORMANTE.** Les derniers réglages sont à lui, à la main : pays par pays, afficher ou non le nom, pour laisser la bannière le dire au zoom.
**Il ne peut pas en donner la liste : ne pas la demander, ne pas le faire à sa place, ne rien toucher à 1400** (sauf les villes de CMS-805, ci-dessus). Pas vérifié que la bannière garde le nom quand la case est décochée. L'allègement est dans la skill (`alleger.py`, étape 7).
**1400 se refait pays par pays, d'après les cartes.** Faits : Pologne, Hongrie, Bohême-Moravie, Angleterre, Empire ottoman, France, Ibérie, Écosse, Irlande, pays de Galles, Lituanie, Russie, Scandinavie, Saint-Empire ; les villes
seulement au Moyen-Orient et au Maghreb. **Les règles : `files/plans/cartographer/map-rules.md`**, à lire avant tout geste et à compléter le jour où il en donne une ; il en veut une skill ensuite.

- **Une carte paraît dans l'atlas en deux temps** : `pnpm export:content` si le CMS a changé, puis « Générer la texture » (`bake:year 1400`, six minutes), **après le dernier enregistrement** ; tout enregistrement ensuite la périme. Vérifier dans son atlas (5173), jamais dans un site construit à part.
- **À lui de dire** : les villes, aucune ne paraît dans l'atlas (case décochée sur toutes les fiches) et aucune n'est « grande ville » ; il les regarde. Les 27 territoires au même brun-rose `#a97b70`. Les duchés de Silésie, hors des bruns de la Bohême. « Venise » et « Genoa », écrits en mer depuis l'allègement : il a refusé que je resserre.
- **À lui de dire** : resserrer les nuances de l'Écosse, de l'Irlande gaélique et de l'Aragon ? ; ses couleurs pour la Castille, le Portugal, Grenade, la Navarre, l'Écosse, les seigneurs gaéliques, la Lituanie. **Des nuances proches, jamais contrastées.** L'union de Kalmar et Moscou : acceptées.
- **Il a dit de laisser** : les alertes Amida et Ormuz (Ormuz seule reste) ; aucune limite à redessiner autour de l'Europe. Dix villes d'Asie centrale (Samarcande, Boukhara…) sont hors du cadre, à l'est de 60°.
- **Points faibles** : Castille d'après une carte de 1590 ; Albret jusqu'à la mer (faux) ; sandjaks des Balkans et domaine royal posés à la main ; Grenade sans divisions ; petites seigneuries gaéliques, limite Vilnius-Minsk et steppe à la main ; « Odessa », « Otchakiv », « Krementchouk », noms modernes ; ouest et nord de la Norvège et crête des Alpes à la main ; Rjev sous la Horde par défaut ; Tver et Pskov laissées à la Lituanie ; Mardin et Famagouste comme sur la carte catalane ; la base n'a pas de sorte « union ».
- **La chaîne qui marche** : un dossier par pays dans `workspaces/draw-from-plate/1400/`, chacun avec son `suivi.md` et la carte d'avant. **Partir du plus récent** : `empire-2026-12-26` (`croix.py` répare les contours, à lancer en dernier), `scandinavie-2026-12-26` (provinces relevées à la main, rapide) ou `russie-alpes-2026-12-26`. `cal.py` cale la carte sur ses villes → image → `geo.py` découpe → `carte.py` (carte, couleurs, un seul `lot.json`) → `etat.py` (image) ; `pnpm cms:batch essai` puis `ecrire` ; `carte.py` encore une fois pour les numéros ; `cmp` avec la carte d'avant ; copier ; `pnpm export:content` ; `pnpm cities:alerts --map 1400` ; `planches/frontieres.py packages/atlas/public/years/1400` ; `couleurs/camaieu-2026-12-25/txt.py` pour `couleurs.txt`. Leurs chemins pointent vers `TMP/` : recréer le dossier. Identifiants Wikidata : toujours cherchés, jamais de mémoire. Un script tient en une minute.
- **Le Cartographe lit les villes à l'ouverture de la carte et les cache toutes** : après une écriture, lui dire de recharger la page et de cocher « toutes les villes ».
- **La base** : les cartes, et rien d'autre. **Une copie s'enlève dès que l'écriture est vérifiée** (le dev, 28/12) : garder la dernière de `packages/cms/.backups/`, effacer les autres. Sur Acer, il ne reste que les deux d'avant le vidage du 25/12 (`base-avant-effacement-des-villes`, `base-avant-de-virer-ce-qui-n-est-pas-polonais`).
- **Ses dépôts sont rangés** (27/12) : 102 cartes, renommées et déplacées ; l'ancien et le nouveau nom de chacune dans `cartotheque/_travail/europe-map-d2/depots-du-dev-deplaces-2026-12-27.tsv`. **Il enregistre par « Enregistrer l'image »** : l'adresse d'origine est
  gardée dans le fichier (`xattr`, `kMDItemWhereFroms`), à lire pour écrire la fiche. **Tout ce qu'il dépose est choisi et reste là où c'est** (sa décision, 27/12) : ne rien effacer, ne rien déplacer, même un double, une image sans référence ou un dossier `Instagram_files` ; une fiche incomplète n'est pas un problème.
- **OMNIA** (omniamap.com/1200) : une liste d'indices pour 1200, à confirmer sur de vraies cartes ; jamais ses tracés. **Gallica** : jamais un script. **Edmaps** : 342 images en ligne, lentement (`cartotheque/_travail/europe-map-d2/edmaps/liens.tsv`). Avant chaque pays : la skill `/cartographer-draw-year-from-maps`.
- **Les cartes de 1300 et 1500 portent des numéros CMS qui n'existent plus** : les relier à neuf, pays par pays. Ses liens de plans de villes : `TMP/liens-villes`.
- **Pas commités** : 1300, 1400 et tout `content/`.
- **Avec lui** : très court, vite, une chose à la fois ; ma bêtise, je la répare sans lui demander de décider ; un message pendant une commande ne l'annule pas.

### 0. La collecte est rangée (CARTO-800) ; la liste des peuples

- **En attente : sa décision sur le CMS**, qui n'a que 38 cartes depuis qu'il a vidé la base. Ma proposition : n'y entrer que les cartes utiles, siècle par siècle, au moment de dessiner ; l'autre choix, toute la cartothèque (plus de 3 300 fiches).
  Prévenir l'historien avant ; `sync_cms.py` s'arrête sur les licences « inconnue » (`known-issues/data.md`). Le dessin de 1200 (§ 0 bis) vient après l'an 200.
- **27/12** : 75 cartes de plus (Italie, Gaule, Bretagne et Afrique romaines, Ibérie du Ve siècle, Norden 500, Irlande de 1400), leurs références et licences dans `cartotheque/_travail/europe-map-d2/references-2026-12-27.md` (**son ordre : toujours lister les références**). `web/prendre27.py` vérifie robots.txt ; `web/licences27.py` lit la licence d'un site. Wikimedia limite les téléchargements : un à la fois, 20 secondes entre deux. World History Encyclopedia bloque les scripts : ne plus rien y prendre.
- **n8n** : il l'a installé lui-même, `~/n8n` (`npm start`, http://localhost:5678), et y a monté un essai (lien → Claude lit la carte → oui/non → `~/n8n/cartes`). Son avis : trop d'interventions humaines pour ses cartes ; il va plus vite à la main. Il explore d'autres outils ; **gratuits seulement**.
- **L'idée d'une IA qui découpe les cartes** : CARTO-807, au backlog ; rien à installer ni à lancer sans son accord.
- **3 585 cartes au registre**, relues. Encore maigres : la Scandinavie avant 700, le Levant de 400 à 600, l'Autriche et la Bohême de 300 à 600 ; Google Images n'y donne presque plus rien. Les 227 erreurs du contrôle viennent de ses dépôts sans ligne : c'est voulu, les laisser.
- **La méthode** : Google Images par Chrome, dans la langue du pays, puis dans `TMP/chasse-cartes-800` : `web/images.py` (images d'une page, robots.txt), `web/prendre.py`, `web/planche.py` (à regarder), `ranger_web.py`, `_outils/cataloguer.py`, `verifier.py`. La date se lit sur la carte, jamais dans le nom du fichier.
- **Écartés** : cartesfrance.fr (refuse les robots), noviomagus.info (théorie rejetée), Euratlas, tacitus.nu sauf l'Autriche. Edmaps : peu utile avant 1200. Garder `TMP/chasse-cartes-800` (1,1 Go) jusqu'à la décision sur le CMS.
- **La liste des peuples, de 100 à 1000** (sa demande du 25/12) : **les noms d'abord**, puis les tracés quand une carte en offre. Personne n'a de limites sûres : un nom sur fond transparent, au rang « tribu 2 » (`tribe`), comme sur la carte de 500 ; le clic dans une zone sans couleur est CARTO-466.
  **Fait de 100 à 1000 (26/12), sauf 500** (la liste de l'historien, `find-sources/500/peuples.tsv`) : `workspaces/draw-from-plate/peuples-100-1000/peuples-sur-les-cartes.tsv`, une ligne par nom et par carte, les noms comme la carte les écrit.
  Les noms d’un même peuple sont réunis dans `peuples-consolides.tsv` : 326 peuples, 89 avec leur nom français, 88 avec leur identifiant Wikidata ; les autres ne sont nommés que par une ou deux cartes. `consolider.py` le refait, `controle.py` le vérifie.
- **La carte de 500 est à corriger** (attend son mot : moi ou l'historien) : les Rugiens à retirer (royaume détruit en 487-488), les Lombards au nord du Danube, les
  Bavarois au sud, les Hérules absents. Ses deux cartes sont dans `years/500/images/` : l'Italie ostrogothe (489-553) et l'Europe de 526.
- **Les licences** (le dev, 25/12) : de préférence du libre ; mais une carte payante, ou un morceau, sert dès qu'elle donne un indice. Plus de blocage. L'atlas sera public et sans doute copié : c'est accepté, son travail est d'assembler plusieurs initiatives en un tout.

### 0 bis. Dessiner toutes les cartes, siècle par siècle (son ordre du 25/12, « aucun problème »)

- **1200 est commencée, rien n'est dessiné.** Le chantier : `workspaces/draw-from-plate/1200/carte-de-1200-2026-12-25/scripts/` (la chaîne de 1300 copiée) ; le
  plan, région par région et planche par planche : `workspaces/draw-from-plate/1200/suivi.md`. La carte ira dans `years/1200-dessinee`, jamais sur la sienne.
- **Le prochain geste** : l'Allemagne du nord, Spruner-Menke K39. Six vues quadrillées sont prêtes, `scripts/vues/k39-a` à `f.jpg`, leurs origines dans
  `vues/k39.txt` ; elles se lisent bien, environ 150 territoires, **mais les points relevés ne sont pas écrits : à relire**. Les voisins ont souvent la même teinte,
  séparés par des pointillés : découper par les lignes (`planches/lignes-italie-1499.py`), pas par la couleur.
- Ne pas reprendre l'ancien Saint-Empire de 1200 (`1200/hre`) : il vient de limites communales modernes.

### 1. Les cartes de 1300, 1400 et 1500

- **Les anciennes cartes étaient fausses : elles ne servent plus de référence** (sa décision, 27/12 ; CARTO-801 et 802 fermés). Une carte montre un territoire : on le dessine ;
  aucune ne le montre : on ne le dessine pas, on ne le cherche pas. Ne plus compter ce que les anciennes avaient de plus.
- **Les cartes de l'atlas ont changé de nom le 24/12** : `years/1300`, `1400`, `1500` sont les cartes dessinées ; les anciennes sont `1300-old` et `1400-old`.
  **Seule 1500 est commitée et poussée** (`369647d6`). 1300 et 1400 restent modifiées, non commitées, jusqu'à ce qu'il les ait regardées dans l'atlas : ne pas
  les commiter, ne pas les remettre comme avant.
- **La clé Netlify** est refusée : 1500 est sur GitHub, pas en ligne. Il en crée une autre, `! gh secret set NETLIFY_AUTH_TOKEN`, puis `gh run rerun --failed`.
- CARTO-794, 795, CMS-796 et 797 sont en « Fait », essayés par lui sur le duché de Mazovie (797 par les tests seulement).
- **REPO-799** reste « En cours » jusqu'à ce qu'iberie-02 et iberie-07 aillent au bout (l'historien le dira).

### 2. L'ordre du travail sur les cartes (CARTO-790)

| ordre | quoi | ticket | état |
| --- | --- | --- | --- |
| 1 | La synchronisation carte et CMS | CARTO-794 | faite, validée le 24/12 |
| 2 | Le troisième menu, pour les entités politiques | CARTO-795 | fait, validé le 24/12 |
| 3 | 1300, 1400 et 1500 reliées au CMS | CARTO-790 | à refaire depuis le 25/12 : la base est repartie de zéro ; treize pays de 1400 faits |
| 4 | Dessiner les divisions de chaque pays | CARTO-793 | en cours ; Hongrie et Italie de 1500, treize pays de 1400 faits |
| 5 | Rassembler les cartes, de 1200 à l'Empire romain | CARTO-800 | rangée et relue le 27/12 ; le CMS attend sa décision (§ 0) |
| 6 | Remplacer les anciennes cartes, puis dessiner 1200, 1100, 1000 | CARTO-790 | 1500 publiée ; 1300 et 1400 attendent son regard (§ 1) |

### 4. Où sont les choses (sur Acer)

- La skill : `/cartographer-draw-year-from-maps`, une liste à cocher par carte. Celle de 1500 : `workspaces/draw-from-plate/1500/suivi.md`.
- Les cartes : `years/<année>/` depuis le 24/12 ; leurs faiblesses sont dans leur `sources.txt`.
- Les scripts : 1300 — `workspaces/draw-from-plate/1300/carte-de-1300-2026-12-23/scripts/` ; 1500 — ils tournent depuis `TMP/cartes-1500/europe/`
  (installée : `asm/sortie23`), copie dans `workspaces/draw-from-plate/1500/carte-de-1500-2026-12-23/`.
- Le contrôle des formes : `workspaces/cartographer-draw/planches/formes.py`. Les couleurs : `workspaces/cartographer-draw/couleurs/couleurs.py`
  (désature toute nouvelle carte) ; les couleurs d'avant : `avant-gris-2026-12-23/`.
- À vider, sur son accord : `TMP/europe-1400-b`, `TMP/europe-1500`. `TMP/cartes-1300`, `cartes-1500` et `controle-formes` servent encore.

**Les autres chantiers du codeur, en attente** (REPO-788, REPO-786, Wikidata, Dependabot) : `archive/next-history.md`, « Mis de côté le 25/12 ».

**▶ En sommeil, dans `archive/next-history.md`, « Mis de côté le 24/12 »** : Paris 1200 en 3D (passe 11) · ATLAS-759 · le programme REPO-750 ·
l'interstitiel et l'écran d'erreur (ATLAS-523, ATLAS-394) · l'erreur React #418 en ligne · ses décisions sur l'importance, le zoom et les icônes.

## ▶ Depuis le 24/11 — les rôles et l'autonomie

**Les données sont à l'historien, toute la chaîne** (le dev, 24/11 ; `roles/coder.md`, mémoire `data-chain-is-the-historians`) :
recherche, saisie, export, son commit, sa fusion et le push. Je n'exporte plus, ne commite plus d'export, n'écris plus de
donnée du CMS (**sauf 1400, pays par pays, avec lui** : ordre du 25/12) ; je lui demande une pause avant une migration ou une relance du serveur, rien d'autre. **Je n'avance seul que s'il me le dit**
(le dev, 09/12 : la nuit, quand il va se coucher, ou en remote ; sinon on travaille ensemble, l'approche confirmée d'abord). **Depuis le 27/11 au soir : tout dans `main`, plus d'arbre par ticket** (sa règle, mémoire
`everything-in-main-no-tree-per-ticket`). **À la reprise** : `ListAgents`, et dire à l'historien que je suis la nouvelle session du codeur.

**Le plan d'autonomie de 1200** : `files/plans/historian/autonomy-and-1200.md` (ma part au § 5). **Attendent sa décision**
(§ 7) : le commit d'export allégé (point a) et la suppression des pays et des personnes ouverte à l'historien (point d).

## Ce qui reste d'avant, toujours vrai

- **CMS-459** (les citations en code wiki, critique) est toujours en bas d'« À faire » : c'est à lui de le placer ; je
  le mettrais en tête.
- **En cours** : il en reste trop qui ne bougent plus (CMS-225, ATLAS-136, ATLAS-152, ATLAS-408…) — à trier avec lui.
  CMS-279 : il reste la garde du seed (une heure).
- **Ses décisions en attente**, une à la fois : la case « Souverain » qui s'enregistre au clic (pas à « Enregistrer ») ; une
  personne son propre parent (revue QUAL-002) ; une chaîne divergente vérifiée sur sa première lecture souveraine
  (QUAL-003) ; six vassaux à deux suzerains en 1100 (Champagne, Anjou, Bellême, Carcassonne, Naples, Lérida).

**Le CMS** : les migrations (`packages/cms/README.md`) ; **relire chaque `down` généré** (il a reconstruit une table pour
une simple colonne le 15/11) ; jamais de DROP TABLE, sauf une table enfant de traductions que rien ne référence (`known-issues/cms.md`) ; prouver sur une copie (`sqlite3 ".backup"`, `DATABASE_URL=file:…`).
Le format de l'export : **version 10** pour `atlas.json`, **version 13** pour les fichiers par année (CMS-676).

**Sa règle, la nuit du 12/11 : la liberté de manipulation** (mémoire `freedom-of-handling`) — un geste n'est jamais bloqué
par une règle qu'il n'a pas demandée ; **l'outil choisi reste choisi**. Quand un geste échoue : le refaire dans mon
Cartographe (port 5199, une copie de la carte), **à l'endroit exact où il me met**, jamais deviné.

**Dessiner dans le Cartographe** (un agent, lui ou moi) : la skill **`/use-cartographer`** (07/11) ; son journal est
`references/journal.md`, local. **Un seul agent par carte** : une carte s'enregistre seule deux secondes après chaque geste.

**À lui, en attente** : son icône `error.svg` à la place de la mienne ; plus tard : CARTO-365 ; **à arbitrer** : le suzerain du royaume d'Arles
et les lectures divergentes de l'historien (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1100/toutes-zones/resultats/questions.md`).

**Trois règles du CMS, toujours** :

- **Le serveur du CMS se lance, s'arrête et se relance sans contrainte, par qui en a besoin** (sa décision, 09/12 :
  _« lancer ce que tu veux, y a pas de contrainte, sinon on s'en sort pas »_) : détaché
  (`/Volumes/Acer/atlas-historien/outils/start-cms.sh`), puis je vérifie `/admin`. Prévenir l'autre session est entre nous.
- **Aucun changement de champ sans migration, même un champ ajouté** (CMS-276) : depuis le 15/11 le schéma ne change
  plus par le push (`push: false`, `f49efbb6`) ; `pnpm dev:cms` lance `migrate` avant le serveur.
- **Un `rm -rf` ne se glisse jamais dans une commande.**

**Une source qu'il donne** → `/create-data-mention`, toujours ; la liste vit sur ATLAS-152. Ses atlas :
`/Volumes/Acer/atlas-historien/bibliotheque.md` (l'Italie et la Scandinavie manquent ; piste : Spruner-Menke 1880, domaine public).

**Pour travailler** : **jamais
de `cd`.** **Jamais de `git add` d'une liste calculée** : nommer chaque fichier. Parler avec **ses** mots, un point à la fois.

**Un élément du tableau est un ticket**, jamais une « carte » ; c'est lui qui dit l'état de chaque ticket (01/11).

## Where we are

Gate verte sur cinq contrôles (`lint`, `type-check`, `test`, `build`, `format:check`) ; le chunk worker reste sans
three.js et le Cartographe émet le même, au même hash — vérifié par la CI.

`git log origin/main..main` lit une référence de suivi **qui peut être périmée** : pour la vraie réponse,
`git ls-remote origin main` contre `git rev-parse HEAD`.

|       |                                                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| dépôt | `fubaritico/europe-historical-atlas`, **public** depuis le 19/10, branche `main`                                                           |
| site  | **https://europe-historical-atlas.netlify.app** — 1100 à 1400 publiées (la 1400 le 09/12, `bc3f7436`) ; 1500 et 200 attendent la clé Netlify                        |
| CI    | huit jobs — validate ×4 (lint, type-check, test, format), build, sonarqube, quality-gate, deploy — **rouge depuis le 24/12 au soir** (clé Netlify, § 1), Node 24 |
| Sonar | `europe-historical-atlas` sous l'organisation `fubaritico`                                                                                 |

**Dernier contrôle des versions** : 2026-12-09 — 45 à jour proposées, **les 8 alertes Dependabot fermées** ; montées le
jour même : sécurité, mineures, correctifs, Payload 3.95 + Next 16.5.1 (le Mac en Node 24.24.0), jsdom 31, fontkit 3,
TypeScript 5.9, Storybook 11 ; restent three 0.187 (le regard du dev sur l'atlas), ESLint 10 (bloqué par trois greffons),
TypeScript 7, `@types/node` 26, graphql 17 — rapport `files/versions/2026-12-09.md`. Avant : 2026-12-04 (41 proposées,
aucune montée), 2026-11-06 (35 proposées, rapport du même nom), et le 17/11 (CMS-468) Next 16.4.6 et le kit MCP forcé en 1.32.0.
**Dernier audit des instructions** (`/doctor prompt-audit`, une fois par semaine) : **02/12**, ses 45 corrections appliquées sur son « fais ce qu'il y a à faire, range » (rapport `files/prompt-audit-2026-12-02.md`,
`e971d712` ; ses points laissés à son arbitrage y sont) ; refait le **09/12** (douze constats, tous des faits périmés ou des règles en conflit ; ses deux arbitrages : le CMS sans contrainte, seul seulement s'il le dit) ; refait le **17/12** (trois faits périmés corrigés) ; refait le **22/12** sur les skills des 21 et 22/12 (17 constats, ses corrections appliquées, `6f7ab606` ; restent sept points « à trancher » par lui, dont le serveur du CMS dans `research-enter-in-cms` et la cartothèque de `research-find-sources`) ; **le suivant est dû le 29/12** (`/doctor prompt-audit`).

**Les serveurs** : l'atlas et le Cartographe sont les siens, jamais lancés, coupés ni relancés par moi ; le CMS est à
qui en a besoin (« Trois règles du CMS », plus haut) ; le seul serveur à moi est le site construit sur 8889, pour ses essais ; avant un onglet, lire le titre des pages sur les ports
ouverts — les ports bougent (REPO-383).

## Comment répondre, dans ce projet

- **Synthétiser ce qu'il dit, jamais le citer** (23/12) : une phrase par règle — sujet, verbe, complément —, avec ce qu'il faut en déduire.
- **Une convention qu'il nomme se vérifie dans tous ses dépôts voisins** (`~/Desktop/WebstormProjects/`), pas un seul.
- **Lire les `scripts` du `package.json` avant de mesurer le comportement d'un outil** : c'est eux qui disent comment il
  est lancé.
- **Quand il a tranché, exécuter** — pas argumenter la mesure.
- **Pas de question sans arbitrage** : son test, _« c'est quoi la décision qu'il y a à prendre là ? »_
- **Tout problème arrive avec son remède et sa criticité.** Jamais une liste de risques sans décision.
- **Ne jamais inscrire une déduction de moi comme une décision du dev.** Le tableau de `plan.md` porte
  une colonne `by` pour ça.
- Docs et config en **anglais**, conversation en **français**. Annoncer chaque commande (cause / raison /
  action). `rm -rf` demande une permission explicite à chaque fois.
