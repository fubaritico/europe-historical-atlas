# Next — the resume point

> Loaded at session start (CLAUDE.md `### Next` → `@next.md`). **The list of tasks is the board** — Jira since
> 2026-11-20, https://europehistoricalatlas.atlassian.net/jira/software/c/projects/EHA/boards/3, through the `/jira`
> skill (Trello from 2026-10-17 until then; the dev deleted that board on 2026-11-20). This
> file holds only where we stopped, what is mid-flight, and the context that is not a task. Its former
> content, task lists included, is in `archive/next-history.md`, verbatim.

**▶ L'HISTORIEN (europe-map-ad), 23/12 à 2 h 20** — la France 1400 recherchée par territoires et corrigée, rien de saisi ; le dev veut des cartes, pas de listes à lire ; son point de reprise est `next-historian.md`, section du 23/12.

**▶ LE CODEUR, LA PROCHAINE SESSION : LA CHASSE AUX CARTES, DE 1200 À L'EMPIRE ROMAIN (CARTO-800). Seul, sans rien lui demander.**

### 0. La chasse aux cartes — son ordre du 24/12

- **Une seule chose à faire** : rassembler le plus de cartes possible, de l'Europe entière et de chaque pays, pour 1200, 1100, 1000, puis en
  remontant siècle par siècle jusqu'à l'Empire romain (100). Pas de dessin, pas de question.
- **Pourquoi beaucoup** : pour confirmer ou opposer les cartes entre elles, comme en 1400 et 1500. Le but par siècle et par région : au moins
  deux cartes d'auteurs différents, une générale et une qui montre les divisions du pays.
- **Commencer par** `cartes/cartotheque/couverture.md` et le registre (1 967 lignes le 24/12) : ne pas retélécharger ce qui y est (md5).
- **Les cartes qui montrent chaque année, le 24/12** (en gras, les vrais trous) :

| année | en tout | à calquer | Europe | où il manque des cartes |
| --- | --- | --- | --- | --- |
| 1200 | 288 | 111 | 68 | **Rus' 5**, Maghreb 3, Moyen-Orient 4 |
| 1100 | 245 | 96 | 50 | **Rus' 6**, Scandinavie 8, Empire de l'est 8, Maghreb 5 |
| 1000 | 250 | 118 | 58 | **Levant 0**, Scandinavie 6, Empire de l'est 8, Maghreb 3 |
| 900 | 192 | 69 | 44 | **Levant 0**, Hongrie-Pologne 5, France 6, Empire de l'est 6, Scandinavie 7 |
| 800 | 173 | 72 | 52 | **Levant 0**, **Hongrie-Pologne 2**, **France 3**, Scandinavie 4, Rus' 4 |
| 700, 600, 500 | 142, 141, 116 | 53, 67, 65 | 36, 44, 40 | **Germanie, Scandinavie, Hongrie-Pologne, Levant : 0** ; Rus' 3-4 |
| 400 à 100 | 84, 70, 78, 79 | 56, 58, 58, 63 | 20 à 33 | **Germanie, Scandinavie, Hongrie-Pologne : 0 ou 1** ; Gaule 2, Ibérie 1-2, Rus' 0-3, Balkans 1-4 |

- **Avant 800, chercher sous les noms de l'époque** : Germania Magna, Gallia, Hispania, Dacia, Pannonia, Sarmatia, Scythia, les provinces et les
  diocèses romains, les peuples germaniques, slaves, baltes et finnois, les Avars, les Khazars.
- **Où chercher** : Google Images pays par pays et siècle par siècle, dans la langue du pays aussi ; Commons par catégories ; les pages Wikipédia
  de la période ; Emerson Kent, David Rumsey, les atlas anciens numérisés (archive.org, Polona, Gallica). La liste complète :
  `/cartographer-draw-year-from-maps`, `references/details.md`, « Where to find maps ».
- **Comment ranger** : `/research-archive-map-sources`, une carte à la fois ou un atlas entier, la fiche et la licence à chaque fois ; prévenir
  l'historien (europe-map-ad) avant d'écrire dans le CMS, ses chasses tournent sur le même disque.
- **À la fin** : un compte rendu court, siècle par siècle, ce qui est ajouté et ce qui n'existe pas ; `couverture.md` refaite.

### 1. Ce qui l'attend, lui, sans urgence

- **La clé Netlify** : refusée le 24/12 (créée le 24/09, sans doute expirée). Le site tient, plus aucune mise en ligne ne passe. Il en crée une
  autre, `! gh secret set NETLIFY_AUTH_TOKEN`, puis je relance la mise en ligne (`gh run rerun 51482232941 --failed`).
