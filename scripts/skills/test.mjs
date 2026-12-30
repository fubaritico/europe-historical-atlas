#!/usr/bin/env node
/**
 * Runs every test of the skills' scripts (`*.test.py`, tracked by git) under the Mac's Python version (3.9) with the
 * libraries of `.claude/skills/requirements.txt`, through `uv` — the same on the Mac and in the CI, the historian's
 * disk and the CMS's base pointed at an empty folder (REPO-787, `files/plans/skills-quality/system.md` § 2.4). Prints one line a failing test with its
 * output's end, and exits 1 when one fails.
 *
 * Usage: `node scripts/skills/test.mjs [<path filter>]`.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The Python version the scripts are written for: the Mac's (`rules/known-issues/tooling.md`, Python 3.9). */
export const PYTHON = '3.9'

/** No package published after this date is resolved (the same freeze as `check.mjs`'s `EXCLUDE_NEWER`). */
export const EXCLUDE_NEWER = '2026-12-22'

/** How many lines of a failing test's output are shown. */
const TAIL = 15

/**
 * The command that runs one test file.
 * @param {string} root - The repository's root.
 * @param {string} test - The test file, absolute.
 * @returns {{ command: string, args: string[], cwd: string }} The program, its arguments and its working folder.
 */
export function commandFor(root, test) {
  return {
    command: 'uv',
    args: [
      'run',
      '--quiet',
      '--no-project',
      '--exclude-newer',
      EXCLUDE_NEWER,
      '--python',
      PYTHON,
      '--with-requirements',
      join(root, '.claude', 'skills', 'requirements.txt'),
      'python',
      '-I',
      '-B',
      basename(test),
    ],
    cwd: dirname(test),
  }
}

/**
 * Lists the tracked test files of the skills.
 * @param {string} root - The repository's root.
 * @param {string} [filter] - Keep only the paths that contain it.
 * @returns {string[]} Absolute paths, sorted.
 */
export function listTests(root, filter = '') {
  const out = execFileSync(
    'git',
    ['-C', root, 'ls-files', '-z', '--', '.claude/skills/*.test.py', 'packages/n8n/*.test.py'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
  )
  return out
    .split('\0')
    .filter((f) => f && f.includes(filter))
    .sort()
    .map((f) => join(root, f))
}

/**
 * The environment a test runs in: the caller's, without git's variables (a commit's `GIT_DIR` would lead a test's git
 * into the real repository — `rules/known-issues/tooling.md`), the disk and the base pointed at an empty folder of its
 * own, so that a test that forgets its fixture fails instead of reading the historian's disk or the CMS's base.
 * @param {NodeJS.ProcessEnv} env - The caller's environment.
 * @param {string} sandbox - An empty folder.
 * @returns {NodeJS.ProcessEnv} The test's environment.
 */
export function testEnv(env, sandbox) {
  const clean = Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')))
  return { ...clean, ATLAS_HISTORIEN: join(sandbox, 'disque'), CMS_DB: join(sandbox, 'cms.db') }
}

/**
 * How one test ran.
 * @typedef {object} TestRun
 * @property {number | null} status - Its exit code, null when it could not start.
 * @property {string} output - Its standard output and error, together.
 */

/**
 * Runs one test file in a sandbox of its own, removed after.
 * @param {string} root - The repository's root.
 * @param {string} test - The test file, absolute.
 * @returns {TestRun} How it ran.
 */
export function runOne(root, test) {
  const { command, args, cwd } = commandFor(root, test)
  const sandbox = mkdtempSync(join(tmpdir(), 'skills-test-'))
  try {
    const run = spawnSync(command, args, {
      cwd,
      encoding: 'utf8',
      env: testEnv(process.env, sandbox),
    })
    return {
      status: run.status,
      output: `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? String(run.error) : ''}`,
    }
  } finally {
    rmSync(sandbox, { recursive: true, force: true })
  }
}

/**
 * The runner's collaborators, injectable by the tests.
 * @typedef {object} RunnerSeams
 * @property {string} [root] - The repository's root.
 * @property {(root: string, filter?: string) => string[]} [list] - Lists the test files.
 * @property {(root: string, test: string) => TestRun} [run] - Runs one.
 * @property {(text: string) => void} [write] - Where the report goes.
 */

/**
 * Runs the tests and reports.
 * @param {string[]} argv - The arguments after the script.
 * @param {RunnerSeams} [seams] - The collaborators; the real ones by default.
 * @returns {number} The exit code: 0 when every test passes; 1 when one fails, or when none was found — a filter or a
 *   pathspec that matches nothing is not a pass.
 */
export function main(argv, seams = {}) {
  const root = seams.root ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const { list = listTests, run: runTest = runOne, write = (t) => process.stdout.write(t) } = seams
  const tests = list(root, argv[0])
  if (tests.length === 0) {
    write(`skills tests: none found${argv[0] ? ` for « ${argv[0]} »` : ''}\n`)
    return 1
  }
  let failed = 0
  for (const test of tests) {
    const run = runTest(root, test)
    if (run.status === 0) continue
    failed += 1
    const output = run.output.trimEnd().split('\n').slice(-TAIL).join('\n    ')
    write(`✖ ${test.slice(root.length + 1)} (exit ${run.status})\n    ${output}\n`)
  }
  write(`skills tests: ${tests.length - failed} passed, ${failed} failed\n`)
  return failed ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main(process.argv.slice(2)))
