"""List the plates of the register of maps that could draw a year, zone by zone, and put them on one page the dev can look at.

  O=/Volumes/Acer/atlas-historien/outils; $O/py planches_candidates.py <year> [--span 45] [--zone france] [--out <dir>]

A plate is a candidate when its dates lie inside [year - span, year + span] (a map « about 1360 » can draw 1400; a map
« 1000-1453 » is an overview of a thousand years, not a plate of a date) and when it sits at level 1 (sovereigns) or 2
(direct vassals) of the register. Output: `<dir>/planches-<year>.html` — thumbnails grouped by zone, each with its atlas,
its page, its dates, its size and whether a graticule is likely (a plate from Poole, Spruner, Droysen, Shepherd, Freeman
prints one) — and the same list as text on stdout. Nothing is chosen here: the dev chooses. Needs pillow.
"""
import argparse
import csv
import html
import os
import re
import sys

REGISTER = '/Volumes/Acer/atlas-historien/cartotheque/registre-des-cartes.tsv'
CARTOTHEQUE = '/Volumes/Acer/atlas-historien'
LEVELS = ('1-souverains', '2-vassaux-directs')
WORKED = ('poole', 'spruner', 'droysen', 'shepherd', 'freeman', 'muir', 'putzger', 'dow')


def level_of(path: str) -> str:
    """Return the level folder of a register path: the folder just above the file (`…/<zone>/<level>/<file>`), whether the plate is filed
    under `cartotheque/<year>/` or under `cartotheque/recul/<period>/`.

    Args:
        path (str): the `fichier` column of the register.

    Returns:
        str: the level folder name, or an empty string when the path has fewer than three parts.
    """
    parts = path.split('/')
    return parts[-2] if len(parts) >= 3 else ''


def is_candidate(row: dict, year: int, span: int, overlap: bool = False) -> bool:
    """Tell whether one register row is a plate of the date, not an overview of centuries.

    Args:
        row (dict): one row of the register (`debut`, `fin`, `fichier`).
        year (int): the year to draw.
        span (int): how far from the year a plate's dates may reach, in years.
        overlap (bool): True keeps a plate whose dates merely overlap [year - span, year + span] (a map « 1180-1461 » that shows 1400);
            False (default) keeps only a plate whose dates lie inside.

    Returns:
        bool: True when both dates are numbers, the level is 1 or 2 and the dates fit the window as `overlap` says.
    """
    try:
        start, end = int(row['debut']), int(row['fin'])
    except ValueError:
        return False
    fits = (start <= year + span and end >= year - span) if overlap else (year - span <= start and end <= year + span)
    return level_of(row['fichier']) in LEVELS and fits


def has_graticule(row: dict) -> bool:
    """Guess from the atlas whether its plates print a graticule (to be checked on the plate itself).

    Args:
        row (dict): one row of the register (`ouvrage`).

    Returns:
        bool: True when the work is one of the 19th-20th century atlases known to print meridians and parallels.
    """
    return any(name in row['ouvrage'].lower() for name in WORKED)


def in_zone(row: dict, zone: str) -> bool:
    """Tell whether a register row belongs to a zone.

    Args:
        row (dict): one row of the register (`zone`).
        zone (str): the zone asked for, or an empty string for every zone.

    Returns:
        bool: True when no zone is asked or the row's zone is that one.
    """
    return not zone or row['zone'] == zone


def read_candidates(year: int, span: int, zone: str = '', overlap: bool = False, public: bool = False, title: str = '') -> list:
    """Read the register and keep the candidates of the year.

    Args:
        year (int): the year to draw.
        span (int): the reach of a plate's dates around the year.
        zone (str): keep only this zone of the register; empty keeps all.
        overlap (bool): see `is_candidate`.
        public (bool): keep only plates in the public domain (the only ones that may be traced).
        title (str): keep only plates whose title matches this regular expression (case ignored); empty keeps all.

    Returns:
        list: the rows, sorted by zone then by start date.
    """
    with open(REGISTER, encoding='utf-8') as f:
        rows = [r for r in csv.DictReader(f, delimiter='\t') if is_candidate(r, year, span, overlap) and in_zone(r, zone)
                and (not public or r['licence'].startswith('domaine public')) and (not title or re.search(title, r['titre'], re.I))]
    return sorted(rows, key=lambda r: (r['zone'], int(r['debut']), r['fichier']))


def thumbnail(src: str, dst: str) -> None:
    """Write a 420-pixel-wide thumbnail of a plate.

    Args:
        src (str): the plate's image path.
        dst (str): where the thumbnail goes.
    """
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    with Image.open(src) as im:
        im = im.convert('RGB')
        im.thumbnail((420, 420))
        im.save(dst, 'JPEG', quality=70)


def main() -> None:
    """Write the page and print the list."""
    ap = argparse.ArgumentParser()
    ap.add_argument('year', type=int)
    ap.add_argument('--span', type=int, default=45)
    ap.add_argument('--overlap', action='store_true', help='keep a plate whose dates overlap the window, not only those inside it')
    ap.add_argument('--public', action='store_true', help='only plates in the public domain (the ones that may be traced)')
    ap.add_argument('--title', default='', help='regular expression the title must match')
    ap.add_argument('--zone', default='', help='one zone of the register (france, iberie, …); default: all')
    ap.add_argument('--out', default=f'{CARTOTHEQUE}/cartes')
    a = ap.parse_args()
    rows = read_candidates(a.year, a.span, a.zone, a.overlap, a.public, a.title)
    out = os.path.join(a.out, f'planches-{a.year}' + (f'-{a.zone}' if a.zone else '') + ('-' + re.sub('[^a-z]+', '', a.title.lower())[:12] if a.title else ''))
    os.makedirs(os.path.join(out, 'vignettes'), exist_ok=True)
    body, zone = [], None
    for i, r in enumerate(rows):
        if r['zone'] != zone:
            zone = r['zone']
            body.append(f'<h2>{html.escape(zone)}</h2>')
        src = os.path.join(CARTOTHEQUE, r['fichier'])
        thumb = os.path.join(out, 'vignettes', f'{i:03d}.jpg')
        try:
            thumbnail(src, thumb)
        except (OSError, ValueError) as e:
            print(f'vignette impossible : {r["fichier"]} ({e})', file=sys.stderr)
            continue
        grid = 'grille probable' if has_graticule(r) else 'grille à vérifier'
        body.append(
            f'<figure><img src="vignettes/{i:03d}.jpg"><figcaption><b>{i:03d}</b> {html.escape(r["titre"])}<br>'
            f'{html.escape(r["auteur"])} — {r["debut"]}-{r["fin"]} — {r["largeur"]}×{r["hauteur"]} — {grid}<br>'
            f'<small>{html.escape(r["fichier"])}</small></figcaption></figure>')
        print(f'{i:03d}\t{r["zone"]}\t{r["debut"]}-{r["fin"]}\t{r["titre"]}')
    page = os.path.join(out, 'index.html')
    with open(page, 'w', encoding='utf-8') as f:
        f.write('<meta charset="utf-8"><style>body{font:14px sans-serif;margin:20px}figure{display:inline-block;width:430px;'
                'vertical-align:top;margin:8px}img{width:420px;border:1px solid #888}h2{border-bottom:2px solid #444}</style>'
                f'<h1>Planches candidates pour {a.year} (± {a.span} ans)</h1>' + '\n'.join(body))
    print(f'page : {page}', file=sys.stderr)


if __name__ == '__main__':
    main()
