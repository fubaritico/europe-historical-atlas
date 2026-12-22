import type { Where } from 'payload'

/**
 * The filter of a list offering only some records, by id — the ids sent as **one** parameter, « 12,30,… »: Payload reads
 * a query string to 1 000 parameters at most (`qs-esm`'s `parameterLimit`, under `createPayloadRequest` in 3.95) and
 * drops the rest without a word, so a list of more than about 990 ids written as an array lost its last records
 * (review ARCH-001, CMS-778). Payload's SQL adapter splits a comma-separated `in` back into a list
 * (`@payloadcms/drizzle`, `sanitizeQueryValue`). No id at all stays an empty array: an empty text is no filter.
 * @param ids - the records offered
 * @returns the filter on their ids
 */
export function idsWhere(ids: readonly number[]): Where {
  return { id: { in: ids.length === 0 ? [] : ids.join(',') } }
}
