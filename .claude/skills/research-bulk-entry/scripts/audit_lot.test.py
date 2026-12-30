"""Tests of audit_lot.py — literals and a temporary folder only: python3 -I <this file>."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import audit_lot  # noqa: E402

QUOTE = 'held of the king of Aragon'


def report(tmp, top=None, macro='Q173065', ref='Urgell', conflict=False, extra_witness=0, chain_status='sovereign'):
    """Write a source file and a one-district, one-town report; return the report's path."""
    src = os.path.join(tmp, 'src.txt')
    with open(src, 'w', encoding='utf-8') as f:
        f.write('Ermengol was count of Urgell and %s in the year 1100.' % QUOTE)
    w = {'kind': 'scholarly', 'file': src, 'quote': QUOTE}
    district = {'district': 'Urgell', 'holder': 'Ermengol',
                'chain': [{'rank': 'sovereign', 'lord': 'King of Aragon', 'status': chain_status, 'witness': w}]}
    if top:
        district['topTerritoryQid'] = top
    town = {'name': 'Balaguer', 'qid': 'Q1', 'holder': 'Ermengol', 'districtRef': ref, 'holderBasis': 'district',
            'expectedMacroQid': macro, 'witnesses': [w] * extra_witness}
    if conflict:
        town['borderConflict'] = True
    path = os.path.join(tmp, 'r.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump({'lot': 'L', 'districts': [district], 'towns': [town]}, f)
    return path


def checks(path):
    return sorted(e['check'] for e in audit_lot.audit_report(path)['errors'])


class MacroFrame(unittest.TestCase):
    def test_same_territory_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q173065')), [])

    def test_other_territory_without_conflict_is_an_unverified_enclave(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142')), ['unverified_enclave'])

    def test_other_territory_with_conflict_flag_but_one_witness_is_still_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', conflict=True, extra_witness=1)), ['unverified_enclave'])

    def test_other_territory_with_conflict_flag_and_two_witnesses_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', conflict=True, extra_witness=2)), [])

    def test_a_missing_top_territory_is_refused_not_passed(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top=None)), ['missing_top_territory'])

    def test_an_unknown_chain_end_may_lack_a_top_territory(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top=None, chain_status='unknown')), [])

    def test_an_unknown_district_ref_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', ref='Autre')), ['missing_top_territory', 'unknown_district_ref'])

    def test_a_town_without_a_macro_qid_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q173065', macro=None)), ['missing_macro_frame'])


class Witnesses(unittest.TestCase):
    def test_a_quote_absent_from_its_file_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = report(tmp, top='Q173065')
            data = json.load(open(path))
            data['districts'][0]['chain'][0]['witness']['quote'] = 'a sentence the book never wrote'
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), ['quote_mismatch'])


