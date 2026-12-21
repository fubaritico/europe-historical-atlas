"""Tests of peuples_md: a register written in a temporary folder, its view read back.

  O=/Volumes/Acer/atlas-historien/outils; $O/py peuples_md.test.py
"""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import peuples_md  # noqa: E402

HEAD = '\t'.join(peuples_md.COLS)


class PeuplesMd(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.dir, '500'))
        peuples_md.ROOT = self.dir

    def write(self, rows):
        with open(os.path.join(self.dir, '500', 'peuples.tsv'), 'w', encoding='utf-8') as f:
            f.write(HEAD + '\n' + '\n'.join('\t'.join(r) for r in rows) + '\n')

    def view(self):
        peuples_md.main(['peuples_md.py', '500'])
        return open(os.path.join(self.dir, '500', 'peuples.md'), encoding='utf-8').read()

    def test_a_read_people_says_its_king_and_capital(self):
        self.write([['Gépides', 'Q201706', 'royaume des Gépides', 'Q2784785', 'Pannonie seconde', 'oui', 'Thrasaric', '',
                     'Sirmium', '', '', '', 'Mirković p. 106', 'Freeman (après 504)', 'f5']])
        text = self.view()
        self.assertIn('**Roi en 500** : Thrasaric.', text)
        self.assertIn('**Capitale** : Sirmium.', text)
        self.assertIn('## Danube, Nord et Orient', text)

    def test_an_empty_cell_says_to_read_never_a_blank(self):
        self.write([['Vascons', '', '', '', 'Pyrénées', '', '', '', '', '', '', '', '', '', 'a5']])
        text = self.view()
        self.assertIn('**Roi en 500** : à lire.', text)
        self.assertIn('**Capitale** : à lire.', text)
        self.assertIn('1 avec un roi ou une capitale encore à lire', text)
        self.assertIn('## Occident', text)

    def test_a_missing_column_stops_the_view(self):
        with open(os.path.join(self.dir, '500', 'peuples.tsv'), 'w', encoding='utf-8') as f:
            f.write('people\tsession\nGépides\tf5\n')
        with self.assertRaises(SystemExit):
            self.view()


if __name__ == '__main__':
    unittest.main()
