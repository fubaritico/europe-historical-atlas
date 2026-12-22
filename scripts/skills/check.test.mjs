import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, it } from 'node:test'

import {
  BUILTIN_COMMANDS,
  checkAll,
  checkCitedSteps,
  checkFrontmatter,
  checkRequirements,
  checkSpec,
  LISTING_LIMIT,
  main,
  parseFrontmatter,
  pnpmScriptOf,
  readSkills,
  REFERENCE_TOC_LINES,
  SKILL_MAX_LINES,
  stepsOf,
} from './check.mjs'

const roots = []
after(() => {
  for (const r of roots) rmSync(r, { recursive: true, force: true })
})

/**
 * Writes a throwaway repository from a map of relative path → content.
 * @param {Record<string, string>} files - The files.
 * @returns {string} Its root.
 */
function repo(files) {
  const root = mkdtempSync(join(tmpdir(), 'skills-check-'))
  roots.push(root)
  const all = { 'package.json': JSON.stringify({ scripts: { 'cms:batch': 'x' } }), ...files }
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
  return root
}

const skill = (name, body = 'Body.', extra = '') =>
  `---\nname: ${name}\ndescription: Does a thing.\n${extra}---\n\n${body}\n`
const passes = () => ({ status: 0, output: 'Valid skill: x\n' })
const seams = {
  stdlib: (mods) => mods.filter((m) => ['json', 'sys', 'os'].includes(m)),
  validate: passes,
  ignored: () => false,
}
/** Every file of the throwaway repository counts as tracked. */
const run = (root, extra = {}) =>
  checkAll(root, {
    ...seams,
    tracked: () => new Set(readSkills(root).flatMap((s) => s.files)),
    ...extra,
  })
const checks = (root) => run(root).map((f) => f.check)
const quoted = (findings) => findings.map((f) => f.message.match(/«[^»]+»/)?.[0])

