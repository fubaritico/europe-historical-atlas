# La recherche historique : ce que Claude a fait le 15/12/2026

> **Depuis le 21/12/2026, aucune règle ne refuse plus une recherche** (le dev : « une recherche sur une chaîne
> hiérarchique peut être incomplète mais elle doit donner un résultat »). Ce que ce compte rendu dit des refus — un
> rapport REJECT renvoyé, `build_saisie.py` qui refuse un rapport non jugé ou rejeté, l'hommage écarté, le second
> ouvrage exigé — ne vaut plus : les erreurs de l'audit et du juge sont des remarques, la chaîne est celle des
> territoires, les personnes un bonus qui renforce. L'objet passé de main en main : `files/plans/historian/research-object.md`.

Écrit par Claude (Opus), à la demande du dev, à la fin de la conversation du 15/12/2026 sur le pipeline de recherche
historique. Ce fichier ne parle que de ce travail : les autres skills de ce dossier n'ont pas été touchés. La suite est
dans le plan, `files/plans/historian/fiabiliser-la-recherche.md`.

## D'où je suis parti

Le pipeline tenait dans deux skills, `find-sources` (le travail de l'historien) et `bulk-entry` (les scripts et la
saisie), et dans quatre agents :

- l'historien (la session principale) lançait d'abord un `source-auditor`, puis 2 ou 3 `source-researcher` (60 tours
  chacun) sur des lots de districts, et des `book-reader` (40 tours) pour les livres en attente ;
- chaque chercheur montait la chaîne (ville → seigneur → … → souverain) et envoyait son rapport JSON à l'auditeur, par
  message ;
- l'auditeur passait `audit_lot.py` (la citation recopiée mot pour mot, la page, la sorte d'ouvrage, la chaîne complète,
  la règle des enclaves…) ; sur un REJECT, le chercheur corrigeait, deux cycles au plus ;
- seuls les rapports AUDIT PASS allaient à `build_saisie.py`, puis au CMS.

Ce qui n'allait pas, mesuré le 15/12 :

1. Personne ne vérifiait le sens des citations. `audit_lot.py` prouve qu'une citation est recopiée, pas qu'elle dit ce
   que le rapport lui fait dire. Sur les quatre lots de Gaule 500, relus affirmation par affirmation (223), 11 erreurs
   bloquantes étaient passées en AUDIT PASS : une phrase au conditionnel de Jahn pour Bâle, Le Puy attesté seulement en
   590, Aleth ruinée au Ve siècle donnée comme existante, deux conflits de calendrier (Gondebaud, Godégisel), Chartres
   sur les seules souscriptions de 511.
2. La boucle reposait sur des agents qui se parlent. Un chercheur s'arrêtait à sa limite de tours, et sa chaîne avec
   lui : d'où les chaînes incomplètes de 1100 à 1400, et sur la carte les enclaves et les exclaves qui n'ont jamais existé.
