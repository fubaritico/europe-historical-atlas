import type { TerritoriesPanelMessageKey } from '../i18n'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { RemovalReport } from '@europe-historical-atlas/core/editor/documentEdits'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * What deleting a territory would do, said before and after — the confirmation's question (`s07`, D2) and
 * the result zone's line. Pure, so every sentence is tested with literals.
 *
 * **What goes, in the author's words**: its rings, and its vassals' homage — they become sovereign. The
 * anchors it shares with a neighbour stay, which is not said: nothing on screen moves, so there is nothing
 * to warn about.
 */

/** A territory about to be deleted, as the confirmation names it. */
export interface PendingDeletion {
  /** Its id — what the store deletes. */
  id: string
  /** Its name, verbatim — what the author reads. */
  name: string
  /** How many rings it holds. */
  rings: number
  /** How many territories hold it as their suzerain — they become sovereign. */
  vassals: number
}

/**
 * Read what deleting a territory would do.
 * @param document - the year
 * @param territoryId - who would be deleted
 * @returns the territory's name and what goes with it, or `null` when no territory has that id
 */
export function pendingDeletion(
  document: YearDocument,
  territoryId: string
): PendingDeletion | null {
  const territory = document.territories.find((candidate) => candidate.id === territoryId)
  if (territory === undefined) return null
  const claim = document.claims.find((held) => held.territory === territoryId)
  return {
    id: territory.id,
    name: territory.name,
    rings: claim?.rings.length ?? 0,
    vassals: document.territories.filter((candidate) => candidate.suzerain === territoryId).length,
  }
}

/**
 * Which of the two things that go with a territory there are — the question lists only those.
 * @param pending - the territory and what goes with it
 * @returns `none`, `rings`, `vassals` or `both`
 */
function whatGoes(pending: PendingDeletion): string {
  if (pending.rings === 0) return pending.vassals === 0 ? 'none' : 'vassals'
  return pending.vassals === 0 ? 'rings' : 'both'
}

/**
 * The confirmation's question — `s07`'s *"Delete Duchy of Normandy? Its 3 rings go; its 2 vassals become
 * sovereign."* What goes is listed; what does not exist is not mentioned, so a territory with no ground and
 * no vassal is asked about by name alone (`s07`, *"lists nothing else"*).
 * @param pending - the territory and what goes with it
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function deletionQuestion(
  pending: PendingDeletion,
  t: Translate<TerritoriesPanelMessageKey>
): string {
  return t('deleteQuestion', {
    what: whatGoes(pending),
    name: pending.name,
    rings: pending.rings,
    vassals: pending.vassals,
  })
}

/**
 * The result zone's line once it is done — what went, and that undo brings it back.
 * @param pending - the territory as it was named
 * @param report - what the document says went
 * @param t - the panel's messages, in the page's language
 * @returns the line
 */
export function deletionResult(
  pending: PendingDeletion,
  report: RemovalReport,
  t: Translate<TerritoriesPanelMessageKey>
): string {
  return t('deleteResult', { name: pending.name, rings: report.rings, vassals: pending.vassals })
}

/** Several territories about to be deleted at once (CARTO-769, `s26`), as the confirmation names them. */
export interface SeveralDeletion {
  /** Their ids — what the store deletes, in the order of the list. */
  ids: readonly string[]
  /** Their names, verbatim, in the same order. */
  names: readonly string[]
  /** How many rings they hold together. */
  rings: number
  /** How many territories left in the year hold one of them as their suzerain — they become sovereign. */
  vassals: number
}

/**
 * Read what deleting several territories at once would do. A vassal deleted with its suzerain is not counted among those
 * made sovereign: it goes too (`s26`).
 * @param document - the year
 * @param territoryIds - who would be deleted, two or more
 * @returns their names and what goes with them, or `null` when one id is not in the year
 */
export function pendingSeveral(
  document: YearDocument,
  territoryIds: readonly string[]
): SeveralDeletion | null {
  const going = new Set(territoryIds)
  const territories = territoryIds.map((id) =>
    document.territories.find((territory) => territory.id === id)
  )
  if (territories.some((territory) => territory === undefined)) return null
  return {
    ids: territoryIds,
    names: territories.flatMap((territory) => (territory === undefined ? [] : [territory.name])),
    rings: document.claims
      .filter((claim) => going.has(claim.territory))
      .reduce((sum, claim) => sum + claim.rings.length, 0),
    vassals: document.territories.filter(
      (territory) =>
        !going.has(territory.id) && territory.suzerain !== null && going.has(territory.suzerain)
    ).length,
  }
}

/**
 * The confirmation's question for several — `s26`'s *"Delete 3 territories?"*, naming them.
 * @param pending - the territories and what goes with them
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function severalQuestion(
  pending: SeveralDeletion,
  t: Translate<TerritoriesPanelMessageKey>
): string {
  return t('deleteSeveralQuestion', {
    count: pending.ids.length,
    names: pending.names.join(', '),
    rings: pending.rings,
    vassals: pending.vassals,
  })
}

/**
 * The result zone's line once several are deleted — what went, and that undo brings them back.
 * @param pending - the territories as they were named
 * @param reports - what the document says went with each
 * @param t - the panel's messages, in the page's language
 * @returns the line
 */
export function severalResult(
  pending: SeveralDeletion,
  reports: readonly RemovalReport[],
  t: Translate<TerritoriesPanelMessageKey>
): string {
  return t('deleteSeveralResult', {
    count: pending.ids.length,
    rings: reports.reduce((sum, report) => sum + report.rings, 0),
    vassals: pending.vassals,
  })
}

/**
 * The confirmation's question, for one territory (`s07`) or several (`s26`).
 * @param pending - the territory or the territories about to be deleted
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function questionOf(
  pending: PendingDeletion | SeveralDeletion,
  t: Translate<TerritoriesPanelMessageKey>
): string {
  return 'ids' in pending ? severalQuestion(pending, t) : deletionQuestion(pending, t)
}
