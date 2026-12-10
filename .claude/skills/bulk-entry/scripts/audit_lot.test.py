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
        district['topPolityQid'] = top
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
    def test_same_polity_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q173065')), [])

    def test_other_polity_without_conflict_is_an_unverified_enclave(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142')), ['unverified_enclave'])

    def test_other_polity_with_conflict_flag_but_one_witness_is_still_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', conflict=True, extra_witness=1)), ['unverified_enclave'])

    def test_other_polity_with_conflict_flag_and_two_witnesses_passes(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', conflict=True, extra_witness=2)), [])

    def test_a_missing_top_polity_is_refused_not_passed(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top=None)), ['missing_top_polity'])

    def test_an_unknown_chain_end_may_lack_a_top_polity(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top=None, chain_status='unknown')), [])

    def test_an_unknown_district_ref_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(checks(report(tmp, top='Q142', ref='Autre')), ['missing_top_polity', 'unknown_district_ref'])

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


if __name__ == '__main__':
    unittest.main()
