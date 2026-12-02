/** The four corners, by their place. */
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const

/** The four halves of the top and bottom edges, by their place. */
const EDGES = ['top left', 'top right', 'bottom left', 'bottom right'] as const

/**
 * The frame's twelve pieces of rules — its corners, its edges, its middle marks and its sides — each placed in its cell
 * by `ui/styles/frame.css`, so their order here does not matter.
 * @returns the pieces, hidden from assistive technology: they are drawing, not content
 */
export function FrameRules() {
  // Render
  return (
    <>
      {CORNERS.map((at) => (
        <span key={at} className={`fr-corner ${at}`} aria-hidden="true" />
      ))}
      {EDGES.map((at) => (
        <span key={at} className={`fr-edge ${at}`} aria-hidden="true" />
      ))}
      <span className="fr-mark top" aria-hidden="true" />
      <span className="fr-mark bottom" aria-hidden="true" />
      <span className="fr-side l" aria-hidden="true" />
      <span className="fr-side r" aria-hidden="true" />
    </>
  )
}
