"""What a research leaves to clean (`/research-find-sources`, step 25), measured and said in the journal: every
`<year>/<zone>/travail/` folder of the archive (the downloads and lots of a research, emptied at its end), and anything
of the historian's still on the internal disk (files/resources/historien/, which no longer holds research since
2026-11-23: the archive disk is the research's workspace). It deletes nothing: the list is shown to the dev, who
grants each deletion. Usage: python3 -I inventory.py"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, REPO  # noqa: E402

import datetime
import pathlib
import sys

ARCHIVE = pathlib.Path(ARCHIVE)
INTERNAL = pathlib.Path(f'{REPO}/files/resources/historien')
STAYS = {'outils', 'LISEZ-MOI.md'}  # the local launchers stay on the internal disk


def say(message):
    """Print one dated line and append it to the research journal the dev follows (copied from research_log.py)."""
    line = '%s  [%s]  %s' % (datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), __import__('os').environ.get('ATLAS_WHO', 'historien'), message)
    print(line, flush=True)
    with (ARCHIVE / 'workspaces/bulk-entry/research-log' / ('%s.log' % (__import__('os').environ.get('ATLAS_DAY') or __import__('datetime').date.today().isoformat()))).open('a', encoding='utf-8') as out:
        out.write(line + '\n')


def size(path):
    """The bytes of a file, or of every file under a folder."""
    if path.is_file():
        return path.stat().st_size
    return sum(p.stat().st_size for p in path.rglob('*') if p.is_file())


mb = lambda b: '%.0f Mo' % (b / 1e6) if b >= 1e6 else '%.0f Ko' % (b / 1e3)
if not ARCHIVE.is_dir():
    sys.exit('DISQUE ABSENT — %s introuvable : branche le disque Acer.' % ARCHIVE)
rows = [('archive', str(p.relative_to(ARCHIVE)), size(p)) for p in sorted((ARCHIVE / 'workspaces/find-sources').glob('*/*/travail'))
        if any(p.iterdir())]
if INTERNAL.is_dir():
    rows += [('disque interne', str(p.relative_to(INTERNAL.parent)), size(p)) for p in sorted(INTERNAL.iterdir())
             if p.name not in STAYS]
lines = ['# Ce qui reste à nettoyer', '', '> Écrit par `inventory.py` le %s, mesuré. Rien n\'est supprimé sans '
         'l\'accord du dev.' % datetime.date.today().isoformat(), '', '| où | élément | taille |', '| --- | --- | --- |']
lines += ['| %s | `%s` | %s |' % (where, name, mb(s)) for where, name, s in rows]
lines += ['| **total** | | **%s** |' % mb(sum(s for _, _, s in rows)), '']
(ARCHIVE / 'a-nettoyer.md').write_text('\n'.join(lines), encoding='utf-8')
say('nettoyage : %d éléments, %s en tout — la liste est dans atlas-historien/a-nettoyer.md'
    % (len(rows), mb(sum(s for _, _, s in rows))))
