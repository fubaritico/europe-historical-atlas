"""The working space of a projection run: every intermediate file is registered when it is made, and the run's end removes
exactly those — nothing remembered, nothing guessed (the dev, 2026-12-10: "c'est le script qui nettoie").

    ws = Workspace('/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/iberie-1400')
    mask = ws.work('masque-jaune.png')           # <root>/.travail/masque-jaune.png — an intermediate, registered
    plan = ws.deliver('territories.json')           # <root>/territories.json — a deliverable, registered, kept
    ...
    ws.finish(ok=True)                           # deletes the registered intermediates, its `._` twins, the empty .travail/,
                                                 # writes <root>/manifest.json (what stays, with sizes and sha256; what went)

Rules, all enforced here and tested: a name is a plain relative path (no `..`, no absolute path); only registered files are
deleted, and only inside `<root>/.travail/`; a file found there that nothing registered is LEFT and said; with ok=False
nothing is deleted (the intermediates are what the failure is read from) and the folder is named. Standard library only.
"""
import hashlib
import json
import os
import sys

WORK = '.travail'
MANIFEST = 'manifest.json'


class WorkspaceError(Exception):
    """Raised when a name would leave the workspace or a deletion would leave `.travail/`."""


def _plain(name: str) -> str:
    """Check that a name is a plain relative path.

    Args:
        name (str): the name given to `Workspace.work` or `Workspace.deliver`.

    Returns:
        str: the name unchanged.

    Raises:
        WorkspaceError: if it is empty, absolute or contains '..'.
    """
    if not name or os.path.isabs(name) or '..' in name.replace('\\', '/').split('/'):
        raise WorkspaceError('nom refusé : %r' % name)
    return name


def _inside(path: str, folder: str) -> bool:
    """Test containment with symbolic links resolved.

    Args:
        path (str): the path to test.
        folder (str): the folder it must lie in.

    Returns:
        bool: True when `path` is `folder` or lies under it.
    """
    path, folder = os.path.realpath(path), os.path.realpath(folder)
    return path == folder or path.startswith(folder + os.sep)


def _sha256(path: str) -> str:
    """Hash a file.

    Args:
        path (str): the file.

    Returns:
        str: its sha256 as 64 hexadecimal characters, read by 1 MiB blocks.
    """
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


class Workspace:
    """A run's folder: deliverables at its root, registered intermediates under `.travail/`, deleted by the run's end.

    Attributes:
        root (str): absolute path of the run's folder.
        work_dir (str): `<root>/.travail`.
        deliverables (list[str]): paths registered to stay.
        intermediates (list[str]): paths registered for deletion.
    """

    def __init__(self, root: str):
        """Create the folder and its `.travail/`.

        Args:
            root (str): the run's folder; created if missing.
        """
        self.root = os.path.abspath(root)
        self.work_dir = os.path.join(self.root, WORK)
        self.deliverables, self.intermediates = [], []
        os.makedirs(self.work_dir, exist_ok=True)

    def work(self, name: str) -> str:
        """Register an intermediate and return its path.

        Args:
            name (str): a plain relative path under `.travail/` (sub-folders are created).

        Returns:
            str: the absolute path.

        Raises:
            WorkspaceError: if the name is not plain.
        """
        path = os.path.join(self.work_dir, _plain(name))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if path not in self.intermediates:
            self.intermediates.append(path)
        return path

    def deliver(self, name: str) -> str:
        """Register a deliverable and return its path.

        Args:
            name (str): a plain relative path under the root.

        Returns:
            str: the absolute path.

        Raises:
            WorkspaceError: if the name is not plain.
        """
        path = os.path.join(self.root, _plain(name))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if path not in self.deliverables:
            self.deliverables.append(path)
        return path

    def finish(self, ok: bool) -> dict:
        """End the run.

        With ok=True: deletes every registered intermediate and its `._` twin, removes the emptied folders, leaves and names any file nothing registered, and writes manifest.json. With ok=False: deletes nothing and names the folder.

        Args:
            ok (bool): whether the run succeeded.

        Returns:
            dict: {'kept': deliverables, 'removed': intermediates deleted, 'left': files found and not deleted}, paths relative to the root.

        Raises:
            WorkspaceError: if a registered intermediate resolves outside `.travail/` (for example through a symbolic link).
        """
        rel = lambda p: os.path.relpath(p, self.root)
        if not ok:
            print('ÉCHEC : rien n\'est effacé, les fichiers de travail sont dans %s' % self.work_dir, file=sys.stderr)
            return {'kept': [], 'removed': [], 'left': sorted(rel(p) for p in self.intermediates if os.path.exists(p))}
        removed, left = [], []
        for path in sorted(self.intermediates):
            if not _inside(path, self.work_dir):
                raise WorkspaceError('suppression refusée hors de %s : %s' % (WORK, path))
            if os.path.isfile(path):
                os.remove(path)
                removed.append(rel(path))
            twin = os.path.join(os.path.dirname(path), '._' + os.path.basename(path))
            if os.path.isfile(twin) and _inside(twin, self.work_dir):
                os.remove(twin)
        for folder, _dirs, files in os.walk(self.work_dir):
            left += [rel(os.path.join(folder, f)) for f in files if not f.startswith('._')]
        for folder, _dirs, _files in sorted(os.walk(self.work_dir), key=lambda t: -len(t[0])):
            if _inside(folder, self.work_dir):
                for stray in [f for f in os.listdir(folder) if f.startswith('._')]:
                    if not left:
                        os.remove(os.path.join(folder, stray))
                try:
                    os.rmdir(folder)
                except OSError:
                    pass
        if left:
            print('FICHIERS INCONNUS LAISSÉS dans %s (rien ne les a enregistrés, je ne les efface pas) : %s' % (self.work_dir, ', '.join(left)), file=sys.stderr)
        kept = sorted(self.deliverables)
        manifest = {'kept': [{'file': rel(p), 'bytes': os.path.getsize(p), 'sha256': _sha256(p)} for p in kept if os.path.isfile(p)],
                    'removed': removed, 'left': left}
        with open(os.path.join(self.root, MANIFEST), 'w', encoding='utf-8') as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
        return {'kept': [m['file'] for m in manifest['kept']], 'removed': removed, 'left': left}
