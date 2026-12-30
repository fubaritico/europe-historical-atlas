"""Who holds a point in a map (its fill), and the sheets of its year nearby, with their holder. usage: py ici.py <map> lon,lat [lon,lat …]"""
import os as _os
ROOT = _os.path.abspath(_os.path.join(_os.path.dirname(__file__), '..', '..', '..', '..'))   # the repository
import json,sys,math,collections
sys.path.insert(0,ROOT + '/.claude/skills/cartographer-draw-from-plate/scripts')
import compose
from shapely.geometry import Point
d=json.load(open(sys.argv[1]+'/territories.json')); reg={p['id']:p for p in json.load(open(sys.argv[1]+'/registry.json'))['territories']}
F={i:g.buffer(0) for i,g in compose.fills(d,reg).items()}
c = {'cities': compose.year_sheets(d['year'])}   # the export, cut a file a year (CMS-676)
cs=[x for x in c['cities'] if x['date'].get('at',{}).get('year')==d['year']]
for a in sys.argv[2:]:
    x,y=map(float,a.split(',')); p=Point(x,y)
    hold=[i for i,g in F.items() if g.contains(p)]
    print(a,'→',[(i,reg.get(i,{}).get('name'),reg.get(i,{}).get('suzerain'),reg.get(i,{}).get('colour'),reg.get(i,{}).get('rank')) for i in hold] or 'PERSONNE')
    near=[(round(math.hypot((s['place']['lon']-x)*65,(s['place']['lat']-y)*111)),s['place']['name']['fr'],(s.get('holder') or {}).get('name')) for s in cs if abs(s['place']['lon']-x)<1.5 and abs(s['place']['lat']-y)<0.8]
    print('   fiches proches:',sorted(near)[:6])
