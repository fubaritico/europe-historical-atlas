import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` ADD \`depicts_from\` numeric;`)
  await db.run(sql`ALTER TABLE \`sources\` ADD \`depicts_to\` numeric;`)
  await db.run(sql`ALTER TABLE \`sources\` ADD \`licence_version\` text;`)
  await db.run(sql`ALTER TABLE \`sources\` ADD \`provenance\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`depicts_from\`;`)
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`depicts_to\`;`)
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`licence_version\`;`)
  await db.run(sql`ALTER TABLE \`sources\` DROP COLUMN \`provenance\`;`)
}
