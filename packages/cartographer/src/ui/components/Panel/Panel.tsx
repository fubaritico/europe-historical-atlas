import { use, useId } from 'react'

import { PanelFoldContext } from '../../utils/panelFold'
import { ErrorBoundary } from '../ErrorBoundary'

import type { Zone } from '../ErrorBoundary'
import type { KeyboardEvent, ReactNode, Ref } from 'react'

/** What every panel of the dock is made of. */
export interface PanelProps {
  /** Its name — the tab in its head, and what assistive tech calls the region. */
  title: string
  /** Its zone — stable whatever the language, for the console and `?break=` (`ErrorBoundary`). */
  zone: Zone
  /**
   * Whether it takes the height the dock has left, its body scrolling inside it — `{Territories}`, the one
   * long list. Without it, the panel is as tall as what it holds.
   */
  fill?: boolean
  /** A bar pinned at its foot, under the body however long — `{Territories}`' actions. */
  foot?: ReactNode
  /** The view the panel holds. */
  children: ReactNode
  /** The panel's element, for a binding that hands the focus back into it. */
  ref?: Ref<HTMLElement>
}

/**
 * A panel of the dock: a head with its name as a tab, a body, and an optional foot — the shell, holding no
 * knowledge of what is inside it (`react-canvas-and-panels`: *"the shell knows nothing, the view takes data,
 * and a thin binding reads the slice"*).
 *
 * **One shell for the four panels, decided by the dev on 2026-10-14.** Each used to build its own head and
 * borrow `{Territories}`' class for it; the two height defects of that day struck only `{Territories}`, the one
 * that took the rest of the dock, because each panel held its height its own way.
 *
 * **Presentational, and it stays so**: it is named by its visible heading (`aria-labelledby`, so the two
 * cannot drift apart), and it holds no state and reaches no storage.
 *
 * **In the column, it folds** (CARTO-336): the dock hands it its fold (`PanelFoldContext`). Folded, its body and foot
 * are hidden, its body still mounted. Its title is no `<button>`, so a press on it still drags the panel out
 * (`grabsPanel` refuses a button): the pointer opens it through the frame, on a press released without moving; the
 * keyboard through the title, ‹enter› or ‹space›.
 * @param props - the name, whether it fills the dock, the foot and the view
 * @param props.title - its name, written as the tab in its head and naming the region
 * @param props.zone - its zone, behind the boundary every panel shares
 * @param props.fill - whether it takes the height the dock has left, its body scrolling; `false` by default
 * @param props.foot - a bar pinned at its foot, under the body
 * @param props.children - the view the panel holds
 * @param props.ref - the panel's element, for a binding that hands the focus back into it
 * @returns the panel
 */
export function Panel({ title, zone, fill = false, foot, children, ref }: PanelProps) {
  // Context
  const fold = use(PanelFoldContext)

  // Ids
  const heading = useId()
  const body = useId()

  // Derived
  const folded = fold?.folded === true
  const classes = ['panel', fill ? 'panel--fill' : null, folded ? 'panel--folded' : null]

  // Handlers
  const handleKey = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (fold === null || (event.key !== 'Enter' && event.key !== ' ')) return
    event.preventDefault()
    fold.open()
  }

  // Render
  return (
    <section
      ref={ref}
      className={classes.filter((one) => one !== null).join(' ')}
      aria-labelledby={heading}
    >
      <header className="panel__head">
        <h2 id={heading} className="panel__title">
          {fold === null ? (
            title
          ) : (
            <span
              role="button"
              tabIndex={0}
              className="panel__fold"
              aria-expanded={!folded}
              aria-controls={body}
              onKeyDown={handleKey}
            >
              {title}
            </span>
          )}
        </h2>
      </header>
      {/* Every panel guarded by the shell they share: one failing leaves the others standing. */}
      <div id={body} className="panel__body" hidden={folded}>
        <ErrorBoundary zone={zone}>{children}</ErrorBoundary>
      </div>
      {folded ? null : foot}
    </section>
  )
}