def peoples_report(tmp, peoples=None, limits=None, **extra):
    """Write a source file and a report of a year before feudalism (peoples, limits); return its path and a witness."""
    src = os.path.join(tmp, 'src.txt')
    with open(src, 'w', encoding='utf-8') as f:
        f.write("Budha-gupta's last known date is A.D. 495, but he died probably\nabout A.D. 500.")
    w = {'work': 'Majumdar', 'where': 'p. 31', 'quote': "last known date is A.D. 495", 'file': src, 'date': '495'}
    data = dict({'lot': 'L1', 'peoples': peoples if peoples is not None else [{'people': 'Gupta', 'witnesses': [w]}],
                 'limits': limits if limits is not None else []}, **extra)
    path = os.path.join(tmp, 'r.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f)
    return path, w


class PeoplesAndLimits(unittest.TestCase):
    def test_a_people_whose_quotes_are_in_their_files_passes_and_is_counted(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp)
            res = audit_lot.audit_report(path)
            self.assertEqual((res['status'], res['checkedCount']), ('PASS', 1))

    def test_a_people_quote_absent_from_its_file_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp)
            data = json.load(open(path))
            data['peoples'][0]['witnesses'][0]['quote'] = 'Toramana held Eran in 500'
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), ['quote_mismatch'])

    def test_a_limit_quote_is_checked_in_witnesses_and_in_the_single_witness_form(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp, peoples=[])
            bad = dict(w, quote='the Indus divided the Huns')
            data = json.load(open(path))
            data['limits'] = [{'between': ['A', 'B'], 'feature': 'Indus', 'witnesses': [w], 'status': 'lu'},
                              {'between': ['C', 'D'], 'limit': 'Oxus', 'witness': bad, 'status': 'lu'}]
            json.dump(data, open(path, 'w'))
            res = audit_lot.audit_report(path)
            self.assertEqual([e['check'] for e in res['errors']], ['quote_mismatch'])
            self.assertEqual(res['errors'][0]['place'], 'limite C et D')
            self.assertEqual(res['checkedCount'], 2)

    def test_a_people_without_witness_is_refused_unless_fragile(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp, peoples=[{'people': 'Powys', 'witnesses': []}])
            self.assertIn('people_without_witness', checks(path))
            path, _ = peoples_report(tmp, peoples=[{'people': 'Vascons', 'witnesses': [], 'fragile': True}])
            self.assertNotIn('people_without_witness', checks(path))

    def test_a_limit_without_witness_is_refused_unless_still_to_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp, peoples=[], limits=[{'between': ['A', 'B'], 'feature': 'f', 'status': 'lu'}])
            self.assertIn('limit_without_witness', checks(path))
            path, _ = peoples_report(tmp, peoples=[], limits=[{'between': ['A', 'B'], 'feature': 'f', 'status': 'à lire'}])
            self.assertNotIn('limit_without_witness', checks(path))


class Findings(unittest.TestCase):
    """The findings of the book readers (agents/book-reader.md): the list form, Jordanes' form, Tolbiac's per author."""

    def test_every_form_of_witness_is_checked_and_counted(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp, peoples=[])
            bad = dict(w, quote='the Adogit live in the north')
            data = json.load(open(path))
            data['findings'] = [{'name': 'Gupta', 'quote': 'summary without file', 'witnesses': [w]},
                                {'name': 'Adogit', 'quote': w['quote'], 'file': w['file'], 'otherWitnesses': [bad]},
                                {'question': 'Tolbiac, 496 ou 506 ?', 'wood': {'position': 'c. 506', 'witnesses': [w]}}]
            json.dump(data, open(path, 'w'))
            res = audit_lot.audit_report(path)
            self.assertEqual(res['checkedCount'], 3)
            self.assertEqual([(e['check'], e['place']) for e in res['errors']], [('quote_mismatch', 'trouvaille Adogit')])

    def test_the_quotation_written_on_the_finding_with_its_file_is_a_witness(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp, peoples=[], findings=[{'name': 'Adogit', 'quote': 'not in the book', 'file': 'x'}])
            data = json.load(open(path))
            data['findings'][0]['file'] = w['file']
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), ['quote_mismatch'])

    def test_a_finding_without_witness_is_refused_unless_fragile(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp, findings=[{'name': 'Ouarsenis', 'quote': 'no file'}])
            self.assertIn('finding_without_witness', checks(path))
            path, _ = peoples_report(tmp, findings=[{'name': 'Ouarsenis', 'fragile': True}])
            self.assertNotIn('finding_without_witness', checks(path))


