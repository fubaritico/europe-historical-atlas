import globals from 'globals'
import tseslint from 'typescript-eslint'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

import rootEslintConfig, { layerBoundary } from '../../eslint.config.js'

/** Where the components live, from this package's root — read by the `eha` rules that police their folders. */
const COMPONENTS_DIR = 'src/ui/components'

/**
 * Said by every layer the chrome sits on: the React chrome reads them, never the reverse — the dev, 2026-10-22, when
 * all of it moved under `ui/` (`rules/architecture.md`, *Components*).
 */
const CHROME_ON_TOP = 'Nor may it import ui/: the chrome reads the layers, never the reverse.'

/**
 * The whole-package ban, composed into every boundary row below rather than declared once.
 *
 * `no-restricted-imports` is a **single rule**, so a later config object replaces its options wholesale
 * for the files it matches — which is why this cannot be a standalone block: it would erase the layer
 * directions under it, silently. Measured, not feared: a package-wide block carrying only this ban is
 * exactly what used to make `--print-config` report no `patterns` at all on a `view/` file (now `viewport/`).
 */
const CARTOGRAPHER_IS_2D = [
  {
    name: 'three',
    message:
      'Package boundary: the Cartographer paints on a 2D canvas. If something here seems to need three.js, it belongs in the atlas.',
  },
]

/**
 * This package's layer directions, with **package-relative** globs.
 *
 * They live here and not in the root table for a measured reason (see `layerBoundary`'s header): ESLint
 * resolves a `files` pattern against the directory of the config it loaded, and this package's `lint` runs
 * from this directory — so a root-authored `packages/cartographer/src/viewport/**` row matches nothing. Every
 * row was proved by breaking it.
 *
 * Order matters: the package-wide row comes first so the directory rows, which carry the same ban *plus* a
 * direction, win for the files they match.
 */
