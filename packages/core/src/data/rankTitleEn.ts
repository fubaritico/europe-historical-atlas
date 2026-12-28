import { isPeopleKind } from './titledKind'

import type { TitledKind } from './titledKind'

/** Each title, as it opens a name. */
const WORDS: Readonly<Record<TitledKind, string>> = {
  province: 'Province',
  kingdom: 'Kingdom',
  tribe: 'Tribe',
  confederation: 'Confederation',
  people: 'People',
}

/** A name that says what it is already: « Byzantine Empire », « Kings of Persis », « Baltic Peoples ». */
const SAID =
  /\b(?:kingdoms?|kings|empire|crown|union|dynasty|sultanate|provinces?|regio|tribes?|peoples?|confederation|states?)\b/iu

/** The peoples that hold a kingdom: named by their people, not by a land. */
const PEOPLES = new Set(['Garamantes', 'Gepids'])

/**
 * The English title over a name: « Province of » over « Gallia Lugdunensis », « Tribe of the » over « Saxons ».
 * @param name - the name, in English
 * @param kind - what the territory is
 * @returns the title; `null` when the name says it already
 */
export function englishTitle(name: string, kind: TitledKind): string | null {
  if (SAID.test(name)) return null
  // A land's name where a people's is expected, « Vasconia ». The lands of the north no ending tells (Perm, Pechora, Yugra)
  // are on no map that writes titles: to add with the first one that holds them.
  const people = isPeopleKind(kind) ? !name.endsWith('ia') : PEOPLES.has(name)
  return people ? `${WORDS[kind]} of the` : `${WORDS[kind]} of`
}
