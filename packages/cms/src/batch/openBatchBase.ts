import path from 'node:path'

import type { BatchResult } from './runBatch'

/**
 * Which base a batch writes — the one safety this command exists for (reviews QUAL-001 and ARCH-003 of 2026-11-28,
 * after the trial that wrote the real base): on `essai`, the base is copied, its connection **closed**, the address
 * **then** pointed at the copy, and only then is a second instance opened, under its own name so Payload's cache does
 * not hand back the first; on `ecrire`, the base is copied as the way back and written itself. Out of `run.ts` so a
 * test can follow the order with fakes.
 */

/** A Payload instance, reduced to what this module does with it. */
export interface ClosableBase {
  /**
   * Close its connections.
   * @returns once closed
   */
  destroy: () => Promise<void>
}

/** What opening needs. */
export interface OpenBatchDeps<P extends ClosableBase> {
  /**
   * Open Payload on the base `env.DATABASE_URL` names.
   * @param key - the instance's name in Payload's cache
   * @returns Payload
   */
  open: (key: string) => Promise<P>
  /**
   * Copy the open base into a file.
   * @param payload - Payload, open on it
   * @param into - the copy's path
   * @returns once copied
   */
  copy: (payload: P, into: string) => Promise<void>
  /** The environment the configuration reads its base from, when Payload is opened. */
  env: Record<string, string | undefined>
  /**
   * A new private folder for a trial's copy.
   * @returns its path
   */
  trialFolder: () => string
  /** Where the way-back copy of a real run goes. */
  backup: string
  /**
   * Say a line.
   * @param line - what to say
   */
  say: (line: string) => void
}

/** The base opened for the run. */
export interface OpenedBatch<P> {
  /** Payload, on the copy for a trial, on the base for real. */
  readonly payload: P
  /** The trial's folder, to remove at the end whatever happens; `null` for real. */
  readonly trialFolder: string | null
}

/**
 * Open the base a batch writes: a copy on trial, the base itself for real, copied first.
 * @param dryRun - `true` for `essai`
 * @param deps - how to open, copy and where
 * @returns Payload on the base to write, and the trial's folder
 */
export async function openBatchBase<P extends ClosableBase>(
  dryRun: boolean,
  deps: OpenBatchDeps<P>
): Promise<OpenedBatch<P>> {
  const base = await deps.open('batch-base')
  if (!dryRun) {
    await deps.copy(base, deps.backup)
    deps.say(`[CMS] base copiée avant d’écrire : ${deps.backup}`)
    return { payload: base, trialFolder: null }
  }
  const folder = deps.trialFolder()
  const copy = path.join(folder, 'cms.db')
  await deps.copy(base, copy)
  // Closed before the address moves: no instance is ever left on the real base during a trial
  await base.destroy()
  deps.env.DATABASE_URL = `file:${copy}`
  const payload = await deps.open('batch-trial')
  deps.say(`[CMS] essai : sur une copie de la base (${copy}), la base n’est pas touchée`)
  return { payload, trialFolder: folder }
}

/** What a run comes to, for its result file and its exit status. */
export interface BatchSummary {
  /** How many operations were refused. */
  readonly refused: number
  /** The exit status: 0 when all went through, 2 when some were refused. */
  readonly exitCode: 0 | 2
}

/**
 * What a run comes to.
 * @param results - what came of each operation
 * @returns the refusals counted and the exit status
 */
export function summaryOf(results: readonly BatchResult[]): BatchSummary {
  const refused = results.filter((each) => each.status === 'refused').length
  return { refused, exitCode: refused === 0 ? 0 : 2 }
}
