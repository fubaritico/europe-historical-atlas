"""Tests of flow: the pass's state in a temporary folder, the agents and the year's scripts replaced.

O=/Volumes/Acer/atlas-historien/outils; $O/py flow.test.py
"""

import contextlib
import io
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import flow  # noqa: E402


def run(*argv):
    """Run a box as the command line does; returns its exit code and what it printed, parsed."""
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
        code = flow.main(['flow.py', *argv])
    return code, json.loads(out.getvalue()) if out.getvalue() else None


class Flow(unittest.TestCase):
    def setUp(self):
        self.work = tempfile.mkdtemp()
        flow.WORK = self.work
        self.prompts = []
        self.tools = []

        def agent(prompt, log, tools=flow.AGENT_TOOLS):
            self.prompts.append(prompt)
            self.tools.append(tools)
            return 0

        flow.agent = agent
        self.prepared = []
        flow.prepare = lambda state: self.prepared.append(state['year'])

    def script(self, box, body):
        with open(f'{flow.folder(900)}/{box}.sh', 'w', encoding='utf-8') as f:
            f.write(body)

    # happy path
    def test_the_entry_keeps_the_starting_year_for_the_boxes_after_it(self):
        self.assertEqual(run('entree', '900', '800')[1], {'box': 'entree', 'year': 900, 'ok': True, 'from': 800})
        self.assertEqual(flow.load(900)['from'], 800)

    def test_a_year_box_runs_the_year_s_own_script_and_reports_its_last_line(self):
        self.script('dessiner', 'echo first\necho 474 territoires\n')
        self.assertEqual(
            run('dessiner', '900')[1], {'box': 'dessiner', 'year': 900, 'ok': True, 'last': '474 territoires'}
        )

    def test_an_agent_runs_under_its_own_session_agent_not_the_project_s_default_one(self):
        command = flow.agent_command('read the maps')
        self.assertEqual(command[:3], ['claude', '-p', 'read the maps'])
        named = command[command.index('--agent') + 1]
        declared = json.loads(command[command.index('--agents') + 1])
        self.assertIn(named, declared)
        self.assertNotIn('initialPrompt', declared[named])
        self.assertNotEqual(named, 'coder')

    def test_an_agent_does_not_read_the_local_settings_whose_hook_starts_a_work_session(self):
        command = flow.agent_command('read the maps')
        sources = command[command.index('--setting-sources') + 1].split(',')
        # exactly these two: without `project` the guards of the project's hooks would not run either
        self.assertEqual(sorted(sources), ['project', 'user'])

    def test_an_agent_is_allowed_the_tools_named_for_its_box(self):
        command = flow.agent_command('find maps', flow.SEARCH_TOOLS)
        self.assertEqual(command[command.index('--allowedTools') + 1], flow.SEARCH_TOOLS)
        default = flow.agent_command('read the maps')
        self.assertNotIn('Web', default[default.index('--allowedTools') + 1])

    # variants
    def test_the_synthesis_only_asks_for_the_regions_not_written_yet(self):
        os.makedirs(f'{self.work}/900/synthese')
        with open(f'{self.work}/900/synthese/nord.md', 'w', encoding='utf-8') as f:
            f.write('# nord')
        result = run('synthese', '900')[1]
        self.assertFalse(any('file name `nord`' in prompt for prompt in self.prompts))
        self.assertEqual(len(self.prompts), 4)
        self.assertEqual(set(self.tools), {flow.AGENT_TOOLS})  # the synthesis reads filed maps: no web
        self.assertEqual(sorted(result['failed']), ['est', 'francs', 'orient', 'sud-ouest'])
        self.assertFalse(result['ok'])

    def test_the_search_gives_up_after_its_rounds_and_the_gate_then_passes(self):
        state = flow.load(900)
        state['boxes']['compter'] = {'missing': ['maghreb']}
        flow.save(state)
        self.assertEqual([run('chercher', '900')[1].get('round') for _ in range(3)], [1, 2, None])
        self.assertEqual(flow.load(900)['given_up'], ['maghreb'])
        self.assertEqual(len(self.prompts), 2)
        self.assertEqual(self.tools, [flow.SEARCH_TOOLS] * 2)  # the search is the one box given the web

    def test_the_tree_puts_each_territory_under_its_suzerain_and_the_counties_on_one_line(self):
        sheets = [
            {'id': 'empire', 'name': 'Empire', 'rank': 'empire', 'suzerain': None},
            {'id': 'neustrie', 'name': 'Neustrie', 'rank': 'province', 'suzerain': 'empire', 'status': 'tributary'},
            {'id': 'maine', 'name': 'Maine', 'rank': 'county', 'suzerain': 'neustrie'},
        ]
        tree = flow.tree_of(sheets, {'neustrie', 'maine'})
        self.assertEqual(
            tree,
            [
                'empire | Empire | empire | (no shape)',
                '  neustrie | Neustrie | province | tributary',
                '    counties: maine',
            ],
        )

    def test_the_list_of_maps_puts_the_nearest_date_first_in_each_zone(self):
        rows = [
            {
                'fichier': 'cartotheque/a.jpg',
                'zone': 'europe',
                'debut': '500',
                'fin': '1500',
                'auteur': 'A',
                'titre': 'long',
            },
            {
                'fichier': 'cartotheque/b.jpg',
                'zone': 'europe',
                'debut': '900',
                'fin': '900',
                'auteur': 'B',
                'titre': 'exact',
            },
            {
                'fichier': 'cartotheque/c.jpg',
                'zone': 'europe',
                'debut': '1200',
                'fin': '1250',
                'auteur': 'C',
                'titre': 'late',
            },
        ]
        lines = flow.maps_of(rows, 900)
        self.assertEqual(lines[0], '## europe')
        self.assertEqual([line.split(' | ')[4] for line in lines[1:3]], ['exact', 'long'])
        self.assertFalse(any('late' in line for line in lines))

    # managed errors
    def test_a_failed_check_sends_the_pass_back_twice_then_no_more(self):
        self.script('controler', 'echo 3 villes hors de leur territoire\nexit 1\n')
        again = [run('controler', '900')[1]['again'] for _ in range(3)]
        self.assertEqual(again, [True, True, False])

    def test_a_year_box_without_its_script_says_which_file_is_missing(self):
        result = run('valider', '900')[1]
        self.assertFalse(result['ok'])
        self.assertIn('organigramme/valider.sh', result['why'])

    def test_the_entry_without_a_starting_year_is_refused(self):
        self.assertFalse(run('entree', '900')[1]['ok'])

    # unmanaged errors
    def test_an_unknown_box_or_a_year_that_is_no_number_exits_2(self):
        self.assertEqual(run('peindre', '900')[0], 2)
        self.assertEqual(run('compter', 'neuf-cents')[0], 2)

    # edge cases
    def test_the_state_survives_between_two_boxes(self):
        run('entree', '900', '800')
        self.script('dessiner', 'exit 0\n')
        run('dessiner', '900')
        self.assertEqual(sorted(flow.load(900)['boxes']), ['dessiner', 'entree'])


if __name__ == '__main__':
    unittest.main()