- **Les six fusions de fiches en double** : il doit répondre à l'historien dans la session europe-map-ad ; son accord par moi ne suffit pas. La
  liste : `workspaces/enter-in-cms/doublons-territoires-2026-12-24.md`.
- **L'essai** de la boîte et du menu, après avoir relancé `pnpm dev:cartographer`, le CMS allumé : (1) clic droit sur une entité non reliée,
  « Synchroniser avec le CMS… » : les fiches au nom proche ; (2) « Suzerain » coché côté carte, le même des deux côtés à la réouverture ;
  (3) le panneau replié, « Propriétés… » du menu s'affiche. CARTO-794, 795, CMS-796 et 797 restent « En cours » jusque-là.
- **À confirmer** : « Edit polity » relit le CMS à l'ouverture ; « Importer des pays… » quitte Fichier pour le menu.
- **REPO-799** reste « En cours » jusqu'à ce qu'iberie-02 et iberie-07 aillent au bout (l'historien le dira).
- **Ses règles de la synchronisation** : on relie par identifiant, jamais par le nom ; une seule interdiction, la case d'en face ; le suzerain de
  la carte remplace celui d'un livre, dont la lecture s'arrête l'année d'avant ou va entière à la corbeille. Le scénario : `s27`.

### 2. L'ordre du travail sur les cartes (CARTO-790)

| ordre | quoi | ticket | état |
| --- | --- | --- | --- |
| 1 | La synchronisation carte et CMS | CARTO-794 | commitée, à essayer |
| 2 | Le troisième menu, pour les entités politiques | CARTO-795 | commité (`e07506e4`), à essayer ; ses choix à confirmer sont sur le ticket |
| 3 | 1300, 1400 et 1500 reliées au CMS : 382/467 (24/12), 293/451, 185/454 | CARTO-790 | 1300 : 19 à trancher par lui, 66 sans fiche ; puis 1400 et 1500 de la même façon |
| 4 | Dessiner les divisions de chaque pays | CARTO-793 | en cours ; Hongrie et Italie de 1500 faites |
| 5 | Rassembler les cartes, de 1200 à l'Empire romain | CARTO-800 | **la prochaine session** (§ 0) |
| 6 | Remplacer les anciennes cartes, puis dessiner 1200, 1100, 1000 | CARTO-790 | pas fait |

### 3. Ce qu'il doit trancher

- **1300, les 19 entités à trancher** : la page `1300-a-relier.html`, avec le tri et les cartes d'avant, dans
  `workspaces/draw-from-plate/1300/relier-au-cms-2026-12-24/`. La méthode : le script propose (`similarTerritories`), je relis une par une, jamais
  un lien écrit sur le nom seul. Les fiches en double du CMS sont chez l'historien.
- Le moment de l'échange des cartes ; ma proposition : quand la nouvelle est fonctionnelle.
- Florence, Sienne et Lucques ont la même couleur en 1500, parce que 1200 la leur donne.
- `packages/cartographer/src/ui/icons/checked.svg` est à lui, ajouté le 23/12 : lui demander si c'est la coche de la boîte ; elle n'est pas utilisée.
- Ne pas exporter la base (`known-issues/cms.md`).

### 4. Où sont les choses (sur Acer)

- La skill : `/cartographer-draw-year-from-maps`, une liste à cocher par carte. Celle de 1500 : `workspaces/draw-from-plate/1500/suivi.md`.
- Les cartes : `years/<année>-sans-gisco/`, hors de git ; leurs faiblesses sont dans leur `sources.txt`.
- Les scripts : 1300 — `workspaces/draw-from-plate/1300/carte-de-1300-2026-12-23/scripts/` ; 1500 — ils tournent depuis `TMP/cartes-1500/europe/`
  (installée : `asm/sortie23`), copie dans `workspaces/draw-from-plate/1500/carte-de-1500-2026-12-23/`.
- Le contrôle des formes : `workspaces/cartographer-draw/planches/formes.py`. Les couleurs : `workspaces/cartographer-draw/couleurs/couleurs.py`
  (désature toute nouvelle carte) ; les couleurs d'avant : `avant-gris-2026-12-23/`.
- À vider, sur son accord : `TMP/europe-1400-b`, `TMP/europe-1500`. `TMP/cartes-1300`, `cartes-1500` et `controle-formes` servent encore.
- Le disque s'est débranché seul le 23/12 à 3 h 03 : le câble ou le boîtier est à regarder.

### 5. Les autres chantiers du codeur, en attente

- **REPO-788** : reporter dans `saisie_periodes.py`, avec leurs tests, les corrections de l'historien (la version la plus complète :
  `workspaces/find-sources/1400/t-iles-britanniques/resultats/correction/saisie_zone.py`). Pas pendant une chasse : l'Ibérie tourne. Chercher aussi
  pourquoi `chasse_zone.py` est mort sans message le 23/12 à 10 h 28 et 11 h 02. Commités, pas relus.
