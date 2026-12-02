## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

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

### 2026-12-01 (soir) — le codeur : ATLAS-611 commitée et rangée, la barre du site (ATLAS-614)

Plage 16:54 → 20:19 (3 h 25).

- **ATLAS-611**, commitée (`6dc22fe3`) après ses derniers réglages à l'écran : le mât s'arrête sous le panneau, la tige de
  tête de l'archevêché à 0,12 et sa croix à 0,22 ; une police qui ne charge pas est un avertissement en console (sa
  décision). Revue de huit agents, ses constats corrigés ou ouverts sur le ticket ; le dossier `scene/banner/` rangé
  (`b6016fbd` : `meshes/bannerModel`, `settings`, `bannerYear`, `warmUp`, `app/pageIdle`, la couche qui se place
  et se retire seule, `core/geo/segmentDistance`). Il a passé Cologne, Mayence et Trèves en « archevêché souverain ».
- **REPO-613**, `/auto-improve` commitée et fermée (`d9651a7d`) ; les skills de l'historien (`be2dfcf3`) et les cartes
  1100 et 1200 (`12fdbe05`) commitées à sa demande.
- **ATLAS-614**, la barre du site : `ui/components/SiteNav`, le rond Λ de Claude Design, centrée en haut, sans lien, ses
  états courte et pliée par la largeur, sa story (`00a66d31`, `f4798918`, `9adf2ef4`) ; le nom du siècle centré sur son
  encre (l'espacement après la dernière lettre le décalait de 2 px).
- **Mes fautes** : la tige et la croix réglées à l'aveugle sur Cologne, qui porte l'anneau à arches (rang principauté) ;
  un rangement à moitié fait qui a fait échouer le contrôle d'un amend ; un commit `--no-verify`, à sa demande.
