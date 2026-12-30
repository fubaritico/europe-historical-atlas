"""Tests of what the drawing plans read of the CMS — projeter.chain_rows, projeter.vassal_territories and compose.sheets —
on a small base (CMS-784: the « sous l'autorité de » elements, no title any more):
  /Volumes/Acer/atlas-historien/outils/py projeter.test.py   (needs shapely, numpy, pillow, pyshp)"""
import json
import os
import sqlite3
import sys
import tempfile
import unittest

from shapely.geometry import box

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose  # noqa: E402
import projeter  # noqa: E402

BP, K, PG = projeter.BP, projeter.K, projeter.PG


def point(lon, lat):
    return json.dumps({'type': 'Point', 'coordinates': [lon, lat]})


class Base(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = os.path.join(folder.name, 'cms.db')
        self.db = sqlite3.connect(self.path)
        self.addCleanup(self.db.close)
        self.db.executescript("""
          create table territories(id integer primary key, name text, kind text, wikidata text, deleted_at text);
          create table authority_elements(id integer primary key, territory_id integer, answers_to text, suzerain_id integer,
            nature text, date_start_year integer, date_end_year integer, created_at text, updated_at text, deleted_at text);
          create table authority_elements_lines(_parent_id integer, source_id integer, quotation text);
          create table authority_elements_persons(_parent_id integer, person_id integer);
          create table places(id integer primary key, name text, wikidata text, location text, deleted_at text);
          create table place_periods(id integer primary key, place_id integer, date_start_year integer, date_end_year integer,
            holder_name text, under_authority_of_id integer, deleted_at text);
          insert into territories values (1,'Royaume d''Aragon','kingdom','Q199442',null),(2,'comté d''Urgell','county','Q2',null);
          insert into authority_elements values (1,1,'sovereign',null,'effective',1035,null,'','',null),
            (2,2,'suzerain',1,'effective',1314,null,'','',null);
        """)
        self.db.executemany('insert into places values (?,?,null,?,null)',
                            [(1, 'Balaguer', point(0.8, 41.8)), (2, 'Zaragoza', point(-0.9, 41.65)), (3, 'Lérida', point(0.6, 41.6))])
        self.db.executemany('insert into place_periods values (?,?,1400,null,?,?,null)',
                            [(1, 1, 'Pierre II', 2), (2, 2, None, 1), (3, 3, 'inconnu du registre', None)])
        self.db.commit()


class Chain(Base):
    def test_the_chain_goes_from_the_territory_up_to_the_sovereign(self):
        rows = projeter.chain_rows(BP.Chains(self.db), 2, 1400)
        self.assertEqual(rows, [(2, "comté d'Urgell", 'county', 'Q2'), (1, "Royaume d'Aragon", 'kingdom', 'Q199442')])

    def test_the_direct_vassal_gets_its_ground_and_the_sovereigns_own_place_none(self):
        outline = box(*K.to_km(-2, 40), *K.to_km(3, 43))
        territories, _ = projeter.vassal_territories(self.db, 1400, {'id': 'aragon', 'words': ['aragon']}, outline, PG.Plane(41.5))
        self.assertEqual([(p['name'], p['suzerain'], p['cmsId']) for p in territories], [("comté d'Urgell", 'aragon', 2)])

    def test_a_base_without_the_elements_stops_the_run(self):
        self.db.execute('drop table authority_elements')
        with self.assertRaises(SystemExit):
            projeter.vassal_territories(self.db, 1400, {'id': 'aragon', 'words': ['aragon']}, box(0, 0, 1, 1), PG.Plane(41.5))


class Sheets(Base):
    def test_a_sheet_reads_its_territory_else_its_written_holder(self):
        compose.CMS, compose.YEAR = self.path, 1400
        held = {name: holder for name, _, _, holder in compose.sheets((-2, 40, 3, 43))}
        self.assertEqual(held, {'Balaguer': "comté d'Urgell", 'Zaragoza': "Royaume d'Aragon", 'Lérida': 'inconnu du registre'})


if __name__ == '__main__':
    unittest.main()
