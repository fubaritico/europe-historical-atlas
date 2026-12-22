import type { RechainPlan } from './rechainPlan'
import type { ChainGap } from './rechainProof'
import type { RechainWritten } from './rechainWrite'

/**
 * The rechaining's report (CMS-776), in French for the historian who arbitrates it: what was planned, every case the
 * old model could not say plainly, and every sheet whose chain changes. Pure text; the command writes it beside the
 * base's copy.
 */

/** The numbers of a list, at most this many, then a count of the rest. */
const SHOWN = 40

/**
 * A list of numbers, cut after {@link SHOWN}.
 * @param ids - the numbers
 * @returns them, written
 */
function listed(ids: readonly number[]): string {
  if (ids.length === 0) return 'aucun'
  const shown = ids.slice(0, SHOWN).join(', ')
  return ids.length > SHOWN ? `${shown}… (et ${String(ids.length - SHOWN)} autres)` : shown
}

/** How a sheet's chain changed. */
export type GapKind = 'placed' | 'lost' | 'divided' | 'other'

const unknown = (paths: readonly string[]): boolean =>
  paths.some((path) => path.endsWith(' unknown'))

/**
 * How a sheet's chain changed: placed where it ended « unknown », lost where it was known, divided into more readings,
 * or another chain.
 * @param gap - the sheet's two readings
 * @returns its kind
 */
export function gapKind(gap: ChainGap): GapKind {
  if (unknown(gap.before) && !unknown(gap.after)) return 'placed'
  if (!unknown(gap.before) && unknown(gap.after)) return 'lost'
  if (gap.after.length > gap.before.length) return 'divided'
  return 'other'
}

/**
 * The report as Markdown.
 * @param plan - the plan
 * @param gaps - the sheets whose chain changes
 * @param mode - `essai` (nothing written) or `ecrire`
 * @returns the report
 */
export function rechainReport(plan: RechainPlan, gaps: readonly ChainGap[], mode: string): string {
  const { elements, sheets, report } = plan
  const count = (answer: string): number => elements.filter((p) => p.answersTo === answer).length
  const unknownForSheets = report.addedUnknown.filter((u) => u.why === 'sheet').length
  const kinds = (kind: GapKind): number => gaps.filter((gap) => gapKind(gap) === kind).length
  return [
    `# Rechaînage — ${mode === 'ecrire' ? 'écrit dans la base' : 'essai, rien d’écrit'}`,
    '',
    `- **${String(elements.length)} éléments « sous l’autorité de »** : ${String(count('suzerain'))} sous un suzerain, ${String(count('sovereign'))} souverains, ${String(count('unknown'))} « inconnu ».`,
    `- **${String(sheets.length)} fiches** mises sous l’autorité d’un territoire.`,
    `- **${String(gaps.length)} fiches** dont la chaîne change (détail dans \`ecarts.tsv\`) : ${String(kinds('placed'))} placées là où elle finissait « inconnu », ${String(kinds('lost'))} perdues là où elle était connue, ${String(kinds('divided'))} en plusieurs lectures, ${String(kinds('other'))} sur une autre chaîne.`,
    '',
    '## À arbitrer',
    '',
    `- **Maillons d’un territoire vers lui-même, non repris** (${String(report.selfLinks.length)}) : ${listed(report.selfLinks)}.`,
    `- **Maillons d’une même personne des deux côtés** (${String(report.samePerson.length)}) — peut-être une union personnelle lue comme une dépendance : ${listed(report.samePerson)}.`,
    `- **Titres souverains dont le territoire a aussi un suzerain** (${String(report.sovereignWithSuzerain.length)}) : ${listed(report.sovereignWithSuzerain)}.`,
    `- **Maillons ou titres illisibles, non repris** (${String(report.unreadable.length)}) : ${listed(report.unreadable.map((u) => u.id))}.`,
    `- **Fiches sans territoire** — leur titre n’en a pas (${String(report.sheetsWithoutTerritory.length)}) : ${listed(report.sheetsWithoutTerritory)}.`,
    `- **Éléments « inconnu » ajoutés** (${String(report.addedUnknown.length)}, dont ${String(unknownForSheets)} pour une fiche) : un territoire qu’un maillon ou une fiche demandait à une année où rien ne le couvrait.`,
    '',
  ].join('\n')
}

/**
 * The sheets whose chain changes, one per line: the sheet, its year, the chain before, the chain after.
 * @param gaps - the sheets whose chain changes
 * @returns the TSV text, with its header
 */
export function gapsTsv(gaps: readonly ChainGap[]): string {
  const header = 'fiche\tannée\tsorte\tavant\taprès'
  const lines = gaps.map(
    (gap) =>
      `${String(gap.sheet)}\t${String(gap.year)}\t${gapKind(gap)}\t${gap.before.join(' | ')}\t${gap.after.join(' | ')}`
  )
  return [header, ...lines].join('\n') + '\n'
}

/**
 * What the write did, as the end of the report.
 * @param written - what was written
 * @param landed - how many sheets the base holds under their planned territory, read again after the write
 * @returns the section, in Markdown
 */
export function writtenReport(written: RechainWritten, landed: number): string {
  const refusals = written.refused.map(
    ({ territory, start, reason }) =>
      `- territoire ${String(territory)}, ${String(start)} : ${reason}`
  )
  return [
    '',
    '## Écrit dans la base',
    '',
    `- **${String(written.created)} éléments créés**, ${String(written.found)} déjà là, ${String(written.refused.length)} refusés par le CMS.`,
    `- **${String(landed)} fiches** sous l’autorité de leur territoire, relues dans la base, sur ${String(written.sheets)} envoyées.`,
    ...(refusals.length === 0 ? [] : ['', '### Refusés par le CMS', '', ...refusals]),
    '',
  ].join('\n')
}
