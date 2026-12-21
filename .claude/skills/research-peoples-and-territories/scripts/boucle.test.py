"""Tests of boucle: a year folder and a small base in memory, the three commands read back.

  O=/Volumes/Acer/atlas-historien/outils; $O/py boucle.test.py
"""
import json
import os
import sqlite3
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boucle  # noqa: E402

HEAD = ('people\tpeople_qid\tkingdom\tkingdom_qid\trive_region\troyaute\troi_500\troi_qid\tcapitale\tcapitale_qid\t'
        'suzerain_effectif\tde_jure\ttemoins\tcartes_et_leur_date\tsession')


def base():
    db = sqlite3.connect(':memory:')
    db.execute('create table places (id, name, wikidata, location, deleted_at)')
    db.execute('create table place_periods (id, place_id, date_start_year, holder_name, holder_qid, deleted_at)')
    db.execute('insert into places values (1, "Tours", "Q288", \'{"type":"Point","coordinates":[0.69,47.39]}\', null)')
    db.execute('insert into places values (2, "Toulouse", "Q7880", \'{"type":"Point","coordinates":[1.44,43.6]}\', null)')
    db.execute('insert into places values (3, "Paris", "Q90", \'{"type":"Point","coordinates":[2.35,48.86]}\', null)')
    db.execute('insert into place_periods values (10, 1, 500, "royaume wisigoth", "Q126936", null)')
    db.execute('insert into place_periods values (11, 2, 500, "royaume wisigoth", "Q126936", null)')
    db.execute('insert into place_periods values (12, 3, 500, null, null, null)')
    db.execute('insert into place_periods values (13, 3, 1100, "royaume de France", "Q70972", null)')
    return db


class Boucle(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.dir, '500', 'gaule', 'travail', 'reports'))
        boucle.ROOT = self.dir
        self.db = base()
        self.y = os.path.join(self.dir, '500')
        with open(os.path.join(self.y, 'peuples.tsv'), 'w', encoding='utf-8') as f:
            f.write(HEAD + '\n')
            f.write('Wisigoths\tQ23693\troyaume wisigoth\tQ126936\tAquitaine\toui\tAlaric II\tQ110884\tToulouse\tQ7880\t\t\tGrégoire X 31\tFreeman c.500\ta5\n')
            f.write('Vascons\t\t\t\tPyrénées\t\t\t\t\t\t\t\t\t\ta5\n')

    def write_limits(self, limits):
        json.dump({'year': 500, 'limits': limits}, open(os.path.join(self.y, 'limites.json'), 'w', encoding='utf-8'))

    # happy path
    def test_the_plan_gives_a_territory_its_capital_its_places_and_its_limit(self):
        self.write_limits([{'id': 'loire', 'between': ['royaume des Francs', 'royaume wisigoth'], 'feature': 'la Loire',
                            'anchors': [{'place': 'Tours', 'side': 'royaume wisigoth'}],
                            'witnesses': [{'work': 'Grégoire', 'where': 'X 31'}], 'status': 'lu'}])
        text = boucle.plan(500, self.db)
        self.assertIn('## royaume wisigoth', text)
        self.assertIn('**Capitale** : Toulouse.', text)
        self.assertIn('(2 fiches) : Toulouse, Tours.', text)
        self.assertIn('**Limite avec royaume des Francs — la Loire** (lu) : points Tours (royaume wisigoth)', text)

    # variants
    def test_a_people_without_a_kingdom_or_a_town_is_drawn_on_its_limits_alone(self):
        text = boucle.plan(500, self.db)
        self.assertIn('## Vascons', text)
        self.assertIn('aucune fiche — un territoire sans ville', text)
        self.assertIn('**Limites** : aucune lue — à chercher.', text)

    def test_the_hunt_settles_a_town_with_a_holder_and_leaves_one_without(self):
        names = {(n['kind'], n['name']): n for n in boucle.hunt(500, self.db)}
        self.assertTrue(names[('ville', 'Tours')]['settled'])
        self.assertFalse(names[('ville', 'Paris')]['settled'])
        self.assertFalse(names[('peuple', 'Vascons')]['settled'])

    def test_a_sheet_of_another_year_is_not_hunted(self):
        names = boucle.hunt(500, self.db)
        self.assertFalse(any('fiche 13' in w for n in names for w in n['metIn']))

    def test_a_report_s_peoples_and_districts_join_the_hunt(self):
        json.dump({'lot': 'P1', 'peoples': [{'people': 'Pictes', 'people_qid': 'Q102891', 'witnesses': [{'work': 'Bède'}]}],
                   'districts': [{'district': 'Alamannie', 'chain': []}]},
                  open(os.path.join(self.y, 'gaule', 'travail', 'reports', 'P1.json'), 'w', encoding='utf-8'))
        names = {(n['kind'], n['name']): n for n in boucle.hunt(500, self.db)}
        self.assertTrue(names[('peuple', 'Pictes')]['settled'])
        self.assertFalse(names[('territoire', 'Alamannie')]['settled'])

    def test_progress_appends_a_round_each_time(self):
        boucle.progress(500, self.db)
        line = boucle.progress(500, self.db)
        hist = json.load(open(os.path.join(self.y, 'boucle.json'), encoding='utf-8'))
        self.assertEqual(len(hist['rounds']), 2)
        self.assertEqual(line['peuples_sans_roi_ni_capitale'], 1)
        self.assertEqual(line['noms']['ville']['réglés'], 2)   # Tours, and Toulouse met twice (sheet, capital) counted once
        self.assertEqual(line['noms']['ville']['total'], 3)    # Paris, without a holder, stays open

    # managed errors
    def test_a_limit_with_one_side_is_refused(self):
        self.write_limits([{'id': 'x', 'between': ['royaume wisigoth'], 'status': 'lu'}])
        with self.assertRaises(SystemExit):
            boucle.limits(500)

    def test_a_limit_with_an_unknown_status_is_refused(self):
        self.write_limits([{'id': 'x', 'between': ['A', 'B'], 'status': 'probable'}])
        with self.assertRaises(SystemExit):
            boucle.limits(500)

    def test_a_year_without_its_folder_stops(self):
        with self.assertRaises(SystemExit):
            boucle.year_dir(600)

    # unmanaged errors
    def test_an_unreadable_report_stops_the_hunt(self):
        open(os.path.join(self.y, 'gaule', 'travail', 'reports', 'bad.json'), 'w').write('{not json')
        with self.assertRaises(SystemExit):
            boucle.hunt(500, self.db)

    # edge cases
    def test_no_register_and_no_limits_give_an_empty_plan_without_error(self):
        os.remove(os.path.join(self.y, 'peuples.tsv'))
        text = boucle.plan(500, self.db)
        self.assertIn('# Plan de dessin de 500', text)
        self.assertNotIn('## ', text)


if __name__ == '__main__':
    unittest.main()
