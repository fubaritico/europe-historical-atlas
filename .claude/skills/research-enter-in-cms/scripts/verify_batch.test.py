"""Tests of verify_batch.py: one record checked against a base, with and without a bin. Run: `outils/py verify_batch.test.py`."""
import os
import sqlite3
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import verify_batch as V  # noqa: E402


def base():
    db = sqlite3.connect(':memory:')
    db.execute('create table sources (id integer primary key, deleted_at text)')
    db.execute('create table events (id integer primary key, title text)')
    db.execute("insert into sources values (1, null), (2, '2026-12-15')")
    db.execute("insert into events values (7, 'Sirmium')")
    return db


class HappyPath(unittest.TestCase):
    def test_a_created_source_in_the_base_has_no_defect(self):
        self.assertIsNone(V.check(base(), 0, 'created', 'sources', 1))

    def test_a_created_event_in_the_base_has_no_defect(self):
        self.assertIsNone(V.check(base(), 0, 'created', 'events', 7))


class Variants(unittest.TestCase):
    def test_a_trashed_source_in_the_bin_has_no_defect(self):
        self.assertIsNone(V.check(base(), 0, 'trashed', 'sources', 2))

    def test_the_bin_is_read_from_the_table(self):
        db = base()
        self.assertTrue(V.has_bin(db, 'sources'))
        self.assertFalse(V.has_bin(db, 'events'))

    def test_a_dashed_collection_reads_its_underscored_table(self):
        self.assertEqual(V.table_of('place-periods'), 'place_periods')


class ManagedErrors(unittest.TestCase):
    def test_a_missing_event_is_a_defect(self):
        self.assertIn('not in the base', V.check(base(), 3, 'created', 'events', 99))

    def test_a_missing_source_is_a_defect(self):
        self.assertIn('not in the base', V.check(base(), 3, 'updated', 'sources', 99))

    def test_a_source_found_in_the_bin_is_a_defect(self):
        self.assertIn('in the bin', V.check(base(), 0, 'found', 'sources', 2))

    def test_a_source_announced_trashed_but_alive_is_a_defect(self):
        self.assertIn('not in the bin', V.check(base(), 0, 'trashed', 'sources', 1))


class UnmanagedErrors(unittest.TestCase):
    def test_an_event_announced_trashed_is_a_defect_the_collection_has_no_bin(self):
        self.assertIn('has no bin', V.check(base(), 0, 'trashed', 'events', 7))

    def test_an_unknown_collection_raises(self):
        with self.assertRaises(sqlite3.OperationalError):
            V.check(base(), 0, 'created', 'nowhere', 1)


CREATE = {'op': 'create', 'collection': 'sources'}


class Verdict(unittest.TestCase):
    def test_a_clean_run_has_no_defect(self):
        results = [{'index': 0, 'status': 'created', 'id': 1}, {'index': 1, 'status': 'read', 'collection': 'events'}]
        self.assertEqual(V.verdict([CREATE, {'op': 'find', 'collection': 'events'}], results, base()), [])

    def test_an_operation_without_its_result_is_a_defect(self):
        self.assertEqual(V.verdict([CREATE], [], base()), ['#0 create sources: no result'])

    def test_one_id_announced_for_two_creations_is_a_defect(self):
        # ecrire once announced the same id for 49 creations (2026-11-28)
        results = [{'index': 0, 'status': 'created', 'id': 1}, {'index': 1, 'status': 'created', 'id': 1}]
        self.assertEqual(V.verdict([CREATE, CREATE], results, base()), ['#1 sources: id 1 already announced for #0'])

    def test_a_refused_operation_is_a_defect(self):
        self.assertEqual(V.verdict([CREATE], [{'index': 0, 'status': 'refused'}], base()),
                         ["#0 sources: status 'refused'"])


class EdgeCases(unittest.TestCase):
    def test_the_defect_names_the_operation_index(self):
        self.assertTrue(V.check(base(), 12, 'created', 'events', 99).startswith('#12 events'))


if __name__ == '__main__':
    unittest.main()
