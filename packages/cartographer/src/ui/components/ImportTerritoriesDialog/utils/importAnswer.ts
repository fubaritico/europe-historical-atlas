import { isTerritoryPasteRefusal } from '@europe-historical-atlas/core/editor/paste'

import type { PasteActions } from '../../../../state/pasteActions'
import type { ImportTerritoriesMessageKey } from '../i18n'
import type { CopiedTerritory } from '@europe-historical-atlas/core/editor/clipboard'
import type { Translate } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * Import the territories, one step of the history, and say what was done (CARTO-736): through the paste of territories
 * (`pasteTerritories`), which seats each under its suzerain by its name, refuses a name the map has and a chain too deep,
 * and records one step for all — ‹ctrl+Z› takes the import back whole.
 * @param territories - the territories to import, a suzerain before its vassals (`ui/utils/territoryImport`)
 * @param pasteTerritories - the store's paste
 * @param t - the dialogue's words
 * @returns the status bar's sentences, joined; empty when nothing was ticked
 * @throws {Error} when the paste gives no answer for a territory — a defect of the paste
 */
export function importChosen(
  territories: readonly CopiedTerritory[],
  pasteTerritories: PasteActions['pasteTerritories'],
  t: Translate<ImportTerritoriesMessageKey>
): string {
  const first = territories[0]
  if (first === undefined) return ''
  const answers = pasteTerritories(territories, {
    kind: 'import-territories',
    label: t('step', { count: territories.length, name: first.territory.name }),
  })
  const done: string[] = []
  const said: string[] = []
  territories.forEach(({ territory, suzerainName }, at) => {
    const answer = answers[at]
    if (answer === undefined)
      throw new Error(`[Cartographer] the import of "${territory.name}" gave no answer.`)
    if (isTerritoryPasteRefusal(answer)) {
      const key = answer.refused === 'name-taken' ? 'nameTaken' : 'homageTooDeep'
      said.push(t(key, { name: territory.name, suzerain: suzerainName ?? '' }))
      return
    }
    done.push(territory.name)
    if (answer.sovereignWithout !== null)
      said.push(t('sovereign', { name: territory.name, suzerain: answer.sovereignWithout }))
  })
  if (said.length > 0) console.warn(`[Cartographer] import: ${said.join(' · ')}`)
  const head = done.length === 0 ? [] : [t('done', { count: done.length, name: done[0] ?? '' })]
  return [...head, ...said].join(' · ')
}
