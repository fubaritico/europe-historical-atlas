"""Who changed between two maps: a territory outside the box changed (must not), a territory that lost a lot. usage: py compare.py <before> <after> lon0,lat0,lon1,lat1"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json,sys
sys.path.insert(0,ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
from shapely.geometry import box
B=box(*[float(x) for x in sys.argv[3].split(',')])
a=compose.fills(json.load(open(sys.argv[1]+'/territories.json')),{}); b=compose.fills(json.load(open(sys.argv[2]+'/territories.json')),{})
ids={i for i,g in a.items() if g.buffer(0).intersects(B)}
for i in sorted(set(a)|set(b)):
    ga,gb=a.get(i),b.get(i)
    if ga is None or gb is None: print('ABSENT',i); continue
    ga,gb=ga.buffer(0),gb.buffer(0)
    lost=ga.difference(gb).area*111*75; gain=gb.difference(ga).area*111*75
    if i not in ids and (lost>0.01 or gain>0.01): print('OUTSIDE THE SET, CHANGED',i,round(lost,1),round(gain,1))
    elif lost>30 or gain>300: print('  ',i,'loses',round(lost),'km², gains',round(gain))
