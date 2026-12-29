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

/**
 * A name that says what it is already: « Empire byzantin », « regio VII Etruria », « Peuples baltes », « États pontificaux »,
 * « thème de Sicile », « exarchat de Ravenne », « Île de Man ».
 */
const SAID =
  /(?:^|[\s-])(?:royaumes?|empire|couronne|union|khaganat|khanat|principauté|dynastie|sultanat|provinces?|regio|tribus?|peuples?|confédération|états?|thème|exarchat|sclavinies|îles?)(?=$|\s)/iu

/** The lands named with a masculine article: « le Norique ». */
const MASCULINE = new Set([
  'Djibal',
  'Djourdjan',
  'Fars',
  'Gilan',
  'Hedjaz',
  'Jourdain',
  'Khorassan',
  'Kirman',
  'Makran',
  'Nordgau',
  'Norique',
  'Tabaristan',
  'Yémen',
])

/** The lands whose name keeps its feminine article after the « de »: « la Pentapole ». */
const FEMININE = new Set(['Djézireh', 'Pentapole'])

/**
 * The plurals no ending tells: peoples written as their own language writes them, the peoples that hold a kingdom, and the
 * lands named in the plural (« les Asturies »).
 */
const PLURAL = new Set([
  'Abd al-Qays',
  'Adogit',
  'Asturies',
  'Azd',
  'Baléares',
  'Danois',
  'Garamantes',
  'Gautes',
  'Gépides',
  'Kalb',
  'Kinda',
  'Laguatan',
  'Pictes',
  'Suiones',
  'Thughur',
])

/** A name the « de » elides before: a vowel, or the mute h of the Greek names (« d’Hyrcanie », but « de Himyar », « de Yamama »). */
const ELIDED = /^(?:[aeiouàâäéèêëîïôöûü]|hy)/iu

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
  if (FEMININE.has(name)) return `${word} de la`
  const ofPeople = isPeopleKind(kind)
  if (isPlural(name, ofPeople)) return `${word} des`
  if (ofPeople && !name.endsWith('ie')) return null
  return ELIDED.test(name) ? `${word} d’` : `${word} de`
}
