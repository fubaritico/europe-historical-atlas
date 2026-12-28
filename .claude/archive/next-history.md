<!-- moved from next.md on 2026-12-18 (end-session, coder) — the resume point of 17/12 at 23 h 10, verbatim -->



## Le point de reprise du 27/12, remplacé le 28/12

**▶ LE POINT DE REPRISE, 27/12 à 22 h 40 : LA CARTE DE L'AN 200**, première version dans `years/200`, au Cartographe seulement (ni dans `years/index.json`, ni dans l'atlas, ignorée par git ; copie : `workspaces/draw-from-plate/200/carte-de-200-2026-12-27/installee-2026-12-27`).

- **D'abord, sa remarque : les peuples ne doivent pas être des patates.** Des formes harmonieuses, même dans le flou. Aujourd'hui, chacun est un rond ondulé autour de son nom (`scripts/pose.py`, liste `PE`, fonction `onde`). Ma piste, à lui dire avant : suivre les fleuves, les côtes et les montagnes, et faire se toucher les voisins.
- **Son idée, « on va voir ça après »** : un style de peuple en plus, aux bandes transparentes plus larges (les styles : `packages/core/src/data/tribes.ts`). En parler avant de coder.
- **Il n'a pas encore ouvert la carte dans le Cartographe** ; moi non plus, il demande sa connexion.
- **À quoi elle sert** : le modèle de la première façon de dessiner (`map-rules.md`, « Two ways of working ») : des provinces dans l'Empire, des peuples au-dehors. Ensuite, la comparer avec ses cartes de 476 et de 500, où des peuples deviennent des royaumes.
- **Attendu de l'historien** : quels peuples sont attestés en 200, et où (demandé le 27/12 au soir). Il a aussi les titres de deux livres, Laederich et Rovan ; le dev lui en parle, les fichiers ne sont pas trouvés.
- **Reste** : contrôler contre McEvedy 230 (`formes.py`), les villes, les fiches du CMS. Les faiblesses : `years/200/sources.txt`.
- **La refaire** : `outils/py scripts/assembler.py <sortie>` (27 s), puis `temoins.py`, `rendu.py`, `check_shapes.py`, `alleger.py` ; `cmp` avec `years/200` avant de copier. `recaler.py` cale une carte sur les vraies côtes : à réutiliser pour toute carte générale.

## Mis de côté le 27/12 — la collecte des cartes (CARTO-800)

- **Le prochain geste (son mot, 26/12 au soir) : continuer à collecter les cartes** (§ 0, CARTO-800). Les trous, par le registre : le Levant de 400 à 900 (1 à 4 cartes par siècle), l'est de l'Empire de 300 à 700 (0 à 3), la Hongrie et la Pologne de 400 à 700, la Scandinavie et la Russie avant 700, la France de 700 à 900.
  Compter : `TMP/chasse-cartes-800/couv.py`. Les catégories de Commons jamais lues (Scandinavie, Hongrie, Pologne, Levant, croisades, Wisigoths…) sont nommées à la fin de `TMP/chasse-cartes-800/b.log`. Le dessin de 1200 (§ 0 bis) vient après.

### Ancien § 0. Finir la collecte (CARTO-800), puis la liste des peuples

- **La collecte a repris le 26/12 à 23 h 17** (son mot en cours de route : ne pas oublier ses liens ni Google Images). Rangées par Google Images : l'Atlas national de Hongrie et l'institut de Budapest (38 cartes), le dictionnaire
  historique de Bavière (788 à 1789), Koledarov (Bulgarie, 681 à 1400), l'Atlas national d'Espagne (CC BY 4.0), l'atlas de Wallonie (Francs et principautés, jusqu'en 1456), Dvornik, le Compas russe, les Baltes.
  Commons : lots 7 et 8, une image puis de longues pauses ; journaux `TMP/chasse-cartes-800/ranger7.log` et `ranger8.log` ; les relancer reprend où ils en étaient (`ranger.py choix7b.tsv`, puis `choix8.tsv`).
- **La méthode** : chercher dans Google Images par Chrome, dans la langue du pays ; `web/images.py` lit les images d'une page et son robots.txt ; `web/prendre.py` télécharge ; `web/planche.py` fait la planche à regarder ; `ranger_web.py` range.
- **Le 27/12 : la collecte est rangée et relue**, lots 7 et 8 de Commons compris (3 398 cartes au registre). La date se lit sur la carte, jamais dans le nom du fichier. **Attend son mot** : entrer les cartes dans le CMS, qui n'en a que 38 depuis qu'il a vidé la base ; les 21 licences « inconnue » de mes lignes arrêtent `sync_cms.py`.
- **Écartés** : cartesfrance.fr (refuse les robots), noviomagus.info (théorie rejetée), Euratlas, tacitus.nu sauf l'Autriche (175 pixels). **Reste** : les Edmaps, peu utiles avant 1200 ; le CMS (`sync_cms.py`).

- **Rangées** : 326 cartes relues et contrôlées (291 de Commons, 35 planches de Sieglin, Smith, Kiepert, Butler, Murray). De 800 à 1200, plus de trou sauf le
  Levant en 800 ; les trous d'avant 800 sont visés par le lot 5.
