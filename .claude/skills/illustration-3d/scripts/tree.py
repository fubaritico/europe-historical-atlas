"""Keep the illustration-3d tree in its shape (files/resources/illustration-3d/README.md).

    python3 -I tree.py new <city> <year>   copy template/ into cities/<city>/<year>/
    python3 -I tree.py check               list every deviation from the rules; exit 1 if any

Run from the repository's root, or pass --root <path to illustration-3d>.
"""

import re
import shutil
import sys
from pathlib import Path

DEFAULT_ROOT = Path("files/resources/illustration-3d")
CITY = re.compile(r"^[a-z]+(-[a-z]+)*$")
YEAR = re.compile(r"^\d{4}$")
PASS = re.compile(r"^v\d{2}$")
RENDER = re.compile(r"^(?P<city>[a-z-]+)-(?P<year>\d{4})_vue-[a-z0-9-]+_soleil-[a-z-]+_(?P<pass>v\d{2})\.png$")
SCENE = re.compile(r"^(?P<city>[a-z-]+)-(?P<year>\d{4})_(?P<pass>v\d{2})\.blend$")


def template_dirs(root: Path) -> set:
    """The folders every year must hold.

    Args:
        root: the illustration-3d folder.

    Returns:
        The names of the folders of template/.
    """
    return {p.name for p in (root / "template").iterdir() if p.is_dir()}


def new(root: Path, city: str, year: str) -> int:
    """Start a scene by copying template/ into cities/<city>/<year>/.

    Args:
        root: the illustration-3d folder.
        city: lower case, words joined by hyphens.
        year: four digits.

    Returns:
        0 when created, 1 when refused (bad name, scene already there).
    """
    if not CITY.match(city) or not YEAR.match(year):
        print(f"refused: « {city} » must be lower case with hyphens, « {year} » four digits", file=sys.stderr)
        return 1
    target = root / "cities" / city / year
    if target.exists():
        print(f"refused: {target} already exists", file=sys.stderr)
        return 1
    shutil.copytree(root / "template", target)
    city_readme = root / "cities" / city / "README.md"
    if not city_readme.exists():
        city_readme.write_text(f"# {city}\n\n## Years\n\n## What stays from one year to the next\n")
    print(f"created {target}")
    return 0


def check(root: Path) -> int:
    """Print every deviation of the tree from its model.

    Args:
        root: the illustration-3d folder.

    Returns:
        0 when the tree is in its model, 1 otherwise.
    """
    faults = []
    expected = template_dirs(root)
    for top in root.iterdir():
        if top.name not in {"README.md", "common", "template", "cities", ".DS_Store"}:
            faults.append(f"out of the model at the root: {top.name}")
    for city in sorted((root / "cities").iterdir()):
        if city.name == ".DS_Store":
            continue
        if not city.is_dir() or not CITY.match(city.name):
            faults.append(f"bad city name: {city.name}")
            continue
        if not (city / "README.md").exists():
            faults.append(f"{city.name}: no README.md")
        for year in sorted(city.iterdir()):
            if year.name in {"README.md", ".DS_Store"}:
                continue
            where = f"{city.name}/{year.name}"
            if not year.is_dir() or not YEAR.match(year.name):
                faults.append(f"bad year name: {where}")
                continue
            dirs = {p.name for p in year.iterdir() if p.is_dir()}
            for d in sorted(expected - dirs):
                faults.append(f"{where}: missing {d}/")
            for d in sorted(dirs - expected):
                faults.append(f"{where}: out of the model: {d}/")
            for f in ("README.md", "NEXT.md", "scene.py"):
                if not (year / f).exists():
                    faults.append(f"{where}: no {f}")
            for p in (year / "renders").iterdir() if (year / "renders").is_dir() else []:
                if p.name == ".DS_Store":
                    continue
                if not p.is_dir() or not (PASS.match(p.name) or p.name == "earlier"):
                    faults.append(f"{where}: renders/{p.name} is not a pass folder v<nn>")
                    continue
                for r in p.iterdir():
                    m = RENDER.match(r.name)
                    if p.name != "earlier" and r.name != ".DS_Store" and (
                        not m or m["city"] != city.name or m["year"] != year.name or m["pass"] != p.name
                    ):
                        faults.append(f"{where}: badly named render renders/{p.name}/{r.name}")
            for s in (year / "scenes").iterdir() if (year / "scenes").is_dir() else []:
                m = SCENE.match(s.name)
                if s.name != ".DS_Store" and (not m or m["city"] != city.name or m["year"] != year.name):
                    faults.append(f"{where}: badly named scene scenes/{s.name}")
            work = [p for p in (year / "work").rglob("*") if p.is_file() and p.name != ".DS_Store"]
            if work:
                size = sum(p.stat().st_size for p in work) / 1e6
                faults.append(f"{where}: work/ holds {len(work)} files ({size:.0f} MB) to empty once the pass is closed")
    for line in faults:
        print(line)
    print(f"{len(faults)} deviation(s)" if faults else "the tree is in its model")
    return 1 if faults else 0


def main(argv: list) -> int:
    """Read the command line and run `new` or `check`.

    Args:
        argv: the arguments after the script's name.

    Returns:
        The exit code.
    """
    root = DEFAULT_ROOT
    if "--root" in argv:
        i = argv.index("--root")
        root = Path(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
    if not (root / "template").is_dir():
        print(f"refused: no template/ under {root}", file=sys.stderr)
        return 1
    if argv[:1] == ["new"] and len(argv) == 3:
        return new(root, argv[1], argv[2])
    if argv == ["check"]:
        return check(root)
    print(__doc__, file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
