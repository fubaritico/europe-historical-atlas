"""Add one Wikimedia Commons map to the cartothèque in one command: download it (full resolution; an SVG or a PDF as
Commons's 2 000 px PNG rendering), write its line with the licence and author Commons states, run the catalogue and the
verifier, and with --cms enter it in the CMS as a source « Carte » (cms:batch essai, ecrire, verify_batch), then export.

usage: outils/py ajouter_commons.py <Commons link or file name> <start> <end> <zone> [--niveau 1-souverains] [--nom <clear-name>] [--cms]
  --nom: the file's name in the cartothèque, said for what the map shows (« saint-empire-nord-vers-1000-droysen »);
  lower-case ASCII and hyphens, no extension. Without it, « commons- » + the Commons name.
  e.g. outils/py ajouter_commons.py https://commons.wikimedia.org/wiki/File:RomanEmpire500AD.jpg 500 500 balkans-byzance --cms

Before --cms: tell the other sessions (`/research-enter-in-cms`). A file already in the cartothèque is not downloaded twice.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE, REPO  # noqa: E402

import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Optional

sys.path.insert(0, f"{ARCHIVE}/cartes/cartotheque/_outils")

RACINE = ARCHIVE
CARTES = os.path.join(RACINE, "cartes")   # holds the cartothèque; the register's paths are relative to it
OUTILS_PY = os.path.join(RACINE, "outils", "py")
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "europe-historical-atlas research"}
SESSION = os.environ.get("CARTO_SESSION", "europe-map-f5")


def file_name(arg: str) -> str:
    """The Commons file name from a link (…/wiki/File:X, …#/media/File:X) or a bare name.

    Args:
        arg (str): what the dev gave.

    Returns:
        str: the file name with spaces, without « File: ».
    """
    m = re.search(r"File:([^?#]+)$", urllib.parse.unquote(arg)) or re.search(r"File:([^?#]+)", urllib.parse.unquote(arg))
    name = m.group(1) if m else arg
    return name.replace("_", " ").strip()


def stem(name: str) -> str:
    """The cartothèque's file stem for a Commons name: « commons- » + lower-case ASCII words joined by hyphens.

    Args:
        name (str): the Commons file name.

    Returns:
        str: e.g. « commons-romanempire500ad ».
    """
    base = os.path.splitext(name)[0].lower().encode("ascii", "ignore").decode()
    return "commons-" + re.sub(r"[^a-z0-9]+", "-", base).strip("-")


def calquable(licence: str) -> str:
    """« non » for a licence forbidding commercial use or changes, or an unknown one; « oui » otherwise.

    Args:
        licence (str): Commons's short licence name.

    Returns:
        str: « oui » or « non ».
    """
    return "non" if re.search(r"\bNC\b|\bND\b|-NC|-ND|inconnue", licence) else "oui"


def plain(html: Optional[str]) -> str:
    """The text of an HTML snippet of Commons's metadata, on one line."""
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html or "")).strip()


def get(req, timeout: int):
    """Open a request, retrying on Commons's 429 (five tries, 10 s more each time), each wait said."""
    for essai in range(5):
        try:
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code != 429 or essai == 4:
                raise
            print(f"  429 de Commons, attente {10 * (essai + 1)} s", flush=True)
            time.sleep(10 * (essai + 1))


def download(fetch, dest: str) -> bool:
    """Write the bytes `fetch()` returns to `dest`, only once they have all arrived — a 429 or a cut connection never
    leaves an empty file that the next run would take for a map already filed (the historian's report, 15/12).

    A file already there and not empty is kept; an empty one (left by the old code) is fetched again, and said.

    Args:
        fetch (Callable[[], bytes]): returns the file's bytes, or raises.
        dest (str): the path in the cartothèque.

    Returns:
        bool: True when the file was downloaded, False when it was already there.
    """
    if os.path.isfile(dest) and os.path.getsize(dest) > 0:
        return False
    if os.path.isfile(dest):
        print(f"  fichier vide trouvé, retéléchargé : {dest}", flush=True)
    data = fetch()
    if not data:
        raise RuntimeError(f"Commons a renvoyé un fichier vide pour {dest}")
    part = dest + ".part"
    with open(part, "wb") as h:
        h.write(data)
    os.replace(part, dest)
    return True


def run(cmd: list) -> str:
    """Run a command, print its last line, stop the run when it fails."""
    p = subprocess.run(cmd, capture_output=True, text=True)
    out = (p.stdout + p.stderr).strip().splitlines()
    print("  " + (out[-1] if out else ""), flush=True)
    if p.returncode != 0:
        sys.exit(f"ARRÊT : {' '.join(cmd[:3])} a échoué")
    return p.stdout


