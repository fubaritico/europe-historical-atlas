#!/usr/bin/env python3
"""The printed pages of the archive's books: every texte.txt carries a mark at the head of each page.

The dev, 2026-12-16: « Lorsqu'on charge un livre, on le charge avec les pages. » A source is the work and the place in
it; a line of a text file is not a place. archive.org's plain text (_djvu.txt), which find_book.py took until then,
loses the page breaks; the item keeps them in its _djvu.xml (one OBJECT a leaf) and _page_numbers.json (the printed
number of each leaf). This script puts a mark line before each leaf's first line, in the form the oracle reads
(oracle/src/archive/pages.ts, « === page 12 === »), and changes nothing else: the text without its marks is the
original, byte for byte, checked before anything is written — so every quotation already verified stays valid.

  python3 -I pages_livre.py mesurer [--json]              every book of « atlas et livres/livres »: paged or not, its source
  python3 -I pages_livre.py ajouter <folder>… [--essai] [--ids <file>]   the pages of archive.org books (--essai:
      written to TMP only; --ids: a file of « folder<TAB>identifier » lines for the books whose fiche gives none)

Marks: « === page 56 === » (an arabic number), « === page xiv === » (a roman one), « === page sans numéro (feuille 12) === »
(a leaf archive.org gives no number: a plate, an end paper). When _page_numbers.json is missing or silent on a leaf,
the number printed in the leaf's head or foot is taken where the book's numbering is clear (infer_labels). A leaf whose words cannot be found in the text is said,
and the book is refused whole: a page laid at the wrong place would be worse than none.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import gzip
import http.client
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

LIVRES = f"{ARCHIVE}/atlas et livres/livres"
ESSAI = f"{ARCHIVE}/TMP/pages-essai"
AGENT = {"User-Agent": "historical-atlas-research/0.1 (non-commercial)"}
# The oracle's five forms (oracle/src/archive/pages.ts), and the two this script adds (roman, without a number).
PAGE_MARK_RE = re.compile(
    r"^(?:={2,}\s*page\s+\S.*?\s*(?:={2,})?|={2,}\s*p\.?\s*\d+\s*(?:={2,})?|-{2,}\s*p\.\s*\d+\s*(?:-{2,})?"
    r"|\[\s*page\s+\d+\s*\]|page\s+\d+)$", re.IGNORECASE)
ROMAN_RE = re.compile(r"^[ivxlcdm]+$", re.IGNORECASE)
# A page number is ASCII digits only: str.isdigit() also accepts « 7¹ », « 42⁵ », which int() refuses.
NUMBER_RE = re.compile(r"[0-9]+")
# Words of a leaf that pin it in the text: its first ones, as many as there are up to this.
PIN_WORDS = 6
# How far after the previous leaf a leaf may start: past it, the words found are another passage's.
MAX_GAP = 60000
ARCHIVE_ID_RE = re.compile(r"archive\.org(?:/details/|\s+)([A-Za-z0-9][\w.\-]+[A-Za-z0-9])")
# The other ways a fiche writes an identifier: `x`, (x), item x, id x, identifiant x, « x ». A wrong candidate costs
# nothing: its leaves are not found in the text and it is refused (lay_marks).
ID_CANDIDATE_RES = [re.compile(r"`([A-Za-z0-9][\w.\-]{3,}[A-Za-z0-9])`"),
                    re.compile(r"\b(?:identifiant|identifier|item|id)\b\s*:?\s*«?\s*([A-Za-z0-9][\w.\-]{3,}[A-Za-z0-9])", re.IGNORECASE),
                    re.compile(r"\(([A-Za-z0-9][\w.\-]{3,}[A-Za-z0-9])\)"),
                    re.compile(r":\s*([a-z]*\d[\w.\-]{3,}[A-Za-z0-9])\b")]
# Words that a candidate never is.
NOT_AN_ID = {"djvu.txt", "search", "subject", "title"}


def is_mark(line):
    """Tell whether a line of a texte.txt is a page mark.

    Args:
        line (str): one line.

    Returns:
        bool: True for a mark of the oracle's forms or of this script's.
    """
    return bool(PAGE_MARK_RE.match(line.strip()))


def strip_marks(text):
    """The text without its page-mark lines, exactly as it was before the marks were laid.

    Args:
        text (str): a texte.txt.

    Returns:
        str: the text, every mark line removed with its line end.
    """
    return "".join(line for line in text.splitlines(keepends=True) if not is_mark(line))


def has_pages(text):
    """Tell whether a text already carries page marks.

    Args:
        text (str): a texte.txt.

    Returns:
        bool: True when at least one line is a mark.
    """
    return any(is_mark(line) for line in text.splitlines())


def leaves_from_djvu_xml(data):
    """The words of each leaf of an archive.org item, in order.

    Args:
        data (bytes): the item's _djvu.xml.

    Returns:
        list[list[str]]: one list of words a leaf (empty for a blank leaf).
    """
    root = ET.fromstring(data)
    return [[w.text for w in obj.iter("WORD") if w.text and w.text.strip()] for obj in root.iter("OBJECT")]


def page_labels(page_numbers, count):
    """The printed number of each leaf, from archive.org's _page_numbers.json.

    Args:
        page_numbers (dict | None): the parsed _page_numbers.json ({'pages': [{'leafNum', 'pageNumber'}]}).
        count (int): the number of leaves.

    Returns:
        list[str]: one label a leaf: « 56 », « xiv », or « sans numéro (feuille 12) ».
    """
    by_leaf = {p.get("leafNum"): (p.get("pageNumber") or "").strip() for p in (page_numbers or {}).get("pages", [])}
    labels = []
    for leaf in range(1, count + 1):
        number = by_leaf.get(leaf, "")
        labels.append(number if NUMBER_RE.fullmatch(number) or ROMAN_RE.match(number or "") else "sans numéro (feuille %d)" % leaf)
    return labels


def printed_numbers(words):
    """The numbers a leaf's running head or foot may carry, as the OCR read them.

    Args:
        words (list[str]): the leaf's words.

    Returns:
        set[int]: the numbers (1 to 3000) among its first six and last four words.
    """
    found = set()
    for word in words[:6] + words[-4:]:
        digits = word.strip(".,;:[]()-—'’")
        if NUMBER_RE.fullmatch(digits) and 0 < int(digits) <= 3000:
            found.add(int(digits))
    return found


def numbers_from_heads(leaves, labels):
    """The printed page of each leaf, read on the pages themselves — for a book archive.org gives no numbers for.

    A number in a leaf's head or foot is taken when a neighbouring leaf (three leaves away at most) carries a number that
    agrees with it (the same offset between number and rank); a leaf without one takes the offset of the confirmed
    leaves on both sides when they agree; a plate that shifts the run stays « sans numéro ». Section numbers that run
    from leaf to leaf look like pages (Jordanes' « § 20 », « § 21 »): this reading is the fallback, never the first.

    Args:
        leaves (list[list[str]]): the words of each leaf.
        labels (list[str]): archive.org's labels (all « sans numéro » here, roman ones kept).

    Returns:
        list[str]: one label a leaf.
    """
    cands = [printed_numbers(w) for w in leaves]
    confirmed = {}
    for i, numbers in enumerate(cands):
        for n in sorted(numbers):
            offset = n - i
            if any(offset == m - j for j in range(max(0, i - 3), min(len(cands), i + 4)) if j != i for m in cands[j]):
                confirmed[i] = offset
                break
    out = []
    for i, label in enumerate(labels):
        before = [confirmed[j] for j in range(max(0, i - 3), i) if j in confirmed]
        after = [confirmed[j] for j in range(i + 1, min(len(leaves), i + 4)) if j in confirmed]
        if i in confirmed:
            out.append(str(i + confirmed[i]))
        elif leaves[i] and before and after and before[-1] == after[0]:
            out.append(str(i + before[-1]))
        else:
            out.append(label)
    return out


def infer_labels(leaves, labels):
    """The printed page of each leaf: archive.org's numbers, checked on the pages and filled where they are silent.

    archive.org's _page_numbers.json is its own reading of the page heads, and can be wrong by one through a whole book
    (Thakur 1967: the leaf printed « WARS AND CONQUESTS 117 » given as 118 — the researchers' page was right,
    2026-12-16). So its numbers are checked against the numbers printed on each leaf: when the pages say « one less »
    (or « one more ») at least twice as often as they confirm archive.org, and at least ten times, the whole book is
    shifted by that much. A leaf archive.org left unnumbered between two numbered ones whose numbers and ranks agree gets
    its number (a page whose head the OCR missed); a plate that breaks the run stays « sans numéro ». A book archive.org
    numbers nowhere, or on less than half its leaves, is read on its pages (numbers_from_heads) where archive.org is
    silent.

    Args:
        leaves (list[list[str]]): the words of each leaf.
        labels (list[str]): archive.org's labels (page_labels).

    Returns:
        list[str]: one label a leaf.
    """
    numeric = {i: int(l) for i, l in enumerate(labels) if NUMBER_RE.fullmatch(l)}
    if not numeric:
        return numbers_from_heads(leaves, labels)
    votes = {0: 0, -1: 0, 1: 0}
    for i, n in numeric.items():
        printed = printed_numbers(leaves[i])
        for shift in votes:
            if n + shift in printed:
                votes[shift] += 1
    shift = 0
    for k in (-1, 1):
        if votes[k] >= 10 and votes[k] >= 2 * max(votes[0], 1):
            shift = k
    out = list(labels)
    for i, n in numeric.items():
        out[i] = str(n + shift)
    known = sorted(numeric)
    for a, b in zip(known, known[1:]):
        if b - a > 1 and numeric[b] - numeric[a] == b - a:
            for i in range(a + 1, b):
                if leaves[i] and out[i].startswith("sans numéro"):
                    out[i] = str(numeric[a] + shift + i - a)
    # archive.org numbering less than half the book (Krishna Rao 1936: 19 leaves of 328): the leaves it left are read
    # on their own heads.
    if len(numeric) * 2 < sum(1 for w in leaves if w):
        heads = numbers_from_heads(leaves, out)
        out = [h if o.startswith("sans numéro") else o for o, h in zip(out, heads)]
    return out


def item_files(ident, fetch_fn):
    """The names of an archive.org item's files.

    Args:
        ident (str): the item's identifier.
        fetch_fn (callable): (url) -> bytes | None.

    Returns:
        list[str]: the file names, in the item's order; empty when the item is unknown.
    """
    body = fetch_fn("https://archive.org/metadata/%s/files" % urllib.parse.quote(ident))
    return [f.get("name", "") for f in (json.loads(body).get("result") or [])] if body else []


def mark_line(label):
    """The mark line of one page.

    Args:
        label (str): the page's label (page_labels).

    Returns:
        str: « === page <label> === » and its line end.
    """
    return "=== page %s ===\n" % label


def lay_marks(text, leaves, labels):
    """Lay a mark before the line where each leaf begins, finding the leaves in order.

    Args:
        text (str): the original texte.txt (without marks).
        leaves (list[list[str]]): the words of each leaf (leaves_from_djvu_xml).
        labels (list[str]): the label of each leaf (page_labels).

    Returns:
        tuple[str | None, list[int]]: (the text with its marks, the leaves not found — 1-based); the text is None when
        a leaf with words was not found, or when the text without its marks would differ from the original.
    """
    starts, missing, pos = [], [], 0
    for i, words in enumerate(leaves):
        if not words:
            continue
        pin = re.compile(r"\s+".join(re.escape(w) for w in words[:PIN_WORDS]))
        found = pin.search(text, pos)
        if not found or found.start() - pos > MAX_GAP:
            missing.append(i + 1)
            continue
        line_start = text.rfind("\n", 0, found.start()) + 1
        starts.append((max(line_start, pos), labels[i]))
        pos = found.end()
    if missing:
        return None, missing
    out, last = [], 0
    for start, label in starts:
        if start < last:
            return None, []
        out.append(text[last:start])
        out.append(mark_line(label))
        last = start
    out.append(text[last:])
    marked = "".join(out)
    if strip_marks(marked) != text:
        return None, []
    return marked, []


def archive_ids(fiche):
    """The archive.org identifiers a book's fiche may give in its « trouvé » line, the likeliest first.

    Args:
        fiche (str): the text of fiche.md.

    Returns:
        list[str]: the candidates; empty when the line does not say archive.org (or Internet Archive).
    """
    line = next((l for l in fiche.splitlines() if re.match(r"\|\s*trouvé\s*\|", l)), "")
    if not re.search(r"archive\.org|internet archive", line, re.IGNORECASE):
        return []
    found = []
    for regex in [ARCHIVE_ID_RE] + ID_CANDIDATE_RES:
        for m in regex.finditer(line):
            ident = m.group(1)
            if (ident not in found and ident.lower() not in NOT_AN_ID
                    and not re.fullmatch(r"\d{1,2}/\d{1,2}/\d{4}|\d{4}|[A-Z]+-\d+", ident)):
                found.append(ident)
    return found


def archive_id(fiche):
    """The likeliest archive.org identifier of a book's fiche.

    Args:
        fiche (str): the text of fiche.md.

    Returns:
        str | None: the first of archive_ids, or None.
    """
    ids = archive_ids(fiche)
    return ids[0] if ids else None


def fetch(url):
    """The bytes of one address.

    Args:
        url (str): the address.

    Returns:
        bytes | None: the body, or None when the address answers 404 (the item has no such file).

    Raises:
        urllib.error.URLError: any other failure, after three attempts a minute apart when archive.org answers 5xx,
            does not answer, or cuts the download (http.client.HTTPException) (a passing failure, retried as the atlas retries a recoverable one) — said by the caller,
            never guessed past.
    """
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=180) as answer:
                body = answer.read()
            return gzip.decompress(body) if url.endswith(".gz") else body
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            if error.code < 500 or attempt == 2:
                raise
        except (urllib.error.URLError, TimeoutError, http.client.HTTPException):
            # HTTPException: archive.org cutting a download half-way (IncompleteRead, 2026-12-16), a passing failure too.
            if attempt == 2:
                raise
        print("archive.org ne répond pas (essai %d sur 3) : %s" % (attempt + 1, url), file=sys.stderr, flush=True)
        time.sleep(60)
    return None


def read_text(path):
    """A text file's content.

    Args:
        path (str): the file.

    Returns:
        str: its text, empty when the file is not there.
    """
    if not os.path.isfile(path):
        return ""
    with open(path, encoding="utf-8", errors="replace") as f:
        return f.read()


def book_state(folder):
    """What a book of the archive holds: its pages, its source.

    Args:
        folder (str): the book's folder.

    Returns:
        dict: {'livre', 'texte' (bool), 'pages' (bool), 'archive' (identifier or None), 'pdf' (bool)}.
    """
    text_path, fiche_path = os.path.join(folder, "texte.txt"), os.path.join(folder, "fiche.md")
    text, fiche = read_text(text_path), read_text(fiche_path)
    return {"livre": os.path.basename(folder), "texte": bool(text), "pages": has_pages(text), "archive": archive_id(fiche),
            "pdf": any(f.lower().endswith(".pdf") for f in os.listdir(folder) if not f.startswith("._"))}


def add_pages(folder, trial=False, fetch_fn=fetch, ident=None):
    """Lay the printed pages in one archive.org book's texte.txt.

    Args:
        folder (str): the book's folder.
        trial (bool): write the result under TMP/pages-essai/<book>/ instead of the book.
        fetch_fn (callable): (url) -> bytes | None, injected by the tests.
        ident (str | None): the item's identifier when the historian found it (--ids); else the fiche's candidates,
            tried in turn until one item's leaves are found in the text.

    Returns:
        dict: {'livre', 'etat' ('fait' | 'deja' | 'pas-archive' | 'sans-xml' | 'refuse'), 'pages', 'detail'}.
    """
    state = book_state(folder)
    name = state["livre"]
    if state["pages"]:
        return {"livre": name, "etat": "deja", "pages": 0, "detail": "déjà paginé"}
    candidates = [ident] if ident else archive_ids(read_text(os.path.join(folder, "fiche.md")))
    if not candidates:
        return {"livre": name, "etat": "pas-archive", "pages": 0, "detail": "pas d'identifiant archive.org dans la fiche"}
    text_path = os.path.join(folder, "texte.txt")
    with open(text_path, encoding="utf-8", newline="") as f:
        text = f.read()
    marked, missing, tried = None, [], []
    for candidate in candidates:
        names = item_files(candidate, fetch_fn)
        # The files carry the scan's name, not always the identifier (the Digital Library of India's
        # « 2015.107407.New-… »); an item of several volumes has several: the one whose leaves are in the text is the book's.
        stems = [n[:-len("_djvu.xml")] for n in names if n.endswith("_djvu.xml")]
        tried.append("%s (%s)" % (candidate, "%d _djvu.xml" % len(stems) if names else "inconnu"))
        url = "https://archive.org/download/%s/%s" % (urllib.parse.quote(candidate), "%s")
        for stem in stems:
            leaves = leaves_from_djvu_xml(fetch_fn(url % urllib.parse.quote(stem + "_djvu.xml")))
            numbers = fetch_fn(url % urllib.parse.quote(stem + "_page_numbers.json")) if stem + "_page_numbers.json" in names else None
            labels = infer_labels(leaves, page_labels(json.loads(numbers) if numbers else None, len(leaves)))
            marked, missing = lay_marks(text, leaves, labels)
            if marked is not None:
                break
        if marked is not None:
            break
    if marked is None:
        if not any("_djvu.xml" in t and not t.endswith("(0 _djvu.xml)") for t in tried):
            return {"livre": name, "etat": "sans-xml", "pages": 0, "detail": "aucun _djvu.xml : %s" % "; ".join(tried)}
        detail = ("%d feuille(s) introuvable(s) dans le texte : %s" % (len(missing), ", ".join(map(str, missing[:12])))
                  if missing else "le texte sans les marques ne serait plus l'original")
        return {"livre": name, "etat": "refuse", "pages": 0, "detail": "%s — essayés : %s" % (detail, "; ".join(tried))}
    target = os.path.join(ESSAI, name) if trial else folder
    os.makedirs(target, exist_ok=True)
    tmp = os.path.join(target, "texte.txt.part")
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(marked)
    os.replace(tmp, os.path.join(target, "texte.txt"))
    numbered = sum(1 for l in labels if not l.startswith("sans numéro"))
    return {"livre": name, "etat": "fait", "pages": marked.count("=== page "),
            "detail": "%d feuilles, %d numérotées%s" % (len(leaves), numbered, " (numéros lus sur les pages)" if not numbers else "")}


def main(argv):
    """Command line: mesurer | ajouter.

    Args:
        argv (list[str]): the arguments after the script's name.

    Returns:
        int: 0 when every book asked is done or already paged, 1 otherwise, 2 on a wrong call.
    """
    if not argv or argv[0] not in {"mesurer", "ajouter"}:
        print(__doc__, file=sys.stderr)
        return 2
    if argv[0] == "mesurer":
        rows = [book_state(os.path.join(LIVRES, d)) for d in sorted(os.listdir(LIVRES))
                if not d.startswith((".", "_")) and os.path.isdir(os.path.join(LIVRES, d))]
        if "--json" in argv:
            print(json.dumps(rows, ensure_ascii=False, indent=1))
        else:
            paged = sum(r["pages"] for r in rows)
            arch = sum(1 for r in rows if not r["pages"] and r["archive"])
            print("%d livres ; %d paginés ; %d sans pages venus d'archive.org ; %d sans pages d'une autre source ; %d sans texte" % (
                len(rows), paged, arch, sum(1 for r in rows if not r["pages"] and not r["archive"] and r["texte"]),
                sum(1 for r in rows if not r["texte"])))
        return 0
    trial = "--essai" in argv
    ids = {}
    if "--ids" in argv:
        # A file of « <book folder><TAB><identifier> » lines: the identifiers the historian found for the books whose
        # fiche gives none (2026-12-16: 48 of the 93 from archive.org).
        with open(argv[argv.index("--ids") + 1], encoding="utf-8") as f:
            ids = dict(line.rstrip("\n").split("\t")[:2] for line in f if "\t" in line)
    folders = [a for i, a in enumerate(argv[1:], 1) if a != "--essai" and a != "--ids" and argv[i - 1] != "--ids"]
    if ids and not folders:
        folders = list(ids)
    ok = True
    for folder in folders:
        path = folder if os.path.isabs(folder) else os.path.join(LIVRES, folder)
        try:
            res = add_pages(path, trial, ident=ids.get(os.path.basename(path)))
        except (urllib.error.URLError, TimeoutError, http.client.HTTPException, ET.ParseError, OSError, ValueError) as error:
            res = {"livre": os.path.basename(path), "etat": "erreur", "pages": 0, "detail": str(error)[:300]}
        ok = ok and res["etat"] in {"fait", "deja"}
        print("%-60s %-11s %5d  %s" % (res["livre"][:60], res["etat"], res["pages"], res["detail"]), flush=True)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
