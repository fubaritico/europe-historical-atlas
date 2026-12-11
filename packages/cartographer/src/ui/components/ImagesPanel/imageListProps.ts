import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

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
  /** An opacity slider moved: show it now, record nothing. */
  onPreviewOpacity: (id: string, opacity: number) => void
  /** An opacity slider was let go: record what it did. */
  onCommitOpacity: (id: string) => void
  /** An image's button to take it off was pressed. */
  onRemove: (id: string) => void
}
