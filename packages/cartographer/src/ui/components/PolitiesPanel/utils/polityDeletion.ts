import type { PolitiesPanelMessageKey } from '../i18n'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { RemovalReport } from '@europe-historical-atlas/core/editor/documentEdits'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * What deleting a polity would do, said before and after — the confirmation's question (`s07`, D2) and
 * the result zone's line. Pure, so every sentence is tested with literals.
 *
 * **What goes, in the author's words**: its rings, and its vassals' homage — they become sovereign. The
 * anchors it shares with a neighbour stay, which is not said: nothing on screen moves, so there is nothing
 * to warn about.
 */

/** A polity about to be deleted, as the confirmation names it. */
export interface PendingDeletion {
  /** Its id — what the store deletes. */
  id: string
  /** Its name, verbatim — what the author reads. */
  name: string
  /** How many rings it holds. */
  rings: number
  /** How many polities hold it as their suzerain — they become sovereign. */
  vassals: number
}

/**
 * Read what deleting a polity would do.
 * @param document - the year
 * @param polityId - who would be deleted
 * @returns the polity's name and what goes with it, or `null` when no polity has that id
 */
export function pendingDeletion(document: YearDocument, polityId: string): PendingDeletion | null {
  const polity = document.polities.find((candidate) => candidate.id === polityId)
  if (polity === undefined) return null
  const claim = document.claims.find((held) => held.polity === polityId)
  return {
    id: polity.id,
    name: polity.name,
    rings: claim?.rings.length ?? 0,
    vassals: document.polities.filter((candidate) => candidate.suzerain === polityId).length,
  }
}

/**
 * Which of the two things that go with a polity there are — the question lists only those.
 * @param pending - the polity and what goes with it
 * @returns `none`, `rings`, `vassals` or `both`
 */
function whatGoes(pending: PendingDeletion): string {
  if (pending.rings === 0) return pending.vassals === 0 ? 'none' : 'vassals'
  return pending.vassals === 0 ? 'rings' : 'both'
}

/**
 * The confirmation's question — `s07`'s *"Delete Duchy of Normandy? Its 3 rings go; its 2 vassals become
 * sovereign."* What goes is listed; what does not exist is not mentioned, so a polity with no territory and
 * no vassal is asked about by name alone (`s07`, *"lists nothing else"*).
 * @param pending - the polity and what goes with it
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function deletionQuestion(
  pending: PendingDeletion,
  t: Translate<PolitiesPanelMessageKey>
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
 * @param pending - the polity as it was named
 * @param report - what the document says went
 * @param t - the panel's messages, in the page's language
 * @returns the line
 */
export function deletionResult(
  pending: PendingDeletion,
  report: RemovalReport,
  t: Translate<PolitiesPanelMessageKey>
): string {
  return t('deleteResult', { name: pending.name, rings: report.rings, vassals: pending.vassals })
}

/** Several polities about to be deleted at once (CARTO-769, `s26`), as the confirmation names them. */
export interface SeveralDeletion {
  /** Their ids — what the store deletes, in the order of the list. */
  ids: readonly string[]
  /** Their names, verbatim, in the same order. */
  names: readonly string[]
  /** How many rings they hold together. */
  rings: number
  /** How many polities left in the year hold one of them as their suzerain — they become sovereign. */
  vassals: number
}

/**
 * Read what deleting several polities at once would do. A vassal deleted with its suzerain is not counted among those
 * made sovereign: it goes too (`s26`).
 * @param document - the year
 * @param polityIds - who would be deleted, two or more
 * @returns their names and what goes with them, or `null` when one id is not in the year
 */
export function pendingSeveral(
  document: YearDocument,
  polityIds: readonly string[]
): SeveralDeletion | null {
  const going = new Set(polityIds)
  const polities = polityIds.map((id) => document.polities.find((polity) => polity.id === id))
  if (polities.some((polity) => polity === undefined)) return null
  return {
    ids: polityIds,
    names: polities.flatMap((polity) => (polity === undefined ? [] : [polity.name])),
    rings: document.claims
      .filter((claim) => going.has(claim.polity))
      .reduce((sum, claim) => sum + claim.rings.length, 0),
    vassals: document.polities.filter(
      (polity) => !going.has(polity.id) && polity.suzerain !== null && going.has(polity.suzerain)
    ).length,
  }
}

/**
 * The confirmation's question for several — `s26`'s *"Delete 3 polities?"*, naming them.
 * @param pending - the polities and what goes with them
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function severalQuestion(
  pending: SeveralDeletion,
  t: Translate<PolitiesPanelMessageKey>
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
 * @param pending - the polities as they were named
 * @param reports - what the document says went with each
 * @param t - the panel's messages, in the page's language
 * @returns the line
 */
export function severalResult(
  pending: SeveralDeletion,
  reports: readonly RemovalReport[],
  t: Translate<PolitiesPanelMessageKey>
): string {
  return t('deleteSeveralResult', {
    count: pending.ids.length,
    rings: reports.reduce((sum, report) => sum + report.rings, 0),
    vassals: pending.vassals,
  })
}

/**
 * The confirmation's question, for one polity (`s07`) or several (`s26`).
 * @param pending - the polity or the polities about to be deleted
 * @param t - the panel's messages, in the page's language
 * @returns the question
 */
export function questionOf(
  pending: PendingDeletion | SeveralDeletion,
  t: Translate<PolitiesPanelMessageKey>
): string {
  return 'ids' in pending ? severalQuestion(pending, t) : deletionQuestion(pending, t)
}
