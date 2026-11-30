---
name: story
description: Write the Storybook story of a component of the atlas's interface — Playground (controls) and Showcase (every state in one view), in packages/storybook, the facts handed through a real atlas store — and keep the screen story (Screens/Atlas) showing the whole interface over the map. Use after every new or changed component of packages/atlas/src/ui/components, and when the dev says « story », « storybook », « showcase », « playground », « l'écran », « mets-le dans Storybook ». - Adapted on 2026-11-30 from fubaritico-ds's own `story` skill (its convention, its version).
---

# Story

**Where**: `packages/storybook/stories/atlas/<Component>.stories.tsx`, group **`Atlas/*`**; the whole screen in
`stories/screens/Atlas.stories.tsx`, group **`Screens/*`**. Stories live in the package, never beside the component
(the design system's convention). Run it: `pnpm dev:storybook` → http://localhost:6006.

**The atlas's own look, not a copy**: `.storybook/preview.tsx` imports `@europe-historical-atlas/atlas/ui/styles/sheets`
— the very sheets the application loads, in its order — and wraps every story in the atlas's `LocaleProvider` (the
toolbar's language). Never import a sheet in a story; never restyle a component there.

**The component reads the store, so the story makes one**: `stories/support/atlasSide.ts`, `atlasSide(facts)` — a real
atlas store set to the facts the story wants (`years`, `shownYear`, `requested`, `loading`). The args are those facts,
not the component's `side` prop.

**A component is reached through the atlas's `exports`** (`@europe-historical-atlas/atlas/ui/components/<Name>`,
its `index.ts`) — a new seam the atlas does not export yet is added to its `package.json`, never imported by path.

## The shape — two stories per component, autodocs for the third

```tsx
import { LoadingBar } from '@europe-historical-atlas/atlas/ui/components/LoadingBar'

import { atlasSide } from '../support/atlasSide'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story sets — facts of the store, one JSDoc each. */
interface LoadingBarArgs {
  /** The step running. */
  label: string
  /** How far, `0` to `100`. */
  percent: number
}

const meta = {
  title: 'Atlas/LoadingBar',
  tags: ['autodocs'],
  argTypes: { percent: { control: { type: 'range', min: 0, max: 100, step: 1 } } },
  args: { label: 'Pose des noms…', percent: 42 },
  render: ({ label, percent }) => <LoadingBar side={atlasSide({ loading: { label, percent } })} />,
} satisfies Meta<LoadingBarArgs>

export default meta
type Story = StoryObj<typeof meta>

/** Driven by the controls. */
export const Playground: Story = {}

/** Every state in one view, controls off. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>{/* each state */}</div>,
}
```

## Rules

- Types from **`@storybook/react-vite`** (Storybook 10, the catalogue's `10.4.3`, the design system's version).
- `satisfies Meta<Args>` + `type Story = StoryObj<typeof meta>`; `tags: ['autodocs']` always.
- **Showcase = every state** (at rest, being made, the first and the last map…), inline styles for the layout only.
- A component laid over the map (`position` absolute in `interface.css`) gets `layout: 'fullscreen'` and a positioned
  frame; **the screen story is updated** whenever a component joins `AtlasInterface`.
- **Every story is laid over a still of the map**, chosen in the toolbar (« Fond de carte »), by a decorator of
  `.storybook/preview.tsx` — never a background in a story. The stills are the dev's, at several levels of zoom
  (`stories/support/mapStills.ts`, files in `packages/storybook/assets/`, JPEG — a PNG he gives is converted, the repo is
  public): a new one is a file there and a line in `MAP_STILLS`. Retake them when the map's look changes enough to
  mislead the CSS.
- Texts in the stories are the atlas's own wording (French by default), never lorem ipsum.
- Check it in a browser (`iframe.html?id=<story-id>`), console included — jsdom proves nothing of a cascade.
- Gate: `pnpm -C packages/storybook type-check` and `lint`.
