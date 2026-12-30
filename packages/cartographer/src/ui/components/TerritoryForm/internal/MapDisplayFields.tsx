import { useTranslation } from '../../../hooks/useTranslation'
import { TERRITORY_FORM_MESSAGES } from '../i18n'

import { NameBoxes } from './NameBoxes'
import { ShowInAtlasField } from './ShowInAtlasField'
import { StyleField } from './StyleField'

import type { TerritoryFieldsProps } from '../territoryFieldsProps'

/**
 * « Affichage sur la carte » (CARTO-843): what this map alone holds of a territory — shown in the atlas or folded into
 * its suzerain, its name written or not, always the short one, its style. **None of it is in the CMS, nor ever
 * synchronised** (the dev, 2026-12-30): the drawing is settled before the map.
 * @param props - the form's props, those of its display alone read
 * @param props.draft - the form's values
 * @param props.atlasBox - the box « Montrer dans l'atlas », or `null` for a sovereign
 * @param props.onField - called with the style chosen
 * @param props.onShowInAtlas - called with that box's new state
 * @param props.onShowName - called with « Afficher le nom »'s new state
 * @param props.onForceShortName - called with « Toujours le nom court »'s new state
 * @returns the block, a group named by its head
 */
export function MapDisplayFields({
  draft,
  atlasBox,
  onField,
  onShowInAtlas,
  onShowName,
  onForceShortName,
}: TerritoryFieldsProps) {
  // Context
  const t = useTranslation(TERRITORY_FORM_MESSAGES)

  // Handlers
  const handleStyle = (style: string | null) => {
    onField('style', style)
  }

  // Render
  return (
    <fieldset className="territory-form__display">
      <legend>{t('mapDisplay')}</legend>
      <ShowInAtlasField box={atlasBox} onChange={onShowInAtlas} />
      <NameBoxes draft={draft} onShowName={onShowName} onForceShortName={onForceShortName} />
      <StyleField rank={draft.rank} style={draft.style} onSelect={handleStyle} />
    </fieldset>
  )
}
