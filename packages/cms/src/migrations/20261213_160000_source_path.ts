import { sql } from '@payloadcms/db-sqlite'

import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

/*
 * CMS-711 (the dev, 2026-12-13): `meta.url` becomes `meta.path` — a path of the disk or a URL, ours alone, no rule — and
 * a source gets back a `url` for the reader, filled here on every source whose `meta.path` is a URL (`http://` or
 * `https://`, nothing after it). Written by hand: the generator cannot tell a renamed column from a new one.
 */

// dangers reviewed: one RENAME COLUMN keeps every path; the way down drops only the `url` its way up added, after
// renaming the column back.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`meta_url\` TO \`meta_path\`;`)
  await db.run(sql`ALTER TABLE \`sources\` ADD \`url\` text;`)
  await db.run(
    sql`UPDATE \`sources\` SET \`url\` = \`meta_path\` WHERE (\`meta_path\` LIKE 'http://%' OR \`meta_path\` LIKE 'https://%') AND instr(\`meta_path\`, ' ') = 0;`
  )
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`url\`;`)
  await db.run(sql`ALTER TABLE \`sources\` RENAME COLUMN \`meta_path\` TO \`meta_url\`;`)
}
