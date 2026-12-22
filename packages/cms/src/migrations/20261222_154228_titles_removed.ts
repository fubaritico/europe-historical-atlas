import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

// dangers reviewed: the titles and the hierarchy links removed (CMS-784, the dev, 2026-12-22: DROP TABLE allowed by him).
// The chains are read from the elements « sous l'autorité de » (CMS-775). Written by hand: the generator rebuilt
// `place_periods`, and the base's keys being active its DROP TABLE would erase every sheet's source lines in cascade
// (known-issues/cms.md) — the column goes by DROP INDEX then DROP COLUMN instead. Rebuilt: the relation table of
// Payload's locks alone, whose keys are declared on the table (SQLite refuses its DROP COLUMN); every row is copied and
// nothing points at it. The four tables go LAST, the lines before their parent, once no key points at them. The way
// down brings back the tables empty: what they held is in the copy `migrate` makes before it — and past this rebuild
// SQLite refuses the way down of `authority_elements` (known-issues/cms.md): further back is that copy too.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`place_periods_holder_title_idx\`;`)
  await db.run(sql`ALTER TABLE \`place_periods\` DROP COLUMN \`holder_title_id\`;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`events_id\` integer,
  	\`event_types_id\` integer,
  	\`siege_engines_id\` integer,
  	\`places_id\` integer,
  	\`place_periods_id\` integer,
  	\`period_names_id\` integer,
  	\`importance_reasons_id\` integer,
  	\`confessions_id\` integer,
  	\`people_id\` integer,
  	\`territories_id\` integer,
  	\`authority_elements_id\` integer,
  	\`sources_id\` integer,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`events_id\`) REFERENCES \`events\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`event_types_id\`) REFERENCES \`event_types\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`siege_engines_id\`) REFERENCES \`siege_engines\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`places_id\`) REFERENCES \`places\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`place_periods_id\`) REFERENCES \`place_periods\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`period_names_id\`) REFERENCES \`period_names\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`importance_reasons_id\`) REFERENCES \`importance_reasons\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`confessions_id\`) REFERENCES \`confessions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`people_id\`) REFERENCES \`people\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`territories_id\`) REFERENCES \`territories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`authority_elements_id\`) REFERENCES \`authority_elements\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sources_id\`) REFERENCES \`sources\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "events_id", "event_types_id", "siege_engines_id", "places_id", "place_periods_id", "period_names_id", "importance_reasons_id", "confessions_id", "people_id", "territories_id", "authority_elements_id", "sources_id", "users_id") SELECT "id", "order", "parent_id", "path", "events_id", "event_types_id", "siege_engines_id", "places_id", "place_periods_id", "period_names_id", "importance_reasons_id", "confessions_id", "people_id", "territories_id", "authority_elements_id", "sources_id", "users_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_events_id_idx\` ON \`payload_locked_documents_rels\` (\`events_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_event_types_id_idx\` ON \`payload_locked_documents_rels\` (\`event_types_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_siege_engines_id_idx\` ON \`payload_locked_documents_rels\` (\`siege_engines_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_places_id_idx\` ON \`payload_locked_documents_rels\` (\`places_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_place_periods_id_idx\` ON \`payload_locked_documents_rels\` (\`place_periods_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_period_names_id_idx\` ON \`payload_locked_documents_rels\` (\`period_names_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_importance_reasons_id_idx\` ON \`payload_locked_documents_rels\` (\`importance_reasons_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_confessions_id_idx\` ON \`payload_locked_documents_rels\` (\`confessions_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_people_id_idx\` ON \`payload_locked_documents_rels\` (\`people_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_territories_id_idx\` ON \`payload_locked_documents_rels\` (\`territories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_authority_elements_id_idx\` ON \`payload_locked_documents_rels\` (\`authority_elements_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_sources_id_idx\` ON \`payload_locked_documents_rels\` (\`sources_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`DROP TABLE \`hierarchy_links_lines\`;`)
  await db.run(sql`DROP TABLE \`hierarchy_links\`;`)
  await db.run(sql`DROP TABLE \`titles_lines\`;`)
  await db.run(sql`DROP TABLE \`titles\`;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`titles_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source_id\` integer NOT NULL,
  	\`where\` text,
  	\`quotation\` text,
  	\`as_written\` text,
  	FOREIGN KEY (\`source_id\`) REFERENCES \`sources\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`titles_lines_order_idx\` ON \`titles_lines\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`titles_lines_parent_id_idx\` ON \`titles_lines\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`titles_lines_source_idx\` ON \`titles_lines\` (\`source_id\`);`)
  await db.run(sql`CREATE TABLE \`titles\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`person_id\` integer NOT NULL,
  	\`territory_id\` integer NOT NULL,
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
  	\`sovereign\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`deleted_at\` text,
  	FOREIGN KEY (\`person_id\`) REFERENCES \`people\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`territory_id\`) REFERENCES \`territories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`titles_person_idx\` ON \`titles\` (\`person_id\`);`)
  await db.run(sql`CREATE INDEX \`titles_territory_idx\` ON \`titles\` (\`territory_id\`);`)
  await db.run(sql`CREATE INDEX \`titles_updated_at_idx\` ON \`titles\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`titles_created_at_idx\` ON \`titles\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`titles_deleted_at_idx\` ON \`titles\` (\`deleted_at\`);`)
  await db.run(sql`CREATE TABLE \`hierarchy_links_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source_id\` integer NOT NULL,
  	\`where\` text,
  	\`quotation\` text,
  	\`as_written\` text,
  	FOREIGN KEY (\`source_id\`) REFERENCES \`sources\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`hierarchy_links\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`hierarchy_links_lines_order_idx\` ON \`hierarchy_links_lines\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_lines_parent_id_idx\` ON \`hierarchy_links_lines\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_lines_source_idx\` ON \`hierarchy_links_lines\` (\`source_id\`);`)
  await db.run(sql`CREATE TABLE \`hierarchy_links\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`label\` text,
  	\`vassal_id\` integer NOT NULL,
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
  	FOREIGN KEY (\`vassal_id\`) REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`suzerain_id\`) REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`hierarchy_links_vassal_idx\` ON \`hierarchy_links\` (\`vassal_id\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_suzerain_idx\` ON \`hierarchy_links\` (\`suzerain_id\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_updated_at_idx\` ON \`hierarchy_links\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_created_at_idx\` ON \`hierarchy_links\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`hierarchy_links_deleted_at_idx\` ON \`hierarchy_links\` (\`deleted_at\`);`)
  await db.run(sql`ALTER TABLE \`place_periods\` ADD \`holder_title_id\` integer REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`place_periods_holder_title_idx\` ON \`place_periods\` (\`holder_title_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`titles_id\` integer REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`hierarchy_links_id\` integer REFERENCES \`hierarchy_links\`(\`id\`) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_titles_id_idx\` ON \`payload_locked_documents_rels\` (\`titles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_hierarchy_links_id_idx\` ON \`payload_locked_documents_rels\` (\`hierarchy_links_id\`);`)
}
