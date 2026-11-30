import { CenturySelector } from '@europe-historical-atlas/atlas/ui/components/CenturySelector'

import { ATLAS_YEARS, atlasSide } from '../support/atlasSide'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of the selector sets: the map shown, and whether another is being made. */
interface CenturySelectorArgs {
  /** The year of the map shown. */
  shownYear: (typeof ATLAS_YEARS)[number]
  /** Whether a map is being made — the century's name greyed (ATLAS-595). */
  loading: boolean
}

/**
 * The century's selector (s15, ATLAS-522): « ‹ XIᵉ siècle › », the year in small under it; the arrows go to the century
 * before and after, the name opens the list. Asking a century writes it to the store; nothing draws it here.
 */
const meta = {
  title: 'Atlas/CenturySelector',
  tags: ['autodocs'],
  argTypes: {
    shownYear: { control: 'inline-radio', options: [...ATLAS_YEARS] },
    loading: { control: 'boolean' },
  },
  args: { shownYear: 1100, loading: false },
  render: ({ shownYear, loading }) => (
    <CenturySelector
      side={atlasSide({
        shownYear,
        loading: loading ? { label: 'Chargement…', percent: 40 } : null,
      })}
    />
  ),
} satisfies Meta<CenturySelectorArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The selector, driven by the controls. */
export const Playground: Story = {}

/** Every map shown — the first, a middle one, the last — then a map being made. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', alignItems: 'center' }}>
      {ATLAS_YEARS.map((year) => (
        <CenturySelector key={year} side={atlasSide({ shownYear: year })} />
      ))}
      <CenturySelector
        side={atlasSide({ shownYear: 1200, loading: { label: 'Chargement…', percent: 40 } })}
      />
    </div>
  ),
}
