import { unreadableSentence } from '../utils/unreadableSentence'

/**
 * The elements of the territory the page cannot read, said where the list stands — never left out in silence.
 * @param props - their records
 * @param props.ids - the elements not shown
 * @returns the alert, or nothing when every element was read
 */
export function UnreadableElements({ ids }: { ids: readonly number[] }) {
  const sentence = unreadableSentence(ids)
  if (sentence === null) return null
  return (
    <p className="territory-sequence__error" role="alert">
      {sentence}
    </p>
  )
}
