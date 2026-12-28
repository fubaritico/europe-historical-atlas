import { isPeopleKind } from './titledKind'

import type { TitledKind } from './titledKind'

/** Each title, as it opens a name. */
const WORDS: Readonly<Record<TitledKind, string>> = {
  province: 'Province',
  kingdom: 'Royaume',
  tribe: 'Tribu',
  confederation: 'Confédération',
  people: 'Peuple',
}

/** A name that says what it is already: « Empire byzantin », « regio VII Etruria », « Peuples baltes », « États pontificaux ». */
const SAID =
  /(?:^|[\s-])(?:royaumes?|empire|couronne|union|dynastie|sultanat|provinces?|regio|tribus?|peuples?|confédération|états?)(?=$|\s)/iu

/** The lands named with a masculine article: « le Norique ». */
const MASCULINE = new Set(['Norique', 'Hedjaz'])

/** The plurals no ending tells: peoples written as their own language writes them, and the peoples that hold a kingdom. */
const PLURAL = new Set([
  'Abd al-Qays',
  'Adogit',
  'Azd',
  'Garamantes',
  'Götar',
  'Gépides',
  'Kalb',
  'Kinda',
  'Laguatan',
])

/** A name the « de » elides before: a vowel, or the mute h of the Greek names (« d’Hyrcanie », but « de Himyar »). */
const ELIDED = /^(?:[aeiouyàâäéèêëîïôöûü]|hy)/iu

/**
 * Whether a name is a plural, « les Saxons », « les Alpes cottiennes ».
 * @param name - the name, in French
 * @param ofPeople - whether it names a people, whose plural its ending tells: a French one, or a Latin one (« Vidivarii »)
 * @returns `true` for a plural the rule is sure of
 */
function isPlural(name: string, ofPeople: boolean): boolean {
  if (PLURAL.has(name) || name.startsWith('Alpes ')) return true
  return ofPeople && /^\S+[sxi](?:\s|$)/u.test(name)
}

/**
 * The French title over a name: « Province d’ » over « Égypte », « Tribu des » over « Saxons ».
 * @param name - the name, in French
 * @param kind - what the territory is
 * @returns the title; `null` when the name says it already, or when a people's name is neither a known plural nor a land
 */
export function frenchTitle(name: string, kind: TitledKind): string | null {
  if (SAID.test(name)) return null
  const word = WORDS[kind]
  if (MASCULINE.has(name)) return `${word} du`
  const ofPeople = isPeopleKind(kind)
  if (isPlural(name, ofPeople)) return `${word} des`
  if (ofPeople && !name.endsWith('ie')) return null
  return ELIDED.test(name) ? `${word} d’` : `${word} de`
}
