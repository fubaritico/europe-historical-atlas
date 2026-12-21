# The CMS — places, cities at a date, events, sources

The contribution tool of the Europe historical atlas: a [Payload 3](https://payloadcms.com) application on Next, with
its base in a SQLite file. **Local only** for now — it runs on the developer's machine, and the atlas reads what it
exports as JSON (`packages/atlas/public/content/`).

## Run it

```bash
pnpm install                 # from the repository root
pnpm dev:cms                 # http://localhost:3100/admin
```

The server listens on this machine only (`--hostname 127.0.0.1`): Next's default, every address, would open the admin
to the local network.

`packages/cms/.env` (ignored by git) must hold `DATABASE_URL` (the SQLite file, `file:./cms.db`) and `PAYLOAD_SECRET`;
the server refuses to start without either.

| command, from the root                                          | what it does                                                                        |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm dev:cms`                                                  | the admin and the API on port 3100                                                  |
| `pnpm export:content`                                           | writes the content the atlas reads, then reload the atlas                           |
| `pnpm cms:merge <collection> <kept> <merged away>`              | merges two duplicates: every citation moved, the other to the bin (CMS-509)         |
| `pnpm cms:batch essai\|ecrire <file.json>`                      | a file of operations — find, create, update, bin — on a copy, or for real (CMS-592) |
| `pnpm cms:schema`                                               | writes the schema map, `files/plans/contribution/schema.md` (CMS-280)               |
| `pnpm --filter @europe-historical-atlas/cms generate:types`     | after a field change: `src/payload-types.ts`, committed as Payload writes it        |
| `pnpm --filter @europe-historical-atlas/cms generate:importmap` | after a new admin component: `src/app/(payload)/admin/importMap.js`                 |

**`pnpm cms:batch`** — the historian's entry in one run, in place of the MCP (CMS-592). The file is
`{ "operations": [ … ] }`; each is `{ "op": "find" | "create" | "update" | "trash", "collection": …, "ref"?: … }` with,
by gesture, `where`/`limit`/`page`/`sort`/`depth`/`trash`, `data` and `match` (a filter, or `false`), or `id`. A later
operation cites an earlier one's id as `{ "$ref": "<its ref>" }`. A creation is looked for first — a source by `url`, a
place, a person or a territory by `wikidata`, a sheet by its place and the year its date starts. **The mode is a word,
never a flag** — `payload run` keeps every `--flag` for itself, and an `--essai` swallowed so wrote the real base once.
`essai` runs on a private copy; `ecrire` copies the base into `.backups/` first. `rythme=<n>` sets the operations a second
(20); `resultat=<path>` where the result goes (beside the file). An unknown field, a `deletedAt` written by hand, and a
register sent to the bin are refused; a refusal never stops the run.

**`pnpm seed:cms` writes into whatever base `DATABASE_URL` names** — never run it against a base that holds real
content.

## The schema changes by migrations

The base's schema never changes by itself: **`pnpm dev:cms` runs `migrate` before the server starts** (`push: false`,
CMS-276). Before applying anything, `migrate` copies the base to `packages/cms/.backups/` (ignored by git, as every
`.db`), named by the moment and the last migration it held. A base built by the old schema push is adopted the first
time — once it is checked to be exactly the collections' schema; a base that differs is refused, nothing written, and
the server does not start.

| command, in `packages/cms`   | what it does                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm migrate`               | copies the base, then applies what is pending — run by `dev` and `seed`                                   |
| `pnpm migrate:create <name>` | after a field change: writes `src/migrations/<moment>_<name>.ts` and its `.json` snapshot, both committed |
| `pnpm migrate:status`        | which migrations the base holds                                                                           |

**A rename asks a question**: `migrate:create` cannot tell a renamed table or column from one removed and one added, and
asks in its terminal — such a migration is written by hand, then proved by `src/migrate/migrateBase.test.ts`, which
applies every migration to an empty base and fails on any difference with the collections. **Going back** is the copy:
stop the server, put the copy in place of `cms.db`, start it again.

**A migration that can lose data is stopped** (CMS-280, `src/migrate/migrationDangers.ts`): a table or a column
dropped, a rename, a table rebuilt — SQLite's copy-drop-rename, which erases in cascade what points at the table, as
the generated way down of 2026-11-15 did. `migrate:create` names them and fails; `migrate` refuses a pending one that
has any, either way, nothing copied, nothing written. The way down taking back what its way up brought is not one. The
whole file is read, `sql.raw(…)` and helpers included; it is a guard, not a proof — a keyword assembled at run time is
not seen. Once read — rewritten by hand when the data must survive — the migration says so in one line, with the
reason: `// dangers reviewed: <why>`.

## Claude enters the base by `pnpm cms:batch`

The MCP server is gone since 2026-11-28 (CMS-592, the dev: « ça vire »): a Claude session writes the base by
`pnpm cms:batch`, above — one file, one run, every check of the CMS — and `/research-enter-in-cms` is the procedure for entering
anything. A session that still lists `cms` in `/mcp` was registered before: `claude mcp remove cms` once.

## When something fails

| what you see                                                                                     | what it means                                                            | what to do                                                   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `[CMS] the base was built by the schema push and differs from the collections` at `pnpm dev:cms` | the base's schema is not the one the code describes; nothing was written | tell the coder: the differences are listed under the message |

**A healthy server**: `/admin` answers 200 (a few seconds the first time, while Next compiles). No answer within 20
seconds: the server is stuck — read its terminal.

The story of the stuck server (2026-11-03) and what was measured: `.claude/rules/known-issues/cms.md`.
