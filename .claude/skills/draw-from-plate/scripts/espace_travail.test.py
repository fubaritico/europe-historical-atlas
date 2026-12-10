"""Tests of espace_travail.Workspace in a temporary folder only: python3 -I espace_travail.test.py (standard library)."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import espace_travail as E  # noqa: E402


def touch(path, text='x'):
    """Write a small file."""
    with open(path, 'w') as f:
        f.write(text)


class Finish(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.ws = E.Workspace(os.path.join(self.tmp, 'run'))

    def test_intermediates_go_and_deliverables_stay(self):
        touch(self.ws.work('masque.png'))
        touch(self.ws.work('sous/dossier/essai.json'))
        touch(self.ws.deliver('plan.json'), '{"a": 1}')
        out = self.ws.finish(ok=True)
        self.assertEqual(out['kept'], ['plan.json'])
        self.assertEqual(sorted(out['removed']), ['.travail/masque.png', '.travail/sous/dossier/essai.json'])
        self.assertFalse(os.path.exists(os.path.join(self.ws.root, E.WORK)))
        self.assertTrue(os.path.isfile(os.path.join(self.ws.root, 'plan.json')))

    def test_the_macos_twin_of_an_intermediate_goes_too(self):
        touch(self.ws.work('masque.png'))
        touch(os.path.join(self.ws.work_dir, '._masque.png'))
        self.ws.finish(ok=True)
        self.assertFalse(os.path.exists(self.ws.work_dir))

    def test_a_file_nothing_registered_is_left_and_said(self):
        touch(self.ws.work('connu.png'))
        touch(os.path.join(self.ws.work_dir, 'inconnu.txt'))
        out = self.ws.finish(ok=True)
        self.assertEqual(out['left'], ['.travail/inconnu.txt'])
        self.assertTrue(os.path.isfile(os.path.join(self.ws.work_dir, 'inconnu.txt')))
        self.assertFalse(os.path.exists(os.path.join(self.ws.work_dir, 'connu.png')))

    def test_on_failure_nothing_is_deleted(self):
        touch(self.ws.work('masque.png'))
        out = self.ws.finish(ok=False)
        self.assertEqual(out['left'], ['.travail/masque.png'])
        self.assertTrue(os.path.isfile(os.path.join(self.ws.work_dir, 'masque.png')))

    def test_the_manifest_lists_what_stays_with_its_hash_and_what_went(self):
        touch(self.ws.work('a.png'))
        touch(self.ws.deliver('plan.json'), 'abc')
        self.ws.finish(ok=True)
        m = json.load(open(os.path.join(self.ws.root, E.MANIFEST)))
        self.assertEqual(m['kept'][0]['file'], 'plan.json')
        self.assertEqual(m['kept'][0]['sha256'], 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
        self.assertEqual(m['removed'], ['.travail/a.png'])

    def test_a_file_of_the_root_that_nothing_registered_is_never_touched(self):
        touch(os.path.join(self.ws.root, 'autre-chose.txt'))
        touch(self.ws.work('a.png'))
        self.ws.finish(ok=True)
        self.assertTrue(os.path.isfile(os.path.join(self.ws.root, 'autre-chose.txt')))


class Names(unittest.TestCase):
    def setUp(self):
        self.ws = E.Workspace(os.path.join(tempfile.mkdtemp(), 'run'))

    def test_parent_and_absolute_names_are_refused(self):
        for bad in ('../x.png', 'a/../../x.png', '/etc/passwd', ''):
            with self.assertRaises(E.WorkspaceError):
                self.ws.work(bad)
            with self.assertRaises(E.WorkspaceError):
                self.ws.deliver(bad)

    def test_a_registered_path_that_was_moved_outside_by_a_symlink_is_not_deleted(self):
        outside = os.path.join(os.path.dirname(self.ws.root), 'dehors.txt')
        touch(outside)
        link = self.ws.work('lien.txt')
        os.symlink(outside, link)
        with self.assertRaises(E.WorkspaceError):
            self.ws.finish(ok=True)
        self.assertTrue(os.path.isfile(outside))


if __name__ == '__main__':
    unittest.main()
