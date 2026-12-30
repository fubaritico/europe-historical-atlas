"""Tests of build_workflow: the workflow it writes holds together.

O=/Volumes/Acer/atlas-historien/outils; $O/py build_workflow.test.py
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_workflow  # noqa: E402
import flow  # noqa: E402


class BuildWorkflow(unittest.TestCase):
    def setUp(self):
        self.workflow = build_workflow.workflow()
        self.names = [node['name'] for node in self.workflow['nodes']]

    # happy path
    def test_every_box_of_flow_has_its_node(self):
        commands = ' '.join(node['parameters'].get('command', '') for node in self.workflow['nodes'])
        for box in flow.BOXES:
            self.assertIn(f'flow.py" {box} ', commands)

    # managed errors
    def test_every_wire_joins_two_nodes_that_exist(self):
        for source, wired in self.workflow['connections'].items():
            self.assertIn(source, self.names)
            for branch in wired['main']:
                for target in branch:
                    self.assertIn(target['node'], self.names)

    def test_a_gate_has_its_two_branches_and_a_box_one(self):
        for node in self.workflow['nodes']:
            branches = self.workflow['connections'].get(node['name'], {'main': []})['main']
            if node['type'].endswith('.if'):
                self.assertEqual(len(branches), 2, node['name'])
            elif node['name'] != '11 Sortie':
                self.assertEqual(len(branches), 1, node['name'])

    # edge cases
    def test_names_and_ids_are_unique(self):
        ids = [node['id'] for node in self.workflow['nodes']]
        self.assertEqual(len(set(self.names)), len(self.names))
        self.assertEqual(len(set(ids)), len(ids))

    def test_the_drawing_can_be_reached_again_from_both_gates_after_it(self):
        back = [
            s
            for s, w in self.workflow['connections'].items()
            if any(t['node'] == '6 Dessiner' for b in w['main'] for t in b)
        ]
        self.assertEqual(
            sorted(back), ['10 Encore un tour de dessin ?', '5 Synthèse des cartes', '7 Encore un tour de dessin ?']
        )


if __name__ == '__main__':
    unittest.main()