- **REPO-786**, le contrôle des skills : le tableau le dit « Fait » ; les étapes 4 et 5 du plan (`files/plans/skills-quality/system.md`) ne le sont pas.
- **Wikidata** : les lectures n'ont ni pause ni nouvel essai ; le remède attend sa réponse.
- **Dependabot** : 91 alertes, PR #35 (pillow 13), avec `/repo-version-manager`.
- **À régler** : EHA-765 et CARTO-769 « En cours » alors que leurs PR sont fusionnées ; l'arbre `coder-2` à retirer ; les cartes qu'il a déposées dans
  `cartotheque/1400/` (italie, hongrie, HRE, pologne, danemeark) à ranger avec lui.

**▶ En sommeil, dans `archive/next-history.md`, « Mis de côté le 24/12 »** : Paris 1200 en 3D (passe 11) · ATLAS-759 · le programme REPO-750 ·
l'interstitiel et l'écran d'erreur (ATLAS-523, ATLAS-394) · l'erreur React #418 en ligne · ses décisions sur l'importance, le zoom et les icônes.

## ▶ Depuis le 24/11 — les rôles et l'autonomie

**Les données sont à l'historien, toute la chaîne** (le dev, 24/11 ; `roles/coder.md`, mémoire `data-chain-is-the-historians`) :
recherche, saisie, export, son commit, sa fusion et le push. Je n'exporte plus, ne commite plus d'export, n'écris plus de
donnée du CMS ; je lui demande une pause avant une migration ou une relance du serveur, rien d'autre. **Je n'avance seul que s'il me le dit**
(le dev, 09/12 : la nuit, quand il va se coucher, ou en remote ; sinon on travaille ensemble, l'approche confirmée d'abord). **Depuis le 27/11 au soir : tout dans `main`, plus d'arbre par ticket** (sa règle, mémoire
`everything-in-main-no-tree-per-ticket`).
**À la reprise** : `ListAgents`, et dire à l'historien que je suis la nouvelle session du codeur.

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
| site  | **https://europe-historical-atlas.netlify.app** — 1100 à 1400 publiées (la 1400 le 09/12, `bc3f7436`)                        |
| CI    | huit jobs — validate ×4 (lint, type-check, test, format), build, sonarqube, quality-gate, deploy — **verte depuis le 21/10, sous Node 24** |
| Sonar | `europe-historical-atlas` sous l'organisation `fubaritico`                                                                                 |

**Dernier contrôle des versions** : 2026-12-09 — 45 à jour proposées, **les 8 alertes Dependabot fermées** ; montées le
jour même : sécurité, mineures, correctifs, Payload 3.95 + Next 16.5.1 (le Mac en Node 24.24.0), jsdom 31, fontkit 3,
TypeScript 5.9, Storybook 11 ; restent three 0.187 (le regard du dev sur l'atlas), ESLint 10 (bloqué par trois greffons),
TypeScript 7, `@types/node` 26, graphql 17 — rapport `files/versions/2026-12-09.md`. Avant : 2026-12-04 (41 proposées,
aucune montée), 2026-11-06 (35 proposées, rapport du même nom), et le 17/11 (CMS-468) Next 16.4.6 et le kit MCP forcé en 1.32.0.
**Dernier audit des instructions** (`/doctor prompt-audit`, une fois par semaine) : **02/12**, ses 45 corrections appliquées sur son « fais ce qu'il y a à faire, range » (rapport `files/prompt-audit-2026-12-02.md`,
`e971d712` ; ses points laissés à son arbitrage y sont) ; refait le **09/12** (douze constats, tous des faits périmés ou des règles en conflit ; ses deux arbitrages : le CMS sans contrainte, seul seulement s'il le dit) ; refait le **17/12** (trois faits périmés corrigés) ; refait le **22/12** sur les skills des 21 et 22/12 (17 constats, ses corrections appliquées, `6f7ab606` ; restent sept points « à trancher » par lui, dont le serveur du CMS dans `research-enter-in-cms` et la cartothèque de `research-find-sources`) ; **le suivant est dû le 29/12** (`/doctor prompt-audit`).

**Trois faits de structure à ne pas re-découvrir** : _flat config n'a aucune cascade_, donc la config d'un
paquet **réimporte** la racine et ESLint résout **une** config depuis le **répertoire courant** — d'où un
`lint` par paquet · `core` tourne sous **`node`** parce que jsdom lui prêterait un `document` que la
production n'a jamais · la **couverture est fusionnée** par `scripts/merge-coverage.mjs`, parce que chaque
paquet écrit `SF:src/…` et que Sonar résout depuis la racine (sinon **0 % sans erreur**).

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
