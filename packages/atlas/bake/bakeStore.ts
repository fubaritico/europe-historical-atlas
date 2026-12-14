/**
 * **The store of the maps already baked** (REPO-731): a map's files kept under its fingerprint (`mapKeys`), so the build
 * bakes only what is new. A port, so where the store lives is the composition's choice — a folder on disk today (the
 * dev's machine, the CI's cache), an object store later (Cloudflare R2, the ticket's recommendation), with no change to
 * the build.
 *
 * **Never half a map**: a set of files is written under a temporary name and renamed once whole; a set that is not
 * whole — a store interrupted, a folder edited by hand — is read as absent, and baked again.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

/** A baked file: its path under the folder that holds `years/`, and its bytes. */
export interface StoredFile {
  /** Its path, `years/<year>/…`. */
  readonly path: string
  /** Its bytes. */
  readonly bytes: Uint8Array
}

/** The store. */
export interface BakeStore {
  /**
   * The files kept under a key.
   * @param key - the key, `<kind>-<fingerprint>`
   * @returns the files; `null` when none is kept under it
   */
  readonly read: (key: string) => StoredFile[] | null
  /**
   * Keep files under a key, replacing what it held.
   * @param key - the key
   * @param files - the files
   */
  readonly write: (key: string, files: readonly StoredFile[]) => void
  /**
   * Let go of every key but these — a store that kept every version of every map would only grow.
   * @param keep - the keys of the maps the build publishes
   */
  readonly keepOnly: (keep: ReadonlySet<string>) => void
}

/** A set's name, `<year>-<fingerprint>` or `<year>-n<fingerprint>`, or one left half written, `….part`. */
const SET_NAME = /^\d+-n?[\w.]+$/

/** The mark a whole set of files leaves beside them: its files, so a set missing one is told. */
const WHOLE = '.whole.json'

/**
 * Every file under a folder, its path relative to it with `/` between folders.
 * @param root - the folder
 * @returns the paths
 */
function filesUnder(root: string): string[] {
  const found: string[] = []
  const walk = (folder: string): void => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name)
      if (statSync(path).isDirectory()) walk(path)
      else found.push(relative(root, path).split(sep).join('/'))
    }
  }
  walk(root)
  return found
}

/**
 * A set's mark, parsed.
 * @param mark - its file
 * @param key - the set's key, named in a refusal
 * @returns what it lists
 * @throws when the mark is not JSON — said with the key, so the set can be found and removed
 */
function readMark(mark: string, key: string): unknown {
  try {
    return JSON.parse(readFileSync(mark, 'utf8')) as unknown
  } catch (error: unknown) {
    throw new Error(`[atlas] the store's set ${key} has a broken mark: ${mark}`, { cause: error })
  }
}

/**
 * A store in a folder: a sub-folder a key, the files under it as their paths say.
 * @param root - the folder, created at the first write
 * @returns the store
 */
export function createFolderStore(root: string): BakeStore {
  return {
    read: (key) => {
      const folder = resolve(root, key)
      const mark = join(folder, WHOLE)
      if (!existsSync(mark)) return null
      const listed = readMark(mark, key)
      if (!Array.isArray(listed)) return null
      const paths = listed.filter((path): path is string => typeof path === 'string')
      const held = new Set(filesUnder(folder))
      if (paths.some((path) => !held.has(path))) return null
      return paths.map((path) => ({
        path,
        bytes: new Uint8Array(readFileSync(join(folder, path))),
      }))
    },
    write: (key, files) => {
      const folder = resolve(root, key)
      const part = `${folder}.part`
      rmSync(part, { recursive: true, force: true })
      mkdirSync(part, { recursive: true })
      for (const { path, bytes } of files) {
        const where = join(part, path)
        mkdirSync(dirname(where), { recursive: true })
        writeFileSync(where, bytes)
      }
      writeFileSync(join(part, WHOLE), JSON.stringify(files.map(({ path }) => path)))
      rmSync(folder, { recursive: true, force: true })
      renameSync(part, folder)
    },
    keepOnly: (keep) => {
      if (!existsSync(root)) return
      for (const name of readdirSync(root)) {
        // Only what has a set's name: a store pointed at the wrong folder lets go of nothing else (review SEC-001).
        if (SET_NAME.test(name) && !keep.has(name))
          rmSync(join(root, name), { recursive: true, force: true })
      }
    },
  }
}
