/**
 * A file the build bakes for the page's startup (`startupFiles.ts`): written under a name taken from its bytes, so a new
 * bake is a new name and the host may keep each for good (`deploy/headers`).
 */

import { createHash } from 'node:crypto'

/** A file baked by the build: where it is written under the build's root, and its bytes. */
export interface BakedFile {
  /** Its path under the build's root, named by its bytes — `<folder>/<stem>-<hash>.<extension>`. */
  readonly fileName: string
  /** Its bytes. */
  readonly bytes: Uint8Array
}

/**
 * Name a file by its bytes.
 * @param folder - its folder under the build's root, e.g. `terrain`
 * @param stem - the start of its name, e.g. `bare`
 * @param extension - its extension, without the dot
 * @param bytes - its bytes
 * @returns the file, named
 */
export function namedByBytes(
  folder: string,
  stem: string,
  extension: string,
  bytes: Uint8Array
): BakedFile {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  return { fileName: `${folder}/${stem}-${hash}.${extension}`, bytes }
}
