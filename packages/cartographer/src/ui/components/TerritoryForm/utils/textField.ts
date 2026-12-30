import type { TerritoryFieldsProps, TerritoryFormField } from '../territoryFieldsProps'

/**
 * The props of a controlled text field reporting to {@link TerritoryFieldsProps.onField}.
 * @param field - the draft field the input shows and reports
 * @param props - the form's props: the draft read and the `onField` called on a change
 * @returns the input's value and its change handler
 */
export function textField(field: TerritoryFormField, props: TerritoryFieldsProps) {
  return {
    value: props.draft[field] ?? '',
    onChange: (event: { target: { value: string } }) => {
      props.onField(field, event.target.value)
    },
  }
}
