import type { Report } from './notice'
import type { PersistenceWords } from './persistenceWords'
import type { YearArchive } from './yearArchive'

/** The console tag this module's lines start with. */
const LOG_TAG = '[Cartographer]'

/** What reading a map before opening it needs. */
export interface MapReadableDeps {
  /** Where the map is read. */
  archive: Pick<YearArchive, 'open'>
  /** Where a map that cannot be read is said — the error dialogue. */
  report: Report
  /** What it says — asked at each sentence. */
  words: () => PersistenceWords
}

/**
 * Read a map before the page reloads on it (CARTO-600, the dev, 2026-12-17: « s'il y a un problème de chargement, tu as
 * la modale, c'est tout — tu n'as pas un bouleversement de rechargement complet »): a map whose files cannot be read is
 * said in the error dialogue, over the page as it is, and nothing reloads. Its files are read once more when the page
 * opens it — a fraction of a second, the price of never reloading for nothing.
 * @param deps - the archive, and where to say a failure
 * @param map - the map chosen
 * @returns `true` when it can be read, so the page may reload on it
 */
export async function mapReadable(deps: MapReadableDeps, map: string): Promise<boolean> {
  try {
    await deps.archive.open(map)
    return true
  } catch (error: unknown) {
    console.error(`${LOG_TAG} ${map} could not be read from disk, so it is not opened`, error)
    deps.report({ tone: 'alarm', topic: 'year', text: deps.words().t('unreadable', { year: map }) })
    return false
  }
}
