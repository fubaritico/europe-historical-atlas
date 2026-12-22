#!/usr/bin/env node
/**
 * The skills' structure check (REPO-787, `files/plans/skills-quality/system.md` § 2.1–2.2): every point of Anthropic's
 * « Skill authoring best practices » a script can decide, the frontmatter Claude Code documents, the Agent Skills spec,
 * and every file, skill, `pnpm` script and step a skill's text names (its `SKILL.md` and its `references/`). Prints
 * each finding and exits 1 when there is one.
 *
 * Usage: `node scripts/skills/check.mjs [--json] [--root <repository>]`.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Frontmatter fields Claude Code documents for a skill (https://code.claude.com/docs/en/skills.md, « Frontmatter
 * reference », read on 2026-12-22). Claude Code ignores any other field without saying so.
 */
export const KNOWN_FIELDS = new Set([
  'name',
  'description',
  'when_to_use',
  'argument-hint',
  'arguments',
  'disable-model-invocation',
  'user-invocable',
  'allowed-tools',
  'disallowed-tools',
  'model',
  'effort',
  'context',
  'agent',
  'background',
  'hooks',
  'paths',
  'shell',
  'metadata',
  'license',
  'compatibility',
])

/** Claude Code truncates `description` plus `when_to_use` at this length in the skill listing (same page). */
export const LISTING_LIMIT = 1536

/** Anthropic's limit for a `SKILL.md` body (« Skill authoring best practices », « Core quality »). */
export const SKILL_MAX_LINES = 500

/** A reference file past this many lines opens with a table of contents (same page, « Structure longer reference files »). */
export const REFERENCE_TOC_LINES = 100

/**
 * Commands built into Claude Code (https://code.claude.com/docs/en/commands.md, read on 2026-12-22): a `/name` a skill
 * cites that is one of them is not a missing skill.
 */
export const BUILTIN_COMMANDS = new Set(
  (
    'add-dir advisor agents batch branch btw bug changelog chrome claude-api claude-approvals claude-in-chrome clear ' +
    'code-review color compact config context copy cost debug deep-research diff doctor effort eval-builder exit ' +
    'export fast feedback fewer-permission-prompts fork goal help hooks ide init insights keybindings login logout loop ' +
    'mcp memory model output-style permissions plan plugin plugin-authoring pr-comments recap reload-plugins ' +
    'reload-skills remote-control rename resume review rewind run sandbox schedule security-review ship simplify ' +
    'skill-doctor skills stats status statusline steward stop tasks team-onboarding theme ultraplan ultrareview ' +
    'update-config upgrade usage verify vim voice workflows'
  ).split(' ')
)

/** `pnpm` subcommands that are pnpm's own, not a script of a `package.json`. */
const PNPM_BUILTINS = new Set([
  'install',
  'add',
  'remove',
  'exec',
  'dlx',
  'run',
  'test',
  'why',
  'outdated',
  'update',
  'list',
  'store',
  'audit',
])

/** `pnpm` flags that take a value (`pnpm -C packages/cms seed`); every other flag stands alone (`pnpm -s x`). */
const PNPM_FLAGS_WITH_VALUE = new Set(['-C', '--dir', '-F', '--filter'])

/** Import names that differ from their distribution's name on PyPI. */
const DISTRIBUTION_OF = {
  PIL: 'pillow',
  shapefile: 'pyshp',
  skimage: 'scikit-image',
  yaml: 'pyyaml',
}

/**
 * The historian's own tools a script may load from his disk (`sys.path` under `ARCHIVE`): their one home is the disk
 * (CLAUDE.md, « Knowledge base »), so they are not libraries to list. The scripts that load them are tested on the Mac
 * only. One name a tool, added on purpose.
 */
export const DISK_TOOLS = new Set(['commun'])

/** The pinned version of the Agent Skills reference validator. */
export const SKILLS_REF = 'skills-ref==0.1.1'

/**
 * No package published after this date is resolved by `uv`/`uvx` (a supply-chain freeze: the libraries' own
 * dependencies are not locked by hash). Moved on purpose, with `.claude/skills/requirements.txt`.
 */
export const EXCLUDE_NEWER = '2026-12-22'

/** The script files a skill may carry. */
const SCRIPT_FILE = /\.(py|mjs|sh|ts)$/

/** A test file. */
const TEST_FILE = /\.test\.\w+$/

