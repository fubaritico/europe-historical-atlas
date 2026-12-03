import { userEvent, within } from 'storybook/test'

import { AtlasInterface } from '@europe-historical-atlas/ui/components/AtlasInterface'

import { atlasSide } from '../support/atlasSide'
import { INTERFACE_ARGS, INTERFACE_ARG_TYPES, renderInterface } from '../support/interfaceStory'
import { LOADING_PICTURES } from '../support/loadingPictures'

import type { InterfaceArgs } from '../support/interfaceStory'
import type { Meta, StoryObj } from '@storybook/react-vite'

/**
 * **The atlas's screen, as near the finished product as a story gets** (the dev, 2026-11-30: *« un écran où on regroupe
 * tout … la vision la plus proche possible du produit fini avant de mettre les éléments d'interface dans
 * l'application »*): the whole interface over a still of the map, at the size of the window — to work the CSS, the
 * design and the render in the conditions they will meet once in the application. The map is a picture, not the
 * WebGL canvas — chosen in the toolbar, « Fond de carte » (`support/mapStills`), at several levels of zoom: what is
 * judged here is the interface laid over it. It grows as the interface does; `Atlas/AtlasInterface` is the component.
 */
const meta = {
  title: 'Screens/Atlas',
  parameters: { layout: 'fullscreen' },
  argTypes: INTERFACE_ARG_TYPES,
  args: INTERFACE_ARGS,
  render: renderInterface,
} satisfies Meta<InterfaceArgs>

export default meta
type Story = StoryObj<typeof meta>

/** The screen, driven by the controls. */
export const Screen: Story = {}

/** The screen while the next century's map is made. */
export const WhileLoading: Story = { args: { loading: true, percent: 55 } }

/** The atlas opening (ATLAS-523): its loading screen over everything, the first map at its borders. */
export const Opening: Story = {
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <AtlasInterface
        side={atlasSide({
          opening: true,
          pictures: LOADING_PICTURES,
          loading: { label: 'Tracé des frontières…', percent: 58 },
        })}
      />
    </div>
  ),
}

/** The screen at a phone's width, the site's menu open over a veil (plate 22) — what the folded Λ opens. */
export const PhoneMenuOpen: Story = {
  globals: { viewport: { value: 'mobile2', isRotated: false } },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /menu/i }))
  },
}
