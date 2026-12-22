import { sql } from '@payloadcms/db-sqlite'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`authority_elements_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`source_id\` integer NOT NULL,
  	\`where\` text,
  	\`quotation\` text,
  	\`as_written\` text,
  	FOREIGN KEY (\`source_id\`) REFERENCES \`sources\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`authority_elements\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`authority_elements_lines_order_idx\` ON \`authority_elements_lines\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_lines_parent_id_idx\` ON \`authority_elements_lines\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`authority_elements_lines_source_idx\` ON \`authority_elements_lines\` (\`source_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`authority_elements_lines\`;`)
}
