import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

// dangers reviewed: the MCP removed (CMS-592, the dev, 2026-11-28: « on supprime le MCP … ça vire »). Dropped: its keys'
// table, and with it the one key's secret — wanted. Rebuilt: Payload's two relation tables of the locks and the
// preferences, every row copied but the column towards the keys; nothing points at either (child tables, the safe case
// of known-issues/cms.md). The keys' table is dropped LAST, once nothing points at it any more — the generator dropped it
// first, while both relation tables still held a foreign key towards it. Proved on a copy of the base before it is applied.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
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
  	\`titles_id\` integer,
  	\`hierarchy_links_id\` integer,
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
  	FOREIGN KEY (\`titles_id\`) REFERENCES \`titles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`hierarchy_links_id\`) REFERENCES \`hierarchy_links\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sources_id\`) REFERENCES \`sources\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "events_id", "event_types_id", "siege_engines_id", "places_id", "place_periods_id", "period_names_id", "importance_reasons_id", "confessions_id", "people_id", "territories_id", "titles_id", "hierarchy_links_id", "sources_id", "users_id") SELECT "id", "order", "parent_id", "path", "events_id", "event_types_id", "siege_engines_id", "places_id", "place_periods_id", "period_names_id", "importance_reasons_id", "confessions_id", "people_id", "territories_id", "titles_id", "hierarchy_links_id", "sources_id", "users_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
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
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_titles_id_idx\` ON \`payload_locked_documents_rels\` (\`titles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_hierarchy_links_id_idx\` ON \`payload_locked_documents_rels\` (\`hierarchy_links_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_sources_id_idx\` ON \`payload_locked_documents_rels\` (\`sources_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`__new_payload_preferences_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_preferences\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_preferences_rels\`("id", "order", "parent_id", "path", "users_id") SELECT "id", "order", "parent_id", "path", "users_id" FROM \`payload_preferences_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_preferences_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_preferences_rels\` RENAME TO \`payload_preferences_rels\`;`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_order_idx\` ON \`payload_preferences_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_parent_idx\` ON \`payload_preferences_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_path_idx\` ON \`payload_preferences_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_users_id_idx\` ON \`payload_preferences_rels\` (\`users_id\`);`)
  await db.run(sql`DROP TABLE \`payload_mcp_api_keys\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`payload_mcp_api_keys\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`user_id\` integer NOT NULL,
  	\`label\` text,
  	\`description\` text,
  	\`places_find\` integer DEFAULT false,
  	\`places_create\` integer DEFAULT false,
  	\`places_update\` integer DEFAULT false,
  	\`place_periods_find\` integer DEFAULT false,
  	\`place_periods_create\` integer DEFAULT false,
  	\`place_periods_update\` integer DEFAULT false,
  	\`period_names_find\` integer DEFAULT false,
  	\`period_names_create\` integer DEFAULT false,
  	\`period_names_update\` integer DEFAULT false,
  	\`sources_find\` integer DEFAULT false,
  	\`sources_create\` integer DEFAULT false,
  	\`sources_update\` integer DEFAULT false,
  	\`importance_reasons_find\` integer DEFAULT false,
  	\`importance_reasons_create\` integer DEFAULT false,
  	\`importance_reasons_update\` integer DEFAULT false,
  	\`confessions_find\` integer DEFAULT false,
  	\`confessions_create\` integer DEFAULT false,
  	\`confessions_update\` integer DEFAULT false,
  	\`people_find\` integer DEFAULT false,
  	\`people_create\` integer DEFAULT false,
  	\`people_update\` integer DEFAULT false,
  	\`territories_find\` integer DEFAULT false,
  	\`territories_create\` integer DEFAULT false,
  	\`territories_update\` integer DEFAULT false,
  	\`titles_find\` integer DEFAULT false,
  	\`titles_create\` integer DEFAULT false,
  	\`titles_update\` integer DEFAULT false,
  	\`hierarchy_links_find\` integer DEFAULT false,
  	\`hierarchy_links_create\` integer DEFAULT false,
  	\`hierarchy_links_update\` integer DEFAULT false,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`enable_a_p_i_key\` integer,
  	\`api_key\` text,
  	\`api_key_index\` text,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`payload_mcp_api_keys_user_idx\` ON \`payload_mcp_api_keys\` (\`user_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_mcp_api_keys_updated_at_idx\` ON \`payload_mcp_api_keys\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`payload_mcp_api_keys_created_at_idx\` ON \`payload_mcp_api_keys\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`payload_mcp_api_keys_id\` integer REFERENCES payload_mcp_api_keys(id) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_payload_mcp_api_keys_id_idx\` ON \`payload_locked_documents_rels\` (\`payload_mcp_api_keys_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_preferences_rels\` ADD \`payload_mcp_api_keys_id\` integer REFERENCES payload_mcp_api_keys(id) ON UPDATE no action ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`payload_preferences_rels_payload_mcp_api_keys_id_idx\` ON \`payload_preferences_rels\` (\`payload_mcp_api_keys_id\`);`)
}
