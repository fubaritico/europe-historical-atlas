import { placeTexts } from '../utils/recordFieldTexts'

import { AuthorityFields } from './AuthorityFields'
import { CommunitiesField } from './CommunitiesField'
import { ImportanceField } from './ImportanceField'
import { MomentFields } from './MomentFields'
import { PeriodNameField } from './PeriodNameField'
import { PlaceSheets } from './PlaceSheets'
import { ReasonsField } from './ReasonsField'
import { RecordField } from './RecordField'
import { ShowInAtlasField } from './ShowInAtlasField'
import { TestimoniesField } from './TestimoniesField'

import type { OverlapWiring } from '../hooks/useOverlapCheck'
import type { RecordSearches } from '../hooks/useRecordSearches'
import type { Say } from '../utils/say'
import type { SheetLists } from '../utils/sheetValues'

/**
 * Every field of the sheet, in the order it is entered — **first whether the atlas shows it** (the dev, 2026-11-08:
 * *"it should be at the very top, here it is drowned in the form"*), then the place and the name it bore then (CMS-495), the date, the importance, the
 * reasons, the territory it is under and the chain above it, the person holding it as a bonus (CMS-778), its religious
 * communities (CMS-433), the lines of the sources.
 * @param props - the searches, the API's root and the content language, the overlap's wiring, the CMS's lists and the translator
 * @param props.searches - the searches of the places and the sources
 * @param props.api - the API's root, for the territories covered at the year and their chain
 * @param props.contentLocale - the content language the chain's names are read in
 * @param props.overlap - the overlap rule's wiring, fed the chosen place's sheets
 * @param props.lists - every reason and every confession of the CMS
 * @param props.say - the translator
 * @returns the fields
 */
export function SheetFields({
  searches,
  api,
  contentLocale,
  overlap,
  lists,
  say,
}: {
  searches: RecordSearches
  api: string
  contentLocale: string
  overlap: OverlapWiring
  lists: SheetLists
  say: Say
}) {
  return (
    <>
      <ShowInAtlasField say={say} />
      <RecordField name="place" texts={placeTexts(say)} search={searches.places} />
      <PlaceSheets read={overlap.read} onSheets={overlap.onSheets} say={say} />
      <PeriodNameField say={say} />
      <fieldset className="city-sheet__date">
        <legend className="city-sheet__legend">{say('date')}</legend>
        <p className="city-sheet__help">{say('dateHelp')}</p>
        <MomentFields end="start" title={say('start')} say={say} />
        <MomentFields end="end" title={say('end')} help={say('endHelp')} say={say} />
      </fieldset>
      <ImportanceField say={say} />
      <ReasonsField reasons={lists.reasons} say={say} />
      <AuthorityFields api={api} contentLocale={contentLocale} say={say} />
      <CommunitiesField confessions={lists.confessions} say={say} />
      <TestimoniesField lists={lists} say={say} />
    </>
  )
}
