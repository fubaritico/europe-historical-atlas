/** One line of the list as it is shown — what {@link CenturyEntry} becomes once worded. */
export interface CenturyLine {
  /** The century's number, which the line carries as `data-century`. */
  readonly century: number
  /** Its name, shown: « XIᵉ siècle ». */
  readonly name: string
  /** Its short name, for a narrow list: « XIᵉ » — the dressing shows one of the two. */
  readonly shortName: string
  /** What a screen reader hears: « XIᵉ siècle, carte de 1100 », or « IIᵉ siècle, non disponible ». */
  readonly label: string
  /** Its map's year, shown beside it, or `null` when it has none. */
  readonly year: number | null
}
