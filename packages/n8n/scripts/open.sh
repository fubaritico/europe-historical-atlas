#!/bin/bash
# The flowchart in n8n's editor, to look at it and to follow a pass box by box: open.sh [<year> <starting year>]
# Then http://localhost:5678/workflow/mapFlowchart0001 — « Execute workflow » there runs a pass for the year given
# here (or the year of the last pass). Stop with ctrl-c, or « npm stop » from another terminal.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/env.sh"
if [ $# -eq 2 ]; then printf '%s' "$1" > "$FLOW_RUN/year"; printf '%s' "$2" > "$FLOW_RUN/from"; fi
echo "The flowchart: http://localhost:5678/workflow/mapFlowchart0001"
exec "$N8N" start
