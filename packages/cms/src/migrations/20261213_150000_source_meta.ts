import { sql } from '@payloadcms/db-sqlite'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

/*
 * CMS-711 (the dev, 2026-12-13): a source's address and provenance move into its `meta` group — ours alone, never shown
 * to the reader — and a `citation` for the reader is added. Written by hand: the generator cannot tell a renamed column
 * from one dropped and one added (packages/cms/README.md), and would have lost every address and provenance.
 */

// dangers reviewed: two RENAME COLUMN, so the values stay where they are; the way down renames them back and drops only
// the `citation` its way up added.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`url\` TO \`meta_url\`;`)
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`provenance\` TO \`meta_provenance\`;`)
  await db.run(sql`ALTER TABLE \`sources\` ADD \`citation\` text;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`citation\`;`)
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`meta_provenance\` TO \`provenance\`;`)
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`meta_url\` TO \`url\`;`)
}
