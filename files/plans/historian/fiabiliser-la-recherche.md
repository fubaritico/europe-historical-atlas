# Fiabiliser la recherche historique — plan

> Écrit le 15/12/2026 avec Claude (conversation sur le pipeline de recherche). Plan vivant : chaque étape faite est
> datée, chaque mesure est refaite à la fin d'une étape. Le code de la recherche est dans `.claude/skills/bulk-entry/scripts/`.

## Ce qui ne va pas (mesuré le 15/12)

1. **Le sens des citations n'était vérifié par personne.** `audit_lot.py` prouve qu'une citation est recopiée mot pour
   mot, pas qu'elle dit ce que le rapport lui fait dire. Sur les quatre lots de Gaule 500 (223 affirmations relues une à
   une), 11 erreurs bloquantes étaient passées en AUDIT PASS : une phrase conditionnelle de Jahn comme preuve que Bâle
   était alamane, Le Puy attesté seulement en 590, Aleth ruinée au Ve siècle donnée comme existante, deux conflits de
   calendrier (Gondebaud perd Lyon et Vienne en 500, Godégisel est tué en 500), Chartres sur les seules souscriptions de 511.
2. **La boucle reposait sur des agents qui se parlent.** Un chercheur s'arrêtait à sa limite de tours ; sa chaîne
   s'arrêtait avec lui. Le 10/12, deux chercheurs arrêtés trop tôt ont rendu 33 villes « rien lu ».
3. **La base (CMS) : ce qu'elle contient** (lue en lecture seule le 15/12 ; 39 931 fiches, 73 522 lignes, 2 476 liens).

   Les citations ne sont pas inventées : sur 1 322 lignes tirées au hasard, 1 072 citent un livre présent sur Acer, et
   94 % s'y retrouvent mot pour mot (3 % en partie, 3 % introuvables, surtout en 1100). Le problème est ailleurs : ce
   que les citations prouvent, et la façon dont les détenteurs ont été déduits.

   Sur quoi repose le détenteur de chaque fiche (le meilleur appui de la fiche) :

   | année | fiches | citation sur la ville | par le district | zone d'influence (« source requise ») | Wikipédia ou carte seule | aucune ligne |
   |---|---|---|---|---|---|---|
   | 1100 | 13 705 | 10 % | 0 % | 3 % | 3 % | 84 % |
   | 1200 | 6 455 | 55 % | 34 % | 2 % | 0 % | 10 % |
   | 1300 | 6 219 | 44 % | 54 % | 0 % | 0 % | 2 % |
   | 1400 | 10 310 | 25 % | 65 % | 10 % | 0 % | 0 % |

   - 1100 : les 11 461 fiches sans ligne sont surtout les lieux anglais du Domesday (rattachés à leur shire) et la grande
     saisie de l'Allemagne (rattachés à un duché) : le rattachement n'est écrit nulle part.
   - « Par le district » : la phrase prouve le détenteur du district, pas que la ville est dans ce district à cette date.
   - « Zone d'influence » : 1 661 lignes marquées « source requise » (le rattrapage du 06/12), dont 1 041 fiches de 1400.
   - L'existence à l'année n'est attestée par aucune ligne pour 93 % des fiches de 1200, 97 % de 1300, 73 % de 1400.

   Les chaînes :
   - des chaînes passent par un hommage (le de jure pris pour le de fait) : 36 fiches en 1100, 287 en 1200, 82 en 1300, 64 en 1400 ;
   - 1100 : 2 488 fiches montent par un lien sans aucune source, 1 073 ont un titre de détenteur sans source ;
   - des lieux isolés parmi leurs voisins (souverain différent de plus de 80 % des voisins à 50 km) : 40, 35, 88, 94 ;
   - des sommets qui ne sont ni royaume ni empire (6 à 11 % des fiches) : souvent justes (Venise, l'ordre Teutonique,
     Grenade, le beylik ottoman, les comtés catalans de 1100), mais à appuyer sur deux ouvrages hors du cadre ;
   - un même pays coupé en deux titres : Venise en 1400 (110 fiches sous « Antonio Venier, 1267-1400 », 21 sous
     « Antonio Venier, doge, 1395-1438 » : dates fausses, c'est une erreur de saisie) ; le Saint-Empire en 1200 (1 565
     fiches sous Philippe de Souabe, 364 sous Otton IV : la double élection, un vrai partage, c'est un choix du dev,
     peut-être la hachure) ; l'Angleterre de 1100 est entière sous Guillaume le Roux, ce qui suit la règle du calendrier.
