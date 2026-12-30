#!/bin/bash
# What every launch of the flowchart needs, sourced by run_flow.sh (a pass, nobody at the keyboard) and open.sh (n8n's
# editor). The project is this folder; n8n itself — its modules, its base, the history of its runs — is in a mountable
# disk image beside the historian's folder on the external disk (n8n-rag.sparseimage, mounted as the volume « n8n »).
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT="$(dirname "$HERE")"
# The disk's root from .claude/skills/_lib/places.py (ATLAS_HISTORIEN points elsewhere, for a trial on a copy).
A=$(python3 -I -c 'import sys; sys.path.insert(0, sys.argv[1]); from places import ARCHIVE; print(ARCHIVE)' "$PROJECT/../../.claude/skills/_lib")
N8N_HOME="$(dirname "$(dirname "$A")")/n8n"
IMAGE="$(dirname "$A")/n8n-rag.sparseimage"
if [ ! -d "$N8N_HOME/app" ] && ! hdiutil attach "$IMAGE" >/dev/null; then
  # Lived on 2026-12-30: after the external disk went away and came back, the image stays attached without its volume.
  echo "The n8n image does not mount: $IMAGE" >&2
  echo "If « hdiutil info » lists it, detach it (hdiutil detach <its /dev/disk>), then launch again." >&2
  exit 1
fi
N8N="$N8N_HOME/app/node_modules/.bin/n8n"
[ -x "$N8N" ] || { echo "n8n is not in the image: $N8N" >&2; exit 1; }
# The boxes read their places from these three: the disk's Python, this folder, and the pass's year and starting year.
export FLOW_PY="$A/outils/py" FLOW_SCRIPTS="$HERE" FLOW_RUN="$N8N_HOME/run"
mkdir -p "$FLOW_RUN"
export N8N_LISTEN_ADDRESS=127.0.0.1 NODES_EXCLUDE='[]' N8N_USER_FOLDER="$N8N_HOME/app"
# Imported at each launch, so that the file of this project is the one n8n shows and runs.
"$N8N" import:workflow --input="$PROJECT/workflows/map-flowchart.n8n.json" >/dev/null
