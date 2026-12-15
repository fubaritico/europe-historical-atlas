# Next — the resume point

> Loaded at session start (CLAUDE.md `### Next` → `@next.md`). **The list of tasks is the board** — Jira since
> 2026-11-20, https://europehistoricalatlas.atlassian.net/jira/software/c/projects/EHA/boards/3, through the `/jira`
> skill (Trello from 2026-10-17 until then; the dev deleted that board on 2026-11-20). This
> file holds only where we stopped, what is mid-flight, and the context that is not a task. Its former
> content, task lists included, is in `archive/next-history.md`, verbatim.

**▶ L'HISTORIEN (f5), 15/12 ~10 h — le flux de recherche est refait** (`af54b8db` : `chasse.py`, `juge_sens.py`, `/find-sources` réécrit, non poussé) ; à la reprise, lire d'abord le `README.md` à la racine de `.claude/skills/` (la nature des mises à jour), puis `next-historian.md`, section du haut. L'export de 500 (`0ea6bd27`) est poussé. **Pour toi** : `ajouter_commons.py` laisse un fichier vide sur un 429 ; `verify_batch.py` tombe sur les événements ; `cms:batch` devrait comparer `meta.path` relatif et absolu.

**▶ LE CODEUR (europe-map-a5), 14/12 à 18 h 32 — l'étape 2c des tuiles d'image attend l'essai du dev, puis son commit** (plan `files/plans/atlas/image-tiles.md`, « Step 2 » et « Step 2c » ; ATLAS-635, son commentaire du 14/12). **Commité, non poussé** : `8d3c48fa` (la page pose les pays depuis les tuiles, plus de triangles ; un seul stock de 145 tuiles sur la carte graphique) — et avant lui `24e71d0c`, `f07f0096`. **Écrit, vert, NON commité** (l'atlas 2 242 tests, `core` 3 064, lint, types ; revu, tout corrigé) : **le navigateur décode les tuiles** (`createImageBitmap`) et les envoie à la carte graphique (`app/tileUpload`, `copyTextureToTexture`), sans copie dans la page ; **chaque pixel dans ses trois couleurs, l'alpha toujours plein** — sa décision, Safari multipliant la couleur par l'alpha (mesuré sur son Mac, page de test https://claude.ai/artifact/QFCmqa3npu4cWCeeWq9Zuf) : format 2, 4 095 pays par carte, `core/pipeline/imageTiles` ; `pngRgba` déplacé en `bake/pngRead.ts`. Les cinq cartes recuites au format 2 dans `.baked/`. **À la reprise** : lui demander s'il a essayé `pnpm dev` **dans Chrome et dans Safari** (les pays et leurs bandes comme avant, le saut d'année par la liste plus court que les 0,8 s d'avant) ; s'il est content, `/commit` (ATLAS-635 ; prévenir f5 ; le glossaire par lignes, il porte des lignes de l'historien), puis mesurer le saut dans un onglet à part. **Ensuite, à lui de choisir** : les frontières peintes dans les tuiles (les 120 ms qui restent, et la barre peut disparaître) ; l'étape 2b (le code mort des triangles dans `core` et la construction : `fillTileCut`, `bakedTileFills`, `bakedTileBands`, `fills.tiles.bin`, `bands.bin`, les phases « cut » du worker) ; ne pousser qu'avec son mot (la première construction de la CI repeint tout, ~10 min). **Attendent sa décision (REPO-731)** : où garder la réserve (Cloudflare R2, mon avis) ; une réserve abîmée. **Dettes d'outils des historiens, à moi** : `ajouter_commons.py` (fichier vide sur un 429), `verify_batch.py` sur `events`, `cms:batch` et `meta.path`. Toujours ouverts d'avant : CMS-711, REPO-713, ARCH-003 de CARTO-730, `stash@{0}`, EHA-704. **Le dossier `packages/atlas/public/trial/`** (16 Mo, ignoré) reste : le `rm -rf` m'est refusé, à lui de taper `!rm -rf packages/atlas/public/trial`.

**Le 11/12 à ~20 h 30, cette session a pris le rôle d'historien (europe-map-33)** à sa demande : **les marches de l'ouest du Saint-Empire 1400 sont lues (5 lots audités PASS) et corrigées dans le CMS à 22 h 55** ; son point de reprise est **`.claude/next-historian.md`, section du haut** ; f5 tient le reste de la revue (est, nord, Italie, Frise, Gênes). **Pour le codeur** : l'engrenage de {Images} est un tracé vectoriel `ui/icons/gear.svg` (il le refera sous Illustrator, le fichier se remplace tel quel) ; la skill `/create-icon` range la méthode ; **le script `saisie_liens.py` de f5 liait un titre de roi à l'Empire pour Vénissieux : une garde est dans la copie de 33** ; `rattrapage.py` `title_for()` (le titre le plus récent d'une personne, sans le territoire) reste à corriger.
**Des historiens (11/12, 1 h 55)** : l'Europe 1400 se dessine sur UNE planche (Poole 7, `europe-map-33`) ; l'Ibérie de f5 : 975 lieux d'accord sur 1 035, 0 désaccord, les 74 lieux sans détenteur ou sans État saisis ; **la France 1400 saisie** (contour v4 et cadre de f5, 774 lieux sur 780 sous la France) ; **la suite décidée par le dev : les cas fragiles de la France, puis la revue du Saint-Empire 1400** (frontières d'abord) — tout est dans `next-historian.md`. **L'export du 11/12 est commité et poussé** (`98d33e8d`, poussé le 13/12 par le codeur à son mot). **Le 11/12 à 20 h, f5 a fait trois passes de la revue du Saint-Empire 1400** (106 fiches remises sur leur titre, ~75 liens de titres, sous l'Empire 3 732 → 4 170) : son point de reprise est `next-historian.md`. **CMS-701 fait par f5 en codeur** (`2d96b8d6`, poussé le 13/12 : une source peut être une carte ; migration appliquée). **Pour le codeur** : `rattrapage.py` `title_for()` prend le dernier titre d'une personne sans regarder le territoire.