class AnyFormat(unittest.TestCase):
    """Every quotation with its file is checked, whatever the report's format (the dev, 2026-12-16)."""

    def test_a_quotation_of_an_unknown_format_is_checked_counted_and_placed_by_its_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp, peoples=[])
            data = json.load(open(path))
            data['links'] = [{'vassal': 'Dombes', 'witnesses': [w, dict(w, quote='a line the book never wrote')]}]
            json.dump(data, open(path, 'w'))
            res = audit_lot.audit_report(path)
            self.assertEqual(res['checkedCount'], 2)
            self.assertEqual([(e['check'], e['place']) for e in res['errors']], [('quote_mismatch', 'r.json : links[0].witnesses[1]')])

    def test_a_witness_read_by_its_format_is_never_checked_twice(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp)
            data = json.load(open(path))
            data['peoples'][0]['witnesses'][0]['quote'] = 'not in the book'
            json.dump(data, open(path, 'w'))
            res = audit_lot.audit_report(path)
            self.assertEqual([(e['check'], e['place']) for e in res['errors']], [('quote_mismatch', 'peuple Gupta')])
            self.assertEqual(res['checkedCount'], 1)

    def test_a_quotation_across_two_pages_is_found_with_or_without_the_mark(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp)
            with open(w['file'], 'w', encoding='utf-8') as f:
                f.write("Budha-gupta's last known date is A.D.\n=== page 32 ===\n495, but he died probably about A.D. 500.")
            self.assertEqual(checks(path), [])
            data = json.load(open(path))
            data['peoples'][0]['witnesses'][0]['quote'] = 'last known date is A.D. === page 32 === 495'
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), [])

    def test_a_book_changed_after_an_audit_is_read_again(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, w = peoples_report(tmp)
            self.assertEqual(checks(path), [])
            with open(w['file'], 'w', encoding='utf-8') as f:
                f.write('another text')
            later = os.path.getmtime(w['file']) + 5
            os.utime(w['file'], (later, later))
            self.assertEqual(checks(path), ['quote_mismatch'])

    def test_the_walk_finds_witnesses_at_any_depth_and_never_inside_one(self):
        w = {'quote': 'q', 'file': 'f', 'witness': {'quote': 'inner', 'file': 'g'}}
        found = audit_lot.quoted_witnesses({'a': [{'b': {'c': w}}], 'd': {'quote': 'no file'}})
        self.assertEqual(found, [('a[0].b.c', w)])


class Places(unittest.TestCase):
    def test_a_slash_in_a_name_never_reaches_a_place(self):
        self.assertEqual(audit_lot.people_place('Francs / Alamans'), 'peuple Francs - Alamans')
        self.assertEqual(audit_lot.limit_place(['Huns', 'Gupta / Vakataka']), 'limite Huns et Gupta - Vakataka')
        self.assertEqual(audit_lot.limit_place(None), 'limite ?')


class NothingChecked(unittest.TestCase):
    def test_a_report_made_only_of_declared_gaps_checked_no_quotation_and_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp, peoples=[{'people': 'Vascons', 'witnesses': [], 'fragile': True}],
                                     limits=[{'between': ['A', 'B'], 'feature': 'f', 'status': 'à lire'}])
            res = audit_lot.audit_report(path)
            self.assertEqual((res['status'], res['checkedCount']), ('REJECT', 0))
            self.assertEqual([e['check'] for e in res['errors']], ['nothing_checked'])

    def test_a_report_with_nothing_to_check_is_refused_and_names_what_it_did_not_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            path, _ = peoples_report(tmp, peoples=[], links=[{'vassal': 'x'}], notFound=[])
            res = audit_lot.audit_report(path)
            self.assertEqual((res['status'], res['checkedCount']), ('REJECT', 0))
            self.assertEqual([e['check'] for e in res['errors']], ['nothing_checked'])
            self.assertIn('links', res['errors'][0]['detail'])
            self.assertNotIn('notFound', res['errors'][0]['detail'])

    def test_an_empty_report_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, 'r.json')
            json.dump({}, open(path, 'w'))
            self.assertEqual(checks(path), ['nothing_checked'])



