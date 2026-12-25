import { fetchTerritory } from '../../WikidataLookup/lookupClient'

import type { TerritoryFields } from './useTerritoryFields'

/** The two ends of the existence, as the sentence names them. */
const ENDS = [
  ['existsFrom', 'le début'],
  ['existsTo', 'la fin'],
] as const

/**
 * Choose an item in the search's list: its id goes in the field, and its dates in « Existe depuis » and « Existe
 * jusqu'à » where they are empty. A date already entered stays, as the name does: the block under the id shows
 * Wikidata's beside it, with « Reprendre » (the dev, 2026-12-25). A reading that fails, or an item
 * that is no territory, fills no date.
 * @param fields - the territory's form
 * @returns how to choose an item, by its id: what was filled in one sentence, as a place's form says it, or the failure's
 */
export function useChosenItem(
  fields: Pick<TerritoryFields, 'setWikidata' | 'holdsId' | 'fillIfEmpty'>
): (id: string) => Promise<string> {
  return async (id) => {
    fields.setWikidata(id)
    const filled = ['l’identifiant']
    const answer = await fetchTerritory(id)
    if (!answer.ok)
      return `Rempli depuis ${id} : l’identifiant. Les dates n’ont pas été lues : ${answer.message}`
    // Another id typed meanwhile, or an item that is no territory: its dates are not this territory's
    if (!fields.holdsId(id)) return ''
    if (answer.data.notASubject !== null) return `Rempli depuis ${id} : l’identifiant.`
    for (const [field, words] of ENDS) {
      const moment = answer.data[field]
      if (moment !== null && fields.fillIfEmpty(field, moment)) filled.push(words)
    }
    return `Rempli depuis ${id} : ${filled.join(', ')}.`
  }
}
