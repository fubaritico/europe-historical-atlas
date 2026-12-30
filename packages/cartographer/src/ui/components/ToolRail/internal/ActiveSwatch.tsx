import { EmptySwatch } from './EmptySwatch'
import { SwatchPicker } from './SwatchPicker'

import type { SwatchPickerProps, SwatchTerritory } from './SwatchPicker'

/**
 * The active territory's swatch, at the foot of the rail — where Illustrator keeps its fill and stroke — and,
 * since 2026-10-13, the quick way to change that colour (the dev's ask): a click opens the picker beside
 * it, without the whole territory form.
 *
 * **One history step per gesture, never one per drag sample.** The picker reports every move (`onChange`)
 * and the end of each gesture (`onChangeComplete`): the moves only redraw the picker, held here; the end is
 * what goes to the document, so ‹ctrl+Z› takes a whole drag back at once. The map repaints on release,
 * not during the drag — a live preview would paint a colour the document does not hold yet.
 *
 * **With nobody aimed at, it refuses as the top bars' buttons do** (`BarButton.tsx`): `aria-disabled`,
 * the reason in its tooltip, a warning on a click. The struck-through look stays.
 *
 * **Active from afar** (`s17`): a colour moves no point on the map, like the `{Territories}` action bar.
 */

/**
 * What the swatch shows and does: the picker's props, with a territory that may be missing and a picker
 * closed unless asked.
 */
export interface ActiveSwatchProps extends Omit<SwatchPickerProps, 'territory' | 'defaultOpen'> {
  /** The territory aimed at, or `null`. */
  territory: SwatchTerritory | null
  /**
   * The picker shown open from the start — the workbench's plate and the tests'. Opening on a click is the
   * browser's own `popovertarget`, which jsdom does not implement, so a test cannot click it open.
   */
  defaultOpen?: boolean
}

/**
 * Render the swatch: the territory's, which opens the picker, or the empty one.
 * @param props - the territory aimed at, and where a chosen colour goes
 * @param props.territory - the territory, or `null`
 * @param props.onColour - a gesture ended on a colour
 * @param props.defaultOpen - show the picker open from the start
 * @returns the swatch
 */
export function ActiveSwatch({ territory, onColour, defaultOpen = false }: ActiveSwatchProps) {
  // Render
  if (territory === null) return <EmptySwatch />
  return <SwatchPicker territory={territory} onColour={onColour} defaultOpen={defaultOpen} />
}
