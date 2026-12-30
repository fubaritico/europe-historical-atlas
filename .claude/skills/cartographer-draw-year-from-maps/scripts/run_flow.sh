#!/bin/bash
# One pass of the map flowchart in n8n, nobody at the keyboard: run_flow.sh <year> <starting year>
# n8n lives in a disk image beside the historian's folder on the external disk (n8n-rag.sparseimage, mounted as the
# volume « n8n »); the workflow is imported from the skill's assets at each pass, so the file in the repository is the
# one that runs. The boxes read their places from the three FLOW_* variables below.
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: run_flow.sh <year> <starting year>" >&2; exit 2; }
HERE="$(cd "$(dirname "$0")" && pwd)"
# The disk's root from .claude/skills/_lib/places.py (ATLAS_HISTORIEN points elsewhere, for a trial on a copy).
A=$(python3 -I -c 'import sys; sys.path.insert(0, sys.argv[1]); from places import ARCHIVE; print(ARCHIVE)' "$HERE/../../_lib")
N8N_HOME="$(dirname "$(dirname "$A")")/n8n"
[ -d "$N8N_HOME/app" ] || hdiutil attach "$(dirname "$A")/n8n-rag.sparseimage" >/dev/null
export FLOW_PY="$A/outils/py" FLOW_SCRIPTS="$HERE" FLOW_RUN="$N8N_HOME/run"
mkdir -p "$FLOW_RUN"
printf '%s' "$1" > "$FLOW_RUN/year"
printf '%s' "$2" > "$FLOW_RUN/from"
export NODES_EXCLUDE='[]' N8N_USER_FOLDER="$N8N_HOME/app"
N8N="$N8N_HOME/app/node_modules/.bin/n8n"
"$N8N" import:workflow --input="$HERE/../assets/map-flowchart.n8n.json" >/dev/null
"$N8N" execute --id=mapFlowchart0001
