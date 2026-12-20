# Next — the resume point

> Loaded at session start (CLAUDE.md `### Next` → `@next.md`). **The list of tasks is the board** — Jira since
> 2026-11-20, https://europehistoricalatlas.atlassian.net/jira/software/c/projects/EHA/boards/3, through the `/jira`
> skill (Trello from 2026-10-17 until then; the dev deleted that board on 2026-11-20). This
> file holds only where we stopped, what is mid-flight, and the context that is not a task. Its former
> content, task lists included, is in `archive/next-history.md`, verbatim.

**▶ LE CODEUR, 20/12 à 01 h 15** — session passée sur un essai hors chantier : Paris vers 1200 en plan-relief dans
Blender, `files/spikes/paris-1200/` (non commité ; la carte sous droit d'auteur et les rendus y sont hors de git).
**Reprise : son `NEXT.md`** — le Louvre à réorienter d'après les plans du dev (`~/Desktop/plans reliefs/lot2/`), la
texture du sol, le relief à vérifier, les forêts au loin. Le dev n'a pas décidé d'en faire un chantier, et l'essai n'a
pas de ticket. Tout ce qui suit est toujours vrai : rien du code de l'atlas n'a été touché depuis le 18/12 à 19 h 58.

**▶ LE CODEUR, 18/12 à 19 h 58 — où on en est** (le dev a clos la session, à bout ; sa référence d'exigence est
l'image gardée en mémoire, `exigence-2026-12-18.png` : la frise et la liste des siècles telles qu'il les a validées).

- **L'arbre du dev est sur la branche du labo** `feat/atlas-759-essai-la-carte-recadree-sur-les-deux-captures-du-dev-et-le-cache-de-tuiles-des-cartes-voisines`
  (PR #5), sur son ordre — pas `main`. L'historien en est prévenu. Le dire en revenant sur `main`.
- **La branche, un commit par sujet, poussée** (`--force-with-lease`) : `465880c3` le recadrage et ATLAS-640/641 ;
  `20cc5d70` la frise (cadre « Carrés aux angles », cachée au départ et sa glissade, calage au pixel, stories) ;
  `8d3d09cd` le sélecteur des siècles (capsule 36 px, chevrons, « ᵉ », liste centrée sur l'écran, focus). Cherry-pick
  sur `main` : la frise seule passe, le sélecteur seulement après elle (vérifié par patch, pas compilé).
- **Sa règle du 18/12 : il regarde en dev avant que je pousse** ; et tout se vérifie à l'œil et à la mesure dans son
  atlas avant de le lui dire (pixels entiers, encre centrée), jamais de mémoire.
- **Non fait** : `/review` sur les deux derniers commits (il l'a écartée) ; les raccords du panneau avec la capsule ne
  lui plaisent pas — il compte faire les maquettes lui-même.
- **Ses deux réponses attendues** n'ont plus d'objet : « Entrelacs » garde son nom, la boîte de la frise porte
  « Carrés aux angles ».
- **Reste à 759** : la coupe du relief faite par la chaîne depuis une config versionnée des coins (le script
  `files/spikes/crop-frame/` reste un essai à la main) ; la mesure 1100 → 1400 → 1100 sur `main` et la branche, machine au
  calme (l'oracle réindexe encore). La frise entière : ATLAS-358 (lié).
- **ATLAS-759 est en « Fait » sur le tableau** alors que son travail continue : relevé au dev, statut à lui.
- **Sur `main`, non poussé** : CORE-486 (`f82246f3`) ; la donnée de 1100 (les Caréliens) reste à lui.
- **Dans l'arbre, pas à moi** : `packages/site/src/root.tsx` (une balise `<title>`), les fichiers de l'historien et de session.
- **Toujours vrais d'avant** : ATLAS-643 (sa décision attendue), les 11 tickets passés en « Fait » et 7 épiques au Backlog
  sans son ordre le 17/12 (à revoir avec lui), CARTO-749, l'épique CORE-738, le chantier des performances — le détail
  est dans `archive/next-history.md` et sur le tableau.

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


**Le rappel de CORE-486** (sa demande, 19/11) est tenu : il l'a lancé le 17/12 au soir ; le code est fait, la donnée de la
Carélie lui reste. **Sa mémoire de fichiers** : effacée par lui le 17/12, ses mots seuls, à ne plus toucher.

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
`e971d712` ; ses points laissés à son arbitrage y sont) ; refait le **09/12** (douze constats, tous des faits périmés ou des règles en conflit ; ses deux arbitrages : le CMS sans contrainte, seul seulement s'il le dit) ; refait le **17/12** (trois faits périmés corrigés) ; **le suivant est dû le 24/12** (`/doctor prompt-audit`).

**Trois faits de structure à ne pas re-découvrir** : _flat config n'a aucune cascade_, donc la config d'un
paquet **réimporte** la racine et ESLint résout **une** config depuis le **répertoire courant** — d'où un
`lint` par paquet · `core` tourne sous **`node`** parce que jsdom lui prêterait un `document` que la
production n'a jamais · la **couverture est fusionnée** par `scripts/merge-coverage.mjs`, parce que chaque
paquet écrit `SF:src/…` et que Sonar résout depuis la racine (sinon **0 % sans erreur**).

**Les serveurs** : l'atlas et le Cartographe sont les siens, jamais lancés, coupés ni relancés par moi ; le CMS est à
qui en a besoin (« Trois règles du CMS », plus haut) ; le seul serveur à moi est le site construit sur 8889, pour ses essais ; avant un onglet, lire le titre des pages sur les ports
ouverts — les ports bougent (REPO-383).

## ▶ P4, LE CARTOGRAPHE — les cinq étapes

Fait (les cinq étapes), sa table est dans `archive/next-history.md` (déplacée le 11/12, verbatim).

## Comment répondre, dans ce projet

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
