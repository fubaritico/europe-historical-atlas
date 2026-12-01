## Completed

The two latest sessions' account; older ones in `archive/completed-history.md`.

> Older sessions (2026-09-12 → 2026-11-11, code instance) are archived in `archive/completed-history.md` — not auto-loaded, read on demand.

### 2026-11-30 (soir) — le codeur : le cadre des fenêtres (Frame), deux variantes, deux skills `ui-atlas-`

Plage 16:44 → 20:24 (la fin de la plage 11:45 → 20:24 du journal, 8 h 38 ; l'historien à côté). **Rien de commité.**

- **ATLAS-607** (En cours) : le composant `Frame` (`atlas/src/ui/components/Frame`), la grille de 15 cases du dev, ses
  pièces SVG en masques (`ui/svg/frame/<variante>/`), le `Card` du DS dedans, le `Button` du DS en capsule (survol,
  appui qui ne bouge que le bouton) ; variantes **Sceau** et **Palmette** (palmette raccordée par le dev dans
  Illustrator) ; 11 tests ; story `Atlas/Frame`. **ATLAS-605** : les quatre fonds de 1200, revue (8 constats corrigés),
  Vitest dans le paquet Storybook. **CARTO-604** fermé sans règle (le dev : des enclaves, faites par l'historien).
  **DESIGN-606** (Idées) : la boîte de nuit en réserve.
- **Trois choses de fond** : les 55 pièces de Claude Design extraites (`files/resources/claude-design/pieces/`, 537
  règles CSS) ; les skills `/ui-atlas-frame-variant` (et ses trois scripts) et `/ui-atlas-extract-typography`
  (le relevé : une douzaine de rôles, recommandation d'un composant de l'atlas sur le `Typography` du DS en `inherit`).
- **Mes fautes** : un coin « emboîté » inventé au lieu de celui de la maquette (« tu les sors d'où les coins ? »),
  parce que mon gabarit n'avait pas les filets des côtés — retracé au pixel, leçon en mémoire
  (`reproduce-the-reference`) ; une règle CARTO-604 codée sur la parole relayée de l'historien avant son « annulé » —
  retirée ; des backticks dans un heredoc (rien exécuté, texte réparé) ; trop de remarques sur ses raccords au
  demi-pixel (« prends les choses telles qu'elles sont »).
- **Après un `/clear`, 20:35 → 21:15** (même plage) : la skill `/ui-atlas-buttons` (les quatre axes d'un bouton, les
  vérifications systématiques, `pairs.mjs` qui apparie chaque planche HTML du lot B à son PNG ; sa décision : le bouton
  rond est le `Button` du DS aux classes `iconButtonVariants`, une icône à nous — l'`IconButton` ne s'étend pas) ;
  « bouton », « cerclage », « latéral » au glossaire ; les trois skills `ui-atlas-` commitées, **`2c614dbe`**, poussé
  avec le push de l'historien (ATLAS-607). Sa décision : le bouton sort du `Frame`, CVA à étudier (`next.md`).

### 2026-11-30 → 01/12 (nuit) — le codeur : le siècle et le chargement habillés, le logo, le disque

Plage 11:45 → 01:59 du journal (14 h 13, la fin de la plage, après `/clear` à 21 h 18). Poussés : `2d4b39cb`
(ATLAS-522, 595, 605, 607), `1f84ee87` (Storybook 10.6.2, les deux failles de Dependabot fermées), `fe57398c` (ATLAS-609,
610).

- **Fait** : ATLAS-595 (la barre suit son chiffre, plus de transition), 605, 607 (le principe du cadre validé ; les
  variantes suivantes, ATLAS-608 en « À faire »), **609** (la capsule du siècle, ses flèches aux centres de ses bouts,
  les rosettes des pièces de Claude Design, la liste pendue en Palmette qui arrive du hors-écran et repart par le même
  chemin), **610** (le chargement dans le cadre Palmette, le logo `AtlasLogo` dont seule la lettre tourne). Le trait
  entre vassaux : 5 % de loin, 10 % de près. Le cadre : titre facultatif, `displayLogo`, `animateLogo`.
- **Le disque du dev** : quatre worktrees retirés (3,5 Go, travail non commité mis en stash), règle durcie dans
  `roles/coder.md` et en mémoire ; il a vidé ses caches (10 → 42 Go libres) ; `~/bin/purge.sh` écrit pour lui.
- **Mes fautes** : la liste rendue inclickable dans l'atlas (`pointer-events` laissé sur la capsule seule) ; « les
  tests ne peuvent pas le voir », faux — `user-event` le voit, la feuille est désormais chargée dans les tests ; trois
  tests jamais insérés (un script sans vérification de sa cible) ; `pnpm install --force` (1,8 Go de paquets d'autres
  systèmes) ; une sauvegarde dans un dossier disparu pendant un sabotage de vérification ; un `cd`.

