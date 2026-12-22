/** Why a branch of a chain of territories ends where it does (`territoryChain`). */
export type ChainEnd =
  /** An element in force that year says the territory is under no one: a sovereign. */
  | 'sovereign'
  /** No element in force that year says whom the territory is under: beyond it, we do not know. */
  | 'unknown'
  /** The elements lead back to a territory already in this branch: the entries contradict one another. */
  | 'loop'

/** Every {@link ChainEnd}, for a reader to check one — the content file's (`contentFormat`). */
export const CHAIN_ENDS = ['sovereign', 'unknown', 'loop'] as const satisfies readonly ChainEnd[]
