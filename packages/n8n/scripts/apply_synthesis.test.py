"""Tests of apply_synthesis: actions in memory against a three-territory map.

O=/Volumes/Acer/atlas-historien/outils; $O/py apply_synthesis.test.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import apply_synthesis as tool  # noqa: E402

KNOWN = {
    'empire': {'id': 'empire', 'name': 'Empire', 'rank': 'empire', 'suzerain': None, 'colour': '#1d68d0'},
    'neustrie': {'id': 'neustrie', 'name': 'Neustrie', 'rank': 'kingdom', 'suzerain': 'empire', 'colour': '#2a6'},
    'avars': {'id': 'avars', 'name': 'Avars', 'rank': 'khanate', 'suzerain': None, 'colour': '#a86'},
}
RING = '1.0,45.0 2.0,45.0 R 2.0,46.0 M 1.0,46.0'


def apply(*lines):
    return tool.apply([('est', list(lines))], KNOWN)


class Actions(unittest.TestCase):
    # happy path
    def test_reads_only_the_actions_section_without_its_comments(self):
        text = (
            '# est\n## Unchanged\navars\n## Actions\n# Verdun\nSUZERAIN neustrie -> none\n\n'
            '```\nNEW x : 1,2\n```\n## Weak points\n- x'
        )
        self.assertEqual(tool.actions_of(text), ['SUZERAIN neustrie -> none', 'NEW x : 1,2'])

    def test_a_kingdom_made_of_divisions_is_a_new_sheet_and_a_change_of_suzerain(self):
        trace, sheets, new, faults = apply(
            'NEWSHEET francie : name=royaume des Francs ; rank=kingdom ; colour=like:empire',
            'SUZERAIN neustrie -> francie',
        )
        self.assertEqual(faults, [])
        self.assertEqual(new['francie']['colour'], '#1d68d0')
        self.assertEqual(sheets, {'neustrie': {'suzerain': 'francie'}})
        self.assertEqual(trace, ['# === est'])

    # variants
    def test_a_removal_gives_all_the_ground_to_the_heir(self):
        lines = ['NEWSHEET magyars : name=Magyars ; rank=confederation', 'REMOVE avars -> magyars']
        self.assertEqual(apply(*lines)[0][1], f'CUT avars>magyars : {tool.EVERYWHERE}')

    def test_cut_new_and_blob_go_to_the_trace_as_written(self):
        lines = [
            'NEWSHEET moravie : name=Moravie ; rank=principality ; colour=none ; status=none',
            f'CUT avars>moravie : {RING}',
            f'NEW moravie : {RING}',
            'BLOB moravie 80 : 17.0,49.0',
        ]
        trace, _, new, faults = apply(*lines)
        self.assertEqual(faults, [])
        self.assertEqual(
            trace[1:], [f'CUT avars>moravie : {RING}', f'NEW moravie : {RING}', 'BLOB moravie 80 : 17.0,49.0']
        )
        self.assertEqual((new['moravie']['colour'], new['moravie']['status']), ('none', None))

    # managed errors
    def test_an_action_on_a_territory_that_does_not_exist_is_a_fault_and_changes_nothing(self):
        trace, sheets, _, faults = apply(
            'SUZERAIN bourgogne -> empire', f'CUT avars>nulle-part : {RING}', f'NEW moravie : {RING}'
        )
        self.assertEqual(len(faults), 3)
        self.assertEqual((trace, sheets), (['# === est'], {}))

    def test_a_ring_with_a_broken_point_or_too_few_points_is_a_fault(self):
        faults = apply('CUT avars>- : 1.0,45.0 2.0;45.0 3,3', 'CUT avars>- : 1,1 2,2')[3]
        self.assertIn('not a lon,lat point: 2.0;45.0', faults[0])
        self.assertIn('2 point(s)', faults[1])

    def test_a_new_sheet_needs_a_free_id_a_name_and_a_rank(self):
        faults = apply(
            'NEWSHEET avars : name=Avars ; rank=tribe',
            'NEWSHEET x : name=X',
            'NEWSHEET Grande Moravie : name=M ; rank=tribe',
        )[3]
        self.assertEqual(len(faults), 3)

    def test_an_unknown_action_or_field_is_a_fault(self):
        self.assertEqual(len(apply('MOVE avars', 'SHEET avars : capital=Ring')[3]), 2)


class Finish(unittest.TestCase):
    DRAWN = [
        {'id': 'neustrie', 'name': 'Neustrie', 'suzerain': 'francie'},
        {'id': 'avars', 'name': 'Avars', 'suzerain': None},
    ]
    NEW = {'francie': {'name': 'royaume des Francs', 'rank': 'kingdom', 'suzerain': None}}

    # happy path
    def test_a_parent_without_ground_is_added_and_one_nobody_answers_to_is_dropped(self):
        registry, faults = tool.finish(self.DRAWN, list(KNOWN.values()), {}, self.NEW, 900)
        self.assertEqual(faults, [])
        self.assertEqual([sheet['id'] for sheet in registry['territories']], ['neustrie', 'avars', 'francie'])
        self.assertEqual(registry['year'], 900)

    # variants
    def test_a_parent_of_the_starting_map_still_answered_to_is_carried_with_its_changes(self):
        drawn = [{'id': 'neustrie', 'name': 'Neustrie', 'suzerain': 'empire'}]
        registry, _ = tool.finish(drawn, list(KNOWN.values()), {'empire': {'name': 'Empire d’Occident'}}, {}, 900)
        self.assertEqual(registry['territories'][1]['name'], 'Empire d’Occident')

    # managed errors
    def test_a_suzerain_that_is_nowhere_is_a_fault(self):
        drawn = [{'id': 'neustrie', 'name': 'Neustrie', 'suzerain': 'lotharingie'}]
        self.assertIn('lotharingie', tool.finish(drawn, list(KNOWN.values()), {}, {}, 900)[1][0])

    def test_a_new_sheet_left_without_ground_or_vassal_is_a_fault(self):
        drawn = [{'id': 'avars', 'name': 'Avars', 'suzerain': None}]
        self.assertIn('francie', tool.finish(drawn, list(KNOWN.values()), {}, self.NEW, 900)[1][0])


if __name__ == '__main__':
    unittest.main()
