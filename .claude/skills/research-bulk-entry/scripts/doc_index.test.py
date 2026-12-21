"""Tests of doc_index.py: the first sentence of a docstring, and the index written for a folder given on the command line.
Run: `outils/py doc_index.test.py`."""
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.argv = [sys.argv[0]]                      # importing doc_index reads argv for the folder: none here
import doc_index as I  # noqa: E402


class FirstSentence(unittest.TestCase):
    def test_it_stops_at_the_first_full_stop(self):
        self.assertEqual(I.first_sentence('Draw a map. Then do more.'), 'Draw a map.')

    def test_a_docstring_on_several_lines_is_one_line(self):
        self.assertEqual(I.first_sentence('Draw\n   a map.\n\nMore.'), 'Draw a map.')

    def test_an_empty_docstring_gives_nothing(self):
        self.assertEqual(I.first_sentence(''), '')

    def test_a_long_sentence_is_cut(self):
        self.assertLessEqual(len(I.first_sentence('word ' * 200 + '.')), 230)


class Index(unittest.TestCase):
    def test_the_index_of_a_given_folder_lists_its_scripts_and_names_its_skill(self):
        tmp = tempfile.mkdtemp()
        folder = os.path.join(tmp, 'my-skill', 'scripts')
        os.makedirs(folder)
        open(os.path.join(folder, 'alpha.py'), 'w').write('"""Do the alpha thing. Details."""\n')
        open(os.path.join(folder, 'alpha.test.py'), 'w').write('"""Tests."""\n')
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'doc_index.py'), folder], check=True, capture_output=True)
        text = open(os.path.join(folder, 'README.md'), encoding='utf-8').read()
        self.assertIn('`my-skill`', text)
        self.assertIn('`alpha.py`', text)
        self.assertIn('Do the alpha thing.', text)


if __name__ == '__main__':
    unittest.main()
