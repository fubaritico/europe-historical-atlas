import { isPolityPasteRefusal } from '@europe-historical-atlas/core/editor/paste'

import type { PasteActions } from '../../../../state/pasteActions'
import type { ImportPolitiesMessageKey } from '../i18n'
import type { CopiedPolity } from '@europe-historical-atlas/core/editor/clipboard'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * Import the polities, one step of the history, and say what was done (CARTO-736): through the paste of polities
 * (`pastePolities`), which seats each under its suzerain by its name, refuses a name the map has and a chain too deep,
 * and records one step for all — ‹ctrl+Z› takes the import back whole.
 * @param polities - the polities to import, a suzerain before its vassals (`ui/utils/territoryImport`)
 * @param pastePolities - the store's paste
 * @param t - the dialogue's words
 * @returns the status bar's sentences, joined; empty when nothing was ticked
 * @throws {Error} when the paste gives no answer for a polity — a defect of the paste
 */
export function importChosen(
  polities: readonly CopiedPolity[],
  pastePolities: PasteActions['pastePolities'],
  t: Translate<ImportPolitiesMessageKey>
): string {
  const first = polities[0]
  if (first === undefined) return ''
  const answers = pastePolities(polities, {
    kind: 'import-polities',
    label: t('step', { count: polities.length, name: first.polity.name }),
  })
  const done: string[] = []
  const said: string[] = []
  polities.forEach(({ polity, suzerainName }, at) => {
    const answer = answers[at]
    if (answer === undefined)
      throw new Error(`[Cartographer] the import of "${polity.name}" gave no answer.`)
    if (isPolityPasteRefusal(answer)) {
      const key = answer.refused === 'name-taken' ? 'nameTaken' : 'homageTooDeep'
      said.push(t(key, { name: polity.name, suzerain: suzerainName ?? '' }))
      return
    }
    done.push(polity.name)
    if (answer.sovereignWithout !== null)
      said.push(t('sovereign', { name: polity.name, suzerain: answer.sovereignWithout }))
  })
  if (said.length > 0) console.warn(`[Cartographer] import: ${said.join(' · ')}`)
  const head = done.length === 0 ? [] : [t('done', { count: done.length, name: done[0] ?? '' })]
  return [...head, ...said].join(' · ')
}
