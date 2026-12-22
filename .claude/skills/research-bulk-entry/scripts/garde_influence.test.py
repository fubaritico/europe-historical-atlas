"""Tests of garde_influence on a small in-memory base, on the « sous l'autorité de » elements (REPO-783) — the Porto case: a deduction
copied from a city whose own sheet is wrong:
  O=/Volumes/Acer/atlas-historien/outils; $O/py garde_influence.test.py"""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import garde_influence as G  # noqa: E402

WHERE = 'source requise — appartenance incertaine, zone d’influence de Porto, 38.7 km (Matosinhos à 46 km) : II parte, cap. XXIII'


def base(link_source=True, sovereign_above=True):
    """A base: the bishopric of Porto (2) under the kingdom of Portugal (4), sovereign, and the bishopric of Urgell (1) —
    Porto's wrong sheet (1400) is put under 1."""
    db = sqlite3.connect(':memory:')
    db.executescript('''
        create table territories (id integer primary key, name text, wikidata text, deleted_at text);
        create table places (id integer primary key, name text);
        create table place_periods (id integer primary key, place_id integer, date_start_year integer, holder_name text, holder_qid text,
                                    under_authority_of_id integer, deleted_at text);
        create table authority_elements (id integer primary key, territory_id int, answers_to text, suzerain_id int, nature text,
          date_start_year numeric, date_end_year numeric, created_at text, updated_at text, deleted_at text);
        create table authority_elements_lines (_parent_id int, source_id int, quotation text);
        create table authority_elements_persons (_parent_id int, person_id int);
        insert into territories values (1, 'évêché d''Urgell', 'Q877736', null), (2, 'évêché de Porto', 'Q672839', null), (4, 'royaume de Portugal', 'Q45670', null);
        insert into authority_elements values (4, 4, 'sovereign', null, 'effective', 1139, null, '', '', null);
        insert into places values (100, 'Porto'), (101, 'Coimbra');
    ''')
    if sovereign_above:
        db.execute("insert into authority_elements values (2, 2, 'suzerain', 4, 'effective', 1100, null, '', '', null)")
        if link_source:
            db.execute("insert into authority_elements_lines values (2, 7468, 'q')")
    return db


def fiche(place_id, territory, qid, name='Porto'):
    """The model sheet of the base, under a territory."""
    return 'insert into place_periods values (%d, %d, 1400, \'x\', \'%s\', %d, null)' % (place_id, place_id, qid, territory)


def deduced(where=WHERE, place=500, year=1400):
    """A deduced sheet: a village whose holder is copied by influence."""
    return {'op': 'create', 'collection': 'place-periods', 'ref': 's',
            'data': {'holderName': 'évêché de Porto', 'holderQid': 'Q672839', 'underAuthorityOf': 2, 'place': place,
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
        self.assertEqual(G.chain_verified(base(), 2, 1400), (True, ''))

    def test_a_sovereign_alone_is_verified(self):
        self.assertEqual(G.chain_verified(base(), 4, 1400), (True, ''))

    def test_a_link_with_no_source_is_not_verified(self):
        ok, why = G.chain_verified(base(link_source=False), 2, 1400)
        self.assertFalse(ok)
        self.assertIn('aucune source', why)

    def test_a_chain_that_stops_before_a_sovereign_is_not_verified(self):
        ok, why = G.chain_verified(base(sovereign_above=False), 2, 1400)
        self.assertFalse(ok)
        self.assertIn('sans suzerain', why)

    def test_a_territory_missing_from_the_base_is_not_verified(self):
        ok, why = G.chain_verified(base(), 99, 1400)
        self.assertFalse(ok)
        self.assertIn('pas dans la base', why)

    def test_a_period_that_says_unknown_ends_the_chain(self):
        db = base()
        db.execute("insert into authority_elements values (9, 2, 'unknown', null, 'effective', 1300, null, '', '', null)")
        ok, why = G.chain_verified(db, 2, 1400)
        self.assertFalse(ok)
        self.assertIn('sans suzerain', why)

    def test_a_base_not_migrated_is_not_verified(self):
        db = base()
        db.execute('drop table authority_elements_lines')
        ok, why = G.chain_verified(db, 2, 1400)
        self.assertFalse(ok)
        self.assertIn('CMS-775', why)

    def test_a_sovereign_needs_no_line_of_its_own(self):
        db = base()
        self.assertEqual(db.execute('select count(*) from authority_elements_lines where _parent_id = 4').fetchone()[0], 0)
        self.assertEqual(G.chain_verified(db, 4, 1400), (True, ''))

    def test_a_cycle_is_refused(self):
        db = base()
        db.execute("update authority_elements set answers_to = 'suzerain', suzerain_id = 2 where id = 4")
        db.execute("insert into authority_elements_lines values (4, 7468, 'q')")
        ok, why = G.chain_verified(db, 2, 1400)
        self.assertFalse(ok)
        self.assertIn('en rond', why)


class Deductions(unittest.TestCase):
    def test_a_deduction_from_a_sound_model_is_accepted(self):
        db = base()
        db.execute(fiche(100, 2, 'Q672839'))
        res = G.check_ops([deduced()], db)
        self.assertEqual((res['violations'], res['accepted']), ([], 1))

    def test_the_porto_case_a_deduction_from_a_model_under_the_wrong_territory_is_refused(self):
        db = base()
        db.execute(fiche(100, 1, 'Q672839'))                 # Porto's sheet says Porto's QID but is under Urgell
        res = G.check_ops([deduced()], db)
        self.assertEqual(len(res['violations']), 1)
        self.assertIn('erreur de territoire', res['violations'][0]['reason'])
        self.assertEqual(res['violations'][0]['model'], 'Porto')

    def test_a_deduction_from_a_model_whose_chain_is_unsourced_is_refused(self):
        db = base(link_source=False)
        db.execute(fiche(100, 2, 'Q672839'))
        self.assertIn('aucune source', G.check_ops([deduced()], db)['violations'][0]['reason'])

    def test_a_deduction_whose_model_is_nowhere_is_refused(self):
        res = G.check_ops([deduced()], base())
        self.assertIn('introuvable', res['violations'][0]['reason'])

    def test_a_model_created_in_the_same_file_cannot_have_its_chain_verified(self):
        model = {'op': 'create', 'collection': 'place-periods', 'ref': 'm',
                 'data': {'underAuthorityOf': {'$ref': 't-porto'}, 'holderQid': 'Q672839', 'place': {'$ref': 'p-porto'}, 'date': {'start': {'year': 1400}}}}
        ops = [{'op': 'create', 'collection': 'places', 'ref': 'p-porto', 'data': {'name': 'Porto'}},
               {'op': 'create', 'collection': 'territories', 'ref': 't-porto', 'data': {'name': 'évêché de Porto', 'wikidata': 'Q672839'}}, model, deduced()]
        reason = G.check_ops(ops, base())['violations'][0]['reason']
        self.assertIn('créé dans ce même fichier', reason)

    def test_a_sheet_that_is_no_deduction_is_not_counted(self):
        res = G.check_ops([deduced(where='II parte, cap. XXIII')], base())
        self.assertEqual((res['violations'], res['deductions']), ([], 0))

    def test_the_model_of_another_year_is_not_the_model(self):
        db = base()
        db.execute(fiche(100, 2, 'Q672839'))
        self.assertIn('introuvable', G.check_ops([deduced(year=1300)], db)['violations'][0]['reason'])


if __name__ == '__main__':
    unittest.main()
