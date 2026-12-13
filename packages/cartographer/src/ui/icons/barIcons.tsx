import CopyIcon from './copy.svg?react'
import EditIcon from './edit.svg?react'
import GearIcon from './gear.svg?react'
import LockedIcon from './locked.svg?react'
import PasteIcon from './paste.svg?react'
import PlusIcon from './plus.svg?react'
import TrashIcon from './trash.svg?react'
import UnlockedIcon from './unlocked.svg?react'

import type { ComponentType, SVGProps } from 'react'

/**
 * The action bar's glyphs — the dev's own pixel drawings, **each its own `.svg` file beside this one** (the dev,
 * 2026-12-08: *« ça doit être des icônes SVG »*), imported as components through `vite-plugin-svgr`.
 *
 * **The dev's verdict, 2026-10-12, after a long look at sharpness**: the tool glyphs keep their 1.4 stroke and the
 * slight blur that comes with it; **the bar is sharp** — *"ce qui doit être net est net"*. So these are filled shapes on
 * an 18-unit grid, every edge on a whole pixel: `plus.svg` and `trash.svg` are his Illustrator exports moved half a unit
 * inside the file (the export had them on half pixels, which blurs at 1×), `edit.svg`, `copy.svg` and `paste.svg` his
 * drawings of 2026-12-07, one 1 × 1 cell per pixel; `locked.svg` and `unlocked.svg` his Illustrator exports of 2026-12-13
 * (CARTO-708), on whole pixels as they came.
 *
 * Filled in `currentColor`, so a button's ink — enabled, hovered, disabled — is the glyph's.
 */

/** The glyphs the bar holds. No minus: deleting is the trash (the dev, 2026-10-12). */
export type BarIconName =
  'plus' | 'trash' | 'edit' | 'copy' | 'paste' | 'gear' | 'locked' | 'unlocked'

/** Each glyph's file, as a component. */
const GLYPHS: Record<BarIconName, ComponentType<SVGProps<SVGSVGElement>>> = {
  plus: PlusIcon,
  trash: TrashIcon,
  edit: EditIcon,
  copy: CopyIcon,
  paste: PasteIcon,
  gear: GearIcon,
  locked: LockedIcon,
  unlocked: UnlockedIcon,
}

/**
 * One of the bar's glyphs, at 18 × 18 CSS pixels — its native grid, so a unit is a pixel.
 * @param props - which glyph
 * @param props.name - the glyph
 * @returns the SVG, hidden from assistive tech: the button carries the name
 */
export function BarIcon({ name }: { name: BarIconName }) {
  // Derived
  const Glyph = GLYPHS[name]

  // Render
  return (
    <Glyph
      width={18}
      height={18}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-icon={name}
    />
  )
}
