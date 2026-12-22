import type { Say } from '../utils/say'
import type { SheetValues } from '../utils/sheetValues'
import type { FormikHelpers } from 'formik'

/** Formik's `onSubmit` of the sheet. */
type Submit = (values: SheetValues, helpers: FormikHelpers<SheetValues>) => Promise<void>

/**
 * « Enregistrer » with nothing changed says so at the top, rather than sending the sheet as it was (the dev, 2026-11-16:
 * nothing saves itself, and the button says what is missing).
 * @param initialValues - the sheet's values as opened
 * @param save - saves the sheet
 * @param say - the translator
 * @returns Formik's `onSubmit`
 */
export function useSubmitIfChanged(initialValues: SheetValues, save: Submit, say: Say): Submit {
  return async (values, helpers) => {
    // The values are plain data, as Formik's own `dirty` compares them
    if (JSON.stringify(values) !== JSON.stringify(initialValues)) {
      await save(values, helpers)
      return
    }
    helpers.setStatus(say('nothingToSave'))
  }
}
