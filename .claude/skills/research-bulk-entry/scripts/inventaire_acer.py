"""The inventory of the historians' disk (/Volumes/Acer/atlas-historien): every folder down to a depth, measured (size,
files), classed by its name (a copy made during an action, a pass of the chain, a research's work, a book…), with its
fiche.md or not, and the count of scripts and notes that still cite its path — the one fact that says whether moving or
deleting it breaks something. It deletes nothing: it writes INVENTAIRE.tsv (one row a folder) and INVENTAIRE.md (the
totals by class and the candidates) at the disk's root, for the dev to choose. Written 12/12/2026 at his request: « on a
juste une accumulation de dossiers … des copies faites lors d'une action … ne sont pas enlevées ».

  python3 -I inventaire_acer.py [--depth N] [--root <dir>] [--cite <dir>…]
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, REPO  # noqa: E402

import argparse
import datetime
import os
import pathlib
import re
import sys

ROOT = pathlib.Path(ARCHIVE)
REPO = pathlib.Path(REPO)
CITE_EXT = {'.py', '.sh', '.json', '.jsonl', '.md', '.mjs', '.ts', '.tsv', '.txt', '.yaml', '.yml'}
CITE_MAX = 2_000_000  # a file bigger than this is data (a book's text, a map), not a script or a note
SKIP_CITE = re.compile(r'/(livres|transcripts)/[^/]+/texte|/oracle/data/|/node_modules/|/\.git/')
DATE = r'\d{4}-\d{2}-\d{2}(-\d{4})?'
CLASSES = [  # (class, pattern on the folder's name), first match wins
    ('copie-d-action', re.compile(r'(^|[.\-_])(avant|before|apres|after|copie|copy|main-copy|backup|sauvegarde|fin-de-session|'
                                  r'vierge|old|ancien)([.\-_]|$)', re.I)),
    ('passage-de-chaine', re.compile(r'^(run|nettoyage|compression|debris|atlas|atlas-candidate|lissage|essai)-' + DATE)),
    ('doublon', re.compile(r'doublon', re.I)),
    ('travail', re.compile(r'^(travail|work|_travail)$')),
    ('date', re.compile(r'(^|-)' + DATE + r'$')),
]


def classify(name):
    """The class of a folder by its name; 'autre' when nothing matches.

    Args:
        name: The folder's own name.

    Returns:
        One of the CLASSES' names, or 'autre'.
    """
    for label, pattern in CLASSES:
        if pattern.search(name):
            return label
    return 'autre'


def measure(path):
    """The bytes and the number of files under a folder (unreadable entries skipped and counted).

    Args:
        path: The folder.

    Returns:
        (bytes, files, unreadable).
    """
    total = files = bad = 0
    for dirpath, _, names in os.walk(path, onerror=lambda e: None):
        for n in names:
            try:
                total += os.lstat(os.path.join(dirpath, n)).st_size
                files += 1
            except OSError:
                bad += 1
    return total, files, bad


def corpus(dirs):
    """The text of every script and note under the given folders, for the citation count.

    Args:
        dirs: Folders to read (the disk, the repository's .claude and files).

    Returns:
        A list of (path, text).
    """
    out = []
    for d in dirs:
        for dirpath, dirnames, names in os.walk(d, onerror=lambda e: None):
            dirnames[:] = [x for x in dirnames if not x.startswith('.') or x == '.claude']
            for n in names:
                p = os.path.join(dirpath, n)
                if n.startswith('._') or os.path.splitext(n)[1] not in CITE_EXT or SKIP_CITE.search(p):
                    continue
                try:
                    if os.path.getsize(p) > CITE_MAX:
                        continue
                    out.append((p, open(p, encoding='utf-8', errors='replace').read()))
                except OSError:
                    continue
    return out


def cited_by(rel, texts, own):
    """The files outside the folder itself that name its path relative to the disk's root.

    Args:
        rel: The folder's path relative to the root (e.g. "cartes/1200/hre").
        texts: The corpus.
        own: The folder's absolute path (its own files do not count).

    Returns:
        The citing paths.
    """
    needle = rel.rstrip('/')
    return [p for p, t in texts if needle in t and not p.startswith(own + '/')]


def folders(root, depth):
    """Every folder down to `depth` levels under the root (hidden and AppleDouble entries skipped).

    Args:
        root: The disk's root.
        depth: How many levels.

    Returns:
        A list of paths.
    """
    out, level = [], [root]
    for _ in range(depth):
        nxt = []
        for d in level:
            try:
                for e in sorted(d.iterdir()):
                    if e.is_dir() and not e.name.startswith(('.', '$')):
                        out.append(e)
                        nxt.append(e)
            except OSError:
                continue
        level = nxt
    return out


def main(argv=None):
    """Measure, class, count the citations, write the two files.

    Args:
        argv: The command line (tests pass their own).

    Returns:
        The exit code.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('--depth', type=int, default=3)
    ap.add_argument('--root', default=str(ROOT))
    ap.add_argument('--cite', nargs='*', default=None)
    a = ap.parse_args(argv)
    root = pathlib.Path(a.root)
    if not root.is_dir():
        print('DISQUE ABSENT — %s introuvable : branche le disque Acer.' % root, file=sys.stderr)
        return 1
    texts = corpus(a.cite if a.cite is not None else [str(root), str(REPO / '.claude'), str(REPO / 'files')])
    rows = []
    for f in folders(root, a.depth):
        rel = str(f.relative_to(root))
        size, files, bad = measure(f)
        cites = cited_by(rel, texts, str(f))
        rows.append({'chemin': rel, 'niveau': rel.count('/') + 1, 'classe': classify(f.name), 'octets': size, 'fichiers': files,
                     'illisibles': bad, 'fiche': (f / 'fiche.md').is_file() or (f / 'README.md').is_file(),
                     'citations': len(cites), 'cite_par': ' ; '.join(sorted({c.replace(str(root) + '/', '') for c in cites})[:3])})
    write(root, rows)
    return 0


def mo(b):
    """Bytes in Mo or Go, for a person."""
    return '%.1f Go' % (b / 1e9) if b >= 1e9 else '%.0f Mo' % (b / 1e6)


def write(root, rows):
    """INVENTAIRE.tsv (every row) and INVENTAIRE.md (totals and candidates) at the root.

    Args:
        root: The disk's root.
        rows: The measured folders.
    """
    cols = ['chemin', 'niveau', 'classe', 'octets', 'fichiers', 'illisibles', 'fiche', 'citations', 'cite_par']
    with open(root / 'INVENTAIRE.tsv', 'w', encoding='utf-8') as out:
        out.write('\t'.join(cols) + '\n')
        for r in rows:
            out.write('\t'.join(str(r[c]) for c in cols) + '\n')
    top = [r for r in rows if r['niveau'] == 1]
    # a candidate is a copy or a pass that nothing cites, counted once (not inside another candidate)
    cand, seen = [], []
    for r in sorted(rows, key=lambda r: r['chemin']):
        if r['classe'] in ('copie-d-action', 'passage-de-chaine', 'doublon') and r['citations'] == 0 \
                and not any(r['chemin'].startswith(s + '/') for s in seen):
            cand.append(r)
            seen.append(r['chemin'])
    keep = [r for r in rows if r['classe'] in ('copie-d-action', 'passage-de-chaine', 'doublon') and r['citations'] > 0]
    nofiche = [r for r in rows if r['niveau'] <= 2 and not r['fiche']]
    today = datetime.date.today().isoformat()
    L = ['# Inventaire d\'Acer — %s' % today, '',
         '> Écrit par `.claude/skills/research-bulk-entry/scripts/inventaire_acer.py`, mesuré ; **rien n\'est effacé** : le dev choisit. Le détail, dossier par '
         'dossier : `INVENTAIRE.tsv`.', '',
         '## Les dossiers de la racine', '', '| dossier | taille | fichiers | fiche |', '| --- | --- | --- | --- |']
    L += ['| `%s` | %s | %d | %s |' % (r['chemin'], mo(r['octets']), r['fichiers'], 'oui' if r['fiche'] else '**non**')
          for r in sorted(top, key=lambda r: -r['octets'])]
    L += ['', '## Candidats à l\'effacement — copies d\'action, passages de chaîne, doublons que rien ne cite', '',
          '**%d dossiers, %s.**' % (len(cand), mo(sum(r['octets'] for r in cand))), '', '| dossier | classe | taille |', '| --- | --- | --- |']
    L += ['| `%s` | %s | %s |' % (r['chemin'], r['classe'], mo(r['octets'])) for r in sorted(cand, key=lambda r: -r['octets'])]
    L += ['', '## Copies encore citées — à ne pas effacer avant d\'avoir repointé qui les cite', '', '| dossier | cité par |', '| --- | --- |']
    L += ['| `%s` | %s |' % (r['chemin'], r['cite_par']) for r in keep]
    L += ['', '## Dossiers sans fiche (deux premiers niveaux)', '', '%d dossiers : %s' % (
        len(nofiche), ', '.join('`%s`' % r['chemin'] for r in nofiche[:80]) + (' …' if len(nofiche) > 80 else ''))]
    (root / 'INVENTAIRE.md').write_text('\n'.join(L) + '\n', encoding='utf-8')
    print('%d dossiers ; candidats %d (%s) ; copies citées %d ; sans fiche %d' % (
        len(rows), len(cand), mo(sum(r['octets'] for r in cand)), len(keep), len(nofiche)))


if __name__ == '__main__':
    sys.exit(main())
