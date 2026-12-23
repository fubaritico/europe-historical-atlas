import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`territories\` ADD \`short_name\` text;`)
  await db.run(sql`ALTER TABLE \`territories\` ADD \`colour\` text;`)
  await db.run(sql`ALTER TABLE \`authority_elements\` ADD \`proposed\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`authority_elements\` ADD \`proposed_by\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`territories\` DROP COLUMN \`short_name\`;`)
  await db.run(sql`ALTER TABLE \`territories\` DROP COLUMN \`colour\`;`)
  await db.run(sql`ALTER TABLE \`authority_elements\` DROP COLUMN \`proposed\`;`)
  await db.run(sql`ALTER TABLE \`authority_elements\` DROP COLUMN \`proposed_by\`;`)
}
