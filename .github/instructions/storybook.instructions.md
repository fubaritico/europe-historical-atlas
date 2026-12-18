---
applyTo: 'packages/storybook/**'
excludeAgent: 'coding-agent'
---

# Stories (`/story`)

<!-- From `.claude/skills/story/SKILL.md`. Changed there, changed here in the same commit. -->

- Stories live in `packages/storybook/stories/atlas/<Component>.stories.tsx` (`Atlas/*`), the whole screen in
  `stories/screens/Atlas.stories.tsx` (`Screens/*`) — never beside the component.
- Two stories per component: `Playground` (controls) and `Showcase` (every state in one view, controls off), plus
  `tags: ['autodocs']`; `satisfies Meta<Args>` and `type Story = StoryObj<typeof meta>`, types from
  `@storybook/react-vite`.
- The component reads the store, so the story builds a real one with `atlasSide(facts)`; args are those facts.
- Components are imported through the `ui` package's exports (`@europe-historical-atlas/ui/components/<Name>`), never
  by path.
- Never import a stylesheet or restyle a component in a story; never a background in a story (the map stills come from
  the preview's decorator). Inline styles for layout only.
- Texts are the atlas's own wording, never lorem ipsum. The screen story is updated when a component joins
  `AtlasInterface`.
