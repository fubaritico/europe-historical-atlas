/**
 * The ticket a commit serves, its number first in the subject (REPO-760, the dev, 2026-12-18: the number first, so it
 * reads): `feat(carto): 736-<ticket-title-slug>` — or `[no-ticket]` at the end of the header, written on purpose (the
 * historian's data, a note no ticket serves).
 */
const TICKET_FIRST = /^[a-z]+(?:\([a-z0-9-]+\))?!?: \d+-[a-z0-9-]+$|\[no-ticket\]$/

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'header-ticket': ({ header }) => [
          TICKET_FIRST.test(header ?? ''),
          'the subject starts with its ticket number — « feat(carto): 736-<ticket-title-slug> » — or the header ends with « [no-ticket] » on purpose',
        ],
      },
    },
  ],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'build',
        'chore',
        'ci',
        'docs',
        'feat',
        'fix',
        'perf',
        'refactor',
        'revert',
        'style',
        'test',
      ],
    ],
    'type-case': [2, 'always', 'lower-case'],
    'type-empty': [2, 'never'],
    'scope-case': [2, 'always', 'lower-case'],
    'subject-case': [2, 'never', ['sentence-case', 'start-case', 'pascal-case', 'upper-case']],
    'subject-empty': [2, 'never'],
    'subject-full-stop': [2, 'never', '.'],
    'header-max-length': [2, 'always', 100],
    'header-ticket': [2, 'always'],
  },
}
