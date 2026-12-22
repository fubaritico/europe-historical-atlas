"""Tests of places.py: where the skills' scripts find the repository, the disk and the base. Each case imports it in a
fresh Python, since it reads the environment once, at import."""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
CLEAN = {k: v for k, v in os.environ.items() if k not in ('ATLAS_HISTORIEN', 'CMS_DB') and not k.startswith('GIT_')}
PROBE = (
    'import json, sys; sys.path.insert(0, sys.argv[1]); import places; '
    'print(json.dumps({k: getattr(places, k) for k in ("REPO", "MAIN_REPO", "ARCHIVE", "CMS_DB", "NODE_BIN")}))'
)


def load(env=None, lib=HERE):
    """Import places in a new Python and return its values and its standard error."""
    run = subprocess.run(
        [sys.executable, '-I', '-c', PROBE, lib], env={**CLEAN, **(env or {})}, capture_output=True, text=True, check=False
    )
    if run.returncode:
        raise RuntimeError(run.stderr)
    return json.loads(run.stdout), run.stderr


def copy_lib(into):
    """Copy places.py into <into>/.claude/skills/_lib/ and return that folder."""
    lib = os.path.join(into, '.claude', 'skills', '_lib')
    os.makedirs(lib)
    with open(os.path.join(HERE, 'places.py'), encoding='utf-8') as src, open(os.path.join(lib, 'places.py'), 'w', encoding='utf-8') as dst:
        dst.write(src.read())
    return lib


class HappyPath(unittest.TestCase):
    def test_the_disk_the_repository_and_its_base(self):
        values, err = load()
        self.assertEqual(values['ARCHIVE'], '/Volumes/Acer/atlas-historien')
        self.assertEqual(values['REPO'], REPO)
        self.assertEqual(values['CMS_DB'], os.path.join(values['MAIN_REPO'], 'packages', 'cms', 'cms.db'))
        self.assertTrue(values['NODE_BIN'].endswith('/.nvm/versions/node/v24.24.0/bin'))
        self.assertEqual(err, '')


class Variants(unittest.TestCase):
    def test_a_copy_of_the_disk_and_another_base_are_followed_and_said(self):
        values, err = load({'ATLAS_HISTORIEN': '/tmp/copie', 'CMS_DB': '/tmp/copie/cms.db'})
        self.assertEqual(values['ARCHIVE'], '/tmp/copie')
        self.assertEqual(values['CMS_DB'], '/tmp/copie/cms.db')
        self.assertIn('[places] ATLAS_HISTORIEN → /tmp/copie', err)
        self.assertIn('[places] CMS_DB → /tmp/copie/cms.db', err)

    def test_a_secondary_worktree_reads_the_main_checkouts_base(self):
        with tempfile.TemporaryDirectory() as tmp:
            main = os.path.join(tmp, 'main')
            tree = os.path.join(main, '.claude', 'worktrees', 'coder-2')
            os.makedirs(os.path.join(main, '.git', 'worktrees', 'coder-2'))
            lib = copy_lib(tree)
            with open(os.path.join(tree, '.git'), 'w', encoding='utf-8') as marker:
                marker.write(f'gitdir: {main}/.git/worktrees/coder-2\n')
            values, _ = load(lib=lib)
            self.assertEqual(values['REPO'], tree)
            self.assertEqual(values['MAIN_REPO'], main)
            self.assertEqual(values['CMS_DB'], os.path.join(main, 'packages', 'cms', 'cms.db'))


    def test_a_worktree_written_with_a_relative_gitdir_finds_its_main_checkout(self):
        with tempfile.TemporaryDirectory() as tmp:
            main = os.path.realpath(os.path.join(tmp, 'main'))
            tree = os.path.join(main, '.claude', 'worktrees', 'coder-2')
            os.makedirs(os.path.join(main, '.git', 'worktrees', 'coder-2'))
            lib = copy_lib(tree)
            with open(os.path.join(tree, '.git'), 'w', encoding='utf-8') as marker:
                marker.write('gitdir: ../../../.git/worktrees/coder-2\n')
            values, _ = load(lib=lib)
            self.assertEqual(values['MAIN_REPO'], main)


class ManagedErrors(unittest.TestCase):
    def test_a_git_file_that_names_no_worktree_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            lib = copy_lib(tmp)
            with open(os.path.join(tmp, '.git'), 'w', encoding='utf-8') as marker:
                marker.write('gitdir: /somewhere/else\n')
            with self.assertRaises(RuntimeError) as caught:
                load(lib=lib)
            self.assertIn('does not name a worktree', str(caught.exception))


class UnmanagedErrors(unittest.TestCase):
    def test_an_empty_variable_counts_as_unset(self):
        values, err = load({'ATLAS_HISTORIEN': '', 'CMS_DB': ''})
        self.assertEqual(values['ARCHIVE'], '/Volumes/Acer/atlas-historien')
        self.assertEqual(err, '')


class EdgeCases(unittest.TestCase):
    def test_a_main_checkout_is_its_own_main(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, '.git'))
            values, _ = load(lib=copy_lib(tmp))
            self.assertEqual(values['MAIN_REPO'], values['REPO'])


if __name__ == '__main__':
    unittest.main()
