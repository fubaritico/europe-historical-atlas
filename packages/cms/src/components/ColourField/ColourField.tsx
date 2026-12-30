'use client'

import '@fubaritico/tokens/css'
import '@fubaritico/styles'
import './colourField.css'

import { ColorField } from '@fubaritico/react/ColorField'
import { FieldDescription, FieldError, useField } from '@payloadcms/ui'

import { COLOUR_WORDS } from './utils/colourWords'
import { pickedColour, storedColour } from './utils/storedColour'

import type { ColorValue } from '@fubaritico/behaviors'
import type { TextFieldClientProps } from 'payload'

/**
 * The colour of a territory (CMS-796): the design system's colour field, the one the Cartographer's « Edit territory »
 * uses, on a text field of Payload — a colour, « Automatique » (nothing stored) or « Aucune » (drawn unfilled).
 * @param props - Payload's props of a text field
 * @param props.field - the field, for its label and its description
 * @param props.path - where the form holds its value
 * @returns the field
 */
export function ColourField({ field, path }: TextFieldClientProps) {
  const { value, setValue, showError } = useField<string | null>({ path })

  const handleChange = (picked: ColorValue) => {
    setValue(storedColour(picked))
  }

  return (
    <div className="field-type colour-field">
      <ColorField
        label={typeof field.label === 'string' ? field.label : 'Couleur'}
        value={pickedColour(value)}
        onChange={handleChange}
        nullable
        allowNone
        labels={COLOUR_WORDS}
        triggerLabel="Choisir la couleur"
      />
      <FieldError path={path} showError={showError} />
      {field.admin?.description !== undefined && (
        <FieldDescription description={field.admin.description} path={path} />
      )}
    </div>
  )
}
