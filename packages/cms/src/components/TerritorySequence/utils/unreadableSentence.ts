/**
 * What the page says of the elements it cannot read.
 * @param ids - their records
 * @returns e.g. « Élément illisible, non montré : n° 3. Ouvrez « Sous l’autorité de » pour le corriger. », or `null` for none
 */
export function unreadableSentence(ids: readonly number[]): string | null {
  if (ids.length === 0) return null
  const many = ids.length > 1
  const s = many ? 's' : ''
  return `Élément${s} illisible${s}, non montré${s} : n° ${ids.join(', n° ')}. Ouvrez « Sous l’autorité de » pour ${many ? 'les' : 'le'} corriger.`
}
