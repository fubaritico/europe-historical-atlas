import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, it } from 'node:test'

import { commandFor, EXCLUDE_NEWER, listTests, main, PYTHON, testEnv } from './test.mjs'

const roots = []
after(() => {
  for (const r of roots) rmSync(r, { recursive: true, force: true })
})

/** The environment without git's variables: a commit's GIT_DIR would point git at the real repository. */
const noGit = () =>
  Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))

/**
 * A throwaway git repository holding the given files, all tracked.
 * @param {string[]} files - Relative paths.
 * @returns {string} Its root.
 */
function gitRepo(files) {
  const root = mkdtempSync(join(tmpdir(), 'skills-tests-'))
  roots.push(root)
  for (const f of files) {
    mkdirSync(join(root, f, '..'), { recursive: true })
    writeFileSync(join(root, f), '')
  }
  const env = noGit()
  execFileSync('git', ['init', '-q'], { cwd: root, env })
  execFileSync('git', ['add', '.'], { cwd: root, env })
  return root
}

describe('skills test runner', () => {
  describe('happy path', () => {
    it('runs a test under Python 3.9, isolated, frozen, without bytecode, from its own folder', () => {
      const { command, args, cwd } = commandFor('/r', '/r/.claude/skills/a/scripts/x.test.py')
      assert.equal(command, 'uv')
      assert.equal(cwd, '/r/.claude/skills/a/scripts')
      assert.deepEqual(args.slice(-4), ['python', '-I', '-B', 'x.test.py'])
      assert.equal(args[args.indexOf('--python') + 1], PYTHON)
      assert.equal(args[args.indexOf('--exclude-newer') + 1], EXCLUDE_NEWER)
      assert.equal(
        args[args.indexOf('--with-requirements') + 1],
        '/r/.claude/skills/requirements.txt'
      )
    })
  })

  describe('variants', () => {
    it('lists the tracked tests of the skills, nested ones included, and filters them', () => {
      const root = gitRepo([
        '.claude/skills/a/scripts/x.test.py',
        '.claude/skills/_lib/places.test.py',
        '.claude/skills/a/scripts/x.py',
        'other/y.test.py',
      ])
      const saved = { ...process.env }
      for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
      try {
        assert.deepEqual(
          listTests(root).map((f) => f.slice(root.length + 1)),
          ['.claude/skills/_lib/places.test.py', '.claude/skills/a/scripts/x.test.py']
        )
        assert.equal(listTests(root, '_lib').length, 1)
      } finally {
        Object.assign(process.env, saved)
      }
    })
  })

  describe('managed errors', () => {
    it('refuses to pass when no test is found', () => {
      let text = ''
      assert.equal(main(['x'], { root: '/r', list: () => [], write: (t) => (text += t) }), 1)
      assert.match(text, /none found for « x »/)
    })

    it('exits 1 and names a failing test with its output, exits 0 when every test passes', () => {
      let text = ''
      const list = () => ['/r/a.test.py', '/r/b.test.py']
      const run = (_root, test) =>
        test.endsWith('b.test.py')
          ? { status: 1, output: 'AssertionError: 2 != 3' }
          : { status: 0, output: '' }
      assert.equal(main([], { root: '/r', list, run, write: (t) => (text += t) }), 1)
      assert.match(text, /✖ b\.test\.py \(exit 1\)\n {4}AssertionError: 2 != 3/)
      assert.match(text, /1 passed, 1 failed/)
      assert.equal(
        main([], { root: '/r', list, run: () => ({ status: 0, output: '' }), write: () => {} }),
        0
      )
    })
  })

  describe('unmanaged errors', () => {
    it("points a test's disk and base at its sandbox, and drops git's variables", () => {
      const env = testEnv(
        { PATH: '/bin', GIT_DIR: '/repo/.git', ATLAS_HISTORIEN: '/Volumes/Acer/atlas-historien' },
        '/tmp/s'
      )
      assert.equal(env.GIT_DIR, undefined)
      assert.equal(env.ATLAS_HISTORIEN, '/tmp/s/disque')
      assert.equal(env.CMS_DB, '/tmp/s/cms.db')
      assert.equal(env.PATH, '/bin')
    })
  })

  describe('edge cases', () => {
    it('lists nothing in a repository without skills', () => {
      const root = gitRepo(['README.md'])
      const saved = { ...process.env }
      for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
      try {
        assert.deepEqual(listTests(root), [])
      } finally {
        Object.assign(process.env, saved)
      }
    })
  })
})