4. **La recherche multizone** (chefs de zone avec leurs propres équipes d'agents) n'a laissé aucun rapport ; seul le
   résultat est dans le CMS. Diagnostic par la structure : aucun état partagé, chaque chef refait le contexte, les
   limites de tours et les messages perdus se multiplient à chaque étage.

## Fait

- **15/12 — le juge du sens** (`juge_sens.py`) : chaque affirmation d'un rapport est jugée seule (la citation la
  dit-elle, à l'année, comme un fait, comme un contrôle réel ?), puis la cohérence de l'année. PASS ou REJECT par des
  règles fixes, jamais par le modèle. L'auditeur l'appelle (vérification 6) ; `build_saisie.py` refuse un rapport non
  jugé, jugé dans une version plus ancienne, ou rejeté. Les quatre lots de Gaule 500 sont jugés (REJECT, 11 erreurs).
- **15/12 — la chasse aux indices** (`chasse.py`, `chasse_noms.py`, `chasse_oracle.py`) : la boucle de recherche en
  Python, tour après tour, jusqu'à ce que chaque question soit répondue et jugée, ou l'échelle montée en entier. Un nom
  est un indice : chaque nom lu est cherché dans toutes ses graphies (Wikidata, OCR, terminaisons latines et allemandes,
  deux noms proches l'un de l'autre), dans tous les livres déjà déposés, les livres du siècle d'abord ; la page d'avant
  et d'après est relue ; les ouvrages cités en note sont lus s'ils sont sur le disque, mis dans `a-lire.jsonl` sinon.
  Chaque chaîne monte jusqu'à un pouvoir du cadre (`cadre.tsv`) ; un sommet hors du cadre, ou un lieu qui tombe ailleurs
  que ce que ses cartes attendent, demande un second ouvrage indépendant. 32 tests ; essai sans modèle sur le lot
  G2-burgondes (500) sur le vrai index.

- **15/12 — les gestes du lecteur** dans la chasse : une note de marge sur chaque passage lu, même inutile (un passage
  barré ne revient plus pour ce lieu) ; une fiche par lieu, réécrite à chaque tour (`travail/chasse/<lot>/fiches/`) :
  la chaîne connue, ce qui est surligné, soupçonné, barré, les marque-pages, les livres cités, ce qui a été lu sans
  résultat et pourquoi ; un marque-page lié à un nom, rendu dès qu'une question cherche ce nom ; l'index des livres
  (les pages du nom, retrouvées dans le texte par les titres courants, et les « voir ») ; une contradiction écrite sur
  la fiche et posée en question dès qu'elle arrive. 20 tests.

- **15/12 — les livres sans index** (mesuré sur les 1 600 livres de l'Acer : 551 ont un index que le script lit, 55
  une table des matières imprimée à la place de l'index, environ 990 rien). L'étape « index » ouvre maintenant le livre
  comme une personne : l'index ; sinon, ou si l'index se tait, la table des matières (les chapitres dont le titre nomme
  le lieu, puis ceux dont les années contiennent l'année cherchée, leurs pages parcourues pour le nom) ; sinon la
  recherche du nom dans le texte du livre. Le journal dit ce qui a été fait. Corrigé : un livre sans rien à parcourir
  ne compte plus l'échelon « livre suivant » (la troisième installation le comptait, une question pouvait être déclarée
  épuisée trop tôt). Les recherches dans un seul livre ne sont plus notées comme des recherches de l'oracle. 26 tests.
  Mesure : 458 tables lues ; parmi les livres sans index, 267 ont une table, dont environ 104 avec des pages que l'on
  retrouve dans le texte (titres courants) ; pour les autres, la recherche dans le texte prend le relais.

## À faire, dans l'ordre

### 1. Premier vrai passage, sur un lot connu (G2-burgondes, 500)

- Lancer `chasse.py lancer 500 gaule G2-burgondes`, lire `travail/chasse/G2-burgondes/journal.md`.
- Comparer ce qu'elle trouve avec les verdicts rendus à la main le 15/12 (`travail/audits/G2-burgondes-juge-c1.json`) :
  retrouve-t-elle Bâle (conditionnel), Godégisel (conflit), les attestations d'Épaone (517) ? C'est Claude qui compare.
- Régler ce qui doit l'être : les prompts du lecteur et du stratège, le nombre de passages par tour, les seuils.
- Mesurer le coût réel (appels par tour, durée).

### 2. Le mode correction

- Pour une fiche déjà en base, la fiche par lieu part de ce que dit la base (le détenteur, sa chaîne, ses lignes), comme
  une hypothèse sans plus de poids que les autres (`references/region-already-researched.md`) ; la fiche a déjà sa place
  pour cela (« Ce que dit la base »). Les questions dépendent de sa faiblesse : sans ligne → qui la tient ; par le
  district → la ville est-elle dans ce district à cette date ; zone d'influence → qui la tient ; existence non attestée
  → l'existence ; hommage dans la chaîne → le lien de fait ; lien sans source → ce lien ; sommet hors du cadre ou lieu
  isolé → un second ouvrage. Le résultat va dans les actions de `build_saisie.py` (confirmer, corriger, vider, supprimer).

### 3. Réparer les chaînes de 1100 à 1400, en partant de la base

- **`bilan_base.py`** (à écrire, lecture seule) : chaque fiche classée par sa faiblesse (le tableau ci-dessus), par
  zone et par année ; il écrit les lots de correction (`travail/lots/correction-<faiblesse>.json`) que la chasse traite
  en mode correction, les plus fragiles d'abord (zone d'influence, hommage, sans ligne).
- **Ce qui n'est pas de la recherche** va au codeur ou au dev : les titres aux dates fausses (Venise 1400), un pays en
  deux titres la même année (l'identité d'un pays est son territoire), le partage réel (le Saint-Empire de 1200).
- Refaire la mesure du tableau après chaque zone corrigée.

### 4. Le multizone, sans chefs d'agents

- **`chasse_zone.py`** (à écrire) : lance les lots d'une zone en processus (trois au plus en même temps), puis contrôle
  la cohérence entre les lots : un même titre avec deux détenteurs, un même district sous deux souverains, une ville
  rattachée à un pouvoir qu'aucun lot voisin ne connaît. Chaque incohérence devient une question.
- Jamais un agent qui lance des agents.

### 5. Ensuite

- Un conflit de calendrier sur un district (pas une ville) devient une question ; aujourd'hui il n'est que noté.
- **L'index de lecture** : chaque livre garde, d'un lot à l'autre et d'une année à l'autre, ses pages lues, les noms tels
  qu'ils y sont écrits, les graphies identifiées, la note de marge, et pour quelle question la page a servi ou non (les
  notes d'aujourd'hui restent dans l'état du lot, le lot suivant relit tout). Une identification faite par le modèle
  reste un indice, jamais une preuve. Les notes des passes déjà faites se reprennent depuis les `etat.json`.
- **Mieux lire les index qui existent** : une cinquantaine au moins sont ratés (entrées sur plusieurs lignes, deux
  colonnes collées par l'OCR, chiffres abîmés, numéros de chartes au lieu de pages), 94 lus en partie.
- **Retrouver les pages imprimées** : essayé le 15/12 (titres courants en minuscules répétés, au moins dix lignes par
  page) : sept livres de plus en tout, mais dix-sept moins bien ; pas installé, à reprendre avec une mesure qui vérifie
  les pages trouvées.

## Ce qui reste fragile (à savoir)

- **`claude -p` n'a pas été lancé par Claude sur le Mac** : le premier passage est aussi son test. Les commandes se
  changent par `CHASSE_CMD` et `JUGE_CMD`. Chaque appel est lancé depuis `TMP/modele` sur Acer, pour ne charger ni le
  `CLAUDE.md` ni les hooks du repo.
- **Les autres noms de Wikidata** demandent le réseau du Mac ; sans eux, la chasse cherche le nom seul, et le stratège
  donne les autres noms au tour suivant.
- **Un nom bref ou ambigu** (« Die », « Apt », « Sion ») est cherché dans les livres du siècle et près de sa région : il
  vaut mieux mettre ses noms latins dans la `note` du lot.
- **Le coût** : par tour et par lot, un appel du stratège, un appel du lecteur par dizaine de passages, un appel du juge
  par huit réponses. Le premier tour d'un lot de treize villes lit environ 130 passages (13 appels de lecture).
