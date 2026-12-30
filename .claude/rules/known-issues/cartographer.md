---
paths:
  - 'packages/cartographer/**'
---

# Known issues — the Cartographer

Open issues of `packages/cartographer`, its tests and its tooling. Loaded by path; indexed in `.claude/known-issues.md`.

- **Modifier le code du serveur de dev du Cartographe (`src/devServer/`) n'est pris en compte qu'après un redémarrage
  du serveur** (18/10). `vite.config.ts` charge chaque point d'entrée à sa première requête puis le garde en mémoire
  (`mountEndpoint`) : une modification faite après ce chargement est ignorée, et le serveur répond avec l'ancien code —
  vu sur _Open snapshot_ (_« "/1100/snapshots" is not a draft »_). Modifier `vite.config.ts`, lui, redémarre le serveur.
  Remède : après un changement dans `devServer/`, demander au dev de relancer `pnpm dev:cartographer` ; remède durable,
  oublier le module chargé quand un fichier de `devServer/` change (`server.watcher`). **Sévérité : à savoir.**
  **The same trap from `core`, and there it blocks** (2026-11-29, CARTO-588): the write endpoint keeps the year's
  schema it loaded (`core/data/yearFormat`, a strict object), so **a key added to the year's format is refused by a
  server started before the commit** — every save of a year carrying it answers 422 (_« yearRegistry (schema) …
  territories[132]: Invalid input »_: 1200's Duchy of Brittany, the one territory with `showInAtlas`, the dev's server up
  since 27/11, the key committed on 28/11). **Remedy**: a commit that changes the year's format says, in the same
  breath, that the Cartographer's server must be restarted; the lasting one is above. **Severity: blocking until the
  restart.**
- **Les raccourcis d'empilement (16/10) laissent un constat de revue ouvert, par ma décision.** — CARTO-123 (1) ~~A11Y-002 :
  le même message répété n'est pas relu~~ — **fait le 18/10** (CARTO-121) : `writeResult` alterne un espace sans
  largeur sur une répétition ; pas d'essai au lecteur d'écran, par décision du dev (_« l'accessibilité pour la
  politesse »_ dans un outil de dessin). (2)
  ARCH-001 : la règle « une flèche modifiée ne fait ni défiler la carte ni bouger le curseur de la liste » est écrite à
  trois endroits (`controller.panFromKeys`, `TerritoryList`, `stackingShortcut`) ; à mettre en commun au prochain
  raccourci du même genre. **Sévérité : cosmétique.**
- **Recreuser un vassal après coup est impossible depuis l'outil** — CARTO-189 (16/10). Le creusement ne tourne qu'à la fermeture
  d'un contour neuf (`addOutlineCarving`), à la fermeture d'un tracé ouvert repris (05/11, `outlineActions.keepOutline`) et
  au collage de points qui ferment un anneau (`core/editor/pastePoints`) — vérifié le 06/11 ; un vassal dessiné avant, ou recouvert de nouveau par une retouche du
  suzerain, garde la couleur du suzerain par-dessus (la Champagne, la Frise : recreusées au script). Remède : un geste
  « recreuser » sur un vassal sélectionné, qui appelle `carveOutOfSuzerain` sur chacun de ses anneaux. **Sévérité : à savoir.**
- **Un test du contrôleur qui échoue en fait tomber deux autres, les tests ‹espace›** — CARTO-124 (14/10). Il lève avant son
  `dispose()` et laisse un écouteur sur la page : la panne accuse des tests sains. Remède : un `afterEach` qui
  détache tout canevas attaché dans `controller.test.ts`. **Sévérité : cosmétique** — ne trompe qu'en cas d'échec.
- **Suivre la frontière d'un voisin le long de ses ancres prend encore le plus court sans garde** (14/10) :
  `borderSnap.ringRunTo` → `shortestRunBetween`, quand le fil d'eau, lui, prend l'autre sens s'il repasse sur le
  tracé (`freshStretch`). Le dev n'y a rien vu de faux ; le jour où le même empilement y apparaît, même remède
  (`runsBetween`, le premier qui ne repasse pas). **Sévérité : à savoir.**
- **Les icônes d'outils sont légèrement floues, et c'est accepté — la barre d'actions, elle, est nette.**
  Mesuré le 12/10 dans le navigateur du dev (Retina, ×2) : le trait de 1,4 de la maquette (grille 18×18) ne
  tombe jamais sur des pixels physiques entiers — 58 à 62 % de pixels pleins à ×2, 13 à 37 % à ×1. Un trait
  de 1 px aligné sur un demi-pixel rend les traits droits nets mais pas les courbes ; un trait de 2 px aligné
  rend tout net mais alourdit. **Verdict du dev** : _« ce qui doit être net est net »_ — les outils restent
  tels quels ; la barre prend **ses dessins en formes pleines**, posés sur des pixels entiers (100 % à ×1 et
  ×2). Il note que le standard serait 16/1 et 24/1,5. **À retenir** : à ×2, un demi-pixel CSS vaut un pixel
  physique entier — un décalage de 0,5 n'y floute rien, il floute à ×1 ; et un texte sans `line-height`
  entière décale tout ce qui le suit d'une fraction. **Sévérité : cosmétique.**
