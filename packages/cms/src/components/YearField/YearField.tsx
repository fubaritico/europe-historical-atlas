/**
 * The year cities are attached at, on a title's page (CMS-507) and on a territory's (CMS-777): proposed by the block, typed over as the contributor wishes; a text
 * that is not a whole year is said under it, the field marked invalid (review A11Y-002).
 * @param props - the text and where it goes
 * @param props.id - the input's id, its sentence's derived from it
 * @param props.text - the year as typed
 * @param props.valid - whether it is a whole year
 * @param props.onType - called with each new text
 * @returns the field and its sentence
 */
export function YearField({
  id,
  text,
  valid,
  onType,
}: {
  id: string
  text: string
  valid: boolean
  onType: (text: string) => void
}) {
  return (
    <>
      <label className="field-label" htmlFor={id}>
        Année
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={text}
        aria-invalid={!valid}
        aria-describedby={valid ? undefined : `${id}-error`}
        onChange={(event) => {
          onType(event.target.value)
        }}
      />
      {!valid && (
        <p id={`${id}-error`} className="field-description">
          Tapez une année entière, par exemple 1100.
        </p>
      )}
    </>
  )
}