const CARTOGRAPHER_BOUNDARIES = [
  layerBoundary({ files: ['**/*.{ts,tsx}'], paths: CARTOGRAPHER_IS_2D }),
  layerBoundary({
    files: ['src/viewport/**/*.{ts,tsx}'],
    forbid: ['state', 'geometry', 'canvas', 'ui', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: `viewport/ is the screen↔backdrop arithmetic, and a viewport is data. It may read core’s geo/ for projection maths and nothing else: a pure layer reaching into the store would be the global singleton rules/modular-architecture.md forbids, and it could no longer be exercised with literals. ${CHROME_ON_TOP}`,
  }),
  layerBoundary({
    files: ['src/geometry/**/*.{ts,tsx}'],
    forbid: ['state', 'canvas', 'ui', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: `geometry/ is the arithmetic of the gestures — nearest anchor, marquee, ring closure, snapping to a polyline. It works in screen pixels on flat arrays and answers questions; it never edits a document and never reads a store. It may read \`viewport/\`, which is the leaf that defines screen space, and core’s geo/ and utils/. ${CHROME_ON_TOP}`,
  }),
  layerBoundary({
    files: ['src/canvas/**/*.{ts,tsx}'],
    forbid: ['ui', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: `canvas/ is the painter, and it decides nothing: positions arrive already in screen pixels and colours arrive in a style object. It may read viewport/ and geometry/ for their types, and the store for what to draw — but never the composition root, which is what keeps it mountable in a harness. It takes a structural 2D context rather than CanvasRenderingContext2D, because jsdom has no 2D context and the alternative is not testing the painter at all. ${CHROME_ON_TOP}`,
  }),
  layerBoundary({
    files: ['src/ui/**/*.{ts,tsx}'],
    forbid: ['main', 'workbench'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'ui/ is the React chrome — it owns DOM elements and wires the layers together, so it may read all of them. It must not reach back into the composition root: a component that imports the entry would run the application to render itself. Nor into the workbench: a plate holds literal fixtures, and a component, hook or util reading one would ship a fixture as data. The workbench row below wins for its own files.',
  }),
  layerBoundary({
    files: ['src/ui/workbench/**/*.{ts,tsx}'],
    forbid: ['main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'ui/workbench/ is a second root: a development page mounting pieces of the chrome alone, on literal data. It may read every layer, as main does, but never main itself — importing the entry would boot the whole editor, backdrop and all, behind a plate meant to load in a second.',
  }),
  layerBoundary({
    files: ['src/loaders/**/*.{ts,tsx}'],
    forbid: ['state', 'canvas', 'ui', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'loaders/ fetches, bakes and projects what the editor draws on. These modules sat beside the composition root until 2026-10-18, because they are what it wires together — but they are not it: they hold real logic and real tests, so they must not reach into the store, the painter, a component, or the entry. Found in review on 2026-10-07, when they had no row at all and only the package-wide three.js ban covered them; the atlas gets away with the same shape because nothing there interrogates its config, while this package has boundaries.test.ts precisely so a missing row cannot go quiet.',
  }),
  layerBoundary({
    files: ['src/cli/**/*.{ts,tsx}'],
    forbid: ['ui', 'persistence', 'devServer', 'workbench', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'cli/ runs in a terminal, not the page (CARTO-456): it judges a map’s cities by the code the canvas paints them by, so it reads the canvas’s verdict, the store’s pure helpers and the loaders’ shapes — never the chrome, the year on disk through the page’s port, the dev server or the entry, which would boot the editor in a terminal.',
  }),
  layerBoundary({
    files: ['src/persistence/**/*.{ts,tsx}'],
    forbid: ['geometry', 'canvas', 'ui', 'devServer', 'workbench', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'persistence/ is the editor seen from its year on disk — open it, save it, through a port. It talks to the store through a structural type and to the server over HTTP only: importing devServer/ would put the server’s validation in the browser bundle and blur the one seam the online tier will replace. It never knows how anything is drawn.',
  }),
  layerBoundary({
    files: ['src/devServer/**/*.{ts,tsx}'],
    forbid: ['state', 'viewport', 'geometry', 'canvas', 'ui', 'persistence', 'workbench', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'devServer/ runs inside the Vite server, not the page: it validates a year through core and writes it to disk through an injected folder. It may reach into nothing of the application — the browser is on the other side of an HTTP request — and only the composition root names it, for the route the two share (yearWriteRoute.ts).',
  }),
  layerBoundary({
    files: ['src/wikidata/**/*.{ts,tsx}'],
    forbid: ['state', 'geometry', 'canvas', 'ui', 'persistence', 'devServer', 'workbench', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: 'wikidata/ reads a public item and says what it holds — names, dates, what it belonged to (CARTO-243). It is a port and pure readers: it knows nothing of the store, the form or the year on disk, so the form and the year check can run it against a stub, and nothing of the editor leaks into a request sent outside.',
  }),
  layerBoundary({
    files: ['src/state/**/*.{ts,tsx}'],
    forbid: ['geometry', 'canvas', 'ui', 'main'],
    paths: CARTOGRAPHER_IS_2D,
    why: `state/ owns what is being edited and must not know how it is *drawn*: the canvas and the tools read the store, never the reverse, which is what keeps the store exercisable without a canvas. \`viewport/\` is deliberately NOT on this list — it is a leaf of pure arithmetic, read from above exactly as core’s geo/ and utils/ are read by its data/, and step 4d puts the settled viewport in a slice. Forbidding it would have been a symmetry where the principle is a direction, and it would have blocked the case we want. What keeps per-frame pan and zoom out of the store is a rule about when \`set\` is called (rules/troubleshooting.md), not an import ban — a ban would equally block the committed value the static canvas reads. ${CHROME_ON_TOP}`,
  }),
]

/**
 * The Cartographer's ESLint config — the root config, plus React.
 *
 * It re-imports the root rather than relying on inheritance because flat config has none: ESLint resolves
 * **one** config file and nothing cascades from a parent directory. So the root is pulled in explicitly and
 * this package's own rules are stacked on top.
 *
 * It lives here rather than in the root file because React belongs to this package alone — the atlas is
 * vanilla three.js and must never see one of these rules — and because the four plugins are this package's
 * own devDependencies.
 *
 * Two plugin shapes worth knowing, both read off the installed packages rather than assumed:
 *   · in eslint-plugin-react-hooks@7, **both** `configs.recommended` and `configs['recommended-latest']` are
 *     still eslintrc format (`plugins` is an array of strings, which flat config rejects outright). The flat
 *     ones live one level down, under `configs.flat`. `flat.recommended` is pinned for the major where
 *     `flat['recommended-latest']` tracks the newest set, so the pinned one is what a gate wants: a patch bump
 *     should not be able to turn the tree red on its own.
 *   · `reactRefresh.configs.vite` is the Vite-aware variant, which allows the constant and compound-component
 *     exports Fast Refresh can actually cope with.
 */
export default tseslint.config(
  rootEslintConfig,

  { ignores: ['dist'] },

  // React. Placed after the root, which is what lets it win where the two disagree — and the root's Prettier
  // config has already switched off every formatting rule these plugins might otherwise argue with.
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      react.configs.flat.recommended,
      // Turns off `react-in-jsx-scope` and `jsx-uses-react`, required by `"jsx": "react-jsx"`: the runtime
      // injects the import, so demanding `import React` would be demanding dead code.
      react.configs.flat['jsx-runtime'],
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        // Only the root directory is overridden, not the discovery mechanism: the root config turns on
        // `projectService`, which finds the nearest `tsconfig.json` by itself and refuses an explicit
        // `project` alongside it. Anchoring it here is what points that search at this package.
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      // Prop types are the types. The rule exists for JavaScript React and only ever fires here as noise.
      'react/prop-types': 'off',
    },
  },

  // Where each declaration sits in a component or a hook — the dev's own rule, adapted from his Fluid plugin
  // and registered as `eha` by the root config
  // (files/plans/eslint-plugin-eha/plan.md). An error, not a warning: one author, nothing to count down.
  // `stores` names the hook a store is selected through; `hooks` gives every custom hook the group of what
  // it returns, and a new hook stops the lint until it has one.
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      'eha/component-body-order': [
        'error',
        {
          stores: ['store'],
          hooks: {
            useArrangeMenu: 'state',
            useCloseOutside: 'effect',
            useAddToCms: 'derived',
            useCmsAddition: 'handler',
            useLiveTerritories: 'state',
            useTerritoriesMenuState: 'store',
            useDeletionAsked: 'effect',
            useSyncFailure: 'handler',
            useSyncReading: 'state',
            useSyncSending: 'state',
            useSuzerainNames: 'derived',
            useTerritorySync: 'state',
            useMapSync: 'state',
            useMapDifferences: 'state',
            useMapPicks: 'state',
            useLineDress: 'handler',
            useOpacityDraft: 'state',
            useNumberDraft: 'state',
            useEnvelopeActions: 'handler',
            useTransformActions: 'handler',
            useOverrideGestures: 'handler',
            useAdditionRefs: 'ref',
            useCitiesView: 'derived',
            useStore: 'store',
            useStatusZones: 'ref',
            useDockFolds: 'store',
            useSurface: 'handler',
            useStatusWriters: 'handler',
            useMenuGestures: 'handler',
            useSliderGesture: 'handler',
            useSelectedImage: 'store',
            useOpenIds: 'state',
            useImageRowActions: 'handler',
            useImageBake: 'context',
            useCmsChannel: 'context',
            useCityFilters: 'derived',
            useColourPickerWords: 'context',
            useDismiss: 'effect',
            useEditorAssets: 'state',
            useFrameGesture: 'handler',
            useFlyoutFocus: 'effect',
            useHoldToOpen: 'handler',
            useHolderDots: 'derived',
            useInsideWindow: 'ref',
            useListCursor: 'state',
            useListedCities: 'effect',
            useRowWindow: 'state',
            useShowChosenCity: 'effect',
            useShowTarget: 'effect',
            useTerritoryRows: 'store',
            useMenuBar: 'state',
            useMapCheck: 'state',
            useCmsReading: 'state',
            useLocale: 'context',
            useLocaleStore: 'context',
            useTerritoryChoice: 'store',
            useTerritoryDeletion: 'state',
            useSeveralDeletion: 'state',
            useListQuery: 'store',
            useTerritoryDraft: 'state',
            useTerritoryForm: 'state',
            useRelayedResults: 'effect',
            useRowChoice: 'state',
            useRowDrag: 'state',
            useRowFilter: 'state',
            useRowRestack: 'handler',
            useTabStop: 'state',
            useShortcut: 'context',
            useToolTitle: 'context',
            useTooltip: 'state',
            useTranslation: 'context',
            useWikidataItem: 'state',
          },
        },
      ],
      // A handler written in the markup escapes `// Handlers`: every one is declared in the body, by name.
      'eha/no-inline-event-handlers': 'error',
    },
  },

  // One entity per file, in a folder per component behind its barrel — the dev's call, 2026-10-18: *« quand
  // tu te balades d'entité en entité … c'est plus facile à lire quand on les a séparément »*. Held for the
  // components already moved into their folder (`src/ui/components/<Name>/` since 2026-10-22, when the React
  // chrome moved under `ui/`). The two `eha` rules that read a component's folder are told where it is; their
  // default is `src/components`.
  {
    files: ['src/ui/components/*/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'react/no-multi-comp': 'error',
      'eha/one-hook-per-file': 'error',
      // A hook only that component uses in `hooks/`, a child only it uses in `internal/` (the dev, 2026-10-18).
      'eha/component-folder-layout': ['error', { componentsDir: COMPONENTS_DIR }],
    },
  },
  // A component's folder is private behind its barrel: from anywhere else, only `<Name>` itself is imported.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: { 'eha/no-reach-into-component': ['error', { componentsDir: COMPONENTS_DIR }] },
  },

  // Architecture boundaries, last so nothing can replace the single `no-restricted-imports` rule after
  // them. The 2D-canvas decision is composed into each one: a 2D context gives the compositing mode the
  // atlas's bake already uses (`overlay`) for free, where WebGL would need a shader, and three.js in here
  // would be a second renderer in the repository. See memory [[editor-canvas-is-2d]].
  ...CARTOGRAPHER_BOUNDARIES
)
