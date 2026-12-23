import type { SequenceBand } from './sequenceLanes'

/**
 * What a band says is above the territory.
 * @param band - the band
 * @returns the suzerain's name, « souverain » or « inconnu »
 */
export function bandAbove(band: SequenceBand): string {
  if (band.element.answersTo === 'sovereign') return 'souverain'
  if (band.element.answersTo === 'unknown') return 'inconnu'
  return band.element.suzerainName ?? 'suzerain sans nom'
}

/**
 * What is said of an element beside its suzerain: the nature of the tie, whether a map proposed it, its persons counted.
 * @param band - the band
 * @param persons - how many persons it names
 * @returns « de fait · proposé, à vérifier · 2 personnes », or nothing to say
 */
export function bandDetails(band: SequenceBand, persons: number): string {
  const { answersTo, nature, proposed } = band.element
  return [
    ...(answersTo === 'suzerain' ? [nature === 'homage' ? 'hommage' : 'de fait'] : []),
    ...(proposed === true ? ['proposé, à vérifier'] : []),
    ...(persons > 0 ? [`${String(persons)} personne${persons > 1 ? 's' : ''}`] : []),
  ].join(' · ')
}

/**
 * The years a band covers, as the chain reads them.
 * @param band - the band
 * @returns « de 1213 à 1488 », « en 1213 », or « depuis 1213 » for an open one
 */
export function bandYears(band: SequenceBand): string {
  if (band.open) return `depuis ${String(band.from)}`
  if (band.from === band.to) return `en ${String(band.from)}`
  return `de ${String(band.from)} à ${String(band.to)}`
}
