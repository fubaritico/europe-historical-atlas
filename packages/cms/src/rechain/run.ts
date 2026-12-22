import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPayload } from 'payload'

import { authorityElementsOfBase } from '../authorityElements/authorityElementsOfBase'
import { backupPath, fileStamp } from '../migrate/baseline'
import { copyBase } from '../migrate/copyBase'
import config from '../payload.config'

import { readLinks, readSheets, readTitles } from './readRows'
import { landedChanges, plannedAsElements, rechainPlan } from './rechainPlan'
import { chainGaps } from './rechainProof'
import { gapsTsv, rechainReport, writtenReport } from './rechainReport'
import { rechainWrite } from './rechainWrite'

/**
 * `pnpm rechain essai` (CMS-776) — the titles and the links of the base turned into “under the authority of” elements, on paper: the
 * plan, its proof sheet by sheet, and the report for the historian, written to `packages/cms/.rechain/<moment>/`
 * (ignored by git); nothing is written to the base. `pnpm rechain ecrire`: the base copied first, then written
 * (`rechainWrite`), and the proof read again from the base. Wiring only: the rows,
 * the plan, the proof and the report are their own modules, tested there.
 *
 * The mode is a word, never a `--flag`: `payload run` keeps the flags for itself (`known-issues/cms.md`, 2026-11-28).
 */

const MODES = ['essai', 'ecrire'] as const

try {
  const mode = process.argv[2]
  if (!(MODES as readonly (string | undefined)[]).includes(mode))
    throw new Error(`le mode manque ou est inconnu : pnpm rechain ${MODES.join('|')}`)
  const payload = await getPayload({ config })
  const [titles, links, sheets] = await Promise.all([
    readTitles(payload),
    readLinks(payload),
    readSheets(payload),
  ])
  const plan = rechainPlan(titles, links, sheets)
  let written = ''
  let elements = plannedAsElements(plan.elements)
  let landed = plan.sheets
  if (mode === 'ecrire') {
    const databaseUrl = process.env.DATABASE_URL
    if (databaseUrl === undefined) throw new Error('DATABASE_URL manque dans packages/cms/.env')
    const backup = backupPath(databaseUrl, fileStamp(new Date()), 'rechain')
    await copyBase(payload, backup)
    console.warn(`[CMS] base copiée avant le rechaînage : ${backup}`)
    const result = await rechainWrite(payload, plan)
    // The proof read again from what the base holds now, never from the plan: the elements, and the sheets that landed
    elements = await authorityElementsOfBase({ payload })
    landed = landedChanges(plan.sheets, await readSheets(payload))
    written = writtenReport(result, landed.length)
  }
  const gaps = chainGaps(titles, links, sheets, landed, elements)
  const here = path.dirname(fileURLToPath(import.meta.url))
  const folder = path.resolve(here, '../../.rechain', fileStamp(new Date()))
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  writeFileSync(path.join(folder, 'rapport.md'), rechainReport(plan, gaps, String(mode)) + written)
  writeFileSync(path.join(folder, 'ecarts.tsv'), gapsTsv(gaps))
  writeFileSync(path.join(folder, 'plan.json'), JSON.stringify(plan, null, 1))
  console.warn(
    `[CMS] rechain ${String(mode)} : ${String(plan.elements.length)} éléments « sous l’autorité de », ${String(plan.sheets.length)} fiches, ${String(gaps.length)} chaînes changées — ${folder}`
  )
  process.exit(0)
} catch (error: unknown) {
  console.error(`[CMS] rechain — ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
