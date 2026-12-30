"""Tests of cms_sheets: the plan of a year's sheets and elements, on registries of three or four territories.

O=/Volumes/Acer/atlas-historien/outils; $O/py cms_sheets.test.py
"""

import contextlib
import io
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cms_sheets  # noqa: E402


def sheet(i, suzerain=None, number=None, **more):
    """A registry sheet."""
    return {'id': i, 'name': i.title(), 'rank': 'kingdom', 'suzerain': suzerain, 'cmsId': number, **more}


def by_id(*sheets):
    return {s['id']: s for s in sheets}


NAMES = {
    i: {'anglais': i.upper(), 'court': i[:3], 'court_anglais': i[:3].upper()} for i in ('pologne', 'boheme', 'ajtony')
}
BEFORE = by_id(sheet('empire', number=1), sheet('saxe', 'empire', 2), sheet('boheme', 'empire', 3))


# the sheets the base holds in these tests, none with a date
SPAN = {number: (None, None) for number in (1, 2, 3, 42, 77, 500, 4250)}


def result(*lines, trial=False):
    """What cms:batch writes beside a lot: one line an operation, in order."""
    return {'dryRun': trial, 'results': [{'index': k, **line} for k, line in enumerate(lines)]}


def plan(sheets, found=None, renamed=None, base=None, done=None):
    tables = {'found': found or {}, 'renamed': renamed or {}, 'names': NAMES}
    held = {'by_wikidata': {}, 'span': dict(SPAN), **(base or {})}
    return cms_sheets.plan(1000, (sheets, BEFORE), tables, held, done or {'sheets': {}, 'elements': {}})


def refs(ops):
    return [op.get('ref') or f'trash {op["id"]}' for op in ops]


