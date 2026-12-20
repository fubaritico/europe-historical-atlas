import { ordinalParts } from '../utils/ordinalParts'

/** What a century's written name needs. */
export interface CenturyLabelProps {
  /** The name, as the catalogue writes it: « XIIIᵉ siècle », or the short « XIIIᵉ ». */
  name: string
}

/**
 * A century's name as it is written on screen, in the capsule and in the list alike: the ordinal's letters in a face
 * that has small letters, raised by the stylesheet (`.atlas-century__ordinal`) — the names' face has no « ᵉ », which
 * the browser drew in another, smaller and lower (the dev, 2026-12-18). A screen reader hears the name whole, from the
 * label of the control that holds it.
 * @param props - the name
 * @param props.name - the name, as the catalogue writes it
 * @returns its runs
 */
export function CenturyLabel({ name }: Readonly<CenturyLabelProps>) {
  // Render
  return (
    <>
      {ordinalParts(name).map((part) =>
        part.raised ? (
          // A name has one ordinal, so its letters are a key of their own.
          <span key={part.text} className="atlas-century__ordinal">
            {part.text}
          </span>
        ) : (
          part.text
        )
      )}
    </>
  )
}
