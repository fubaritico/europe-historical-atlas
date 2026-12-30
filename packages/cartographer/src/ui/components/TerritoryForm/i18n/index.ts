import en from './en.json'
import fr from './fr.json'

import type { Catalogue } from '@europe-historical-atlas/core/i18n/catalogue'

/**
 * A message of {@link TERRITORY_FORM_MESSAGES}. Its buttons — cancel, close — are the shared actions'.
 *
 * Its messages, and the values they take:
 * - `editTitle` — The title when editing a territory; creating one is titled by the shared action « New territory
 *   ».
 * - `name`, `shortName`, `nameEn`, `shortNameEn`, `id`, `rank`, `status`, `existsFrom`, `existsTo`, `suzerain`, `colour`, `wikidata` — The
 *   fields' labels.
 * - `shortNameHint`, `nameEnHint`, `shortNameEnHint` — What each name is for, under its field (CARTO-307, CARTO-840,
 *   CARTO-843).
 * - `mapDisplay` — The head of the block of what this map alone holds: how the territory is shown on it (CARTO-843).
 * - `showName`, `showNameHint` — The box « Afficher le nom » and what unticking does (CARTO-599).
 * - `stillExists` — The end year's placeholder — empty means it still exists.
 * - `none` — The choice standing for no value in a list, and for no suzerain.
 * - `suzerainPlaceholder`, `suzerainList`, `noSuzerainMatch` — The suzerain search: its placeholder, its
 *   list's name, and what it says when nothing matches.
 * - `removeSuzerain` — The cross beside the suzerain held; `name` is its name.
 * - `cmsId`, `territoryHelp`, `territoryPlaceholder`, `territoryList`, `noTerritoryMatch`, `noTerritories` — The
 *   CMS record a territory is tied to (CARTO-450): its label, its help, its search and what it says when there is none.
 * - `removeTerritory` — The cross beside the territory held; `name` is its label.
 * - `territoryLabel` — A territory in the list; `name` its name, `id` its number in the CMS.
 * - `territoryProposals`, `proposalField`, `proposalVerb`, `proposalLabel` — What the CMS's territory proposes under
 *   « Territoire du CMS » (CARTO-488): the list's name; a field's name (`field`); the button's verb by `state` — `empty`,
 *   `differs`, else agreed; and the button's full name, `verb`, `value` and `field`.
 * - `addToCms`, `addingToCms`, `cmsPage` — « Ajouter au CMS » under « Territoire du CMS » (CARTO-498), its button while it
 *   sends, and the link to the territory's page in the CMS.
 * - `similar`, `similarStale`, `tie`, `tieLabel` — The CMS's records whose name resembles the territory's, over « Ajouter au
 *   CMS » (CARTO-794): what the list is, that it may miss a recent record, and each line's button — its full name with
 *   `name`, the record's label.
 * - `cmsCreated`, `cmsFound` — How it ended: created now, or found by its Wikidata item; `id` the territory's number.
 * - `cmsOffline`, `cmsSignedOut`, `cmsRefused` — Why nothing was written: the CMS not started, the session expired, or its refusal
 *   in its words (`reason`).
 * - `cmsBlock` — Why it cannot be added yet, by `reason` — `addToCmsOffer`'s `AddToCmsBlock`.
 * - `rankWarning` — A vassal ranking higher than its suzerain (CORE-489), under the suzerain: `vassal` and `suzerain`
 *   their names, `vassalRank` and `suzerainRank` their ranks, named.
 * - `showInAtlas`, `showInAtlasHint` — The box « Montrer dans l'atlas » under the suzerain, for every territory that owes
 *   homage (CARTO-588), and what unticking it does.
 * - `style`, `automaticStyle` — How the map draws it (CARTO-841), and the choice that leaves it to the rank; `style` the
 *   style the rank gives, named.
 * - `nameMissing`, `idMissing`, `idTaken`, `notAYear` — Why a field is refused — `territoryDraft`'s
 *   `DraftError`.
 */
export type TerritoryFormMessageKey = keyof typeof en

/**
 * {@link TerritoryFormMessageKey}, in French and English.
 *
 * One JSON per language, both bundled with the code (`plan.md`, P8: a sentence that says the network
 * failed must not depend on the network); the type above makes a key missing from `fr.json` a compile error.
 */
export const TERRITORY_FORM_MESSAGES: Catalogue<TerritoryFormMessageKey> = { fr, en }
