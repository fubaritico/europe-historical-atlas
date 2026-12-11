import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * What one step of the undo line holds: the document, and the reference images laid over it (CARTO-697, the dev:
 * placing an image is a gesture to undo). **The images are facts, replaced and never mutated**, so a step shares the
 * array of its neighbour instead of copying it; their pixels are not here (`canvas/referenceImageDesk`).
 */
export interface Edition {
  /** The document, mutated in place by the gestures. */
  document: YearDocument
  /** The images, back to front. */
  images: readonly ReferenceImage[]
}

/**
 * The line's copier: the document through the injected one, the images shared.
 * @param clone - the document's copier
 * @returns the copier of an edition
 */
export function editionCopier(
  clone: (document: YearDocument) => YearDocument
): (edition: Edition) => Edition {
  return (edition) => ({ document: clone(edition.document), images: edition.images })
}
