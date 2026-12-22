import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

// dangers reviewed: written by hand (CMS-775). The way up drops only what nothing holds: the orphan `territory_links`
// of 2026-12-17 — a migration applied to the dev's base from a file no tree kept, its two tables empty (0 rows,
// measured on 2026-12-22), no collection reading them, and the column and index it added to the edit locks — each only
// when present, so a new base is untouched. The way down drops only what the way up added: the column and its index
// first (SQLite allows it once the index is gone, `20261115_182214_holder_title.ts`), the child table of the persons,
// then the elements' — never a rebuild of `place_periods`, which would erase in cascade every source line of every sheet.

/** The orphan of 2026-12-17, as a base may still hold it. */
const ORPHAN_MIGRATION = '20261216_235155_territory_links'

/**
 * Whether a table of the base has a column.
 * @param db - the migration's base
 * @param table - the table
 * @param column - the column
 * @returns `true` when it has it
 */
async function hasColumn(db: MigrateUpArgs['db'], table: string, column: string): Promise<boolean> {
  const rows = await db.all(sql`SELECT name FROM pragma_table_info(${table}) WHERE name = ${column}`)
  return rows.length > 0
}

/**
 * Remove the orphan of 2026-12-17 where a base holds it — refused, before any change, where its tables hold rows.
 * @param db - the migration's base
 */
async function dropOrphanLinks(db: MigrateUpArgs['db']): Promise<void> {
  for (const table of ['territory_links_lines', 'territory_links']) {
    const exists = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ${table}`)
    if (exists.length === 0) continue
    const rows = (await db.all(sql.raw(`SELECT count(*) AS n FROM \`${table}\``))) as { n: number }[]
    // Nothing is dropped from a base where the orphan holds something (review SEC-002): stopped before any change
    if (Number(rows[0]?.n) !== 0)
      throw new Error(`[CMS] ${table} holds rows: the orphan of 2026-12-17 is not dropped — look at it first`)
  }
  if (await hasColumn(db, 'payload_locked_documents_rels', 'territory_links_id')) {
    await db.run(sql`DROP INDEX IF EXISTS \`payload_locked_documents_rels_territory_links_id_idx\`;`)
    await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`territory_links_id\`;`)
  }
  await db.run(sql`DROP TABLE IF EXISTS \`territory_links_lines\`;`)
  await db.run(sql`DROP TABLE IF EXISTS \`territory_links\`;`)
  await db.run(sql`DELETE FROM \`payload_migrations\` WHERE \`name\` = ${ORPHAN_MIGRATION};`)
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await dropOrphanLinks(db)
  await db.run(sql`CREATE TABLE \`authority_elements_persons\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`person_id\` integer NOT NULL,
  	FOREIGN KEY (\`person_id\`) REFERENCES \`people\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`authority_elements\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`authority_elements_persons_order_idx\` ON \`authority_elements_persons\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_persons_parent_id_idx\` ON \`authority_elements_persons\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_persons_person_idx\` ON \`authority_elements_persons\` (\`person_id\`);`)
  await db.run(sql`CREATE TABLE \`authority_elements\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`territory_id\` integer NOT NULL,
  	\`answers_to\` text DEFAULT 'suzerain' NOT NULL,
  	\`suzerain_id\` integer,
  	\`nature\` text DEFAULT 'effective' NOT NULL,
  	\`date_start_year\` numeric NOT NULL,
  	\`date_start_month\` numeric,
  	\`date_start_day\` numeric,
  	\`date_start_circa\` integer,
  	\`date_start_margin\` numeric,
  	\`date_start_calendar\` text DEFAULT 'julian',
  	\`date_end_year\` numeric,
  	\`date_end_month\` numeric,
  	\`date_end_day\` numeric,
  	\`date_end_circa\` integer,
  	\`date_end_margin\` numeric,
  	\`date_end_calendar\` text DEFAULT 'julian',
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`deleted_at\` text,
  	FOREIGN KEY (\`territory_id\`) REFERENCES \`territories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`suzerain_id\`) REFERENCES \`territories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`authority_elements_territory_idx\` ON \`authority_elements\` (\`territory_id\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_suzerain_idx\` ON \`authority_elements\` (\`suzerain_id\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_updated_at_idx\` ON \`authority_elements\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_created_at_idx\` ON \`authority_elements\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_deleted_at_idx\` ON \`authority_elements\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`place_periods\` ADD \`under_authority_of_id\` integer REFERENCES \`territories\`(\`id\`) ON UPDATE no action ON DELETE set null;`)
  await db.run(sql`ALTER TABLE \`place_periods\` ADD \`holder_person_id\` integer REFERENCES \`people\`(\`id\`) ON UPDATE no action ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`place_periods_under_authority_of_idx\` ON \`place_periods\` (\`under_authority_of_id\`);`)
  await db.run(sql`CREATE INDEX \`place_periods_holder_person_idx\` ON \`place_periods\` (\`holder_person_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`authority_elements_id\` integer REFERENCES \`authority_elements\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_authority_elements_id_idx\` ON \`payload_locked_documents_rels\` (\`authority_elements_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_authority_elements_id_idx\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`authority_elements_id\`;`)
  await db.run(sql`DROP INDEX \`place_periods_holder_person_idx\`;`)
  await db.run(sql`DROP INDEX \`place_periods_under_authority_of_idx\`;`)
  await db.run(sql`ALTER TABLE \`place_periods\` DROP COLUMN \`holder_person_id\`;`)
  await db.run(sql`ALTER TABLE \`place_periods\` DROP COLUMN \`under_authority_of_id\`;`)
  await db.run(sql`DROP TABLE \`authority_elements_persons\`;`)
  await db.run(sql`DROP TABLE \`authority_elements\`;`)
}
