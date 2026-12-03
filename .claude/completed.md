## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-03 — le codeur : le gabarit du site, la licence des tracés, l'interstitiel commencé

Deux plages, 12:04 → 13:04 et 15:06 → 19:16 (5 h 09).

- **ATLAS-616 fait, commité, non poussé** (`7c642917`) : le gabarit commun des pages (`PageLayout`), le thème « lot 2 (b) »,
  la barre fixe qui chevauche le bandeau, les textes balisés (`core/i18n/richText`, une liste d'interdits — sa décision),
  la légende dessinée par les signes de la carte (icônes et marques des villes déplacées dans `core/data`), « Les
  commandes », Contribuer et Mentions légales, la licence des tracés en CC BY-SA 4.0 (LICENSE, README, pied de page),
  l'icône d'onglet ; revue en quatre dimensions, tout corrigé.
- **`pnpm dev:site` lance le site et l'atlas** et ouvre l'accueil (`218bd6d4`, non poussé).
- **ATLAS-523 commencé** (l'interstitiel) : voir `next.md`.
- **Mes fautes** : « toutes les pages marchent » dit sans avoir regardé la version en ligne ; `files/` et `.claude/`
  nommés dans un texte public ; trois `cd` dans mes commandes.

### 2026-12-02 → 03/12 (nuit) — l'historien : la 1200 revue, le Moyen-Orient, les cadres disparus

Plage 15:01 → 02:20 (11 h 18, une seule).

- **L'inventaire de la 1200** (`files/plans/historian/1200-remaining.md`, CARTO-580), puis le dessin d'abord, sur son mot.
- **Ses décisions** : une carte passe à ~80 % de villes bonnes ; une seule chaîne, le seigneur le plus proche ; de facto /
  de jure jamais confondus (CMS-620) ; un cadre disparu remplacé par son successeur lu, sinon ses vassaux au roi.
- **Fait et poussé** (`2b4e2a86`, `02e56ea5`, `f3f888e3`, `8b3b5287`, `cc9c3067`) : les enclaves de l'Empire
  (testées, soudées, gardées) ; le Moyen-Orient (CARTO-619 : recherche, 80 fiches, 10 pays par les provinces de Natural
  Earth) ; 19 pays de Cliopatria ; Antioche, la Silésie ; les pays morts et doublons ; les 5 cadres disparus (22 liens
  saisis) ; les côtes qui mordent la mer. **Commité, non poussé** : `313ec9f1` (débris, 17 villes de l'Orient).
- **Mes fautes** : la carte des enclaves remise sans attendre son mot ; un registre écrit sans le relire (le Cartographe
  a refusé la 1200) ; des points sans leur source ; la règle des côtes oubliée toute la journée ; des débris laissés
  (lanières, dents de peigne) que je n'avais pas cherchés ; les trois lignes du codeur prises dans mon commit du glossaire
  (refait avant le push) ; des « points B à D » jamais expliqués ; une heure et demie de nuances au lieu de finir.
