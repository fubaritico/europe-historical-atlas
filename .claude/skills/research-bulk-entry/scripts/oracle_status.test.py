"""Tests of oracle_status.oracle_state — a fake `fetch` only, no server: python3 -I <this file>."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import oracle_status  # noqa: E402

GREEN = {'result': {'status': 'green', 'points_count': 1560528}}


def fake(ready=200, coll=(200, GREEN), tags=200):
    """A fetch answering each of the three URLs with the given status (and body for the collection)."""
    def fetch(url):
        if url.endswith('/readyz'):
            return ready, None
        if '/collections/passages' in url:
            return coll
        return tags, None
    return fetch


class OracleState(unittest.TestCase):
    def test_everything_answering_is_ok_and_says_the_count(self):
        self.assertEqual(oracle_status.oracle_state(fake()), (True, '1560528 passages'))

    def test_qdrant_down_is_out_of_service(self):
        ok, detail = oracle_status.oracle_state(fake(ready=0))
        self.assertFalse(ok)
        self.assertIn('Qdrant', detail)

    def test_a_collection_not_green_is_out_of_service(self):
        ok, detail = oracle_status.oracle_state(fake(coll=(200, {'result': {'status': 'yellow', 'points_count': 5}})))
        self.assertFalse(ok)
        self.assertIn('pas prête', detail)

    def test_an_empty_collection_is_out_of_service(self):
        ok, detail = oracle_status.oracle_state(fake(coll=(200, {'result': {'status': 'green', 'points_count': 0}})))
        self.assertEqual((ok, 'vide' in detail), (False, True))

    def test_a_missing_collection_body_is_out_of_service_not_a_crash(self):
        self.assertFalse(oracle_status.oracle_state(fake(coll=(404, None)))[0])

    def test_the_vector_model_down_is_out_of_service(self):
        ok, detail = oracle_status.oracle_state(fake(tags=0))
        self.assertEqual((ok, 'Ollama' in detail), (False, True))


if __name__ == '__main__':
    unittest.main()
