"""Tests of reporter_tentatives.py — a temporary zone and register only: python3 -I <this file>."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reporter_tentatives as R  # noqa: E402


def zone(tmp):
    """Write one lot's log (two oracle queries, one grep) and one report quoting one work; return the travail folder."""
    t = os.path.join(tmp, 'travail')
    os.makedirs(os.path.join(t, 'work', 'navarre'))
    os.makedirs(os.path.join(t, 'reports'))
    with open(os.path.join(t, 'work', 'navarre', 'attempts.jsonl'), 'w', encoding='utf-8') as f:
        f.write(json.dumps({'tool': 'oracle.search', 'query': 'Aranguren', 'result': 'Yanguas t.I l.2276'}) + '\n')
        f.write(json.dumps({'tool': 'mcp__oracle__recall', 'query': 'Yarte', 'result': 'nothing'}) + '\n')
        f.write(json.dumps({'tool': 'grep', 'query': 'Leire', 'result': 'l. 12'}) + '\n')
        f.write('\n')
    w = {'work': 'Yanguas, Diccionario', 'file': '/x/texte.txt', 'quote': 'q'}
    with open(os.path.join(t, 'reports', 'navarre.json'), 'w', encoding='utf-8') as f:
        json.dump({'lot': 'navarre', 'towns': [{'name': 'Aranguren', 'witnesses': [w]}],
                   'districts': [{'district': 'Realengo', 'chain': [{'witness': w}]}]}, f)
    return t


class Collect(unittest.TestCase):
    def test_oracle_queries_are_kept_and_grep_is_not(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = R.collect(zone(tmp), 1400, 'iberie')
        oracle = [r for r in rows if r['kind'] == 'oracle']
        self.assertEqual([r['words'] for r in oracle], ['Aranguren', 'Yarte'])

    def test_an_empty_oracle_result_is_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = R.collect(zone(tmp), 1400, 'iberie')
        self.assertEqual([r['result'] for r in rows if r['kind'] == 'oracle'], ['found', 'nothing'])

    def test_a_work_quoted_twice_is_one_book_passage_naming_its_places(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = R.collect(zone(tmp), 1400, 'iberie')
        books = [r for r in rows if r['kind'] == 'book-passage']
        self.assertEqual(len(books), 1)
        self.assertEqual(books[0]['place'], 'Aranguren, Realengo')
        self.assertEqual(books[0]['result'], 'found')

    def test_every_row_carries_the_fields_research_log_requires(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = R.collect(zone(tmp), 1400, 'iberie')
        for r in rows:
            self.assertTrue(all(r.get(k) not in (None, '') for k in ('year', 'region', 'kind', 'where', 'words', 'result')), r)


class NewOnly(unittest.TestCase):
    def test_an_attempt_already_in_the_register_is_dropped(self):
        with tempfile.TemporaryDirectory() as tmp:
            rows = R.collect(zone(tmp), 1400, 'iberie')
            reg = os.path.join(tmp, 'attempts.jsonl')
            with open(reg, 'w', encoding='utf-8') as f:
                f.write(json.dumps(dict(rows[0], date='2026-12-10')) + '\n')
            left = R.new_only(rows, reg)
        self.assertEqual(len(left), len(rows) - 1)
        self.assertNotIn(R.key(rows[0]), [R.key(r) for r in left])

    def test_a_register_line_whose_words_are_a_list_is_read_without_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            reg = os.path.join(tmp, 'attempts.jsonl')
            with open(reg, 'w', encoding='utf-8') as f:
                f.write(json.dumps({'region': 'z', 'kind': 'oracle', 'where': 'o', 'words': ['a', 'b']}) + '\n')
            left = R.new_only([{'region': 'z', 'kind': 'oracle', 'where': 'o', 'words': ['a', 'b']},
                               {'region': 'z', 'kind': 'oracle', 'where': 'o', 'words': 'c'}], reg)
        self.assertEqual([r['words'] for r in left], ['c'])

    def test_the_same_attempt_twice_in_one_run_is_kept_once(self):
        row = {'region': 'z', 'lot': 'l', 'kind': 'oracle', 'where': 'oracle', 'words': 'a'}
        self.assertEqual(len(R.new_only([row, dict(row)], '/nonexistent/attempts.jsonl')), 1)

    def test_a_second_run_after_writing_records_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, '1400', 'iberie'))
            zone_dir = os.path.join(tmp, '1400', 'iberie')
            zone(zone_dir)
            reg = os.path.join(tmp, 'attempts.jsonl')

            def recorder(row):
                with open(reg, 'a', encoding='utf-8') as f:
                    f.write(json.dumps(row) + '\n')
            first = R.run(1400, 'iberie', True, archive=tmp, register=reg, recorder=recorder)
            second = R.run(1400, 'iberie', True, archive=tmp, register=reg, recorder=recorder)
            written = len(open(reg, encoding='utf-8').read().splitlines())
        self.assertEqual(written, len(first))
        self.assertEqual(second, [])

    def test_without_write_nothing_is_recorded(self):
        with tempfile.TemporaryDirectory() as tmp:
            zone(os.path.join(tmp, '1400', 'iberie'))
            calls = []
            rows = R.run(1400, 'iberie', False, archive=tmp, register=os.path.join(tmp, 'r.jsonl'), recorder=calls.append)
        self.assertTrue(rows)
        self.assertEqual(calls, [])

    def test_a_zone_without_agents_gives_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(R.run(1400, 'vide', True, archive=tmp, register=os.path.join(tmp, 'r.jsonl'),
                                   recorder=lambda r: self.fail('nothing to record')), [])


if __name__ == '__main__':
    unittest.main()
