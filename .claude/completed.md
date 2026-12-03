## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-12-02 → 03/12 (nuit) — le codeur : le site en ligne (ATLAS-615, 616), la vue plafonnée à 2 pour 1

Plage 20:52 → 03:00 (6 h 08, dans la plage du 02/12 ouverte à 15:01).

- **Le design system en 0.12** (`bc8024ec`), `LinkButton` sur `react-router` 8 ; sa passation lue et supprimée.
- **ATLAS-615 fini** : le menu du Λ dans le cadre **Entrelacs** (coin « carrés double », 15 px carré ; `f62db704`) ; un seul
  dossier de déploiement — l'atlas sous `/atlas/`, **une seule CSP pour tout le domaine**, les scripts en ligne du site
  par empreinte (sa décision), **pas de `_redirects`** (`7f99b0d3`) ; le dev sur une seule adresse — atlas 5173 sous
  `/atlas/`, site 5190, Cartographe 5174 (`97631bfd`).
- **ATLAS-616** : la page « Atlas » (planche 16) et ses pièces réutilisables dans `ui` (`AtlasText`, `Separator`,
  `TitleBand`, `SectionHeading`, `Kbd`, `ButtonLink`, `MapLegend`, `FramedImage`, `SiteFooter`, `SiteName`,
  `SiteNetworks`) ; le pied de page toujours en bas de la fenêtre (sa règle) (`d3fab957`).
- **Son bug** : une fenêtre large et basse montrait les bords de la carte — la vue plafonnée à 2 pour 1 par `camera.zoom`
  (`1cff7169`). **Tout poussé à 3 h** (`cc9c3067..1cff7169`). Tickets créés : ATLAS-621 (plein écran), DESIGN-622 (idée).
- **Mes fautes** : le CMS coupé sans le demander à l'historien ; deux commits refusés par le lint de la racine (des
  désactivations `jsx-a11y` qu'il ne connaît pas) ; le champ de vision oublié dans la boucle d'affichage, rattrapé par la
  revue.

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