/**
 * One finding of the check.
 * @typedef {object} Finding
 * @property {string} check - The rule broken, short and stable (`frontmatter`, `broken-reference`…).
 * @property {string} file - The file it is in, relative to the repository.
 * @property {string} message - What is wrong, in one sentence, naming the culprit.
 */

/**
 * A skill as the check reads it.
 * @typedef {object} Skill
 * @property {string} name - Its directory's name.
 * @property {string} dir - Its directory, absolute.
 * @property {string} text - Its `SKILL.md`, whole.
 * @property {Record<string, string>} fields - Its frontmatter, each top-level field and its raw value.
 * @property {string} body - Its `SKILL.md` after the frontmatter.
 * @property {string[]} files - Every file under its directory the check reads (absolute; Python caches and untracked
 *   files left out).
 */

/**
 * One text of a skill the reference checks read: its `SKILL.md` or one of its `references/*.md`.
 * @typedef {object} SkillText
 * @property {string} file - Relative to the repository.
 * @property {string} text - Its content.
 */

/**
 * The result of running the spec validator on one skill.
 * @typedef {object} ValidatorRun
 * @property {number | null} status - Its exit code, null when it could not start.
 * @property {string} output - Its standard output and error, together.
 */

/**
 * Splits a `SKILL.md` into its top-level frontmatter fields and its body. Values are kept raw (a field's value runs to
 * the next top-level field); nested maps such as `metadata` are not parsed.
 * @param {string} text - The whole `SKILL.md`.
 * @returns {{ fields: Record<string, string>, body: string }} The fields and the body.
 */
export function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text)
  if (!match) return { fields: {}, body: text }
  /** @type {Record<string, string>} */
  const fields = {}
  let current = null
  for (const line of (match[1] ?? '').split('\n')) {
    const top = /^([A-Za-z_][\w-]*):\s?(.*)$/.exec(line)
    if (top) {
      current = top[1] ?? ''
      fields[current] = top[2] ?? ''
    } else if (current) {
      fields[current] += `\n${line}`
    }
  }
  return { fields, body: text.slice(match[0].length) }
}

/**
 * Removes one level of YAML quoting from a scalar value.
 * @param {string} value - The raw value.
 * @returns {string} The value without its surrounding quotes, trimmed.
 */
