import { describe, expect, it } from 'vitest'

import { openBatchBase, summaryOf } from './openBatchBase'

import type { OpenBatchDeps } from './openBatchBase'
import type { BatchResult } from './runBatch'

/** A fake Payload instance: the base it was opened on, and whether it was closed. */
interface FakeBase {
  /** The base `DATABASE_URL` named when it was opened. */
  readonly url: string | undefined
  /** Its key in the cache. */
  readonly key: string
  /** Whether it was closed. */
  closed: boolean
  /** Close it. */
  destroy: () => Promise<void>
}

/**
 * Collaborators that record every step, in order.
 * @returns the collaborators, the steps, the instances opened and the environment
 */
function recorder() {
  const steps: string[] = []
  const opened: FakeBase[] = []
  const env: Record<string, string | undefined> = { DATABASE_URL: 'file:/base/cms.db' }
  const deps: OpenBatchDeps<FakeBase> = {
    open: (key) => {
      const base: FakeBase = {
        url: env.DATABASE_URL,
        key,
        closed: false,
        destroy: () => {
          base.closed = true
          steps.push(`destroy ${key}`)
          return Promise.resolve()
        },
      }
      steps.push(`open ${key} on ${String(env.DATABASE_URL)}`)
      opened.push(base)
      return Promise.resolve(base)
    },
    copy: (base, into) => {
      steps.push(`copy ${base.key} into ${into}`)
      return Promise.resolve()
    },
    env,
    trialFolder: () => '/tmp/cms-essai-x',
    backup: '/base/.backups/cms-batch.db',
    say: () => undefined,
  }
  return { deps, steps, opened, env }
}

// The trial that wrote the real base, 2026-11-28 (reviews QUAL-001, ARCH-003): the order is what is tested.
describe('openBatchBase', () => {
  describe('happy path', () => {
    it('on trial, copies the base, closes it, then opens the copy alone', async () => {
      const { deps, steps } = recorder()
      const { payload, trialFolder } = await openBatchBase(true, deps)

      expect(steps).toEqual([
        'open batch-base on file:/base/cms.db',
        'copy batch-base into /tmp/cms-essai-x/cms.db',
        'destroy batch-base',
        'open batch-trial on file:/tmp/cms-essai-x/cms.db',
      ])
      expect(payload.url).toBe('file:/tmp/cms-essai-x/cms.db')
      expect(trialFolder).toBe('/tmp/cms-essai-x')
    })
  })

  describe('variants', () => {
    it('for real, copies the base as the way back and writes the base itself', async () => {
      const { deps, steps } = recorder()
      const { payload, trialFolder } = await openBatchBase(false, deps)

      expect(steps).toEqual([
        'open batch-base on file:/base/cms.db',
        'copy batch-base into /base/.backups/cms-batch.db',
      ])
      expect(payload.url).toBe('file:/base/cms.db')
      expect(trialFolder).toBeNull()
    })
  })

  describe('managed errors', () => {
    it('on trial, leaves no instance open on the real base', async () => {
      const { deps, opened } = recorder()
      await openBatchBase(true, deps)

      expect(opened.filter((each) => each.url === 'file:/base/cms.db' && !each.closed)).toEqual([])
    })
  })

  describe('unmanaged errors', () => {
    it('on trial, opens nothing on the copy when the copy fails, the address unchanged', async () => {
      const { deps, steps, env } = recorder()
      deps.copy = () => Promise.reject(new Error('disk full'))

      await expect(openBatchBase(true, deps)).rejects.toThrow('disk full')
      expect(steps).toEqual(['open batch-base on file:/base/cms.db'])
      expect(env.DATABASE_URL).toBe('file:/base/cms.db')
    })
  })

  describe('edge cases', () => {
    it('opens the trial under its own key, so Payload’s cache cannot hand back the base', async () => {
      const { deps, opened } = recorder()
      await openBatchBase(true, deps)

      expect(opened.map((each) => each.key)).toEqual(['batch-base', 'batch-trial'])
    })
  })
})

/**
 * A result of a status.
 * @param status - its status
 * @returns the result
 */
function result(status: BatchResult['status']): BatchResult {
  return { index: 0, status, ms: 1 }
}

describe('summaryOf', () => {
  it('counts the refusals and ends 0 when there are none, 2 when there are', () => {
    expect(summaryOf([result('created'), result('found')])).toEqual({ refused: 0, exitCode: 0 })
    expect(summaryOf([result('created'), result('refused')])).toEqual({ refused: 1, exitCode: 2 })
  })

  it('ends 0 on an empty file', () => {
    expect(summaryOf([])).toEqual({ refused: 0, exitCode: 0 })
  })
})
