import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'

/**
 * What the automatic save writes at each pause (the dev, 2026-11-02: *"you keep everything — as in any software, as in
 * IntelliJ, it saves as you go"*): the copy `<map>.autosave.<date>` first, **when the author keeps them** (off by
 * default since 2026-11-28, the dev: « ça ne nous sert à rien dans notre cas »), then the map open itself, silently —
 * one port for the keeper, so the order lives here and is tested, not in the composition root (review QUAL-001).
 */

/** The two writes, and whether the first is wanted. */
export interface AutosaveWrites {
  /**
   * Whether the copy is written — asked at each pause, so a choice made in the menu holds from the next one.
   * @returns `true` to write the copy before the map
   */
  keepCopy: () => boolean
  /**
   * Write the page as the autosave copy, over whatever an earlier pause left there.
   * @param document - the page
   * @param map - the copy's name
   * @returns once written
   */
  saveCopy: (document: YearDocument, map: string) => Promise<unknown>
  /**
   * Write the page over the map open, saying nothing when it works (`yearSession.saveSilently`).
   * @returns once written, or skipped while a save runs
   */
  saveMap: () => Promise<void>
}

/**
 * The automatic save's write: the copy when it is kept, then the map. Either failing rejects — the keeper says it
 * once, and the next pause tries both again.
 * @param writes - the two writes, and whether the copy is wanted
 * @returns the keeper's `write`
 */
export function writeCopyThenMap(
  writes: AutosaveWrites
): (document: YearDocument, map: string) => Promise<void> {
  return async (document, map) => {
    if (writes.keepCopy()) await writes.saveCopy(document, map)
    await writes.saveMap()
  }
}
