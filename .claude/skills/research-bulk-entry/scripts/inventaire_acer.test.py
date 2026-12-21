"""Tests of inventaire_acer.py: the classes by name, the citation count, the candidates (uncited copies only, counted once)."""
import os
import pathlib
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import inventaire_acer as inv  # noqa: E402


class Classify(unittest.TestCase):
    def test_a_copy_made_during_an_action(self):
        for n in ('1200-dessin.avant-cotes-2026-11-29-2025', '1100.before-claude-2026-11-24', 'SAUVEGARDE-1200-avant-test',
                  '1300-dessin.vierge-2026-12-03', '1000.main-copy-2026-11-09'):
            self.assertEqual(inv.classify(n), 'copie-d-action', n)

    def test_a_pass_of_the_chain(self):
        for n in ('run-2026-12-06-0351', 'nettoyage-2026-12-04-0806', 'atlas-2026-11-29-2025', 'debris-2026-12-02'):
            self.assertEqual(inv.classify(n), 'passage-de-chaine', n)

    def test_plain_names(self):
        self.assertEqual(inv.classify('travail'), 'travail')
        self.assertEqual(inv.classify('ouvrages-doublons'), 'doublon')
        self.assertEqual(inv.classify('mazovie-2026-12-04'), 'date')
        self.assertEqual(inv.classify('hre'), 'autre')
        self.assertEqual(inv.classify('1200-dessin'), 'autre')


class Run(unittest.TestCase):
    def test_a_cited_copy_is_kept_and_an_uncited_one_is_a_candidate_once(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            (root / 'cartes' / '1400' / 'copie.avant-x' / 'inner.avant-y').mkdir(parents=True)
            (root / 'cartes' / '1400' / 'copie.avant-x' / 'inner.avant-y' / 'f.json').write_text('{}' * 10)
            (root / 'cartes' / '1400' / 'ref.avant-z').mkdir(parents=True)
            (root / 'cartes' / '1400' / 'chaine.sh').write_text('REF=/x/cartes/1400/ref.avant-z\n')
            (root / 'cartes' / 'fiche.md').write_text('# cartes')
            self.assertEqual(inv.main(['--root', d, '--depth', '4', '--cite', d]), 0)
            rows = (root / 'INVENTAIRE.tsv').read_text(encoding='utf-8').splitlines()
            by = {r.split('\t')[0]: r.split('\t') for r in rows[1:]}
            self.assertEqual(by['cartes/1400/ref.avant-z'][7], '1')           # cited by chaine.sh
            self.assertEqual(by['cartes/1400/copie.avant-x'][7], '0')
            self.assertEqual(by['cartes'][6], 'True')                         # has its fiche
            md = (root / 'INVENTAIRE.md').read_text(encoding='utf-8')
            cand = md.split('## Candidats')[1].split('## Copies encore')[0]
            self.assertIn('`cartes/1400/copie.avant-x`', cand)
            self.assertNotIn('inner.avant-y', cand)                            # counted once, inside its parent
            self.assertNotIn('ref.avant-z', cand)                              # cited: not a candidate
            self.assertIn('`cartes/1400/ref.avant-z`', md.split('## Copies encore')[1])

    def test_absent_disk(self):
        self.assertEqual(inv.main(['--root', '/nonexistent-acer']), 1)


if __name__ == '__main__':
    unittest.main()
