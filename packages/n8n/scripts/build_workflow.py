"""Write the n8n workflow of the map flowchart: one « Execute Command » node a box of `flow.py`, one « If » a gate.

  <the disk>/outils/py build_workflow.py     → ../workflows/map-flowchart.n8n.json

The file is generated, never edited by hand: change the boxes or the wiring here, run this, import the file in n8n
(`n8n import:workflow --input=<file>`). The year and its starting year are read from two files beside n8n,
`run/year` and `run/from`, written by `run_flow.sh` before each pass.
"""

import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'workflows', 'map-flowchart.n8n.json')
WORKFLOW_ID = 'mapFlowchart0001'
# The places come from the environment `run_flow.sh` starts n8n with: the file holds no path of a machine.
FLOW = '"$FLOW_PY" "$FLOW_SCRIPTS/flow.py"'
YEAR = '$(cat "$FLOW_RUN/year")'

# The boxes in the plan's order: name in n8n, box of flow.py, extra argument.
BOXES = (
    ('1 Entrée', 'entree', '$(cat "$FLOW_RUN/from")'),
    ('2 Compter les cartes', 'compter', ''),
    ('4 Chercher les cartes qui manquent', 'chercher', ''),
    ('5 Synthèse des cartes', 'synthese', ''),
    ('6 Dessiner', 'dessiner', ''),
    ('7 Contrôler', 'controler', ''),
    ('8 Territoires et dates', 'dates', ''),
    ('9 Valider par les livres', 'valider', ''),
    ('11 Sortie', 'sortir', ''),
)
# The gates: name, the expression that must be true. Each reads the JSON the box before it printed.
GATES = (
    ('3 Assez de cartes ?', 'ok'),
    ('7 Propre ?', 'ok'),
    ('7 Encore un tour de dessin ?', 'again'),
    ('10 Aucun livre ne contredit ?', 'ok'),
    ('10 Encore un tour de dessin ?', 'again'),
)
# The wiring: from, to, and for a gate the branch (0 = true, 1 = false).
WIRES = (
    ('Départ', '1 Entrée', 0),
    ('1 Entrée', '2 Compter les cartes', 0),
    ('2 Compter les cartes', '3 Assez de cartes ?', 0),
    ('3 Assez de cartes ?', '5 Synthèse des cartes', 0),
    ('3 Assez de cartes ?', '4 Chercher les cartes qui manquent', 1),
    ('4 Chercher les cartes qui manquent', '2 Compter les cartes', 0),
    ('5 Synthèse des cartes', '6 Dessiner', 0),
    ('6 Dessiner', '7 Contrôler', 0),
    ('7 Contrôler', '7 Propre ?', 0),
    ('7 Propre ?', '8 Territoires et dates', 0),
    ('7 Propre ?', '7 Encore un tour de dessin ?', 1),
    ('7 Encore un tour de dessin ?', '6 Dessiner', 0),
    ('7 Encore un tour de dessin ?', '8 Territoires et dates', 1),
    ('8 Territoires et dates', '9 Valider par les livres', 0),
    ('9 Valider par les livres', '10 Aucun livre ne contredit ?', 0),
    ('10 Aucun livre ne contredit ?', '11 Sortie', 0),
    ('10 Aucun livre ne contredit ?', '10 Encore un tour de dessin ?', 1),
    ('10 Encore un tour de dessin ?', '6 Dessiner', 0),
    ('10 Encore un tour de dessin ?', '11 Sortie', 1),
)


def command(name, box, extra, place):
    """An « Execute Command » node that runs a box."""
    return {
        'parameters': {'command': f'{FLOW} {box} {YEAR} {extra}'.strip()},
        'type': 'n8n-nodes-base.executeCommand',
        'typeVersion': 1,
        'position': place,
        'id': f'box-{box}',
        'name': name,
    }


def gate(name, key, place):
    """An « If » node, true when the box before it printed `key: true`."""
    condition = {
        'id': 'cond-' + '-'.join(str(ord(letter)) for letter in name),
        'leftValue': f'={{{{ JSON.parse($json.stdout).{key} === true }}}}',
        'rightValue': '',
        'operator': {'type': 'boolean', 'operation': 'true', 'singleValue': True},
    }
    options = {'caseSensitive': True, 'leftValue': '', 'typeValidation': 'strict', 'version': 2}
    return {
        'parameters': {
            'conditions': {'options': options, 'conditions': [condition], 'combinator': 'and'},
            'options': {},
        },
        'type': 'n8n-nodes-base.if',
        'typeVersion': 2.2,
        'position': place,
        'id': 'gate-' + '-'.join(str(ord(letter)) for letter in name),
        'name': name,
    }


def workflow():
    """The whole workflow, as n8n imports it."""
    start = {
        'parameters': {},
        'type': 'n8n-nodes-base.manualTrigger',
        'typeVersion': 1,
        'position': [0, 0],
        'id': 'start',
        'name': 'Départ',
    }
    nodes = [start]
    nodes += [command(name, box, extra, [220 * (i + 1), 0]) for i, (name, box, extra) in enumerate(BOXES)]
    nodes += [gate(name, key, [220 * (i + 2), 220]) for i, (name, key) in enumerate(GATES)]
    connections = {}
    for source, target, branch in WIRES:
        outputs = connections.setdefault(source, {'main': [[], []]})['main']
        outputs[branch].append({'node': target, 'type': 'main', 'index': 0})
    for wired in connections.values():
        while wired['main'] and not wired['main'][-1]:
            wired['main'].pop()
    return {
        'id': WORKFLOW_ID,
        'name': 'Une carte, déclinée de sa voisine',
        'active': False,
        'nodes': nodes,
        'connections': connections,
        'settings': {'executionOrder': 'v1'},
    }


if __name__ == '__main__':
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump([workflow()], f, ensure_ascii=False, indent=1)
    print(os.path.normpath(OUT))
