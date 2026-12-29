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

/** A name that says what it is already: « Byzantine Empire », « Kings of Persis », « Baltic Peoples », « Theme of Sicily ». */
const SAID =
  /\b(?:kingdoms?|kings|empire|crown|union|khaganate|khanate|principality|dynasty|sultanate|provinces?|regio|tribes?|peoples?|confederation|states?|theme|exarchate|islands?|isle|sclaveniae)\b/iu

/** The peoples that hold a kingdom: named by their people, not by a land. */
const PEOPLES = new Set(['Danes', 'Garamantes', 'Gepids', 'Picts', 'Swedes'])

/**
 * The lands a people or a tribe is drawn under, which no ending tells apart from a people's name: no title is written over
 * them, « Tribe of the Vestfold » being no English.
 */
const LANDS = new Set([
  'Agder',
  'Alvheim',
  'Daylam',
  'Duklja',
  'Hordaland',
  'Hålogaland',
  'Møre',
  'Opplandene',
  'Rogaland',
  'Sogn',
  'Telemark',
  'Trøndelag',
  'Vestfold',
  'Vingulmark',
  'Värmland',
])

/** A people told by the land it lives in: « Slavs of Bosnia », whose ending is the land's. */
const PEOPLE_OF_A_LAND = /^\S+s of /u

/**
 * The English title over a name: « Province of » over « Gallia Lugdunensis », « Tribe of the » over « Saxons ».
 * @param name - the name, in English
 * @param kind - what the territory is
 * @returns the title; `null` when the name says it already, or when it is a land's where a people's is expected
 */
export function englishTitle(name: string, kind: TitledKind): string | null {
  if (SAID.test(name)) return null
  const ofPeople = isPeopleKind(kind)
  if (ofPeople && LANDS.has(name)) return null
  // A land's name where a people's is expected, « Vasconia ».
  const people = ofPeople ? !name.endsWith('ia') || PEOPLE_OF_A_LAND.test(name) : PEOPLES.has(name)
  return people ? `${WORDS[kind]} of the` : `${WORDS[kind]} of`
}