function unquote(value) {
  const v = value.trim()
  return /^(['"]).*\1$/s.test(v) ? v.slice(1, -1) : v
}

/**
 * Lists the files under a directory, recursively, skipping Python's caches and exFAT's `._` doubles.
 * @param {string} dir - The directory.
 * @returns {string[]} Absolute paths, sorted; empty when the directory does not exist.
 */
function filesUnder(dir) {
  if (!existsSync(dir)) return []
  /** @type {string[]} */
  const out = []
  for (const entry of readdirSync(dir).sort()) {
    if (entry === '__pycache__' || entry.startsWith('._')) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) out.push(...filesUnder(path))
    else out.push(path)
  }
  return out
}

/**
 * Lists the skills of a repository: every directory of `.claude/skills/` that holds a `SKILL.md`.
 * @param {string} root - The repository's root.
 * @param {(path: string) => boolean} [keep] - Which files to read (the tracked ones, in `checkAll`); all by default.
 * @returns {Skill[]} The skills, sorted by name.
 */
export function readSkills(root, keep = () => true) {
  const base = join(root, '.claude', 'skills')
  return readdirSync(base)
    .filter((name) => existsSync(join(base, name, 'SKILL.md')))
    .sort()
    .map((name) => {
      const dir = join(base, name)
      const text = readFileSync(join(dir, 'SKILL.md'), 'utf8')
      const { fields, body } = parseFrontmatter(text)
      return { name, dir, text, fields, body, files: filesUnder(dir).filter(keep) }
    })
}

/**
 * The files of a skill under one of its folders.
 * @param {Skill} skill - The skill.
 * @param {string} folder - `scripts` or `references`.
 * @returns {string[]} Absolute paths.
 */
function under(skill, folder) {
  const prefix = join(skill.dir, folder) + sep
  return skill.files.filter((f) => f.startsWith(prefix))
}

/**
 * The scripts of a skill: every script file under its `scripts/`, tests aside.
 * @param {Skill} skill - The skill.
 * @returns {string[]} Absolute paths.
 */
export function scriptsOf(skill) {
  return under(skill, 'scripts').filter((f) => SCRIPT_FILE.test(f) && !TEST_FILE.test(f))
}

/**
 * The texts of a skill that name files, skills, scripts and steps: its `SKILL.md`, then its references.
 * @param {Skill} skill - The skill.
 * @param {string} root - The repository's root.
 * @returns {SkillText[]} Each text with its file.
 */
export function textsOf(skill, root) {
  return [
    { file: relative(root, join(skill.dir, 'SKILL.md')), text: skill.text },
    ...under(skill, 'references')
      .filter((f) => f.endsWith('.md'))
      .map((f) => ({ file: relative(root, f), text: readFileSync(f, 'utf8') })),
  ]
}

/**
 * Checks a skill's frontmatter: present, its fields known to Claude Code, its name its directory's, a description,
 * and the listing text under Claude Code's limit.
 * @param {Skill} skill - The skill.
 * @param {string} file - Its `SKILL.md`, relative to the repository.
 * @returns {Finding[]} The findings.
 */
export function checkFrontmatter(skill, file) {
  /** @type {Finding[]} */
  const out = []
  const say = (message) => out.push({ check: 'frontmatter', file, message })
  if (!skill.text.startsWith('---\n')) {
    say('no frontmatter: the skill loads with no fields set')
    return out
  }
  for (const field of Object.keys(skill.fields)) {
    if (!KNOWN_FIELDS.has(field))
      say(`field « ${field} » is not one Claude Code knows: it is ignored without a word`)
  }
  const name = skill.fields.name === undefined ? undefined : unquote(skill.fields.name)
  if (name !== undefined && name !== skill.name)
    say(`name « ${name} » differs from its directory « ${skill.name} »`)
  const description = unquote(skill.fields.description ?? '')
  if (!description) say('no description: Claude cannot know when to use it')
  const listing = description.length + unquote(skill.fields.when_to_use ?? '').length
  if (listing > LISTING_LIMIT) {
    say(
      `description + when_to_use is ${listing} characters, cut at ${LISTING_LIMIT} in the listing`
    )
  }
  return out
}

/**
 * Checks a skill's size and its references: `SKILL.md` under 500 lines, a long reference file with a table of
 * contents, references one level deep.
 * @param {Skill} skill - The skill.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkShape(skill, root) {
  /** @type {Finding[]} */
  const out = []
  const file = relative(root, join(skill.dir, 'SKILL.md'))
  const lines = skill.text.split('\n').length
  if (lines > SKILL_MAX_LINES)
    out.push({ check: 'size', file, message: `${lines} lines, over ${SKILL_MAX_LINES}` })
  for (const ref of under(skill, 'references').filter((f) => f.endsWith('.md'))) {
    const text = readFileSync(ref, 'utf8')
    const rel = relative(root, ref)
    const head = text.split('\n').slice(0, 30).join('\n')
    if (
      text.split('\n').length > REFERENCE_TOC_LINES &&
      !/^#+\s*(contents|table of contents|sommaire)\b/im.test(head)
    ) {
      out.push({
        check: 'toc',
        file: rel,
        message: `over ${REFERENCE_TOC_LINES} lines without a « Contents » section at its top`,
      })
    }
    for (const m of text.matchAll(/\]\((?!https?:)([^)#\s]+\.md)/g)) {
      const target = join(dirname(ref), m[1] ?? '')
      if (!target.startsWith(join(skill.dir, 'references')) || !skill.files.includes(target))
        continue
      out.push({
        check: 'depth',
        file: rel,
        message: `links another reference (${m[1]}): references stay one level deep from SKILL.md`,
      })
    }
  }
  return out
}

/**
 * Whether a file counts as there for the CI as well as here: under `.claude/skills/`, tracked by git or declared local
 * by `.gitignore` (a journal kept on the Mac on purpose, absent from the CI); elsewhere, present.
 * @typedef {(path: string) => boolean} Present
 */

/**
 * Where a path a skill names can live: the skill's own folder, the repository's root, `.claude/skills/`.
 * @param {string} path - The path as written.
 * @param {Skill} skill - The skill that names it.
 * @param {string} root - The repository's root.
 * @param {Present} present - Whether a candidate counts as there.
 * @returns {string | undefined} The file it names, or undefined.
 */
function resolveNamed(path, skill, root, present) {
  const candidates = [
    join(skill.dir, path),
    join(root, path),
    join(root, '.claude', 'skills', path),
    join(skill.dir, 'scripts', path),
  ]
  return candidates.find((c) => present(c))
}

/**
 * Checks every file a skill's texts name — its scripts and references, another skill's — exists, and that a file of
 * another skill is named with its skill's folder.
 * @param {Skill} skill - The skill.
 * @param {Skill[]} skills - Every skill, to find a file named without its folder.
 * @param {string} root - The repository's root.
 * @param {Present} [present] - Whether a file counts as there; present on the disk by default.
 * @returns {Finding[]} The findings.
 */
export function checkNamedFiles(skill, skills, root, present = existsSync) {
  /** @type {Finding[]} */
  const out = []
  for (const { file, text } of textsOf(skill, root)) {
    const named = new Set()
    for (const m of text.matchAll(
      /(?<![\w/.-])((?:\.\.\/|\.claude\/skills\/)?(?:[\w-]+\/)*(?:scripts|references)\/[\w.-]+\.(?:py|mjs|sh|ts|md|json))\b/g
    )) {
      named.add(m[1] ?? '')
    }
    for (const path of [...named].sort()) {
      if (resolveNamed(path, skill, root, present)) continue
      const bare = basename(path)
      const kind = path.includes('references/') ? 'references' : 'scripts'
      const owner = skills.find((s) => s !== skill && present(join(s.dir, kind, bare)))
      out.push({
        check: 'broken-reference',
        file,
        message: owner
          ? `names « ${path} », which is « .claude/skills/${owner.name}/${kind}/${bare} »: write its skill's folder`
          : `names « ${path} », which does not exist`,
      })
    }
  }
  return out
}

/**
 * Checks every `/name` a skill's texts cite is a skill of the repository or a command of Claude Code.
 * @param {Skill} skill - The skill.
 * @param {Set<string>} names - The repository's skills.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkSkillCalls(skill, names, root) {
  return textsOf(skill, root).flatMap(({ file, text }) =>
    [...new Set([...text.matchAll(/`\/([a-z][a-z0-9-]*)(?=[`\s])/g)].map((m) => m[1] ?? ''))]
      .sort()
      .filter((n) => !names.has(n) && !BUILTIN_COMMANDS.has(n))
      .map((n) => ({
        check: 'unknown-skill',
        file,
        message: `cites « /${n} », which is neither a skill of the repository nor a command of Claude Code`,
      }))
  )
}

/**
 * Reads every script name of every `package.json` of the repository (the root and `packages/*`).
 * @param {string} root - The repository's root.
 * @returns {Set<string>} The script names.
 */
export function readPnpmScripts(root) {
  const files = [join(root, 'package.json')]
  const packages = join(root, 'packages')
  if (existsSync(packages))
    for (const p of readdirSync(packages)) files.push(join(packages, p, 'package.json'))
  const out = new Set()
  for (const f of files.filter((x) => existsSync(x))) {
    for (const name of Object.keys(JSON.parse(readFileSync(f, 'utf8')).scripts ?? {})) out.add(name)
  }
  return out
}

/**
 * The script a `pnpm` command line runs: its first word that is neither a flag nor a flag's value.
 * @param {string} line - What follows `pnpm `, up to the closing backtick.
 * @returns {string | undefined} The script or subcommand, or undefined when there is none.
 */
export function pnpmScriptOf(line) {
  const words = line.trim().split(/\s+/)
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i] ?? ''
    if (!word.startsWith('-')) return /^[a-z][\w:-]*$/.test(word) ? word : undefined
    if (PNPM_FLAGS_WITH_VALUE.has(word)) i += 1
  }
  return undefined
}

