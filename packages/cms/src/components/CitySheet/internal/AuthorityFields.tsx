import { useFormikContext } from 'formik'

import { useAuthorityReads } from '../hooks/useAuthorityReads'
import { sheetYear } from '../utils/sheetYear'

import { FormRelationField } from './FormRelationField'
import { TerritoryChainLine } from './TerritoryChainLine'

import type { Say } from '../utils/say'
import type { SheetValues } from '../utils/sheetValues'

/**
 * « Sous l'autorité de » (CMS-778, epic CMS-772; the dev, 2026-12-22): the territory the city is under at the sheet's
 * year, chosen among those an element covers that year — the rule the save holds too —, its chain read under it; then
 * « Tenue par », the person, as a bonus. The elements themselves are entered on the territory's page, opened by ✎.
 * @param props - the API's root, the content language, the translator
 * @param props.api - the API's root
 * @param props.contentLocale - the content language the chain's names are read in
 * @param props.say - the translator
 * @returns the fields
 */
export function AuthorityFields({
  api,
  contentLocale,
  say,
}: {
  api: string
  contentLocale: string
  say: Say
}) {
  const { values } = useFormikContext<SheetValues>()
  const year = sheetYear(values.date.start.year)
  const { only, problem, chain } = useAuthorityReads(
    { api, year, territory: values.underAuthorityOf, contentLocale },
    say
  )

  // Render
  return (
    <fieldset className="city-sheet__group">
      <legend className="city-sheet__legend">{say('authority')}</legend>
      <FormRelationField
        name="underAuthorityOf"
        collection="territories"
        label={say('underAuthorityOf')}
        description={year === null ? say('authorityNoYear') : say('authorityHelp')}
        only={only}
      />
      {problem !== null && (
        <p className="city-sheet__help city-sheet__help--error" role="alert">
          {problem}
        </p>
      )}
      <TerritoryChainLine chain={chain} say={say} />
      <FormRelationField
        name="holderPerson"
        collection="people"
        label={say('holderPerson')}
        description={say('holderPersonHelp')}
      />
    </fieldset>
  )
}
