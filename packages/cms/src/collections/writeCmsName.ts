import { cmsNameOf } from '@europe-historical-atlas/core/data/cmsName'

import type { CollectionBeforeChangeHook } from 'payload'

/** The end of a territory's existence, as the form stores it. */
type StoredEnd = { year?: number | null } | null | undefined

/**
 * Write a territory's CMS name from its name and its years, at every save — never typed (CMS-804). A territory with no
 * name is left to that field's own rule, which refuses the save.
 * @param args - Payload's hook arguments
 * @param args.data - the territory as it will be saved, every field filled from the saved one on an update
 * @returns the data, with its CMS name
 */
export const writeCmsName: CollectionBeforeChangeHook = ({ data }) => {
  if (typeof data.name !== 'string') return data
  const cmsName = cmsNameOf({
    name: data.name,
    existsFrom: (data.existsFrom as StoredEnd)?.year,
    existsTo: (data.existsTo as StoredEnd)?.year,
  })
  return { ...data, cmsName }
}