/**
 * Checks every `pnpm <script>` a skill's texts name is a script of a `package.json`.
 * @param {Skill} skill - The skill.
 * @param {Set<string>} scripts - The repository's `pnpm` scripts.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkPnpmScripts(skill, scripts, root) {
  return textsOf(skill, root).flatMap(({ file, text }) =>
    [
      ...new Set(
        [...text.matchAll(/`pnpm ([^`\n]+)`/g)].map((m) => pnpmScriptOf(m[1] ?? '')).filter(Boolean)
      ),
    ]
      .sort()
      .filter((n) => !scripts.has(n) && !PNPM_BUILTINS.has(n))
      .map((n) => ({
        check: 'unknown-pnpm-script',
        file,
        message: `names « pnpm ${n} », which no package.json defines`,
      }))
  )
}

/**
 * The numbered steps of a skill's checklist (`- [ ] 12.`, `- [ ] 10b.`, `| 9 |`).
 * @param {Skill} skill - The skill.
 * @returns {Set<string>} The step numbers, as written.
 */
export function stepsOf(skill) {
  const out = new Set()
  for (const m of skill.body.matchAll(/^- \[[ x]\] (\d+[a-z]?)\./gm)) out.add(m[1] ?? '')
  for (const m of skill.body.matchAll(/^\| (\d+)\s+\|/gm)) out.add(m[1] ?? '')
  return out
}

