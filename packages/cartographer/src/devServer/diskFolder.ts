/**
 * A folder on disk, as an endpoint needs it — paths relative to its root: `years/`, where every map is saved.
 *
 * Injected so an endpoint runs against a map in memory under test, and against `node:fs` in
 * `vite.config.ts`. That is also why there is no Node type here: it compiles with the browser
 * application and runs in the server.
 */
export interface DiskFolder {
  /**
   * Read a file.
   * @param relativePath - e.g. `index.json`
   * @returns its text, or `null` when there is no such file
   */
  read: (relativePath: string) => string | null
  /**
   * Write a file whole, creating its folder when needed.
   * @param relativePath - e.g. `1100/registry.json.tmp`
   * @param text - its full content
   */
  write: (relativePath: string, text: string) => void
  /**
   * Move a file over another, replacing it — atomic on one disk.
   * @param fromPath - the file written
   * @param toPath - where it ends up
   */
  rename: (fromPath: string, toPath: string) => void
}

/**
 * A disk folder that also keeps files of bytes — a reference image as the image it is, `<id>.png` or `<id>.jpg`, never
 * as text (CARTO-730).
 */
export interface BinaryFolder extends DiskFolder {
  /**
   * Read a file's bytes.
   * @param relativePath - e.g. `500/images/<id>.png`
   * @returns its bytes, or `null` when there is no such file
   */
  readBytes: (relativePath: string) => Uint8Array | null
  /**
   * Write a file's bytes whole, creating its folder when needed.
   * @param relativePath - e.g. `500/images/<id>.png.tmp`
   * @param bytes - its full content
   */
  writeBytes: (relativePath: string, bytes: Uint8Array) => void
}

/** The years folder: a disk folder that can also say when a file was last written (CARTO-238, rung 3). */
export interface YearFolder extends DiskFolder {
  /**
   * When a file was last modified.
   * @param relativePath - e.g. `1100/territories.json`
   * @returns milliseconds since the epoch, or `null` when there is no such file
   */
  modifiedAt: (relativePath: string) => number | null
  /**
   * The names of the folders at the folder's root — how the maps are listed (`s19`); never a file.
   * @returns the names, in no particular order — none when the folder does not exist
   */
  listFolders: () => string[]
}
