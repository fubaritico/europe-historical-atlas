# n8n — the flowchart that builds a map

An n8n project. One flowchart, « Une carte, déclinée de sa voisine »: it takes a year and the map of a neighbouring year,
and goes from the maps of the cartothèque to a map installed in the atlas — one pass a map, nobody at the keyboard. The
method and the decisions are in `files/plans/cartographer/maps-by-transition.md`; the progress is on the board
(REPO-847).

## Look at it, run it

| what                               | command, from the repository's root                   |
| ---------------------------------- | ----------------------------------------------------- |
| open the flowchart in n8n's editor | `pnpm dev:n8n`, then the address it prints            |
| stop n8n                           | `pnpm --filter @europe-historical-atlas/n8n stop`     |
| run one pass without the editor    | `bash packages/n8n/scripts/run_flow.sh 1000 900`      |
| write the flowchart's file again   | `pnpm --filter @europe-historical-atlas/n8n workflow` |
| the tests of the boxes' scripts    | `pnpm skills:test n8n`                                |

The editor shows the flowchart at http://localhost:5678/workflow/mapFlowchart0001; « Execute workflow » there runs a
pass for the year of the last launch (`scripts/open.sh <year> <starting year>` sets another).

## What is where

| folder       | holds                                                                                                             |
| ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `workflows/` | `map-flowchart.n8n.json`, the flowchart as n8n imports it — written by `scripts/build_workflow.py`, never by hand |
| `scripts/`   | the launchers (`env.sh`, `open.sh`, `run_flow.sh`) and the boxes' code, each with its `.test.py`                  |
| `assets/`    | what the agents of box 5 read: the five regions and the brief of a synthesis                                      |

**n8n itself is not in this folder.** Its modules (2.5 GB), its base and the history of its runs are in a mountable disk
image on the external disk, `/Volumes/Acer/n8n-rag.sparseimage`, mounted as the volume « n8n »; `scripts/env.sh` mounts
it and imports this project's flowchart into it at every launch, so the file here is always the one n8n shows and runs.
The flowchart only runs with the disk plugged in.

## The flowchart

```mermaid
flowchart TD
  E[1 Entrée] --> C[2 Compter les cartes] --> G1{3 Assez de cartes ?}
  G1 -- non --> S[4 Chercher les cartes qui manquent] --> C
  G1 -- oui --> Y[5 Synthèse des cartes] --> D[6 Dessiner] --> K[7 Contrôler] --> G2{7 Propre ?}
  G2 -- non, encore un tour --> D
  G2 -- oui, ou deux tours faits --> T[8 Territoires et dates] --> V[9 Valider par les livres] --> G3{10 Aucun livre ne contredit ?}
  G3 -- un livre contredit, encore un tour --> D
  G3 -- oui, ou deux tours faits --> O[11 Sortie]
```

Every box is one command, `flow.py <box> <year>`, that prints one line of JSON with `ok`; the gates read `ok`. The state
of a pass is a file, `<the disk>/workspaces/draw-from-plate/<year>/organigramme/etat.json`: a pass interrupted is
resumed, a region already synthesised is not done again.

| box                    | what it does                                                                                                                                       | its code                                                         |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 1 Entrée               | notes the year and the map it starts from                                                                                                          | `flow.py`                                                        |
| 2, 3 Compter           | counts the maps of the cartothèque that show the year, region by region; the gate wants two general maps by different authors and one map a region | `count_maps.py`                                                  |
| 4 Chercher             | an agent looks for the maps a region lacks and files them; two rounds, then the region keeps the general map                                       | `flow.py`                                                        |
| 5 Synthèse             | five agents, one a region, read the maps and write what changes from the starting map (`synthese/<region>.md`)                                     | `flow.py`, `assets/`                                             |
| 6 Dessiner             | turns the five files into the drawing's actions, then draws                                                                                        | `apply_synthesis.py`, then the year's `organigramme/dessiner.sh` |
| 7 Contrôler            | shapes, pieces cut off, sheets without ground                                                                                                      | the year's `organigramme/controler.sh`                           |
| 8 Territoires et dates | **not written yet**: done by the historian's scripts (`<year>/validation/`)                                                                        | the year's `organigramme/dates.sh`                               |
| 9, 10 Valider          | **not written yet**: the historian's reading of the books; a contradiction goes back to box 6                                                      | the year's `organigramme/valider.sh`                             |
| 11 Sortie              | the CMS's sheets and elements, then the map lightened, installed and its texture baked                                                             | `cms_sheets.py`, the year's `organigramme/sortir.sh`             |

The boxes that are the same for every year are here. The boxes that draw, check and install a map run that year's own
scripts, kept with the map on the disk: `<the disk>/workspaces/draw-from-plate/<year>/organigramme/<box>.sh`. A pass
stops at the first box whose script does not exist, and says which.

An agent of a box (boxes 4 and 5) is launched by `claude -p` under its own agent, `map-flowchart-box`: it does the work
of its prompt and nothing else — no work session, no board, no message to another session (`flow.py`, `agent_command`).
