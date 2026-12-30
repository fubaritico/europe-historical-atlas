"""Tests of sync_with_cms.py on a small base and a small map, in a folder of their own — never the repository's maps nor
the CMS's base (CMS-784: the suzerains are read from the « sous l'autorité de » elements, no title any more):
  /Volumes/Acer/atlas-historien/outils/py sync_with_cms.test.py"""
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
CLAUDE = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
YEAR = 1400


class Sync(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        root = self.folder.name
        # the script reads the maps of the checkout it stands in: a link to the skills makes this folder that checkout
        os.symlink(CLAUDE, os.path.join(root, '.claude'))
        self.map = os.path.join(root, 'packages/atlas/public/years', str(YEAR))
        os.makedirs(self.map)
        self.db = os.path.join(root, 'cms.db')
        db = sqlite3.connect(self.db)
        db.executescript("""
          create table territories(id integer primary key, name text, wikidata text, deleted_at text);
          create table territories_other_names(_parent_id integer, form text);
          create table authority_elements(id integer primary key, territory_id integer, answers_to text, suzerain_id integer,
            nature text, date_start_year integer, date_end_year integer, created_at text, updated_at text, deleted_at text);
          create table authority_elements_lines(_parent_id integer, source_id integer, quotation text);
          create table authority_elements_persons(_parent_id integer, person_id integer);
          create table place_periods(id integer primary key, under_authority_of_id integer);
          insert into territories values (1,'royaume de France','Q1',null),(2,'duché de Bretagne','Q2',null),
            (3,'comté de Penthièvre','Q3',null),(4,'duché de Bourgogne','Q4',null);
        """)
        db.close()

    def write(self):
        """Run the script with --write on the fixture's base and map."""
        script = os.path.join(self.folder.name, '.claude/skills/cartographer-clean-map/scripts/sync_with_cms.py')
        env = dict(os.environ, CMS_DB=self.db, ATLAS_HISTORIEN=self.folder.name, PYTHONDONTWRITEBYTECODE='1')
        return subprocess.run([sys.executable, script, str(YEAR), '--write'], capture_output=True, text=True, env=env)

    def run_on(self, elements, suzerains, lines=()):
        """Write the elements and the map, run the script with --write, return each country's suzerain and what it said."""
        db = sqlite3.connect(self.db)
        db.executemany("insert into authority_elements values (?,?,?,?,?,?,?,'','',null)", elements)
        db.executemany('insert into authority_elements_lines values (?,1,?)', lines)
        db.commit()
        db.close()
        names = {'france': ('royaume de France', 'Q1'), 'bretagne': ('duché de Bretagne', 'Q2'), 'bourgogne': ('duché de Bourgogne', 'Q4')}
        doc = {'territories': [{'id': i, 'name': n, 'wikidata': q, 'suzerain': suzerains.get(i)} for i, (n, q) in names.items()]}
        path = os.path.join(self.map, 'registry.json')
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(doc, f, indent=2, ensure_ascii=False)
        done = self.write()
        self.assertEqual(done.returncode, 0, done.stderr)
        with open(path, encoding='utf-8') as f:
            return {p['id']: p['suzerain'] for p in json.load(f)['territories']}, done.stdout

    def test_the_element_in_force_gives_the_suzerain_and_a_sovereign_loses_his(self):
        now, _ = self.run_on([(1, 1, 'sovereign', None, 'effective', 987, None), (2, 2, 'sovereign', None, 'effective', 939, 1341),
                              (3, 2, 'suzerain', 1, 'effective', 1365, None)], {'france': 'bretagne'})
        self.assertEqual((now['france'], now['bretagne']), (None, 'france'))

    def test_a_suzerain_not_drawn_is_climbed_to_the_first_drawn_above(self):
        now, _ = self.run_on([(1, 1, 'sovereign', None, 'effective', 987, None), (2, 4, 'suzerain', 3, 'effective', 1300, None),
                              (3, 3, 'suzerain', 1, 'effective', 1300, None)], {})
        self.assertEqual(now['bourgogne'], 'france')

    def test_a_sourced_reading_wins_over_an_unsourced_one_of_the_same_start(self):
        now, _ = self.run_on([(1, 2, 'suzerain', 1, 'effective', 1365, None), (2, 2, 'suzerain', 4, 'effective', 1365, None)],
                             {}, [(1, 'the duke does homage'), (2, 'source requise')])
        self.assertEqual(now['bretagne'], 'france')

    def test_a_country_with_no_element_is_listed_and_left_as_it_is(self):
        now, said = self.run_on([(1, 1, 'sovereign', None, 'effective', 987, None)], {'bretagne': 'france'})
        self.assertEqual(now['bretagne'], 'france')
        self.assertIn('THE BASE SAYS NOTHING AT THE YEAR — research to do (2)', said)

    def test_a_base_without_the_elements_is_refused_and_the_map_left(self):
        db = sqlite3.connect(self.db)
        db.execute('drop table authority_elements')
        db.close()
        path = os.path.join(self.map, 'registry.json')
        before = json.dumps({'territories': [{'id': 'france', 'name': 'royaume de France', 'wikidata': 'Q1', 'suzerain': 'x'}]}, indent=2, ensure_ascii=False)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(before)
        done = self.write()
        self.assertNotEqual(done.returncode, 0)
        self.assertIn('NOT RUN', done.stderr)
        with open(path, encoding='utf-8') as f:
            self.assertEqual(f.read(), before)


if __name__ == '__main__':
    unittest.main()
