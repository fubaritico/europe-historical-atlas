/** A run of a century's name: plain, or the ordinal's letters raised (« ᵉ », « ᵉʳ »). */
export interface OrdinalPart {
  /** Its letters, the raised ones written as plain letters (« e », « er »). */
  text: string
  /** Whether it is the ordinal's raised letters. */
  raised: boolean
}

/**
 * The modifier letters a French ordinal is written with (« XIᵉ », « Iᵉʳ »), and the plain letter each stands for. The
 * names' face (Cinzel) has none of them, so the browser drew them in another face, smaller and lower (the dev,
 * 2026-12-18): written as the face's own letters, raised by the stylesheet, they take its drawing.
 */
const RAISED_LETTERS: Readonly<Record<string, string>> = { ᵉ: 'e', ʳ: 'r' }

/**
 * Cuts a century's name into its plain runs and its ordinal's raised letters: « XIIIᵉ siècle » → « XIII », « e »
 * raised, « siècle ».
 * @param name - the century's name, as the catalogue writes it
 * @returns its runs, in order; a name with no raised letter is one plain run
 */
export function ordinalParts(name: string): OrdinalPart[] {
  const parts: OrdinalPart[] = []
  for (const letter of name) {
    const plain = RAISED_LETTERS[letter]
    const raised = plain !== undefined
    const last = parts.at(-1)
    if (last?.raised === raised) last.text += plain ?? letter
    else parts.push({ text: plain ?? letter, raised })
  }
  return parts
}
