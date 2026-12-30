/**
 * The short name the map writes for a territory where its full name does not fit (ATLAS-301, CARTO-307): **the one its
 * author entered** (`YearTerritory.shortName`, the dev, 2026-10-29: a usage name given with the territory, as in Crusader
 * Kings), **and where none was entered, the formal name without its title** — « Kingdom of France » becomes « France »
 * (the dev, 2026-10-29: *« son nom sans titre »*, never an abbreviation). One rule for the atlas that writes it, the
 * Cartographer's form that previews it, and the bench and spikes that measure it — in `data/`, so the document model
 * can read it too. **Which short name is « the one entered »**, by the reader's language and with the CMS's behind the
 * map's, is settled before, by `territoryName.territoriesInLanguage` (CARTO-840).
 */

import type { YearTerritory } from './yearFormat'

/** The titles a formal name opens with, and the dynasty or adjective before them, read with their capitals. */
const TITLE =
  /^(?:\p{Lu}[\p{L}'-]* )*?(?:Grand |Palatine )?(?:Kingdom|Principality|Duchy|County|Republic|Lordship|Emirate|Caliphate|Imamate|Khanate|Sultanate|Margraviate|March|Despotate|Archbishopric|Bishopric|Empire|Barony|City|Dominions|Confederacy|Land|Lands|Realm) of (?:the )?/u

/**
 * The French titles a formal name of the base opens with (ATLAS-448: the names read from the CMS are French first),
 * in small letters or a capital, with the adjectives that may follow them before the « de » — « seigneurie épiscopale
 * de Passau », « émirat zengide de Djézireh » — and every form of the « de » (« du Maine », « des Abodrites »,
 * « d'Angleterre », « de la Marche »). Read on the 1,266 territories of the base (2026-12-04): « marche » is left out,
 * « Marche de l'Est saxonne » being a name, not a title over one.
 */
const FRENCH_TITLE =
  /^(?:[Gg]rand-|[Gg]rande-)?(?:[Rr]oyaume|[Pp]rincipauté|[Dd]uché|[Cc]omté|[Vv]icomté|[Mm]arquisat|[Mm]argraviat|[Ll]andgraviat|[Bb]aronnie|[Ss]eigneurie|[Rr]épublique|[Éé]mirat|[Cc]alifat|[Ii]mamat|[Kk]hanat|[Ss]ultanat|[Bb]eylicat|[Dd]espotat|[Aa]rchevêché|[Éé]vêché|[Pp]atriarcat|[Ee]mpire|[Cc]ité|[Tt]erres?)(?: \p{Ll}[\p{L}-]*)*? (?:de la |de l['’]|des |du |d['’]|de )/u

/**
 * The titles taken off **only where the author asked for the short name** (CARTO-836) — « électorat de Cologne »,
 * « marche de Lusace », « sandjak d'Ohrid ». Elsewhere they stay: {@link FRENCH_TITLE} leaves them out, « Marche de l'Est
 * saxonne » being a name, and hundreds of districts written in full would change size on every map. Read on the names of
 * the maps of 200 to 1500 that no title came off (2026-12-29).
 */
const FORCED_TITLES = [
  ...[
    'électorat',
    'marche',
    'burgraviat',
    'prince-évêché',
    'évêché-comté',
    'archidiocèse',
    'diocèse',
    'abbaye',
  ],
  ...[
    'couronne',
    'domaine',
    'apanage',
    'judicat',
    'chérifat',
    'beylik',
    'sandjak',
    'voïvodie',
    'voïvodat',
    'banat',
  ],
  ...[
    'comitat',
    'province',
    'pays',
    'commune',
    'canton',
    'cercle',
    'siège',
    'thème',
    'mérindade',
    'sénéchaussée',
  ],
  ...['circonscription', 'ville'],
  ...[
    'electorate',
    'prince-bishopric',
    'prince-archbishopric',
    'landgraviate',
    'burgraviate',
    'viscounty',
    'crown',
  ],
  ...[
    'diocese',
    'archdiocese',
    'abbey',
    'province',
    'voivodeship',
    'commune',
    'canton',
    'theme',
    'lordship',
    'march',
  ],
]

/** Names that open with a word of {@link FORCED_TITLES} and are no title over a name: never cut. */
const WHOLE_NAMES = /^(?:pays de Galles|marche de l['’]Est\b)/iu

/**
 * A title whose words may each open with a capital: « Prince-Bishopric », « prince-évêché ».
 * @param title - the title, in small letters
 * @returns its pattern
 */
function eitherCase(title: string): string {
  return title.replace(/(^|-)(\p{Ll})/gu, (_, before: string, letter: string) => {
    return `${before}[${letter.toUpperCase()}${letter}]`
  })
}

/** A name that opens with one of {@link FORCED_TITLES}, its adjectives and its « de » or « of ». */
const FORCED_TITLE = new RegExp(
  `^(?:${FORCED_TITLES.map(eitherCase).join('|')})(?: \\p{Ll}[\\p{L}-]*)*? (?:de la |de l['’]|des |du |d['’]|de |of the |of )`,
  'u'
)

/**
 * A formal name without its title — and without the dynasty or adjective before the title, which belongs to it. A name
 * with no title before an « of » — a people, « Byzantine Empire » — is short already, and stays whole. What the map
 * writes for a territory whose author entered no short name ({@link shortNameOf}).
 * @param formal - the registry's name
 * @returns « France » for « Kingdom of France » and « royaume de France », « Ifriqiya » for « Zirid Emirate of
 *   Ifriqiya », « Kievan Rus » for « Principality of the Kievan Rus », « Angleterre » for « Royaume d'Angleterre »; the
 *   name itself when it has no title before an « of » or a « de »
 */
export function untitledName(formal: string): string {
  return formal.replace(TITLE, '').replace(FRENCH_TITLE, '')
}

/**
 * The full name the map may write for a territory, where it fits: its formal name — unless its author forced the short
 * one everywhere ({@link YearTerritory.forceShortName}).
 * @param territory - its formal name, and whether its short name is forced
 * @returns the formal name; `null` when only the short one is written
 */
export function fullNameOf(
  territory: Pick<YearTerritory, 'name' | 'forceShortName'>
): string | null {
  return territory.forceShortName === true ? null : territory.name
}

/**
 * The short name the map writes for a territory.
 * @param territory - its formal name, the short name its author entered, if any, and whether it is forced everywhere
 * @returns the short name entered, as is; the formal name without its title where none was — more titles coming off when
 *   the author forced the short name ({@link FORCED_TITLES})
 */
export function shortNameOf(
  territory: Pick<YearTerritory, 'name' | 'shortName' | 'forceShortName'>
): string {
  if (territory.shortName !== undefined) return territory.shortName
  const untitled = untitledName(territory.name)
  return territory.forceShortName === true &&
    untitled === territory.name &&
    !WHOLE_NAMES.test(untitled)
    ? untitled.replace(FORCED_TITLE, '')
    : untitled
}

/**
 * Whether the atlas writes a territory's name at all — the box « Afficher le nom » (CARTO-599): unticked by its author,
 * no name is written for it at any level. One reading for the atlas that writes the names and the Cartographer's form
 * that greys the short name's box.
 * @param territory - whether its author hid its name
 * @returns `false` only when the author unticked the box; `true` when the registry says nothing
 */
export function isNameShown(territory: Pick<YearTerritory, 'showName'>): boolean {
  return territory.showName !== false
}
