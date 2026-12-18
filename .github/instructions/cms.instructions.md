---
applyTo: 'packages/cms/**'
excludeAgent: 'coding-agent'
---

# The CMS (Payload 3 on Next.js)

<!-- From `.claude/agents/review/security.md` and `quality.md` (QUAL-022). Changed there, changed here in the same commit. -->

- A trust boundary: collections' `access`, the auth collection, `payload.config.ts`, `src/export/`, `src/seed/`. Check
  access control on every collection and field a diff touches, input validation, no secret in config, no internal
  details in errors, auth and session handling.
- **No double write, ever**: a save fired from a field or a click has one call in flight at a time, and a late answer
  never lands over a newer state. Duplicates are refused in the base, but a second call with one field changed is a
  second, wrong record (the line « Vassal de » of the city sheet once sent two links).
- A hook or migration that writes must be safe to run twice, or say why it never is.
- Data written by the research tooling enters through `pnpm cms:batch` only; a script that writes in the CMS another
  way is a finding.
