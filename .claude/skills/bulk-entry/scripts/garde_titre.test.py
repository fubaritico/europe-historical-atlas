"""Tests of garde_titre on a small in-memory base and literal operations — the Porto case is rebuilt as it was written:
  O=/Volumes/Acer/atlas-historien/outils; $O/py garde_titre.test.py"""
import contextlib
import io
import os
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import garde_titre as G  # noqa: E402

PORTO, URGELL = 'Q672839', 'Q877736'


def base():
    """Build a base with two bishoprics, a title for each, and two places."""
    db = sqlite3.connect(':memory:')
    db.executescript('''
        create table territories (id integer primary key, name text, wikidata text, deleted_at text);
        create table titles (id integer primary key, territory_id integer, deleted_at text);
        create table places (id integer primary key, name text);
        create table place_periods (id integer primary key, place_id integer, date_start_year integer, holder_name text, holder_qid text,
                                    holder_title_id integer, deleted_at text);
        insert into territories values (1, 'évêché d''Urgell', 'Q877736', null), (2, 'évêché de Porto', 'Q672839', null), (3, 'sans QID', null, null);
        insert into titles values (10, 1, null), (20, 2, null), (30, 3, null);
        insert into places values (100, 'Porto'), (200, 'Arouca');
    ''')
    return db


def sheet(title, qid=PORTO, name='évêché de Porto', place=100):
    """Build a place-periods operation."""
    return {'op': 'create', 'collection': 'place-periods', 'ref': 'sheet-1',
            'data': {'holderName': name, 'holderQid': qid, 'holderTitle': title, 'place': place, 'date': {'start': {'year': 1400}}}}


class Sheets(unittest.TestCase):
    def test_a_title_of_the_base_on_the_same_land_passes(self):
        res = G.check_ops([sheet(20)], base())
        self.assertEqual((res['violations'], res['checked']), ([], 1))

    def test_a_title_of_the_base_on_another_land_is_refused(self):
        res = G.check_ops([sheet(10)], base())
        self.assertEqual(len(res['violations']), 1)
        self.assertIn(URGELL, res['violations'][0]['reason'])
        self.assertEqual(res['violations'][0]['place'], 'Porto')

    def test_the_porto_case_a_title_the_file_creates_for_urgell_under_the_qid_of_porto(self):
        ops = [{'op': 'create', 'collection': 'territories', 'ref': 't-q877736', 'data': {'name': 'évêché d\'Urgell', 'wikidata': URGELL}},
               {'op': 'create', 'collection': 'titles', 'ref': 'title-x', 'data': {'territory': {'$ref': 't-q877736'}}},
               sheet({'$ref': 'title-x'})]
        res = G.check_ops(ops, base())
        self.assertEqual(len(res['violations']), 1)
        self.assertEqual(res['violations'][0]['titleQid'], URGELL)
        self.assertEqual(res['violations'][0]['holderQid'], PORTO)

    def test_a_title_the_file_creates_for_the_right_land_passes(self):
        ops = [{'op': 'create', 'collection': 'territories', 'ref': 't-porto', 'data': {'name': 'évêché de Porto', 'wikidata': PORTO}},
               {'op': 'create', 'collection': 'titles', 'ref': 'title-p', 'data': {'territory': {'$ref': 't-porto'}}},
               sheet({'$ref': 'title-p'})]
        self.assertEqual(G.check_ops(ops, base())['violations'], [])

    def test_a_reference_no_operation_creates_is_refused(self):
        res = G.check_ops([sheet({'$ref': 'title-nowhere'})], base())
        self.assertIn('n\'est créée par aucune opération', res['violations'][0]['reason'])

    def test_a_title_missing_from_the_base_is_refused(self):
        self.assertIn('n\'est pas dans la base', G.check_ops([sheet(999)], base())['violations'][0]['reason'])

    def test_a_sheet_without_a_qid_or_on_a_territory_without_one_is_unchecked_not_passed(self):
        res = G.check_ops([sheet(20, qid=None), sheet(30)], base())
        self.assertEqual((res['violations'], res['checked'], res['unchecked']), ([], 0, 2))

    def test_two_qids_the_dev_declares_equivalent_pass(self):
        ops = [sheet(10)]
        self.assertEqual(len(G.check_ops(ops, base())['violations']), 1)
        self.assertEqual(G.check_ops(ops, base(), {frozenset((PORTO, URGELL))})['violations'], [])

    def test_a_sheet_without_a_holder_title_is_left_alone(self):
        self.assertEqual(G.check_ops([sheet(None)], base()), {'violations': [], 'checked': 0, 'unchecked': 0})


class Base(unittest.TestCase):
    def fill(self):
        db = base()
        db.executescript('''
            insert into place_periods values (1, 100, 1400, 'évêché de Porto', 'Q672839', 10, null), (2, 200, 1400, 'évêché de Porto', 'Q672839', 20, null),
                                             (3, 200, 1300, 'évêché de Porto', 'Q672839', 10, null), (4, 200, 1400, 'x', 'Q672839', 10, '2026-12-06');
        ''')
        return db

    def test_the_base_check_lists_the_contradicting_live_sheets_only(self):
        res = G.check_base(self.fill())
        self.assertEqual(sorted((v['year'], v['place']) for v in res['violations']), [(1300, 'Arouca'), (1400, 'Porto')])
        self.assertEqual(res['checked'], 1)

    def test_the_base_check_can_be_limited_to_a_year(self):
        res = G.check_base(self.fill(), 1400)
        self.assertEqual([(v['year'], v['place']) for v in res['violations']], [(1400, 'Porto')])


class Command(unittest.TestCase):
    def test_the_exit_code_is_1_when_a_sheet_is_refused_and_0_when_none_is(self):
        import json
        with tempfile.TemporaryDirectory() as tmp:
            dbfile = os.path.join(tmp, 'b.db')
            disk = sqlite3.connect(dbfile)
            base().backup(disk)
            disk.commit()
            disk.close()
            bad, good = os.path.join(tmp, 'bad.json'), os.path.join(tmp, 'good.json')
            json.dump({'operations': [sheet(10)]}, open(bad, 'w'))
            json.dump([sheet(20)], open(good, 'w'))
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(G.run([bad, '--db', dbfile]), 1)
                self.assertEqual(G.run([good, '--db', dbfile]), 0)

    def test_the_equivalents_file_is_read_two_qids_a_line(self):
        with tempfile.NamedTemporaryFile('w', suffix='.tsv', delete=False, encoding='utf-8') as f:
            f.write('Q1\tQ2\tcommentaire\nnot a pair\nQ3\tQ4\n')
        try:
            self.assertEqual(G.load_equivalents(f.name), {frozenset(('Q1', 'Q2')), frozenset(('Q3', 'Q4'))})
        finally:
            os.unlink(f.name)
        self.assertEqual(G.load_equivalents(None), set())


if __name__ == '__main__':
    unittest.main()