3. La recherche multizone (des chefs de zone avec leurs propres équipes d'agents) n'a laissé aucun rapport.
4. Dans le CMS (lu en lecture seule, jamais écrit) : en 1100, 84 % des fiches n'ont aucune ligne qui appuie leur
   détenteur ; l'existence à l'année n'est attestée par aucune ligne pour 93 % des fiches de 1200 ; 1 661 lignes sont
   marquées « source requise » (zone d'influence) ; des chaînes passent par un hommage. Les chiffres complets sont dans
   le plan.

## Ce que j'ai fait

Quatre installations, chacune contenant les précédentes. Les outils de Claude n'ont pas le droit d'écrire dans
`.claude/` : chaque fois, les fichiers sont passés par `TMP/fiabiliser/` sur l'Acer, avec un `installer.sh` que le dev
a lancé (il copie, lance les tests, essaie sur de vrais livres, fait le ménage).

1. Le juge du sens (`juge_sens.py`). Chaque affirmation d'un rapport est jugée seule, avec sa citation : la citation
   la dit-elle, à l'année, comme un fait (pas une hypothèse), comme un contrôle réel (pas un hommage) ? Puis une passe
   de cohérence sur toute l'année. Le modèle répond, mais le PASS ou le REJECT sort de règles fixes, jamais du modèle.
   Le jugement est obligatoire : `build_saisie.py` refuse un rapport non jugé, jugé avant sa dernière modification, ou
   rejeté. Les quatre lots de Gaule 500 ont été jugés à la main pendant la conversation (REJECT, 11 erreurs).
2. La chasse aux indices (`chasse.py`, `chasse_noms.py`, `chasse_oracle.py`). La boucle de recherche passe des agents à
   Python : tour après tour, jusqu'à ce que chaque question soit répondue et jugée, ou que l'échelle soit montée en
   entier. L'état est dans des fichiers : une passe arrêtée reprend où elle en était. Un nom est un indice : chaque nom
   lu (auteur, lieu, tribu, peuple, institution) est cherché sous toutes ses graphies (Wikidata, formes d'OCR,
   terminaisons latines et allemandes, deux noms proches l'un de l'autre), dans tous les livres du disque, ceux du
   siècle d'abord ; la page d'avant et celle d'après sont relues ; un ouvrage cité en note est lu s'il est sur le disque,
   mis dans `a-lire.jsonl` sinon. Chaque chaîne monte jusqu'à un pouvoir du cadre (`cadre.tsv`) ; un sommet hors du
   cadre, ou un lieu qui tombe ailleurs que là où ses cartes l'attendent, demande un second ouvrage indépendant.
3. La lecture de l'oracle depuis le Python du Mac. Le SQLite d'Apple ne lisait pas l'index de l'oracle sur le disque
   exFAT : l'oracle s'ouvre maintenant de trois façons, l'une après l'autre.
4. Les gestes du lecteur. Une note de marge sur chaque passage lu, même inutile (un passage barré ne revient plus pour
   ce lieu) ; des marque-pages liés à un nom, rendus dès qu'une question cherche ce nom ; l'index des livres (les pages
   d'un nom et ses « voir ») ; une fiche par lieu, réécrite à chaque tour (`travail/chasse/<lot>/fiches/`) : la chaîne,
   ce qui est surligné, soupçonné, barré ; une contradiction écrite et posée en question dès qu'elle arrive. Corrigé au
   passage : une citation coupée par un tiret de fin de ligne (« zu- rück ») n'était pas retrouvée dans le livre.
5. Les livres sans index (six sur dix sur l'Acer). L'étape « index » ouvre le livre comme une personne : l'index ; sinon
   la table des matières (les chapitres dont le titre nomme le lieu, puis ceux qui couvrent l'année, leurs pages
   parcourues pour le nom) ; sinon le nom cherché dans le texte. Corrigé : un livre sans rien à parcourir ne compte plus
   l'échelon « livre suivant » (une question pouvait être déclarée épuisée trop tôt) ; un nom court ou commun (Die, Sion)
   n'est plus cherché seul dans un livre ; une recherche dans un seul livre n'est plus notée comme une recherche de
   l'oracle.

Hors du code : la base du CMS mesurée en lecture seule, et le plan écrit.

## Par skill : ce qui a changé

### `find-sources`

- `SKILL.md`, modifié :
  - l'architecture : `Historian → chasse.py, un processus par lot → Historian (saisie)` ; des agents seulement pour ce
    qu'un script ne fait pas ;
  - la règle des agents : la boucle est en Python, deux ou trois lots en même temps au plus ;
  - « Never accept an unjudged report » : `audit_lot.py` et `juge_sens.py` avant `build_saisie.py`, qui refuse sinon ;
  - les étapes 8 à 11 remplacées : 8, l'essai sans modèle ; 9, la chasse lancée, un processus par lot, en fond ; 10, son
    rapport, audité et jugé par la chasse elle-même ; 11, les livres qu'elle n'a pas pu ouvrir (`a-lire.jsonl`).
- `references/agents-and-loop.md`, réécrit. Avant : l'équipe d'agents et la boucle chercheur ⇄ auditeur par messages.
  Maintenant : un tour de `chasse.py` en six temps, les gestes du lecteur, la fin d'une passe (rapport, audit,
  jugement), les agents qui restent, et ce qui est interdit (un agent qui lance des agents, plus de trois chasses à la
  fois). Une question n'est « inconnu » qu'après deux tours sans rien de neuf et les cinq échelons montés ; un échelon
  n'est monté que si quelque chose a été parcouru.

Les autres fichiers de `find-sources/references/` n'ont pas été touchés.

### `bulk-entry`

Dans `scripts/` :

| fichier | | ce qu'il fait |
|---|---|---|
| `juge_sens.py` | nouveau | le juge du sens (`extraire`, `juger`) ; écrit `travail/audits/<NOM>-juge-c<N>.json`, jamais écrasé ; sortie 0 PASS, 1 REJECT, 3 juge hors service |
| `juge_sens.test.py` | nouveau | 19 tests, sans modèle |
| `chasse.py` | nouveau | la boucle (`lancer`, `essai`, `etat`) ; sortie 0 rapport PASS, 1 questions ou erreurs restantes, 2 oracle hors service, 3 modèle hors service |
| `chasse_noms.py` | nouveau | les noms comme indices : graphies, formes d'OCR, racines, recherches de deux noms proches |
| `chasse_oracle.py` | nouveau | l'oracle en lecture seule : recherche, passages voisins, index et table des matières des livres, pages imprimées |
| `chasse.test.py` | nouveau | 26 tests, sur une petite archive temporaire, avec un faux modèle |
| `build_saisie.py` | modifié | refuse un rapport non jugé, jugé avant sa dernière modification, ou rejeté |
| `README.md` | modifié | les lignes des nouveaux scripts et de leurs tests (le fichier est généré par `doc_index.py`) |

Le `SKILL.md` de `bulk-entry` et les autres scripts n'ont pas été touchés.

### Hors des skills

- `.claude/agents/source-auditor.md`, modifié : six vérifications au lieu de cinq. La sixième lance
  `juge_sens.py juger <rapport>` ; sur la sortie 3, l'auditeur s'arrête, comme pour l'oracle ; il peut contester un
  verdict dans son message, jamais le renverser ; un REJECT renvoie les deux fichiers (l'audit et le jugement).
- `files/plans/historian/fiabiliser-la-recherche.md`, nouveau : le plan.
- Sur l'Acer : les jugements à la main des lots G1 à G4 de 500/gaule
  (`workspaces/find-sources/500/gaule/travail/audits/*-juge-c1.json`).
- Rien n'a été écrit dans le CMS, rien n'a été commité.

Les mêmes fichiers portent aussi des changements datés des 13 et 14/12 qui ne sont pas de moi : dans
`find-sources/SKILL.md`, « The spirit » (itérer : regarder, comparer, lire), l'autre historien, la règle du disque et
de l'oracle assouplie, `vider-tmp` ; dans `build_saisie.py`, la fiche de l'année retrouvée par le QID du lieu.

## S'en servir

```sh
S=.claude/skills/research-bulk-entry/scripts
python3 -I $S/chasse.py essai 500 gaule G2-burgondes     # un tour sans modèle : ce qui serait cherché et lu
python3 -I $S/chasse.py lancer 500 gaule G2-burgondes    # la passe (--tours 10, --mode feodal|territoire)
python3 -I $S/chasse.py etat 500 gaule G2-burgondes      # où elle en est
python3 -I $S/juge_sens.py juger <rapport.json>          # juger un rapport fait ailleurs
python3 -I $S/juge_sens.test.py && python3 -I $S/chasse.test.py
```

Une passe écrit dans la zone : `travail/chasse/<lot>/` (`etat.json`, `journal.md`, `tours/`, `fiches/`), le rapport
`travail/reports/<lot>-chasse.json`, son jugement dans `travail/audits/`, les livres à aller chercher dans
`travail/a-lire.jsonl`. Un essai n'écrit que dans `TMP/chasse-essai/`.

## Ce qui reste

Dans l'ordre du plan : la première vraie passe, sur G2-burgondes (500), comparée aux jugements à la main ; le mode
correction (partir de ce que dit la base) ; réparer les chaînes de 1100 à 1400 (`bilan_base.py`, à écrire) ; le
multizone sans chefs d'agents (`chasse_zone.py`, à écrire). Ensuite : l'index de lecture (chaque livre garde ce qui y a
été lu, d'un lot à l'autre), mieux lire les index qui existent, mieux retrouver les pages imprimées. La première vraie
passe sera aussi le premier vrai test des appels au modèle (`claude -p`).
