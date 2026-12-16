## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

### 2026-12-15 (18 h 42 → 21 h 32) et 16/12 (14 h 59 → 15 h 34) — europe-map-bf, codeur : le terrain et la côte cuits à la construction, les bandes des vassaux rendues

Le dev à distance, puis présent pour un test, puis de nouveau à distance ; deux plages, la seconde de 35 min.

- **Testé sur le site construit** : l'adresse `/atlas/<année>` et la fenêtre avec OK fonctionnent ; ces trois commits ne gagnent rien en vitesse (dit franchement quand il l'a demandé).
- **`b121a713`** (ATLAS-598) : le terrain nu cuit une fois à la construction, une image de 645 Ko ; l'étape « texture » 8–60 s → 2 ms. **`50bc0cb9`** (ATLAS-430, part de l'atlas) : la côte tracée à la construction, 255 Ko, exacte, lue en 10 ms ; l'étape « scène » 2,6–4,8 s → 0,6–1,5 s ; le worker la trace sur le serveur de dev. Revus, mesurés ; **non poussés**.
- **`51e5dd45`** (ATLAS-735, vu par lui à 20 h 29) : les bandes des vassaux perdues depuis les tuiles (groupées par couleur ; 241 pays pour 89 couleurs en 1100) rendues par suzerain affiché, et les tuiles proches jamais plus grossières que le niveau affiché ; vu revenu en 1100 ; `.baked/` recuit de 500 à 1400.
- **Mes fautes** : retiré deux fichiers du site construit pour un essai sans le lui dire, au moment où il lançait son test (il a dû m'arrêter) ; d'abord accusé mon commit d'hier pour les bandes, avant de mesurer ; `--open false` lu par Vite comme une adresse (un onglet ouvert chez lui) ; deux `cd`.

### 2026-12-15 (10 h 17 → 21 h 32, une plage partagée avec le codeur bf) — europe-map-22, historien : le flux de correction mis à l'essai, les peuples de 500 dans le CMS, l'Inde et l'Asie centrale lues

Le dev présent, puis à distance (« tu sais ce que tu as à faire »). Tout est sur **REPO-733** (créé ce jour, commentaires 1 à 7).

- **REPO-733** : l'initiative du flux de recherche tracée — le problème, l'intention, chaque retour de Claude Desktop en commentaire ; six commits renommés `[REPO-733]` et poussés en force (le dev a levé puis remis les règles « main protected » et « Copilot PR Review »).
- **Le flux de correction** (`bilan_base.py`, `chasse_zone.py`, questions par faiblesse) demandé à Claude Desktop, vérifié, commité (`758819d7`). **La première vraie passe de `chasse.py`** (G2-burgondes, 500) : 900 passages lus, 15 réponses pleines et datées ; Carpentras lu à l'envers (Hartmann, « seitdem ») — **burgonde en 500**. Ses choix dans `rapport.html` appliqués (`arbitrages.json`), rien encore saisi pour la Gaule.
- **Dans le CMS** : **146 territoires des peuples de 500** (n° 1898-2042, vérifiés) et 24 cartes en sources « Carte » ; export commité **`d0bcd26c`** (non poussé). **Quatre lots lus** (Inde du Nord, Inde du Sud et Ceylan, Asie centrale, Nubie-Arabie), 213 citations retrouvées mot pour mot ; 9 ouvrages et la planche III.D.1 de Schwartzberg rangés ; deux zones d'Asie ajoutées à la cartothèque.
- **CARTO-736** (dicté par le dev, À faire) : importer au choix, dans le Cartographe, les pays contribués dans le CMS.
- **Mes fautes** : une demande à Claude Desktop toute négative, sans ce qui marchait ; un prix en dollars avancé comme une limite (abonnement Max) ; une seule carte citée pour douter de l'Inde, sans vérifier 1100-1400 ; l'image du ciel d'abord comprise à l'envers ; un `cd`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.
