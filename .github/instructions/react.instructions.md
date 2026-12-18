---
applyTo: 'packages/ui/src/**,packages/cartographer/src/ui/**,packages/cartographer/src/state/**,packages/site/**/*.tsx'
excludeAgent: 'coding-agent'
---

# React and Zustand here

<!-- From `.claude/skills/react-canvas-and-panels`, `.claude/skills/zustand-react-pattern` and `.claude/rules/architecture.md`
     (Components). Changed there, changed here in the same commit. -->

## Components

- One file, one component. A component's folder holds `<Name>.tsx` and its test, `hooks/` (one per file), `internal/`
  (its children, not nested), `utils/` (its functions, one per file — never beside the component in its `.tsx`), `i18n/`
  (`fr.json`, `en.json`, `index.ts`), and `index.ts`, the folder's only door. What several components use sits one level
  up (`ui/hooks/`, `ui/utils/`, `ui/i18n/`). Nothing React outside `ui/`; nothing but components in `components/`.
- Texts come from `useTranslation(...)`, never a literal.
- **An icon is a `.svg` file**, imported as a component (`./copy.svg?react`, svgr) so it takes the button's colour.
  Never points, paths or an inline `<svg>` typed into a `.tsx`.
- **A panel is handed its slice**: a shell that knows nothing, a pure view that takes values and actions as props, and
  a thin binding — the only place that reads the store. **A view that selects from the store itself is the
  anti-pattern**: it can no longer be rendered with literals.
- The store reaches a component as a prop (`{ store }`); there is no module-level store to import.

## Canvas

- A canvas is owned by a **ref callback that returns its cleanup** (React 19), not by an effect: subscription and
  painter created there, both torn down in the returned function. StrictMode mounts twice: a cleanup that leaves a
  listener behind shows as a doubled repaint.
- **Per-frame state never goes through React** (drag viewport, rubber band, marquee, hover): no `useState` at 60 Hz.
  The store holds the settled value; the status bar is written imperatively.
- Canvas size in device pixels (`client × devicePixelRatio`), read at resize, never cached; a `ResizeObserver` created
  and disconnected in the same ref callback, not a `window` resize listener.
- The wheel listener is `{ passive: false }` on purpose (the wheel is the zoom); "make it passive" is a wrong remedy here.
- App-wide initialisation never in a component's effect.
- `viewport/` and `geometry/` are pure and never import `state/`.

## Zustand v5

- A store is built by a factory at the composition root (`createCartographerStore(deps)`), never at module level.
- One slice per owner of a piece of state (who writes it), named after what it owns. State with one writer and one
  reader in the same component is `useState`, not a slice.
- `create<T>()(...)` — the extra parentheses are required. Middleware on the combined store only. A slice is typed
  against the combined store.
- **One selector per value**; a selector returning a new object re-renders on every change (or `useShallow` from
  `zustand/react/shallow`; the v4 `shallow` second argument is gone).
- **Selecting a document mutated in place, or getters that build a new array per read, lies**: select a version counter
  or a flat snapshot published at the action.
- After every `await` inside an action, read through `get()`; never call `get()` while building the initial state.
- Derived values in the selector, not stored beside their source.

## Tests

- `@testing-library/react` + `user-event`; assertions through the DOM (`jest-dom` is not used on purpose).
- Each React package has a `vitest.setup.ts` calling `cleanup()`.
- Views tested with literal props, no store; actions tested against stubs; one store per test, built by the factory.

## Accessibility

- **The atlas's interface** (`packages/ui`, `packages/site`) is published: WCAG 2.1 AA in full — accessible names,
  labels, roles (no `<div onClick>` without role, `tabindex="0"` and a key handler), keyboard reachability and visible
  `:focus-visible`, ARIA states matching the real state, live regions for status, contrast ≥ 4.5:1 for text and ≥ 3:1
  for UI parts, targets ≥ 24×24 px, colour never the only channel, `prefers-reduced-motion` respected, no positive
  `tabindex`.
- **The Cartographer** is a drawing tool for sighted contributors: keyboard and legibility are checked the same way,
  but screen-reader semantics and contrast are low at most.