class Plan(unittest.TestCase):
    # happy path
    def test_a_new_territory_gets_its_sheet_and_its_element_and_a_carried_one_gets_nothing(self):
        now = by_id(
            sheet('empire', number=1), sheet('saxe', 'empire', 2), sheet('boheme', 'empire', 3), sheet('pologne')
        )
        found = {'pologne': {'wikidata': 'Q1', 'debut': '966', 'fin': '1025', 'alerte': '', 'fiche_cms': ''}}
        ops, numbers, notes = plan(now, found)
        self.assertEqual(refs(ops), ['t-pologne', 'e-pologne'])
        self.assertEqual(ops[0]['data']['existsFrom'], {'year': 966})
        self.assertEqual(ops[0]['data']['otherNames'], [{'language': 'en', 'form': 'POLOGNE', 'shortForm': 'POL'}])
        self.assertNotIn('match', ops[0])
        self.assertEqual(ops[1]['data']['answersTo'], 'sovereign')
        self.assertEqual(numbers['pologne'], [None, 'Q1'])
        self.assertEqual(numbers['saxe'], [2, None])
        self.assertEqual(notes, [])

    # variants
    def test_a_territory_the_base_already_holds_is_linked_never_created(self):
        now = by_id(sheet('empire', number=1), sheet('pologne'), sheet('ajtony'))
        found = {
            'pologne': {'wikidata': 'Q1', 'fiche_cms': 'n° 42 duché de Pologne (966-1025)'},
            'ajtony': {'wikidata': 'Q9', 'fiche_cms': ''},
        }
        ops, numbers, _ = plan(now, found, base={'by_wikidata': {'Q9': 77}})
        self.assertEqual(refs(ops), ['e-pologne', 'e-ajtony'])
        self.assertEqual([numbers['pologne'][0], numbers['ajtony'][0]], [42, 77])

    def test_a_sheet_without_wikidata_is_created_without_a_search_and_the_dates_of_another_entity_are_left_out(self):
        now = by_id(sheet('ajtony'))
        found = {'ajtony': {'wikidata': '', 'debut': '1948', 'fin': '', 'alerte': 'HORS 1000', 'fiche_cms': ''}}
        ops, _, _ = plan(now, found)
        self.assertIs(ops[0]['match'], False)
        self.assertNotIn('existsFrom', ops[0]['data'])

    def test_a_renamed_territory_changes_sheet_and_whoever_answers_to_it_gets_an_element_too(self):
        now = by_id(sheet('empire', number=1), sheet('saxe', 'empire', 2), sheet('boheme', 'empire', 3))
        renamed = {
            'empire': {'fiche_a_relier_ou_creer': '42', 'wikidata': 'Q12548'},
            'saxe': {'fiche_a_relier_ou_creer': 'garder'},
        }
        ops, numbers, _ = plan(now, renamed=renamed)
        self.assertEqual(refs(ops), ['e-empire', 'e-saxe', 'e-boheme'])
        self.assertEqual(ops[1]['data']['suzerain'], 42)
        self.assertEqual(numbers['empire'], [42, 'Q12548'])
        self.assertEqual(numbers['saxe'][0], 2)

    def test_a_renamed_territory_to_create_takes_its_dates_from_its_own_line(self):
        now = by_id(sheet('empire', number=1), sheet('boheme', 'empire', 3, name='duché de Bohême'))
        renamed = {'boheme': {'fiche_a_relier_ou_creer': 'créer', 'wikidata': 'Q2', 'debut': '870', 'fin': '1198'}}
        ops, _, _ = plan(now, renamed=renamed)
        self.assertEqual(refs(ops), ['t-boheme', 'e-boheme'])
        self.assertEqual(ops[0]['data']['existsTo'], {'year': 1198})
        self.assertEqual(ops[1]['data']['territory'], {'$ref': 't-boheme'})

    def test_a_renamed_territory_whose_new_sheet_is_already_on_the_map_is_not_created_again(self):
        now = by_id(sheet('empire', number=1), sheet('boheme', 'empire', 4250))
        renamed = {'boheme': {'fiche_a_relier_ou_creer': 'créer', 'wikidata': 'Q2'}}
        ops, numbers, _ = plan(now, renamed=renamed)
        self.assertEqual(refs(ops), ['e-boheme'])
        self.assertEqual(numbers['boheme'][0], 4250)

    def test_a_suzerain_change_alone_is_an_element(self):
        now = by_id(sheet('empire', number=1), sheet('saxe', 'empire', 2), sheet('boheme', None, 3))
        ops, _, _ = plan(now)
        self.assertEqual(refs(ops), ['e-boheme'])
        self.assertEqual(ops[0]['data']['answersTo'], 'sovereign')

    def test_a_linked_sheet_that_does_not_cover_the_year_is_said(self):
        now = by_id(sheet('empire', number=1))
        _, _, notes = plan(now, base={'span': {**SPAN, 1: (843, 962)}})
        self.assertEqual(len(notes), 1)
        self.assertIn('n° 1 does not cover 1000', notes[0])

    # a second pass
    def test_a_second_pass_creates_nothing_twice_and_keeps_the_wikidata_id(self):
        now = by_id(sheet('empire', number=1), sheet('ajtony'), sheet('pologne'))
        found = {'ajtony': {'wikidata': '', 'fiche_cms': ''}, 'pologne': {'wikidata': 'Q1', 'fiche_cms': ' '}}
        ops, numbers, _ = plan(now, found)
        written = result(
            {'ref': 't-ajtony', 'status': 'created', 'id': 500},
            {'ref': 't-pologne', 'status': 'created', 'id': 77},
            {'ref': 'e-ajtony', 'status': 'created', 'id': 9},
            {'ref': 'e-pologne', 'status': 'created', 'id': 10},
        )
        done, numbers, refused = cms_sheets.record(
            {'sheets': {}, 'elements': {}}, numbers, {'operations': ops}, written
        )
        self.assertEqual(refused, [])
        self.assertEqual(numbers['ajtony'], [500, None])
        self.assertEqual(done['elements']['ajtony'], {'id': 9, 'key': [500, None], 'ours': True})
        again, numbers, _ = plan(now, found, done=done)
        self.assertEqual(again, [])
        self.assertEqual(numbers['pologne'], [77, 'Q1'])

    def test_an_element_written_towards_a_sheet_since_replaced_goes_to_the_bin(self):
        now = by_id(sheet('empire', number=1), sheet('saxe', 'empire', 2))
        done = {'sheets': {}, 'elements': {'saxe': {'id': 9, 'key': [2, 1], 'ours': True}}}
        ops, _, _ = plan(now, renamed={'empire': {'fiche_a_relier_ou_creer': '42', 'wikidata': ''}}, done=done)
        self.assertEqual(refs(ops), ['e-empire', 'trash 9', 'e-saxe'])

    def test_an_element_someone_else_entered_is_never_put_in_the_bin(self):
        now = by_id(sheet('empire', number=1), sheet('saxe', 'empire', 2))
        done = {'sheets': {}, 'elements': {'saxe': {'id': 9, 'key': [2, 1], 'ours': False}}}
        ops, _, notes = plan(now, renamed={'empire': {'fiche_a_relier_ou_creer': '42', 'wikidata': ''}}, done=done)
        self.assertEqual(refs(ops), ['e-empire'])
        self.assertIn('saxe: the element n° 9, not written by this script', notes[0])

    # errors
    def test_a_sheet_is_never_created_from_a_guess(self):
        now = by_id(sheet('empire', number=1), sheet('pologne'), sheet('moravie'), sheet('saxe', 'empire', 2))
        now.update(by_id(sheet('boheme', 'empire'), sheet('ajtony'), sheet('lusace', 'empire', 99999)))
        found = {'moravie': {'wikidata': '', 'fiche_cms': ''}, 'ajtony': {'wikidata': '', 'fiche_cms': 'voir n° 42'}}
        renamed = {'saxe': {'fiche_a_relier_ou_creer': 'peut-être'}, 'boheme': {'fiche_a_relier_ou_creer': 'garder'}}
        with self.assertRaises(ValueError) as fault:
            plan(now, found, renamed)
        said = str(fault.exception)
        self.assertIn('pologne: new on the map, no line in identifiants.tsv', said)
        self.assertIn('moravie: no line in noms.tsv', said)
        self.assertIn('saxe: renommes.tsv says « peut-être »', said)
        self.assertIn('boheme: renommes.tsv says « garder », but the map carries no number', said)
        self.assertIn('ajtony: identifiants.tsv says « voir n° 42 » under fiche_cms', said)
        self.assertIn('lusace: the base holds no sheet n° 99999', said)

    def test_a_number_written_without_a_space_is_still_a_sheet_to_link(self):
        ops, numbers, _ = plan(by_id(sheet('pologne')), {'pologne': {'wikidata': 'Q1', 'fiche_cms': 'n°42 duché'}})
        self.assertEqual((refs(ops), numbers['pologne'][0]), (['e-pologne'], 42))


