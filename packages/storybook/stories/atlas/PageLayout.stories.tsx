import { AtlasText } from '@europe-historical-atlas/ui/components/AtlasText'
import { PageLayout } from '@europe-historical-atlas/ui/components/PageLayout'
import { SectionHeading } from '@europe-historical-atlas/ui/components/SectionHeading'

import type { Meta, StoryObj } from '@storybook/react-vite'

/** What a story of a page sets: its title, and whether it has content yet. */
interface PageLayoutArgs {
  /** Its title. */
  title: string
  /** Whether a section fills its column. */
  content: boolean
}

/**
 * A page of the site (the dev, 2026-12-03: « parfaitement uniforme »): its title band, then its content in the reading
 * column. The bar and the foot are the site's frame, around every page — not part of this piece.
 */
const meta = {
  title: 'Atlas/PageLayout',
  tags: ['autodocs'],
  argTypes: { title: { control: 'text' }, content: { control: 'boolean' } },
  args: { title: 'À propos', content: true },
  render: ({ title, content }) => (
    <PageLayout title={title}>
      {content && (
        <section aria-labelledby="story-section">
          <SectionHeading id="story-section" title="Une section" />
          <AtlasText variant="body">Le contenu de la page, dans la colonne de lecture.</AtlasText>
        </section>
      )}
    </PageLayout>
  ),
} satisfies Meta<PageLayoutArgs>

export default meta
type Story = StoryObj<typeof meta>

/** A page, driven by the controls. */
export const Playground: Story = {}

/** A page with its content, and one whose content is still to come. */
export const Showcase: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
      <PageLayout title="Les sources">
        <AtlasText variant="lead">Toutes les sources, carte par carte.</AtlasText>
      </PageLayout>
      <PageLayout title="Mentions légales" />
    </div>
  ),
}
