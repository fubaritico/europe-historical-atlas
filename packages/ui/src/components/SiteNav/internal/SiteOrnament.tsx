/**
 * The small ornament between the bar's title and its pages (lot B, `NavStatesB`): two rules, a ring and a wave, in the
 * ink. A drawing, hidden from assistive technology.
 * @returns the ornament
 */
export function SiteOrnament() {
  // Render
  return (
    <svg className="atlas-site__ornament" viewBox="0 0 80 20" aria-hidden="true">
      <path d="M2 10h26M52 10h26" />
      <path d="M40 4c-3 0-6 3-6 6s3 6 6 6 6-3 6-6-3-6-6-6z" />
      <path d="M28 10c3-5 7-5 10 0s7 5 10 0" />
    </svg>
  )
}
