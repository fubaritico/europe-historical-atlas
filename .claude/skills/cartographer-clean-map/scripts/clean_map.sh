#!/bin/zsh
# The cleaning pass of a year's map (the dev, 2026-11-29: borders that do not share their points, white dots between
# neighbours, unclaimed land, « une passe sur toute la carte »). On a COPY of years/<year>-dessin, on the archive disk:
#   1. the defects measured (gaps, overlaps, unshared border points)
#   2. land no territory holds, given to the holders of the sheets inside it, within reach (terres_libres.py)
#   3. ONE partition of every territory, twice (partition.py): no gap, no overlap, each border one line of shared points
#   4. the shapes checked (check_shapes.py = 0), the defects measured again, every territory compared with before
# With --write, and only when 4 passes: the detail is copied to the archive disk, then replaced. The atlas's map is
# made after it by the chain (atlas_from_detail.sh), never by this script.
# usage: clean_map.sh <year> [--write]
set -e
year=$1
K=${0:A:h}
# The disk's root from .claude/skills/_lib/places.py (ATLAS_HISTORIEN points elsewhere, for a trial on a copy).
A=$(python3 -I -c 'import sys; sys.path.insert(0, sys.argv[1]); from places import ARCHIVE; print(ARCHIVE)' $K/../../_lib)
D=$A/workspaces/draw-from-plate/$year/$year-dessin   # the detail lives on Acer since 2026-12-06 (the dev: only the maps in years/)
R=${K:h:h:h:h}
Y=$R/packages/atlas/public/years
P=$A/outils/py
[ -x $P ] || { echo "DISQUE ABSENT — $A"; exit 1 }
BOX=-30,15,75,75
work=$A/workspaces/draw-from-plate/$year/nettoyage-$(date +%Y-%m-%d-%H%M)
mkdir -p $work/copie
cp $D/territories.json $D/registry.json $D/borders.json $work/copie/
echo "== 1. before"; $P $K/mesure.py $work/copie $BOX | head -4
echo "== 2. land held by no territory"; $P $K/terres_libres.py $work/copie --write | grep -E "given|shared|2/3"
echo "== 3. one partition"; $P $K/partition.py $work/copie $BOX --write | grep -E "overlap|gap [0-9]{4,}|sea left|lost|new outline|4/6"
$P $K/partition.py $work/copie $BOX --write | grep -E "lost|points"
echo "== 4. checks"
check=$($P $K/check_shapes.py $work/copie | head -1)
echo "$check"
$P $K/mesure.py $work/copie $BOX | head -4
moved=$($P $K/compare.py $D $work/copie $BOX)
echo "$moved" | grep -E "loses [0-9]{3,}|gains [0-9]{4,}|ABSENT" || true
if echo "$moved" | grep -q "OUTSIDE"; then echo "NOT WRITTEN — a territory outside the set changed"; exit 1; fi
if [ "$check" != "0 shapes that fail" ]; then echo "NOT WRITTEN — $check"; exit 1; fi
if [[ " $* " == *" --write "* ]]; then
  cmp -s $D/registry.json $work/copie/registry.json || { echo "NOT WRITTEN — the registry changed meanwhile"; exit 1 }
  mkdir -p $work/avant && cp $D/*.json $work/avant/
  cp $work/copie/territories.json $D/territories.json
  echo "written $D at $(date +%H:%M:%S) — before kept in $work/avant; next: atlas_from_detail.sh $year"
else
  echo "plan only — the result is in $work/copie"
fi