describe('skills check', () => {
  describe('happy path', () => {
    it('finds nothing in a clean repository', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill(
          'a',
          'Run `scripts/go.py`, then `/b` and `pnpm cms:batch essai`.'
        ),
        '.claude/skills/a/scripts/go.py': 'import json\n',
        '.claude/skills/b/SKILL.md': skill('b'),
      })
      assert.deepEqual(run(root), [])
    })

    it('prints « structure OK » and exits 0, or the findings and exits 1, as text or JSON', () => {
      let text = ''
      assert.equal(
        main(
          [],
          () => [],
          (t) => (text += t)
        ),
        0
      )
      assert.match(text, /structure OK/)
      text = ''
      const one = [{ check: 'orphan', file: 'x.py', message: 'm' }]
      assert.equal(
        main(
          ['--json'],
          () => one,
          (t) => (text += t)
        ),
        1
      )
      assert.deepEqual(JSON.parse(text), one)
    })
  })

  describe('variants', () => {
    it('names a script of another skill written without its folder, from a SKILL.md or a reference', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', 'Run `scripts/go.py`.'),
        '.claude/skills/a/references/more.md': 'See `scripts/go.py`.',
        '.claude/skills/b/SKILL.md': skill('b', 'Its `scripts/go.py`.'),
        '.claude/skills/b/scripts/go.py': '',
      })
      const found = run(root).filter((f) => f.check === 'broken-reference')
      assert.deepEqual(
        found.map((f) => f.file),
        ['.claude/skills/a/SKILL.md', '.claude/skills/a/references/more.md']
      )
      assert.match(found[0]?.message ?? '', /\.claude\/skills\/b\/scripts\/go\.py/)
    })

    it('accepts a script named with its skill folder', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', 'Run `.claude/skills/b/scripts/go.py`.'),
        '.claude/skills/b/SKILL.md': skill('b', 'Its `scripts/go.py`.'),
        '.claude/skills/b/scripts/go.py': '',
      })
      assert.deepEqual(checks(root), [])
    })

    it('reads a step of another skill, a range and a « bis »', () => {
      const list = skill(
        'l',
        '- [ ] 4. Four.\n- [ ] 16. Sixteen.\n- [ ] 17. Seventeen.\n- [ ] 18. Eighteen.\n- [ ] 10b. Ten b.'
      )
      const root = repo({
        '.claude/skills/l/SKILL.md': list,
        '.claude/skills/c/SKILL.md': skill(
          'c',
          '(`/l`, steps 16–18) and (`/l` step 4 bis) and (`/l`, step 24)'
        ),
      })
      const byName = new Map(readSkills(root).map((s) => [s.name, s]))
      assert.deepEqual([...stepsOf(/** @type {never} */ (byName.get('l')))].sort(), [
        '10b',
        '16',
        '17',
        '18',
        '4',
      ])
      const found = checkCitedSteps(/** @type {never} */ (byName.get('c')), byName, root)
      assert.equal(found.length, 2)
      assert.match(found[0]?.message ?? '', /step 4 bis/)
      assert.match(found[1]?.message ?? '', /step 24/)
    })

    it('knows Claude Code commands from skills', () => {
      assert.ok(BUILTIN_COMMANDS.has('doctor'))
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`/doctor` then `/nowhere`, a URL `/atlas/*`.'),
      })
      assert.deepEqual(quoted(run(root).filter((f) => f.check === 'unknown-skill')), [
        '« /nowhere »',
      ])
    })

    it('reads the script of a pnpm line past its flags', () => {
      assert.equal(pnpmScriptOf('-s nothing'), 'nothing')
      assert.equal(pnpmScriptOf('-s cms:batch essai x.json'), 'cms:batch')
      assert.equal(pnpmScriptOf('-C packages/cms seed'), 'seed')
      assert.equal(pnpmScriptOf('--filter @x/cms export:print'), 'export:print')
      assert.equal(pnpmScriptOf('-s'), undefined)
    })
  })

  describe('managed errors', () => {
    it('refuses a field Claude Code does not know, a wrong name, a missing description, a listing too long', () => {
      const text = '---\nname: other\ncolour: red\n---\nBody\n'
      const found = checkFrontmatter(
        { name: 'a', dir: '/x', text, ...parseFrontmatter(text), files: [] },
        'a/SKILL.md'
      )
      assert.equal(found.length, 3)
      assert.match(found.map((f) => f.message).join('\n'), /colour.*\n.*other.*\n.*no description/s)
      const long = `---\nname: a\ndescription: ${'x'.repeat(LISTING_LIMIT)}\nwhen_to_use: y\n---\n`
      const cut = checkFrontmatter(
        { name: 'a', dir: '/x', text: long, ...parseFrontmatter(long), files: [] },
        'a/SKILL.md'
      )
      assert.match(cut[0]?.message ?? '', /cut at 1536/)
    })

    it('refuses a missing file, an unknown pnpm script, an orphan script, an absolute path, an unlisted library', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill(
          'a',
          'Run `scripts/go.py`, `references/gone.md` and `pnpm -s nothing`.'
        ),
        '.claude/skills/a/scripts/go.py': "import numpy\nROOT = '/Volumes/Acer/x'\n",
        '.claude/skills/a/scripts/lonely.py': '',
      })
      assert.deepEqual(checks(root).sort(), [
        'absolute-path',
        'broken-reference',
        'orphan',
        'requirement',
        'unknown-pnpm-script',
      ])
    })

    it('refuses a SKILL.md too long, a long reference without contents, a reference linking another', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', 'line\n'.repeat(SKILL_MAX_LINES)),
        '.claude/skills/a/references/long.md': `# Long\n\nSee [more](more.md).\n${'x\n'.repeat(REFERENCE_TOC_LINES)}`,
        '.claude/skills/a/references/more.md': '# More\n',
      })
      assert.deepEqual(checks(root).sort(), ['depth', 'size', 'toc'])
    })

    it('refuses an unquoted disk path in a shell script, and a Python script building the base path', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`scripts/go.sh` `scripts/db.py`'),
        '.claude/skills/a/scripts/go.sh':
          '# from /Volumes/Acer, said in a comment\nD=/Volumes/Acer/x\n',
        '.claude/skills/a/scripts/db.py': "DB = ROOT + '/packages/cms/cms.db'\n",
      })
      const found = run(root).sort((x, y) => x.check.localeCompare(y.check))
      assert.deepEqual(
        found.map((f) => [f.check, f.file.split('/').pop()]),
        [
          ['absolute-path', 'go.sh'],
          ['own-base-path', 'db.py'],
        ]
      )
      assert.match(found[0]?.message ?? '', /first at 2/)
    })

    it('refuses a retired term, wrapped over two lines or written with a typographic apostrophe', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', 'Read the relevé de\nl’année.'),
        'scripts/skills/retired-terms.json': JSON.stringify([
          { term: "relevé de l'année", use: 'la liste' },
        ]),
      })
      const found = run(root).filter((f) => f.check === 'retired-term')
      assert.equal(found.length, 1)
      assert.match(found[0]?.message ?? '', /la liste/)
    })
  })

  describe('unmanaged errors', () => {
    it('keeps the spec validator findings but the refusal of fields Claude Code documents', () => {
      const root = repo({ '.claude/skills/a/SKILL.md': skill('a', 'x', 'when_to_use: Often.\n') })
      const skills = readSkills(root)
      const report = (msg) => () => ({
        status: 1,
        output: `Validation failed for x:\n  - ${msg}\n`,
      })
      assert.deepEqual(
        checkSpec(
          skills,
          root,
          report('Unexpected fields in frontmatter: when_to_use. Only [...] are allowed.')
        ),
        []
      )
      assert.equal(
        checkSpec(
          skills,
          root,
          report('Unexpected fields in frontmatter: colour. Only [...] are allowed.')
        ).length,
        1
      )
      const yaml = checkSpec(skills, root, () => ({
        status: 1,
        output:
          'Validation failed for x:\n  - Invalid YAML in frontmatter: While scanning\n  in "<unicode string>", line 5\n',
      }))
      assert.match(yaml[0]?.message ?? '', /Invalid YAML.*line 5/)
    })

    it('says the spec validator could not run — missing, offline or crashed — rather than passing', () => {
      const root = repo({ '.claude/skills/a/SKILL.md': skill('a') })
      const skills = readSkills(root)
      for (const broken of [
        { status: null, output: 'Error: spawnSync uvx ENOENT' },
        { status: 2, output: 'error: Failed to fetch skills-ref' },
        { status: 1, output: 'Traceback (most recent call last):\n  KeyError' },
      ]) {
        const found = checkSpec(skills, root, () => broken)
        assert.equal(found[0]?.check, 'spec-not-run')
      }
    })

    it('throws outside a git repository rather than guessing which files count', () => {
      const root = repo({ '.claude/skills/a/SKILL.md': skill('a') })
      const saved = { ...process.env }
      for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
      try {
        assert.throws(() => checkAll(root, { stdlib: seams.stdlib, validate: seams.validate }))
      } finally {
        Object.assign(process.env, saved)
      }
    })
  })

  describe('edge cases', () => {
    it('reads no frontmatter as one finding, not a crash', () => {
      const found = checkFrontmatter(
        { name: 'a', dir: '/x', text: 'Body\n', fields: {}, body: 'Body\n', files: [] },
        'a/SKILL.md'
      )
      assert.equal(found.length, 1)
    })

    it('reads an import list and ignores the words « from » and « import » in prose and SQL', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`scripts/go.py`'),
        '.claude/skills/a/scripts/go.py':
          '"""Read from the base."""\nimport json, sys, scipy\nQ = """\n  from place_periods pp\n"""\n',
      })
      assert.deepEqual(quoted(checkRequirements(readSkills(root), root, seams.stdlib)), [
        '« scipy »',
      ])
    })

    it("accepts the historian's own tool from his disk but still refuses an unlisted library beside it", () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`scripts/go.py`'),
        '.claude/skills/a/scripts/go.py': `"""Usage:\n    go('/Volumes/Acer/x')\n"""\nimport sys\nsys.path.insert(0, f"{ARCHIVE}/tools")\nimport commun\nimport scipy\n`,
      })
      assert.deepEqual(quoted(run(root)), ['« scipy »'])
    })

    it('finds an orphan whose name is part of another, or that only its own test loads', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`scripts/assembler_plan.py`'),
        '.claude/skills/a/scripts/assembler_plan.py': '',
        '.claude/skills/a/scripts/plan.py': '',
        '.claude/skills/a/scripts/plan.test.py': "load('plan.py')\n",
      })
      assert.deepEqual(
        run(root).map((f) => f.file.split('/').pop()),
        ['plan.py']
      )
    })

    it('counts a script another script imports or names with its extension, not one a dictionary key names', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a', '`scripts/main.py` `scripts/run.mjs`'),
        '.claude/skills/a/scripts/main.py': "import helper\nspec['plan']\n",
        '.claude/skills/a/scripts/run.mjs':
          "// see /Volumes/Acer in a comment\nawait run('loaded.py')\n",
        '.claude/skills/a/scripts/helper.py': '',
        '.claude/skills/a/scripts/loaded.py': '',
        '.claude/skills/a/scripts/plan.py': '',
      })
      assert.deepEqual(
        run(root).map((f) => [f.check, f.file.split('/').pop()]),
        [['orphan', 'plan.py']]
      )
    })

    it('reads the files git tracks, and those only', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a'),
        '.claude/skills/a/scripts/lonely.py': '',
      })
      const env = Object.fromEntries(
        Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))
      )
      execFileSync('git', ['init', '-q'], { cwd: root, env })
      execFileSync('git', ['add', '.claude/skills/a/SKILL.md'], { cwd: root, env })
      const saved = { ...process.env }
      for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
      try {
        assert.deepEqual(checkAll(root, { stdlib: seams.stdlib, validate: passes }), [])
        execFileSync('git', ['add', '.claude/skills/a/scripts/lonely.py'], { cwd: root, env })
        assert.deepEqual(
          checkAll(root, { stdlib: seams.stdlib, validate: passes }).map((f) => f.check),
          ['orphan']
        )
      } finally {
        Object.assign(process.env, saved)
      }
    })

    it('refuses a file a skill names that is on the disk but not tracked, unless .gitignore declares it local', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill(
          'a',
          '`references/journal.md` and `references/draft.md`'
        ),
        '.claude/skills/a/references/draft.md': '# forgotten\n',
      })
      const tracked = new Set([join(root, '.claude/skills/a/SKILL.md')])
      const found = checkAll(root, {
        ...seams,
        tracked: () => tracked,
        ignored: (_r, f) => f.endsWith('journal.md'),
      })
      assert.deepEqual(quoted(found), ['« references/draft.md »'])
    })

    it('does not read an untracked file', () => {
      const root = repo({
        '.claude/skills/a/SKILL.md': skill('a'),
        '.claude/skills/a/scripts/lonely.py': '',
      })
      const tracked = new Set([join(root, '.claude/skills/a/SKILL.md')])
      assert.deepEqual(checkAll(root, { ...seams, tracked: () => tracked }), [])
    })
  })
})
