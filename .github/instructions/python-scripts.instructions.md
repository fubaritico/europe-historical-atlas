---
applyTo: '.claude/skills/**/*.py'
excludeAgent: 'coding-agent'
---

# The Python scripts of the skills

<!-- From `.claude/rules/tests.md` (Python), the scripts' own READMEs and the research tooling's constraints. Changed
     there, changed here in the same commit. -->

- **A script ships with its test**: `<module>.test.py` beside `<module>.py` (never `test_<module>.py`), standard
  `unittest`, run as a script. A new branch or guard needs a test that fails when it is broken on purpose; a test of a
  refusal asserts the error raised. Test names state a fact.
- Google docstrings on every function (test files exempt); the module docstring says how to run it, its inputs and what
  it writes.
- The scripts run isolated (`python3 -I`, through the disk's `outils/py`): only the standard library and the libraries
  kept on the disk (`outils/python/`, pypdf, pillow…); keep to Python 3.8 syntax and library.
- **No script writes in the CMS**: data reaches it through a `pnpm cms:batch` file only. The base is read-only to scripts.
- **No deletion with `rm -rf`, `shutil.rmtree` or the like** in the research archive; only the disk's `outils/vider-tmp`
  empties a folder, and only under `TMP/`.
- Never a silent fallback: a missing file, an unreadable book or an empty answer is said (a message, a non-zero exit),
  never replaced by a plausible default.
- Research judgements (what a quotation supports, a date, a holder) are made by fixed rules on recorded verdicts, never
  re-derived from memory; a rule that loosens what counts as evidence is a finding to raise, whatever the diff's size.