- **La revue de fin de session du 11/10 a laissé ouvert, par décision de moi, ce qui suit — aucun n'est
  bloquant pour un éditeur à un seul auteur, tout est à reprendre avec l'étape 5.** — CARTO-121, CARTO-207
  **Accessibilité** : (1) ~~la hiérarchie de l'arbre `{Territories}` n'est pas annoncée~~ — **fait** (`1d2429c`) :
  un texte masqué _« vassal of X »_ sur la ligne (`TerritoryList.tsx`). (2) ~~le changement d'outil au clavier et
  un déplacement dans la pile ne sont pas annoncés~~ — **fait** (`1d2429c`, `toolKeys.ts`, `arrange.ts`). (3)
  **Tracer au clavier est impossible** (plume et crayon), déjà connu pour l'étape 5 (_« the anchor
  list »_) ; le rail annonce pourtant ces outils. (4) Le groupe de la plume s'ouvre à ‹→›, sans
  `aria-keyshortcuts`. (5) Cibles de 24–30 px, densité Illustrator assumée. (6) **La poubelle désactivée ne dit pas pourquoi au clavier** (12/10,
  A11Y-001) : un bouton `disabled` ne prend pas le focus et son `title` _« Select a territoire to delete »_ ne
  s'entend qu'au survol. Laissé tel quel : D3 veut la poubelle grisée sans cible, et la barre d'état dit déjà
  _« Sélectionnez un pays »_. Remède si besoin : `aria-disabled` + une description masquée.
  (7) **⟨retracer⟩ ne se trace pas au clavier non plus** (14/10, A11Y-002) — même manque que (3) : le rail l'annonce
  avec ‹R›, rien ne permet de choisir une ancre sans pointeur. Et **‹espace› est la seule touche simple entendue sur
  toute la page** (quand le pointeur est sur la carte et que le focus est arrivé par un clic) : voulu par le dev
  (_« quel que soit l'outil, espace donne la main »_), et un focus arrivé par ‹Tab› la laisse au contrôle
  (A11Y-001, corrigé). Ni réglable ni désactivable, ce que WCAG 2.1.4 demanderait pour une touche simple globale ;
  remède si besoin : une préférence. **‹alt› n'est entendu que par le canevas** (14/10, ARCH-002) : focus ailleurs,
  l'aperçu de l'autre côté ne bascule qu'au prochain mouvement du pointeur — le clic, lui, lit `altKey` et décide
  juste. Remède le jour où une troisième touche tenue arrive : un seul objet pour les touches tenues, nourri par les
  deux écoutes.
  **Architecture** : (6) ~~« côte ou fleuve » sur cinq aiguillages~~ — **fait le 12/10** : une table
  par couche (`canvas/tools/snapLayers.ts`), la géométrie renommée `lineSnap`. (7)
  `paintRanks` est recalculé à chaque repeinture — ~50 pays, négligeable ; à mettre en cache par
  version si le document grossit. **Sévérité : à savoir.**
- **Le menu d'empilement de `{Territories}` (11/10) a une limite connue, laissée ouverte.** — CARTO-122
  (1) ~~Il peut déborder du bord de la fenêtre~~ — **fait** (`2c3acf8`, `ui/components/TerritoryStackMenu/utils/menuPlacement.ts`) : il se replie.
  (2) **Il est annoncé comme une liste, pas comme un menu** : c'est le `Menu` du design system, qui rend
  un `role="listbox"` d'`option`. Le remède est au design system (un `role="menu"`) : **demande rédigée le 18/10**,
  `files/plans/cartographer/ds-request-menu-role.md`, à transmettre par le dev à son Claude. **Une boucle d'hommage est refusée à la saisie depuis le 12/10**
  (`updateTerritory` / `vassalsOf`, et la liste des suzerains ne la propose pas) — l'entrée écrite ici le
  11/10 disait à tort que rien ne permettait de choisir un suzerain : le formulaire l'avait depuis le
  09/10. Un fichier qui en contient une est peint en dernier, et `documentFaults` le dit une fois. **Sévérité : cosmétique.**
- **Le texte d'erreur sous un champ n'atteint pas 4,5:1 — la palette n'a pas d'encre d'alerte assez claire.**
  Relevé au pas 3 du design system (09/10). Le DS colore le message d'erreur d'un champ avec
  `--color-text-destructive` (`--color-destructive-hover` avant la 0.7.0), et notre seule teinte d'alerte est `--warn #c86a52` : **3,89:1** sur
  `--panel`, **4,36:1** sur `--bg`. C'est du texte, donc WCAG 1.4.3 demande 4,5:1. La bordure rouge d'un
  champ invalide, elle, passe (3:1 suffit pour une bordure).
  **Le remède est une couleur, donc une décision du dev** : une encre d'alerte plus claire, réservée au
  texte. `theme.test.ts` porte ce manque en **manque déclaré** — le test tombe le jour où une teinte
  assez claire est posée, et il faut alors basculer la paire dans `TEXT_PAIRS`.
  **Déclencheur** : le premier message d'erreur affiché, au formulaire de `(c2)` — _« id déjà pris »_.
  **Déclassé le 09/10 par le dev** : le contraste n'est pas une contrainte qu'il tient pour l'éditeur
  (_« on s'en fout des contrastes »_). Le manque reste mesuré et déclaré, plus rien n'en dépend.
  **Sévérité : cosmétique.**
- **Le zoom du Cartographe est « acceptable », pas fluide — et ce qui reste n'est plus les vecteurs.** — CARTO-120
  Jugé par le dev le 07/10 après deux corrections : la coalescence des repeintures sur
  `requestAnimationFrame` (on peignait **dans** le gestionnaire, donc 60 à 120 fois par seconde) puis
  l'élagage au viewport et la décimation au pixel écran. Mesuré : de **95 233 points** de côte, une
  repeinture en trace **26 619** à la vue d'ouverture (28 %) et **45 574** au pire cas, l'échelle 2
  (48 %) — assez zoomé pour que la décimation ne morde plus, pas assez pour que l'élagage écarte grand
  chose. Donc **2 à 3,6×**, pas un ordre de grandeur.
  **Ce qui reste, et c'est là qu'il faudra regarder** : chaque repeinture redimensionne aussi l'**image
  du relief**, 2560×2328, vers la taille de la fenêtre. Une seule opération, mais sur 6 millions de
  pixels, et elle ne dépend d'aucun des deux leviers déjà tirés. Remèdes possibles, non évalués :
  pré-redimensionner le fond par palier de zoom (un `ImageBitmap` par octave), ou passer la couche de
  fond à WebGL — ce qui rouvrirait la décision « le canevas est 2D », prise le 22/09 parce que le mode
  `overlay` de la cuisson est natif en 2D et demanderait un shader.
  **Un reste qui n'est pas de moi** : le zoom continue après la fin du geste, parce que macOS envoie des
  événements `wheel` d'inertie pendant une seconde. Aucune API standard ne distingue l'inertie d'un vrai
  geste ; ce que font les cartes en ligne est de **viser une échelle et s'y rendre en douceur**, ce qui
  l'absorbe. Non fait.
  **Sévérité : à savoir, accepté en l'état par le dev.**
- **`@testing-library/jest-dom@7` ne type pas sous Vitest 5**, et c'est amont, pas une erreur de config.
  Vérifié dans les deux sources : jest-dom déclare `interface Assertion<T>`, Vitest 5.0.3 déclare
  `interface Assertion<R extends void | Promise<void> = void, T = unknown>`. La fusion de déclarations exige
  des **listes de paramètres identiques**, donc l'augmentation échoue en silence — les matchers fonctionnent
  à l'exécution et `tsc` refuse chaque appel. **Les deux moitiés de la gate se contredisent.**
  **Décision du 01/10 : jest-dom retiré**, assertions écrites contre le DOM (`getAttribute`, `textContent`).
  `@testing-library/react` et `user-event` restent — ce sont eux qui portent le travail.
  **Sévérité : à savoir.** Ne pas le réinstaller sans vérifier que l'arité a bougé d'un côté ou de l'autre ;
  l'autre issue est une augmentation écrite à la main, donc une rustine sur un type tiers.
- **Le nettoyage de `@testing-library/react` ne s'installe pas dans ce dépôt, et il faut le déclarer.**
  Lu en source : il n'enregistre son `afterEach` que `if (typeof afterEach === 'function')`, donc **seulement
  si les hooks du runner sont globaux**. Toutes nos configs les importent explicitement.
  **Ce que ça coûte sans le remède** : les rendus s'empilent dans le même document et une requête par rôle
  trouve l'élément du test précédent — l'erreur se lit _« Found multiple elements »_, ce qui **accuse le
  sélecteur et pas la fuite**. Trouvé par un test écrit exprès pour ça.
  **Remède en place** : `packages/cartographer/vitest.setup.ts`. **Tout nouveau paquet React devra avoir le
  sien** — c'est la chose qu'on oubliera.
- **Un garde « une seule fois » sous `StrictMode` doit retenir la promesse, jamais un booléen — et le
  test qui compte les appels ne voit pas la différence.** Trouvé en revue le 07/10, sur du code livré le
  même soir, et c'est un **vrai bug qui aurait mordu en dev uniquement**, donc exactement là où le dev
  travaille.
  **Le mécanisme, à ne pas re-déduire** : `StrictMode` exécute _setup → cleanup → setup_ **synchronement**
  au premier montage, avant qu'aucune microtâche ne tourne. Avec un garde booléen (`if (started.current)
return`), le second setup sort immédiatement : il n'enregistre **aucun** nouvel écouteur. Or le cleanup
  du **premier** setup a déjà basculé son drapeau `settled`. Le seul `.then` qui existe est donc lié à une
  fermeture annulée. Les deux assets se chargent, le terrain se cuit, **et la réponse part à la poubelle** —
  l'éditeur reste sur « Préparation du fond de carte… » pour toujours.
  **La forme juste** : la **promesse** vit dans le ref (créée par l'invocation qui trouve le ref vide), et
  **chaque** invocation attache son propre `.then` avec son propre drapeau. La première annule alors son
  seul écouteur redondant, la survivante tire.
  **Et le même défaut existe un cran plus bas, sur la progression** : un sink passé à `load` l'est **une
  fois**, donc un sink capturé par la première invocation est muet. Il passe par un ref réinstallé à chaque
  invocation. Celui-là est pire à trouver, parce qu'**une barre qui ne bouge pas se lit comme un
  chargement rapide**, pas comme une panne.
  **Ce que le test ratait, et c'est la leçon** : il assérait `load` appelé **une** fois — vrai, et
  insuffisant. Charger une fois ne vaut rien si la réponse est jetée. Il faut **assérer le résultat**, pas
  le compte d'appels. Les deux moitiés ont désormais leur test, chacun vérifié en rejouant son défaut.
  **Sévérité : corrigé** ; à relire au premier composant de l'étape 5 qui charge quoi que ce soit.
- **Le plugin `pmndrs` est activé dans un fichier gitignoré, donc il ne suit pas le dépôt.** Installé le
  29/09 **au niveau du projet** (choix du dev, et c'est le bon : ailleurs, R3F et drei seraient du bruit),
  il vit dans `.claude/settings.local.json`, que le `.gitignore_global` ignore. Conséquence : sur une autre
  machine ou après un clone, les skills `pmndrs:docs` / `pmndrs:examples` et le MCP `docs.pmnd.rs`
  **ne sont pas là**, et je répondrais de mémoire sur les API Zustand sans le signaler.
  **Remède, deux lignes** : `/plugin marketplace add pmndrs/claude-code-plugin` puis
  `/plugin install pmndrs@pmndrs`. **Cosmétique**, même famille que l'entrée `opensrc` de `tooling.md` —
  et comme elle, c'est la raison pour laquelle « vérifié dans la doc officielle » n'est pas reproductible
  ailleurs sans la commande.
- **Les boundaries du 21/10 (ATLAS-159, étape 3a) laissent trois points ouverts.** (1) **Après « Réessayer », le focus clavier
  retombe en haut de la page** (A11Y-001) : le bouton part avec le message, et le corriger demande d'envelopper chaque zone dans
  un élément focalisable, ce qui touche la mise en page de toutes les zones — ouvert par ma décision, chemin rare. (2) **Une zone
  en panne le reste jusqu'au rechargement**, sauf la carte (« Réessayer ») et les menus (« Fermer ») — conforme à la décision du
  dev. (3) **Le message montre le texte brut de l'erreur** (SEC-001), qui peut nommer un chemin ou un détail interne : sans risque
  tant que le Cartographe tourne chez le dev ; **décidé par le dev le 23/10** : le texte technique en développement seulement
  (`import.meta.env.DEV`), une phrase simple en production — CARTO-274, avant la démonstration en ligne (CARTO-200). **Et ce qu'aucune boundary ne voit** : une
  erreur levée pendant un geste (gestionnaire d'événement, `requestAnimationFrame`) n'est montrée nulle part — le Cartographe n'a
  pas de filet de page ; **décidé par le dev le 06/11** (remplace le rouge de la barre d'état du 23/10) : **une fenêtre
  d'erreur à la fin du geste, le geste annulé**, comme le refus d'un vassal sur un suzerain ouvert — CARTO-273. **Sévérité : à savoir.**
- **Les noms d'étapes de l'historique ne suivraient pas un changement de langue** — ATLAS-266 (22/10, revue ARCH-001). Tout
  autre texte suit `LocaleProvider` ; un nom d'étape, lui, est écrit en texte dans `HistoryStep.label` (`core/editor/history`)
  au moment du geste, donc « Annuler insérer une ancre » resterait en français après un passage à l'anglais. Sans effet tant
  que la langue ne change pas en cours de session. Remède, avec ATLAS-266 : garder dans l'étape la clé et ses valeurs
  (`kind` + `{count, name}`) et traduire à l'affichage, côté Cartographe — touche le format du brouillon et des
  instantanés. **Et un piège de test** : `getByText` de Testing Library replie l'espace fine insécable (`\u202f`, avant
  « ? » et « ; » en français) en espace dans le texte de la page, **pas** dans la chaîne attendue — comparer le
  `textContent` exact. **Sévérité : à savoir.**
- **The map open is kept in the tab, never the address** (2026-11-25, CARTO-536, `persistence/openMapStorage.ts`): a
  reload reopens it, a new tab starts on the start screen. Two calls of mine, open to the dev's word: a name kept that
  cannot be a map's opens the start screen, said in the console; the last maps are ordered by when they were last
  written, so a map opened and left unchanged does not climb. **Not in the rung**: the view of a map is the tab's, so a
  map opened in a new tab opens on the whole relief. **Trigger**: the dev missing his view in a new tab. **Severity: à
  savoir.** **Left open by the review of the same evening** (my decision, all low): (1) one map listed without its date
  fails the whole list of the start screen, said with « Réessayer » — a folder removed between the listing and its
  reading, rare; (2) the start screen's notes are live regions mounted with their text, as « Vérification… »
  (CARTO-535, point 5); (3) « Nouvelle carte » cancelled while its write runs: the late answer may close the dialogue
  opened again meanwhile; (4) the bar's gestures are listed three times in `Editor/utils/barGestures.ts` — the type
  refuses a key picked and not handed, not one forgotten in both.
- **`packages/cartographer/.autosave/` is left on disk, unused** (2026-11-02): the snapshots and the draft are removed
  (`s19`) — the automatic save is a map of `years/` now — but the folder still holds the old snapshots (26 files, 31 MB)
  and drafts, git-ignored. My `rm -rf` was refused by the permissions, rightly. **Remedy**: the dev deletes it
  (`! rm -rf ~/Desktop/WebstormProjects/europe-map/packages/cartographer/.autosave`). **Severity: cosmétique.**
- **The automatic saves no longer pile up in `years/`** (2026-11-28): the copies `<map>.autosave.<date>` are off by
  default (the dev: « ça ne nous sert à rien dans notre cas »), ticked in _Fichier › Garder une copie à chaque
  ouverture_, the choice kept in the browser; the 50-odd folders already written were deleted by the dev the same day.
  Ticked, they pile up as before, one per opening. **Severity: cosmétique.**
- **A view carried from one map to the next that cannot be read opens on the whole backdrop, said in the console**
  (2026-11-02, `persistence/carriedView.ts`) — my choice, a comfort and not the map. **Severity: cosmétique.**
- **A panel docked or floated is mounted again, and loses what it held on its own** (2026-11-02, CARTO-342, review
  ARCH-002): a docked panel lives in the column, a floating one in a portal on `body` (in the floating panels' layer,
`.dock-floating`, since CARTO-710) — two parents, so React remounts it
  on each move between them. What is in the store survives; a panel's own state does not (a list's scroll, an open
  menu, a draft in `{Territories}`' dialogue). **Remedy if it bites**: one parent for every frame, the floating ones placed
  by `position: fixed` — and then `dockGeometry`'s `:scope > .panel-frame` must leave the floating ones out.
  **Severity: à savoir.**
- **A stretch pasted leaves its points unselected** (2026-11-05, CARTO-345, `s22` « # 2 ») — the scenario asks for them
  selected; the canvas owns the white arrow's selection and the store only reads it (`setSelectedAnchors` is the canvas
  telling the store), so nothing outside the canvas can select anchors today. **Trigger**: the dev's walk of the stretch's
  paste — if he misses the selection, a way for the store to hand the canvas a selection. **Severity: cosmétique.**
- **A name already in the map is refused in the status bar, not by the dialogue `s22` describes** (2026-11-05) — that
  dialogue sends the author to the paste of a stretch, which exists since `e833792`. **Trigger**: the sheet's paste,
  built with its own dialogue — both dialogues in one block. **Severity: à savoir.**
- **The hemisphere letters stay French in the English interface** (2026-11-07, CARTO-368 review A11Y-001 · ARCH-001):
  `viewport/coordinateLabel` writes `E`/`O` and `N`/`S` whatever the language, by its decision of 2026-09-17 (_"the
  letters are French because the interface is"_), so the status bar and a city's box read « 0°25′O » under « Coordinates ».
  **Trigger**: the language switch, ATLAS-266 — the letters from the catalogue, both callers and their tests in one pass,
  the dev's call. **Severity: cosmétique.**
- **Two ways of telling an anchor lies on a water** (2026-11-08, review ARCH-002 of the retrace that takes a neighbour's
  land): `borderSnap.anchorOverWater` asks the anchor's **provenance** (taken from the coast), `waterVertex.waterVertexOf`
  its **position** (exactly on a coast vertex). They disagree for a coast anchor moved off the line, or a hand-placed one
  exactly on it. Left open by my decision: the provenance rule is the dev's of 2026-10-13 and changing it changes which
  clicks follow the shore. **Remedy**: one criterion — `waterVertexOf` against `session.snap` — once the border snap's
  context carries the backdrop's frame. **Severity: à savoir.**
- **The retrace preview does not foresee a follow at the end click** (2026-11-08): a click ending on the target's
  anchor after a neighbour's anchor of the same ring follows that ring (`borderRunTo`), which the preview
  (`retraceView`) does not lay — it can promise a retrace the click then refuses as « too short » (France swallowing
  the whole Empire, `retrace.test.ts`). Masked until that day by the loop refusal. **Remedy**: the preview lays the
  same follow as the click. **Severity: cosmétique.**
- **The coast is the land mask's own, and a colour stops on it** (2026-11-12, CORE-421, review ARCH-002): the Cartographer traces
  the coast on the mask's full grid (5 120, `loaders/vectorLayers.ts`) and makes its sea image (`loaders/backdropSource.seaOnly`) in
  the page, at the opening — about 2 s for the trace, and one coverage read per backdrop pixel for the sea, not measured. **Remedy**:
  both in the compute worker, beside the bake, as the atlas's coast goes to the build — CARTO-749 (the atlas's since 15/12,
  ATLAS-430). **Severity: à savoir.**
- **Left open by the review of 2026-11-13** (my decision, all low): (1) **the view is written twice when a map changes**
  — at every change by `state/keepView.ts`, and once more by `changeMap`'s `carryView`; redundant, harmless. (2) **Each
  keystroke in a list's filter rewrites the whole kept state**, the cities shown included (`state/keepListView.ts`) —
  not measured; debounce, flushed on `pagehide`, if a long selection ever makes typing lag. (3) **The retrace's report
  reasons by territory, not by ring** (`core/editor/retrace.ts`, `detached`): a territory with two rings over one stretch, one
  letting go, would be said to keep its points. **Severity: cosmétique.**
- **The retrace's scenario still says the start moves to any anchor further along** (2026-11-13): since `4e563cb` a
  second click on a non-neighbouring anchor ends the run on a straight segment, and on an open outline the two ends are
  no neighbours. **Remedy**: `/scenarii-to-code` §7 on `s03`'s _Retracing a stretch_. **Severity: à savoir.**
- **A territory with no colour (`none`): the form offers it, the rail's swatch does not** (2026-11-19, CARTO-484). The
  form's colour field holds three states — a colour, « automatic », « none » (`allowNone`, design system 0.10.0) — and a
  tribe set to « none » is the **name-only people** (the Sámi and the Kvens of 1100): no fill, no fade, no edge, its
  name alone; in the Cartographer it keeps the tool's blue outline, as every outline does. **Left as it is**: the rail's
  swatch offers a colour or « automatic » only (`ui/utils/colourOrAutomatic` refuses a `'none'` there), and « automatic »
  pressed in it on a territory with no colour changes nothing (`recolouring`); the list shows the struck swatch.
  **An overlap with a territory with no colour lays an empty stripe since 2026-12-17** (CORE-486, one rule for both
  applications, `core/data/overlapHatches.stripeInks`): the other territory's stripes over the bare ground; a piece of
  uncoloured territories alone is not hatched. **Severity: à savoir.**
- **The sign-in (CARTO-535) leaves five points open, by my decision after its review of 2026-11-25** (the dev: « tu es
  libre »): (1) **the account gate is the page's only** — the dev server's write routes (`/__years`) take any request
  from this machine, signed in or not; harmless while the Cartographer runs on the dev's machine alone — since
  2026-11-26 the CMS's own route (`/__cms/territories`, CARTO-498) needs the session, which the CMS checks.
  **Trigger**: the Cartographer online (CARTO-200). (2) **`CMS_URL` is not
  checked**: an `http://` address off the loopback would carry the password in clear. **Trigger**: the CMS online
  (REPO-533). (3) **A sign-out the CMS could not close shows nobody signed in**, the refusal said in the form; the
  cookie may still be valid, and a reload signs back in — staying signed in instead would trap the dev in the editor.
  (4) **The « session » alarm is never withdrawn** by a later good answer: the author dismisses it, as a dialogue he may
  be reading is never closed under him. (5) **Screen-reader courtesies** (the editor's rule): the greyed « Se
  connecter » is natively `disabled` (silent at ‹Tab›), the focus is not put back on the password after a refusal,
  « Vérification… » is a live region mounted with its text. **Severity: à savoir.**
- **Le glisser d'un pays dans `{Territories}` laisse deux points ouverts** (CARTO-457, revue du 16/11, ma décision) : un
  relâcher hors des lignes n'est dit qu'en console, pas dans la zone de résultat ; les écouteurs du glisser se réinscrivent
  à chaque rendu du panneau (correct, le glisser vit dans une référence). **Sévérité : cosmétique.**
- **The tabs of the maps open are a tablist half made** (2026-11-25, CARTO-556, review A11Y-001, my decision): each tab's
  cross sits inside the `role="tablist"`, beside its `role="tab"`; no tab names a panel, and the arrows do not move
  along them. Every control stays reachable by ‹Tab›; a screen reader may count the tabs without their crosses.
  **Trigger**: several maps open at once — then the crosses out of the tablist's children (or the wrappers
  `role="presentation"`), and the arrows along the tabs. **Severity: cosmétique.**
- **« Ajouter au CMS » (CARTO-498) leaves four points open, by my decision after its review of 2026-11-26**: (1) **a 403
  of the CMS is read as a session lost**, the session's dialogue opened (`devServer/cmsTerritories.ts`): true while every
  signed-in user may create a territory (`Territories` sets no access). **Trigger**: accounts with roles (CMS-228) —
  then a right refused must be told apart, say by asking the CMS who is signed in before opening the dialogue. (2) **Two
  clicks before React re-renders** would send two creations: the guard reads the render's `sending`; React 19 renders a
  click's update at once, and the base's unique index on a territory's Wikidata refuses the second, said under the
  button. (3) **The focus is lost** when the button greys and when it turns into the link (A11Y-001), and the line under
  it is a live region mounted with its text (A11Y-002) — the editor's screen-reader courtesy, as CARTO-535's point 5.
  (4) **The loopback names are written twice**, the server's `LOOPBACK_HOST` and the page's `deploymentMode` (ARCH-004):
  the server's is the guard, the page's only shows the button. (5) **The line under the button outlives what it
  says** — seen in the walk of the same evening: « Le CMS l’avait déjà : relié au territoire n° 657 » stays after the tie
  is removed and the Wikidata id changed, until the next press. (6) **The « Le CMS » alarm is never withdrawn** by a later success (review QUAL-003): the author
  closes it, as the « session » alarm of CARTO-535's point 4. **Severity: à savoir.**
- **The two hours of a session are written in three places nothing ties** (2026-11-26, CARTO-567, review ARCH-001, my
  decision): `tokenExpiration: 7200` in the CMS (`collections/Users.ts`), the keeper's beat of ten minutes
  (`persistence/sessionKeeper.ts`, `PROLONG_EVERY_MS`) and the comments that reason from both. The Cartographer cannot
  read the CMS's setting. Harmless while the CMS's length stays well above the beat. **Trigger**: a CMS length brought
  near ten minutes — then a working author would be cut between two beats; derive the beat from one shared length.
  **Severity: à savoir.**
- **[Check this year] (CARTO-568) leaves five points open, by my decision after its review of 2026-11-27**: (1) **the
  store's territories have two writers** — the export at a map's opening, the CMS read live at the check — and the last
  wins (ARCH-002): a map opened after a check goes back to the export's list, older; the form's locks then read it, and
  a territory created since, or dates entered since, lock nothing until the next check. Harmless: a lock can only fall
  away, never hold a wrong value. **Trigger**: the dev missing a lock — then the live list outlives a map's opening.
  (2) **The reading of a Payload territory is written twice**, the export's (`packages/cms/src/export/toContentTerritory.ts`)
  and the dev server's (`devServer/territoryList.ts`); the CMS package cannot be imported by the Cartographer. **Trigger**:
  a field of the territories changed — then one reader in core taking `unknown`. (3) **`editTerritories` rolls back by the
  territories' array** (ARCH-005): right while `updateTerritory` writes nothing else. (4) **The check's hook runs online too**,
  subscribed to every document version while the dialogue is never mounted (ARCH-002 of the second batch): the bar
  re-renders at each gesture, as it does already for its undo label. (5) **« Aligner » leaves the focus on the page's
  body** when its row goes (A11Y-002), the editor's screen-reader courtesy as CARTO-498's point 3. **Severity: à savoir.**
- **Left open by the review of CARTO-665** (2026-12-07, my decision, all low): (1) the ink's rule — the ink in the
  core, `casingFor` for the casing, every width times the weight — is written twice, `atlas/borderStrokes.withInk` and
  `canvas/paint/borderPainter` (ARCH-002); a shared pure function in core the day a third reader comes. (2)
  `BorderHand` carries `weight` (already times the author's multiplier) and `scale` side by side (ARCH-003). (3)
  `casingFor`'s two inks and its threshold are hard-coded beside `borderDisplay`'s palette (ARCH-004). (4) An
  override's details are in its tooltip only, at the pointer; an orphaned one is marked by its colour alone; the row's
  targets are 18 px (A11Y-001 to 003, the editor's screen-reader courtesy and its density). **Severity: cosmétique.**
- **The reference images' pixels are never freed in a session** (2026-12-11, CARTO-697, review ARCH-001 · QUAL-002, my decision):
  `canvas/referenceImageDesk` keeps each decoded plate until the page goes. An undo of « open the image » must be redone with
  its pixels, so freeing when an id leaves the list would break the line; a map opened afterwards reloads the page, which frees
  them all. Bounded by the plates one session opens, but a scan is tens of MB decoded. **Remedy**: free an id once no step of
  the line nor marker holds it (the line would tell which ids it holds). **Trigger**: the Images panel's « remove » (EHA-700) and
  the transformation box (EHA-699) multiply the images. **Severity: à savoir.**
- **The reference images kept in a map's folder are never cleaned** (2026-12-11, CARTO-697, my decision): `years/<map>/images.json`
  and `years/<map>/images/<id>.<png, jpg…>` (the image itself since CARTO-730, 2026-12-13; a JSON of base64 before) are the map's own since the dev's call of 11/12, so they follow
  its folder; git ignores them (`.gitignore`) and the deploy leaves them out (`site/deploy/assemble.isReferenceImageFile`). An image
  taken off the map leaves its file there. **Remedy**: the endpoint deletes the files the manifest it is handed no longer lists (a
  `remove` on the disk port). **Trigger**: the dev's disk. **A map opened under a second name** (*Save as…*) gets its own copy of the
  files, written at the next change. **Online, there is no dev server to keep them**: the images then live in the browser (IndexedDB,
  by map) with an export to define — **not built; the dev asked to think of that scenario**. **Severity: à savoir.**
- **The reference images' write is not flushed when the page reloads** (2026-12-11, CARTO-697, review ARCH-003, my decision):
  a change is written 600 ms after the last one (`persistence/referenceImageKeeper`), and opening another map reloads
  the page at once (`openMapStorage.reloadOn`), so an image laid or taken off in that window, or a plate still uploading,
  is not kept, and nothing says so. A `pagehide` flush would not hold: a `fetch` of tens of MB is cut with the page. **Remedy**:
  the reload waits for the keeper (`reloadOn` becomes asynchronous across `mapGestures`). Still open after the images moved into the
  map's folder (11/12): the keeper is the same. **Severity: à savoir.**
- **The drawing's commands are refused in the images' mode by a guard `main.tsx` wires, which no test reaches**
  (2026-12-11, review R-2): `ui/utils/drawingCommands` is tested alone (a stub `onMap`), the menu's greying and the canvas's
  keys have their own tests, but that `main.tsx` passes the five commands (copy, copy sheet, paste, select all, stacking)
  through `onDrawing` is read, not asserted — the composition root has no harness. **Remedy**: a walk in the browser (the
  dev's, or Playwright) over ‹cmd+C›, ‹cmd+V›, ‹cmd+A› and ‹cmd+↑› in the mode. **Severity: cosmétique.**
- **A meshed reference image is painted by up to 512 clipped triangles a repaint, and nobody has timed it** (2026-12-11, EHA-699,
  review QUAL-006): each triangle is a clip, an affine map and a `drawImage` of the whole file (`canvas/paint/imagePainter`), at every
  pan and zoom; a flat image keeps its one affine map. Fewer cells (`MESH_CELLS` = 16) is the cheap lever, a mesh kept per image is
  not — the points cost microseconds, the draws do not. **Remedy if a pan stutters**: fewer cells while the pointer is down, or the
  warped image baked once into a layer at the zoom's rest. **Trigger**: the dev's pan over a large plate. **Severity: à savoir.**
- **A corner of a reference image has no keyboard path** (2026-12-11, EHA-699, review A11Y-001): the handles are canvas squares, dragged
  by the pointer; the envelope's sliders and buttons are keyboard-operable. The dev's Illustrator has numeric fields for it (his
  *Transform* panel: X, Y, W, H, an angle, a shear) — **the remedy, not built**: the same fields in `{Images}` for the image selected.
  **Severity: cosmétique** (the editor's courtesy).
- **An envelope the corners cannot carry is refused, not clamped** (2026-12-11, EHA-699): a narrow trapezium under a wide fan the other
  way sends a point of the picture to infinity (`core/editor/imageMesh.isMeshable`), so `previewImageWarp` and `previewImageCorners`
  decline it with a `console.warn`, said once for a run of the same refusal, and a gesture refused all along records no step (the review
  of 2026-12-13); a manifest that holds one is not read. The gate meshes at the painter's resolution (`MESH_CELLS`, 16): a 4 × 4 gate let
  through arcs the painter could not mesh. The author sees the slider or the corner stop. **Remedy if it bites**: say it on screen (the
  status bar), as a refused gesture of the tools is. **Severity: cosmétique.**
- **The turn cursor of a reference image was drawn without being seen** (2026-12-11, EHA-699): `cursors/rotate.svg`, an arc and an arrowhead
  in the cursors' white-and-dark style, hot spot at its centre; the resize and move cursors are the platform's keywords. **Trigger**: the
  dev's first try. **Severity: cosmétique.**
- **No scenario describes opening a reference image and its handles** (2026-12-11, CARTO-697, EHA-699; audit of `/scenarii-to-code` §7d): the
  envelope, the transformation, the gear and the merge have theirs since 2026-12-13 (`s25-reference-image-envelope.md`); opening an image, the
  images' mode and the eight handles on the canvas still have none. **Remedy**: add them to `s25` or a sibling at the next ticket of the images
  (CARTO-708). **Severity: à savoir.**
- **Under ⟨retrace⟩ (`R`, and `W` too) a contour is never offered to close** (2026-12-11, the dev's walk of the 476 map): `canvas/tools/toolSession.closingOffer` answers only under the Pen (`inputs.tool === 'draw'`, `P` or `Q`), by design — a retrace ends on an anchor of the outline it corrects. The dev drew with `W`/`R`, saw no closing mark and could not close, and read it as « the tool does not work ». The Pen resumes an open outline (a click on an end) and closes it (the first point, or ‹enter›). **Remedy to decide with him**: let ⟨retrace⟩ close too, or say it on screen when the tool refuses — nothing tells him today (the refusal is silent, against `rules/error-handling.md`). His other « it does not close » of the same evening was **not reproduced**: a ring of 317 anchors closed and was written at 15 h 10. **Severity: à savoir.**
- **The reference images' manifest changes format with EHA-703 and the dev's server keeps the schema it loaded** (2026-12-11): `stretch`, `stretchStart`, `hidden` and `mergedFrom` are keys an older server refuses — every write answers 400, the page says « images non gardées » and the transformation made since is lost at the next reload (it happened at 14 h, with the first keys). **Remedy**: the commit or the copy that changes the format says, in the same breath, that `pnpm dev:cartographer` must be restarted — the general entry at the top of this file. **Severity: blocking until the restart.**
- **{Images}'s panel grows with the settings opened under its rows** (2026-12-11, EHA-705): with the gear of one image open, « Départ » is cut at the foot
  of the dock and the column scrolls. **Remedy to settle with the dev**: a zone of its own that scrolls, or the panel taking the height — his call.
  **Severity: cosmétique.**
- **A uniform scale or a move does not count as « adjusted »** (2026-12-11, `core/editor/imageFields.ts` `isImageAdjusted`): the gear of a plate only moved or
  enlarged without distortion stays off. **Remedy**: if the dev wants it on, the image must carry a mark that it was touched. **Severity: à savoir.**
- **« Importer des pays… » lists only the territories present at the map's year** (CARTO-736, 2026-12-17,
  `core/content/territoriesOfYear`): named by a city sheet of the year in its chain, by a link of the year, or dated
  around it by its own dates. **What it misses**: a territory whose only presence is a title covering the year — the
  export writes no title's date; and the base is entered year by year (37 243 sheets and 2 366 of 2 370 links at one
  year, 2026-12-17), so a map of 1410 gets an empty list until 1410 is entered or the durations are (the dev's next
  step). Each row is a design-system checkbox, not timed on a long list. **Remedy if it lags**: a virtualised list.
  **Severity: à savoir.**
- **The map's canvas restarts whenever one of its fourteen dependencies changes identity** (2026-12-17, CARTO-336, review
  ARCH-003, my decision): the surface's ref callback (`MapArea/hooks/useSurface`) is kept across renders only while the
  store, the backdrop, the layers, the style, the colours, the history, the image desk and the four status writers stay the
  same objects — and a restart costs 3.6 s (measured on 1100: it was the slowness of a panel docked or floated, every
  render of the editor restarting the canvas). All are stable today (module constants in `main.tsx`, `useStatusWriters`),
  and the two hooks' tests pin their own stability; nothing pins the chain from `main.tsx` down. **Trigger**: a prop
  handed inline (`style={{…}}`) or a wrapped `colours` — the map slow again at every render, silently. **Remedy then**: the
  handlers behind a ref read at call time, the restart list reduced to what the canvas is made of (store, backdrop,
  layers). **Severity: à savoir.**
- **The choice of several territories in `{Territories}` is made with the pointer only** (2026-12-21, CARTO-769, review A11Y-001
  · A11Y-002, my decision): ‹ctrl›/‹cmd›-click and ‹shift›-click build it; at the keyboard ‹enter› chooses one row, and
  ‹shift›+↑↓ or ‹ctrl›+‹space› are not built (declared in `s26`) — the list says `aria-multiselectable` all the same. And
  the size of the choice is said nowhere but in the confirmation's question; the dialogue keeps its fixed name. **Trigger**:
  the dev wanting the keyboard path — then the keys in `useListCursor` before its early return on modified keys, the
  stacking shortcuts (‹cmd›+arrows) kept, and a live region already mounted for the count. **Remedy for both, later**:
  the rule lifted into the design system's behaviours (a list-selection service, its keys with it), which the dev
  asked about the same evening. **Severity: cosmétique** (the editor's courtesy).
- **« Synchronize territory » and « Ajouter au CMS » without a Wikidata id leave two points open** (2026-12-23, CARTO-794, before its review):
  (1) **a creation cut after the CMS accepted it is made twice** when the territory has no Wikidata id: the page says « Rien n'a été
  écrit » and the form open does not read the CMS again — close and reopen it: the first one then shows among the records of a like name
  (`core/data/similarTerritories.ts`). A record whose name shares no word with the territory's (« Principality of Hum », « Zachlumie ») is not
  proposed: 13 of the 1 493 tied territories of 1100 to 1500, measured by hiding their identifiers — the search by typing stays. (2) ~~a suzerain corrected in
  place keeps the citations of the reading it replaces~~ and (3) ~~several suzerains in force are corrected one only~~ — done on 2026-12-23
  (CMS-797): what is in force is ended or put in the bin whole, never rewritten; the dialogue still *shows* the first only. (4) The map named with a proposed suzerain is its **year** (« 1300 »), never its folder (`1300-sans-gisco`).
  **Trigger**: the dev's walk. **Severity: à savoir** ((1) gênant if it happens).
- **The territories' menu leaves two points open, by my decision after its review** (2026-12-23, CARTO-795): (1) `TerritoryDialogs` and what only it
  uses still live in `ui/components/TerritoriesPanel/internal/`, though the editor mounts them and no longer the panel; their own folder
  asks to split the panel's catalogue and `utils/territoryDeletion`. (2) The focus goes back to the list by the class `.territories__list`, read
  in `utils/focusTerritoryList.ts` and `hooks/useArrangeMenu.ts`: renamed in `TerritoryList`, it would stop without a word. **Trigger**: the next change
  of either file. **Severity: cosmétique**.
- **The locks of an aligned territory are gone** (2026-12-23, CARTO-794): what the entry on [Check this year] says of them (its point 1) no longer
  holds.
