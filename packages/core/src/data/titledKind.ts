/** What a title says a territory is. */
export type TitledKind = 'province' | 'kingdom' | 'tribe' | 'confederation' | 'people'

/**
 * Whether a kind names a people rather than a land or a state.
 * @param kind - the kind
 * @returns `true` for a tribe, a confederation, a people
 */
export function isPeopleKind(kind: TitledKind): boolean {
  return kind === 'tribe' || kind === 'confederation' || kind === 'people'
}