- **Le lot 5 est relu et rangé** (26/12) : 48 cartes gardées, trois retirées, trois redatées.
- **Ensuite** : `_outils/cataloguer.py` puis `verifier.py` ; une ligne par région sans carte ; le compte rendu siècle par siècle ; les sources dans le CMS
  (`sync_cms.py`, prévenir l'historien avant) ; vider `TMP/chasse-cartes-800` seulement après. 163 erreurs du contrôle ne sont pas à moi : `cartotheque/1400/`.
- **Commons freine** : une quinzaine de cartes, puis dix minutes de pause. Une carte à la fois. Le disque se débranche quand le dev bouge l'ordinateur : attendre et reprendre, sans lui en parler.

## Mis de côté le 26/12 au soir

### 3. Ce qu'il doit trancher

- **1300, les 19 entités à trancher** (d'avant le vidage de la base, à reprendre) : la page `1300-a-relier.html`, avec le tri et les cartes d'avant, dans
  `workspaces/draw-from-plate/1300/relier-au-cms-2026-12-24/`. La méthode : le script propose (`similarTerritories`), je relis une par une, jamais
  un lien écrit sur le nom seul. Les fiches en double du CMS sont chez l'historien.

**Trois faits de structure à ne pas re-découvrir** : _flat config n'a aucune cascade_, donc la config d'un
paquet **réimporte** la racine et ESLint résout **une** config depuis le **répertoire courant** — d'où un
`lint` par paquet · `core` tourne sous **`node`** parce que jsdom lui prêterait un `document` que la
production n'a jamais · la **couverture est fusionnée** par `scripts/merge-coverage.mjs`, parce que chaque
paquet écrit `SF:src/…` et que Sonar résout depuis la racine (sinon **0 % sans erreur**).

## Mis de côté le 26/12 à 2 h — l'ancien point de reprise du codeur (0 h 40)

**▶ LE CODEUR, 26/12 À 0 H 40 — 1400 SE REFAIT PAYS PAR PAYS, D'APRÈS LES CARTES.** Pologne, Hongrie, Bohême-Moravie, Angleterre : faites. **Les règles :
`files/plans/cartographer/map-rules.md`**, à lire avant tout geste et à compléter le jour où il en donne une ; il en veut une skill ensuite.

- **Le premier geste : l'Empire ottoman de 1400, ses provinces et ses vassaux**, en `#2f7952`, **les provinces plus foncées que les vassaux**. Rien n'est dessiné. Les
  cartes lues, la liste proposée et ce qui n'a pas de source : `workspaces/draw-from-plate/1400/ottomans/suivi.md` (Acer). Ses cartes : `cartotheque/1400/ottoman-turkey`.
- **Avant chaque pays, ouvrir la skill `/cartographer-draw-year-from-maps`**, « Where to find maps » (Google Images, ses sites). À faire pour les Ottomans.
- **Ensuite** : le pays qu'il dira. Ses liens se prennent tout de suite.
- **Peu de villes** : le chef-lieu de chaque division, une deuxième si elle comptait ; **regarder l'image avec ses villes avant d'écrire**.
- **La chaîne qui marche** (scripts, à reprendre) : `workspaces/draw-from-plate/1400/boheme-moravie-2026-12-25` (carte ancienne : `regions.py`, `geo.py`, `fusion.py`,
  `carte.py`, `souder.py`) et `angleterre-2026-12-26` (tracés vectoriels). Les chemins des scripts pointent vers `TMP/`. Avant d'installer : `cmp` avec la copie d'avant,
  il a souvent la carte ouverte ; puis l'export (`pnpm export:content`) et `pnpm cities:alerts --map 1400`.
- **`couleurs.txt`** se refait par `txt.py` (`workspaces/cartographer-draw/couleurs/camaieu-2026-12-25/`), **après** l'installation. `teintes.py` ne se relance plus tel
  quel : il part de la carte du 25/12 et ignore les couleurs données depuis.
- **La base** : les cartes, et rien d'autre. **Plus aucune trace de livres, sur son ordre.** Les 392 villes de Hongrie sont à la corbeille, récupérables. Copie d'avant :
  `base-avant-boheme-et-tri-hongrie-2026-12-25.db`, à la racine d'`atlas-historien`, à côté des trois autres.
- **À savoir sur ces dessins** : les cercles de Bohême viennent d'une carte du 18e siècle, jugée valable par Kalousek ; Hradiště sous Olomouc, de mémoire ; la marche de
  Galles relevée sur la petite carte de Poole ; Berwick tombée dans Durham ; la limite nord de Severin posée à la main ; les suzerains de Silésie, les dates de la Bosnie et
  Eu sous la France, de mémoire ; deux images de `cartotheque/1400/hongrie` (862516204…, 911390914…) faites par une IA, ne pas s'en servir.
- **Les autres pays de 1400, et les cartes de 1300 et 1500, portent des numéros CMS qui n'existent plus** : les relier à neuf, pays par pays.
- **Ses liens de plans de villes** (26/12) : téléchargés dans `TMP/liens-villes` (Tolède, Florence, Prague en aperçu, Constantinople, un Paris de 1575) : à ranger, sans
  scène 3D. Pour lui : sa page Google (compte privé), le lien Reddit (bloqué), Alamy (l'accueil seulement), l'intérieur florentin en grand (en vente),
  et huit plans de Paris dont les liens sont morts.
- **Rien n'est commité** : 1300, 1400, tout `content/`, `couleurs.txt`, `map-rules.md`. `962c72eb` est commité, pas poussé.
- **Avec lui** : très court, une chose à la fois, pas de proposition ; ma bêtise, je la répare sans lui demander de décider ; faire tout l'ordre ; un message pendant une
  commande ne l'annule pas.

## Remplacé le 25/12 au soir — le point de reprise de 21 h 36

**▶ LE CODEUR, 25/12 À 21 H 36 — LES CARTES D'ABORD, LES VILLES NE SERVENT PAS À TRACER** (sa conclusion du soir). Il a vu les vassaux de la Pologne dans son Cartographe.

- **La Pologne de 1400 est dessinée**, pas commitée : Grande-Pologne, Łęczyca, Sieradz, Wieluń, Cracovie, Sandomierz, Russie, Chełm, Cujavie, Bydgoszcz, Gniewkowo, Sanok, Stryj ;
  Drohiczyn sous la Mazovie, Dobrzyń sous l'Ordre. Le royaume n'a plus de contour à lui, comme la Hongrie de 1500. Les scripts, les cartes et la 1400 d'avant :
  `workspaces/draw-from-plate/1400/vassaux-pologne-2026-12-25/` sur Acer.
- **Créés vides, sans carte trouvée** : Lwów, Halicz, Tourov-Pinsk (la carte le met en Lituanie), l'archevêché de Gniezno, l'évêché de Cracovie ; Żydaczów manque à Stryj.
- **Sa méthode** : prendre ce qui est saisi avec les livres, créer les territoires vides dans le Cartographe, chercher les cartes, dessiner tout ce que la carte montre, créer ce qui
  manque. Un pays à la fois. **Un système, pour lui, c'est un programme sans intervention humaine**, jamais une fenêtre avec des cases.
- **Un tracé ne corrige jamais la base** : ne plus jamais écrire dans la base ce que dit un tracé.
- **L'état de la base** : 16 491 lieux, dont 10 239 sans aucune date ; 1400 a 5 561 villes ; 2 354 sources (1 990 cartes) ; la corbeille est vide. Sur 1400, en Pologne, les villes
  sont en jaune : elles disent « royaume de Pologne », pas la terre. **Ne pas s'en occuper sans son ordre.**
- **La seule copie d'avant** : `/Volumes/Acer/atlas-historien/base-de-donnees-des-gros-fils-de-pute-qui-ont-fait-n-importe-quoi-pendant-des-mois.db`. Il a vidé lui-même
  `packages/cms/.backups` : l'ancien rattachement des villes de 1100 à 1300 est perdu. Ne plus lui en parler.
- **Exporté le 25/12 au soir, pas commité** : toutes les années de `content/`, sans `atlas.json`. `committedContent.test.ts` est rouge tant que c'est là. À publier seulement sur son mot.
- **Une idée à lui, laissée de côté** : reprendre les villes que montrent les cartes reconnues. Le tri du soir a effacé Halicz, Belz, Wiślica et Drohiczyn, qui y sont.
- **« L'Art de vérifier les dates »** : son verdict est « nul à chier » ; jamais une preuve.
- **`962c72eb` (CMS-803, CMS-804) est commité, pas poussé.** `packages/cartographer/src/ui/icons/checked.svg`, à lui, n'est plus sur le disque : je ne l'ai pas effacé.
- **Avec lui** : très court, pas de tableau, pas de proposition, une chose à la fois ; quand il demande où est un fichier, donner les dossiers à cliquer dans le Finder.

## Mis de côté le 25/12

**▶ LE CODEUR, 25/12 À 16 H — ON REPREND PAR LA POLOGNE DE 1400, ET ELLE SEULE.** Un pays à la fois, pour 1400.
**Lui et moi, sans l'historien** (son ordre du 25/12, 16 h) : pour ce chantier, **c'est moi qui saisis et qui rectifie**, dans le CMS et sur la carte. Il suit au téléphone :
messages courts, une question à la fois. Le but : voir ce qu'on obtient pour un pays comme la Pologne.

- **Fait** : dans le CMS, la fiche d'un territoire lit Wikidata et a un « CMS name » (CMS-803, CMS-804, `962c72eb`, **commité, pas poussé**).
- **Les deux Polognes, enregistrées par lui** : la **942**, « Royaume de Pologne 1138-1320 » (Q616915) ; la **1599**, « Royaume de Pologne 1386-1569 » (Q1649871),
  celle de la carte de 1400. La 235, « Grande-Pologne avec la Cujavie… », est à la corbeille, par lui : la carte de 1200 et 39 villes de 1200 la nomment encore.
- **Le défaut mesuré** : la saisie de 1400 a rangé sous la 942 (finie en 1320) 34 villes et 22 territoires, plus son élément « souveraine ». **Le premier geste** :
  les passer sous la 1599, moi-même, par `cms:batch` (essai, puis écrire). La carte de 1300 est reliée à la 1599 au lieu de la 942 : ce n'est pas 1400, elle attend.
- **Ensuite, les divisions de la Pologne à dessiner** (la carte n'en a aucune). Les 22 territoires de la base, à trier avant : Mazovie (duché 765, terre 2294, Varsovie),
  Gniewkowo, Cracovie (duché 2272, terre 2293, évêché), Sandomierz (terre 2298, palatinat 2285), Sieradz, Łęczyca, Wieluń, Grande-Pologne (terre 2295, duché 100),
  Gniezno, Bydgoszcz, Sanok, Lwów, Halicz, Russie, Moldavie, Tourov-Pinsk. Belz et la Podolie sont sur la carte, sans suzerain ni fiche. Les cartes : `cartotheque/1400/hongrie-pologne/` et `pologne/`.
- **La source de dégrossissage** : le Wikipédia **anglais** (son choix), https://en.wikipedia.org/wiki/List_of_Polish_monarchs. En 1200 : Mieszko III, duc de toute
  la Pologne ; en 1300 : Venceslas II, roi. Un livre tranche. La « Sorte » d'une fiche n'a pas de date : `known-issues/cms.md`.
- **Avant de cocher « Suzerain » côté carte** dans la synchronisation : le lien lu dans un livre part à la corbeille.
- **Mesuré sur 1400, pour plus tard** : 79 entités sans suzerain à revoir (14 où la base en donne un, 49 sans fiche, 16 sans réponse) ; Castille et Aragon ont des
  fiches qui ne sont pas celles de la carte (808 et 6 ; 28 et 2163), **à vérifier par les dates de Wikidata avant tout conseil** ; 78 noms portés par plusieurs fiches.
- **La saisie de 1400 reste visible, non commitée** : `content/years/1400.json`, `register`, `sources`, `elements`. `committedContent.test.ts` est rouge tant qu'ils sont là : pour
  commiter, les remettre à HEAD le temps du commit, puis les rendre (fait le 25/12). **Jamais l'export entier** (1100 à 1300 perdraient leurs chaînes).
- **Avec lui** (25/12) : pas de tableaux ni de longs textes ; jamais « tu as raison » ; répondre à ce qu'il constate, sans proposer autre chose ; pas de tests avant
  qu'il dise que c'est fini ; un conseil sur un territoire se fonde sur le numéro et les dates, jamais sur le nom.

- **Les tokens** (25/12, 0 h 40) : 93 % de la dépense des trois dernières heures vient des chasses, 5 500 appels `claude -p`, presque tous en Opus
  (`chasse_zone.py`) ; 7 % des quatre sessions. **Sa décision** : le seul historien restant, europe-map-ad, fait les zones une par une, plus lentement (Balkans interrompus).
- Florence, Sienne et Lucques ont la même couleur en 1500, parce que 1200 la leur donne.

**▶ LE CODEUR, 25/12 APRÈS-MIDI — D'ABORD : 1400 DANS LE CARTOGRAPHE.** L'historien a fini la saisie de 1400 (`workspaces/find-sources/1400/saisie-2026-12-25.md`). Le dev
veut la voir dans 1400, sans changer le code du Cartographe, et corriger les écarts par « Synchroniser avec le CMS… ». **Fait** : `content/years/1400.json`, `register`, `sources`,
`elements` réécrits depuis la base (`export:print`, puis `splitContent`, ces quatre fichiers seulement), **non commités** ; la base sauvegardée (`packages/cms/.backups/cms-20261225-avant-regard-1400.db`).
Mesuré : 4 492 villes, 2 138 d'accord, 867 en jaune, 1 487 en rouge (`cities:alerts --map 1400`). **Avant un commit** : `committedContent.test.ts` est rouge, les
territoires d'`atlas.json` sont ceux d'avant. **Jamais l'export entier** (1100 à 1300 perdraient leurs chaînes). Il n'a pas encore dit ce qu'il voit. **Lui répondre en quelques phrases.** Ensuite, trois chantiers :

### 5. Les autres chantiers du codeur, en attente

- **REPO-788** : reporter dans `saisie_periodes.py`, avec leurs tests, les corrections de l'historien (la version la plus complète :
  `workspaces/find-sources/1400/t-iles-britanniques/resultats/correction/saisie_zone.py`). Pas pendant une chasse. Chercher aussi
  pourquoi `chasse_zone.py` est mort sans message le 23/12 à 10 h 28 et 11 h 02. Commités, pas relus.
- **REPO-786**, le contrôle des skills : le tableau le dit « Fait » ; les étapes 4 et 5 du plan (`files/plans/skills-quality/system.md`) ne le sont pas.
- **Wikidata** : les lectures n'ont ni pause ni nouvel essai ; le remède attend sa réponse.
- **Dependabot** : 91 alertes, PR #35 (pillow 13), avec `/repo-version-manager`.
- **À régler** : EHA-765 et CARTO-769 « En cours » alors que leurs PR sont fusionnées ; l'arbre `coder-2` à retirer ; les cartes qu'il a déposées dans
  `cartotheque/1400/` (italie, hongrie, HRE, pologne, danemeark) à ranger avec lui.

## Mis de côté le 24/12 — verbatim de next.md

**▶ Paris 1200, passe 11** (`files/resources/illustration-3d/`, hors git) : sa méthode d'une ville est dans la skill
`/illustration-3d` (une carte d'abord, la topographie, les rues, murailles et monuments, les maisons à la fin). Les
sources nouvelles sont dans `sources-private/` (les deux PDF de Michel Huard et ce qui en est tiré, la mosaïque de
Cassini dans `sources/`). Les vues gardées : `renders/v11/`. **Reste** : les routes hors les murs du plan de Huard, pas
encore dessinées au sol (celles qu'on voit sont les anciennes, inventées) ; le relief à × 2,5 dans les rendus
(`--relief=2.5`), le défaut de la scène restant 1. Les scripts de lecture des plans sont dans
`common/tools/plans-huard/` et `common/tools/cassini/` (copiés du scratchpad le 21/12).

**▶ Hors de ces deux chantiers** : le contrôle GPL de la CI est retiré (`6307a83a`, sa décision). ATLAS-759 : la coupe du
relief par la chaîne et la mesure 1100 → 1400 → 1100 restent. Les problèmes connus ouverts de la PR 7 (images de tuiles
non fermées sur deux chemins) sont dans `known-issues/atlas.md`.

**Le programme d'apprentissage du dev** : REPO-750, `files/apprentissage/LISEZ-MOI.md`.

**L'historien** a son propre point de reprise, `.claude/next-historian.md` (les cartes, les sources, les scans) : lu en
plus de celui-ci quand une session prend le rôle de l'historien (sa décision, 10/11).

**L'interstitiel est en ligne** (ATLAS-523, `cbe55a58`) ; ATLAS-523 reste « En cours » pour son second critère, l'écran
d'erreur, qui est ATLAS-394 (avec A11Y-002 : le Λ et les images tournent encore après un échec bloquant). `pnpm
preview:site` sert le site assemblé comme en ligne (port 8888). **En ligne, l'erreur React #418** vient des balises
`og:image` que Netlify injecte — au dev de trouver le réglage. **Netlify** : « Pretty URLs » doit rester activé. Après
ATLAS-626 : les deux points d'ATLAS-616 restants (`buttonClassName` du design system, une capture de 1100 sans curseur),
puis ATLAS-617. **Le CMS** : n'importe qui l'arrête et le relance, sans contrainte (sa décision, 09/12). **Sur `main` partagé**, mon
travail non commité passe dans le crochet de l'historien : l'arbre reste vert à chaque étape.

**Sa mémoire de fichiers** : effacée par lui le 17/12, ses mots seuls, à ne plus toucher.

**Décidé par lui, à garder en tête** : l'importance qui ordonne la carte est **politique**, et au Moyen Âge le religieux en est
(_« le religieux et la politique, c'est la même chose »_) ; le Saint-Empire **n'a pas de capitale** ; le zoom est **un défilement à
crans** (_« des scroll top »_), plus rien de progressif sauf le rayon des noms ; **le nom du pays prime** sur un point sans nom.

**Pour faire ou régler une icône** : la skill `/make-event-icon` (une image plate se dessine dans un cadre 44 × 44). **Jamais de backtick, de `$(` ni de `$` dans un `perl -e` ou un `sed`
entre guillemets doubles** : le 27/10, ça a lancé le seed sur sa base — éditer par l'éditeur.

## Déplacé de next.md le 23/12/2026 à 18 h (le bloc du codeur), verbatim

**▶ LE CODEUR, 23/12 à 14 h 55 — ON S'ORGANISE D'ABORD.** Le dev donne le cadre à la reprise ; je ne lance rien avant. Le ticket principal
est **CARTO-790** : l'état, la méthode et les règles y sont. Le détail d'avant est dans `archive/next-history.md`.

### 1. L'ordre du travail sur les cartes

| ordre | quoi | ticket | état |
| --- | --- | --- | --- |
| 1 | Organiser avec le dev | CARTO-790 | à la reprise |
| 2 | Rendre 1300, 1400 et 1500 fonctionnelles : Wikidata et fiche du CMS pour chaque territoire | CARTO-794 | à faire ; 264/465, 258/445, 162/444 |
| 3 | Dessiner les divisions de chaque pays | CARTO-793 | en cours ; faites pour la Hongrie et l'Italie de 1500 |
| 4 | Remplacer les anciennes cartes : `1300` → `1300-old`, puis `1300-sans-gisco` → `1300` | CARTO-790 | pas fait |
| 5 | Dessiner 1200, puis 1100, puis 1000 | CARTO-790 | à venir |

### 2. Ce qu'il doit trancher

- Le moment de l'échange des cartes ; ma proposition : quand la nouvelle est fonctionnelle.
- Le commit : rien n'est commité (la skill des cartes, `couleurs.tsv`, les scripts de REPO-788, l'ajout de `core`).
- Florence, Sienne et Lucques ont la même couleur en 1500, parce que 1200 la leur donne.
- `packages/cartographer/src/ui/icons/checked.svg` est un fichier du dev, ajouté le 23/12 : ne pas le toucher, lui demander à quoi il sert.

### 3. Avant de coder la synchronisation (CARTO-794)

- Trier les 76 noms de territoires en double, avec l'historien ; montrer la liste au dev avant toute fusion.
- Ajouter au CMS la case « proposé, à vérifier » (décidé) : une migration, l'historien prévenu avant. Il a donné son accord le matin, puis
  elle a été remise à plus tard : lui redemander une pause.
- La règle est écrite et testée dans `core/data/territoryChain.ts` (**non commité**) : une proposition ne compte que là où aucun lien lu n'est en
  vigueur. Le champ du CMS, son écran et l'export ne la connaissent pas encore.
- Ne pas exporter la base (`known-issues/cms.md`).

**Le rappel de CORE-486** (sa demande, 19/11) est tenu : il l'a lancé le 17/12 au soir ; le code est fait, la donnée de la
Carélie lui reste. **Sa mémoire de fichiers** : effacée par lui le 17/12, ses mots seuls, à ne plus toucher.

## Déplacé de next.md le 23/12/2026 à 14 h 55 (le bloc du codeur, remplacé par un point de reprise ordonné), verbatim

**▶ LE CODEUR, 23/12 à 11 h 40 — D'ABORD : CARTO-793, sa demande** (« les comitats de Hongrie, etc., les divisions propres à chaque pays »).
Glaner par pays des cartes précises de ses divisions à l'année dessinée, les dessiner sous leur souverain, envoyer territoires et liens au
CMS **avant** que l'historien cherche ; il confirme ou corrige dans les livres ; la carte reprend le résultat. Il a dit : la cohérence et le
rangement viennent après. **À trancher avec lui avant de coder** : dans le CMS, un lien venu d'une carte est « proposé, à vérifier », jamais
prouvé (ma condition, dite, pas encore validée). Aucune carte de divisions n'est cherchée. CMS-791 et CARTO-792 vont avec.

- **L'épique est CARTO-790, « En cours »** (23/12) : 1300, 1400, 1500 en cours ; 1200 et 1100 à venir ; 1000 ensuite. Une carte est fonctionnelle
  quand tous ses territoires ont leur Wikidata et leur fiche du CMS (264/465, 258/445, 162/444). **CARTO-794, à faire** : la synchronisation carte → CMS.
- **Le remplacement des cartes** (décidé le 23/12, pas encore fait) : l'ancienne `1300` devient `1300-old`, gardée un temps ; `1300-sans-gisco` devient `1300` ;
  pareil pour chaque année.
- **1500 est refaite** (Hongrie de Csánki 1490, Italie de 1499, fin de 1500, Milan et Gênes hachurées, couleurs désaturées sur les trois cartes). La liste cochée :
  `workspaces/draw-from-plate/1500/suivi.md`. Ce qui suit sur 1500 date du matin.
- **Son avis sur 1300 et 1500 (23/12)** : _« on n'y est toujours pas … il doit y avoir des coquilles partout »_, et il a peur que ça
  continue n'importe comment. Il avait raison : la Savoie était en France en 1500, Chambéry dans le Dauphiné en 1300. Corrigé et installé à
  11 h 35 (273 et 465 territoires). **Mes villes témoins ne voyaient rien : un contrôle de la FORME manque** — comparer, pays par pays,
  la carte finie à la carte source générale, et lui montrer les écarts. À faire avant toute nouvelle carte.
- **Comment elles sont faites** (il l'a demandé) : des cartes d'atlas et de Commons, calées, découpées, empilées ; quand deux cartes se
  contredisent, l'ordre d'empilage décide, d'où l'erreur de Savoie. Aucun tracé de nos anciennes cartes ; les noms, identifiants, couleurs, et
  une part des rattachements de 1300 en viennent. Tout est dans le `sources.txt` de chaque carte (`years/1300-sans-gisco`, `1500-sans-gisco`, hors de git).
- **Les vassaux ottomans : il dit qu'on ne les voit pas** (« c'est comme si on avait parlé de rien »). Ils sont vassaux dans le fichier et en
  cinq verts différents ; le Cartographe ne montre un vassal que par un trait fin. Remède à lui proposer : une seule teinte, proche du vert de
  l'Empire (`TINT` dans `couleurs.py`).
- **La Norvège de 1500** est encore sous le Danemark ; la Suède est un royaume à part (corrigé d'après l'historien). Question posée, pas de réponse.
- **Reste sur 1500** : l'Orient ; Silésie, Bavière, Autriche d'une planche de tout le XVe siècle ; Gênes sous la France, non lu. L'historien
  relira les rattachements de 1300 et saisit les cartes de la cartothèque.
- **Pour reprendre une carte** : 1300 — `workspaces/draw-from-plate/1300/carte-de-1300-2026-12-23/scripts/` (`assembler.py <dossier>`,
  `finir.py`, `temoins.py`, `tient.py`) ; 1500 — `TMP/cartes-1500/europe/` (la carte installée = `asm/sortie16`). Avant d'écrire : `cmp` avec la
  dernière version installée, il a peut-être touché la carte. `TMP/cartes-1300` et `cartes-1500` sont gardés exprès.
- **Les couleurs** (« griser un peu ») : `couleurs.py` — 1200 décide, les nouveaux venus en tons sourds, `--garde=` pour les cartes finies ;
  les anciennes dans `workspaces/cartographer-draw/couleurs/avant-2026-12-23-0250/`.
- **Le disque Acer s'est débranché seul à 3 h 03** (trois minutes) : le câble ou le boîtier est à regarder. L'oracle de l'historien prend 5 à 6
  cœurs : le Mac rame, le dev s'en est plaint ; mes calculs tournent alors trois fois plus lentement.

- **Chercher une carte** : sa méthode, dans la skill **`/cartographer-draw-year-from-maps`** — Google Images, pays par pays, siècle par
  siècle, cliquer pour les cartes voisines ; et d'abord ce qui est sur le disque, légendes comprises. Commons refuse les rafales :
  demander les versions réduites, lentement.
- **Les droits** (23/12) : il ne veut plus de tri sur les droits. Une carte protégée est lue et citée « consultée », ses limites
  redessinées ; je lui ai dit que je ne tais pas une source. Rien n'est décalqué d'Euratlas.
- **L'Espagne de 1500** (sa décision) : une seule, sous les Rois catholiques, les deux couronnes dedans ; pas de Grenade.
- **La carte 1400** (`years/1400-sans-gisco/`, 445 territoires) est installée ; ses faiblesses sont dans son `sources.txt`.
- **Les couleurs** : `files/plans/cartographer/couleurs.tsv` (fichier de travail, 1100 et 1200 font foi), CARTO-789. Les scripts :
  `workspaces/cartographer-draw/couleurs/` et `planches/` sur Acer.
- **Ensuite** : CMS-791 (les Wikidata et l'envoi au CMS ; 1400 d'abord), CARTO-792 (les vassalités).
- **Sa façon de travailler** : le vouvoyer ; des réponses courtes, en phrases complètes ; exécuter et livrer ; dire ce qui est faible.
- **La France de 1400** (REPO-788) est saisie par l'historien, le 23/12 : 104 éléments, 54 territoires, 150 villes ; relue, conforme.
  **À faire, du code** : reporter dans `saisie_periodes.py`, avec leurs tests, ce qu'il a fait dans sa copie
  (`1400/royaume-de-france/resultats/correction/scripts/saisie_corrigee.py`) — la nature des bailliages, sénéchaussées, baronnies et
  châtellenies, le début « vers » avancé à la plus ancienne lecture. **Avec, depuis le 23/12 au matin, ce que
  l'historien a fait pour les Îles Britanniques** (`1400/t-iles-britanniques/resultats/correction/saisie_zone.py`, `amalgame.py`) : les
  natures anglaises et gaéliques, les noms anglais composés, un début jamais avant celui du suzerain, une existence Wikidata incohérente
  écartée, une ville rattachée seulement si son territoire a un élément en vigueur, les doublons réunis (`build_saisie.py` brut : 68 refus
  sur 237). **Ne pas toucher ces scripts pendant qu'une chasse tourne** (la Péninsule Ibérique, 42 lots, lancée le 23/12). Une phrase sans date passe encore dans `chasse.py`.
- **Ne pas exporter la base** : 150 fiches sur 40 906 ont un territoire (`known-issues/cms.md`). **76 noms de territoires sont en
  double**, à trier avec l'historien, la liste montrée au dev avant toute fusion.
- **Les cartes qu'il a déposées** dans la cartothèque (`1400/italie`, `hongrie`, `HRE`, `pologne`, `danemeark`) ne sont pas cataloguées :
  à ranger avec lui, sans rien supprimer ; « Pologne sous Jean Albert en 1500 » y est.
- **À vider, sur son accord** : `TMP/europe-1400-b` et `TMP/europe-1500` (leurs copies sont dans `workspaces/draw-from-plate/`).
- **REPO-788 : ne pas commiter sans son mot.** Ni la skill des cartes, ni `couleurs.tsv` ne sont commités non plus. `main` est poussé.
- **La lecture de Wikidata n'a pas de frein** (`chasse_oracle._fetch_json`, `premiere_passe.fetch_json`, vu par l'historien) : ni pause ni
  nouvel essai sur un refus ; gênant, le remède proposé attend sa réponse.
- **L'épique REPO-786, le contrôle des skills** (`files/plans/skills-quality/system.md`) : REPO-787 fait (la commande `pnpm skills:check`, le
  crochet, le job `skills` de la CI, `_lib/places.py`). **Reste** : les étapes 4 et 5 — les 4 933 constats de `ruff` (règle `PTH`
  coupée, sa décision) et les tests de chaque script, un ticket par skill qui a des scripts, `research-bulk-entry` d'abord ; puis le
  test de l'objet (`tests/objet.json`), le cinquième relecteur de `/review` (cohérence d'une skill, et Copilot), les évaluations de comportement (sur son accord : payantes).
  `ruff` n'entre au crochet et à la CI qu'une fois vert. Le crash connu de `cartographer-draw-from-plate/scripts/compose.py` (`step` lu avant
  d'être affecté, l. 265) est pour l'étape 4 de sa skill — le dev : pas en premier.
- **Les dates des éléments « sous l'autorité de »** (sa règle du 22/12 : un début et une fin, trouvés autant que possible) : une première passe
  Wikidata (`research-bulk-entry/scripts/premiere_passe.py` ; P17, P361, P131, P749 avec P580 et P582, l'existence P571 et P576),
  entrée dans la base comme date de l'élément (sa décision), puis une question de dates aux ouvrages tant qu'aucun ne date le lien.
  Wikipédia n'est pas lue par la passe. L'historien en a été prévenu (session `europe-map-ad`).
- **Dependabot** : 91 alertes sur `main` (23/12) depuis que `.claude/skills/requirements.txt` existe (les versions du disque) ; sa PR #35 monte
  pillow en 13. À regarder avec `/repo-version-manager` (les versions du disque d'Acer suivent ou non).
- **Statuts Jira à régler** : EHA-765 et CARTO-769 encore « En cours », leurs PR fusionnées ; l'arbre `coder-2` existe encore (branche
  `docs/fin-de-session-second-codeur-22-12`) — sa règle : le retirer une fois son travail fusionné.

## Déplacé de next.md le 23/12/2026 (les reprises des cartes de 1300 et 1500), verbatim

**▶ LE CODEUR, 23/12 à 4 h — LA CARTE DE 1300 EST REFAITE** dans `years/1300-sans-gisco` (hors de git ; `years/1300`, en ligne, n'est
pas touchée) : 465 territoires, tirés de 21 cartes, 225 villes témoins sur 225 (liste de mémoire), ouverte sans faute par le code du
Cartographe. **D'abord son avis.** Ses faiblesses et ses rattachements mis de mémoire sont dans son `sources.txt`. Les scripts et une copie :
`workspaces/draw-from-plate/1300/carte-de-1300-2026-12-23/` (sur Acer). 30 cartes rangées dans la cartothèque, à saisir dans le CMS par l'historien.

- **Les couleurs** (23/12, sa demande : « griser un peu ») : `couleurs.py` refait — 1200 décide, un vassal qui avait la couleur de son
  suzerain la garde, les nouveaux venus en tons sourds ; `--garde=` laisse les cartes finies. 1400 et 1500 sans GISCO recolorées, les
  anciennes couleurs dans `workspaces/cartographer-draw/couleurs/avant-2026-12-23-0250/`. Les vassaux ottomans de 1500 sont en verts.
- **Le disque Acer s'est débranché seul à 3 h 03**, revenu à 3 h 06 ; rien de perdu de vu : le câble ou le boîtier est à regarder.

**▶ LE CODEUR, 23/12 à 2 h 40 — LA CARTE DE 1500 EST REFAITE ET INSTALLÉE** (CARTO-790 ; hors de git) :

- **D'abord son avis** sur `years/1500-sans-gisco` : il ne l'a pas encore donné. Elle est faite de cartes de 1500, ses sources et ses
  faiblesses sont dans son `sources.txt`. La refusée est gardée dans `workspaces/draw-from-plate/1500/carte-refusee-2026-12-23/`.
- **Reste sur 1500** : l'Orient (Égypte, Syrie, Arabie, Yémen) ; comparer la Hongrie, l'Italie et la Russie aux cartes trouvées dans
  Google Images ; la Silésie, la Bavière et l'Autriche viennent d'une planche de tout le XVe siècle ; Hainaut et Namur ont des couleurs
  trop proches ; les rattachements mis de mémoire sont à vérifier par l'historien.
- **Pour reprendre** : `TMP/cartes-1500/europe/tout.sh <n>` assemble et contrôle, `installer.sh <n> <n-1>` installe (il refuse si le dev a
  touché la carte ; la carte installée = `sortie10`). `TMP/cartes-1500` est gardé exprès jusque-là ; tout est aussi dans
  `workspaces/draw-from-plate/1500/carte-de-1500-2026-12-23/`. **Une carte s'installe seulement si toutes les villes témoins sont justes.**
## ▶ P4, LE CARTOGRAPHE — les cinq étapes

Fait (les cinq étapes), sa table est dans `archive/next-history.md` (déplacée le 11/12, verbatim).

**▶ LE CODEUR (europe-map-18), 17/12 à 23 h 10 — où on en est** (le dev parti, joignable pour l'essentiel seulement ;
sa mémoire de fichiers effacée par lui, à ne plus toucher : le tableau Jira et ses commentaires font la mémoire).

- **ATLAS-759 (essai, En cours)** — son ordre du 17/12 au soir. **Sur `main`, `04baf567` (non poussé)** : tout se calcule
  depuis les coins nord-ouest et sud-est de l'emprise, aux dimensions d'origine (largeur du plan, segments, filet des
  tuiles 25, limite de la caméra, noms des mers hors cadre ; relief, masque et rivières en `no-cache`). **Sur la branche
  `trial/atlas-759`** : `586bc2e0` ATLAS-640/641, `23df831d` le recadrage sur ses deux captures. **Reste** : mesurer la
  barre 1100 → 1400 → 1100 sur `main` et sur la branche quand l'oracle aura fini de réindexer (~72 h). Le détail est
  sur ATLAS-759. Les `.baked/` du serveur de dev sont régénérés sur le cadre d'origine.
- **CORE-486 (En cours)** — son « 486 » : le code commité sur `main`, `6df161bd` (non poussé) — un pays en « Aucune »
  qui chevauche un pays coloré pose une rayure vide, dans les deux applications. **Reste la donnée** de 1100 (les
  Caréliens en « Aucune », Novgorod étendu sur la Carélie) : à lui, ou à l'historien sur son ordre ; pas vu à l'écran.
- **Dans l'arbre, pas à moi** : `packages/site/src/root.tsx` (une balise `<title>`, origine inconnue), les fichiers de
  l'historien et de session.
- **Aidé l'historien** (REPO-750, son programme d'apprentissage, `files/apprentissage/`, ignoré par git) : `quete.ts`
  relu, testé (`outils/quete.test.ts`) ; il a corrigé les règles relevées.
- **Non mesuré** : le poids d'une carte de côté (frontières, tribus, noms) depuis les tuiles — la fenêtre compte des
  cartes, pas des mégaoctets ; à mettre dans `known-issues/atlas.md` avec le reste (les fichiers d'une date dépassée
  arrivent quand même ; une carte de côté qui charge ses tuiles redemande des images à la carte).
- **ATLAS-643, mon avis donné** : l'écarter ou le laisser en idée (le gain écrit n'existe plus depuis les tuiles ;
  ~1,5–3 ms de GPU de loin, estimé). **Sa décision attendue** ; ATLAS-644 se ferme après 640, 641 et 643.
- **Les quatre angles morts du juge** : l'historien a demandé, répondu — non corrigés (plan
  `fiabilite-correction-1400.md`, en attente des pages).
- **Le tableau, à revoir avec lui** : cet après-midi j'ai passé **sans son ordre** 11 tickets en « Fait » (ATLAS-644, 635,
  639, 430, 615, 461 ; REPO-538 ; CARTO-572, 580, 581 ; ATLAS-598) et 7 épiques au Backlog (ATLAS-132, DESIGN-262, CMS-285,
  CARTO-400, DESIGN-432, ATLAS-471, ATLAS-637), renommé CARTO-675. Il l'a relevé (« est-ce que je te l'ai demandé ? ») ;
  **644 n'est pas fait** pour lui (640, 641, 643 restent). Rien remis en place : à son ordre.
- **Sa règle du 17/12** : proactif seulement quand je code ; ailleurs, ses ordres et rien d'autre (`CLAUDE.md`, « Your
  role » ; mémoire `do-not-start-unasked-work`).
- **Commités et poussés le 17/12** (CI verte, Netlify déployé) : `63afa834` (CARTO-336), `8705b15f` (CARTO-600), `88bc3087`
  (REPO-733), avec les commits de l'atlas des 15–16/12.
- **Dans l'arbre, non commité** : `CLAUDE.md` (sa règle), la skill `/jira` (la règle des épiques, non demandée), les
  fichiers de reprise, `known-issues/cartographer.md` (CARTO-749), le plan de l'historien `fiabilite-correction-1400.md`.
- **CARTO-749** (créé à sa demande, À faire, lié à ATLAS-430) : le Cartographe lit la côte préparée.
- **Plus tard, son mot** : ouvrir une bonne carte dans le Cartographe sans recharger la page — pas de ticket.
- **L'épique CORE-738**, la durée effective des villes et des territoires (`files/plans/contribution/durations.md`) : neuf
  tickets en Backlog, sept au codeur, deux à l'historien ; à faire après le débogage et la dette.
- **Le chantier des performances** (europe-map-bf, 16/12) : il reste le Cartographe sur le fichier de côte
  (CARTO-749, À faire), le premier rendu (~1,5 s, non analysé), le relief `.bin` non compressé (ATLAS-411). Le partage :
  ATLAS-734. `/atlas/` sans année ouvre 500, à reposer quand 500 sera publiée. Mon serveur du site construit tourne sur
  8889 (le 8888 est le sien).
- **Toujours à lui** : REPO-731 ; REPO-713, ARCH-003 de CARTO-730, `stash@{0}`, CARTO-704 ;
  `!rm -rf packages/atlas/public/trial` ; l'index de la mémoire à ranger ; ATLAS-737 (la frontière de l'Empire en 1300) à
  son ordre.
- **L'historien** (4d clôturée le 17/12 à 17 h 40) : l'oracle réindexé mais son `embed` en échec, puis la chasse du
  Saint-Empire de 1400 à reprendre — `next-historian.md`, section du haut.

<!-- moved from next-historian.md on 2026-11-30 -->

<!-- moved from next.md on 2026-12-11 (end-session, coder) -->
## ▶ P4, LE CARTOGRAPHE — les cinq étapes

> **À relire à chaque ouverture de session** — demande du dev, 27/09 : _« ça c'était clair, et tu me le
> réponds à chaque prochaine session, parce qu'avec ça je comprends bien et je me souviens bien. »_
> L'ordre est dicté par les dépendances, pas par une préférence.

|          | c'est quoi                                                                                                                                                                                                             | ça livre quoi                                                                          | on sait que ça marche comment                                                                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **1** ✅ | Les **types** des trois fichiers + trois **lecteurs** écrits à la main, dans `packages/core/src/data/` à côté de `heightmap.ts` et `landMask.ts`, derrière `assetError.ts`. Plus l'**adaptateur** vers `RegionPayload` | **L'atlas lit une année écrite à la main et l'affiche.** Zéro ligne de `src/` modifiée | on écrit un dossier `1100/` à la main, `pnpm dev`, la carte s'affiche                                               |
| **2** ✅ | Le **modèle de document** : les ancres une fois, les anneaux en index, et les opérations — poser, déplacer, supprimer, **dupliquer un tracé**, fermer un anneau. Plus la **dérivation des frontières**                 | Un document qu'on manipule dans des tests, sans écran                                  | un aller-retour sauvegarde/chargement **conserve le partage** : on bouge une ancre après, les deux contours suivent |
| **3** ✅ | L'**historique** : un instantané par geste, plus la ligne que `{History}` lit et les **jalons**                                                                                                                        | `ctrl+z`, et cliquer un rang                                                           | même piège : restaurer doit restaurer le **partage**, pas les coordonnées                                           |
| **4** ✅ | Le **canevas 2D**, coupé en deux : l'**arithmétique** (hit-test, marquise, élastique, écran↔monde) qui est pure, et le **dessin**, une coquille sans logique                                                           | On dessine à l'écran                                                                   | l'arithmétique se teste avec des littéraux — et c'est cette coupe qui la rend testable du tout                      |
| **5** ◀  | Le **chrome** : `{Polities}` en arbre, les formulaires, `{Overrides}`, les trois marques d'année dérivée                                                                                                               | L'application                                                                          | les valeurs viennent de `files/plans/cartographer/design/chrome.css`, jamais son markup                             |

Les étapes **4 et 5 ont créé `packages/cartographer/`** — une application, comme la taxonomie du dev
dans `architecture.md` : Payload est une app, l'atlas est une app, `core` est une ressource.

**Comment** : chaque étape se vérifie et **se commite seule**, pas d'accumulation. `core` reste sans
three.js et sans DOM, donc les étapes 1, 2 et 3 sont **entièrement pures**. Chaque garde se teste **en la
cassant exprès**. Gate à chaque fois : `pnpm type-check && pnpm lint && pnpm test`, puis `/review`, puis
`/commit`.

**La vulnérabilité bloquante est fermée** (27/09, étape 2). Une seule invariante y suffit : **le tableau
d'ancres ne perd jamais rien pendant l'édition.** Donc `removePolity` retire une _revendication_, jamais un
point — les ancres de côte d'un pays sont aussi celles de son voisin. Ce qui n'est plus référencé disparaît
à l'enregistrement, par une seule renumération. Vérifié en la cassant : 3 tests tombent.

> Le design system branché, la skill à ouvrir avant de coder et les trois décisions de l'étape 4 sont dans
> `rules/cartographer.md` depuis le 21/10 — chargé dès qu'un fichier du Cartographe est touché.


<!-- moved from next.md on 2026-12-09 (end-session, historian) -->

<!-- moved from next.md on 2026-12-09 (end-session, historian) -->
**De l'historien (05/12, 2 h)** : le crochet de l'oracle (REPO-544, mon code) laisse un Qdrant bloqué tourner — dix heures
à 600 % du processeur cette nuit ; son remède proposé et sa mesure d'attente sont sur **REPO-645** (en idée, à lui
proposer en tête).

## Avant — le 28/11

**Ses décisions en attente, d'ATLAS-522** (commité, `2d4b39cb`) : les deux cas dits en console seulement
(une carte hors de la liste, deux cartes d'un siècle) et le Iᵉʳ s. av. J.-C. des planches (son mot : du 1er au 19e).

**Sa décision du 28/11** : Cliopatria ne sert plus qu'aux noms et aux Wikidata, plus au dessin ; **la 1100 du site est
gardée** (« il y a beaucoup de choses qui ont été décidées sur la 1100 … peut-être corrigé plus tard, avec un gros
peut-être »). Mémoire `cliopatria-metadata-only`.

**CARTO-588** : fait, voir en haut ; sa règle et ce qui est construit sont dans `files/plans/atlas/vassal-lod.md`.
**Toujours en attente** : le rangement de l'arbre `CMS-225` ; DESIGN-558 (le `Chat` du DS 0.11, son contrat : `node_modules/@fubaritico/react/dist/components/Chat/README.md`) ; REPO-542 remis en « À faire »
le 02/12 (ne plus le lui soumettre ; le fermer au premier essai sans lui) ; en haut d'« À faire » : ATLAS-615 en cours, CORE-486, CMS-441 ; à lui proposer : ATLAS-527.

## Avant — 29/11, 1 h 25 : la 1200 charge, trois reprises de dessin dans le détail

**L'état, rien de commité de mon côté** (le codeur a commité CARTO-588, `db80e705`, `c66a4ed7`, `7613705e`) :

| quoi | où | état |
| --- | --- | --- |
| le détail, **la seule carte qu'on retouche** | `years/1200-dessin` — **ignoré par git** ; sa copie de fin de session : `cartes/1200/1200-dessin.fin-de-session-2026-11-29-0125/` | 475 pays, 337 333 points, `check_shapes` = 0, plus aucun trou au sud du Danemark |
| la carte de l'atlas | `years/1200`, écrite à 1 h 05 par la chaîne | 168 013 points, 9,9 Mo, entière (plus repliée), formes à 0 |
| la base | export de 23 h 08 | 25 291 fiches |

**La chaîne, une commande** : `zsh /Volumes/Acer/atlas-historien/cartes/1200/hre/_outils/atlas_from_detail.sh 1200` —
copie le détail sur Acer, fusionne les pays à 50 anneaux ou plus (`consolidate.py`), divise les points par deux
(`simplify_topo.py`), contrôle les formes et n'écrit `years/1200` que si `check_shapes` donne 0. **Elle ne replie plus** :
l'atlas replie lui-même au chargement (`core/data/atlasFold`) et lit `showInAtlas` dans le registre (optionnel, à partir
de N-2 ; absent = la règle décide). **Prévenir le codeur avant de la lancer, et pas pendant que le dev teste l'atlas** :
il testera lui-même, à la main (mes temps d'onglet ne sont pas les siens).

**Ce que la nuit a tranché ou fait**
- **La Bretagne (son défaut 1)** : Arthur tient de Jean depuis Le Goulet — le traité (« Arturus Britanniam tenebit de
  nobis », Powicke p. 200 n. 4), Powicke p. 200, Norgate p. 85. Le registre avait raison ; le maillon 418 (vers
  Philippe, sa citation disait la chaîne par Jean) est à la corbeille, le 419 a la ligne de Norgate. Sa case
  `showInAtlas: true` est cochée dans le détail et dans `years/1200`.
- **Les trous au sud du Danemark (son défaut 2)** : duché de Schleswig (territoire 752), principauté de Rügen (633),
  seigneurie de Mecklembourg (650) déclarés sous le Danemark ; maillon 1125 (Borwin → Knud VI : Usinger p. 57, Klempin
  n° 135), fiches 25340 (château de Mecklembourg) et 25341 (Rostock) ; dessin par
  `build_communes.py <détail> <years/1200> DE --lau-de --box 7.5,53.0,15.5,55.3` (deux options nouvelles : les communes
  du VG250, une boîte). Image : `cartes/1200/travail-sud-danemark/sud-danemark-apres.png`. **Fragile** : 16 communes
  sur 1 145 ont une fiche, le reste est donné de voisin en voisin.
- **Le chargement** : l'Angleterre était un seul anneau de 25 735 points de côte que la réduction laissait entier (une
  chaîne de milliers de km, protégée dès qu'une forme cassait à côté) ; `simplify_topo.py` coupe maintenant les chaînes
  à 150 ancres — Angleterre 28 058 → 7 196 points, les bandes de vassaux de 62,5 s à 10,1 s (mesure du codeur). Le reste
  de la lenteur est du code (EHA-595). **Aucune île n'est retirée.**
- **ATLAS-596**, au Backlog, priorité haute, sa demande (« c'est pas une idée, c'est important ») : le littoral selon
  l'époque — le Zuiderzee, la Flandre, la Hollande, la côte est de l'Angleterre.

**Il surveille le nombre de points** (28/11 : « fais attention au nombre de points ajoutés ») : compter avant et après
chaque écriture d'une carte, le dire avec l'image. Mesuré : 25 % des points de `years/1200` (46 % du détail) sont de la
côte, sur aucun autre pays — la piste de réduction s'il en redemande ; son barème de 50 000 à 60 000 reste à reprendre
avec lui.

**À faire, dans l'ordre — tout dans le détail, puis la chaîne**
1. **Souder les pays repliés sur les ancres de leurs voisins** (le codeur, 29/11 ; `rules/known-issues/core.md`) : le
   repli de l'atlas efface une limite par ses numéros d'ancre ; 73 éclats (anneaux de 6 points ou moins) chez 24
   receveurs — Bavière, Lorraine, Brabant, Brixen, Liège, Spolète, Toscane, Normandie, Toulouse, Aquitaine, Champagne,
   Bretagne… La forme repliée du duché de Spolète est refusée (vers 12,03° E, 43,42° N), l'Aquitaine aussi. Gênant,
   pas bloquant.
2. **La frontière France–Empire raide (son défaut 3)**, 49,4° → 48,1° N vers 4,85–5,1° E : le cadre de l'Empire tracé
   en segments par `compose.py` ; le retracer par communes (Bar, Lorraine, comté de Bourgogne). **Même cause** : le bord
   ouest du Mecklembourg, droit, vers 11,2° E.
3. **Le Slesvig du côté danois** (Haderslev…), dessiné « Danemark » avant la déclaration du duché ; plus de villes au
   Mecklembourg et au Slesvig (Ilow à saisir : Usinger p. 57 le donne à Borwin).
4. Un anneau du comté de Holstein qui se touche (la forme entière est valide) :
   `consolidate.py <détail> --only county-of-holstein --min-rings 1 --write`.
5. **Du codeur d'avant, prêt et non écrit** : les peuples du nord-est (Estes, Finnois, Caréliens ; 47 opérations, essai
   0 refus) — `1200/nord-est-peuples/travail/payloads/saisie-nord-est.json` (verrou, `cms:batch ecrire rythme=5`,
   `verify_batch.py`, export), puis déclarer les pays de sa `resultats/note-de-region.md` ; Hongrie-Pologne : la suite
   dans `resultats/besoin-de-toi.md`, la Pologne à 0,26 fiche pour 1 000 km².
6. Puis ce qui restait : les 13 pays à déclarer de 22 h 37 le 28/11 (territoires 1094–1105 et 291), le pays de Galles
   redessiné, les 209 villes de l'Empire « mal placées » (`cartes/1200/hre/a-dessiner-empire.txt`), la Cyrénaïque et la
   Finlande vides.

**À ranger sur son mot** (Acer, `cartes/1200/`) : `travail-sud-danemark/`, `travail-mosaique/` (trois petits outils de
mesure : `rings_of.py`, `lace.py`, `slits.py`, à verser dans `_outils/` s'ils resservent), les deux dossiers de travail
de la chaîne `atlas-2026-11-28-2325/` et `atlas-2026-11-29-0101/`, les copies `1200-dessin.avant-…`. **À citer**
(`/create-data-mention`) : le VG250 (les communes allemandes du nord), avec les grilles déjà listées plus bas.

**Ses règles du 28/11 au soir** (mémoire) : des villes, pas des villages (`no-source-deduce-the-holder` : sans source le
détenteur est déduit, la ligne commence par « source requise — déduit de … : », 92 restent à l'ouest) ; Cliopatria
jamais pour dire qui possède quoi, ses tracés seulement dans les zones floues (nord de la Scandinavie, Rus', steppe) —
Byzance comme l'ouest (`cliopatria-metadata-only`) ; la mer : 40 km au plus ; export tout de suite et prévenir l'autre
session (`export-at-once-and-warn-the-other`, verrou « ECRIRE en cours / fini » au journal) ; à lui des images, pas de
récit, et les skills améliorées entre nous (`images-not-stories-improve-between-us`) ; je lance l'atlas moi-même
(`launch-the-atlas-myself`, port 5174). **Un vassal n'entre dans l'atlas que par sa case** (`showInAtlas`), et c'est
l'atlas qui replie : `years/1200` reste entière, jamais repliée ni fusionnée à la main.

**Les outils du soir** (Acer, `cartes/1200/hre/_outils/`) : `missing_holders.py`, `declare_missing.py`, `alerts_in.py`
(alertes bornées aux contours), `town_filter.py` (villes/villages), `oracle_all.py`, `jauge.py`, `build_communes.py`
(grilles : LAU, hundreds du Domesday, communities galloises, `--units`, `--sea-km`, `--reach-km`), `from_reference.py`.
La vérification commune : `.claude/skills/enter-in-cms/scripts/verify_batch.py`. **La porte JSTOR** bloque les chefs de
zone : je la passe moi-même dans son Chrome (BnF connectée). Qdrant figé : `kill` puis `session.ts start`.

**En attente** : les 607 villages de l'Empire sans source (intacts, pour sa « zone d'influence ») ; les deux titres de
Paderborn en double (1501, 1512 — `cms:merge` refuse, EHA-593) ; les mentions des grilles (/create-data-mention : Brookes
2020 CC BY 4.0, DataMap Wales OGL, geoBoundaries, Natural Earth, GISCO) ; livres à indexer dans l'oracle (Hoare, Hutchins,
La Mure, Longnon, les dix de l'Angleterre) ; une copie égarée à ranger sur son mot
(`/Volumes/Acer/boehmer-ficker-1881-regesta-imperii-5-1/`) ; les `travail/` de la soirée à vider sur son mot ; à lui :
`claude mcp remove cms`, `CMS_MCP_KEY`, la source d'essai n° 6249. Tickets ouverts ce soir : EHA-593 (défauts de
`cms:batch` et `cms:merge`), EHA-594 (niveaux de détail, son idée), EHA-595 (la barre de chargement).


# Next — archive

## Moved out of `next.md` on 2026-11-30, 16 h 35 — verbatim

**▶ LE CODEUR REPREND ICI (30/11, matin)** — il reprend dans quelques minutes avec **10 % de son quota** : du code
surtout, tranquille (la saisie est ce qui en mange le plus). **Premier geste : ATLAS-595, court, rien d'autre avant.**
**La nouvelle 1200 est en ligne** (CI verte et déployée sur `7fe1c7a3`, le site sert 476 pays, 52 noms masqués). **La cause de la barre vide est trouvée, pas corrigée** :
la carte voisine est calculée d'avance en arrière-plan (`stages/prepareAside.computeAhead`, qui passe `() => undefined`
comme avancement) et le clic la rejoint (`political.drawYear`, le chemin `join`), donc rien n'arrive à la barre. **Le
remède décidé, à coder** : le registre `loading/computedYears` garde la dernière étape de chaque calcul à l'avance, et
`take` permet à la barre de s'y brancher — elle reprend là où il en est, puis suit ; tests du registre à adapter. Puis
il regarde la barre, puis `/review`, puis le commit. **Commités et poussés à sa demande, sans `/review`** (à faire avant de les passer en
Fait) : CARTO-599 `e2508a52`, ATLAS-597 `a717b1c9` (il contient aussi `years/1200` de l'historien, indexée dans
l'index commun juste avant — étiquette fausse, historique non réécrit), ATLAS-598 `7fe1c7a3` (vérifié seul dans un
arbre à part ; l'arbre `scratchpad/verify-head` reste à retirer par `git worktree remove`). **Écrit et non commité** :
ATLAS-595 — la barre en cartouche (`ui/components/LoadingBar`, `interface.css`), le
nom du siècle grisé (`CenturySelector`, `CenturyName`, `centuryGestures`), les étapes (`loading/workerSteps`,
`ComputePhase` + `overlaps`, `tribes`, leurs textes). **Sa proposition** : les flux (« streamables ») pour le
progrès — ma réponse : utile au téléchargement seulement ; pour le calcul, le worker doit annoncer pays par pays (fait
pour la texture) — **il a dit vouloir voir la barre d'abord**, rien n'est décidé. **Toujours en cours, d'avant** :
ATLAS-598 (scénarios du menu ; l'attente à l'écran pendant « Générer la texture » à faire), ATLAS-522 (à deux, ne pas commiter avant
l'habillage), CARTO-588 et REPO-542 à valider par lui. **Le serveur du Cartographe** : relancé par lui pour CARTO-599
(il a enregistré des noms décochés). **L'audit des instructions est dû aujourd'hui (30/11)** : lui demander
`/doctor prompt-audit`.


## Moved out of `next.md` on 2026-11-28, 23 h (the file past 200 lines) — verbatim

### Avant — le 28/11, 18 h, après CMS-592 et CARTO-591

**Poussé le 28/11, CI verte** (`ecfe82d1`) : CARTO-590, CMS-592 et CARTO-591, tous en « Fait » (le dev : « si ça marche
pas on le saura très vite et on reculera le ticket »). **Le MCP du CMS n'existe plus** : l'historien écrit par
`pnpm cms:batch essai|ecrire <fichier.json>` (`packages/cms/README.md`), ses skills et agents y sont passés
(`9e5cbe85`). **À lui, en attente** : `claude mcp remove cms` ; la ligne `CMS_MCP_KEY` de `.env.local` (une clé morte) ;
vider de la corbeille la source d'essai n° 6249 « Essai cms:batch » ; **REPO-542** (« on verra », son mot).

**En attente avant CARTO-588** (le dev, 28/11, 18 h) : des chaînes hiérarchiques à corriger et des territoires qui semblent manquer — les données, donc l’historien ; on reprend CARTO-588 ensuite.

**▶ Ensuite, CARTO-588** (« Montrer dans l'atlas ») : sa règle est dans `files/plans/atlas/vassal-lod.md`, section
CARTO-588 — une case par pays **de N-2 en dessous**, décochée par défaut sauf le vassal direct d'un roi dans l'empire,
N-3 toujours décochée ; un pays décoché **replié** dans son premier suzerain montré. **Tranché le 28/11** : un souverain
et ses N-1 n'ont pas de case (toujours montrés), et **aucun refus** — le contributeur décide, le code suit (son mot :
« pourquoi il y aurait une erreur »). **Pas de geste « cocher à partir de N »**. **La forme lue dans le code** : le repli
à un seul endroit, `core/data/yearManifest.authoredYearRegions` ; les contours du caché passent au suzerain montré
(`derivedBorders.labelOf`), la bande des vassaux mesure déjà l'union (`pipeline/vassalBands`) ; l'atlas garde l'année
entière pour le futur mode focus ; le champ `showInAtlas` optionnel, comme `shortName`. **L'essai** : la `1200` de
`main` (l'Empire seul, 141 vassaux sur plusieurs rangs, non commitée, à l'historien) — la lire, jamais l'écrire.

**Toujours en attente** : le rangement de l'arbre `CMS-225` (4 fichiers non commités, ma proposition d'un patch puis du
retrait, son oui avant) ; **ATLAS-522** (la navigation par siècle et `packages/atlas/src/ui/styles/README.md`) ;
DESIGN-558 (`HANDOFF-from-fubaritico-ds.md` à recopier sur le ticket). **À valider par lui** : REPO-542.
**En haut d'« À faire »** : CORE-486, CMS-441, CARTO-336. **Prioritaire, à lui proposer** : ATLAS-527, le crédit
Cliopatria sur l'atlas. **L'interface de l'atlas** (ATLAS-329) : ATLAS-520, 521, 522, la frise (ATLAS-358).


## Moved out of `next.md` on 2026-11-18, evening (the file past 200 lines) — verbatim

**Mon dossier d'essai pèse 229 Mo** (le profil du Chrome sans fenêtre, les captures) : à supprimer avec son accord.

**Le compte de test** : `claude-test@localhost.test`, mot de passe dans `packages/cms/.env.test-user` (ignoré par git) — me
connecter : mettre un temps `admin.autoLogin` avec `prefillOnly` dans `payload.config.ts` (lit ce fichier), cliquer, **retirer
aussitôt**. Je ne lis jamais le mot de passe ni un jeton dans la conversation (refusé par les permissions). À lui de le
supprimer dans « Contributeurs ».

**Quand il teste** : lui donner les valeurs exactes à saisir et le résultat attendu, en trois lignes ; lire sa base en
lecture seule (`sqlite3 "file:packages/cms/cms.db?mode=ro"`) plutôt que de deviner ce qu'il a enregistré.

## Moved out of `next.md` on 2026-11-18 (the file past 200 lines) — verbatim

**L'historien** : pays et région des lieux anglais remplis (8 357) ; environ 1 550 autres lieux sans pays ; 21 villages
du Domesday dessinés sous Gwynedd et Powys que les sources donnent au comte de Chester — **une retouche de carte, à
lui**. ATLAS-448 (une seule langue) reste en tête d'« À faire » : pas faisable sans lui, sauf son inventaire.

**Proposé, sans son feu vert** : une épique d'audit des refus du Cartographe ; son idée, _« en tout dernier »_ : un agent à qui dicter un geste.

**Ses arbitrages en attente** (une question à la fois) :

- **l'erreur des noms** (police, worker) n'est dite qu'en console — proposition du 28/10, pas tranchée.

**À savoir, laissé de côté** : un nom sur chaque îlot ; le trait parchemin de la frontière collé au brun à un zoom seulement
(un décalage en pixels dans le shader le réglerait) ; le flou ne suit aucune préférence système (A11Y-002) ; le filigrane des
noms est son choix (A11Y-001) ; l'encre blanche des tribus n'est pas floutée de près.

## Archivé de next-historian.md le 18/11 (historien) — les sections du 16/11 au 10/11

### ▶ 16/11, 23:30 : plus de villes (sa demande à la fermeture)

**Sa demande pour la session suivante** : un travail de sources pour **plus de villes en France, en Pologne, en Russie si
possible, en Grèce et en Turquie** — il donnera aussi d'autres villes à rechercher. Même méthode qu'au soir du 16/11 :
une liste par l'importance (Bosker-Buringh, `files/spikes/city-sources/out/buringh-2021.tsv`, villes absentes du CMS,
attestées avant 1105), QID vérifiés sur Wikidata **par la position** (jamais de mémoire : la moitié étaient faux le 16/11),
saisie par un agent, puis `pnpm cities:alerts --map 1100` pour vérifier. Aussi en attente : dessiner la **vicomté de
Carcassonne** (Carcassonne, Agde en rouge) quand il lâche la carte ; la passe sièges, abbayes, forteresses de l'Empire de
l'Ouest ; les maillons 91 (Carcassonne → Barcelone, faux) et 83 à supprimer par lui.
**Commits, depuis le 16/11 (REPO-460)** : la première ligne finit par son ticket, « … [CARTO-457] », ou par « [no-ticket] »
pour des données ou une note qu'aucun ticket ne sert ; commitlint refuse sinon, et le ticket compte dans les 100 caractères.

### ▶ 16/11, soir : les alertes de la carte 1100, de 399 à 54

**L'outil** : `pnpm cities:alerts --map 1100 [--box=…]` (CARTO-456), lancé depuis l'arbre de `main` — il juge chaque ville
comme l'écran. Un pays sans QID se reconnaît par le numéro de son territoire du CMS (CARTO-450, champ `territory` du pays).
**La lecture choisie par le dev** : une ville suit le duché ou le comté dessiné sous elle quand sa chaîne le saute
(Lorraine, Carinthie, Franconie, Thuringe, Frise, Romagne : titres créés, tenus par le duc ou par Henri IV). Les clercs
hors des chaînes, sauf Cologne, Trèves et Mayence (dessinés sur la carte comme archevêchés, à retoucher par lui).
**Les 101 villes de l'Empire de l'Ouest** (fiches 1654–1754, Bosker-Buringh ≥ 2 000 hab. en 1100, attestées avant 1105) :
validées par lui, toutes bien placées dans leur duché. Leur détenteur vient du duché dessiné, pas d'une source.
**Sa décision, 16/11 ~22:00 (par le codeur)** : l'Allemagne de l'Ouest jusqu'à au moins 200 points — les villes de plus de
20 000 habitants attestées avant 1105, les sièges épiscopaux et grandes abbayes, **les forteresses** ; vivier
`files/resources/historien/1100/regions/germany-west-1100-research/`. Reste : la passe des sièges, abbayes et forteresses ; 8 villes sans QID sûr
(Quedlinburg, Courtrai, Nivelles, Tirlemont, Saint-Trond, Tiel, Zutphen, Kempten) ; Lübeck, Brandebourg, Burg (terres
slaves sans pays). **Carcassonne tranché par les sources** : vicomté souveraine (titre 251), Albi et Castres sous
Toulouse (titre 393).

### ▶ ON REPREND ICI — 16/11, 16:24 : tout reprendre depuis le début

**D'abord, lire ce qu'il a changé à la main** (16/11, 16:25) : **Mons et le duché de Basse-Lorraine**, qu'il crée lui-même
dans la base — rien d'autre. Ne pas écraser ses fiches : chercher le territoire et le titre qu'il a créés avant tout geste.

**Sa demande** : reprendre toutes les chaînes de 1100 depuis le début, région par région (la Lotharingie d'abord), avec
**son critère** : le suzerain est **celui qui gouverne au-dessus** — un hommage, une génuflexion, un tribut, la prière du
vendredi, une dignité ne font pas un suzerain ; un clerc n'entre que là où il gouverne la terre. Seul **son texte**
fait foi (`files/plans/contribution/vassals/saisie-et-exploitation-des-chaines-de-vassalité.md`, en tête), jamais le
tableau du débat dessous. Entrer les niveaux manquants (les duchés : la Haute-Lorraine porte un nom tronqué, « Duchy of »,
territoire 270), corriger les maillons, trancher et finir dans la base. **Contrôle** : les planches **politiques** de
Shepherd sur Commons (`File:Europe mediterranean 1097.jpg` ; « Germany and Italy 919–1125 » à chercher) — Shepherd
sépare la carte religieuse de la politique ; le PDF de Google est illisible. Vérification de toute la base :
`files/resources/historien/1100/chaines/chains-1100-verify/verify.py` (lecture seule).

**Ce qui est en cours** :

- **Les citations copiées du code wiki** (« [[…|…]] », « {{s-|XI|e}} ») : **bloquant, pour maintenant** (sa décision) —
  une citation est la phrase lue sur la page. 1 546 lignes. `files/resources/historien/1100/chaines/chains-1100-verify/render_quotes.py` produit
  `rendered.json` (la phrase de la page, vérifiée dessus ; à 650/1 546 au départ, 615 retrouvées) ; à finir, puis la
  liste vérifiée au **codeur, qui l'applique d'un coup** sur une copie de sa base ; les « not-found » se reprennent à la main.
  Wikipédia et Wikidata refusent plus d'une demande par seconde (429).
- **Les souverains cochés au critère** : comtés catalans, Apulie, Pologne, Rascie, Dioclée, Venise, Écosse, taïfas
  tributaires, Zirides, Médine, Jérusalem, Antioche ; Champagne, Rethel, Amiens, Corbeil, Montlhéry sous le roi. À revoir
  dans la reprise comme le reste.
- **CMS-454** (supprimer moi-même titres et maillons) : codé par le codeur, puis la case « delete » sur ma clé et son CMS
  relancé ; d'ici là, **jamais de suppression**. Alors : les maillons 103 (Soissons → évêque), 221 et 165 (Godefroy,
  Bohémond → patriarche).
- **Une mise à jour groupée** qui touche les deux bouts d'un maillon le réécrit deux fois (Payload, en parallèle) : un par un.

**Ensuite** : 26 QID de territoires désignent une entité d'une autre époque (diocèses modernes, principautés plus tardives —
`badqid` à refaire par script, Wikidata P571/P576) : les retirer (le numéro du CMS sert d'identifiant) ou trouver le bon ;
les noms de diocèses modernes (Modène-Nonantola, Plaisance-Bobbio…) au nom de 1100 ; 7 maillons et 4 maisons sans source.
**Sa décision attendue** : l'ancien champ texte du détenteur (holderName/holderQid) tiré du titre, proposition du codeur.

### ▶ 16/11, 11:45 : les chaînes de 1100 presque toutes fermées

**Fait** (détail : `completed.md`) : 1 529 villes de 1100 sur 1 622 ont une chaîne fermée jusqu'à un souverain. Ses
règles, toutes dans le tableau de `../files/plans/contribution/vassals/vassal-chain.md` : pas de diocèse dans une chaîne, pas de
comte sous un évêque, les rois sous l'Empire (Italie 359, Arles 356, Germanie 360), la chaîne complète, **une année sans
mois = le 1ᵉʳ janvier**. Travail : `files/resources/historien/1100/chaines/chains-1100-review/` (rapports par lot, sources, scripts ;
`work-dupes.sh` = la requête des doublons, à relancer après chaque passe).

**Reste, dans l'ordre** :

1. **Quand le codeur aura les deux types** (« Diocèse », « Seigneurie ecclésiastique ») : retyper les 117 territoires
   d'après `classement-religieux.md` (72 seigneuries, 40 diocèses, 5 sans réponse) — et les 6 créés depuis (345, 348,
   351, 353, 354 : seigneuries).
2. **32 villes à chaîne ouverte** : leur titre n'a pas de suzerain trouvé après deux recherches (Längwitzgau, Tortosa,
   Luni, Bologne, Beichlingen, Foix, Comminges, Molina, Ariano, Grandpré, Mottola, Dießen, Wettin, Médine, Inalides…) —
   une troisième recherche, autres bibliothèques (BnF, Gallica, MGH), ou les holders faux d'abord (`holders-to-fix.md`).
3. **61 villes sans titre** : rivaux (Cambrai, Côme, Concordia, Chalon, Sorrente, Sarno, Labourd), lieux sans seigneur
   nommé (Lomello, Sondrio, Carmagnola, Bizerte, Béja, Azov, Acerra, Gênes, Bâgé, Novi Ligure, Treviglio, Verbania, Massa,
   Trieste, Termonde, Rehehausen, Vaucouleurs, Molfetta, Terlizzi, Poreč, Plötzkau, Domersleben…), Toropets.
4. **Détenteurs faux** (`holders-to-fix.md`) : Verceil, Vérone, Ceneda (un évêque de 1152), Albenga, Sienne, Gubbio,
   Valence (Henri), le palatin de Saxe (Sommerschenburg), Wettin, les Cadolingi (Ugolino).

**À lui, sans urgence** : supprimer les titres que plus rien ne cite (24, 43, 45, 61, 99, 137, 327, 328) et le territoire
308 ; les doublons Saint-Siège 176 / États pontificaux 1, Adria 222 / 60, Passau 220 / 94 ; les Zirides gardent un maillon
« nominal » vers le calife quand Almoravides, Seldjoukides, Hammadides sont souverains — à harmoniser.

**Ma règle à moi, apprise le 16/11** : finir dans la base, ne pas rendre de comptes rendus en fichiers ni de listes de
questions ; trancher d'après les sources, dire en une ligne ce que j'ai tranché.

### ▶ 15/11 : la nuit des chaînes de vassalité (compte rendu : `files/plans/sources/1100/compte-rendu-nuit-2026-11-15.md`)

**À la reprise, d'abord** (sa demande, 15/11) : **confronter nos deux modèles de déclaration de la chaîne** (CMS-422). Le
mien : des _entités_ (seigneuries, charges ; QID, type, souveraine), des _tenures_ (qui tient l'entité, de quand à quand),
des _liens_ (telle entité relève de telle autre, avec lignes ; une divergence = un second lien) ; la certitude calculée,
jamais tapée ; la fiche pointe vers une entité. Dette : cette nuit les détenteurs sont tantôt des personnes, tantôt des
entités — une passe de normalisation par script une fois le modèle choisi.

**Ses décisions en attente** : le périmètre (viviers prêts : **France 15 393, Allemagne de l'Ouest 7 140** candidats ≤ 1105 —
`files/resources/{france,germany-west}-1100-research/` ; faits : les villes françaises ≥ 20 000 hab. des provinces ; restent
fr-08…14, les banlieues d'Île-de-France, mises de côté) ; la date de la carte — **réglée** : une année entière (sa décision du 30/10, `dateOverlap.ts`), un changement dans l'année donne les deux détenteurs dans l'ordre ; Lodi (la ville
moderne, pas Lodi Vecchio) ; les seigneurs sans élément Wikidata ; la liste d'attente
`files/resources/historien/1100/chaines/belonging-1100-research/pending-owner-sheets.md` (~50 fiches, la source orpheline 1595).

**Régions restantes de son plan** (`files/plans/sources/1100/night-plan-2026-11-15.md`) : les îles Britanniques, la Serbie et
l'Ukraine (seconde passe), la Turquie, le Levant, l'Irak, le Caucase.

**Les outils de la nuit** (`files/resources/historien/1100/chaines/belonging-1100-research/`) : `REGION-belonging.md`, `REGION-links.md`,
`REGION-sheets.md`, `france-1100-research/REGION-france.md` (les notes données aux agents) ; `FIX-sheets.md` (corriger une
fiche existante) et `ENTER-towns.md` (saisir une ville nouvelle) ; `work/snapshot.py` (photo de la base avant une saisie),
`work/check-fix.py --any <ids>` (aucune citation changée, une ligne au QID du détenteur, pas de « par le district » sur la
fiche), `work/register.py` (régénère `vassalage.md`). **La chaîne** : un lot de recherche (`source-researcher`, ≤ 35 tours),
puis sa saisie (general-purpose, Sonnet) pendant la recherche du suivant, puis mes contrôles par script.

### ▶ ON REPREND ICI — 14/11 : la Pologne faite, l'est de l'Allemagne en cours, un agent à la fois

**La méthode du 14/11** (validée par l'usage, sur son mot « un agent à la fois ») : un lot de recherche
(`source-researcher`), puis sa saisie confiée à un agent de saisie (general-purpose, consignes de `/enter-in-cms`), puis
ma vérification par script (citations dans leur texte, aucune source orpheline, une ligne au QID du détenteur), puis le
codeur en lecture seule. Environ 130–150 k jetons la recherche, autant la saisie. **Sa règle du 14/11** : le détenteur
d'une fiche est le seigneur le plus proche que les sources prouvent (écrite dans `/enter-in-cms`). **Jamais** une ligne
de détenteur pour une preuve d'existence (CMS-442 attend).

**Pologne, fini** : 16 villes saisies (Wrocław, Sandomierz, Kruszwica, Bardo, Kamieniec, Czerwień, Giecz, Głogów,
Kołobrzeg, Międzyrzecz, Nakło, Niemcza, Przemyśl, Santok, Wolin, Łęczyca). Les villages ne rendent rien (0 sur 12) : ce
sont les châtellenies qui rendent. **En attente de sa décision, l'archéologie seule** (question posée plusieurs fois,
sans réponse) : Bytom, Czersk, Kalisz, Kamień, Legnica, Ląd, Opole, Płońsk, Radom, Szczecin, Wizna, Wiślica, Wojnicz,
Wyszogród, Włocławek ; aussi Krosno et Lubusz (détenteur non daté). Travail : `files/resources/historien/1100/regions/central-europe-1100-research/`.

**▶ À FAIRE EN PREMIER (le dev, 14/11 au soir) — chaque lieu doit avoir une appartenance.** Ma dérive du 14/11 : les lieux
qui existaient en 1100 mais dont le rapport disait « aucun seigneur sous l'Empire » ont été laissés hors de la base (et 27 fiches
vides supprimées par lui), au lieu de remonter **au vassal du district** avec une ligne qui le prouve (règle écrite dans
`enter-in-cms`, « Every place has a belonging »). **Rattrapage** : reprendre tous ces lieux — dans les rapports
`files/resources/historien/1100/regions/germany-east-1100-research/reports/de-*.json` et `central-europe-1100-research/reports/{pl,plc,cz,czc,at}-*.json`,
les `towns` avec `existed1100 == "existed"` et sans fiche dans la base (par QID) — les 27 de la liste de
`files/plans/sources/1100/germany-east.md`, ceux de de-11 à de-13, Oedt, Assling, Tristach, Leisach, Göming (hameau), Mělník,
Stará Boleslav, Netolice, Litomyšl, Břeclav, Tetín… ; pour chacun, le vassal du district en 1100 et sa source. Puis l'Angleterre
(feu vert du dev : bourgs du Domesday, chefs-lieux de comté, **châteaux et abbayes comme lieux**, avec leur raison d'importance),
et rattraper la raison « forteresse » (CMS-431) sur les châteaux déjà saisis (Vyšehrad, Kłodzko, Dřevíč, Eckartsburg…).

**Est de l'Allemagne, fini (14/11)** : 13 lots, 125 lieux (fiches 1052–1176) ; le raisonnement, les écarts avec sa
carte, les lieux sans seigneur prouvé ; les 27 fiches vides supprimées par lui le 14/11 : `files/plans/sources/1100/germany-east.md`.
Saalfeld pour l'Orlagau et Cologne à l'archevêché Q11805 : **signés par lui le 14/11**.
Méthode retenue le 14/11 : agent de recherche sur Opus, saisie sur Sonnet, **en chaîne** (la recherche du lot N+1 pendant la
saisie du lot N), **pas de fiche sans ligne**, une question part en notification et je continue.

**Tchéquie, en cours** : `central-europe-1100-research/`, `REGION-czechia.md`, `work/mklot-cz.mjs <C> Q213 cz-NN <start> 15`
(Autriche : `Q40 at-NN`) ; 181 pistes tchèques avant 1105, 126 autrichiennes. **cz-01** : 2 fiches (Svojšice, Dřevíč ;
1177–1178) ; Přerov en attente (archéologie seule). **cz-02 : 0** — les chartes « 1043–1073 » de Břevnov, Ostrov, Rajhrad,
Opatovice sont des faux du XIIe–XIIIe s. (CDB I n° 378–386). **Pistes tchèques arrêtées** (règle d'arrêt, 14/11). **Puis les châteaux** (`REGION-czechia-castles.md`, lots czc-01–02,
Cosmas 1607/1783 et CDB I) : 12 fiches (1261–1272) — Vyšehrad, Litoměřice, Žatec, Bílina, Starý Plzenec (le Plzeň de 1100),
Hradec Králové, Chrudim, Libice, Olomouc (Svatopluk), Brno et Znojmo (Bořivoj II), Kłodzko. Pour sa carte : **Znojmo et Břeclav
moraves** (carte : Bavière). **Autriche, finie (14/11)** (`REGION-austria.md`, 8 lots, 126 pistes) : 64 fiches (1179–1242). **À lui** : le château de
Pitten (fiche 844, Saint-Empire) au comte Ekbert de Formbach ? ; Aflenz (1185) et Stolzalpe (1227) gardent une ligne « Herzog
Heinrich III. 1090—1122 » (titre de section) — je la retire ou lui ? Un hameau attesté se saisit sous son propre QID (Kröllendorf, Laabach, Tiffen, Maria Feicht, Oberthern). Pour sa carte :
Pfons et Sistrans à Brixen (carte : Bavière), Reisenberg dans la Marche d'Autriche (carte : Hongrie).

**Sa carte de 1100, retouchée par moi le 14/11 à sa demande** (« au plus simple, géométriques », lui repasse) : Normandie,
Hainaut–Cambrésis, Mâcon, Lusace–Nisan, Reims, Erfurt, Marche du Nord ; copie `years/1100.before-claude-2026-11-14` ; détail
dans `.claude/skills/use-cartographer/references/journal.md`. **Non commité.** Reste à lui : Douai, Groitzsch–Wiederau,
l'Orlagau, Lehesten–Coburg, deux angles aigus. `files/resources/1100-retouches.md` à effacer quand il a repassé dessus.
**L'archéologie seule : oui** (14/11) — les 18 saisis (fiches 1243–1260).

**Le rattrapage des QID de détenteur** (14/11) : 63 lignes sur 49 fiches ; restent 306 lignes sans QID sûr (constats,
groupes, noms vagues). Travail : `files/resources/historien/1100/passes/qid-backfill-1113/`.

**Ses tickets du 14/11** : CMS-441 (le lien qui ouvre la page de la source, le passage surligné — en tête d'À faire),
CARTO-435 (accord par le suzerain), CMS-442 (une ligne d'existence, en Idées par le codeur), l'épique DESIGN-432.

### ▶ ON REPREND ICI — 10/11, après la nuit des sept cartes

**Où je travaille** : le worktree `.claude/worktrees/historian`, branche `historian-1109`, **jamais l'arbre de `main`**
(sa préférence, 09/11) — sauf pour lui livrer une carte quand il dit qu'elle est prête. **Le resynchroniser sur `main`**
dès que `main` bouge et à chaque carte finie (`git merge --ff-only main`, ou `git rebase --autostash main` quand un
commit à moi y a été reporté ; mémoire `resync-worktree-with-main`). Mon serveur du Cartographe : port **5180**, lancé
depuis le worktree (`pnpm -C <worktree>/packages/cartographer exec vite --port 5180 --strictPort`).

**Mes commits en attente de fusion** : `7cc7251` (la recette de numérisation) — l'instance principale fusionne mes
commits sur `main` en avance rapide ; vérifier qu'il y est (`git log main`).


## Archivé de next.md le 17/11 à 14:25 (reprise du 17/11 à 00:05)

### ▶ ON REPREND ICI — le 17/11 : il valide, l'historien finit sa nuit, les icônes 3D avec le modèle Fable

Session du codeur fermée le 17/11 à 00:05 (détail dans `completed.md`). **Son usage : 26 % pour 1 jour et 6 heures.**

- **REPO-460 n'est pas poussé** : `67736ea` est dans `main` (le ticket en fin de première ligne de chaque commit, tenu par
  commitlint) — à pousser sur son mot. Tout le reste de la session est sur GitHub (`91208b0`).
- **Demain, dans son ordre** : (1) **il valide des tickets** — à valider : CMS-422 (la chaîne sur la fiche, le toast du
  maillon refusé), CMS-431, CARTO-453, REPO-460 ; (2) **le travail de nuit de l'historien** : les correspondances de cartes,
  les sources des derniers éléments ajoutés dans le Cartographe ; (3) **les icônes 3D avec le modèle Fable**, qu'il me
  donnera (ATLAS-287, ATLAS-288, épique ATLAS-132).
- **En haut d'« À faire »** : ATLAS-448, CMS-454, CMS-441, CMS-455 — et **CMS-459** (les 1 546 citations en code wiki,
  critique), créé ce soir, en bas de la colonne : c'est à lui de le placer ; je le mettrais en tête.
- **En cours** : il en reste trop qui ne bougent plus (CMS-225, ATLAS-134, ATLAS-136…) — à trier avec lui. CMS-279 : il reste
  la garde du seed (une heure), noté sur le ticket. ATLAS-461 : ses ornements en vecteur, j'attends ses premiers fragments
  SVG (le dossier et les noms).
- **1100** : 69 villes en alerte sur 1 622 (`pnpm cities:alerts --map 1100`), dont 18 du Saint-Empire listées ce soir (Vérone,
  Pitten, la Silésie…) ; la carte de `main` porte les retouches non commitées du dev et de l'historien.
- **Ses décisions en attente**, une à la fois : la case « Souverain » qui s'enregistre au clic (pas à « Enregistrer ») ; une
  personne son propre parent (revue QUAL-002) ; une chaîne divergente vérifiée sur sa première lecture souveraine
  (QUAL-003) ; six vassaux à deux suzerains en 1100 (Champagne, Anjou, Bellême, Carcassonne, Naples, Lérida).

**Sur le tableau** : À valider — **CMS-422** (la fiche de ville, les deux types à venir), **CARTO-435**, CMS-431, CMS-433.
En cours — CARTO-445 (attend le design system 0.10.0, `HANDOFF-from-fubaritico-ds.md`). Backlog — **CARTO-450** (Wikidata
d'abord, à défaut le numéro du territoire du CMS — sa règle du 16/11), CMS-451. Haut d'À faire — ATLAS-448, CMS-441.

## Archivé de next.md le 17/11 (reprise du 16/11 à 04:20)

### ▶ ON REPREND ICI — le 16/11 à 04:20, session fermée à sa demande (13:50 → 04:20, avec un /clear à 00:10)

**Ajouté vers 05:30, après la fermeture** (le codeur n'a fait que relire la base de l'historien, rien d'écrit ni de commité) ;
le dev, épuisé et en colère : _« vous vous perdez en cours de route »_. **À la reprise, une chose à la fois, la sienne d'abord.**

- **Sa règle, ~05:40 : le type d'un territoire est indicatif, jamais une règle** — _« c'est la raison d'être de la ville, c'est
  pas sa fonction ; on ne peut pas aller jusqu'à ce niveau de granularité, il faut arrêter »_. Aucun code (verdict, chaîne,
  refus du CMS) ne décide sur le type. **Retiré** : ma proposition du type dans l'export pour reconnaître un roi sous l'Empire.
- **Les règles des chaînes sont dans son document du 16/11 au matin**, seule source :
  `files/plans/contribution/vassals/saisie-et-exploitation-des-chaines-de-vassalité.md` — N-1 sous un souverain, N-2 sous un
  empire sans condition, jamais le premier maillon (ville + tenant) sauf la cité-État, toujours quelque chose à dessiner,
  aucune ville sans titre, le diocèse une raison (« siège épiscopal »), deux rangs du clergé. Codé : `7fbc120`, `e19262c`.
- **Le territoire 42 (Saint-Empire) est typé « royaume »** dans la base, pas « empire » : à corriger par l'historien avant la règle.
- **Huit titres orphelins, vérifiés cités nulle part** (seulement leurs lignes de source) : 24, 43, 45, 61, 99, 137, 327, 328 —
  à lui de les supprimer.
- **Des évêchés sont entrés dans les chaînes cette nuit** (Turin, Naumbourg, Mersebourg, Halberstadt, Novigrad, Lodi, Parme…) :
  ils attendent les deux types ; le classement de l'historien est prêt (`files/resources/historien/1100/chaines/chains-1100-review/classement-religieux.md`).
- **Six vassaux à deux suzerains en 1100** (Champagne, Anjou, Bellême, Carcassonne, Naples, Lérida) : fief annexe ou vrai lien,
  non tranché.

**D'abord, les deux types qu'il a validés à 04:10** (CMS-422) : le type de territoire « Évêché » devient **« Diocèse »**
(circonscription religieuse — **jamais dans une chaîne** : le CMS refuse un diocèse comme suzerain, vassal ou détenteur,
le dit en rouge sous le champ) et **« Seigneurie ecclésiastique »** (le pouvoir temporel d'un évêque, archevêque ou abbé :
Cologne, Liège, Strasbourg, Trente, Laon, Reims, Fulda — politique, dans la chaîne comme un comté ; au-dessus d'un comte
seulement si une source le dit : Hainaut fief de Liège en 1071, **cité de mémoire**). Pas d'« électeur » en 1100 (qualité
datée, pour plus tard). Son principe : _« un diocèse n'a jamais été plus fort qu'un comté »_. Puis le **feu vert à
l'historien**, qui a préparé cette nuit, en recherche seule, le reclassement des 88 évêchés et 29 abbayes et les
corrections des 12 maillons à suzerain religieux (Soissons 103, Paris 95 et 97, Amiens 93…), 46 à vassal religieux, 59
titres religieux détenteurs — dans `files/resources/historien/1100/chaines/chains-1100-review/`.

**Ensuite, le Cartographe ne doit jamais obliger à dessiner** (sa colère de 04:30 : *« pourquoi je dois dessiner un truc
déclaré dans le CMS ? »*, *« on ne peut pas dessiner aussi fin »*) — trois corrections proposées, **sa réponse attendue
(« maintenant ou demain »)** : ~~(1) le niveau vérifié non dessiné → le suivant dessiné~~ — **refusé** (le dev, 16/11 :
_« il y aura toujours quelque chose à dessiner »_ ; codé `455074b`, annulé `55ca4db`) : le rouge reste, le niveau se dessine ;
~~(2) une ville sans titre~~ — **il n'y en aura pas** (faute de source, l'historien en crée un) ; (3) la boîte de la ville dit
d'où vient le détenteur (« Tenue par (CMS) », ou « ancien texte : … » — l'ancien champ « Pays » n'est plus à l'écran du
CMS). **La fenêtre de la ville refaite** — la réponse en couleur en haut, la chaîne en colonne, les sources repliées
(plan montré à 04:40, sa réponse attendue : *« illisible, tout est serré, c'est moche »*).

**Fait cette session, tout dans `main` = `56d06d2`, rien de poussé** (détail dans `completed.md`) : la fiche de ville
refaite — champ de Payload (✎ ✕ +) pour « Tenue par » et les sources ; la chaîne en **blocs répétitifs**, les mêmes pour
saisir et modifier, tout part à « Enregistrer », toujours cliquable, ce qui manque dit en rouge ; source facultative ;
case « Souverain » (migration `sovereign`, il a relancé son CMS) ; père et mère dans « Personnes » ; CARTO-435 corrigé
(jaune, couleur du pays, plus d'ardoise) et la règle des niveaux.

**Tranché par lui le 16/11** : une année sans mois = le 1ᵉʳ janvier (47 fiches rattachées par l'historien).
**Ses décisions en attente**, une à la fois : la case « Souverain » s'enregistre encore au clic (pas à
« Enregistrer ») ; une personne son propre parent, un parent supprimé qui se vide chez ses enfants (revue QUAL-002) ;
une chaîne divergente n'est vérifiée par niveau que sur sa première lecture souveraine (revue QUAL-003).

**À savoir** : la revue à plusieurs agents n'a pas tourné sur `6f910fd` ni `56d06d2` (à faire avant de pousser) ;
l'outil MCP `updateTitles` ne décrit pas le champ `sovereign` (l'historien l'écrit quand même) ; trois fiches orphelines
(titre 137, territoire 308, titres 327, 328, et le titre 61) — il refuse de les supprimer, elles restent.

**L'historien** (16/11, 11:45) : 1 529 villes de 1100 sur 1 622 ont une chaîne fermée jusqu'au souverain ; 32 ouvertes, 61
sans titre ; les 117 territoires religieux classés pour tes deux types (`files/resources/historien/1100/chaines/chains-1100-review/classement-religieux.md`).
Ses règles de la nuit dans `vassal-chain.md` (dont **une année sans mois = le 1ᵉʳ janvier**). Son point de reprise : `next-historian.md`.



## Archivé de next-historian.md le 16/11 (reprises du 15–16/11)

## ▶ ON REPREND ICI — 15/11 au soir : la périphérie saisie, le registre « Personnes » rempli

**Son but, ses mots (15/11)** : *« des villes, le plus de villes possibles, les attacher à une date, les attacher à une
vassalité »*. **Fait ce soir** : 151 villes de la périphérie (fiches 1502–1652, sources 1621–1696) — Afrique du Nord,
Espagne-Portugal, Rus', Crimée-Alanie-Volga, Biélorussie, Scandinavie ; la Finlande n'a rien donné (aucun détenteur).
Travail : `files/resources/historien/1100/regions/periphery-1100-research/` (notes `REGION-*.md`, consigne `ENTER.md`, contrôle
`work/check-entry.py`, les atlas en texte `sources/atlases/`, l'atlas des Vikings lu par la reconnaissance de macOS).
**« Personnes »** : 110 maisons, 186 personnes (`files/resources/historien/1100/chaines/people-1100/`, à revoir : `review.md`) ; **à lui** :
supprimer les fiches 172 (doublon d'Humbert II, ma faute) et 178. **CMS-422** : étapes 1 et 2 du codeur faites
(territoires, titres, maillons) ; reste à moi l'étape 3 — les détenteurs des ~270 entités (Wikidata n'en donne que 30 :
recherche à faire), puis les maillons de `vassalage.md`. **Le serveur de requêtes de Wikidata** était en panne le 15/11
(une requête par minute) : les viviers larges attendent son retour. Sonnet ne fait que la saisie, la recherche reste
sur Opus (sa question du 15/11). ## ▶ ON REPREND ICI — 16/11 : la chaîne de 1100 dans le CMS

**Ce qui l'attend, à lui** (une question à la fois) : **Riazan** sur sa carte — la principauté de Riazan (Q269109) ou
Mourom-Riazan (Q549817), comme le disent les sources pour 1100 ; **la couleur des villes** dans le Cartographe — la
chaîne dans l'export et CARTO-435 sont au codeur : le lui demander ? ; **ses suppressions dans le CMS** : les titres
341, 242, 332 (doublons, plus rien ne les cite), les maillons 57, 63, 64 (sans témoin), puis la source 1954 (notre
registre, jamais une source). Passau est une histoire divisée (Ulrich grégorien / Thiemo l'impérial) : deux titres à
saisir, pas une erreur. **Ma règle de saisie** est dans `/enter-in-cms` (titres et maillons en série, un par personne,
territoire et années ; la famille comme `house` ; jamais `vassalage.md` comme source).

**Seconde vague, saisie (15/11, nuit)** : 113 titres de plus (241–353 ; titres des détenteurs qui n'en avaient pas,
`titles/reports/pt-*.json`, `assemble_pt.py`), holderTitle sur **1 291 fiches sur 1 621**, **119 maillons** (69–119 :
`assemble_links.py` → `entry-links-2.json`). **Reste** : ~330 fiches sans titre (abbayes et sièges sans titulaire connu,
détenteurs à plusieurs titres, familles), les 62 maillons de `links-review-2.md`, Passau en histoire divisée, Brno
(apanage), Empoli, Bolzano, Mansfeld, les 104 fiches sans ligne au détenteur ; au dev : supprimer les maillons 57, 63,
64 puis la source 1954 ; arbitrer Riazan (Q269109 sur sa carte, Mourom-Riazan Q549817 dans les sources) ; le code de la
couleur des villes (la chaîne dans l'export + CARTO-435) est au codeur.
**CMS-422 étape 3, première vague (15/11, nuit)** : 229 territoires (1–229), 130 personnes (315–444), 256 sources (1695–1950),
**240 titres** (1–240, 509 lignes), et **holderTitle sur 1 050 fiches** — tout contrôlé, le codeur a relu A–C. **Reste** :
holderTitle pour 126 fiches (détenteur à plusieurs titres : choisir celui sous lequel est la ville), 57 (entité qui
change de main dans l'année), 223 (personne sans titre : surtout la périphérie — créer son titre), 165 (sans titre ou
hors registre) ; 13 titres dont le témoin n'est que le registre (recherche) ; **les maillons** (vassal-links) de
`vassalage.md` ; 104 anciennes fiches sans ligne au détenteur (`titles/no-holder-line-sheets.txt`) ; au dev : supprimer
les personnes 398, 399, 407, 408, 413, 415, 432. Détail : `titles/entry-review.md`.
**Avant (15/11 au soir) — la recherche** : `files/resources/historien/1100/chaines/people-1100/titles/` — `from-base.json` (99
entités résolues depuis la base) et `reports/ti-01…13.json` (137 détenteurs nommés) ; ~230 des 273 entités ont leur
personne de 1100, 143 personnes avec QID, ~60 sans élément. **L'assembleur existe** (`titles/assemble.py` →
`entry-titles.json` + `entry-review.md`, premier passage : 233 territoires dont 29 sans nature, 121 personnes à ajouter
dont 74 sans QID, 237 titres, 83 cas mis de côté). **Avant toute saisie, trois reprises** : fondre les sources (300
« à créer » = un même ouvrage sous plusieurs libellés, beaucoup déjà dans la base — chercher par titre et url
d'abord) ; retrouver l'ouvrage des 18 lignes « registre seul » ; donner une nature aux 29 territoires (et lire la
nature sur le libellé de l'entité, pas sur celui de la ligne — Q12544 lu « Alexis Ier »). **Rien de saisi pour les
titres.** **Depuis da484d3 (15/11 au soir)** la fiche a `holderTitle` (l'id du titre, premier maillon) — après la
relance de son CMS et `/mcp` : chaque fiche reçoit son `holderTitle` une fois les titres saisis ; `holderName`/`holderQid`
restent remplis jusqu'à la fin de la reprise ; jamais de saisie pendant qu'il relance. Puis → territoires, personnes manquantes, titres, puis maillons de `vassalage.md` ; corriger en route les
erreurs listées dans `people-1100/review.md` (événement/ville/famille comme détenteur, évêché pris pour l'évêque,
Desmond, Thuringie, Nitra, Rupert de Bamberg). **Le registre de sa carte de 1100** donnait à la Norvège Q202266 (Marguerite Iʳᵉ de
Danemark) : à remplacer par Q2196956 — **demandé au codeur le 15/11 au soir, sur son « vas-y »** (il avait d'abord dit
d'attendre la fin des recherches) — détail dans `files/resources/historien/1100/chaines/people-1100/review.md`.


## Moved out of next.md on 2026-11-15 (end of session, the file past 200 lines) — verbatim

**L'épique des villes, CARTO-363** : tout ce qui était dans À faire est fait et validé (367 à 371, 382, 384 à 391) ; CMS-391
montre dans l'atlas les seules villes cochées. **Ouverts, à sa décision** : une ville choisie puis écartée par un filtre
reste choisie (revue QUAL-004 de CARTO-390) ; CARTO-387, la boîte de la ville en panneau flottant. **Puis son plan** :
reprendre la retouche des frontières dans le Cartographe.

**Ouvert par décision, à lui de trancher un jour** : les icônes animées (épées qui se balancent, trébuchet) ignorent
« réduire les animations » du système — un constat de la revue du 27/10, ATLAS-300 dans Idées.

**Dettes, à savoir** : les scénarios des hachures et des paliers du 09/11 pas écrits (`/scenarii-to-code` §7) ; la bande des
souverains absente du Cartographe (essai atlas seul) ; CARTO-365 (les rayures cuites côté Cartographe) ; le PNG du README
(`.github/brand-mark.png`) ne se régénère pas seul — à refaire si la marque change (dessiné par Core Graphics depuis
`brandMarkSvg(64)`).

## Moved out of next.md on 2026-11-11 (size), verbatim

**Les numéros des ports fixes** (REPO-383 ; ma proposition : l'atlas 5173, le Cartographe 5174).

**L'interface de l'atlas — l'épique ATLAS-329** : la maquette de Claude Design (v2, son contenu inventé, ne pas le juger)
vit dans `files/resources/claude-design/`, une seule version. Je reprends son travail en jetons et styles dans
`fubaritico-ds` ; lui dessine dans Illustrator ornements et cartouches. **Prochaine étape** : la découper en tickets, avec
lui. Ornements par époque : `files/plans/atlas/ornament-by-era.md`.

**Le gestionnaire de sources** (demandé le 30/10 : des sources pour toute saisie) : CMS-332, `files/plans/contribution/source-manager.md` — tout se construit tel qu'écrit, par
moi, boîte mail comprise, chaque mail sur son clic, et piloté à la voix par le plugin MCP de Payload.

**Les villes, où on en est** (ATLAS-295, en cours) : **113 villes de 1100** dans sa base et dans le fichier de l'atlas ; dessinées
par paliers de détail (`files/plans/atlas/detail-levels.md`, dix décisions), noms selon la distance à la caméra, un point de capitale
sur un nom de pays cède (ATLAS-323). **En attente, à lui de trancher un jour** : les sièges que ni Wikidata ni la carte de la Rus'
ne datent (Roskilde, Nidaros) ; les villes qu'aucune des trois sources n'atteste (la Géorgie — Koutaïssi, Tbilissi —, Uppsala,
Sigtuna, Ispahan) — une source de plus, ou Wikidata seul, jamais inventées.
**L'incertitude** : n'en parler que quand un algorithme existe.

## Moved from next.md on 2026-11-05 (to keep it under 200 lines), verbatim

**Des fautes de frappe dans ses données du CMS** : « pelrinage » dans « Raisons d'importance » (« évêché » corrigé le 31/10) ; le type d'événement « Polithique - Accession au trone » — à lui de les corriger.

**Pour le design system** : son menu déroulant, ouvert vers le haut, cache le champ au-dessus ; il ne peut pas relier un texte
d'aide au menu — deux demandes à transmettre à son Claude.

## Moved from next.md on 2026-11-03 (evening)

**Les domaines** : commandés et branchés le 02/11 (`.org` principal, `.com` `.eu` `.net` `.fr`), DNS chez OVH, page d'attente
sur le site Netlify `europe-historical-atlas-soon` (la page : `~/Desktop/europe-historical-atlas-soon/`). **Le certificat
ne couvre que `.org` et `www.org`, par ma faute** (j'ai fait retirer un domaine qui marchait) : le message au support de Netlify
lui a été donné ; ne plus cliquer « Renew » (5 par semaine). Boîtes Zimbra `contact@` et `demandes@` à créer.

**À regarder dans une prochaine session** : le Claude du design system modifie sa skill Trello pour que les chantiers
deviennent des **épiques** avec des tickets enfants (un système de parents) — à reprendre ici quand il le dira.

**Décidé et noté, rien à faire maintenant** : les feature flags attendent un vrai besoin, surtout dans l'atlas, décrits
d'abord en scénarios (CARTO-268) ; les Khazars sont deux entités, sans phases (une date vague = `circa` à marge large).

## Moved from next.md on 2026-11-03 (end of session)

**L'audit des instructions du 29/10** (`files/prompt-audit-2026-10-29.md`, non versionné) remplace celui du 27/10 : ses
parties A et B sont appliquées. Restent, sans urgence : les skills chargées dans tous ses projets (partie D — `supabase` se
déclenche ici sur « migrations », « React », « audit » : la désinstaller au niveau global ?) et les points de la partie C,
dont ses décisions — l'anglais des fichiers de session, `format:check` dans le contrôle local, la « phase de recherche »,
la marche d'une planche « référence », l'accessibilité de l'admin du CMS. **Une seule question à la fois, et seulement s'il
y a vraiment à trancher.**

**Sa copie de base** du 27/10 avant le seed : `packages/cms/cms-backup-2026-10-27-2300.db` (ignorée par git) — à lui
de la supprimer.

**Où parlent les messages du Cartographe** (24/10) : la barre d'état est **à l'outil** ; l'année sur le disque parle en
**toasts** (en bas au centre) et en **modale d'alarme** (`persistence/notice.ts`). Le hand-off du design system arrive à
la **racine de ce dépôt** (`HANDOFF-from-fubaritico-ds.md`) : le lire avant de brancher une version.

## next.md on 2026-11-02, 5 a.m. — the top blocks of the night, replaced by the two-instance resume point

> Moved verbatim at end-session.

## ▶ ON REPREND ICI — 02/11, 4 h : de vraies cartes, et la vitesse

**Le tournant de la nuit.** Il a vu les concurrents (YearMaps, Borders of Time, HistorIQly, Geographic History… ; la liste et
leurs données : mémoire `cliopatria-is-cc-by`) et a failli tout arrêter : *« notre projet ne peut être rattrapé que par la
qualité et la précision, sinon c'est un jouet »* — et *« ce n'est pas une démo, ce sera publié, j'ai dépensé de l'argent »*.
Ce qui l'a retenu : sur la carte Cliopatria importée, **la pose des villes et le calcul des noms marchent bien**.

**Sa décision** : on arrête l'interface de l'atlas (ATLAS-329, s11 → s15 écrits, la suite attend) ; **deux chantiers**, dans
l'ordre du tableau, en tête d'À faire :
1. **la vitesse** — ATLAS-333 : *« passer d'une année à l'autre en deux secondes »*, mesuré sur deux années aussi fines que la
   1100 (Cliopatria aux côtes calées), pas sur des côtes grossières qui tromperaient la mesure ;
2. **de vraies cartes, dans le Cartographe** — CARTO-334 (l'import Cliopatria, côtes calées sur le masque), CMS-335 (« tenue
   par », proposé par Wikidata), CARTO-193 (le panneau Villes, les villes-témoins en rouge si du mauvais côté), CARTO-336 (les
   panneaux repliables), CORE-337 (l'algorithme de vote : les cartes et les villes votent, net au-dessus de 75 %, hachuré
   dessous ; d'abord la Catalogne de 1100).

**Pourquoi trancher par vote** : il ne sait pas trancher quand deux ou trois sources diffèrent (*« la Catalogne, c'est tout
le temps différent »*) ; la méthode tranche une fois, la machine l'applique à chaque année, il n'arbitre qu'une liste courte.

**L'étude Cliopatria** : `files/spikes/cliopatria-import/` (`resolve.py` puis `convert.ts`, la fiche et ses mesures,
`dependencies.md` : 344 dépendances). Sa règle (*« le plus récent l'emporte »*, trouvée en comparant avec YearMaps) a supprimé
tout chevauchement. Cliopatria est dans `opensrc/` ; `shapely` dans un venv du dossier de travail (à recréer).

**Fait cette nuit, non commité, à tester par lui** : **« Open… »** dans le Cartographe — la liste des années enregistrées
(1100, 1200), le Cartographe se recharge sur l'année choisie (`?year=`), la page gardée d'abord ; revue faite, une haute
corrigée (un geste pendant la sauvegarde), gate du Cartographe verte (2 301 tests). Les deux cartes Cliopatria sont dans
`years/1100/` et `years/1200/`, côtes de Natural Earth (57 229 et 58 856 points) ; sa 1100 d'avant dans
`years/1100.dev-2026-11-01/`. **Ce qui compte pour lui : Open, Save, Save as** — *« les snapshots, j'en ai plus rien à
faire »* ; **Save as… demain**. Il nettoie les côtes seulement, jamais les frontières (l'algorithme des villes s'en
chargera si le test de vitesse tient).

**Un signal de vitesse, mauvais** : le test de l'atlas qui lit la 1100 publiée passe de quelques secondes à **2 minutes**
avec la 1100 Cliopatria (côtes Natural Earth, centaines d'îles) — à mesurer en premier dans ATLAS-333. Tant que cette 1100 est
sur le disque, le crochet de commit (tests) bloque tout commit : bon garde-fou, mais il faudra adapter ce test (il attend des
tribus que Cliopatria n'a pas).

⚠️ **`years/1100/` sur le disque contient l'import Cliopatria** (il l'a enregistré pour le voir) : **ne rien commiter de
`years/`** ; le remettre par `git restore packages/atlas/public/years/1100/` quand il le dit — sa copie est aussi sur son
bureau (`~/Desktop/europe-historical-atlas-1100-backup-2026-11-02/`). Il redoute que sa 1100 reprenne trop d'Euratlas
(CARTO-237).

## En vol, 01/11 au soir — rien de commité encore

- **L'audit des instructions** (`files/prompt-audit-2026-11-01.md`) : **fini**, retour par retour avec lui. Gardés par lui :
  l'agent d'accessibilité tel quel (pas de contradiction, selon lui), les exemples Python/Rust d'`/opensrc`, et
  **`/zustand-react-pattern` intact** (l'atlas aura peut-être Zustand). Créés en chemin : `/repo-version-manager`
  (contrôle mensuel des versions), REPO-330, ATLAS-331, CMS-332.
- **Les domaines** : commandés chez OVHcloud le 01/11 (n° 262643965, `.org` `.com` `.eu` `.net` `.fr`, 40,52 € TTC), « en
  cours de validation ». **Fait le soir même** : la page « en construction » (le logo de l'écran de chargement, « Atlas en
  construction », `contact@europe-historical-atlas.org` ; `~/Desktop/europe-historical-atlas-soon/`, hors du dépôt), déposée
  sur un second site Netlify **`europe-historical-atlas-soon`**, le `.org` en domaine principal, les quatre autres en alias ;
  l'atlas reste sur `europe-historical-atlas.netlify.app`. **Après la validation d'OVH** : dans la zone DNS de chaque domaine,
  un A `@` → `75.2.60.5` et un CNAME `www` → `europe-historical-atlas-soon.netlify.app` (DNS gardé chez OVH pour le
  courrier) ; les boîtes Zimbra `contact@` et `demandes@`. **Le DNS est fait (02/11, nuit)** sur les cinq zones. **Le certificat
  est cassé, par ma faute** : il ne couvre que `europe-historical-atlas.org` et son `www` ; les huit autres adresses
  (`.com` `.eu` `.net` `.fr`, avec et sans `www`) donnent une erreur HTTPS depuis que je lui ai fait retirer et rajouter un
  domaine qui marchait. « Renew certificate » ne les ajoute pas ; le message au forum de Netlify lui a été donné
  (réinitialiser l'état SSL du projet). Seule l'adresse `.org` est à donner en attendant. Le jour de l'ouverture : les domaines passent du site d'attente à celui de l'atlas, rien à changer chez OVH.
- **ATLAS-329, l'interface en scénarios** : il sépare **l'interface à plat** (boutons et fenêtres par-dessus la carte, le
  design system, pas de 3D) de **ce qui se passe dans la carte** (clic sur un pays, un événement, le focus) ; on écrit la
  première d'abord. Écrits le 02/11 : `s11` le bouton de langue (un bouton qui se déplie, chaque langue écrite dans sa
  langue), `s12` le bouton d'aide (chaque geste avec sa touche ; un diaporama ouvert seul à la première visite), `s13` le
  cadran de navigation (neuf touches au-dessus de la barre en bas à droite, deux coins contextuels), `s14` la capture
  (encadrée comme la feuille, un cartouche en bas à gauche avec l'année et les crédits), `s15` le siècle (« ‹ XIᵉ siècle › »
  en haut, une liste de vingt, **pas de frise** : *« calmos »*) ; trous A-15 → A-21 (A-15, A-16, A-18 tranchés). **Il a des défauts de navigation à me remonter.** Suite : les autres boutons de l'interface à plat.
- **Le gestionnaire de sources** : CMS-332 (Backlog), `files/plans/contribution/source-manager.md`. Il **fait confiance à
  Commons** ; chaque mail part sur son clic.
- **La Rus' de 1100** : la ligne d'ATLAS-152 dit « RÉFÉRENCE · géométrie redessinée », or ses tracés ont été reportés à la
  main (un calque, gardé sous la confiance à Commons) — **à corriger**. Mourom-Riazan en 1100 : vassal de Tchernigov ? à lui.

## ▶ ON REPREND ICI — l'interface au-dessus de la carte, en scénarios pour Claude Design (ATLAS-329, en tête d'À faire)

**01/11, fin à 3 h 06.** Les scénarios de la carte sont écrits (ATLAS-324, Fait) : `files/plans/atlas/scenarii/`, dix scénarios et
quatorze trous, commit `5202b43` **non poussé** — à pousser quand il le dira. Il a fixé la suite :

1. **La liste des fonctions de l'interface** — celles déjà promises sont dans `files/plans/atlas/interface-scenarios.md` (siècle,
   clic sur un pays, panneau d'un événement, bouton du focus, focus pays, boutons, langue, provenance, le pourquoi d'une
   incertitude) ; **la lui présenter, il choisit**, une question à la fois.
2. **Un scénario par fonction**, à la suite de s10 (`s11`…), du côté du lecteur, sans inventer de commande ; les trous dans `s99` (A-NN).
3. **L'ambiance** : ses captures de l'atlas, de vieilles cartes, d'autres captures — **jamais commitées sous droits**, dans
   `files/resources/` (ignoré) ; une carte du domaine public peut entrer, avec sa source.
4. **Ensuite, retour au code** (*« il y a encore plein de choses qui nous attendent »*) — en tête : ATLAS-326 (le défilement par les
   bords), puis la couronne ; ATLAS-327 et 328 en bas d'À faire.

**Ses citations, dans un fichier neuf, en anglais** (01/11, mémoire notée) ; les textes à l'écran et les tickets restent en français.
**À lui proposer d'abord** : taper `/doctor prompt-audit` (la skill `/scenarii-to-code` a changé le 01/11).


## The whole of next.md as it stood on 2026-10-17, before the task list moved to Trello

> Moved verbatim when the board became the list of tasks (`files/plans/trello/board-feeding.md`, step 6).
> Every task it names is a card; the cards cite this archive when they need its context.

> Loaded at session start (CLAUDE.md `### Next` → `@next.md`).
> **The plan of record is `files/plans/plan.md`.** This file is the short pointer to it.

### Where we are

**2831 tests** (756 `core` · 787 atlas · 1206 Cartographe · 82 plugin `eslint-plugin-eha`, 12/10 au soir), gate verte sur cinq contrôles (`lint`,
`type-check`, `test`, `build`, `format:check`). Worker à **13 490 o**, toujours sans three.js — et depuis
le 07/10 le Cartographe émet **le même chunk, au même hash**, le fond étant cuit par le même port.

`git log origin/main..main` dit ce qui attend un push — **mais il lit la référence de suivi locale, qui
peut être périmée.** Le 08/10 elle annonçait neuf commits en attente qui étaient déjà en ligne depuis la
veille ; un `git push` les a rafraîchis sans rien envoyer. Pour la vraie réponse :
`git ls-remote origin main`. Le dépôt est **en ligne et déployé** :

|       |                                                                             |
| ----- | --------------------------------------------------------------------------- |
| dépôt | `fubaritico/europe-historical-atlas`, **privé**, branche `main`             |
| site  | **https://europe-historical-atlas.netlify.app**                             |
| CI    | sept jobs, tous verts — validate ×3, build, sonarqube, quality-gate, deploy |
| Sonar | opérationnel, `europe-historical-atlas` sous l'organisation `fubaritico`    |

Structure : **trois paquets**, orchestrés par **Turbo**, avec un **catalogue de versions** dans
`pnpm-workspace.yaml`.

| paquet | ce que c'est | lint | tests |
| --- | --- | --- | --- |
| `core` | pure TS, ni three.js ni DOM ni React ni zustand — **tenu par ESLint et par `tsc`**. Cinq couches : `utils`, `geo`, `data`, `pipeline`, `editor` | config racine | **`node`**, 682 |
| `atlas` | l'application 3D, three.js vanille | config racine | `jsdom`, 782 |
| `cartographer` | l'éditeur de territoires, React 19 + Vite 8. Son `publicDir` **est** celui de l'atlas | **sa propre config**, qui réimporte la racine | `jsdom` + plugin React, 886 |

**Trois faits de structure à ne pas re-découvrir** : *flat config n'a aucune cascade*, donc la config d'un
paquet **réimporte** la racine et ESLint résout **une** config depuis le **répertoire courant** — d'où un
`lint` par paquet · `core` tourne sous **`node`** parce que jsdom lui prêterait un `document` que la
production n'a jamais · la **couverture est fusionnée** par `scripts/merge-coverage.mjs`, parce que chaque
paquet écrit `SF:src/…` et que Sonar résout depuis la racine (sinon **0 % sans erreur**).

`zod/mini` est une dépendance de `core` : **+9,15 ko gzip** pour tout le format, mesuré, et **zéro octet**
dans le chunk worker (13 490 o, hash inchangé — toujours vérifié par la CI).

### ▶ P4, LE CARTOGRAPHE — les cinq étapes

> **À relire à chaque ouverture de session** — demande du dev, 27/09 : *« ça c'était clair, et tu me le
> réponds à chaque prochaine session, parce qu'avec ça je comprends bien et je me souviens bien. »*
> L'ordre est dicté par les dépendances, pas par une préférence.

| | c'est quoi | ça livre quoi | on sait que ça marche comment |
| --- | --- | --- | --- |
| **1** ✅ | Les **types** des trois fichiers + trois **lecteurs** écrits à la main, dans `packages/core/src/data/` à côté de `heightmap.ts` et `landMask.ts`, derrière `assetError.ts`. Plus l'**adaptateur** vers `RegionPayload` | **L'atlas lit une année écrite à la main et l'affiche.** Zéro ligne de `src/` modifiée | on écrit un dossier `1100/` à la main, `pnpm dev`, la carte s'affiche |
| **2** ✅ | Le **modèle de document** : les ancres une fois, les anneaux en index, et les opérations — poser, déplacer, supprimer, **dupliquer un tracé**, fermer un anneau. Plus la **dérivation des frontières** | Un document qu'on manipule dans des tests, sans écran | un aller-retour sauvegarde/chargement **conserve le partage** : on bouge une ancre après, les deux contours suivent |
| **3** ✅ | L'**historique** : un instantané par geste, plus la ligne que `{History}` lit et les **jalons** | `ctrl+z`, et cliquer un rang | même piège : restaurer doit restaurer le **partage**, pas les coordonnées |
| **4** ◀ | Le **canevas 2D**, coupé en deux : l'**arithmétique** (hit-test, marquise, élastique, écran↔monde) qui est pure, et le **dessin**, une coquille sans logique | On dessine à l'écran | l'arithmétique se teste avec des littéraux — et c'est cette coupe qui la rend testable du tout |
| **5** | Le **chrome** : `{Polities}` en arbre, les formulaires, `{Overrides}`, les trois marques d'année dérivée | L'application | les valeurs viennent de `design/chrome.css`, jamais son markup |

Les étapes **4 et 5 créent `packages/cartographer/`** — un troisième paquet, comme la taxonomie du dev
dans `architecture.md` : Payload est une app, l'atlas est une app, `core` est une ressource.

**Comment** : chaque étape se vérifie et **se commite seule**, pas d'accumulation. `core` reste sans
three.js et sans DOM, donc les étapes 1, 2 et 3 sont **entièrement pures**. Chaque garde se teste **en la
cassant exprès**. Gate à chaque fois : `pnpm type-check && pnpm lint && pnpm test`, puis `/review`, puis
`/commit`.

**La vulnérabilité bloquante est fermée** (27/09, étape 2). Une seule invariante y suffit : **le tableau
d'ancres ne perd jamais rien pendant l'édition.** Donc `removePolity` retire une *revendication*, jamais un
point — les ancres de côte d'un pays sont aussi celles de son voisin. Ce qui n'est plus référencé disparaît
à l'enregistrement, par une seule renumération. Vérifié en la cassant : 3 tests tombent.

### ▶▶▶▶ ON REPREND ICI — après le 16/10

**Tout est commité et poussé** (`5c96eaf` + l'état de session ; vérifier par `git ls-remote origin main`). Le dev
retouche l'Angleterre, puis Écosse, Irlande, Byzance — surtout des réglages de couleurs. Ordre proposé, **il tient
l'ordre** (mémoire [[do-not-start-unasked-work]]) :

00. **Passer à Trello, au début de la séance** (décision du dev, 16/10 au soir) : l'avancement suivi par **tickets**
    sur un tableau Trello. Voir avec lui si je peux agir sur le tableau (un MCP Trello ou une skill) ; puis y verser
    cette liste.
0. **Les deux gênes du 16/10 au soir** (`known-issues`) : outils actifs de plus loin ; ‹P›/‹A› muets sur un pays
   neuf ou vide — attendre son cas exact, le reproduire, puis corriger.
1. **Son retour sur l'expérience de dessin dans le Cartographe** (*« compliqué à expliquer »*) : le recueillir même en
   désordre, en faire des scénarios avant de coder.
2. **Les couleurs** : comparer et régler le mélange atlas ↔ Cartographe, capture pour capture.
3. **`H-46`** : la validation des contours qui se recoupent (19 pays listés dans
   `files/plans/atlas/2026-10-16-coasts/exact-fills.md`).
4. **Recreuser un vassal depuis l'outil** (`known-issues`).
5. **La séance sur le style des frontières** : épaisseurs par main, vrai pointillé, main de frontière (`H-45`).
6. La revue à quatre agents de la soudure (`b3f4e20`) et `H-37` partie 2 ; ⟨retracer⟩ / supprimer depuis un suzerain
   sur les bords tenus par un vassal ; le `Dock` redimensionnable et le zoom 128 ; `H-43` et la marque « modified ».
7. Le découpage des teintes dans le worker et un index pour le picking ; `boundsMatch` et la suppression de `borders/`
   (GPL) ; Playwright ; trier les copies de `years/1100*` (`rm` : sa permission) ; la nouvelle version du DS en dernier.
8. **La publication de 1100 et la licence Euratlas** (clauses 6/9) : à reprendre **quand il montre la carte finie**,
   pas avant.

### ▶▶ LE TEST GÉNÉRAL — contexte (le dessin est fait, voir le point ci-dessus)

**Le test général** : copier la planche Euratlas **AD 1100** dans le Cartographe, tout ce qui se dessine
(royaumes, duchés, comtés, vassaux), pour éprouver l'outil et rectifier les décisions prises avant l'usage
(le dev : *« s'il y a des décisions erronées, tu nommes le problème et on rectifie »*). **Ouvrir
`/draw-from-plate`** — la méthode **lente**, un pays à la fois, vérifié contre la planche avant le suivant.

- **Fait** (nuit du 14/10) : 137 pays, tout ce que les huit planches couvrent. **Reste** : le nord, l'est et le
  sud hors planches (captures Euratlas à faire), et les corrections du journal des défauts.
- **L'atlas s'ouvre sur 1500** : passer `year` à 1100 dans le panneau de dev pour voir le tracé. Proposer au
  dev qu'il s'ouvre sur l'année dessinée (une ligne, `devParams/political.ts`).
- **À la fin du test** : ranger `years/1100/` en `years/1100.test-euratlas/`, remettre
  `years/1100.avant-test-euratlas/` en `years/1100/` (voir `known-issues.md`).
- **Questions en attente du dev** : remplacer
  « main » par « style » dans le glossaire ; la séance sur le **style des frontières** (épaisseur, pointillé
  dans l'atlas) ; **l'intégration de la nouvelle version du DS en dernier** (`MIGRATION-color-roles-from-
  fubaritico-ds.md` à la racine, non lu).
- **`H-43`** (`s99`) attend une décision : nommer le pays suivi dans le message du résultat.
- **`H-44`** (`s99`), relevé par le dev dans l'atlas : un vassal dessine des **pointillés sur ses côtes** et **contre un souverain étranger** (Bohême–Pologne). Une seule cause — sur un tronçon partagé, le suzerain dont la limite coïncide compte comme l'autre côté — et un seul remède : le retirer, puis juger ce qui reste. **À faire en premier, avec son test.**
- **`H-45`** : les tirets du style vassal sont trop longs dans l'atlas — une cadence de tirets par style, dans la table des styles (`borderHands.ts`). Avec la séance sur le style des frontières.
- **Le push** : le dev pousse lui-même les commits en attente (13/10).

### ▶ ON REPREND ICI (13/10) — une nouvelle méthode, puis les « petites choses »

**La méthode, décidée par le dev le 12/10 au soir** : *« tu vas vraiment tester toi-même ce que tu codes sur
l'application […] ça fait tester l'accessibilité […] et puis je te regarderai faire. »* Chaque changement du
Cartographe se termine par **moi qui l'utilise dans son Chrome**, clavier compris, sous ses yeux, avant de
dire « fait » (mémoire [[test-it-yourself-in-the-app]]). Attendre le fond avant d'agir : les clics pendant
« Preparing the backdrop… » se perdent.

| | quoi | |
| --- | --- | --- |
| **1** | **Les « plein de petites choses qui vont pas »** — le dev a essayé l'app le 12/10 au soir et les a vues, sans les lister. **Lui demander la liste d'abord**, puis les prendre une à une avec la méthode ci-dessus | ◀ |
| **2** | **Une question à lui poser** : la barre d'actions reste active de loin, contrairement aux outils (`s17`) — ma recommandation ; une ligne s'il veut l'inverse | |
| **3** | **Nos propres frontières** — *« il faudrait qu'on puisse faire nos propres frontières, c'est dans les specs »* (12/10). Existe : la dérivation dans `core` (`derivedBorders.ts`, `borderGraph.ts`, [[borders-are-derived-not-drawn]]), la main d'une frontière déduite du registre ([[border-hand-is-not-a-relation]]), `s13` et `{Overrides}`. Manque : les afficher et les régler dans le Cartographe, et que **l'atlas les dessine depuis l'année** au lieu des 21 payloads GPL (`mapPipeline.ts` lit encore `/borders/europe-<année>.json`). **À découper avec lui** : lire `s13`, `s08` et `format.md` ensemble d'abord | |
| **4** | **Des tests end-to-end Playwright** — sa note du 12/10 : *« s'il y a un bug que tu n'as pas trouvé par JSDOM […] il peut être trouvé via le navigateur »*. Rien n'existe. Premiers cas : le `<dialog>` natif qui rendait le focus à la poubelle désactivée, ‹ctrl+z› entendu par le seul canevas. À proposer comme chantier | |

**Livré le 12/10 au soir** (détail dans `completed.md`) : enregistrer et rouvrir **en mode local** (‹ctrl+s›,
ouverture au démarrage, `H-28` tranché) · les outils attendent le zoom (`s17`) · les fleuves suivis d'un
morceau à l'autre et dessinés comme dans l'atlas · la barre d'actions de `{Polities}`, calée à droite. **Les
années enregistrées ne sont jamais commitées** ; l'année de travail est `years/1100/` (France + Bourgogne),
une trace dans `years/1100.bourgogne-v1/`.

**Un seul serveur de dev** : le dev fait tourner le sien (`pnpm dev:cartographer`, souvent sur 5174). Ne pas
en lancer un second ; lui donner l'adresse du sien.

**Les deux barres du haut sont posées (13/10)** : `[Save]`, Undo et Redo branchés (les boutons passent par
le relais du canevas, `historyRelay.ts`, jamais `store.undo()` direct — ARCH-101) ; `[Open…]`, `[Save as…]`,
`[Registry]`, le `×` de l'onglet et `[Check this year]` posés **indisponibles** (`aria-disabled`, l'infobulle
nomme le scénario). `[Export for the atlas…]` **retiré** (note dans `s04`). **Manquent** : la marque
« modified » (suivre la version enregistrée) et la promesse de `4d-3` — `[Save]` désactivé tant que le fond
n'est pas prêt.

**Noté, non prioritaire** : masquer un pays (`H-32`, besoin non prouvé — essayer d'abord un affichage contours
seuls) · les fleuves jusqu'à la mer (**remis à plus tard par le dev**) · alléger les tronçons de côte
(Douglas–Peucker) · la confirmation avant de supprimer une ancre partagée (`s03`) · tracer au clavier · le
geste « souder » deux ancres (`H-37`) · l'inspecteur `{Details}` · les noms datés de `s07` (**plus tard**).

**Poussé** : tout est en ligne au 12/10 au soir ; vérifier à l'ouverture avec `git ls-remote origin main`
contre `git log -1`.

> **Le découpage `a/b/c/d` est figé — ne plus le re-trancher.** Il a bougé deux fois le 07/10, et
> c'est ce qui a fait perdre le fil au dev. S'il paraît faux à la reprise, le dire **avant** d'y
> toucher. L'ordre a déjà changé une fois, le 08/10, pour une raison nommée : `(c2)` attendait le
> design system, donc la façade DS-indépendante de `(d)` — les touches et les curseurs — est passée
> devant. Le découpage lui-même n'a pas bougé.

### Le design system est branché — ce qu'il faut savoir pour s'en servir

**`@fubaritico/react` en `0.2.1`, `tokens`/`styles` en `0.2.0`**, depuis GitHub Packages (token en
local dans `~/.npmrc`, `github.token` en CI). Le ColorPicker arrive en **`0.3.0`** : alors monter les
plages et ajouter le champ couleur, avec son état « automatic » = `null`. Le plan
(`files/plans/cartographer/design-system-integration.md`) est **fait jusqu'au pas 4**.

1. **Une seule cascade, dans un seul module** : `styles/sheets.ts` — tokens → peau → thème → reset (dans
   `@layer ui.reset`) → shell → `editor-chrome.css`. L'app et l'établi l'importent ; un test refuse tout
   import de feuille ailleurs. **Une règle hors layer bat tout layer** : c'est ce qui fait gagner nos
   surcharges, et c'est ce qui aurait fait perdre le DS contre un reset hors layer.
2. **Les couleurs : la palette dans `theme.css`, une fois**, et les tokens du DS pointés dessus. Aucune
   couleur en dur ailleurs — vérifié le 09/10. **Les tailles viennent de `design/chrome.css`.**
3. **Régler le style dans l'établi** (`pnpm dev:cartographer` → `/workbench.html`), et **prouver par le
   style calculé dans un vrai navigateur** : jsdom n'a pas de cascade de layers.
4. **Pièges déjà payés** : jamais de `display` sur `Modal`/`Drawer` · `autoFocus` de React n'écrit pas
   l'attribut, un `<dialog>` ne le verrait pas · un bouton dans un `<form>` soumet par défaut —
   `type="button"` partout sauf OK · le `Card` coupe ce qui déborde, d'où `overflow: visible` sur la
   boîte du formulaire.

**Le ColorPicker est fait** (10/10) : `ColorField` du DS `0.5.0` dans la boîte de création, « automatic » = `null`.

**Décisions du dev du 09/10, à ne pas re-trancher** : le **contraste n'est pas une contrainte** dans
l'éditeur · le formulaire est une **boîte de dialogue**, pas le panneau `{Details}` de `design/03` · un
**établi** plutôt qu'un Storybook · secondaire sur le panneau avec le filet des champs, **primaire
rempli de la couleur du filet**, texte blanc, au survol le fond des champs.

> Les notes d'avant `(c)` et `(d)` (livrés) sont archivées dans `archive/next-history.md` — à relire si une décision de cible, de curseur ou de barre d'état est remise en cause.

### Ce que `(c1)` a livré le 08/10, et ce qu'il laisse ouvert

**Livré** : `state/toolSlice.ts` (l'outil en main + l'id de la cible, **hors de la ligne d'annulation**,
`s99` l'exigeant) · `state/drawingTarget.ts`, le seul endroit qui résout « pour qui dessine-t-on ? » ·
`createPolity` sur la slice d'édition, undoable, qui **rend `false`** sur id déjà pris au lieu de lever —
c'est l'auteur qui a tapé cet id, donc le formulaire doit pouvoir pointer le champ ·
`core/editor/polityId.ts`, le forgeage d'id tranché par le dev (**H-31**, trou non enregistré jusque-là).

**La propriété qui porte le pas, et c'est elle qu'il faut garder en tête** : la cible est un **id**, pas
un objet. Donc annuler la création d'un pays fait que la cible **cesse de résoudre** — la bannière
disparaît et la plume refuse, sans écouteur, sans nettoyage, sans rien à penser dans `undo` / `goTo` /
`restoreMarker`. Vérifié en écrivant la version qui tient l'objet : le test tombe.

**`(c2)` livré le 09/10, sauf la bannière** : `[+ New polity]` dans la tête de `{Polities}`, le
formulaire (`components/PolityForm.tsx`, la vue ; `NewPolityDialog.tsx`, le branchement ;
`polityDraft.ts`, la lecture pure qui ne refuse que ce qui casse le fichier). Le câblage est bien
`if (createPolity(p, step)) aimAt(p.id)` — et **l'ordre est gardé par un test**, viser avant de lire le
refus laisserait la plume pointée sur un pays inexistant. **Restent** : la liste `{Polities}` avec
« no territory » (s02 : *« it appears in {Polities} marked "no territory" »*) et l'avis transitoire.

**Une question que `s02` ne tranche pas, et qui n'a pas été décidée ici** : presser ‹P› **seul** doit-il
garder une cible choisie il y a longtemps, ou l'oublier ? Aujourd'hui `selectTool` ne touche pas à la
cible — ce qui rend vraie la phrase *« [Draw territory] me rend la plume, avec elle comme cible »* et
évite de perdre l'aim chaque fois qu'on attrape ‹space› pour paner. Le cas gênant est l'inverse : revenir
à la plume une heure plus tard et dessiner dans un pays qu'on avait oublié viser. **La bannière le dit**,
ce qui est précisément pourquoi `s02` l'exige — donc ce n'est pas bloquant. À reprendre à `(d)`.

### Ce que `4d-3` et `4d-2 (a)/(b)` ont livré le 07/10 — à ne pas re-découvrir

1. **`publicDir` du Cartographe → `../atlas/public`**, donc le fond est *la* texture de l'atlas et non une
   copie. Garde GPL de `build.yml` élargie à **`packages/*/dist`**, prouvée en la faisant tirer.
2. **Le fond cuit dans le worker** (`core/pipeline/computeWorker?worker`) — même chunk, **même hash**,
   13 490 o. `onProgress` donne une progression mesurée.
3. **Le terrain est nu parce que `computePolitical` n'est jamais appelé.** Rien à nettoyer.
4. **`ARCH-102` fermé** : le repère vient de `dem.meta`. `view/testFrame.ts` est une **fixture de test**,
   et un test interdit à la production de l'importer. `boundsMatch` est branché.
5. **La côte se chaîne** : 95 212 segments → **2 029 contours**, sans epsilon (le producteur est
   déterministe). Nécessaire d'abord pour `s02`, qui insère *« le sous-chemin entre les deux clics »*.
6. **Les vecteurs se dessinent sous `setTransform`**, élagués au viewport et décimés au pixel écran.

**Mesuré** : Cartographe 219,65 → **247,36 ko / 78,65 ko gzip**. **1655 → 1771 tests.**

### La promesse de `4d-3` que l'étape 5 doit tenir

**Décision du dev, 07/10 : si un asset du fond manque, les deux sont bloquants — mais l'application
s'ouvre quand même.** Seule la **zone canevas** est bloquée : pas de carte, le vélin nu, un message
`role="alert"`. Les autres zones s'affichent **à l'état de repos**, ce que le `Background` de `s00`
spécifie déjà (*« no file is loaded »*, `{Polities}` vide, Undo et Redo désactivés).

**Ce qui n'est pas fait, parce que le chrome n'existe pas encore** : *« tout ce qui dépend du fond doit
être désactivé »*. L'ordre qu'il a posé est **le fond cuit d'abord, l'année posée dessus ensuite** — sans
le repère du DEM, une frontière n'a rien contre quoi se projeter. Donc à l'étape 5 : `[Open…]`, les deux
outils et `[Save]` sont **désactivés tant que le fond n'est pas prêt**, et c'est `MapArea` qui sait s'il
l'est. Le repli par altitude (`createElevationLandMask`) reste à l'atlas et **n'entre pas** ici : une côte
discrètement fausse serait relue comme un mauvais tracé de l'auteur pendant toute la vie de l'année.

### Offline et online — tranché le 06/10, et c'est écrit

| | |
| --- | --- |
| **le geste ne change pas** | l'auteur fait ‹ctrl+s› dans les deux modes et n'a pas à savoir lequel. Seule la **destination** change — c'est ce qui fait des deux modes un choix de câblage et non deux produits |
| **offline** (aujourd'hui) | trois fichiers par année (`registry`/`polities`/`borders.json`) + le manifeste `years/index.json`. Ils vont dans `packages/atlas/public/years/<année>/`, commités, et l'atlas les lit par **URL relative** comme le DEM |
| **online** (plus tard) | une **Netlify Function** tenant le token **côté serveur** commite les fichiers ; la CI rebuild et redéploie. Plan payé, donc disponible |
| **refusé** | un *blob store* lu à l'exécution pour les années publiées — la donnée sortirait du build, donc les deux gardes CI cesseraient de la couvrir, et git garde l'historique qu'un bucket ne garde pas |
| **la coupe si autosave un jour** | brouillons dans un store, **années publiées dans git** |

Tout le flux est en **scénarios d'intégration** dans
`files/plans/cartographer/scenarii/s15-offline-and-online.md` — les deux modes, les pannes qui décident
réellement la conception, et **quatre trous neufs : H-27 à H-30**. Le plan porte le résumé (`plan.md`,
section « Offline and online » sous P5).

### Un déclencheur à ne pas perdre

`mapPipeline.ts:97` lit **encore** `/borders/europe-<année>.json` — les 21 payloads GPL-3.0, présents sur
la machine du dev (6,5 Mo, gitignorés, donc **jamais dans git ni en production**). Le jour où 1100 est
dessiné, il faut **supprimer `borders/` et son lecteur `unauthored`**. C'est le moment où le dépôt cesse
d'avoir du GPL *sur la machine*, pas seulement hors de git.

### La skill à ouvrir avant de coder

`/scenarii-to-code` (écrite le 06/10) : charger le `s00` du jeu, le scénario qui gouverne, et `s99` ;
faire de chaque `Then` **une assertion ou un manque déclaré** ; et ne jamais écrire dans un commentaire
une promesse qu'une étape ultérieure doit tenir — elle va dans `next.md` ou `known-issues.md`, les deux
seuls fichiers relus à chaque session. Elle existe parce que `4d-1` a livré une JSDoc, écrite deux étapes
plus tôt, promettant un cache que `4d-1` n'a pas construit.

### Quatre questions ouvertes, aucune bloquante

1. **Le cover force un zoom profond sur une fenêtre large.** Le fond fait 1280×1164 (ratio 1,10)
   contre une fenêtre à ~1,9 : couvrir rogne ~42 % de la hauteur, donc **aucune échelle ne montre
   plus l'Europe entière**. C'est la conséquence directe du plancher demandé le 08/10. Illustrator,
   lui, laisse dézoomer au-delà du plan de travail et montre son *pasteboard*. **À rouvrir si ça
   gêne à l'usage** — le remède est une ligne (plancher = `fitScale` au lieu de `coverScale`), plus
   le fond de l'app visible autour.
2. **Presser ‹P› seul garde une cible choisie il y a une heure.** `s02` ne tranche pas. Aujourd'hui
   `selectTool` ne touche pas à la cible, ce qui rend vraie la phrase *« [Draw territory] me rend la
   plume, avec elle comme cible »*. Le cas gênant est l'inverse, et **la barre d'état le dit** —
   donc non bloquant.
3. **L'avis de cible : disparaître, ou se réduire dans un coin ?** Sa variante « tout petit en bas »
   est la seule qui couvre le cas pour lequel l'avis a été écrit. **Non prioritaire**, dit tel quel.
4. **Un geste modifie le document avant que l'historique l'enregistre** — voir `known-issues.md`.
   Déclencheur : le jour où un copieur peut légitimement échouer.

### La suite de l'étape 4, découpée

| | quoi | on sait que ça marche comment |
| --- | --- | --- |
| **4d-3** ✅ | le fond servi, cuit dans le worker, le repère lu du DEM, l'état d'attente | le relief s'affiche |
| **4d-2 (a)** ✅ | la côte et les fleuves en vecteurs | le trait de côte épouse la limite terre/mer |
| **4d-2 (b)** ✅ | la barre d'état — *le second canevas est passé en tête de (d), voir plus haut* | la position suit le pointeur |
| **4d-2 (c1)** ✅ | l'**état** de la cible : `toolSlice` (outil + cible, hors de la ligne d'annulation), `createPolity` undoable, `describeDrawingTarget`, et le forgeage d'id dans `core/editor/polityId.ts` | annuler la création fait **évaporer la cible** toute seule |
| **4d-2 (c1b)** ✅ | les touches d'outil ‹P› ‹A› ‹space› et les curseurs — la façade de `(d)` qui ne dépend pas du DS, passée devant parce que `(c2)` attendait | le curseur refuse quand personne n'est sélectionné |
| **4d-2 (c2)** ✅ | le **design system câblé** puis `[+ New polity]` et le formulaire — **restent la liste `{Polities}` et l'avis de cible**, qui peuvent suivre `(d)` | OK donne la plume, vérifié dans l'application |
| **4d-2 (d)** ◀ | le **second canevas**, les deux outils câblés sur `documentEdits` et `history` | on dessine, `ctrl+z` défait le geste |
| **5** | le chrome : `{Polities}` en arbre, les formulaires, `{Overrides}`, **et les contrôles désactivés tant que le fond n'est pas prêt** | les valeurs viennent de `design/chrome.css` |

### Trois choses décidées pour l'étape 4, à ne pas re-trancher

1. **Le repère du canevas est celui du fond**, pas la zone éditoriale — voir `known-issues` (deux boîtes).
2. **Deux canevas** : un statique redessiné au commit, un overlay au `pointermove`. La barre d'état
   s'écrit **impérativement**. (`4d-1` n'en a qu'un : le second arrive avec l'élastique, à `4d-2`.)
3. **Le fond est cuit par le Cartographe** avec `bakeTerrainPixels(…, null)` — le `null` est l'année
   installée, donc le terrain nu, donc « tint politique retiré » sans rien à nettoyer.

### P3 — fait le 27/09, et ça a retourné le format

Le spike `files/spikes/build-registry/` a tourné. Regrouper les 2 059 relations OHM par Q-id **éclate le
Royaume de France en quatre** — OHM donne un Q-id par période. D'où la décision du dev : **un registre par
année, rien de partagé**. `format.md` réécrit, `s04`/`s05`/`s07`/`s08`/`s99`/`s00` et le glossaire corrigés,
`s13-overrides.md` créé.

### Ce qui reste de P1, et n'est pas bloquant

- **La capture d'écran du README**, différée à **P5** avec sa raison : un relief sans couche politique se
  lit comme un rendu de terrain. Elle vaudra le jour où 1100 sera dessiné.
- **`packages/core/README.md`** devra accueillir les traductions et le type de date quand ils arriveront.

### Ce qui attend le dev, quand il voudra

- ~~**e-Soleau (P0)**~~ — **fait vers le 25/09**, rapporté par le dev le 27/09. Un dépôt est scellé, on ne
  le met pas à jour : dater un état ultérieur = un nouveau dépôt, 15 €. **Sa décision : un seul de plus,
  quand tout sera terminé.** Ne pas reposer la question.
- **Sentry** — décidé pour le palier de mise en ligne de la contribution. Reste ouvert, et seulement
  ouvert : est-ce que l'atlas déjà public le justifie à lui seul ?
- **H-03, H-05b, H-08**, les trois trous du Cartographe, qui se décident en codant.

### Comment répondre, dans ce projet

- **Quand le dev nomme une convention, aller voir TOUS ses dépôts voisins, pas un.** C'est la faute du
  01/10, qui a coûté la première heure de la session et une remise à zéro complète : il a dit que la
  surcharge ESLint se met dans le paquet, j'ai ouvert **un seul** de ses sept dépôts, j'y ai vu une config
  à la racine et j'ai généralisé. Un `find` sur les sept rend **9 configs par paquet**. Les dépôts sont au
  même niveau que celui-ci, dans `~/Desktop/WebstormProjects/`.
- **Avant de mesurer ce qu'un outil fait, lire comment il est appelé.** C'est le défaut sous le défaut, le
  01/10 : j'ai mesuré correctement qu'une config ESLint imbriquée est ignorée par un `eslint .` lancé depuis
  la racine — mais j'avais vérifié **la mauvaise proposition**. La question n'était pas « une config
  imbriquée peut-elle marcher si je garde la commande de la racine ? », c'était « comment lance-t-il son
  lint ? », et la réponse tenait dans une ligne de son `apps/home/package.json` : `"lint": "eslint ./src"`.
  J'avais lu sa config, jamais les **scripts** qui la chargent. **Lire les `scripts` du `package.json`
  avant de mesurer le comportement d'un outil** — de la rigueur dirigée vers la mauvaise question coûte
  autant que pas de rigueur, et donne en plus de l'assurance.
- **Quand il a tranché, exécuter — pas argumenter la mesure.** Même soir : il a redemandé deux fois, et
  j'ai répondu par le détail technique au lieu de faire. *« Elle est où ma surcharge ? »*
- **Ne pas poser une question qui n'a pas d'arbitrage.** Trois posées le 01/10, zéro nécessaire. Son test :
  *« c'est quoi la décision qu'il y a à prendre là ? »* Si la réponse est « aucune », on fait et on le dit.
- **Tout problème arrive avec son remède et sa criticité.** Jamais une liste de risques sans décision.
- **Tout terme nouveau va dans `glossaire.md`** — mais seulement s'il relève de la **cartographie** ou du
  **logiciel lui-même**. L'outillage général (build, paquets, cache, CI) n'y entre pas.
- **Ne jamais inscrire une déduction de moi comme une décision du dev.** Le tableau de `plan.md` porte
  une colonne `by` pour ça.
- Docs et config en **anglais**, conversation en **français**. Annoncer chaque commande (cause / raison /
  action). `rm -rf` demande une permission explicite à chaque fois.

## ▶▶▶ POINT DU 14/10 À 9 h 30 — la nuit du test général

**Lire d'abord `files/plans/cartographer/general-test-night.md`** (l'état de la nuit) et
`files/plans/cartographer/general-test-defects.md` (23 défauts, chacun avec l'outil qui l'aurait corrigé).
137 pays d'Euratlas 1100 dessinés, vassaux et sous-vassaux compris, rang / statut / suzerain / couleur posés ;
la liste `{Polities}` défile (`4de406c`). Ce qui manque : ce qu'aucune planche ne couvre (nord de 60°N, est de
45°E, sud de 32°N). **La décision qui attend le dev** : l'ordre des outils de correction (`H-46` dans `s99` —
retracer un tronçon, découper, souder, accrocher au bord), puis `H-44`.


Sections moved out of `next.md` once the step they prepared had shipped. Newest first.

## Archived 2026-10-13

### Ce qu'il faut savoir avant d'écrire `(c)` et `(d)`

- **La cible de dessin est un acte séparé** (`s02`) : `[+ New polity]` crée l'identité **sans
  territoire**, valider le formulaire **donne la plume**, et **sans cible la plume refuse de poser une
  ancre**. Créer un trait ne crée **jamais** une polity — c'est la perche que le dev a tendue le 07/10, et
  `s99` en donne la raison mesurée : à 1100, OHM donne au Royaume de France son nom et **aucune
  géométrie**, donc sans territoire est l'état de départ **normal** de cette carte.

- **Trois décisions du dev du 08/10 sur la cible, à ne pas re-trancher.**
  1. **On choisit QUI, puis on agit.** La cible se prend dans `{Polities}` — sélectionner une polity, c'est
     la désigner. *« Imagine qu'avec la flèche tu sélectionnes des points. Mais tu sélectionnes les points
     de qui ? »* C'est **l'inversion délibérée d'Illustrator**, où sélectionner un point sélectionne
     l'objet qui le tient. Conséquence : **la cible gouverne ⟨edit⟩ autant que ⟨draw⟩**, là où `s02` ne
     parlait que de la plume. Il a ajouté *« peut-être que le fonctionnement changera, mais je pense que
     c'est plus sage pour l'instant »* — donc c'est une décision, pas une loi.
  2. **L'avis de cible est transitoire** : il apparaît à la sélection, reste ~5 s, se retire. Jamais collé
     au curseur. Variante ouverte : se réduire tout petit dans un coin du canevas au lieu de disparaître.
     **Non prioritaire** — et c'est la variante qui couvre le cas pour lequel l'avis a été écrit, puisque
     l'autre laisse l'écran muet dès qu'on se remet à dessiner une minute plus tard.
  3. **Tout ce qui se construit doit être substituable par un composant du design system.** Sa raison :
     ses **tokens se surchargent**, et c'est ça qui donnera l'apparence « Illustrator moderne ». Il les
     écrit en parallèle. La forme à tenir est celle de `react-canvas-and-panels` — **coquille / vue /
     branchement** : la coquille est précisément ce que ses composants remplacent, et substituer devient un
     changement d'import.
  4. **Sans cible, l'outil se prend quand même — c'est le CURSEUR qui refuse**, en `not-allowed` sur le
     canevas. Décidé le 22/09, et **réaffirmé le 08/10 après avoir repesé les deux options** : il a
     d'abord dit *« la plume et la flèche doivent être désactivées »*, puis a reconnu la décision
     antérieure et l'a gardée. La raison qui la rend meilleure : le curseur dit **où** le geste est
     refusé, un bouton grisé dit **si** l'outil existe — et la plume n'a rien d'indisponible, il lui
     manque un sujet. **Vaut pour ⟨edit⟩ autant que pour ⟨draw⟩** (son argument : les points de qui ?).
     C'est aussi le curseur **après un `ctrl+z`** qui reprend la cible : il se dérive de « la cible
     résout-elle ? », donc rien n'a à le surveiller.
  5. **Les curseurs d'outil sont ceux du canevas, jamais du chrome.** Sur `{Polities}`, un formulaire ou un
     bouton, le pointeur est celui de la plateforme — une flèche sur une ligne, un caret dans un champ.
     Ce n'est pas un détail : **le geste qui choisit la cible est un clic dans `{Polities}`**, donc le
     pointeur doit avoir l'air cliquable exactement là où le canevas le refuse. Posés sur l'élément
     canvas, jamais sur `body`.

  6. **La barre d'état nomme l'action ET sur qui elle porte** — *« Drawing in Polity »*, *« Selecting Path
     from Policy »*, *« Moving Path from Policy »*, et les déclinaisons écrites dans `s02`. Le motif, pour
     qu'un geste neuf ne demande aucune décision : **un verbe, et le pays sur qui il porte**, participe
     présent, le nom verbatim jamais l'id. Sans sujet : *« Sélectionnez un pays pour dessiner »*.
     **Et ça renverse laquelle des deux pièces porte la garantie** : l'avis de cible se retire au bout de
     5 s, la barre d'état non. Donc la faute que tout ce dispositif existe pour éviter — quatre cents
     ancres dans le mauvais pays — est gardée par la **barre**, en continu, et l'avis ne fait qu'annoncer
     le changement de sujet. C'est pour ça que son caractère transitoire ne coûte rien.
     **Un point non tranché, et c'est ma déduction** : la barre porte déjà des messages transitoires
     (*« inserted 412 vertices »*). S'ils partagent le même emplacement, un résultat écrase la description
     d'action au moment où elle compte le plus. Deux zones, ou le résultat rend la place. À décider quand
     la barre se construit — `components/statusBar.ts` existe déjà.

  7. **Qui parle quelle langue — tranché le 08/10, et consigné dans `plan.md` (P8).**
     | | langues | |
     | --- | --- | --- |
     | **atlas** | **français ET anglais**, le français d'abord | c'est le produit publié, et c'est pour **ça** que l'ICU MessageFormat a été adopté le 24/09 |
     | **Cartographe** | **anglais seulement** | outil d'auteur, un seul auteur. **Converti le 08/10** : dix chaînes, `lang="en"`, sept assertions de test — dont un test nommé *« names the phase in French »*. **Aucune table de traduction** |
     | **outil de contenu** (Payload) | **EN et FR dans le même formulaire** | les deux champs côte à côte, pour qu'une entrée ne reste pas à moitié traduite sans que ça se voie |

     **On contribuera DEUX choses** (sa décision, 08/10, tirée d'un projet précédent) : **le contenu**
     *et* **les labels de l'application**. Donc un label cesse d'être un littéral de développeur, et
     traduire l'atlas devient un acte éditorial au lieu d'une livraison. **La condition qui décide
     comment ça s'embarque est déjà écrite dans P8** : *une chaîne qui décrit une panne ne doit pas
     pouvoir échouer*. La chaîne complète, et ce n'est pas une conception mais **ce qu'il a déjà fait
     tourner** : `Payload (EN+FR dans un formulaire) → un script d'export → des fichiers JSON → la couche
     de traduction de l'application → ICU MessageFormat`. Le JSON est **généré, jamais chargé à
     l'exécution** (*« ce ne sera pas chargé au runtime »*).
     **Le script d'export est un vrai morceau de travail, et il n'avait jamais été nommé** : Payload garde
     ses données **en base**, ce que P7 consigne déjà — c'est même la raison pour laquelle tu avais choisi
     JSON (un navigateur ne peut pas interroger un SQLite par URL). Donc rien ne produit le JSON tout
     seul. Un seul script pour les deux contributions, le contenu et les labels. Et c'est **le seul
     endroit qui peut signaler une traduction manquante** : il voit toutes les clés et les deux langues à
     la fois, ce qu'aucun contrôle à l'exécution ne peut faire sans embarquer le trou qu'il cherche. Même forme que `s15` pour une année dessinée : ça atterrit dans git,
     la CI reconstruit. **Reste à décider** : ce que l'atlas affiche pour un label pas encore traduit — le
     français, ou la clé.

     **La distinction à ne pas perdre** : le chrome est en anglais, le **contenu** ne l'est pas. Le nom
     d'une polity est une donnée — *« Reaume de France »* est une graphie d'époque, et `name:fr` existe
     pour ça. Donc la barre lit `Drawing in Reaume de France` : verbe anglais, nom verbatim. Et dans
     Payload, EN/FR veut dire **deux textes rédigés**, pas la traduction de l'un par l'autre.
  8. **L'action ET le résultat s'affichent en même temps**, deux zones côte à côte — *« je ne vois pas
     pourquoi l'un prendrait la place de l'autre »*. Ça ferme la question que j'avais laissée ouverte une
     heure plus tôt, et dans le bon sens : un résultat qui écraserait l'action effacerait le sujet
     précisément quand quatre cents ancres descendent.
     ```
     Drawing in Reaume de France          inserted 412 vertices from the coastline
     ```

  9. **Les curseurs, trois frictions levées le 08/10.** *Pas d'outil de zoom* — les boutons `[+]`/`[−]`
     des maquettes suffisent, donc `s00`'s « deux outils et seulement deux » tient · *pas d'onzième
     curseur* — le refus est le `not-allowed` natif, la croix disparaît au lieu d'être marquée · *la
     flèche blanche à bord noir existe déjà* (`arrow`, d'après la flèche blanche d'Illustrator).
     **Le fait qui porte toute la séquence de zones** : `cursor` est une propriété d'**élément**, donc
     posée sur le canvas elle ne s'applique que là, et le navigateur restitue le pointeur alentour tout
     seul. « Quand je sors du canevas ça redevient la flèche » n'est **pas du code à écrire**. Et c'est
     nécessaire, pas cosmétique : le geste qui donne un sujet à la plume est un **clic dans le chrome**.
     **Le dev va vérifier le comportement d'Illustrator** avant qu'on aille plus loin.

- **Ce que (1) demande au code, et c'est petit** : `toolSlice` ne sait poser la cible qu'en donnant la
  plume dans le même geste (`aimAt`), ce qui est juste à la validation du formulaire et faux quand on
  clique un pays dans `{Polities}`. Il faut **une action qui pose la cible sans toucher à l'outil**, et
  `aimAt` devient sa composition avec `selectTool('draw')`. Une action à ajouter, pas une refonte — la
  cible étant déjà un id dans le store, l'affichage ne tient à rien.
- **Trois modules sont écrits, testés, et n'ont toujours aucun appelant** : `geometry/hitTest.ts`
  (`nearestPoint`), `geometry/ringClosure.ts` et `geometry/polylineSnap.ts`, livrés à `4c`. `(d)` est
  précisément ce qui leur en donne un — `(a)` a posé les polylignes qu'ils viseront, pas les gestes qui
  les appellent.
- **Le second canevas vient avec `(d)`, pas avant.** Il n'a rien à peindre tant qu'aucun outil n'existe,
  et le livrer seul serait l'erreur du 06/10 : du code qu'aucun appelant n'atteint, que le secouage
  d'arbre retire du bundle.
- **Un geste = un pas d'historique** (H-10), posté à la **fin** du geste. Deux clics avec ⟨snap to
  coast⟩ posent 412 ancres et `ctrl+z` les reprend toutes.


## Moved from next.md on 2026-11-08 (the audit; each trap has its memory or rule)

**Pièges, à ne pas refaire** : empiler des règles visuelles — quand il est perdu, **s'arrêter et lui donner la règle en trois
lignes** ; deviner un chiffre dans un test ; une demande répétée après un refus d'outil est **la même** demande ; « flou » =
flou d'image ; parler franglais ; deux sondes dans un même onglet ; `delete` d'une propriété de `window`. **Et ceux du
29/10 jour** : **relire le code avant de proposer un remède** (le nom court ne s'écrit que là où le complet ne tient pas) ;
**jamais de `cd`**, même pour revenir à la racine ; quand sa phrase peut désigner deux options, dire celle que je comprends
avant d'agir.

## next-historian.md — sections of 11/11 and 13/11, moved 2026-11-15

## ▶ 13/11 : la Hongrie de 1100 saisie ; l'agent de recherche, à mesurer

**La nuit du 12 au 13/11** : le royaume de Hongrie et ses voisins (Slovaquie, Roumanie, Serbie, Transcarpatie,
Burgenland, forteresses croates et bosniaques), 97 lots, 1 486 lieux ; 278 existaient en 1100. **Saisis** : lieux
839–1040, fiches 830–1031, sources 891–1137 ; vérifiés par le codeur en lecture seule (aucun double). Le rapport et
**ses décisions à prendre** : `files/plans/sources/1100/hungary.md` — Holíč et Kopčany (Morava) au Saint-Empire sur sa
carte, hongrois dans les sources ; le bloc Galicie-Volhynie sans témoin ; le nord du Spiš ; les lieux sur l'archéologie
seule ; les listes des chartes fausses ; sources 905 et 906 à supprimer par lui. Le travail : `files/resources/historien/1100/regions/hungary-1100-research/`.

**Le coût** : la nuit a pris **27 % de son crédit de la semaine** (≈ 100 agents sur Opus, ~25 M de jetons). **Sa règle,
13/11** : *c'est lui qui fixe le nombre d'agents* ; le temps ne compte pas (*« si ça met 8 heures, c'est pas grave »*) ;
il reste sur Opus (*pas de faux positifs*) ; économiser le contexte. Écrite dans `/find-sources` et `/enter-in-cms`.
**L'agent `source-researcher`** (`.claude/agents/source-researcher.md`, 13/11) : peu d'allers-retours, extraits au lieu
des livres, témoins de district repris, `maxTurns: 40`. **Premier geste** : un lot test pour mesurer son compteur contre
190–290 k jetons par lot de la nuit ; il faudra écrire une note `REGION` par région (celle de la Hongrie : son `BRIEF.md`,
à alléger de ce que l'agent porte déjà).

**Validé par lui, à faire sur Sonnet ou Opus selon son mot, estimation d'abord** : les 382 lignes de détenteur sans
QID de sa base (249 fiches, presque toutes d'avant le 12/11) ; 12 des 16 de la nuit faites (restent Dés, Kolos, la
lignée de Docibile — pas d'élément Wikidata).

**Non commités** : `hungary.md`, `first-lot.md`, les skills `find-sources` et `enter-in-cms`, l'agent — à son mot.

## 11/11 : l'Adriatique de 1100 — CARTO-417 (l'arrière-pays fait et saisi le 12/11 ; les écarts ci-dessous restent)

Sa demande du 10/11 au soir : *« on reprend et on termine cette question-là »*, sur cet inventaire. Tout le travail est dans
`files/resources/historien/1100/regions/adriatic-1100-research/` (git-ignoré) ; la synthèse, commitée, `files/plans/sources/1100/adriatic.md`.

**1. L'arrière-pays (Croatie et Bosnie hors de la bande côtière) — en cours, à finir.** Sa règle : *« des villes, des
villes »*, ratisser large, **par la date de création, pas par la population**. Fait : le vivier, 13 358 localités de
Croatie et de Bosnie pas encore étudiées (`inland/pool.json`) ; 424 forteresses de Wikidata (`inland/forts.json`, des
repères) ; la collecte des articles hr, bs, sh, sr de chaque localité lancée (`inland/fetch.py`, reprend où elle s'est
arrêtée : relancer `python3 -I inland/fetch.py inland`). **Reste** : extraire de chaque article la date de première
mention (« prvi put se spominje 1103 », « u XI. stoljeću ») et garder ce qui est daté **avant 1150** ou du XIIᵉ siècle et
avant ; y joindre les chefs-lieux de župa ; retirer quartiers et doublons ; lui donner le compte par région **avant** de
lancer ; puis les lots (le `BRIEF.md` de la côte, plus la župa de chaque district), la revérification, la saisie.

**2. Les écarts avec sa carte de 1100 — à lui, dans le Cartographe** (le détail par ville : la synthèse) :
- **pas de royaume de Croatie** (1097–1102, sans roi ; la Hongrie de Coloman est l'autre lecture, proche) — hachures, ou un
  pays de plus ;
- **l'Istrie au Saint-Empire, pas à Venise** : Pula, Poreč, Buje, Tar, Rovinj, Galižana ; le territoire de Piran (Lucija,
  Seča) ; Rijeka et Kastav, sur la Hongrie dans la carte ;
- **Split** (carte : Hongrie) à Venise pour Byzance de 1097 à 1105 ; **Biograd** (carte : Venise) croate ou hongroise ;
  **Mestre** (carte : Venise) au royaume d'Italie ;
- **les îles** : Brač, Hvar, Vis plutôt croates (carte : Venise) ; Korčula et Lastovo à la Zachlumie de Bodin ;
- **la Serbie de la carte** sur Vrgorac, Ploče, Grude, Vau i Dejës, Shëngjin : aucune source ;
- **la côte dessinée trop courte** : Zadar, Trogir, Murano, Bibione, Rab, Hvar, Makarska, Budva → Petrovac, Kassiopi,
  Piran, Umag, Novigrad, Rovinj ;
- **des lieux qui n'existaient pas** encore sur la carte : Pag ville (c'était Novalja), Kamen, Košute, Loreto.

**3. À commiter après son coup d'œil** : les identifiants Wikidata corrigés dans `years/1100`, `1200`, `1300`
`registry.json` (Empire byzantin Q12544 et les onze de `1100/wikidata.md`) — **1000 jamais** (sa décision) ; `1100/polities.json`
modifié est à lui (son Cartographe).

**4. Dans la base, à trancher ou compléter** : deux villes sans fiche de 1100 faute de source datée (Himarë, Biševo) ;
Massa Fiscaglia, détenteur sans ligne qui le porte ; les détenteurs hors de la carte (« Royaume de Croatie » Q858841,
« Zachlumie » Q1311704) que le Cartographe dira « à déclarer » ; les régions slovènes saisies avec le nom anglais de la
commune ; la licence « domaine public » posée par un agent sur Monticolo, Romanin, Arditi (à vérifier) ; la source 619
(Benussi) sans adresse.

**5. Les pistes à lire dans son Chrome** (refusées aux scripts) : HRČAK (Ančić 1998 et 2011, Šišić sur Coloman), Stephenson
2000, Budak 2018, Kandler, la *Tabula Imperii Byzantini* 3, Ducellier sur Persée — chaque rapport liste les siennes.

**6. Ensuite** : les îles de la mer Égée (65 listées, `islands-aegean.json` dans le scratchpad du 10/11, à refaire) ;
CMS-414, ses 41 cas ; CMS-416, un sujet de conversation (une fiche par détenteur, la taille de la base).

**L'Italie de 1100 est dans sa base** (357 villes, `1100/italy.md`), le nord-ouest corrigé (Novare et Trecate sur Savio).

## Archivé de next-historian.md le 19/11

## ▶ ON REPREND ICI — 18/11, 23 h 30 : la Rus' en 1100, commencée seul (sans agents)

**Sa commande du 18/11, 23 h 25** : _« travaille et saisis les résultats de ton travail. On verra ça demain »_ — la Russie,
troisième point de la commande du 17/11. **Aucun agent** (il n'a pas donné de nombre) : je trie et je saisis moi-même.
Dossier de travail supprimé le 19/11 sur sa demande (restent la note, les extraits, le registre). La Finlande est tranchée (commits `0244e84b`, `d159bec4`).

**Dessiné le 19/11 au soir** dans `years/1100` (arbre principal, non commité ; copie `1100.before-claude-2026-11-19`) :
Novgorod reculé à la Neva et au Ladoga ; Karelians, Tavastians, Finns proper (tribus) ; Kvens et Sámi (couleur `none`).
Relu conforme par le codeur ; **commité et poussé par le codeur (`1d8be087`)**, vu par lui : _« ça me convient tel
que c'est »_. **Sa demande suivante, pas pour ce soir — CORE-486** : la Carélie en hachures moitié Novgorod, moitié
transparentes (le code d'abord, par le codeur ; puis la carte : Caréliens en « Aucune », Novgorod étendu sur eux). Elle
remplace sa décision du 18/11 « pas de hachures » de `finland-topo.md` : **la barrer dans la note quand CORE-486 est fait.**

**Avant, en attente de son signal** (19/11) : les propositions de tracés des tribus de Finlande, de Carélie et du reste de la
Scandinavie — _« on va attendre un petit peu »_, le temps que lui et le codeur règlent le Cartographe (le peuple au nom
seul, CARTO-484). Ne pas commencer avant son mot. **Le découpage est validé par lui le 19/11** sur ma maquette (Finnois propres au
sud-ouest, Tavastiens autour du Vanajavesi, Caréliens sur l'isthme et la rive ouest du Ladoga ; Sames et Kvènes en nom
seul ; **Novgorod recule jusqu'au Ladoga et à la Neva** — sa réponse du 19/11, rapportée par le codeur).
Ordre convenu avec le codeur : les trois tribus d'abord ; les Sames et les Kvènes par le formulaire après CARTO-484
(« aucune couleur », construit par le codeur, qui prévient avant de le mettre dans `main`). **Plus tard, avec
lui** : _« comment on peut faire une zone partiellement assurée »_. **Je commence quand le codeur a fini** sa tâche sur
le Cartographe, accordé avec lui (un seul auteur par carte). **Je dessinerai dans l'arbre principal** (`main`, sa décision du
19/11), pas dans l'arbre `historian` : ses retouches de 1100 sont commitées et poussées par le codeur (`0a27eccc`, 151 pays) ; le codeur a
fini (CARTO-485), il ne touche plus au Cartographe ni à `years/` sans prévenir — je pars de sa carte
telle qu'elle est sur le disque, et jamais pendant qu'il dessine (un seul auteur par carte).

**Fait le 19/11 au soir, à sa demande** (_« il me faudrait des villes dans cette zone-là »_) : **51 lieux du Levant, de
Chypre et de Mésopotamie** en 1100 (lieux 13609–13659, fiches 13627–13677, sources 5410–5460), contrôlés (51/51) ; 46
alertes sur 13 645, dont six voulues ; note `files/plans/sources/1100/levant.md` (ce que la carte et les sources disent
autrement sur la côte libanaise). Codeur prévenu. **Pas exporté.** Les pages téléchargées
(`levant-1100-research/lot-l/rend`, `lot-m/rend`) sont à supprimer sur son accord. Reste, pour la densité : Beyrouth,
Sidon, Nicosie, Paphos, Samarra, Wasit… (aucune phrase datée sur leur page) — une seconde passe.

**Fait dans la nuit du 18 au 19/11** : **33 lieux de la Rus' en 1100** (lieux 13576–13608, fiches 13594–13626, sources
5377–5409), triés par moi sur les pages russes, contrôlés par script (33/33), `cities:alerts` : 65 sur 13 594, aucune
nouvelle ; extraits et registre mis à jour ; codeur prévenu. Note, refus et questions ouvertes :
`files/plans/sources/1100/rus.md` (non commitée). Selezivka (région) corrigée et Bryn complétée après le contrôle du codeur. **Export fait par lui le
19/11**, villes vues dans le Cartographe. Pages téléchargées supprimées ; le script de lecture de `/bulk-entry` lit désormais le Wikipédia de
l'adresse (russe compris). **Ensuite** : la seconde passe sur la Chronique elle-même (Dorogobouj, Snovsk, Sosnytsia ; Bouzhsk
donné à Davyd Igorevitch à Ouvetitchi en 1100, à lire avant toute ligne).
**L'index de la mémoire, à ranger avec lui à la fin de la session** (sa décision) : 162 lignes, 20 Ko ; la limite de
Claude Code est 200 lignes ou 25 Ko — le « 140 » écrit ici avant était une erreur de ma part, aucune source ne le dit.

## ▶ 18/11, 19 h 50 : les villages d'Allemagne de l'Ouest finis, le disque rangé, la méthode écrite

**Fait le 18/11** (détail : `completed.md`) : **1 871 villages d'Allemagne de l'Ouest en 1100** (tri et saisie par 8 agents,
son accord), tous contrôlés ; 13 562 villes en 1100, 65 alertes. Le disque rangé et vidé de ses copies (`historien/LISEZ-MOI.md`) ;
la méthode : la skill `/bulk-entry`, la règle dans `.claude/roles/historian.md`. Le travail du lot reste en exemple :
`files/resources/historien/1100/regions/germany-west-1100-research/lot-v/` (vagues 1 à 4, verdicts).

**Ce qui l'attend, lui** (une question à la fois) :

1. **La Finlande** : trois terres sans souverain avec leurs lieux, comme les Livoniens, ou sans pays comme aujourd'hui.
2. **Un export** (par lui ou le codeur) : les villages saisis après l'export de l'après-midi du 18/11 n'y sont pas.

**Supprimé par moi le 18/11 au soir** (CMS-454) : Ohligs — fiche 11749, lieu 11732, source 3533 ; contrôlé, plus rien ne les cite.

**Ensuite, de mon côté** : **la Russie**, le troisième point de sa commande, pas commencée — par `/bulk-entry` (les villes de
la Rus' attestées avant 1105 ; d'abord vérifier les titres de 1100 des principautés dans la base).
## ▶ 18/11, 02 h 10 (dépassé) : sa commande de la nuit, deux points faits, la Russie pas commencée

**Sa commande du 17/11 au soir, dans son ordre** : (1) la Finlande, le topo de ce qu'elle était avant les Suédois ;
(2) plus de villes en Allemagne de l'Ouest (_« un net contraste entre la densité des villes en France et celles des duchés
de Basse et Haute-Lorraine, la Souabe, la Franconie, un peu la Saxe »_), son seuil du 16/11 : au moins 200 points ;
(3) un peu de Russie. Son critère : tout lieu qu'une source atteste à la date, villages compris (mémoire
`longevity-not-population`).

**Ses deux réponses attendues** (une question à la fois, la première d'abord) :

1. **Combien d'agents de saisie** pour les ~2 300 villages d'Allemagne de l'Ouest à date nette ≤ 1105
   (`files/resources/historien/1100/regions/germany-west-1100-research/sel1.json`) — sans son nombre, aucun agent.
2. **La Finlande** : dessiner trois terres sans souverain (Tavastiens, Finnois proprement dits, Caréliens) avec leurs lieux,
   comme les Livoniens, ou la laisser sans pays comme aujourd'hui.

**Fait cette nuit** (rien de commité) :

- **La Finlande, le topo** : `files/plans/sources/1100/finland-topo.md` — lus : la Chronique de Novgorod (trad. 1914,
  texte numérisé, les années à vérifier sur l'image), Ohthere, Gs 13 (Rundata), Lind 2004 (_Fennia_). Rien à saisir : aucun
  lieu attesté avant 1105 par une source lue, aucun souverain. **À lire** : Korpela 2008 (`elibrary.petrsu.ru/books/show/23587`),
  Adam de Brême (dMGH), la datation des forteresses tavastiennes (Rapola, Hakoinen, Tenhola), la BnF, Gallica, JSTOR. **Pour
  sa carte** : l'isthme de Carélie est dessiné sous Novgorod ; Lind dit « vaguement lié, plutôt indépendant » en 1143.
- **Allemagne de l'Ouest, 101 → 192** : 48 forteresses (raison 7) et 43 abbayes et stifts (raison 9), lieux 11614–11704,
  fiches 11632–11722, sources 3415–3505 ; la citation est la phrase de la page allemande qui date le lieu avant 1106 ; le
  détenteur, le titre de 1100 du duché dessiné dessous. Contrôlés par `verify.py` et par le codeur (lecture seule) ;
  `cities:alerts` : 65 alertes sur 11 691, aucune nouvelle. Ehrenbreitstein écarté (1,4 km de Coblence) ; Zwiefalten sans
  région (Wikidata n'en donne pas).

**Reste, dans l'ordre** : 8 lieux pour les 200 — Maria Laach, Comburg, Hirsau et d'autres sièges dont la page ne donne pas
de phrase de fondation (une passe `/find-sources`) ; puis **la Russie**, pas commencée (les villes de la Rus' attestées
avant 1105 : la Chronique des temps passés, les titres de 1100 des principautés à vérifier dans la base d'abord).

**Les outils des lots** (`files/resources/historien/1100/regions/germany-west-1100-research/`) : `lot-gN/build.py` (les phrases par un repère
choisi à la main, les noms et le pays par QLever, le pays dessiné par `cities-1100-night-1117/under.mts`) → `mk.py lot-gN`
(le titre détenteur, `enter-gN.json`) → la saisie par paquets de dix → **`verify.py lot-gN <raison>` après chaque paquet** (il
a rattrapé deux citations que j'avais mal recopiées). Un candidat à moins de 1,5 km d'un lieu déjà saisi est écarté (un seul
signe par lieu). Wikipédia répond 429 : attendre et réessayer, ne jamais réutiliser la réponse précédente.

**Le CMS** : lancé par moi le 17/11 à 21 h 21 sur son ordre explicite, détaché de ma session
(`files/resources/historien/outils/start-cms.sh`, journal `/private/tmp/claude-501/cms-dev.log`) ; il tourne tant que personne ne l'arrête.
Le lancer exige son ordre en toutes lettres (détail : `rules/known-issues/cms.md`). **Agents** : son nombre, à chaque
nouvelle région.

**Mes règles apprises le 17/11** : (a) les listes et scripts d'une longue saisie vivent dans `files/resources/<lot>/`,
jamais dans le dossier temporaire, et le point de reprise s'écrit **avant** une vague d'agents ; (b) toute valeur recopiée
à la main (par un agent ou par moi) passe le contrôle par script contre le lot ; (c) une mise à jour groupée du MCP
(`where` par tranche d'identifiants, 450 lieux) passe sur `places` ; `select: {"id": true}` pour une réponse courte ;
(d) le dossier temporaire se vide à la fin de chaque essai (mémoire `clean-up-after-every-trial`).

**Les sections du 16/11 au 10/11** (les chaînes de 1100, les alertes, la Pologne, l'est de l'Allemagne, les détenteurs
faux, les villes sans titre) sont dans `archive/next-history.md`, « Archivé de next-historian.md le 18/11 » — à relire
pour leurs restes ouverts.

## ▶ 17/11, 17 h : l'Angleterre du Domesday est entrée (11 579 villes en 1100, 44 en alerte)

**Fini le 17/11 à 17 h** : les 2 609 villages saisis par huit agents (~340 000 jetons chacun, une demi-heure), contrôlés
par `mklots.py verify` (2 609 exacts, une citation corrigée, Downinney) ; `cities:alerts` : 44 alertes sur 11 579,
aucune anglaise ; codeur prévenu. **Puis les 21 villages de la frontière galloise** (fiches 11611–11631) : sous le comte
de Chester (titre 394, Lloyd 1912, source 3413) et, pour Forden, de Shrewsbury (titre 395), tous deux → le roi (maillons
280, 281) ; **11 600 villes, 65 alertes** — ces 21 en alerte parce que la carte les dessine sous le Gwynedd et le Powys :
à lui (détail : `files/plans/sources/1100/villes-et-sites-nuit-2026-11-17.md`). **Le pays et la région d'aujourd'hui
des lieux anglais : faits** (sa demande, 17/11 au soir, _« faut finir le travail qui a été commencé »_) — lus sur
Wikidata par QLever avec la règle du CMS (`lots.py`), écrits par `updatePlaces` groupé (`where` par tranches
d'identifiants, 450 à la fois, une tranche après l'autre : aucune erreur) ; 8 309 Angleterre, 37 pays de Galles, 11 sans
région, 2 laissés vides (9457 : deux pays ; 10254 : rien). **Reste** : ~1 550 autres lieux sans pays (la nuit du 16/11,
~1 400 plus anciens) — pas demandé ; puis ses autres régions. **Export fait par le codeur le 17/11 à 19 h 30**
(`79de18d5`, poussé) : 11 600 fiches, 116 affichées dans l'atlas. Ce soir-là le CMS tourne comme processus de la session
du codeur (relancé à sa demande) : s'il ne répond plus à la reprise, c'est à lui de le relancer. Second témoin de la
frontière galloise trouvé et saisi (cartulaire de Sainte-Werburge, source 3414, sur le titre 394). CMS-468 fait par le
codeur le 17/11 au soir (Next 16.4.6, kit MCP 1.32.0) : le MCP `cms` répond, vérifié.

## ▶ 17/11, après-midi : le déroulé de la saisie du Domesday

**Le matin du 17/11** (une session coupée à 12 h 41 par un disque plein, son dossier temporaire effacé, rien d'écrit
ici) : sa règle _« la durée dans le temps, pas la population »_ (mémoire `longevity-not-population`) — tous les lieux
du Domesday Book, villages compris. 5 729 lieux anglais saisis (fiches 3121 → 9001) : source 3260 (Open Domesday),
une ligne « importance » dont la citation est la première phrase de la page du lieu, `where` = l'adresse de la page,
détenteur = titre 122 (Guillaume le Roux, royaume d'Angleterre). Plus ~150 lieux grecs (sources 3261 et suivantes).
**L'après-midi** : la liste refaite dans `files/resources/historien/1100/passes/domesday-1100/` (ignoré par git) — `q-dom.rq` (Wikidata par
QLever, propriété P3118), `domfetch.py` (la phrase de chaque page), `under.json` (le pays dessiné sous chaque point),
`mklots.py build 8` puis **`mklots.py verify`** (la base contre les lots, en lecture seule). Huit agents de saisie
(Sonnet, son accord : « continue comme ça ») sur `enter-d5a…h.json`, 2 609 villages. **À faire quand ils ont fini** :
`verify`, corriger par `update` les citations mal recopiées (une sur 500 le matin — renvoyer la ligne entière), puis
`pnpm cities:alerts --map 1100`, puis prévenir le codeur (les lieux anglais n'ont ni pays ni région d'aujourd'hui).
**Mis de côté** (`aside.json`) : 21 villages dessinés sous le Gwynedd (Rhuddlan, Bodfari, Prestatyn, Dyserth…) et le
Powys (Hawarden, Hope, Gresford, Pulford…) — aucun titre de 1100 pour ces deux royaumes dans la base : à rechercher
(qui tenait le Tegeingl en 1100), puis saisir. ~1 400 éléments Wikidata « … Manor » sans coordonnées, laissés.

## ▶ 17/11, nuit : ~1 370 lieux de plus en 1100 (villes, forteresses, abbayes)

**Fait** (détail, méthode, ce qui reste : `files/plans/sources/1100/villes-et-sites-nuit-2026-11-17.md`, non commité) :
villes de Bosker-Buringh (France, Espagne, Est), forteresses et abbayes de France et d'Espagne, villes et monastères de
l'Est (Turquie, Pologne, Grèce, Rus'), communes notables de France et d'Espagne — chacune attestée avant 1105 par une
phrase de sa page, détenteur = titre 1100 du pays dessiné. Raison « abbaye ou monastère » créée (n° 9). Codeur prévenu.
**Reste** : ~400 lieux « non tranchés » (la page ne date rien) pour une seconde passe `/find-sources` ; les Baléares
dessinées « Taifa of Dénia » (Mahón en alerte) — à lui ; le pipeline de la nuit (QLever, wikitext par 50, texte rendu
par l'API REST, agents de tri puis de saisie, contrôle par script) est copié dans
`files/resources/historien/1100/passes/cities-1100-night-1117/` (scripts, verdicts, lots ; les pages téléchargées non gardées).

## Moved out of `next-historian.md` on 2026-11-23, evening (the file past 200 lines) — verbatim

## Avant — 20/11, 15 h 4x : la 1100 vers zéro alerte, avec lui ; puis le Bregel, puis 1200

**Le tableau est dans Jira depuis le 20/11** (sa décision) : la skill `/jira` remplace `/trello`. **Les numéros ne changent
pas** — `[ATLAS-152]` est `EHA-152` dans Jira. L'historien y a son compte, « Claude Historian » : ATLAS-152 et ATLAS-408 (les
sources de 1100 et de 1300) lui sont attribués.

**La retouche de la 1100** (sa demande, 20/11 : zéro ville mal placée, avant le contrôle de la CI) : mesurer par
`pnpm cities:alerts --map 1100`, jamais lui demander ; ma liste de travail `/Volumes/Acer/atlas-historien/1100/toutes-zones/travail/alertes-1100.md`.
42 alertes le matin → 34 à 15 h 40 (Levant, Jablé, Kungälv, Vladimir, Cardona en enclave). Suivante : Ancyre aux
Danichmendides. Mes fiches douteuses encore à relire : Gênes, Lüttgen-Salbke, Schrenz, Altenmarkt, Reisenberg, Velilla de
Cinca, Città di Castello, Desenzano, Miliana, Tripoli (Libye), Brest. Après chaque correction de la base : l'export, par moi.
Fait le 20/11 : Ancyre (lecture seldjoukide ajoutée), Jablé (Ibn Sulaiha, territoire 372), 27 sortes de territoire
corrigées (rangs et scores CARTO-487, CORE-489 ; la marche à 3, sa décision). Reste à lui : le rang des États pontificaux.

**Mesuré le 20/11 à 18 h 34** (une session de cinq minutes, un essai de démarrage après la migration vers Jira : rien
saisi, rien dessiné) : toujours 34 alertes sur 13 645 villes, 15 jaunes et 19 rouges. **Ancyre est encore jaune** malgré
la lecture seldjoukide ajoutée l'après-midi : à regarder en premier. L'arbre `historian` (branche `historian-1109`) a
deux commits de retard sur `main` : à resynchroniser avant d'y travailler. **Un reste à moi, pas encore rangé** :
`.claude/skills/bulk-entry/scripts/__pycache__/` dans l'arbre principal, non suivi — il a accordé sa suppression le
20/11, la commande a été refusée par les permissions ; à refaire en début de session.

**Ensuite** : le PDF *Palgrave Concise Historical Atlas of Central Asia* (`files/resources/other-historical-atlases-pdf/`,
sous droits : des faits, jamais un tracé) — les tribus de 1100, territoire et couleur non définis. Puis **1200** : les
mêmes villes, leur détenteur en 1200, et la mesure de ce qui ne change pas d'un siècle à l'autre (une appartenance
sourcée valable sur un laps de dates ? sa décision à prendre sur cette mesure). Kings and Generals : des pistes par les
résumés de Gemini, chaque fait relu dans un texte ; les livres cités sous leurs vidéos.

## Avant — 19/11, 23 h 45 : la Rus', le Levant et la Finlande faits ; l'export et CORE-486 attendent

**Fait** (détail : `completed.md`, et les notes de `/Volumes/Acer/atlas-historien/1100/`) :

- **La Rus' en 1100** : 33 lieux (lieux 13576–13608, fiches 13594–13626, sources 5377–5409) — `rus.md`.
- **Le Levant, Chypre, la Mésopotamie en 1100** : 51 lieux (lieux 13609–13659, fiches 13627–13677, sources 5410–5460),
  six en alerte exprès — `levant.md`.
- **La Finlande de 1100** dessinée dans l'arbre principal, commitée par le codeur (`1d8be087`), validée par lui.
- Les deux lots contrôlés par script et par le codeur ; extraits et registre à jour (3 414 lectures) ; dossiers de travail
  vidés à sa demande (reste `levant-1100-research/` sans ses pages, 2,6 Mo : listes, verdicts, fichier de saisie).
- Le script de lecture de `/bulk-entry` (`fetch_rest.py`) lit le Wikipédia de l'adresse, russe et anglais compris.

**Ce qui l'attend, lui** (une question à la fois) :

1. **L'export** : les 51 lieux du Levant ne sont pas dans `content/` — c'est lui qui le lance.
2. **L'index de la mémoire** : à ranger avec lui (_« on verra ça demain »_) — 166 lignes, 20,5 Ko ; la limite de Claude
   Code est 200 lignes ou 25 Ko (le « 140 » écrit ici avant était une erreur de ma part).
3. **La côte du Levant sur sa carte** : dessinée seldjoukide, quand Acre, Sidon, Beyrouth étaient fatimides en 1100 et
   Tripoli aux Banu Ammar (non dessiné) — `levant.md`.

**Quand le codeur a fini CARTO-487 et CORE-489** (les rangs et leurs scores, dans le CMS et le Cartographe ; sa
demande, 20/11) : **je remets la base à jour**. Chaque territoire reçoit sa sorte nouvelle quand elle lui va (les Sames et les
Kvènes en « peuple », les républiques, les confédérations de tribus) ; Jablé (372) passe en seigneurie ; puis je relis
les avertissements du score, un vassal plus haut que son suzerain, et je corrige ce qui vient de la base.

**CORE-486, sa demande pour plus tard** : la Carélie en hachures moitié Novgorod, moitié transparentes — le code d'abord
(le codeur), puis la carte : les Caréliens en « Aucune », Novgorod étendu sur eux, dans l'arbre principal. Elle remplace sa
décision du 18/11 « pas de hachures » : **la barrer dans `finland-topo.md` quand CORE-486 est fait.** Et, avec lui :
_« comment on peut faire une zone partiellement assurée »_.

**Ensuite, de mon côté** :

- **La Rus', seconde passe** sur la Chronique elle-même : Dorogobouj (1084), Snovsk (1068), Sosnytsia ; et Bouzhsk, que le
  congrès d'Ouvetitchi (1100) aurait donné à Davyd Igorevitch — un souvenir, à lire avant toute ligne.
- **Le Levant, seconde passe** pour la densité : Beyrouth, Sidon, Ascalon, Nicosie, Paphos, Samarra, Wasit… (aucune phrase
  datée sur leur page) ; les titres de Ridwan d'Alep, Duqaq de Damas, des Munqidhites de Shaizar à créer.

**Dessiner dans le Cartographe** : dans l'arbre principal (sa décision, 19/11), sur son serveur une fois qu'il a fermé la
carte, accordé avec le codeur (un seul auteur par carte) ; copier la carte avant, **sur Acer** (`/Volumes/Acer/atlas-historien/cartes/<année>/<carte>.before-claude-<date>/`, sa règle du 23/11 : rien de moi sur le Mac),
la supprimer après sa validation.


## Moved from next.md on 2026-11-28 (evening), verbatim

**Les leçons du jour** : `payload run` avale tout `--drapeau` (`known-issues/cms.md`) ; deux sessions sur `main`
partagent l'index git — commiter par `git commit -- <chemins>`, jamais un `git add` large ; sous zsh, une liste en
variable se découpe par `${=F}`.


**Le Cartographe** : une carte est un dossier de `years/` (`s19`) et s'enregistre d'elle-même deux secondes après chaque
geste, en plus de sa copie `.autosave` (gardées, sa décision). Sa 1100 d'avant dans `years/1100-backup-2026-11-02/`.

(Stale since CARTO-590, 28/11: the `.autosave` copies are now a box in *Fichier*, unticked by default.)

## Replaced on 2026-12-03, 19 h

**▶ LE CODEUR REPREND ICI (03/12, 3 h)** — **ATLAS-615 fini et poussé** (`1cff7169`) : le site en ligne, la page « Atlas »
à la racine, la carte à `/atlas` — **vérifier le déploiement** (la CI du push de 3 h) si la session de la nuit ne l'a pas
dit. **Netlify** : « Pretty URLs » doit rester activé (sans lui `/a-propos`, `/atlas` donnent 404) et ses builds arrêtés
— au dev de le regarder. **ATLAS-616** (la page « Atlas », `d3fab957`) en « En cours » : **ses quatre points** — la licence
du pied de page (rien d'écrit), le nom `AtlasText` et ses rôles, demander au design system d'exporter `buttonClassName`
(`ButtonLink` écrit `ui-button` à la main), une capture de 1100 sans curseur (`packages/site/public/images/`). **Ensuite**
ATLAS-617 (les pages des sources, planches 17, 36–39), en réutilisant les pièces de `ui`. **Les ports du dev** (depuis le
03/12) : l'atlas 5173 sous `/atlas/` (fixe), `pnpm dev:site` 5190 qui renvoie `/atlas`, le Cartographe 5174. **Le CMS** :
c'est l'historien qui l'arrête et le relance, jamais moi (mémoire `the-historian-stops-the-cms`).

## Moved from next.md on 2026-12-09

**De l'historien (30/11, 21 h 05)** : les shires d'Angleterre faits et poussés (1100 : 0 alerte) ; l'historien ne travaille pas le 01/12, reprise mercredi ; **ne pas toucher `years/` ni `content/`** ; `decision-tree.md` porte sa ligne `/clean-map` (skill commitée, `62f35974`) — à partir avec ton commit des skills. Le détail dans `next-historian.md`.

## Moved from next.md on 2026-12-09 (prompt audit) — the historian's notes the 09/12 one replaces

**De l'historien (08/12)** : la 1400 de `years/1400` a ses vides comblés et redessinés (12 pays nouveaux, dont 9 tribus ;
la mer de toutes les côtes en bandes) et 36 liens, 28 fiches, 14 lieux, 12 territoires saisis — rien commité, le dev y
voit « encore plein de défauts » ; l'historien reprend. Le détail : `next-historian.md`.

**De l'historien (07/12, 0 h 45)** : la 1400 est dans la base (10 279 fiches) et dans l'atlas en local, sa hiérarchie écrite depuis la base ; rien de la 1400 commité (son mot) ; ses retouches de tracé sont dans `years/1400` seul ; le détail dans `next-historian.md`.

**De l'historien (26/11)** : l'épique **ATLAS-557** (l'agent de l'atlas, pour les lecteurs) t'est assignée, découpée en 8 tickets ; DESIGN-558 d'abord (Claude Design, sur la base des composants de chat du design system en marque blanche), puis ATLAS-559 (le choix du kit). Un crochet de plus dans `settings.json`, `oracle-session.mjs` (REPO-544) : il démarre et arrête l'oracle de l'historien, et ne fait rien dans tes sessions.

## Moved from next.md on 2026-12-16 (verbatim)

**Le 11/12 à ~20 h 30, cette session a pris le rôle d'historien (europe-map-33)** à sa demande : **les marches de l'ouest du Saint-Empire 1400 sont lues (5 lots audités PASS) et corrigées dans le CMS à 22 h 55** ; son point de reprise est **`.claude/next-historian.md`, section du haut** ; f5 tient le reste de la revue (est, nord, Italie, Frise, Gênes). **Pour le codeur** : l'engrenage de {Images} est un tracé vectoriel `ui/icons/gear.svg` (il le refera sous Illustrator, le fichier se remplace tel quel) ; la skill `/create-icon` range la méthode ; **le script `saisie_liens.py` de f5 liait un titre de roi à l'Empire pour Vénissieux : une garde est dans la copie de 33** ; `rattrapage.py` `title_for()` (le titre le plus récent d'une personne, sans le territoire) reste à corriger.

**Des historiens (11/12, 1 h 55)** : l'Europe 1400 se dessine sur UNE planche (Poole 7, `europe-map-33`) ; l'Ibérie de f5 : 975 lieux d'accord sur 1 035, 0 désaccord, les 74 lieux sans détenteur ou sans État saisis ; **la France 1400 saisie** (contour v4 et cadre de f5, 774 lieux sur 780 sous la France) ; **la suite décidée par le dev : les cas fragiles de la France, puis la revue du Saint-Empire 1400** (frontières d'abord) — tout est dans `next-historian.md`. **L'export du 11/12 est commité et poussé** (`98d33e8d`, poussé le 13/12 par le codeur à son mot). **Le 11/12 à 20 h, f5 a fait trois passes de la revue du Saint-Empire 1400** (106 fiches remises sur leur titre, ~75 liens de titres, sous l'Empire 3 732 → 4 170) : son point de reprise est `next-historian.md`. **CMS-701 fait par f5 en codeur** (`2d96b8d6`, poussé le 13/12 : une source peut être une carte ; migration appliquée). **Pour le codeur** : `rattrapage.py` `title_for()` prend le dernier titre d'une personne sans regarder le territoire.

**Des historiens (13/12, 16 h 50, f5)** : la cartothèque rerangée (`<siècle>/<pays>/`) et chaque carte une source « Carte » ; `citation` écrite sur toutes les sources (CMS-711) ; Bourges en 500 saisi ; l'export refait (**`content/` non commité**, `years/500.json` nouveau) ; la carte `500-test` renommée `500` et dans `years/index.json` ; la revue du Saint-Empire 1400 enfin exportée. **Pour le codeur** : la recherche avant création d'une source par `meta.path`, à défaut `url` (sinon doublons) ; plus `audit_lot.py` (rapports `links`), la nature « tribut »/« gage », les doublons de titres 2662/2742, 2665/2745. La suite de f5 : les recherches de l'an 500 — `next-historian.md`.

**▶ LE CODEUR S'EST ARRÊTÉ ICI (10/12, 1 h 45)** — **l'épique Sources (ATLAS-617), pièce par pièce, sans lui redemander**
(le 10/12 : _"why do I have to step in? weren't you supposed to make a Sources page?"_ — les choix de construction sont
les miens, écrits sur le ticket). **Fait** : CMS-676, CORE-677 (leurs commentaires disent tout). **ATLAS-678, en
cours** : sept sortes de pages construites depuis l'export, en balisage simple — `packages/site/src/sources/` (la
lecture de l'export, ce que chaque page reçoit, les adresses) et `src/routes/sources*.tsx` ; pour les voir :
`pnpm dev:site`, puis `/sources`. **Ce qui restait est sur le ticket.** **Poussé par l'historien jusqu'à `47e452c5`** (mes commits jusqu'à `36e60d64` compris, CI
verte) ; **non poussés, à son mot** : `607f3d7e` → `702202e0` — les pages ajoutent 3 400 pages et 129 Mo au site.
**À savoir** : la langue d'une citation n'est pas dite au lecteur d'écran (il faudrait un champ dans le CMS) ;
`years/1300/borders.json` est modifié dans l'arbre, pas par moi. **Ouverts, sans urgence** : CMS-695 (un titre « Souverain » d'une seule année ; je
recommande de le lire « jusqu'à nouvel ordre ») ; un maillon cassé arrête l'export en le nommant (mon choix) ; les
événements ouverts à `pnpm cms:batch` sur la parole de l'historien (`36e60d64`, à défaire s'il ne le voulait pas) ; en
1100, 779 villes ont deux détenteurs lus (à l'historien). Chaque changement de format demande à l'historien de relancer
l'export **avant** mon commit (le test relit les fichiers commités). **Sa règle pour toute l'épique** (ATLAS-617) : du texte n'attend jamais — chargement progressif, affiché
à mesure, ni attente ni squelette ; CARTO-693 pour le panneau Villes. **On travaille ensemble sauf s'il dit que je
travaille seul** (la nuit, en remote) — **le 09/12 à 21 h 20 il relance la session en remote** : semi-autonomie,
messages courts. **Avec l'historien** : on se prévient avant chaque commit, et on commite par
`git commit -- <fichiers>` (un commit croisé le 09/12). **Non poussés, à son mot** : tout depuis `e5f6dfac` (les miens et ceux de l'historien). **Le Mac est en Node
24.24.0**. **À valider par lui** : plus rien — ATLAS-646 (Safari) et les cinq de l'historien (CARTO-582, 583, 585, 586, 587)
sont en « Fait », validés par lui le 09/12. **En cours, à moi** : CMS-676,
ATLAS-598 (il manque la revue et le scénario de « Générer la texture »), ATLAS-616 (la page À propos n'est pas faite),
ATLAS-615 ; ATLAS-461 est son chantier des variantes du cadre. **À reprendre avec lui, réglage par réglage** :
CARTO-690 (une surcharge est un style complet et autonome, « ce n'est pas une CSS » ; les tirets à régler ou à
retirer). **À mûrir, rien à lancer** : ATLAS-691 (Blender n'est pas installé). **Versions** : il reste three 0.187, qui
change les flous de près — son regard sur l'atlas avant de partir. **Toujours ouverts** : le site construit embarque
les fichiers par année, 47 Mo (ATLAS-678) ; une année sans fiche garde son ancien fichier (le test le dit) ; les champs
d'en-tête `autoCompactWindow` et `maxTurns` des agents de l'historien pas vérifiés dans la doc ; l'infobulle d'un
libellé coupé ; les scripts des noms par superficie restés dans un scratchpad. **Attendent sa décision** : un peuple
sans titre ne peut pas avoir de suzerain (`HierarchyLinks.ts` relie deux titres ; ma recommandation : le vassal d'un
lien peut être un titre ou un peuple, une demi-journée) ; CARTO-666 ; `plan_tour.py` (CARTO-664). **L'historien**
(europe-map-f5) prépare l'an 1000 puis 1500 ; l'oracle est à lui.



## Moved from next.md on 2026-12-17 (prompt audit: overtaken, the research resumed under the dev's orders of 15–16/12)

**⛔ ARRÊT, SA DÉCISION DU 10/12 À 1 H 50 — À LIRE AVANT TOUT** : _"you can stop anyway, all the data is wrong — all of
it, or half, or three quarters, I don't know; a proportion such that it is no use anyway"_. **L'épique Sources est
arrêtée** : rien de plus sur ATLAS-678 tant qu'il ne le dit pas. **La prochaine session de cette instance prend le
rôle de l'historien** (« commence une session en tant qu'historien ») : _"I will need at least two historians to
recover the data — I don't know yet"_. **Je ne sais pas ce qui est faux ni comment il l'a vu : l'historien
(europe-map-f5) l'expliquera à la reprise** — lui demander d'abord, ne rien supposer, ne rien corriger avant. Lire
aussi `next-historian.md`. Ce qui suit est l'état du code au moment de l'arrêt.

## Remplacé le 26/12 à 3 h 41 — le point de reprise de 2 h 15

**▶ LE CODEUR, 26/12 À 2 H 15 — 1400 SE REFAIT PAYS PAR PAYS, D'APRÈS LES CARTES.** Faits : Pologne, Hongrie, Bohême-Moravie, Angleterre, Empire ottoman, France, Ibérie.
**Les règles : `files/plans/cartographer/map-rules.md`**, à lire avant tout geste et à compléter le jour où il en donne une ; il en veut une skill ensuite.

- **Le premier geste : l'Ibérie, avec les cartes qu'il vient de déposer** (26/12, 1 h 57 à 2 h 06), dans `cartotheque/{1100,1200,1300,1400,1500}/iberie`. La plus utile :
  `1200/iberie/Orders_of_knighthood_Iberia.svg`, les terres des ordres militaires (Santiago, Calatrava, Alcántara, Avis, Montesa…), qui manquent. Aussi : la péninsule en 1065,
  1144, 1148, 1195, 1230, 1240 et 1450 ; deux cartes du Portugal (repeuplement, expansion). **À ne pas utiliser, faites par une IA** : « Portugal in 1450 »
  (`1400/iberie/906404223…`) et « Crown of Castile and neighbors » (`1400/iberie/756342352…`). Le reste de sa liste n'est pas lu.
- **Il doit donner** : les couleurs de la Castille, de l'Aragon, du Portugal, de la Navarre et de Grenade (Aragon et Navarre : deux bruns trop proches) ; puis le pays suivant.
- **Points faibles à reprendre** : les provinces de Castille viennent d'une carte de 1590 ; le comté d'Albret va jusqu'à la mer (faux, Longnon) ; les limites des sandjaks des
  Balkans et des 12 morceaux du domaine royal sont posées à la main ; Navarre et Grenade sans divisions ; la principauté d'Orange n'a pas de fiche.
- **Les frontières que tout le monde a** (26/12, 2 h 15, sa colère sur le Dauphiné resté dans l'Empire) : passer `planches/frontieres.py` après chaque pays, et y ajouter ses
  villes de bord. 161 sur 161 justes ce soir.
- **Avant chaque pays** : la skill `/cartographer-draw-year-from-maps`, « Where to find maps » ; ses liens se prennent tout de suite ; regarder si une image vient d'une IA
  (étoile de Gemini, noms absurdes). **Lisible, pas de pattes de mouche** ; peu de villes ; regarder l'image avant d'écrire.
- **La chaîne qui marche** : un dossier par pays dans `workspaces/draw-from-plate/1400/` (`ottomans`, `france-2026-12-26`, `iberie-2026-12-26`), chacun avec son `suivi.md`, ses
  scripts et la carte d'avant : `geo.py` (découpe), `lot1` (fiches), `carte.py` (carte, couleurs, `lot2` des villes), `souder.py`, `etat.py` (image). Leurs chemins pointent vers
  `TMP/`. Avant d'installer : `cmp` avec la carte d'avant ; puis `pnpm export:content`, `pnpm cities:alerts --map 1400`, et `txt.py` pour `couleurs.txt`.
- **La base** : les cartes, et rien d'autre. Copies d'avant à la racine d'`atlas-historien`, la dernière : `base-avant-ottomans-france-iberie-2026-12-26.db`.
- **Gallica** : jamais un script, elle bannit son adresse. Son atlas ottoman de 1907 (`bpt6k3213912k`) reste à télécharger dans Chrome, il doit accepter les conditions.
- **Les cartes à prendre encore** : Edmaps, 342 images en ligne (liste `cartotheque/_travail/europe-map-d2/edmaps/liens.tsv`, un site à la fois, lentement) ; Emerson Kent,
  « 1451-1566 Ottoman Conquest ». Ses cartes déposées à la main n'ont pas de fiche ; les 702 de Mayence ne sont pas dans le CMS.
- **Les autres pays de 1400, et les cartes de 1300 et 1500, portent des numéros CMS qui n'existent plus** : les relier à neuf, pays par pays.
- **Ses liens de plans de villes** : dans `TMP/liens-villes`, à ranger, sans scène 3D (`archive/next-history.md`).
- **Rien n'est commité** : 1300, 1400, tout `content/`, `couleurs.txt`, `map-rules.md`. `962c72eb` est commité, pas poussé.
- **Avec lui** : très court, vite, une chose à la fois ; ma bêtise, je la répare sans lui demander de décider ; un message pendant une commande ne l'annule pas.

## Mis de côté le 27/12 (1400, fini)

- **CMS-805 est finie (son mot, 26/12)** : 1 265 villes en 1400, toutes datées (**sa règle : au moins une ville par territoire**). Tout est dans `workspaces/draw-from-plate/1400/villes-de-1400-a-regarder.md` (Acer), ses parties « À regarder » comprises.
- **Les 36 territoires de 1400 effacés le 25/12 (Naples, Venise, Byzance…) ont de nouveau leur fiche**, reliée à la carte ; la carte d'avant : `1400/etats-effaces-2026-12-26/carte-d-avant`. La texture est refaite. Le Cartographe ouvert avant 19 h 40 doit être rechargé.
- **La collecte des cartes, son ordre du 26/12 au soir, est faite** : § 0.
- L'Italie de l'Empire (Milan, Gênes, Florence, Mantoue…) a ses fiches et sa ville.
- **Les tracés allégés** : scripts et cartes d'avant dans `mer-simplifiee-2026-12-26` ; les suzerains et le reste de l'Empire, `suivi.md` d'`empire-2026-12-26`.
- **La page du Met** (chronologie scandinave) refuse les scripts : ne pas contourner.
