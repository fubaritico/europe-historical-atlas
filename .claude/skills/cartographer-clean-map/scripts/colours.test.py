"""Tests of colours.main on two small years: python3 -I colours.test.py"""

import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import colours  # noqa: E402


def territory(tid, name, colour, **more):
    """A territory of a registry."""
    return {'id': tid, 'name': name, 'colour': colour, 'wikidata': None, **more}


class Colours(unittest.TestCase):
    def test_a_territory_tied_by_its_number_alone_takes_its_colour(self):
        # Mutation: the number read under any other key, and nothing is carried
        with tempfile.TemporaryDirectory() as tmp:
            colours.YEARS = tmp + '/'
            for year, one in (('1300', territory('a', 'Anjou', '#112233', cmsId=7)),
                              ('1400', territory('b', 'duché d’Anjou', '#445566', cmsId=7))):
                os.mkdir(f'{tmp}/{year}')
                with open(f'{tmp}/{year}/registry.json', 'w', encoding='utf-8') as f:
                    json.dump({'territories': [one]}, f)
            colours.ARCHIVE = tmp
            colours.main(['colours.py', '1400', '1300', '--write'])
            with open(f'{tmp}/1400/registry.json', encoding='utf-8') as f:
                self.assertEqual(json.load(f)['territories'][0]['colour'], '#112233')


if __name__ == '__main__':
    unittest.main()
