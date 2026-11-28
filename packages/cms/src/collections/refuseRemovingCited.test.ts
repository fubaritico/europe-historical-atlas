import { describe, expect, it } from 'vitest'

import { registerRefusals } from './refuseRemovingCited'

type ChangeArgs = Parameters<ReturnType<typeof registerRefusals>['beforeChange']>[0]

/** The territories' refusals. */
const REFUSALS = registerRefusals({ subject: 'Ce territoire', cited: 'cité' })

/**
 * The hook called as Payload calls it on an update of a territory.
 * @param data - what is saved
 * @param stored - the bin date the territory holds
 * @returns what the hook returns
 */
function changed(data: Record<string, unknown>, stored: string | null): Promise<unknown> {
  return Promise.resolve(
    REFUSALS.beforeChange({
      collection: { slug: 'territories' },
      data,
      operation: 'update',
      originalDoc: { id: 367, deletedAt: stored },
      // No base: what is tested here refuses or lets through before reading anything
      req: {},
    } as unknown as ChangeArgs)
  )
}

// CMS-509: a register's refusals in the bin. Since CMS-592 (the MCP removed) a model's request is refused by
// `pnpm cms:batch` itself; this hook refuses a cited record, for the admin and the command alike.
describe('registerRefusals — the bin', () => {
  // L1: the refusal of a cited record, and an uncited one let into the bin, run in a real base (`claims.test.ts`).

  describe('variants', () => {
    it('lets an ordinary change through, the bin untouched', async () => {
      const data = { name: 'comté de Ponthieu' }
      await expect(changed(data, null)).resolves.toBe(data)
    })

    it('lets a restore through: only going into the bin is guarded here', async () => {
      const data = { deletedAt: null }
      await expect(changed(data, '2026-11-24T17:00:00.000Z')).resolves.toBe(data)
    })
  })

  // L3: in a real base, `claims.test.ts`. L4: N/A — nothing read before letting through.

  describe('edge cases', () => {
    it('lets a record already in the bin be saved with its date again', async () => {
      const data = { deletedAt: '2026-11-24T18:00:00.000Z' }
      await expect(changed(data, '2026-11-24T17:00:00.000Z')).resolves.toBe(data)
    })
  })
})
