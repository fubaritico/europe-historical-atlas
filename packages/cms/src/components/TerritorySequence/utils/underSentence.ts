import type { UnderResult } from '../../../authorityElements/attachCitiesUnder'

/**
 * What became of one city put under a territory's authority, in a sentence.
 * @param result - what the operation answered for it
 * @returns e.g. « Nantes : fiche créée sous l’autorité de ce territoire. »
 */
export function underSentence(result: UnderResult): string {
  switch (result.result) {
    case 'created':
      return `${result.name} : fiche créée sous l’autorité de ce territoire.`
    case 'attached':
      return `${result.name} : mise sous l’autorité de ce territoire.`
    case 'unchanged':
      return `${result.name} : déjà sous l’autorité de ce territoire, rien n’a changé.`
    case 'elsewhere':
      return `${result.name} : laissée telle quelle — elle est sous l’autorité de « ${result.territory} ».`
    case 'startNotCovered':
      return `${result.name} : laissée telle quelle — sa fiche commence en ${String(result.startYear)}, qu’aucun élément de ce territoire ne couvre.`
    case 'severalSheets':
      return `${result.name} : laissée telle quelle — ${String(result.count)} de ses fiches couvrent cette année, à corriger à la main.`
    case 'failed':
      return `${result.name} : la base l’a refusée — ${result.error}`
  }
}
