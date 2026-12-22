"""Tests of premiere_passe.py — Wikidata's answers given by a fake reader, never the network: python3 -I <this file>."""
import os
import sys
import unittest
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import premiere_passe as P  # noqa: E402


def same(a, b):
    return a.lower() == b.lower()


def snak(value):
    return {'datavalue': {'value': value}}


def flandre():
    return {'claims': {
        'P571': [{'mainsnak': snak({'time': '+0866-00-00T00:00:00Z'})}],
        'P576': [{'mainsnak': snak({'time': '+1797-10-17T00:00:00Z'})}],
        'P17': [{'mainsnak': snak({'id': 'Q70972'}), 'qualifiers': {'P580': [snak({'time': '+0864-00-00T00:00:00Z'})],
                                                                   'P582': [snak({'time': '+1529-00-00T00:00:00Z'})]}},
                {'mainsnak': snak({'id': 'Q12548'}), 'qualifiers': {'P580': [snak({'time': '+1529-00-00T00:00:00Z'})]}}]}}


def reader(entities, search):
    calls = []

    def fetch(url):
        calls.append(url)
        if 'wbsearchentities' in url:
            asked = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)['search'][0]
            return {'search': search.get(asked, [])}
        qid = url.rsplit('/', 1)[-1].split('.')[0]
        if qid not in entities:
            raise OSError('404 %s' % qid)
        return {'entities': {qid: entities[qid]}}

    fetch.calls = calls
    return fetch


class HappyPath(unittest.TestCase):
    def test_the_dependence_and_the_existence_wikidata_states(self):
        fetch = reader({'Q157070': flandre()}, {'comté de Flandre': [{'id': 'Q157070', 'label': 'comté de Flandre'}],
                                               'royaume de France': [{'id': 'Q70972', 'label': 'royaume de France'}]})
        found = P.first_pass('comté de Flandre', 'royaume de France', same, fetch=fetch)
        self.assertEqual((found['qid'], found['exists']), ('Q157070', (866, 1797)))
        self.assertEqual(found['element'], {'start': 864, 'end': 1529, 'property': 'P17'})
        self.assertEqual(found['witness']['file'], 'https://www.wikidata.org/wiki/Q157070')
        self.assertEqual(found['witness']['kind'], 'crowd-database')


class Variants(unittest.TestCase):
    def test_known_qids_are_not_searched(self):
        fetch = reader({'Q157070': flandre()}, {})
        found = P.first_pass('comté de Flandre', 'Espagne', same, fetch=fetch, territory_qid='Q157070', suzerain_qid='Q12548')
        self.assertEqual(found['element'], {'start': 1529, 'end': None, 'property': 'P17'})
        self.assertFalse(any('wbsearchentities' in u for u in fetch.calls))

    def test_a_sovereign_element_reads_the_existence_only(self):
        found = P.first_pass('comté de Flandre', None, same, fetch=reader({'Q157070': flandre()}, {}), territory_qid='Q157070')
        self.assertEqual((found['exists'], found['element']), ((866, 1797), None))

    def test_a_year_before_the_era(self):
        self.assertEqual(P.year_of('-0044-03-15T00:00:00Z'), -44)


class ManagedErrors(unittest.TestCase):
    def test_a_statement_to_another_suzerain_or_without_a_start_dates_nothing(self):
        entity = flandre()
        del entity['claims']['P17'][0]['qualifiers']['P580']
        self.assertIsNone(P.dependence(entity, 'Q70972'), 'no start time: no date')
        self.assertIsNone(P.dependence(flandre(), 'Q999'), 'another suzerain: no date')

    def test_a_result_that_does_not_bear_the_name_is_not_taken(self):
        fetch = reader({}, {'comté de Flandre': [{'id': 'Q2542141', 'label': 'Comte de Flandre (métro)'}]})
        self.assertIsNone(P.find_qid('comté de Flandre', same, fetch))


class UnmanagedErrors(unittest.TestCase):
    def test_a_read_that_fails_gives_nothing_and_never_raises(self):
        found = P.first_pass('comté de Flandre', 'royaume de France', same, fetch=reader({}, {}), territory_qid='Q404')
        self.assertEqual(found, {'qid': None, 'exists': (None, None), 'element': None, 'witness': None})

        def broken(url):
            raise OSError('offline')
        self.assertIsNone(P.find_qid('comté de Flandre', same, broken))


class EdgeCases(unittest.TestCase):
    def test_a_time_wikidata_cannot_give(self):
        self.assertIsNone(P.year_of(None))
        self.assertIsNone(P.year_of('somevalue'))
        self.assertEqual(P.existence({'claims': {}}), (None, None))


if __name__ == '__main__':
    unittest.main()