/**
 * Checks every « step N » a skill's texts cite of another skill is a step of that skill's checklist.
 * @param {Skill} skill - The skill.
 * @param {Map<string, Skill>} byName - Every skill by name.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkCitedSteps(skill, byName, root) {
  /** @type {Finding[]} */
  const out = []
  for (const { file, text } of textsOf(skill, root)) {
    for (const m of text.matchAll(
      /`\/([a-z][a-z0-9-]*)`[^.\n]{0,40}?\bsteps? (\d+[a-z]?)(?: bis)?(?:\s*[–-]\s*(\d+))?/g
    )) {
      const target = byName.get(m[1] ?? '')
      if (!target || target === skill) continue
      const steps = stepsOf(target)
      if (steps.size === 0) continue
      const cited = m[3] ? [m[2] ?? '', m[3]] : [m[2] ?? '']
      const bis = /\bbis\b/.test(m[0])
      if (cited.some((n) => !steps.has(n) || (bis && !steps.has(`${n}b`)))) {
        out.push({
          check: 'unknown-step',
          file,
          message: `cites « ${m[0].slice(m[0].indexOf('step'))} » of /${m[1]}, whose checklist has no such step`,
        })
      }
    }
  }
  return out
}

/**
 * Escapes a string for a regular expression.
 * @param {string} s - The string.
 * @returns {string} The escaped string.
 */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Checks every script of every skill is named by a skill's text or imported by another script (its own test does not
 * count) — no orphan.
 * @param {Skill[]} skills - Every skill.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkOrphans(skills, root) {
  const texts = skills.flatMap((s) => textsOf(s, root).map((t) => t.text)).join('\n')
  const sources = skills
    .flatMap((s) => scriptsOf(s))
    .map((f) => ({ f, text: readFileSync(f, 'utf8') }))
  /** @type {Finding[]} */
  const out = []
  for (const skill of skills) {
    for (const script of scriptsOf(skill)) {
      const name = basename(script)
      const stem = escapeRegExp(name.replace(/\.\w+$/, ''))
      const named = new RegExp(`(?<![\\w.-])${escapeRegExp(name)}(?![\\w-])`).test(texts)
      // An import, or the file named with its extension (loaded by path, run by another script); a bare quoted word
      // (a dictionary key) is not a use.
      const imported = new RegExp(
        `^\\s*(?:from ${stem} import|import ${stem}\\b)|['"/]${stem}\\.\\w+['"]`,
        'm'
      )
      const used = sources.some((s) => s.f !== script && imported.test(s.text))
      if (!named && !used) {
        out.push({
          check: 'orphan',
          file: relative(root, script),
          message: 'named by no skill and imported by no script',
        })
      }
    }
  }
  return out
}

/**
 * A script's code with its comments and, for Python, its triple-quoted strings blanked — their lines kept, so line
 * numbers still match. A docstring's usage example is documentation, not a path the script opens.
 * @param {string} file - The script's path, for its language.
 * @param {string} source - Its content.
 * @returns {string} The code alone.
 */
