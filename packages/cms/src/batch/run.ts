import {
  accessSync,
  constants,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { buildConfig, getPayload } from 'payload'

import { cmsConfig } from '../cmsConfig'
import { backupPath, fileStamp } from '../migrate/baseline'
import { copyBase } from '../migrate/copyBase'

import { parseBatchArgs } from './batchArgs'
import { readBatchFile } from './batchFile'
import { openBatchBase, summaryOf } from './openBatchBase'
import { payloadBatchBase } from './payloadBatchBase'
import { runBatch } from './runBatch'

import type { Payload } from 'payload'

/**
 * `pnpm cms:batch essai|ecrire <file.json> [resultat=<file.json>] [rythme=<n>]` — the CMS written by a file of
 * operations, in one run (the dev's order of 2026-11-28, to replace the MCP: « des scripts … qui font tout en une seule
 * fois »). Wiring only: the arguments, the file, which base is opened, the run and its lines are their own modules,
 * tested there.
 *
 * **Everything that can be refused is refused before the base is opened**: the arguments, the file, the folder of the
 * result. **The base is copied first** (`openBatchBase`): for real, the copy is the way back; on trial, the run writes
 * the copy alone. **Each operation is its own transaction** (`immediate`): a record half written never stays.
 */

/** The folder of a trial's copy, removed at the end whatever happens: it holds the accounts' password hashes. */
let trialFolder: string | null = null
/** Whether the real base may have been written — said if the command fails after that. */
let wrote = false

/** Remove the trial's copy, the process ending normally or by a signal (an agent's time-out). */
const removeTrial = (): void => {
  if (trialFolder !== null) rmSync(trialFolder, { recursive: true, force: true })
}
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.on(signal, () => {
    removeTrial()
    console.error(
      `[CMS] cms:batch — interrompu (${signal})${wrote ? ' : la base a peut-être été écrite en partie' : ''}`
    )
    process.exit(130)
  })

try {
  const asked = parseBatchArgs(process.argv.slice(2))
  const ops = readBatchFile(readFileSync(asked.file, 'utf8'))
  // A result that could not be written after a real run would lose the ids created (reviews QUAL-003, ARCH-004)
  const resultFolder = path.dirname(path.resolve(asked.out))
  mkdirSync(resultFolder, { recursive: true })
  accessSync(resultFolder, constants.W_OK)
  const databaseUrl = process.env.DATABASE_URL
  // The config has already refused a missing DATABASE_URL on import; this says it again for the type
  if (databaseUrl === undefined) throw new Error('DATABASE_URL manque dans packages/cms/.env')
  const opened = await openBatchBase<Payload>(asked.dryRun, {
    open: async (key) =>
      getPayload({ config: await buildConfig(cmsConfig({ transactions: true })), key }),
    copy: copyBase,
    env: process.env,
    trialFolder: () => {
      // A private folder (0700, `mkdtemp`'s own), its path kept for the removal whatever happens
      trialFolder = mkdtempSync(path.join(tmpdir(), 'cms-essai-'))
      return trialFolder
    },
    backup: backupPath(
      databaseUrl,
      fileStamp(new Date()),
      `batch-${path.basename(asked.file, '.json')}`
    ),
    say: (line) => {
      console.warn(line)
    },
  })
  console.warn(`[CMS] ${String(ops.length)} opération(s) dans ${asked.file}`)
  wrote = !asked.dryRun
  const results = await runBatch(ops, {
    base: payloadBatchBase(opened.payload),
    now: () => Date.now(),
    say: (line) => {
      console.warn(line)
    },
    minIntervalMs: 1000 / asked.pace,
    sleep: (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms)
      }),
  })
  const summary = summaryOf(results)
  const at = new Date().toISOString()
  writeFileSync(
    asked.out,
    `${JSON.stringify({ file: asked.file, dryRun: asked.dryRun, at, refused: summary.refused, results }, null, 2)}\n`
  )
  await opened.payload.destroy()
  console.warn(
    `[CMS] ${asked.dryRun ? 'essai fini' : 'fini'} : ${String(results.length - summary.refused)} fait(s), ${String(summary.refused)} refusé(s) — le détail dans ${asked.out}`
  )
  process.exitCode = summary.exitCode
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  const written = wrote
    ? ' — la base a peut-être été écrite : la copie d’avant est dans .backups/'
    : ''
  console.error(`[CMS] cms:batch — ${message}${written}`)
  process.exitCode = 1
} finally {
  removeTrial()
}
// Payload's connections and timers would keep the process alive: it ends here, its status set above
process.exit()
