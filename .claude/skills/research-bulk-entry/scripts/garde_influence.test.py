"""Tests of garde_influence on a small in-memory base — the Porto case: a deduction copied from a city whose own sheet is wrong:
  O=/Volumes/Acer/atlas-historien/outils; $O/py garde_influence.test.py"""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import garde_influence as G  # noqa: E402

WHERE = 'source requise — appartenance incertaine, zone d’influence de Porto, 38.7 km (Matosinhos à 46 km) : II parte, cap. XXIII'


def base(link_source=True, sovereign_above=True):
    """A base: a bishopric title 20 (Porto, right) under a kingdom 40, and title 10 (Urgell) — Porto's wrong sheet (1400) points at 10."""
    db = sqlite3.connect(':memory:')
    db.executescript('''
        create table territories (id integer primary key, name text, wikidata text, deleted_at text);
        create table titles (id integer primary key, territory_id integer, sovereign integer default 0, deleted_at text);
        create table places (id integer primary key, name text);
        create table place_periods (id integer primary key, place_id integer, date_start_year integer, holder_name text, holder_qid text,
                                    holder_title_id integer, deleted_at text);
        create table hierarchy_links (id integer primary key, vassal_id integer, suzerain_id integer, nature text default 'effective',
                                      date_start_year integer, date_end_year integer, deleted_at text);
        create table hierarchy_links_lines (_parent_id integer, source_id integer);
        insert into territories values (1, 'évêché d''Urgell', 'Q877736', null), (2, 'évêché de Porto', 'Q672839', null), (4, 'royaume de Portugal', 'Q45670', null);
        insert into titles values (10, 1, 0, null), (20, 2, 0, null), (40, 4, 1, null);
        insert into places values (100, 'Porto'), (101, 'Coimbra');
    ''')
    if sovereign_above:
        db.execute('insert into hierarchy_links values (1, 20, 40, \'effective\', 1100, null, null)')
        if link_source:
            db.execute('insert into hierarchy_links_lines values (1, 7468)')
    return db


def fiche(place_id, title, qid, name='Porto'):
    """The model sheet of the base."""
    return 'insert into place_periods values (%d, %d, 1400, \'x\', \'%s\', %d, null)' % (place_id, place_id, qid, title)


def deduced(where=WHERE, place=500, year=1400):
    """A deduced sheet: a village whose holder is copied by influence."""
    return {'op': 'create', 'collection': 'place-periods', 'ref': 's',
            'data': {'holderName': 'évêché de Porto', 'holderQid': 'Q672839', 'holderTitle': 20, 'place': place,
                     'date': {'start': {'year': year}}, 'testimonies': [{'source': 1, 'subject': 'holder', 'where': where}]}}


class Reading(unittest.TestCase):
    def test_the_model_is_the_place_after_zone_d_influence_de(self):
        self.assertEqual(G.model_of(WHERE), 'Porto')
        self.assertEqual(G.model_of('source requise, zone d\'influence de Santiago do Cacém, 12 km : p. 1'), 'Santiago do Cacém')

    def test_a_testimony_that_is_no_deduction_has_no_model(self):
        self.assertIsNone(G.model_of('II parte, cap. XXIII, p. 215'))
        self.assertIsNone(G.model_of(None))


class Chain(unittest.TestCase):
    def test_a_chain_to_a_sovereign_with_a_sourced_link_is_verified(self):
        self.assertEqual(G.chain_verified(base(), 20, 1400), (True, ''))

    def test_a_sovereign_alone_is_verified(self):
        self.assertEqual(G.chain_verified(base(), 40, 1400), (True, ''))

    def test_a_link_with_no_source_is_not_verified(self):
        ok, why = G.chain_verified(base(link_source=False), 20, 1400)
        self.assertFalse(ok)
        self.assertIn('aucune source', why)

    def test_a_chain_that_stops_before_a_sovereign_is_not_verified(self):
        ok, why = G.chain_verified(base(sovereign_above=False), 20, 1400)
        self.assertFalse(ok)
        self.assertIn('sans suzerain', why)

    def test_a_cycle_is_refused(self):
        db = base()
        db.execute("insert into hierarchy_links values (2, 40, 20, 'effective', 1100, null, null)")
        db.execute('insert into hierarchy_links_lines values (2, 7468)')
        db.execute('update titles set sovereign = 0 where id = 40')
        ok, why = G.chain_verified(db, 20, 1400)
        self.assertFalse(ok)
        self.assertIn('en rond', why)


class Deductions(unittest.TestCase):
    def test_a_deduction_from_a_sound_model_is_accepted(self):
        db = base()
        db.execute(fiche(100, 20, 'Q672839'))
        res = G.check_ops([deduced()], db)
        self.assertEqual((res['violations'], res['accepted']), ([], 1))

    def test_the_porto_case_a_deduction_from_a_model_with_a_wrong_title_is_refused(self):
        db = base()
        db.execute(fiche(100, 10, 'Q672839'))                 # Porto's sheet says Porto's QID but points at Urgell's title
        res = G.check_ops([deduced()], db)
        self.assertEqual(len(res['violations']), 1)
        self.assertIn('erreur de titre', res['violations'][0]['reason'])
        self.assertEqual(res['violations'][0]['model'], 'Porto')

    def test_a_deduction_from_a_model_whose_chain_is_unsourced_is_refused(self):
        db = base(link_source=False)
        db.execute(fiche(100, 20, 'Q672839'))
        self.assertIn('aucune source', G.check_ops([deduced()], db)['violations'][0]['reason'])

    def test_a_deduction_whose_model_is_nowhere_is_refused(self):
        res = G.check_ops([deduced()], base())
        self.assertIn('introuvable', res['violations'][0]['reason'])

    def test_a_model_created_in_the_same_file_cannot_have_its_chain_verified(self):
        model = {'op': 'create', 'collection': 'place-periods', 'ref': 'm',
                 'data': {'holderTitle': {'$ref': 'title-new'}, 'holderQid': 'Q672839', 'place': {'$ref': 'p-porto'}, 'date': {'start': {'year': 1400}}}}
        ops = [{'op': 'create', 'collection': 'places', 'ref': 'p-porto', 'data': {'name': 'Porto'}},
               {'op': 'create', 'collection': 'territories', 'ref': 't-porto', 'data': {'name': 'évêché de Porto', 'wikidata': 'Q672839'}},
               {'op': 'create', 'collection': 'titles', 'ref': 'title-new', 'data': {'territory': {'$ref': 't-porto'}}}, model, deduced()]
        reason = G.check_ops(ops, base())['violations'][0]['reason']
        self.assertIn('créé dans ce même fichier', reason)

    def test_a_sheet_that_is_no_deduction_is_not_counted(self):
        res = G.check_ops([deduced(where='II parte, cap. XXIII')], base())
        self.assertEqual((res['violations'], res['deductions']), ([], 0))

    def test_the_model_of_another_year_is_not_the_model(self):
        db = base()
        db.execute(fiche(100, 20, 'Q672839'))
        self.assertIn('introuvable', G.check_ops([deduced(year=1300)], db)['violations'][0]['reason'])


if __name__ == '__main__':
    unittest.main()
