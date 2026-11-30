#!/usr/bin/env python3
"""Every text style of Claude Design's planches, grouped into roles, with where each is used.

    python3 extract.py <planches dir> <out dir>

Reads each planche's CSS (`<style>` blocks), resolves each rule's font — the `font` shorthand or its longhands — and its
letter-spacing, text-transform and colour. Writes <out dir>/styles.json (every rule) and <out dir>/styles.md: the styles
grouped by family × italic × capitals, each with its sizes, weights, spacings, how often and in which selectors.
A style under 6 px is a scaled thumbnail of a screen (a planche of planches), left out.
"""
import json
import os
import re
import sys
from collections import defaultdict

FONT = re.compile(
    r"^(?P<style>italic\s+|normal\s+)?(?P<weight>\d{3}\s+|bold\s+)?(?P<size>[\d.]+px)(?:/(?P<lh>[\d.]+(?:px)?))?\s+(?P<family>.+)$"
)


def declarations(body):
    """The declarations of a rule, as a dict."""
    out = {}
    for part in body.split(';'):
        if ':' in part:
            k, v = part.split(':', 1)
            out[k.strip()] = v.strip()
    return out


def style_of(decl):
    """A rule's text style, or None when it sets no font."""
    font, family = decl.get('font'), decl.get('font-family')
    if font:
        m = FONT.match(font)
        if not m:
            return None
        italic = (m['style'] or '').strip() == 'italic'
        weight = (m['weight'] or '400').strip().replace('bold', '700')
        size, lh, family = m['size'], m['lh'], m['family']
    elif family:
        italic = decl.get('font-style') == 'italic'
        weight, size, lh = decl.get('font-weight', '400'), decl.get('font-size'), decl.get('line-height')
    else:
        return None
    family = family.split(',')[0].strip("'\" ")
    # A size in plain px under 6 is a thumbnail; a computed one (clamp(), em) is kept as written.
    if size and re.fullmatch(r'[\d.]+px', size) and float(size[:-2]) < 6:
        return None
    return {
        'family': family,
        'italic': italic,
        'weight': weight,
        'size': size,
        'line_height': lh,
        'letter_spacing': decl.get('letter-spacing', ''),
        'transform': decl.get('text-transform', ''),
        'colour': decl.get('color', ''),
    }


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    rules = []
    for f in sorted(os.listdir(src)):
        if not f.endswith('.html'):
            continue
        s = open(os.path.join(src, f)).read()
        css = ''.join(re.findall(r'<style[^>]*>(.*?)</style>', s, re.S))
        css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
        for sel, body in re.findall(r'([^{}]+)\{([^{}]*)\}', css):
            st = style_of(declarations(body))
            if st:
                rules.append({**st, 'selector': ' '.join(sel.split()), 'planche': f})
    json.dump(rules, open(os.path.join(out, 'styles.json'), 'w'), ensure_ascii=False, indent=1)
    groups = defaultdict(list)
    for r in rules:
        caps = r['transform'] == 'uppercase'
        groups[(r['family'], r['italic'], caps)].append(r)
    lines = ['# Les styles de texte des planches de Claude Design', '',
             f'{len(rules)} règles qui posent une police, dans {len({r["planche"] for r in rules})} planches.', '']
    for (family, italic, caps), rs in sorted(groups.items(), key=lambda kv: -len(kv[1])):
        lines.append(f'## {family}{" italique" if italic else ""}{" — capitales" if caps else ""} ({len(rs)} règles)')
        lines.append('')
        lines.append('| taille | graisse | interligne | espacement | règles | exemples de sélecteurs |')
        lines.append('| --- | --- | --- | --- | --- | --- |')
        combos = defaultdict(list)
        for r in rs:
            combos[(r['size'] or 'hérité', r['weight'], r['line_height'] or '', r['letter_spacing'])].append(r)
        def size_key(kv):
            size = kv[0][0]
            return float(size[:-2]) if re.fullmatch(r'[\d.]+px', size) else 0.0
        for (size, weight, lh, ls), cs in sorted(combos.items(), key=size_key):
            sels = sorted({c['selector'] for c in cs})[:3]
            lines.append(f'| {size} | {weight} | {lh} | {ls} | {len(cs)} | {"; ".join("`" + x[:40] + "`" for x in sels)} |')
        lines.append('')
    open(os.path.join(out, 'styles.md'), 'w').write('\n'.join(lines))
    print(f'{len(rules)} règles, {len(groups)} familles × italique × capitales')


if __name__ == '__main__':
    main()