def main(argv: list) -> int:
    """Add the map, then the catalogue, the verifier and, with --cms, the CMS."""
    import commun as C
    if len(argv) < 4:
        sys.exit(__doc__)
    name, debut, fin, zone = file_name(argv[0]), int(argv[1]), int(argv[2]), argv[3]
    niveau = argv[argv.index("--niveau") + 1] if "--niveau" in argv else "1-souverains"
    nom = argv[argv.index("--nom") + 1] if "--nom" in argv else stem(name)
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", nom):
        sys.exit(f"ARRÊT : --nom refusé ({nom}) : minuscules sans accent, chiffres et tirets seulement")
    if zone not in C.ZONES or niveau not in C.NIVEAUX or debut == 0 or fin < debut:
        sys.exit(f"ARRÊT : zone, niveau ou dates refusés ({zone}, {niveau}, {debut}-{fin}) ; zones : {', '.join(C.ZONES)}")
    q = {"action": "query", "titles": "File:" + name, "prop": "imageinfo", "format": "json",
         "iiprop": "url|size|extmetadata", "iiurlwidth": "2000"}
    page = list(json.load(get(urllib.request.Request(API + "?" + urllib.parse.urlencode(q), headers=UA), 60))
                ["query"]["pages"].values())[0]
    if "imageinfo" not in page:
        sys.exit(f"ARRÊT : Commons ne connaît pas « File:{name} »")
    i, m = page["imageinfo"][0], page["imageinfo"][0]["extmetadata"]
    raster = name.lower().endswith((".jpg", ".jpeg", ".png", ".gif", ".tif", ".tiff"))
    ext = os.path.splitext(name)[1].lower() if raster else ".png"
    rel = f"cartotheque/{C.dossier_attendu(dict(debut=str(debut), zone=zone))}/{nom}{ext}"
    dest = os.path.join(CARTES, rel)
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    download(lambda: get(urllib.request.Request(i["url"] if raster else i["thumburl"], headers=UA), 120).read(), dest)
    lic = plain(m.get("LicenseShortName", {}).get("value")) or "inconnue"
    ligne = [rel, plain(m.get("ImageDescription", {}).get("value"))[:200] or os.path.splitext(name)[0],
             plain(m.get("Artist", {}).get("value"))[:120] or "inconnu", f"Wikimedia Commons, File:{name}", "—",
             str(debut), str(fin), zone, "", niveau, lic, calquable(lic),
             "https://commons.wikimedia.org/wiki/File:" + name.replace(" ", "_"), "Commons", SESSION]
    sortie = os.path.join(C.TRAVAIL, SESSION, "lignes.tsv")
    if rel not in {l.split("\t")[0] for l in open(sortie, encoding="utf-8")}:
        with open(sortie, "a", encoding="utf-8") as h:
            h.write("\t".join(x.replace("\t", " ") for x in ligne) + "\n")
    print(f"{name} → {rel} ({lic}, calquable : {calquable(lic)})", flush=True)
    run([OUTILS_PY, os.path.join(C.CARTOTHEQUE, "_outils", "cataloguer.py")])
    out = run([OUTILS_PY, os.path.join(C.CARTOTHEQUE, "_outils", "verifier.py")])
    if rel in out:
        sys.exit(f"ARRÊT : le vérificateur refuse la carte — {[l for l in out.splitlines() if rel in l]}")
    if "--cms" in argv:
        batch = os.path.join(C.TRAVAIL, SESSION, f"cms-{nom}.json")
        here = os.path.dirname(os.path.abspath(__file__))
        run([OUTILS_PY, os.path.join(here, "sync_cms.py"), batch])
        node = {**os.environ, "PATH": os.path.expanduser("~/.nvm/versions/node/v24.24.0/bin") + ":" + os.environ["PATH"]}
        for mode in ("essai", "ecrire"):
            p = subprocess.run(["pnpm", "-s", "-C", REPO, "cms:batch", mode, batch], capture_output=True, text=True, env=node)
            if p.returncode != 0:
                sys.exit(f"ARRÊT : cms:batch {mode} — {p.stdout[-400:]}{p.stderr[-400:]}")
            if mode == "essai":
                os.remove(batch[:-5] + ".resultat.json")
        run(["python3", os.path.join(REPO, ".claude/skills/research-enter-in-cms/scripts/verify_batch.py"), batch])
        for f in (batch, batch[:-5] + ".resultat.json"):
            os.remove(f)
        p = subprocess.run(["pnpm", "-s", "-C", REPO, "export:content"], capture_output=True, text=True, env=node)
        print("  export : " + ("fait" if p.returncode == 0 else "ÉCHEC"), flush=True)
        if p.returncode != 0:
            sys.exit(f"ARRÊT : l'export a échoué — {(p.stdout + p.stderr)[-600:]}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
