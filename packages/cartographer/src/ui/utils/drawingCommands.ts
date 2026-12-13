/** The part of the store the guard reads. */
export interface ImageModeReader {
  /** The store's state. */
  getState: () => { imageMode: boolean }
}

/**
 * A command of the map open that acts on the drawing — a copy, a paste, a select-all — refused
 * while the reference images are edited (CARTO-697, review of 2026-12-11): the drawing is hidden then, and an edit made
 * out of sight is one the author cannot see. Declined in the console, as every refusal (`rules/error-handling.md`); the
 * menu greys the same commands, so the shortcut is the only way to meet the refusal. The stacking keys move the image
 * selected in that mode instead (`arrangeImage.arrangeSelectedOfMode`, CARTO-708).
 * @param store - the store, read when the command runs
 * @param onMap - how a command of the map open is made
 * @returns the same, for the commands that act on the drawing
 */
export function drawingCommands<Session>(
  store: ImageModeReader,
  onMap: (command: string, run: (mapSession: Session) => void) => () => void
): (command: string, run: (mapSession: Session) => void) => () => void {
  return (command, run) => {
    const answer = onMap(command, run)
    return () => {
      if (store.getState().imageMode) {
        console.warn(
          `[Cartographer] "${command}" refused: the reference images are being edited, the drawing is out of sight.`
        )
        return
      }
      answer()
    }
  }
}
