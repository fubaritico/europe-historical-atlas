import { AtlasText } from '../AtlasText'

/** What a section's heading takes. */
export interface SectionHeadingProps {
  /** The heading — the section's `h2`. */
  title: string
  /** Its id, for the section it names (`aria-labelledby`). */
  id?: string
  /** A remark beside it, before the right rule (plate 17: « du plus ancien au plus récent »). */
  note?: string
}

/**
 * A section's heading on a page of the site (ATLAS-616, lot B's `.sect` and `h2.sec`, plates 16 to 18): centred between
 * two rules, in bold spaced capitals, a remark after it when it has one. The rules are drawn, hidden from a screen reader.
 * @param props - the heading, its id and its remark
 * @param props.title - the heading
 * @param props.id - its id
 * @param props.note - its remark
 * @returns the heading between its rules
 */
export function SectionHeading({ title, id, note }: Readonly<SectionHeadingProps>) {
  // Render
  return (
    <div className="atlas-section-heading">
      <span className="atlas-section-heading__rule" aria-hidden="true" />
      <AtlasText variant="section" as="h2" id={id} className="atlas-section-heading__title">
        {title}
      </AtlasText>
      {note !== undefined && (
        <AtlasText variant="aside" className="atlas-section-heading__note">
          {note}
        </AtlasText>
      )}
      <span className="atlas-section-heading__rule" aria-hidden="true" />
    </div>
  )
}
