import type { ImageCorners, ImagePoint } from '@europe-historical-atlas/core/editor/imageGeometry'

/**
 * A drag of a reference image while the images are edited (EHA-699): the image carried whole, or one of its corners —
 * what the pointer holds from its press to its release. Kept on the attachment (`LiveCanvas.imageDrag`), apart from the
 * gestures that read it, which import the attachment.
 */
export interface ImageDrag {
  /** The image dragged. */
  id: string
  /** The image's name, for the step the release records. */
  name: string
  /** The corner dragged, 0 to 3; `null` when the whole image is carried. */
  corner: number | null
  /** Where the press began, in backdrop pixels. */
  from: ImagePoint
  /** The image's corners at the press, which the drag measures from. */
  start: ImageCorners
  /** Whether the image has moved — a click that moves nothing leaves no step to undo. */
  moved: boolean
  /** Whether a refusal was said for this drag — said once, not at every move. */
  refused: boolean
}
