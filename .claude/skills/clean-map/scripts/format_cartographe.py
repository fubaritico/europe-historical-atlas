"""Write a year's JSON the way the Cartographer writes it (2-space indent, an array of scalars on one line, any other array
one item a line), so a diff of his file shows only what was added. usage: py format_cartographe.py <file.json>…"""
import sys, json
from decimal import Decimal
def num(x):   # as JavaScript writes it: no exponent above 1e-7 (Python writes 5.9e-05, JS 0.000059)
    if isinstance(x, float) and x != 0 and 1e-7 <= abs(x) < 1e-4: return format(Decimal(repr(x)), 'f')
    return json.dumps(x, ensure_ascii=False)
def fmt(v, ind=0):
    p = '  ' * ind
    if isinstance(v, dict):
        if not v: return '{}'
        return '{\n' + ',\n'.join(f'{p}  {json.dumps(k, ensure_ascii=False)}: {fmt(x, ind + 1)}' for k, x in v.items()) + '\n' + p + '}'
    if isinstance(v, list):
        if not v: return '[]'
        if all(not isinstance(x, (dict, list)) for x in v): return '[' + ', '.join(num(x) for x in v) + ']'
        return '[\n' + ',\n'.join(p + '  ' + fmt(x, ind + 1) for x in v) + '\n' + p + ']'
    return num(v)
for f in sys.argv[1:]:
    text = fmt(json.load(open(f))) + '\n'   # read whole first: opening for writing empties the file
    open(f, 'w').write(text); print('formatted', f)
