"""Where the skills' scripts find the repository, the historian's disk and the CMS's base — one place, so that a test
can point a script at a fixture (REPO-787, `files/plans/skills-quality/system.md` § 2.2).

- ``REPO``: the checkout this file is in (``.claude/skills/_lib/`` holds it, three folders under its root) — a
  secondary worktree when the script runs from one.
- ``MAIN_REPO``: the repository's main checkout, even from a secondary worktree (``.claude/worktrees/<name>``): where
  the CMS's base lives, which a worktree does not carry.
- ``ARCHIVE``: the historian's disk, ``/Volumes/Acer/atlas-historien`` — its one home (the dev, 2026-11-23). The
  variable ``ATLAS_HISTORIEN`` names another folder, for the tests' fixtures; nothing checks here that the disk is
  mounted: a script that reads it fails as it did when the path was written in it.
- ``NODE_BIN``: Node 24's binaries, under nvm in the user's home.
- ``CMS_DB``: the CMS's base, ``packages/cms/cms.db`` in the main checkout; ``CMS_DB`` names another, for the tests.

The paths are strings, as the paths they replace were: ``f"{ARCHIVE}/outils/py"`` reads as before. A variable that
moves one of them is said on the standard error once, at import, so that a run on a copy never passes for a run on
the disk (standard output stays the script's own).
"""
import os
import sys

#: The historian's disk, the research's one home (CLAUDE.md, « Knowledge base »).
DISK = '/Volumes/Acer/atlas-historien'

#: The checkout's root: three folders above this file's folder.
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def main_checkout(repo):
    """The main checkout of the repository ``repo`` belongs to.

    :param repo: a checkout's root.
    :returns: ``repo`` itself when its ``.git`` is a folder; for a secondary worktree, whose ``.git`` is a file
        « gitdir: <main>/.git/worktrees/<name> », the folder above that ``.git``. Raises when the file names
        anything else: the base is never looked for in a guessed place.
    """
    marker = os.path.join(repo, '.git')
    if not os.path.isfile(marker):
        return repo
    with open(marker, encoding='utf-8') as handle:
        line = handle.read().strip()
    gitdir = line[len('gitdir:'):].strip() if line.startswith('gitdir:') else ''
    if gitdir:
        gitdir = os.path.join(repo, gitdir)  # git may write it relative to the worktree (worktree.useRelativePaths)
    parts = os.path.normpath(gitdir).split(os.sep)
    if len(parts) < 3 or parts[-2] != 'worktrees' or parts[-3] != '.git':
        raise RuntimeError(f'places: {marker} does not name a worktree of a main checkout ({line!r})')
    return os.sep.join(parts[:-3]) or os.sep


#: The repository's main checkout (where the CMS's base is).
MAIN_REPO = main_checkout(REPO)

#: The historian's disk, or the folder ``ATLAS_HISTORIEN`` names.
ARCHIVE = os.environ.get('ATLAS_HISTORIEN') or DISK

#: The folder of Node 24's binaries (nvm's), which the repository runs under: Claude Code's shell starts under another
#: Node (``rules/known-issues/tooling.md``, « Le dépôt tourne sous Node 24 »).
NODE_BIN = os.path.expanduser('~/.nvm/versions/node/v24.24.0/bin')

#: The CMS's base, or the file ``CMS_DB`` names.
CMS_DB = os.environ.get('CMS_DB') or os.path.join(MAIN_REPO, 'packages', 'cms', 'cms.db')

for _name, _value in (('ATLAS_HISTORIEN', ARCHIVE), ('CMS_DB', CMS_DB)):
    if os.environ.get(_name):
        print(f'[places] {_name} → {_value}', file=sys.stderr)
