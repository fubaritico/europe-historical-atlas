import type { BatchBase } from './runBatch'
import type { CollectionSlug, Payload, Where } from 'payload'

/**
 * The run's base, as Payload's Local API — every collection's hooks and checks run as they do for the admin and did
 * over MCP. **With every right** (`overrideAccess`, Payload's default for the Local API): the command runs on this
 * machine, from a shell, as the MCP's key did for the historian; the day the CMS has accounts (CMS-228), a user is
 * passed here.
 * @param payload - Payload, open on the base
 * @returns the base
 */
export function payloadBatchBase(payload: Payload): BatchBase {
  return {
    fields: (collection) => {
      const config = payload.config.collections.find((each) => each.slug === collection)
      // The ten collections are the CMS's own (`batchFile.BATCH_COLLECTIONS`): one missing is a defect, said loudly
      if (config === undefined)
        throw new Error(`la collection ${collection} n’est pas dans la configuration`)
      return config.fields
    },
    find: async ({ collection, where, limit, page, sort, depth, trash, locale }) => {
      const found = await payload.find({
        collection,
        depth,
        locale,
        ...(where === undefined ? {} : { where: where as Where }),
        ...(limit === undefined ? {} : { limit }),
        ...(page === undefined ? {} : { page }),
        ...(sort === undefined ? {} : { sort }),
        ...(trash === undefined ? {} : { trash }),
      })
      return { docs: found.docs, totalDocs: found.totalDocs }
    },
    create: async ({ collection, data, locale }) =>
      payload.create({ collection: collection as CollectionSlug, data: data as never, locale }),
    update: async ({ collection, id, data, locale }) =>
      payload.update({ collection: collection, id, data: data, locale }),
  }
}