**Des historiens (13/12, 16 h 50, f5)** : la cartothèque rerangée (`<siècle>/<pays>/`) et chaque carte une source « Carte » ; `citation` écrite sur toutes les sources (CMS-711) ; Bourges en 500 saisi ; l'export refait (**`content/` non commité**, `years/500.json` nouveau) ; la carte `500-test` renommée `500` et dans `years/index.json` ; la revue du Saint-Empire 1400 enfin exportée. **Pour le codeur** : la recherche avant création d'une source par `meta.path`, à défaut `url` (sinon doublons) ; plus `audit_lot.py` (rapports `links`), la nature « tribut »/« gage », les doublons de titres 2662/2742, 2665/2745. La suite de f5 : les recherches de l'an 500 — `next-historian.md`.

**L'historien** a son propre point de reprise, `.claude/next-historian.md` (les cartes, les sources, les scans) : lu en
plus de celui-ci quand une session prend le rôle de l'historien (sa décision, 10/11).

**⛔ ARRÊT, SA DÉCISION DU 10/12 À 1 H 50 — À LIRE AVANT TOUT** : _"you can stop anyway, all the data is wrong — all of
it, or half, or three quarters, I don't know; a proportion such that it is no use anyway"_. **L'épique Sources est
arrêtée** : rien de plus sur ATLAS-678 tant qu'il ne le dit pas. **La prochaine session de cette instance prend le
rôle de l'historien** (« commence une session en tant qu'historien ») : _"I will need at least two historians to
recover the data — I don't know yet"_. **Je ne sais pas ce qui est faux ni comment il l'a vu : l'historien
(europe-map-f5) l'expliquera à la reprise** — lui demander d'abord, ne rien supposer, ne rien corriger avant. Lire
aussi `next-historian.md`. Ce qui suit est l'état du code au moment de l'arrêt.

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

**L'interstitiel est en ligne** (ATLAS-523, `cbe55a58`) ; ATLAS-523 reste « En cours » pour son second critère, l'écran
d'erreur, qui est ATLAS-394 (avec A11Y-002 : le Λ et les images tournent encore après un échec bloquant). `pnpm
preview:site` sert le site assemblé comme en ligne (port 8888). **En ligne, l'erreur React #418** vient des balises
`og:image` que Netlify injecte — au dev de trouver le réglage. **Netlify** : « Pretty URLs » doit rester activé. Après
ATLAS-626 : les deux points d'ATLAS-616 restants (`buttonClassName` du design system, une capture de 1100 sans curseur),
puis ATLAS-617. **Le CMS** : n'importe qui l'arrête et le relance, sans contrainte (sa décision, 09/12). **Sur `main` partagé**, mon
travail non commité passe dans le crochet de l'historien : l'arbre reste vert à chaque étape.


**À lui rappeler en début de session, quel que soit le rôle** (sa demande, 19/11) : plus tard, CORE-486 (des hachures moitié
pays, moitié transparentes : la Carélie). L'index de la mémoire est rangé (24/11 : 47 lignes, une par thème).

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

**Pour travailler** : mon shell démarre sous Node 22 : préfixer `PATH=~/.nvm/versions/node/v24.24.0/bin:$PATH`. **Jamais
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
`e971d712` ; ses points laissés à son arbitrage y sont) ; refait le **09/12** (douze constats, tous des faits périmés ou des règles en conflit ; ses deux arbitrages : le CMS sans contrainte, seul seulement s'il le dit) ; **le suivant est dû le 16/12** (`/doctor prompt-audit`).

**Trois faits de structure à ne pas re-découvrir** : _flat config n'a aucune cascade_, donc la config d'un
paquet **réimporte** la racine et ESLint résout **une** config depuis le **répertoire courant** — d'où un
`lint` par paquet · `core` tourne sous **`node`** parce que jsdom lui prêterait un `document` que la
production n'a jamais · la **couverture est fusionnée** par `scripts/merge-coverage.mjs`, parce que chaque
paquet écrit `SF:src/…` et que Sonar résout depuis la racine (sinon **0 % sans erreur**).

**Les serveurs** : l'atlas et le Cartographe sont les siens, jamais lancés, coupés ni relancés par moi ; le CMS est à
qui en a besoin (« Trois règles du CMS », plus haut) ; je n'ai pas
de serveur à moi tant qu'il ne demande pas un worktree ; avant un onglet, lire le titre des pages sur les ports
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
