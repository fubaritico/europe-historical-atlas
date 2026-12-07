/**
 * One weight choice (CARTO-665).
 * @param props - the weight, whether it is the one in force, and the callback
 * @param props.weight - the multiplier it applies, `null` for *Auto*
 * @param props.label - what the button reads
 * @param props.chosen - whether it is the weight in force
 * @param props.onWeight - a weight was chosen
 * @returns the button
 */
export function WeightButton({
  weight,
  label,
  chosen,
  onWeight,
}: {
  weight: number | null
  label: string
  chosen: boolean
  onWeight: (weight: number | null) => void
}) {
  // Handlers
  const handleClick = () => {
    onWeight(weight)
  }

  // Render
  return (
    <button
      type="button"
      className="line-panel__choice"
      aria-pressed={chosen}
      onClick={handleClick}
    >
      {label}
    </button>
  )
}
