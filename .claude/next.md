# Next — the resume point

> Loaded at session start (CLAUDE.md `### Next` → `@next.md`). **The list of tasks is the board** — Jira since
> 2026-11-20, https://europehistoricalatlas.atlassian.net/jira/software/c/projects/EHA/boards/3, through the `/jira`
> skill (Trello from 2026-10-17 until then; the dev deleted that board on 2026-11-20). This
> file holds only where we stopped, what is mid-flight, and the context that is not a task. Its former
> content, task lists included, is in `archive/next-history.md`, verbatim.

**▶ L'HISTORIEN (europe-map-ad), 23/12 à 2 h 20** — la France 1400 recherchée par territoires et corrigée, rien de saisi ; le dev veut des cartes, pas de listes à lire ; son point de reprise est `next-historian.md`, section du 23/12.

**▶ LE CODEUR, 23/12 au soir — TOUT EST COMMITÉ SUR `main`, PAS POUSSÉ ; LE DEV N'A RIEN ESSAYÉ.** Il est en remote et veut avancer sur
d'autres sujets ; on itérera sur la boîte après son essai.

### 1. La synchronisation (CARTO-794, CMS-796, CMS-797)

- **Fait et relu en deux tours** : la boîte « Synchronize polity », la couleur d'un territoire, les fiches au nom proche contre les doublons
  (`core/data/similarTerritories.ts`), la règle du suzerain (CMS-797). Le scénario : `s27-synchronize-polity.md`.
- **Reste, à lui** : l'essai. Relancer `pnpm dev:cartographer` avant, le CMS allumé. Clic droit sur une entité, « Synchroniser avec le CMS… » :
  (1) une entité non reliée montre les fiches au nom proche ; (2) « Suzerain » coché côté carte est le même des deux côtés à la réouverture.
  Les tickets restent « En cours » jusque-là.
- **Mon choix, à lui confirmer** : « Edit polity » relit le CMS à l'ouverture ; s'il ne répond pas, une ligne le dit, sans alerte. Et les choix
  d'avant : les titres « Carte » et « CMS » ; la valeur identique affichée tout de suite.
- **À voir dans le navigateur** : après « Relier », où va le clavier.
- **Reste dans le ticket** : la liste pour toute une carte (« Check this year ») ; les 76 noms en double, triés avec l'historien et montrés au dev.
- **Ses règles** : on relie par identifiant (Wikidata, sinon le numéro du CMS), jamais par le nom ; le nom propose, l'auteur relie. **Une seule
  interdiction** : une case cochée désactive celle d'en face. Le suzerain de la carte remplace celui d'un livre : la lecture s'arrête l'année
  d'avant, ou va entière à la corbeille si elle commence la même année.
- **Où c'est** : `core/data/politySync*.ts` ; `cms/src/sync/` ; dans le Cartographe, `cmsTerritorySync.ts`, `cmsSync.ts`, `SyncPolityDialog/`.

### 2. L'ordre du travail sur les cartes (CARTO-790)

| ordre | quoi | ticket | état |
| --- | --- | --- | --- |
| 1 | La synchronisation carte et CMS | CARTO-794 | commitée, à essayer |
| 2 | Le troisième menu, pour les entités politiques | CARTO-795 | commité (`e07506e4`), à essayer ; ses choix à confirmer sont sur le ticket |
| 3 | 1300, 1400 et 1500 reliées au CMS : 379/467 (24/12), 293/451, 185/454 | CARTO-790 | 1300 : 22 à trancher par lui, 66 sans fiche ; puis 1400 et 1500 de la même façon |
| 4 | Dessiner les divisions de chaque pays | CARTO-793 | en cours ; Hongrie et Italie de 1500 faites |
| 5 | Remplacer les anciennes cartes, puis dessiner 1200, 1100, 1000 | CARTO-790 | pas fait |

### 3. Ce qu'il doit trancher

- **1300, les 22 entités à trancher** : la page `1300-a-relier.html`, avec le tri et les cartes d'avant, dans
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
  pourquoi `chasse_zone.py` est mort sans message le 23/12 à 10 h 28 et 11 h 02.
  Commités le 23/12 sur son ordre, pas relus par `/review`.
- **REPO-786**, le contrôle des skills : le tableau le dit « Fait » ; les étapes 4 et 5 du plan (`files/plans/skills-quality/system.md`) ne le sont pas.
- **Wikidata** : les lectures n'ont ni pause ni nouvel essai ; le remède attend sa réponse.
- **Dependabot** : 91 alertes, PR #35 (pillow 13), avec `/repo-version-manager`.
- **À régler** : EHA-765 et CARTO-769 « En cours » alors que leurs PR sont fusionnées ; l'arbre `coder-2` à retirer ; les cartes qu'il a déposées dans
  `cartotheque/1400/` (italie, hongrie, HRE, pologne, danemeark) à ranger avec lui.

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

**Décidé par lui, à garder en tête** : l'importance qui ordonne la carte est **politique**, et au Moyen Âge le religieux en est
(_« le religieux et la politique, c'est la même chose »_) ; le Saint-Empire **n'a pas de capitale** ; le zoom est **un défilement à
crans** (_« des scroll top »_), plus rien de progressif sauf le rayon des noms ; **le nom du pays prime** sur un point sans nom.

**Pour faire ou régler une icône** : la skill `/make-event-icon` (une image plate se dessine dans un cadre 44 × 44). **Jamais de backtick, de `$(` ni de `$` dans un `perl -e` ou un `sed`
entre guillemets doubles** : le 27/10, ça a lancé le seed sur sa base — éditer par l'éditeur.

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
