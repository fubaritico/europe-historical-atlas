## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-03 → 04 (nuit) — l'historien : la 1100 du Levant corrigée, la 1300 redessinée depuis une carte vierge (CARTO-572)

Deux plages : 21:00 → 05:59 du 03/12 et 07:58 → 10:46 du 04/12 (11 h 47).

- **La 1100** (CARTO-623) : la côte du Levant relue par un chef de zone, saisie, redessinée dans une boîte (5 pays
  déclarés) — **0 ville en alerte sur 13 705**, poussé (`bdf5b9ec`).
- **La recherche de 1300 finie** — dix équipes, chaque citation revérifiée, chaque lot `verify_batch` OK : Levant,
  Rus', Scandinavie, Maghreb, Moyen-Orient (CARTO-624 à 630), suzerains (CARTO-628), **villes nouvelles du XIIIe s.**
  (CARTO-631, sur sa remarque), Empire ouest tour 3 (CARTO-632), rattrapage (CARTO-633), tour 4 lu à l'image (CARTO-634,
  sa dérogation). 17 fiches hongroises raccrochées au royaume.
- **La 1300 dessinée depuis une carte vierge** (chaîne `cartes/1300/chaine.sh`, 335 vassaux déclarés) et **posée à la
  place de la sienne, sur son mot** (`9f3df210`, **non poussé**) : 588 pays, 314 villes en alerte sur 6 219 (95 %).
  L'ancienne : `years/1300-cliopatria-avant-2026-12-04`. **Bloque la publication** : la licence de GISCO (voir
  `next-historian.md`).
- **Les outils** : l'année en paramètre (`city_cells`, `build_communes`, `untied`, `declare_untied`, `compose.py`), la
  source des points déclarée par nom, `resea.py` sur toute côte, `find_book.py` refuse hors d'Acer, la règle des
  fondations dans `/bulk-entry` (`87421e80`).
- **Mes fautes** : la 1200 publiée sans mention de GISCO (licence non commerciale) ; deux fiches de zone crues sans les
  relire (« saisie non faite ») ; une boucle zsh `$roots` non découpée ; trois messages de commit trop longs ou
  bloqués ; une boucle d'agent oubliée qui a fait refuser Wikisource ; 6 lectures sur image relues sur 54.

### 2026-12-04 (nuit) — le codeur : les héros de l'écran de chargement posés (ATLAS-626, non commité)

00:44 → 03:25 (2 h 40), au bout de la plage 15:06 → 03:04 du 03/12.

- **Étape (5) faite** : le store garde le premier héros de la page (`firstHero`, `picturesDrawn(pictures, first)`) ;
  `useHeroTurn` (trois héros, le suivant composé pendant que l'autre est montré, montré une fois décodé et au plus tôt
  4 s après — `HERO_TURN_FLOOR_MS`), `Hero`, `HeroFragment`, `Heroes`, `useHeroReady` (mesure `atlas:hero N`) ;
  `LoadingPictures`, `LoadingPicture` et `usePictureTurn` retirés ; `readLoadingPage` refuse un premier héros qui ne se
  pose pas ; le script de la page rend le pool sans premier héros quand il échoue. Story : un contrôle par gabarit, une
  vitrine des quatre ; un test garde les images des stories conformes au manifeste.
- **Revue en six agents** : rien de critique ni d'élevé ; dix constats corrigés (le nouveau départ d'une visite numéroté,
  le fondu par-dessus, le crédit au-dessus du héros…), un écarté à la vérification. Les tests des pièges vérifiés contre
  le code naïf.
- **Premiers rendus envoyés au dev** (mon Storybook sur 6007, le sien n'ayant pas le dossier des images) : les portraits
  coupés venaient de la case, pas du visage — **H10** : la case d'un portrait a la forme d'un portrait, tout en sépia, la
  carte jusqu'aux bords.
- **Mes fautes** : mon test réécrit trop tard a bloqué le commit de l'historien ; trois suppressions indexées par
  `git rm` qu'un commit de l'historien aurait emportées (retirées de l'index) ; un `cd` ; le crédit caché par mon propre
  correctif du fondu, vu seulement sur la capture.
