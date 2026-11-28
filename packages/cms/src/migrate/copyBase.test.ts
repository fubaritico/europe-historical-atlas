import { chmodSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { copyBase } from './copyBase'

/** The folders made by the tests, removed after each. */
const made: string[] = []

afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/**
 * A base that writes the file `VACUUM INTO` names, as SQLite does, with the umask's mode.
 * @returns the base, and the statements it ran
 */
function fakeBase() {
  const ran: unknown[] = []
  return {
    ran,
    payload: {
      db: {
        drizzle: {
          run: (query: { queryChunks?: unknown[] }) => {
            ran.push(query)
            const into = (query.queryChunks ?? []).find(
              (each): each is string => typeof each === 'string' && each.endsWith('.db')
            )
            if (into !== undefined) writeFileSync(into, 'copy', { mode: 0o644 })
            return Promise.resolve()
          },
        },
      },
    },
  }
}

/**
 * The permission bits of a path.
 * @param at - the path
 * @returns its mode, `0o700` style
 */
function modeOf(at: string): number {
  return statSync(at).mode & 0o777
}

// Review SEC-001 of 2026-11-28: the base holds the accounts' password hashes.
describe('copyBase', () => {
  describe('happy path', () => {
    it('writes the copy private, in a private folder', async () => {
      const root = mkdtempSync(path.join(tmpdir(), 'cms-copy-'))
      made.push(root)
      const into = path.join(root, '.backups', 'cms.db')
      const { payload, ran } = fakeBase()
      await copyBase(payload, into)

      expect(ran).toHaveLength(1)
      expect(modeOf(path.dirname(into))).toBe(0o700)
      expect(modeOf(into)).toBe(0o600)
    })
  })

  describe('variants', () => {
    it('makes a folder that existed open to all private again', async () => {
      const root = mkdtempSync(path.join(tmpdir(), 'cms-copy-'))
      made.push(root)
      const folder = path.join(root, '.backups')
      mkdirSync(folder)
      chmodSync(folder, 0o755)
      const { payload } = fakeBase()
      await copyBase(payload, path.join(folder, 'cms.db'))

      expect(modeOf(folder)).toBe(0o700)
    })
  })

  // L3: N/A — it refuses nothing itself.

  describe('unmanaged errors', () => {
    it('rejects when the copy fails, leaving no file to make private', async () => {
      const root = mkdtempSync(path.join(tmpdir(), 'cms-copy-'))
      made.push(root)
      const payload = { db: { drizzle: { run: () => Promise.reject(new Error('locked')) } } }

      await expect(copyBase(payload, path.join(root, 'cms.db'))).rejects.toThrow('locked')
    })
  })

  // L5: N/A — one path, one copy.
})
