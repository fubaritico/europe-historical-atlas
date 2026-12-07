import { BarIcon } from '../../icons/barIcons'

/** What {@link StyleClipboard} shows and reports. */
export interface StyleClipboardProps {
  /** The copy button's accessible name and tooltip. */
  copyLabel: string
  /** The paste button's accessible name and tooltip. */
  pasteLabel: string
  /** Why paste is greyed — said in its tooltip and in the console on a click. */
  nothingToPaste: string
  /** Whether a style was copied. */
  canPaste: boolean
  /** Copy was pressed. */
  onCopy: () => void
  /** Paste was pressed, a style being copied. */
  onPaste: () => void
}

/**
 * Copy and paste a line's style (the dev, 2026-12-07: *"une icône copier et une icône coller … pour qu'on puisse
 * reporter"*): two of the bar's pixel glyphs, in `{Line}` and on each row of `{Overrides}`. Paste is greyed until a style
 * is copied, and a click on it then says why — no refusal is silent (`error-handling.md`).
 * @param props - the names, whether a style is kept, and the callbacks
 * @param props.copyLabel - the copy button's accessible name and tooltip
 * @param props.pasteLabel - the paste button's accessible name and tooltip
 * @param props.nothingToPaste - why paste is greyed — said in its tooltip and in the console on a click
 * @param props.canPaste - whether a style was copied
 * @param props.onCopy - copy was pressed
 * @param props.onPaste - paste was pressed, a style being copied
 * @returns the two buttons
 */
export function StyleClipboard({
  copyLabel,
  pasteLabel,
  nothingToPaste,
  canPaste,
  onCopy,
  onPaste,
}: StyleClipboardProps) {
  // Handlers
  const handlePaste = () => {
    if (!canPaste) {
      console.warn(`[Cartographer] ${nothingToPaste}`)
      return
    }
    onPaste()
  }

  // Render
  return (
    <>
      <button
        type="button"
        className="style-clipboard__button"
        aria-label={copyLabel}
        title={copyLabel}
        onClick={onCopy}
      >
        <BarIcon name="copy" />
      </button>
      <button
        type="button"
        className="style-clipboard__button"
        aria-label={pasteLabel}
        aria-disabled={!canPaste}
        title={canPaste ? pasteLabel : nothingToPaste}
        onClick={handlePaste}
      >
        <BarIcon name="paste" />
      </button>
    </>
  )
}
