import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'
import type { ReactNode } from 'react'

/*
 * The list's props, apart from both its components — the list and its row read the same shape, and a type imported
 * between them would run in a circle.
 */

/** What the list shows and reports. */
export interface ImageListProps {
  /** The images, back to front. */
  images: readonly ReferenceImage[]
  /** The image selected, or `null`. */
  selectedId: string | null
  /** Whether the images are being edited: only then is a plate selectable (the ticket). */
  editing: boolean
  /** A row was chosen. */
  onSelect: (id: string) => void
  /** An opacity slider moved: show it now, record nothing; `false` when it was refused. */
  onPreviewOpacity: (id: string, opacity: number) => boolean
  /** An opacity slider was let go: record what it did. */
  onCommitOpacity: (id: string) => void
  /** An image's button to take it off was pressed. */
  onRemove: (id: string) => void
  /** An image's lock was pressed: lock it, or unlock it (CARTO-708). */
  onToggleLock: (id: string) => void
  /** A row was right-clicked: open its menu there — the lock and the stacking (CARTO-708). */
  onOpenMenu: (id: string, at: { x: number; y: number }) => void
  /** The ids of the images whose settings are open under their row. */
  openIds: ReadonlySet<string>
  /** An image's gear was pressed: open its settings, or close them. */
  onToggleSettings: (id: string) => void
  /** The settings of an image — its envelope and its transformation — shown under its row when they are open. */
  renderSettings: (image: ReferenceImage) => ReactNode
}