def territory_report(tmp, top='Q173065', macro='Q173065', works=('Bisson',), kind='scholarly', status='sovereign', quote=None):
    """Write a source file and a report of one territory with no town (REPO-764); return the report's path."""
    src = os.path.join(tmp, 'src.txt')
    with open(src, 'w', encoding='utf-8') as f:
        f.write('Ermengol was count of Urgell and %s in the year 1100.' % QUOTE)
    chain = [{'rank': 'tenure', 'lord': 'comté d\'Urgell', 'holdsOf': 'King of Aragon', 'status': 'vassal',
              'witness': {'kind': kind, 'file': src, 'quote': quote or QUOTE, 'work': works[0]}}]
    chain.append({'rank': 'souverain', 'lord': 'King of Aragon', 'status': status,
                  'witness': {'kind': kind, 'file': src, 'quote': QUOTE, 'work': works[-1]}})
    territory = {'territory': 'comté d\'Urgell', 'titleId': 12, 'chain': chain, 'topTerritoryQid': top, 'expectedMacroQid': macro}
    path = os.path.join(tmp, 'r.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump({'lot': 'L', 'districts': [], 'towns': [], 'territories': [territory]}, f)
    return path


class Territories(unittest.TestCase):
    """A territory with no town is checked as a district and its towns are (REPO-764)."""

    def test_a_territory_whose_chain_holds_passes_and_is_counted(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = audit_lot.audit_report(territory_report(tmp))
            self.assertEqual([result['status'], result['checkedCount']], ['PASS', 1])

    def test_a_quotation_not_in_its_file_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn('quote_mismatch', checks(territory_report(tmp, quote='Nothing of this is in the book at all.')))

    def test_an_encyclopaedia_alone_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn('weak_chain_source', checks(territory_report(tmp, kind='encyclopaedia')))

    def test_a_top_outside_the_frame_needs_two_works(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(territory_report(tmp, top='Q999')), ['unverified_enclave'])
            self.assertEqual(checks(territory_report(tmp, top='Q999', works=('Bisson', 'Sabaté'))), [])

    def test_a_territory_with_no_frame_needs_two_works(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(territory_report(tmp, macro=None)), ['missing_macro_frame'])
            self.assertEqual(checks(territory_report(tmp, macro=None, works=('Bisson', 'Sabaté'))), [])

    def test_a_second_witness_counts_as_a_second_work(self):
        # Copilot, PR #12: the confirmation's work, carried in « witnesses », is counted and checked.
        with tempfile.TemporaryDirectory() as tmp:
            path = territory_report(tmp, macro=None)
            data = json.load(open(path))
            w = dict(data['territories'][0]['chain'][0]['witness'], work='Sabaté')
            data['territories'][0]['witnesses'] = [w]
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), [])
            data['territories'][0]['witnesses'] = [dict(w, quote='Not in the book at all, not a word.')]
            json.dump(data, open(path, 'w'))
            self.assertIn('quote_mismatch', checks(path))

    def church(self, tmp, lord, above):
        path = territory_report(tmp)
        data = json.load(open(path))
        data['territories'][0]['chain'][0].update(lord=lord, holdsOf=above)
        json.dump(data, open(path, 'w'))
        return checks(path)

    def test_a_bishopric_under_its_archbishopric_is_refused_as_a_spiritual_bond(self):
        # the historian, 2026-12-21: the link sought is temporal, never évêché -> archevêché
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(self.church(tmp, 'évêché de Liège', 'archevêché de Cologne'), ['spiritual_link'])
            self.assertEqual(self.church(tmp, 'Bistum Bamberg', 'Erzbistum Mainz'), ['spiritual_link'])
            # review QUAL-004: the compounds and plurals
            self.assertEqual(self.church(tmp, 'Fürstbistum Bamberg', 'Erzstift Mainz'), ['spiritual_link'])
            self.assertEqual(self.church(tmp, 'Hochstift Würzburg', 'Erzbistum Mainz'), ['spiritual_link'])
            self.assertEqual(self.church(tmp, 'the bishops of Metz', 'the archbishop of Trier'), ['spiritual_link'])

    def test_a_bishopric_under_a_lay_lord_and_an_archbishopric_above_a_bishop_are_not_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(self.church(tmp, 'évêché de Liège', 'Saint-Empire'), [])
            # « archevêché » holds « évêché » inside a word: an archbishopric is no bishopric
            self.assertEqual(self.church(tmp, 'archevêché de Cologne', 'archevêché de Mayence'), [])

    def test_a_title_that_no_longer_exists_closes_its_chain_without_a_top(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = territory_report(tmp, top=None)
            data = json.load(open(path))
            data['territories'][0]['chain'] = [dict(data['territories'][0]['chain'][0], holdsOf=None, status='ended')]
            json.dump(data, open(path, 'w'))
            self.assertEqual(checks(path), [])

    def test_a_closed_chain_needs_its_top_territory(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn('missing_top_territory', checks(territory_report(tmp, top=None)))

    def test_an_empty_chain_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, 'r.json')
            with open(path, 'w', encoding='utf-8') as f:
                json.dump({'lot': 'L', 'territories': [{'territory': 'X', 'chain': []}]}, f)
            self.assertEqual(checks(path), ['empty_chain'])

if __name__ == '__main__':
    unittest.main()