export function codeOnly(file, source) {
  const blank = (s) => s.replace(/[^\n]/g, ' ')
  const hashComments = (s) =>
    s.replace(/(^|\s)(#[^\n]*)/g, (_m, lead, comment) => lead + blank(comment))
  if (file.endsWith('.py')) return hashComments(source.replace(/("""|''')[\s\S]*?\1/g, blank))
  if (file.endsWith('.sh')) return hashComments(source)
  return source
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[^:])(\/\/[^\n]*)/g, (_m, lead, comment) => lead + blank(comment))
}

/**
 * Checks no script writes an absolute path of the Mac or of the external disk, nor a Python script builds the CMS's
 * base path itself: paths come from arguments or from `.claude/skills/_lib/places.py`.
 * @param {Skill[]} skills - Every skill.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings, one per script and kind, naming its first such line.
 */
export function checkAbsolutePaths(skills, root) {
  /** @type {Finding[]} */
  const out = []
  const kinds = [
    {
      check: 'absolute-path',
      pattern: /(^|[\s='"`(:,[])(\/Users\/|\/Volumes\/)/,
      fix: 'read it from .claude/skills/_lib/places.py (ARCHIVE, REPO, NODE_BIN)',
    },
    {
      check: 'own-base-path',
      pattern: /packages\/cms\/cms\.db/,
      fix: 'use CMS_DB from .claude/skills/_lib/places.py',
    },
  ]
  for (const script of skills.flatMap((s) => scriptsOf(s))) {
    const lines = codeOnly(script, readFileSync(script, 'utf8')).split('\n')
    // places.py serves the Python scripts; the JavaScript ones keep theirs in one module, lib/system.mjs.
    for (const { check, pattern, fix } of kinds.filter(
      (k) => k.check !== 'own-base-path' || script.endsWith('.py')
    )) {
      const hits = lines.flatMap((l, i) => (pattern.test(l) ? [i + 1] : []))
      if (hits.length) {
        out.push({
          check,
          file: relative(root, script),
          message: `${hits.length} line(s), first at ${hits[0]}: ${fix}`,
        })
      }
    }
  }
  return out
}

/**
 * Classifies module names as Python's standard library or not, with the Python the scripts run under.
 * @param {string[]} modules - Top-level module names.
 * @param {(modules: string[]) => string[]} [stdlib] - Returns those that are standard; injected by the tests.
 * @returns {Set<string>} The standard ones.
 */
function pythonStdlib(modules, stdlib) {
  if (stdlib) return new Set(stdlib(modules))
  const probe =
    'import importlib.util, sys, sysconfig\n' +
    'std = sysconfig.get_paths()["stdlib"]\n' +
    'for m in sys.argv[1:]:\n' +
    '    if m in sys.builtin_module_names: print(m); continue\n' +
    '    try: s = importlib.util.find_spec(m)\n' +
    '    except Exception: continue\n' +
    '    if s and s.origin and (s.origin.startswith(std) and "site-packages" not in s.origin or s.origin in ("built-in", "frozen")): print(m)\n'
  const outText = execFileSync('python3', ['-I', '-c', probe, ...modules], { encoding: 'utf8' })
  return new Set(outText.split('\n').filter(Boolean))
}

/**
 * The top-level modules a Python source imports (`import a, b as c`, `from a.b import x`), prose and SQL left out.
 * @param {string} text - The source.
 * @returns {string[]} The module names, in order, repeated as written.
 */
export function pythonImports(text) {
  const code = codeOnly('x.py', text)
  const fromImports = [...code.matchAll(/^\s*from\s+([A-Za-z_]\w*)(?:\.\w+)*\s+import\b/gm)].map(
    (m) => m[1] ?? ''
  )
  const plainImports = [
    ...code.matchAll(
      /^\s*import\s+([A-Za-z_][\w.]*(?:\s+as\s+\w+)?(?:\s*,\s*[A-Za-z_][\w.]*(?:\s+as\s+\w+)?)*)\s*$/gm
    ),
  ].flatMap((m) => (m[1] ?? '').split(',').map((part) => part.trim().split(/[.\s]/)[0] ?? ''))
  return [...fromImports, ...plainImports].filter(Boolean)
}

/**
 * Checks every third-party module a Python script imports is listed in `.claude/skills/requirements.txt` — each
 * importing file on its own.
 * @param {Skill[]} skills - Every skill.
 * @param {string} root - The repository's root.
 * @param {(modules: string[]) => string[]} [stdlib] - The standard-library classifier; injected by the tests.
 * @returns {Finding[]} The findings.
 */
export function checkRequirements(skills, root, stdlib) {
  const reqFile = join(root, '.claude', 'skills', 'requirements.txt')
  const listed = new Set(
    existsSync(reqFile)
      ? readFileSync(reqFile, 'utf8')
          .split('\n')
          .map((l) =>
            l
              .replace(/#.*/, '')
              .trim()
              .split(/[=<>~! ]/)[0]
              ?.toLowerCase()
          )
          .filter(Boolean)
      : []
  )
  const pyFiles = skills.flatMap((s) => under(s, 'scripts').filter((f) => f.endsWith('.py')))
  const local = new Set(pyFiles.map((f) => basename(f, '.py')))
  const libDir = join(root, '.claude', 'skills', '_lib')
  if (existsSync(libDir)) {
    for (const f of readdirSync(libDir).filter((x) => x.endsWith('.py')))
      local.add(basename(f, '.py'))
  }
  const uses = pyFiles.map((f) => ({
    file: relative(root, f),
    mods: [...new Set(pythonImports(readFileSync(f, 'utf8')))],
  }))
  const foreign = [...new Set(uses.flatMap((u) => u.mods))].filter(
    (m) => !local.has(m) && m !== '__future__'
  )
  const std = pythonStdlib(foreign, stdlib)
  /** @type {Finding[]} */
  const out = []
  for (const { file, mods } of uses) {
    for (const mod of mods
      .filter((m) => foreign.includes(m) && !std.has(m) && !DISK_TOOLS.has(m))
      .sort()) {
      const dist = DISTRIBUTION_OF[mod] ?? mod
      if (!listed.has(dist.toLowerCase())) {
        out.push({
          check: 'requirement',
          file,
          message: `imports « ${mod} » (${dist}), not listed in .claude/skills/requirements.txt`,
        })
      }
    }
  }
  return out
}

/**
 * Brings a text to one form for comparing terms: lower case, typographic apostrophes straight, runs of white space
 * (line breaks included) one space.
 * @param {string} text - The text.
 * @returns {string} Its normal form.
 */
export function normalise(text) {
  return text.toLowerCase().replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ')
}

/**
 * Checks no skill's text uses a retired term (`scripts/skills/retired-terms.json`: the term and the dev's word that
 * replaced it).
 * @param {Skill[]} skills - Every skill.
 * @param {string} root - The repository's root.
 * @returns {Finding[]} The findings.
 */
export function checkRetiredTerms(skills, root) {
  const file = join(root, 'scripts', 'skills', 'retired-terms.json')
  if (!existsSync(file)) return []
  /** @type {{ term: string, use: string }[]} */
  const terms = JSON.parse(readFileSync(file, 'utf8'))
  /** @type {Finding[]} */
  const out = []
  for (const skill of skills) {
    for (const { file: rel, text } of textsOf(skill, root)) {
      const plain = normalise(text)
      for (const { term, use } of terms) {
        if (plain.includes(normalise(term))) {
          out.push({ check: 'retired-term', file: rel, message: `« ${term} »: write « ${use} »` })
        }
      }
    }
  }
  return out
}

/**
 * Runs the Agent Skills reference validator on a skill through `uvx`, its resolution frozen at `EXCLUDE_NEWER`.
 * @param {string} dir - The skill's directory.
 * @returns {ValidatorRun} Its exit code and output.
 */
function runSkillsRef(dir) {
  const run = spawnSync(
    'uvx',
    [
      '--quiet',
      '--exclude-newer',
      EXCLUDE_NEWER,
      '--from',
      SKILLS_REF,
      'agentskills',
      'validate',
      dir,
    ],
    { encoding: 'utf8' }
  )
  return {
    status: run.status,
    output: `${run.stdout ?? ''}${run.stderr ?? ''}${run.error ? String(run.error) : ''}`,
  }
}

/**
 * Runs the Agent Skills reference validator on every skill, keeping its findings but the refusal of fields Claude
 * Code documents. A run that is neither a pass (exit 0) nor a validation report (exit 1, « Validation failed for »)
 * is a finding of its own: a check that could not run never passes.
 * @param {Skill[]} skills - Every skill.
 * @param {string} root - The repository's root.
 * @param {(dir: string) => ValidatorRun} [validate] - Runs the validator on a skill; injected by the tests.
 * @returns {Finding[]} The findings.
 */
export function checkSpec(skills, root, validate = runSkillsRef) {
  /** @type {Finding[]} */
  const out = []
  for (const skill of skills) {
    const file = relative(root, join(skill.dir, 'SKILL.md'))
    const { status, output } = validate(skill.dir)
    if (status === 0) continue
    if (status !== 1 || !output.includes('Validation failed for')) {
      const tail = output.trim().split('\n').slice(-3).join(' / ') || 'no output'
      out.push({
        check: 'spec-not-run',
        file,
        message: `skills-ref could not check it (exit ${status}): ${tail}`,
      })
      continue
    }
    const lines = output.split('\n')
    lines.forEach((line, i) => {
      const m = /^\s+- (.*)$/.exec(line)
      if (!m) return
      const message = m[1] ?? ''
      const unexpected = /^Unexpected fields in frontmatter: ([^.]*)\./.exec(message)
      if (unexpected && (unexpected[1] ?? '').split(', ').every((f) => KNOWN_FIELDS.has(f))) return
      const detail = lines.slice(i + 1, i + 3).filter((l) => l.trim() && !/^\s+- /.test(l))
      out.push({
        check: 'spec',
        file,
        message: [message, ...detail.map((l) => l.trim())].join(' '),
      })
    })
  }
  return out
}

/**
 * The files git tracks under `.claude/skills/`, so that a local file (a journal, a cache) is not checked — the CI only
 * sees the tracked ones.
 * @param {string} root - The repository's root.
 * @returns {Set<string>} Absolute paths. Throws outside a git repository: the check never guesses which files count.
 */
function trackedFiles(root) {
  const out = execFileSync('git', ['-C', root, 'ls-files', '-z', '--', '.claude/skills'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return new Set(
    out
      .split('\0')
      .filter(Boolean)
      .map((f) => join(root, f))
  )
}

/**
 * Whether `.gitignore` declares a file local: such a file is named by a skill on purpose and never reaches the CI.
 * @param {string} root - The repository's root.
 * @param {string} path - The file, absolute.
 * @returns {boolean} True when git ignores it. Throws when git cannot say (exit 128): never guessed.
 */
function ignoredByGit(root, path) {
  const run = spawnSync('git', ['-C', root, 'check-ignore', '-q', '--', path], { encoding: 'utf8' })
  if (run.status === 0) return true
  if (run.status === 1) return false
  throw new Error(
    `git check-ignore could not say whether ${path} is ignored: ${run.stderr || run.error}`
  )
}

/**
 * The external tools of the check, injectable by the tests.
 * @typedef {object} Seams
 * @property {(modules: string[]) => string[]} [stdlib] - Classifies Python modules as standard.
 * @property {(dir: string) => ValidatorRun} [validate] - Runs the spec validator on a skill.
 * @property {(root: string) => Set<string>} [tracked] - The files git tracks.
 * @property {(root: string, path: string) => boolean} [ignored] - Whether `.gitignore` declares a file local.
 */

/**
 * Runs every check on a repository.
 * @param {string} root - The repository's root.
 * @param {Seams} [seams] - The external tools, injected by the tests.
 * @returns {Finding[]} Every finding, grouped by check.
 */
export function checkAll(root, seams = {}) {
  const tracked = (seams.tracked ?? trackedFiles)(root)
  const ignored = seams.ignored ?? ignoredByGit
  const skills = readSkills(root, (f) => tracked.has(f))
  const skillsDir = join(root, '.claude', 'skills') + sep
  /** @type {Present} */
  const present = (f) =>
    f.startsWith(skillsDir) ? tracked.has(f) || ignored(root, f) : existsSync(f)
  const byName = new Map(skills.map((s) => [s.name, s]))
  const names = new Set(byName.keys())
  const pnpm = readPnpmScripts(root)
  const findings = [
    ...skills.flatMap((s) => checkFrontmatter(s, relative(root, join(s.dir, 'SKILL.md')))),
    ...checkSpec(skills, root, seams.validate),
    ...skills.flatMap((s) => checkShape(s, root)),
    ...skills.flatMap((s) => checkNamedFiles(s, skills, root, present)),
    ...skills.flatMap((s) => checkSkillCalls(s, names, root)),
    ...skills.flatMap((s) => checkPnpmScripts(s, pnpm, root)),
    ...skills.flatMap((s) => checkCitedSteps(s, byName, root)),
    ...checkOrphans(skills, root),
    ...checkAbsolutePaths(skills, root),
    ...checkRequirements(skills, root, seams.stdlib),
    ...checkRetiredTerms(skills, root),
  ]
  const order = [...new Set(findings.map((f) => f.check))]
  return findings.sort((a, b) => order.indexOf(a.check) - order.indexOf(b.check))
}

/**
 * Writes the findings, grouped by check, as text.
 * @param {Finding[]} findings - The findings.
 * @returns {string} The report.
 */
export function format(findings) {
  let text = ''
  let last = ''
  for (const f of findings) {
    if (f.check !== last) text += `\n${f.check}\n`
    last = f.check
    text += `  ${f.file}: ${f.message}\n`
  }
  return text + (findings.length ? `\n${findings.length} finding(s)\n` : 'skills: structure OK\n')
}

/**
 * The command line: prints the findings and exits 1 when there is one.
 * @param {string[]} argv - The arguments after the script.
 * @param {(root: string) => Finding[]} [check] - Runs the checks; injected by the tests.
 * @param {(text: string) => void} [write] - Where the report goes; standard output by default.
 * @returns {number} The exit code.
 */
export function main(argv, check = checkAll, write = (t) => process.stdout.write(t)) {
  const at = argv.indexOf('--root')
  const root =
    at >= 0 && argv[at + 1]
      ? argv[at + 1]
      : join(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const findings = check(root)
  write(argv.includes('--json') ? `${JSON.stringify(findings, null, 2)}\n` : format(findings))
  return findings.length ? 1 : 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main(process.argv.slice(2)))
