import { chmodSync, mkdirSync } from 'node:fs'
import path from 'node:path'

import { sql } from '@payloadcms/db-sqlite'

/** The part of Payload's SQLite adapter a copy runs through. */
export interface CopyingBase {
  /** The adapter, reduced to its drizzle handle. */
  readonly db: unknown
}

/**
 * Copy the base into a file, through the open connection (`VACUUM INTO`) — the one copy of `pnpm cms:batch` and
 * `pnpm cms:merge` (review ARCH-002 of 2026-11-28). **Private** (review SEC-001): the base holds the accounts' password
 * hashes, so the folder is made `0700` — set again when it existed, `mkdir` leaving an old folder's mode — and the copy
 * `0600`, as `trial:start` does.
 * @param payload - Payload, open on the base
 * @param into - the copy's path
 * @returns once copied
 */
export async function copyBase(payload: CopyingBase, into: string): Promise<void> {
  const folder = path.dirname(into)
  mkdirSync(folder, { recursive: true, mode: 0o700 })
  chmodSync(folder, 0o700)
  const db = payload.db as {
    drizzle: { run: (query: ReturnType<typeof sql>) => Promise<unknown> }
  }
  await db.drizzle.run(sql`VACUUM INTO ${into}`)
  chmodSync(into, 0o600)
}
