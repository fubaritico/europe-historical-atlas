/** Which end of the bar. */
export interface LoadingBarEndProps {
  /** Left or right — the right one is the left one mirrored by the stylesheet. */
  side: 'l' | 'r'
}

/**
 * The ornament at one end of the bar, drawn as Claude Design draws it (planche `MainB`, « un ornement à chaque bout »):
 * a short rule, a loop, a dot. Its ink comes from the stylesheet (`.atlas-loading__end`).
 * @param props - the end
 * @param props.side - left or right
 * @returns the ornament, hidden from assistive technology
 */
export function LoadingBarEnd({ side }: Readonly<LoadingBarEndProps>) {
  // Render
  return (
    <svg className={`atlas-loading__end ${side}`} viewBox="0 0 26 26" aria-hidden="true">
      <path d="M24 13h-7" />
      <path d="M17 13c0-5-4-8-7-7s-4 5-1 6 6-1 5-3M17 13c0 5-4 8-7 7s-4-5-1-6 6 1 5 3" />
      <circle cx="4" cy="13" r="1.6" />
    </svg>
  )
}
