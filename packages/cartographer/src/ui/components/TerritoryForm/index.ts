/**
 * The territory form — its public face: the form, its props, and the fields its events name. Its fields and the
 * suzerain search stay inside this folder (the dev's call, 2026-10-18: one entity per file, a folder per
 * component, a barrel as its boundary).
 */
export { TerritoryForm } from './TerritoryForm'
export { AddToCms } from './internal/AddToCms'
export { TerritoryField } from './internal/TerritoryField'
export { TERRITORY_FORM_MESSAGES } from './i18n'
export type { TerritoryFormProps } from './TerritoryForm'
export type { AddToCmsProps, TerritoryFormField } from './territoryFieldsProps'
