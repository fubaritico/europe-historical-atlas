"""Check the external drive against its model (modele.json): every entry of /Volumes/Acer/atlas-historien is either named by
the model, matched by one of its patterns, or a deviation. Reports, never fixes: a deviation is decided with the dev
(the dev, 2026-12-13: « si une exception émerge, là on doit décider ensemble »).

usage: outils/py verifier_disque.py [--root <path>] [--arbo [depth]] [--modele]
  (none)     the check: deviations by kind, exit 1 when there is one
  --arbo N   the drive's tree to depth N (3 by default), repeated folders of one pattern folded into one line
  --modele   the model, as a tree
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json
import os
import re
import sys
import unicodedata

MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "modele.json")
ROOT = ARCHIVE


def is_noise(name):
    """macOS noise on exFAT (._twins, .DS_Store), ignored everywhere.

    Args:
        name (str): an entry name.

    Returns:
        bool: True when it must be ignored.
    """
    return name.startswith("._") or name == ".DS_Store"


def entries(path):
    """The entries of a folder, noise left out, sorted.

    Args:
        path (str): a folder.

    Returns:
        list[str]: its entry names.
    """
    # the drive writes accents decomposed (NFD), the model composed (NFC): compared in one form
    return sorted(unicodedata.normalize("NFC", n) for n in os.listdir(path) if not is_noise(n))


def size(path):
    """The size of a file or folder, in bytes.

    Args:
        path (str): a path.

    Returns:
        int: the bytes it holds.
    """
    if not os.path.isdir(path):
        return os.path.getsize(path)
    return sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(path) for f in fs)


def pattern_for(node, name, is_dir):
    """The first pattern of a node that an entry matches.

    Args:
        node (dict): a model node.
        name (str): the entry's name.
        is_dir (bool): whether the entry is a folder.

    Returns:
        dict | None: the pattern, or None.
    """
    for p in node.get("patterns", []):
        kind = p.get("type", "any")
        if kind != "any" and (kind == "dir") != is_dir:
            continue
        if re.search(p["re"], name):
            return p
    return None


def check(path, node, rel, out):
    """Walk one folder against its node; append every deviation to `out`.

    Args:
        path (str): the folder on the drive.
        node (dict): its model node.
        rel (str): its path relative to the root, for the report.
        out (list): the deviations, (kind, path, detail).
    """
    names = entries(path)
    for req in node.get("required", []):
        if req not in names:
            out.append(("MANQUE", rel or "/", req))
    if node.get("open"):
        return
    for name in names:
        full = os.path.join(path, name)
        is_dir = os.path.isdir(full) and not name.endswith(".sparsebundle")
        child_rel = f"{rel}/{name}" if rel else name
        if is_dir and name in node.get("dirs", {}):
            sub = node["dirs"][name]
            if sub.get("purge") and entries(full):
                out.append(("À VIDER", child_rel, f"{size(full) / 1e6:.0f} Mo"))
            check(full, sub, child_rel, out)
        elif name in node.get("files", {}) or (name in node.get("dirs", {}) and not is_dir):
            continue
        else:
            p = pattern_for(node, name, is_dir)
            if p is None:
                out.append(("HORS MODÈLE", child_rel, "dossier" if is_dir else "fichier"))
            else:
                if p.get("purge"):
                    out.append(("À VIDER", child_rel, f"{size(full) / 1e6:.0f} Mo"))
                if is_dir:
                    check(full, p.get("node", {"open": True}), child_rel, out)


def arbo(path, node, depth, indent, lines):
    """The drive's tree, a pattern's many folders folded into one line.

    Args:
        path (str): the folder.
        node (dict): its model node ({} when outside the model).
        depth (int): how many levels are left to show.
        indent (str): the line's prefix.
        lines (list[str]): the tree, appended to.
    """
    if depth == 0:
        return
    names = entries(path)
    folded = {}
    for name in names:
        full = os.path.join(path, name)
        is_dir = os.path.isdir(full) and not name.endswith(".sparsebundle")
        known = name in node.get("dirs", {}) or name in node.get("files", {})
        p = None if known else pattern_for(node, name, is_dir)
        if p is not None and is_dir and len([n for n in names if pattern_for(node, n, True) is p]) > 6:
            folded.setdefault(p["d"], []).append(name)
            continue
        mark = "" if (known or p is not None or node.get("open")) else "   ← HORS MODÈLE"
        lines.append(f"{indent}{name}{'/' if is_dir else ''}{mark}")
        if is_dir and not node.get("open"):
            sub = node.get("dirs", {}).get(name) or (p.get("node") if p else None) or {}
            arbo(full, sub, depth - 1, indent + "    ", lines)
    for d, group in folded.items():
        lines.append(f"{indent}<{d}>/ ×{len(group)} ({group[0]} … {group[-1]})")


def modele(node, name, indent, lines):
    """The model as a tree.

    Args:
        node (dict): a model node.
        name (str): its name.
        indent (str): the line's prefix.
        lines (list[str]): the tree, appended to.
    """
    tags = [t for t, on in (("contenu libre", node.get("open")), ("à vider à la fin", node.get("purge"))) if on]
    req = f" — obligatoire : {', '.join(node['required'])}" if node.get("required") else ""
    lines.append(f"{indent}{name}  {node.get('d', '')}{' [' + ', '.join(tags) + ']' if tags else ''}{req}")
    for f, d in node.get("files", {}).items():
        lines.append(f"{indent}    {f}  {d}")
    for n, sub in node.get("dirs", {}).items():
        modele(sub, n + "/", indent + "    ", lines)
    for p in node.get("patterns", []):
        sub = dict(p.get("node", {}), d=p["d"], purge=p.get("purge"))
        modele(sub, f"<{p['re']}>{'/' if p.get('type') != 'file' else ''}", indent + "    ", lines)


def main(argv):
    """Run the check, the tree or the model."""
    root = argv[argv.index("--root") + 1] if "--root" in argv else ROOT
    model = json.load(open(MODEL, encoding="utf-8"))
    if not os.path.isdir(root):
        print(f"DISQUE ABSENT — {root} introuvable : branche le disque Acer.")
        return 1
    if "--modele" in argv:
        lines = []
        modele(model, root + "/", "", lines)
        print("\n".join(lines))
        return 0
    if "--arbo" in argv:
        i = argv.index("--arbo")
        depth = int(argv[i + 1]) if i + 1 < len(argv) and argv[i + 1].isdigit() else 3
        lines = [root + "/"]
        arbo(root, model, depth, "    ", lines)
        print("\n".join(lines))
        return 0
    out = []
    check(root, model, "", out)
    if not out:
        print("disque externe : conforme au modèle (0 écart)")
        return 0
    order = {"HORS MODÈLE": 0, "MANQUE": 1, "À VIDER": 2}
    print(f"disque externe : {len(out)} écart(s) au modèle — à décider avec le dev, rien n'est corrigé seul")
    for kind in sorted({k for k, _, _ in out}, key=order.get):
        rows = [r for r in out if r[0] == kind]
        print(f"\n{kind} ({len(rows)})")
        for _, p, d in rows:
            print(f"  {p}  ({d})")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
