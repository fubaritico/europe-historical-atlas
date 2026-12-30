---
paths:
  - "packages/core/**"
---
# Known issues — core

Open issues of `packages/core`: the document model, the history, the derivations. Loaded by path; indexed in `.claude/known-issues.md`.

- **Un tronçon entre deux ancres de côte est lu comme de la côte, même s'il coupe la terre** (15/10, QUAL-001).
  Depuis que la côte est demandée avant l'inclusion (les îles dalmates de Venise), un trait droit tiré de côte à
  côte en travers d'une presqu'île — le cou d'un duché tranché d'un seul segment — perd sa frontière avec le pays
  qui l'englobe. **Mesuré sur les 137 pays de 1100 : aucun cas** ; ~200 tronçons changent, tous ≤ 5,7 km (de vraies
  côtes face à un canal étroit), sauf une corde de 17,2 km… au-dessus du golfe de Naples. Remède le jour où ça mord :
  exiger que les deux ancres soient **consécutives sur le trait de côte**, pas seulement prises dessus.
  **Sévérité : à savoir.**
- **Un geste modifie le document AVANT que l'historique l'enregistre : si la copie échoue entre les deux,
  `ctrl+z` ne peut plus revenir dessus.** Relevé en écrivant `createTerritory` (4d-2 (c1), 08/10), et **écrit
  une fois ici plutôt qu'argumenté à chaque action** : les gestes de dessin de `(d)` — poser une ancre, en
  déplacer une, fermer un anneau — auront tous cette forme.
  **Dans l'ordre** : (1) le geste modifie le document, (2) l'historique en prend une copie pour pouvoir y
  revenir, (3) l'état est publié. Si l'étape 2 échoue, le pays est **dans le document mais pas dans
  l'historique** : rien ne sait le retirer. `canUndo` reste faux et aucun pas n'apparaît — c'est exactement
  ce que le test « propagates a failing copier » vérifie.
  **Pourquoi on ne le corrige pas** : les deux remèdes coûtent plus que le défaut. Copier *avant* de muter
  doublerait le coût de chaque geste (~265 Ko le pas) pour couvrir un cas qui n'arrive pas —
  `cloneYearDocument` sur un document valide ne lève pas, et un `RangeError` de mémoire aurait déjà tout
  emporté. Rattraper et défaire serait un `catch` qui continue, ce que `rules/error-handling.md` demande de
  discuter avant d'écrire : l'échec est **propagé bruyamment**, et c'est la branche choisie.
  **Déclencheur** : le jour où un copieur peut légitimement échouer — si un pas se met à sérialiser, ou si
  l'autosave de `s15` partage ce chemin. **Sévérité : à savoir, pas bloquant.**
- **Recharger un jalon jette ce que la ligne tenait après lui, et rien ne le décide encore.** — CARTO-198 `restoreMarker`
  remplace la ligne par ce que le jalon a gelé ; ce qui suivait le pas marqué disparaît. Le code **ne prend
  aucune politique**, délibérément : le mécanisme est dans `core`, la décision appartient au chrome, et
  `rules/error-handling.md` en fait une décision produit et non un détail d'implémentation.
  **Les trois réponses sont écrites dans `s14-history-panel.md` avec leur coût.** Proposition : poser un
  jalon automatiquement avant de recharger, donc rien n'est jamais perdu — au prix d'une liste qui grossit
  seule. **Sévérité : à savoir, décision du dev, ne bloque pas l'étape 4.**
- **Un jalon fait que le plafond de 50 pas cesse de borner la mémoire.** Il tient sa propre suite d'entrées
  par référence, donc ce que la ligne laisse tomber reste vivant sous chaque jalon qui l'a gelé. C'est
  **le but** d'un jalon, pas un défaut — mais ça veut dire qu'un éditeur laissé ouvert avec dix jalons profonds
  tient dix lignes complètes. **Cosmétique aujourd'hui** (aucune interface), et le remède existe déjà :
  `[Clear]` sur un jalon. À re-mesurer si l'usage réel montre des jalons nombreux.
- **Un override de bout survivant à la suppression d'un pays garde ses ancres en vie.** `referencedAnchors`
  compte un `RunBorder` comme une référence, délibérément : un trait posé à la main est une décision, et
  laisser tomber les points sous lui l'annulerait en silence (ce que `s13` interdit). Conséquence assumée :
  supprimer un pays dont un tronçon était stylé laisse ces ancres dans le fichier, invisibles, sans aucun
  contour qui les tienne. **Le remède est `{Overrides}`**, qui existe depuis le 13/10 (`2b9caf0`) avec son `[Clear]` —
  reste à vérifier qu'il liste ces ancres orphelines (corrigé le 17/10 : l'entrée le disait absent). **Cosmétique tant que l'éditeur n'a pas d'interface** ;
  à ne pas « corriger » en supprimant l'override, ce serait le défaut inverse et plus grave.
