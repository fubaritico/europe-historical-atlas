import { PART_SUFFIX } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { LOG_TAG } from './httpEndpoint'

/**
 * The files `bake:year` left under their temporary name — a generation stopped or failed while writing (CARTO-648, the
 * dev, 2026-12-05: on any problem the file being generated is deleted, the files before it kept). Out of `vite.config.ts`
 * (review ARCH-005), so the rule is tested with literals; loaded through `ssrLoadModule` like every endpoint.
 */

/** The disk, reduced to what the removal does — `node:fs` in the server, a stand-in in the tests. */
export interface PartsDisk {
  /**
   * The files under a folder, its sub-folders included — the image tiles are written in `<tier>/` folders (review
   * ARCH-001, 2026-12-15) — as paths relative to it; throws as `node:fs` does, `ENOENT` for a folder that is not there.
   */
  list: (folder: string) => readonly string[]
  /** Remove a file. */
  remove: (path: string) => void
}

/**
 * Whether a failure is the folder not being there — nothing was written yet.
 * @param error - what the disk threw
 * @returns `true` for `ENOENT`
 */
function isMissingFolder(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

/**
 * Remove a year's half-written files. A removal that fails is said on the console and leaves the file: it is never
 * served, the atlas reading only whole names (`atlas/bake/bakedYearsServe.ts`).
 * @param disk - the disk
 * @param folder - the year's folder of generated files
 * @returns the names removed
 */
export function removeBakeParts(disk: PartsDisk, folder: string): string[] {
  let names: readonly string[]
  try {
    names = disk.list(folder)
  } catch (error: unknown) {
    // No folder yet: nothing was written, nothing to say. Anything else is said.
    if (!isMissingFolder(error))
      console.error(`${LOG_TAG} the half-written files in ${folder} stay`, error)
    return []
  }
  const removed: string[] = []
  for (const name of names.filter((each) => each.endsWith(PART_SUFFIX)))
    try {
      disk.remove(`${folder}/${name}`)
      removed.push(name)
    } catch (error: unknown) {
      console.error(`${LOG_TAG} the half-written file ${name} stays`, error)
    }
  return removed
}
