import { expect, userEvent, within } from 'storybook/test'

import { AnchorLink } from '@europe-historical-atlas/ui/components/AnchorLink'
import { SiteNav } from '@europe-historical-atlas/ui/components/SiteNav'

import type { SitePage } from '@europe-historical-atlas/ui/components/SiteNav'
import type { Meta, StoryObj } from '@storybook/react-vite'

/** A phone's width (Storybook's « Large mobile », 414 px): the bar folds under 900 px, and only there opens its menu. */
const PHONE = { viewport: { value: 'mobile2', isRotated: false } }

/** What a story of the bar sets: the page the reader is on. */
interface SiteNavArgs {
  /** The page the reader is on, underlined. */
  current: SitePage
  /** Whether the open menu darkens what is under it — the atlas asks for it, the site's pages do not. */
  veil: boolean
}

/**
 * The site's bar (ATLAS-614), lot B's « barre du site » unfolded (plate 19): the atlas's Λ and name, an ornament, the
 * three pages, links — the one the reader is on underlined —, a rule, the three networks. Its links are plain here,
 * as on the atlas's page (`AnchorLink`); the site hands it the router's. Under 900 px it folds to its Λ, which opens the
 * site's menu in its place (plates 19 and 22): `Folded`, `MenuOpen`, `MenuOpenWithVeil`, at a phone's width.
 */
const meta = {
  title: 'Atlas/SiteNav',
  tags: ['autodocs'],
  argTypes: {
    current: { control: 'inline-radio', options: ['atlas', 'sources', 'about'] },
    veil: { control: 'boolean' },
  },
  args: { current: 'atlas', veil: false },
  render: (args) => <SiteNav {...args} link={AnchorLink} />,
} satisfies Meta<SiteNavArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The bar, driven by the controls. */
export const Playground: Story = {}

/** The bar on each of its three pages. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: '2rem', alignItems: 'flex-start' }}
    >
      <SiteNav current="atlas" link={AnchorLink} />
      <SiteNav current="sources" link={AnchorLink} />
      <SiteNav current="about" link={AnchorLink} />
    </div>
  ),
}

/** Folded, at a phone's width: the Λ alone, a button that opens the menu. */
export const Folded: Story = { globals: PHONE }

/** The menu open, at a phone's width, over the page — no veil, as on the site's pages (plate 22). */
export const MenuOpen: Story = {
  globals: PHONE,
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', { name: /menu/i })
    await userEvent.click(toggle)
    await expect(toggle.getAttribute('aria-expanded')).toBe('true')
  },
}

/** The menu open over a veil, as on the map (the dev, 2026-12-02: to judge on screen). */
export const MenuOpenWithVeil: Story = { ...MenuOpen, args: { veil: true } }