- **`packages/core/README.md` décrit un paquet qui va changer.** — REPO-229 Il annonce « le format, les lecteurs, le
  compositeur, les maths ». ~~Le **type de date historique**~~ — **fait le 21/10** (CORE-217) : `time/` et
  `editor/` sont dans le schéma des couches, `i18n/` (ICU) aussi. Reste : le compte des
  suites (« Twenty suites », périmé) et l'introduction, qui ignore le Cartographe. Cosmétique — mais un README de
  paquet est la première chose qu'un lecteur ouvre dans un monorepo, donc il ne doit pas mentir longtemps.
- **Les années du format acceptent l'an 0** (21/10) : le `year` de chaque fichier d'année comme `existsFrom` et
  `existsTo` d'un pays sont un même `z.int()` nu dans `yearFormat.ts` ; le type de date de `time/` refuse l'an 0,
  eux non. Mesuré le 21/10 sur tout ce qui est commité (`years/index.json`, les trois fichiers de 1100) : aucun an 0. Remède : les faire passer par `time/` le jour où le format des
  années change pour DESIGN-262 (palier 6, la scission territoire / dépendance / lien) — pas avant, ce serait une
  migration des pays de 1100 pour un cas qu'aucun ne contient (mesuré le 21/10 : 142 pays, aucun an 0). **Sévérité : à savoir.**
- **The overlaps' sequence is written twice** (2026-11-09, ATLAS-399, review ARCH-003): shapes, candidate pairs, their
  share and its cut, with the refusal skipped and handed back — in `data/yearOverlaps` (the atlas, a year whole) and in the
  Cartographer's `canvas/overlapCache` (memoised per shape and per pair, so a gesture costs tens of milliseconds, not
  ~0.8 s). A change to the refusal rule or to the cut's order made in one hatches other ground in the other. **Remedy**:
  one sequence in core taking the shape and the pair steps as callbacks, the cache plugging its memoised ones in.
  **Severity: worth knowing.**
- **A co-vassal whose outline is open is not carved, and nothing says so** (2026-11-13, review ARCH-003): the carving
  reads closed areas only (`editor/carve.ts`, `closedClaimsOf`); only the suzerain's own open outline is held back and
  said. Saying it would mean measuring the overlap at every close, for a rare case. **Trigger**: the dev meets it.
  **Severity: cosmétique.**
- **A hole that overflows its outline makes the atlas fail the whole year** (2026-11-13): `polygon-clipping`'s union of a
  realm (`pipeline/vassalBands.ts`, `unionRings`) threw *"Unable to find segment … in SweepLine tree"* on a Hungarian
  enclave whose corner lay 40 m outside Croatia — no territory drawn, a message nobody can read. Fixed in the data
  (`3e5d00c`). **Remedy**: the maps' diagnostic in the CI, which names the territory, the ring and the point — CORE-428.
  **Severity: gênant.**
- **The rank check says nothing of a rank with no score** (2026-11-20, CORE-489, reviews ARCH-002 · QUAL-003;
  `data/ranks.rankScore`): the despotate (the dev: not decided — it does not appear before 1204, to settle before the
  map of 1300); the kinds only the CMS's register holds — a city, an abbey, an office, a patriarchate, and the
  **episcopal lordship**, whose sister the archiepiscopal one scores 4; a rank outside the list, as the `state` the
  Papal States carry in the four maps (the form offers it only because they use it — theirs to rename, the dev's
  call); and, on the CMS's city sheet, a title whose territory's kind the answer did not carry. A chain through one
  of them is not checked at that step, and no line says so. **Remedy**: a score for the episcopal lordship and the
  despotate, the dev's to give. **Severity: à savoir.**
- **The fold leaves slivers where a folded territory and its neighbours do not share their anchors, and one receiver's
  shape is then refused** (2026-11-29, CARTO-588, seen in the dev's atlas): `data/atlasFold` removes a shared limit by
  its two anchor indices, so it needs both outlines on the same anchors. Measured: 73 rings of six points or fewer left
  in the 24 receivers of the detailed 1200, 78 in the atlas's 1200 — in the drawing, not made by the simplification —
  and `polygon-clipping` refuses the folded shape of the Duchy of Spoleto (and of Aquitaine in the detail): *"Unable to
  complete output ring"*, a `console.error`, **its overlaps not hatched**; its fill, its borders and its name are drawn.
  Unfolded, no shape of either map is refused. Dropping the rings of no area (six of them) did not cure Spoleto — tried
  and taken back. **Remedy**: in the data, the folded territories welded on their neighbours' anchors (the historian's
  scripts; `editor/anchorWeld` does it for a paste); in the code, only if the data cannot — the diagnostic of CORE-428
  naming the territory and the point. **Since the evening of 2026-11-29** the historian's
  clean-up welded the map: 23 such rings left in 1200, and no shape refused any more — Spoleto's overlaps are hatched.
  **Severity: cosmétique.**