class Record(unittest.TestCase):
    LOT = {
        'operations': [
            {'op': 'create', 'collection': 'territories', 'ref': 't-ajtony', 'data': {}},
            {'op': 'trash', 'collection': 'authority-elements', 'id': 9},
            {
                'op': 'create',
                'collection': 'authority-elements',
                'ref': 'e-saxe',
                'data': {'territory': 2, 'suzerain': 42},
            },
            {
                'op': 'create',
                'collection': 'authority-elements',
                'ref': 'e-ajtony',
                'data': {'territory': {'$ref': 't-ajtony'}},
            },
        ]
    }

    def state(self):
        return {'sheets': {}, 'elements': {'saxe': {'id': 9, 'key': [2, 1], 'ours': True}}}, {'ajtony': [None, None]}

    def test_the_result_of_a_trial_is_refused(self):
        with self.assertRaises(ValueError) as fault:
            cms_sheets.record(*self.state(), self.LOT, result(trial=True))
        self.assertIn('trial', str(fault.exception))

    def test_the_result_of_another_lot_is_refused(self):
        with self.assertRaises(ValueError) as fault:
            cms_sheets.record(*self.state(), self.LOT, result({'ref': 't-ajtony', 'status': 'created', 'id': 500}))
        self.assertIn('not the result of this lot', str(fault.exception))

    def test_a_refused_operation_is_named_and_not_recorded(self):
        written = result(
            {'ref': 't-ajtony', 'status': 'created', 'id': 500},
            {'status': 'trashed', 'id': 9},
            {'ref': 'e-saxe', 'status': 'found', 'id': 12},
            {'ref': 'e-ajtony', 'status': 'refused', 'reason': 'database is locked'},
        )
        done, numbers, refused = cms_sheets.record(*self.state(), self.LOT, written)
        self.assertEqual(refused, ['e-ajtony: database is locked'])
        self.assertEqual(done['sheets'], {'ajtony': 500})
        self.assertNotIn('ajtony', done['elements'])
        self.assertEqual(done['elements']['saxe'], {'id': 12, 'key': [2, 42], 'ours': False})
        self.assertEqual(numbers['ajtony'][0], 500)

    def test_an_element_whose_bin_was_refused_keeps_its_line_for_the_next_plan(self):
        written = result(
            {'ref': 't-ajtony', 'status': 'created', 'id': 500},
            {'status': 'refused', 'reason': 'cited by a sheet'},
            {'ref': 'e-saxe', 'status': 'created', 'id': 12},
            {'ref': 'e-ajtony', 'status': 'created', 'id': 13},
        )
        done, _, refused = cms_sheets.record(*self.state(), self.LOT, written)
        self.assertEqual(refused, ['trash n° 9: cited by a sheet'])
        self.assertEqual(done['elements']['saxe']['id'], 9)


class Command(unittest.TestCase):
    def test_a_command_short_of_an_argument_is_a_wrong_call_not_a_crash(self):
        for argv in (['cms_sheets.py'], ['cms_sheets.py', 'plan', '1000'], ['cms_sheets.py', 'numbers', '1000']):
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(cms_sheets.main(argv), 2)


class Numbers(unittest.TestCase):
    def test_the_registry_takes_the_numbers_and_names_the_territories_left_without(self):
        registry = {'territories': [sheet('empire'), sheet('ajtony', wikidata='Q5'), sheet('inconnu')]}
        registry, without = cms_sheets.number_map(registry, {'empire': ['42', 'Q12548'], 'ajtony': [None, None]})
        self.assertEqual(registry['territories'][0]['cmsId'], 42)
        self.assertEqual(registry['territories'][0]['wikidata'], 'Q12548')
        self.assertEqual(registry['territories'][1]['wikidata'], 'Q5')
        self.assertEqual(without, ['ajtony', 'inconnu'])


if __name__ == '__main__':
    unittest.main()
