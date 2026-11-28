import path from 'path'
import { fileURLToPath } from 'url'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { en } from '@payloadcms/translations/languages/en'
import { fr } from '@payloadcms/translations/languages/fr'

import { TAB_MARK_SIDE } from '@europe-historical-atlas/core/utils/brandMark'

import { ATLAS_NAME } from './atlasName'
import { CMS_COLLECTIONS } from './collections/cmsCollections'
import { Users } from './collections/Users'
import { brandMarkDataUri } from './components/BrandMark/utils/brandMarkDataUri'
import { exportEndpoint } from './export/exportEndpoint'
import { mcpAccess } from './mcp/mcpAccess'
import { MIGRATION_DIR } from './migrate/paths'

import type { Config } from 'payload'

/** This file's folder: the import map and the generated types are written beside it. */
const dirname = path.dirname(fileURLToPath(import.meta.url))

/** The mark's component, in the import map's terms (from `src/`). */
const BRAND_MARK_PATH = '/components/BrandMark/BrandMark#BrandMark'

/** The button that exports the base from the admin's screen (CMS-499). */
const EXPORT_BUTTON_PATH = '/components/ExportButton/ExportButton#ExportButton'

/** The mark in the navigation: a little larger than Payload's 18 px icon, the dev's ask (2026-10-30). */
const NAV_MARK_SIDE = 24

/** The mark on the login page, in place of Payload's logo. */
const LOGIN_MARK_SIDE = 96

/**
 * Read a setting `.env` must provide.
 * @param name - the variable
 * @returns its value
 */
function required(name: string): string {
  const value = process.env[name]
  if (value === undefined || value === '') {
    throw new Error(`[CMS] ${name} is missing from packages/cms/.env`)
  }
  return value
}

/**
 * The admin: the dev's user, the import map, the dark theme, the button « Exporter la base », the atlas's mark and its
 * tab title — a new object at
 * each call, as {@link cmsConfig}'s.
 * @returns the admin's configuration
 */
function adminConfig(): NonNullable<Config['admin']> {
  return {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    // Dark only, the dev's call (2026-10-30)
    theme: 'dark',
    components: {
      // « Exporter la base », at the top right of every page (CMS-499)
      actions: [EXPORT_BUTTON_PATH],
      graphics: {
        Icon: { path: BRAND_MARK_PATH, clientProps: { side: NAV_MARK_SIDE, names: 'dashboard' } },
        Logo: { path: BRAND_MARK_PATH, clientProps: { side: LOGIN_MARK_SIDE, names: 'atlas' } },
      },
    },
    meta: {
      titleSuffix: ` — ${ATLAS_NAME}`,
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: brandMarkDataUri(TAB_MARK_SIDE) }],
    },
  }
}

/** How long a write waits for the base held by another — the server, a batch, a merge — before it fails, in ms. */
export const BUSY_TIMEOUT_MS = 10_000

/**
 * The contribution tool — local, a SQLite file, French first (CMS-219).
 *
 * **No locale fallback**: an English field nobody wrote stays empty, in the admin and in the export, rather than
 * showing the French under an English label — what the atlas does with a missing English text is CMS-227's
 * decision.
 *
 * Kept apart from `payload.config.ts`, which builds it — importing this module builds nothing (review ARCH-002), so a
 * command can build it once with one thing changed — the print of the content
 * sends Payload's log to the standard error (CARTO-456). **A new object at each call**: building runs the plugins, and
 * the MCP plugin adds its collection to the object it is given — built twice, one object refuses its own slug
 * (measured: `DuplicateCollection`, « payload-mcp-api-keys »).
 * @param options - what a command changes in it
 * @param options.transactions - true for a command that writes several records as one gesture (the merge of two
 *   duplicates, CMS-509): Payload's SQLite adapter runs **no** transaction unless asked (3.92, `db-sqlite/index.ts`:
 *   `defaultBeginTransaction`, which does nothing), so the server writes record by record, and only such a command
 *   asks for them — `immediate`, the write lock taken at the start
 * @returns the configuration, not built
 */
export function cmsConfig(options: { readonly transactions?: boolean } = {}): Config {
  return {
    admin: adminConfig(),
    // The route « Exporter la base » calls (CMS-499)
    endpoints: [exportEndpoint],
    // A copy: building runs the plugins, and the MCP plugin adds its collection to the list it is given
    collections: [...CMS_COLLECTIONS],
    localization: {
      locales: [
        { code: 'fr', label: 'Français' },
        { code: 'en', label: 'English' },
      ],
      defaultLocale: 'fr',
      fallback: false,
    },
    i18n: { supportedLanguages: { fr, en }, fallbackLanguage: 'fr' },
    plugins: [mcpAccess()],
    secret: required('PAYLOAD_SECRET'),
    typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
    // Migrations, never the push (CMS-276): the push asks its questions in the dev's terminal and freezes his server.
    db: sqliteAdapter({
      client: { url: required('DATABASE_URL') },
      // A write that meets another waits for it, rather than failing at once (2026-11-28): `pnpm cms:batch` and the
      // server write the same file, and Payload's default is no wait at all (3.92, `db-sqlite/index.ts`: 0)
      busyTimeout: BUSY_TIMEOUT_MS,
      push: false,
      migrationDir: MIGRATION_DIR,
      ...(options.transactions === true ? { transactionOptions: { behavior: 'immediate' } } : {}),
    }),
  }
}
