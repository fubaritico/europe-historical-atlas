/**
 * **How the page reads a file the build generated for a year** (ATLAS-638) — its bands filed by tile, its fills
 * ready to lay, the year settled — written once, for the sources that share the rule (review ARCH-002, 2026-12-05:
 * it was written in each of them).
 *
 * **The rule** (the dev, 2026-12-05: *"the behaviour must be the same online and locally … it must be shown on
 * screen"*): a file that is missing, that does not arrive or that cannot be read never fails the year — the page
 * computes what it held, the map is shown, and the reader is told on screen that the generated map is not up to date.
 * So a read here never throws: what went wrong is said in the console and handed back as `stale`.
 *
 * `bakedBandsSource` keeps its own read: on the built site its missing file fails the year (2026-11-10).
 */

import type { FetchLike } from '@europe-historical-atlas/core/utils/fetchWithin'

/** What reading a generated file came to: what it holds, or why the page computes instead. */
export type GeneratedRead<T> =
  /** The file, read. */
  | { readonly kind: 'file'; readonly value: T }
  /**
   * No usable file: `missing` when the site holds none for the year (never generated, or the map was retouched
   * since), `unreadable` when it did not arrive or is not what the page reads.
   */
  | { readonly kind: 'stale'; readonly why: 'missing' | 'unreadable' }

/** A generated file to read, and the words it is spoken of with. */
export interface GeneratedFile {
  /** Where the build wrote it. */
  readonly url: string
  /** The year, named in what is said. */
  readonly year: number
  /** What the year lacks when there is no file, e.g. `no bands filed by tile`. */
  readonly none: string
  /** What the page does instead, e.g. `measured here`. */
  readonly instead: string
}

/**
 * Inflate gzipped bytes with the browser's `DecompressionStream`.
 * @param gzipped - the bytes, or a response's body
 * @returns them inflated, in a buffer of their own
 * @throws when the bytes are not gzipped, or the browser gives them no stream
 */
export function inflateGzip(gzipped: BodyInit): Promise<ArrayBuffer> {
  const body = gzipped instanceof ReadableStream ? gzipped : new Response(gzipped).body
  if (body === null) throw new Error('nothing to inflate')
  return new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/**
 * A response's bytes, inflated.
 * @param response - the response of a file the build gzipped whole
 * @returns its bytes, inflated
 * @throws when the response has no body, or it is not gzipped
 */
export function inflatedBody(response: Response): Promise<ArrayBuffer> {
  if (response.body === null) throw new Error('no body')
  return inflateGzip(response.body)
}

/**
 * Fetch a generated file and read it. Never throws: a failure is `stale`, said in the console.
 * @param file - where it is, and the words it is spoken of with
 * @param fetchFile - the transport
 * @param read - reads the response; a throw is the file's, `unreadable`
 * @returns what the file holds, or why there is none
 */
export async function readGenerated<T>(
  file: GeneratedFile,
  fetchFile: FetchLike,
  read: (response: Response) => Promise<T>
): Promise<GeneratedRead<T>> {
  const { url, year, none, instead } = file
  try {
    const response = await fetchFile(url)
    if (response.status === 404) {
      console.warn(`[atlas] ${String(year)}: ${none} (${url}) — ${instead}.`)
      return { kind: 'stale', why: 'missing' }
    }
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`)
    return { kind: 'file', value: await read(response) }
  } catch (error: unknown) {
    // Decided by the dev (2026-12-05): never the year's failure — computed here, and told on screen by the pipeline.
    console.error(`[atlas] ${String(year)}: ${url} could not be read — ${instead}.`, error)
    return { kind: 'stale', why: 'unreadable' }
  }
}
