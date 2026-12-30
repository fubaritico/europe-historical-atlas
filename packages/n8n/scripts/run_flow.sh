#!/bin/bash
# One pass of the map flowchart in n8n, nobody at the keyboard: run_flow.sh <year> <starting year>
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: run_flow.sh <year> <starting year>" >&2; exit 2; }
source "$(cd "$(dirname "$0")" && pwd)/env.sh"
printf '%s' "$1" > "$FLOW_RUN/year"
printf '%s' "$2" > "$FLOW_RUN/from"
"$N8N" execute --id=mapFlowchart0001
