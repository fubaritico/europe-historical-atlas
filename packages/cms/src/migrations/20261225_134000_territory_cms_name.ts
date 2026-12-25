import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

/** Every territory starts with its name; one that has dates takes them at its next save (`writeCmsName`, CMS-804). */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`territories\` ADD \`cms_name\` text;`)
  await db.run(sql`UPDATE \`territories\` SET \`cms_name\` = \`name\`;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`territories\` DROP COLUMN \`cms_name\`;`)
}
