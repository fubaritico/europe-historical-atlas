## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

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

### 2026-12-02 — le codeur : l'audit appliqué, le design system en 0.11, le site autour de l'atlas (ATLAS-615)

Plage 15:01 → 20:41 (5 h 40).

- **L'audit des instructions** (`files/prompt-audit-2026-12-02.md`) : 45 faits périmés corrigés dans 40 fichiers sur son
  « fais ce qu'il y a à faire, range, ne pas détruire » (`e971d712`, poussé) ; `entry-runner` supprimé (il l'a validé).
- **Le tableau** : CARTO-588 et ATLAS-614 passés en « Fait » par lui ; REPO-542 remis en « À faire » (l'essai sans lui ne
  marche plus sans worktree) ; ATLAS-615 à 618 créés, le site en quatre tickets.
- **Le design system en 0.11.0** (`34f4ce58`), sa passation lue puis supprimée à sa demande (`ed9641a9`) ; le DS passe
  `LinkButton` à `react-router` (notre demande dans son dépôt, `files/REQUEST-react-router-8-…`), ses deux questions
  répondues (pas de RSC ; `'use client'` mesuré sans avertissement).
- **Ses décisions sur le site** (`files/plans/atlas/site-routing.md`, R-1 à R-7) : React Router **8**, mode framework,
  pré-rendu, ni Next ni micro-front-end ; **deux documents** (son objection : « la page de l'Atlas n'est pas full React »),
  la carte à `/atlas`, pas d'Express ; le CMS plus tard sur un site Netlify à lui (`cms.<domaine>`) ; **tout le
  `components` dans `packages/ui`**.
- **ATLAS-615, étapes 1 et 2** : `packages/ui` (`755974c7`) et `packages/site` (`8769174e`), revues faites, contrôle
  complet vert ; sources de React Router 8.5.3 dans opensrc.
- **Mes fautes** : Netlify dit incapable d'héberger Next (il l'a corrigé, son TMDB le prouve) ; la 7 recommandée par
  prudence au lieu de la 8 ; deux commits refusés par une ligne de plus de 100 caractères.
