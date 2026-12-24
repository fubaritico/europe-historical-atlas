#!/usr/bin/env python3
"""The oracle as chasse.py reads it: the passages of every filed book, by words, read-only. Python 3.8.

The oracle (`/Volumes/Acer/atlas-historien/oracle`) keeps every filed book cut into passages in `data/oracle.sqlite`:
`passages` (id, work, start_line, page, ocr) and the full-text index `passages_fts` (FTS5, accents ignored), whose rows
are the passages' text, word for word the book's `texte.txt` from `start_line`. Its own `search` command builds the same
query (each name a quoted phrase, joined by OR); reading the index here gives the passage whole and its place in the
book, which the hunt needs to read it again, read the page before and after, and check a quotation.

Also: the catalogue (author, title, kind of each folder), the labels Wikidata gives a QID (the oracle's cache, else
fetched and cached beside the hunt), and the books filed but not indexed yet (read straight from their `texte.txt`).

A book is opened for a name as a person opens it: by the index at its end (`parse_index`); a book without one (six books
in ten on the Acer, 15/12) by its table of contents (`parse_toc`: the chapters whose title names the place, or whose
years hold the year sought), the pages then looked through for the name; `chasse.py` then looks for the name in the
text itself. Some books print their table of contents where the index would be: told apart by their order (`index_kind`).
Never writes the oracle. Raises OracleDown when the index cannot be read: the research stops (the dev, 2026-12-10).
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import bisect
import json
import os
import re
import sqlite3
import urllib.request

from chasse_noms import fold, match_query

ORACLE_DB = ARCHIVE + "/oracle/data/oracle.sqlite"
CATALOGUE = ARCHIVE + "/oracle/data/catalogue.json"
WIKIDATA_CACHE = ARCHIVE + "/oracle/data/wikidata-cache"
BOOK_DIRS = [ARCHIVE + "/atlas et livres/livres", ARCHIVE + "/atlas et livres/atlases/transcripts"]


class OracleDown(Exception):
    """The oracle's index cannot be read: no degraded mode, the hunt stops."""


class Passage(object):
    """One passage of a book: its id, its book, where it starts, its page, whether OCR read it, its text."""

    __slots__ = ("id", "work", "line", "page", "ocr", "text")

    def __init__(self, pid, work, line, page, ocr, text):
        self.id, self.work, self.line, self.page, self.ocr, self.text = pid, work, line, page, bool(ocr), text or ""

    def where(self):
        """The « where » of a witness: page and line, or the line alone.

        Returns:
            str: « p. 42 (l. 1234) » or « l. 1234 ».
        """
        return ("p. %s (l. %d)" % (self.page, self.line)) if self.page is not None else ("l. %d" % self.line)

    def as_dict(self):
        """The passage as JSON-ready data.

        Returns:
            dict: id, work, line, page, ocr, text.
        """
        return {"id": self.id, "work": self.work, "line": self.line, "page": self.page, "ocr": self.ocr, "text": self.text}


class Oracle(object):
    """Read access to the oracle's passages, its catalogue and its Wikidata labels.

    Args:
        db_path (str): the oracle's sqlite file.
        catalogue_path (str): its catalogue.json.
        book_dirs (list[str]): where the books' folders are (each holds texte.txt).
        wikidata_cache (str): the oracle's cache of Wikidata labels (<QID>.json, a list of labels).
        own_cache (str | None): a folder where labels fetched here are kept.
        fetch (callable | None): url -> JSON, injected by the tests; None fetches from the network.
        con (sqlite3.Connection | None): an open connection, injected by the tests.
    """

    def __init__(self, db_path=ORACLE_DB, catalogue_path=CATALOGUE, book_dirs=None, wikidata_cache=WIKIDATA_CACHE,
                 own_cache=None, fetch=None, con=None):
        self.book_dirs = book_dirs or BOOK_DIRS
        self.wikidata_cache, self.own_cache, self._fetch = wikidata_cache, own_cache, fetch
        self.open_mode, self.warning = "connexion donnée", None
        self.con = con or self._open(db_path)
        try:
            self.con.execute("select count(*) from passages where id = 1").fetchone()
        except sqlite3.Error as e:
            raise OracleDown("index illisible : %s" % e)
        self.catalogue = {}
        if catalogue_path and os.path.exists(catalogue_path):
            with open(catalogue_path, encoding="utf-8") as f:
                for w in json.load(f).get("works", []):
                    self.catalogue[w.get("folder")] = w
        self.indexed = {r[0] for r in self.con.execute("select folder from works")} if self._has_table("works") else set()

    # The ways to read the index, in order. The oracle writes it with Node's own SQLite (POSIX locks, WAL); the Mac's
    # Python links Apple's SQLite, which picks other locks on an exFAT disk and cannot read a WAL database there (« disk
    # I/O error », the dev's Mac, 15/12): POSIX locks are asked by name, as the oracle takes them; last, no lock at all
    # (immutable), which reads the file as it stands — safe while the oracle does not write.
    OPEN_MODES = (
        ("verrous ordinaires", "mode=ro"),
        ("verrous POSIX, comme l'oracle", "mode=ro&vfs=unix-posix"),
        ("sans verrou (le fichier tel quel)", "mode=ro&immutable=1"),
    )

    def _open(self, path, connect=sqlite3.connect):
        """Open the index read-only, the first way that reads it (OPEN_MODES); say which in `open_mode`.

        Args:
            path (str): the oracle's sqlite file.
            connect (callable): sqlite3.connect, injected by the tests.

        Returns:
            sqlite3.Connection: the connection.

        Raises:
            OracleDown: when the file is absent or no way reads it.
        """
        if not os.path.exists(path):
            raise OracleDown("index absent : %s (disque Acer branché ?)" % path)
        errors = []
        for label, params in self.OPEN_MODES:
            try:
                con = connect("file:%s?%s" % (path, params), uri=True, timeout=30)
                con.execute("select max(id) from passages").fetchone()
            except sqlite3.Error as e:
                errors.append("%s : %s" % (label, e))
                continue
            self.open_mode = label
            wal = path + "-wal"
            if "immutable" in params and os.path.exists(wal) and os.path.getsize(wal) > 0:
                self.warning = ("l'index est lu sans verrou et l'oracle a des écritures récentes pas encore reportées "
                                "(%s, %d octets) : elles ne seront pas lues ; attendre la fin d'un « index build »" % (wal, os.path.getsize(wal)))
            return con
        raise OracleDown("index illisible de toutes les façons essayées : %s" % " ; ".join(errors))

    def _has_table(self, name):
        return self.con.execute("select 1 from sqlite_master where name = ?", (name,)).fetchone() is not None

    def search(self, forms, limit=20, works=None, exclude_ids=None, query=None):
        """Passages naming any of the forms, best first (the index's own rank).

        Args:
            forms (list[str]): search forms (chasse_noms.search_forms); ignored when `query` is given.
            limit (int): at most this many passages.
            works (list[str] | None): only these book folders.
            exclude_ids (set[int] | None): passages to leave out (already read for this question).
            query (str | None): a ready FTS5 expression (a NEAR query, say).

        Returns:
            list[Passage]: the passages.

        Raises:
            OracleDown: when the index does not answer.
        """
        q = query or match_query(forms)
        if not q:
            return []
        sql = ("select p.id, p.work, p.start_line, p.page, p.ocr, f.text from passages_fts f "
               "join passages p on p.id = f.rowid where passages_fts match ?")
        args = [q]
        if works:
            sql += " and p.work in (%s)" % ",".join("?" * len(works))
            args += list(works)
        sql += " order by rank limit ?"
        args.append(limit + len(exclude_ids or ()))
        try:
            rows = self.con.execute(sql, args).fetchall()
        except sqlite3.OperationalError as e:
            if "fts5" in str(e).lower() or "syntax" in str(e).lower():
                return []
            raise OracleDown(str(e))
        except sqlite3.Error as e:
            raise OracleDown(str(e))
        out = [Passage(*r) for r in rows if not exclude_ids or r[0] not in exclude_ids]
        return out[:limit]

    def count(self, form, cap=2000):
        """How many passages a form finds, up to a cap (a vague prefix finds thousands).

        Args:
            form (str): one search form.
            cap (int): stop counting there.

        Returns:
            int: the count.
        """
        q = match_query([form])
        if not q:
            return 0
        try:
            return self.con.execute("select count(*) from (select rowid from passages_fts where passages_fts match ? limit ?)", (q, cap)).fetchone()[0]
        except sqlite3.Error:
            return 0

    def get(self, pid):
        """One passage by its id.

        Args:
            pid (int): the passage id.

        Returns:
            Passage | None: the passage.
        """
        r = self.con.execute("select p.id, p.work, p.start_line, p.page, p.ocr, f.text from passages p "
                             "join passages_fts f on f.rowid = p.id where p.id = ?", (pid,)).fetchone()
        return Passage(*r) if r else None

    def neighbours(self, passage):
        """The passages just before and just after one, in the same book: the page before and after.

        Args:
            passage (Passage): a passage.

        Returns:
            list[Passage]: zero, one or two passages.
        """
        out = []
        for pid in (passage.id - 1, passage.id + 1):
            p = self.get(pid)
            if p and p.work == passage.work:
                out.append(p)
        return out

    def work_info(self, folder):
        """What the catalogue says of a book.

        Args:
            folder (str): its folder.

        Returns:
            dict: author, title, kind, publisher, centuries, zones (empty values when the folder is not catalogued).
        """
        w = self.catalogue.get(folder) or {}
        return {"author": w.get("author") or "", "title": w.get("title") or folder, "kind": w.get("kind") or "",
                "publisher": w.get("publisher") or "", "centuries": w.get("centuries") or [], "zones": w.get("zones") or []}

    def work_label(self, folder):
        """The work as a report names it: « author, title, publisher ».

        Args:
            folder (str): its folder.

        Returns:
            str: the label.
        """
        i = self.work_info(folder)
        return ", ".join(x for x in (i["author"], i["title"], i["publisher"]) if x)

    def text_file(self, folder):
        """The book's texte.txt.

        Args:
            folder (str): its folder.

        Returns:
            str | None: the path, None when no texte.txt is found.
        """
        for d in self.book_dirs:
            p = os.path.join(d, folder, "texte.txt")
            if os.path.exists(p):
                return p
        return None

    def searchable(self, folder):
        """Whether there is anything to look through in a book: its passages in the index, or its texte.txt.

        Args:
            folder (str): the book's folder.

        Returns:
            bool: False for a folder that is neither indexed nor on the disk (nothing was looked at, no rung is climbed).
        """
        return folder in self.indexed or self.text_file(folder) is not None

    def find_work(self, author, title, year=None):
        """The filed books a citation may name (« Jahn, Geschichte der Burgundionen, 1874 »).

        Args:
            author (str): the author as cited (a surname is enough).
            title (str): the title as cited (a few words are enough).
            year (str | int | None): the year of publication, when cited.

        Returns:
            list[str]: the folders that match, best first (author's surname and, when given, the year or two words of the title).
        """
        from chasse_noms import fold
        surname = [w for w in fold(author).replace("-", " ").split() if len(w) > 2]
        words = {w for w in fold(title).split() if len(w) > 3}
        scored = []
        for folder, w in self.catalogue.items():
            a = fold(w.get("author") or "") + " " + fold(folder.replace("-", " "))
            if not surname or surname[-1] not in a.split():
                continue
            score = 1
            if year and str(year) in (folder + " " + (w.get("publisher") or "")):
                score += 2
            tw = {x for x in fold((w.get("title") or "") + " " + folder.replace("-", " ")).split() if len(x) > 3}
            score += len(words & tw)
            if score >= 2 or not (words or year):
                scored.append((score, folder))
        return [f for _, f in sorted(scored, reverse=True)]

    def labels(self, qid):
        """Every label and alias Wikidata gives a QID, any language: other names of a place, a people, a person.

        Args:
            qid (str | None): the QID.

        Returns:
            list[str]: the labels; empty when none can be read (never a guess).
        """
        if not qid or not re.fullmatch(r"Q\d+", qid):
            return []
        for d in (self.wikidata_cache, self.own_cache):
            if d:
                p = os.path.join(d, qid + ".json")
                if os.path.exists(p):
                    with open(p, encoding="utf-8") as f:
                        data = json.load(f)
                    return data if isinstance(data, list) else []
        try:
            data = (self._fetch or _fetch_json)("https://www.wikidata.org/wiki/Special:EntityData/%s.json" % qid)
        except Exception:  # noqa: BLE001 — no labels is said by an empty list, the hunt goes on with the name itself
            return []
        ent = (data.get("entities") or {}).get(qid) or {}
        out = []
        for v in (ent.get("labels") or {}).values():
            if v.get("value") not in out:
                out.append(v.get("value"))
        for vs in (ent.get("aliases") or {}).values():
            for v in vs:
                if v.get("value") not in out:
                    out.append(v.get("value"))
        if self.own_cache:
            os.makedirs(self.own_cache, exist_ok=True)
            with open(os.path.join(self.own_cache, qid + ".json"), "w", encoding="utf-8") as f:
                json.dump(out, f, ensure_ascii=False)
        return out

    def book_index(self, folder, cache_dir=None):
        """The index at the end of a book (parse_index), read once and kept (beside the hunt, when cache_dir is given).

        Args:
            folder (str): the book's folder.
            cache_dir (str | None): where to keep it.

        Returns:
            dict: {"entries", "start", "kind"}; empty entries when the book has no index, or no text; kind « index », or
            « table » for a table of contents printed where the index would be (index_kind), None when nothing was found.
        """
        if not hasattr(self, "_indexes"):
            self._indexes = {}
        if folder in self._indexes:
            return self._indexes[folder]
        path = os.path.join(cache_dir, folder + ".json") if cache_dir else None
        if path and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                idx = json.load(f)
            if "kind" not in idx:  # kept before the tables were told apart (15/12)
                idx["kind"] = index_kind(idx["entries"])
            self._indexes[folder] = idx
            return idx
        text = self.text_file(folder)
        idx = {"entries": [], "start": None}
        if text:
            with open(text, encoding="utf-8", errors="replace") as f:
                idx = parse_index(f.read().split("\n"))
        idx["kind"] = index_kind(idx["entries"])
        self._indexes[folder] = idx
        if path:
            # A book may stand in a subfolder (« bibliotheque-texte/… »): its own folder, not cache_dir's (REPO-799)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                json.dump(idx, f, ensure_ascii=False)
        return idx

    def index_lookup(self, folder, forms, cache_dir=None):
        """What the book's index gives for a name: its pages, and the other spellings it sends to (« voir »).

        Args:
            folder (str): the book's folder.
            forms (list[str]): the name's search forms (a prefix « stem* » matches the start of an entry's word).
            cache_dir (str | None): where the parsed indexes are kept.

        Returns:
            tuple[list[int], list[str], list[str]]: (pages, the entries matched, the « voir » names); nothing when the
            book has no index, or when what stands at its end is a table of contents (book_toc reads it).
        """
        idx = self.book_index(folder, cache_dir)
        if idx.get("kind") != "index":
            return [], [], []
        wanted = _wanted_words(forms)
        pages, matched, see = [], [], []
        for name, ps, refs in idx["entries"]:
            toks = fold(name).split()
            if any((t.startswith(w) if prefix else t == w) for w, prefix in wanted for t in toks):
                matched.append(name)
                pages += [p for p in ps if p not in pages]
                see += [r for r in refs if r not in see]
        return pages[:30], matched[:10], see[:10]

    def book_toc(self, folder, cache_dir=None):
        """The book's table of contents (parse_toc), read once and kept beside its index; when no table is found under its
        title, the table of contents some books print where the index would be (book_index, kind « table »).

        Args:
            folder (str): the book's folder.
            cache_dir (str | None): where to keep it.

        Returns:
            dict: {"entries": [[title, first page, last page]...], "start", "how"}; empty entries when none is found.
        """
        if not hasattr(self, "_tocs"):
            self._tocs = {}
        if folder in self._tocs:
            return self._tocs[folder]
        path = os.path.join(cache_dir, folder + ".table.json") if cache_dir else None
        if path and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                self._tocs[folder] = json.load(f)
            return self._tocs[folder]
        text = self.text_file(folder)
        toc = {"entries": [], "start": None, "how": None}
        if text:
            with open(text, encoding="utf-8", errors="replace") as f:
                lines = f.read().split("\n")
            marks = self.printed_pages(folder)
            toc = parse_toc(lines, max_page=int(max(p for _, p in marks) * 1.5) + 50 if len(marks) >= 10 else None)
            if not toc["entries"]:
                idx = self.book_index(folder, cache_dir)
                if idx.get("kind") == "table":
                    toc = {"entries": table_ranges([[name, ps[0], None] for name, ps, _ in idx["entries"] if ps]),
                           "start": idx["start"], "how": "à la place de l'index"}
        self._tocs[folder] = toc
        if path:
            # A book may stand in a subfolder (« bibliotheque-texte/… »): its own folder, not cache_dir's (REPO-799)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                json.dump(toc, f, ensure_ascii=False)
        return toc

    def toc_lookup(self, folder, forms, year=None, cache_dir=None):
        """The chapters a person turns to in a book without an index: those whose title names the place first, then those
        whose title holds the year sought (« Gondebaud et Godegisel (473-516) » for 500); their pages.

        Args:
            folder (str): the book's folder.
            forms (list[str]): the name's search forms (a prefix « stem* » matches the start of a word of the title).
            year (int | None): the year sought.
            cache_dir (str | None): where the parsed tables are kept.

        Returns:
            tuple[list[int], list[str]]: (the pages, in the chapters' order; the chapters matched, « title (p. a-b) »).
        """
        wanted = _wanted_words(forms)
        short = [f for f in forms if not f.endswith("*") and 0 < len(fold(f)) < 4]
        by_name, by_year = [], []
        for title, first, last in self.book_toc(folder, cache_dir)["entries"]:
            toks = fold(title).split()
            if any((t.startswith(w) if prefix else t == w) for w, prefix in wanted for t in toks) or \
                    any(re.search(r"(?<!\w)%s(?!\w)" % re.escape(f), title) for f in short):
                by_name.append((title, first, last))
            elif year is not None and years_cover(title, year):
                by_year.append((title, first, last))
        pages, matched = [], []
        for title, first, last in by_name + by_year:
            pages += [p for p in range(first, min(last, first + 59) + 1) if p not in pages]
            matched.append("« %s » (p. %d-%d)%s" % (re.sub(r"\s+", " ", title)[:90], first, last,
                                                    "" if (title, first, last) in by_name else ", pour l'année"))
        return pages[:150], matched[:10]

    PAGE_HEADS = (
        re.compile(r"^\s*[-—–(\[]?\s*(\d{1,4})\s*[-—–)\]]?\s*$"),                                   # « 248 », « — 248 — »
        re.compile(r"^\s*(\d{1,4})\s{1,6}[A-ZÉÈÀÂÊÎÔÛÇ][A-ZÉÈÀÂÊÎÔÛÇ'’.,&\- ]{6,}\s*$"),              # « 248 HISTOIRE DE … »
        re.compile(r"^\s*[A-ZÉÈÀÂÊÎÔÛÇ][A-ZÉÈÀÂÊÎÔÛÇ'’.,&\- ]{6,}\s{1,6}(\d{1,4})\s*$"),              # « … DE LANGUEDOC 249 »
    )

    def printed_pages(self, folder):
        """Where the printed pages start in a book's text, from its running heads and lone page numbers (an OCR text from
        archive.org has no page marks): the marks that follow each other (the next page a few lines further on) are kept,
        a number lost in the text is dropped.

        Args:
            folder (str): the book's folder.

        Returns:
            list[tuple[int, int]]: (line number from 1, page), in the book's order; empty when nothing reliable is found.
        """
        if not hasattr(self, "_pages"):
            self._pages = {}
        if folder in self._pages:
            return self._pages[folder]
        path = self.text_file(folder)
        marks = []
        if path:
            with open(path, encoding="utf-8", errors="replace") as f:
                for i, line in enumerate(f.read().split("\n")):
                    if len(line) > 90:
                        continue
                    for rx in self.PAGE_HEADS:
                        m = rx.match(line)
                        if m:
                            marks.append((i + 1, int(m.group(1))))
                            break
        kept = []
        for k, (line, page) in enumerate(marks):
            near = marks[max(0, k - 3):k] + marks[k + 1:k + 4]
            if any(0 < abs(p - page) <= 6 and (p - page) * (l - line) > 0 and abs(l - line) <= 400 * abs(p - page) for l, p in near):
                kept.append((line, page))
        self._pages[folder] = kept
        return kept

    def line_of_page(self, folder, page):
        """The line where a printed page starts, read from the running heads, or interpolated between the nearest two.

        Returns:
            int | None: the line (from 1), None when the book gives no reliable page.
        """
        marks = self.printed_pages(folder)
        if len(marks) < 2:
            return None
        below = [(l, p) for l, p in marks if p <= page]
        above = [(l, p) for l, p in marks if p > page]
        if below and below[-1][1] == page:
            return below[-1][0]
        if below and above:
            (l1, p1), (l2, p2) = below[-1], above[0]
            if p2 > p1 and l2 > l1:
                return int(l1 + (l2 - l1) * (page - p1) / (p2 - p1))
        return None

    def passages_on_pages(self, folder, pages, limit=10, forms=None, strict=False):
        """The passages of a book that sit on these pages: by the page the oracle kept when the scan has it, otherwise by
        the printed page found in the text (running heads); with forms, only those that name one of them (a person turns
        to the page and looks for the name on it).

        Args:
            folder (str): the book's folder.
            pages (list[int]): the pages.
            limit (int): at most this many passages.
            forms (list[str] | None): the name's forms; a prefix « stem* » matches a word start, a short name a whole word.
            strict (bool): with forms, nothing when no passage names them (a chapter of forty pages is not read whole);
                otherwise the first two passages, as one reads the page an index gives even when the OCR spoilt the name.

        Returns:
            list[Passage]: the passages, in the book's order.
        """
        if not pages:
            return []
        try:
            rows = self.con.execute("select id, start_line, page from passages where work = ? order by start_line", (folder,)).fetchall()
            wanted = set(pages)
            ids = [r[0] for r in rows if r[2] is not None and r[2] in wanted]
            if not ids:
                starts, seen = [r[1] for r in rows], set()
                for page in pages:
                    line = self.line_of_page(folder, page)
                    if line is None:
                        continue
                    # the passage that holds the page's first lines (past its running head), and the two after it
                    k = max(0, bisect.bisect_right(starts, line + 30) - 1)
                    for r in rows[k:k + 3]:
                        if r[0] not in seen:
                            seen.add(r[0])
                            ids.append(r[0])
            out = []
            for i in range(0, len(ids), 400):
                chunk = ids[i:i + 400]
                out += [Passage(*r) for r in self.con.execute(
                    "select p.id, p.work, p.start_line, p.page, p.ocr, f.text from passages p join passages_fts f on f.rowid = p.id "
                    "where p.id in (%s)" % ",".join("?" * len(chunk)), chunk).fetchall()]
        except sqlite3.Error as e:
            raise OracleDown(str(e))
        out.sort(key=lambda p: p.line)
        if forms:
            named = [p for p in out if names_in(p.text, forms)]
            out = named if (named or strict) else out[:2]
        return out[:limit]

    def unindexed_search(self, folder, forms, window=12, limit=10):
        """Passages of a book filed but not indexed yet, read straight from its texte.txt.

        Args:
            folder (str): the book's folder.
            forms (list[str]): search forms (a prefix « stem* » is matched as a word start).
            window (int): lines kept around each match.
            limit (int): at most this many passages.

        Returns:
            list[Passage]: passages with a negative id (-(line)), so they never collide with the index's.
        """
        path = self.text_file(folder)
        if not path or folder in self.indexed:
            return []
        pats = []
        for f in forms:
            if f.endswith("*"):
                pats.append(r"\b" + re.escape(f[:-1]))
            else:
                pats.append(r"\b" + re.escape(f) + r"\b")
        rx = re.compile("|".join(pats), re.IGNORECASE)
        with open(path, encoding="utf-8", errors="replace") as fh:
            lines = fh.read().split("\n")
        out, last = [], -10 * window
        for i, line in enumerate(lines):
            if rx.search(line) and i - last > window:
                start = max(0, i - window // 2)
                text = "\n".join(lines[start:start + window])
                out.append(Passage(-(start + 1), folder, start + 1, None, True, text))
                last = i
                if len(out) >= limit:
                    break
        return out


# A line of a book's index: a name, then page numbers (« Godegisel, 167, 169-171 ; voir Godégisile. »).
INDEX_LINE = re.compile(r"^\s*([^\d\n]{2,90}?)[\s,.;:]+((?:[IVXLC]+[,.]?\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?(?:\s*[,;.]\s*(?:[IVXLC]+[,.]?\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?)*)\s*[.;]?\s*$")
SEE = re.compile(r"\b(?:voir|voy\.|v\.|see|siehe|s\.)\s+([A-ZÀ-Ý][^,;.()\d]{2,40})")


def parse_index(lines):
    """The index at the end of a book, as a reader uses it: each name with its pages, and the « voir » that send to another spelling.

    The index is looked for in the last quarter of the book: the first stretch of 60 lines where more than half the lines
    are « a name, then page numbers », to the end. A line that starts lower case or with a dash is a sub-entry: its pages
    go to the entry above it.

    Args:
        lines (list[str]): the book's lines.

    Returns:
        dict: {"entries": [[name, [pages], [see-also names]]...], "start": first line of the index or None}.
    """
    n = len(lines)
    tail = max(0, n - n // 4)
    window, start = 60, None
    for i in range(tail, max(tail + 1, n - window + 1), 20):
        chunk = [l for l in lines[i:i + window] if l.strip()]
        if chunk and sum(1 for l in chunk if INDEX_LINE.match(SEE.sub("", l).rstrip(" ;,."))) > len(chunk) / 2:
            start = i
            break
    if start is None:
        return {"entries": [], "start": None}
    # walk back to the index's first line: the window was found by steps of 20 lines
    floor = max(0, start - 3000)
    while start > floor and (not lines[start - 1].strip() or INDEX_LINE.match(SEE.sub("", lines[start - 1]).rstrip(" ;,."))):
        start -= 1
    entries = []
    for line in lines[start:]:
        m = INDEX_LINE.match(SEE.sub("", line).rstrip(" ;,."))
        if not m:
            continue
        name, tail_numbers = m.group(1).strip(" ,.;:-—–"), m.group(2)
        pages = []
        for a, b in re.findall(r"(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?", tail_numbers):
            a = int(a)
            b = int(b) if b else a
            if b < a:  # « 167-9 »
                b = int(str(a)[:len(str(a)) - len(str(b))] + str(b)) if len(str(b)) < len(str(a)) else a
            pages += list(range(a, min(b, a + 5) + 1))
        see = [x.strip() for x in SEE.findall(line)]
        if (name[:1].islower() or name[:1] in "—–-") and entries:
            entries[-1][1] += pages
            entries[-1][2] += see
        elif name:
            entries.append([name, pages, see])
    return {"entries": entries, "start": start}


def index_kind(entries):
    """Whether what parse_index found at the end of a book is an index (names in the order of the alphabet) or a table of
    contents (titles in the order of the pages), which some books print where the index would be (55 of 1600, 15/12).

    Args:
        entries (list): parse_index's entries.

    Returns:
        str | None: « index », « table », None when nothing was found.
    """
    if not entries:
        return None
    firsts = []
    for name, pages, _ in entries:
        letters = [c for c in fold(name) if c.isalpha()]
        firsts.append((letters[0] if letters else "", pages[0] if pages else 0))
    pairs = list(zip(firsts, firsts[1:]))
    if not pairs:
        return "index"
    alpha = sum(1 for a, b in pairs if a[0] and b[0] and b[0] >= a[0]) / float(len(pairs))
    up = sum(1 for a, b in pairs if b[1] >= a[1]) / float(len(pairs))
    return "table" if up >= 0.75 and alpha < 0.75 else "index"


def _wanted_words(forms):
    """The words an index or a table is looked through for: the longest word of each form (four letters or more), and
    whether the form is a prefix (« Burgund* »)."""
    wanted = []
    for f in forms:
        words = [w for w in fold(f.rstrip("*")).split() if len(w) >= 4]
        if words:
            wanted.append((max(words, key=len), f.endswith("*")))
    return wanted


def names_in(text, forms):
    """Whether a passage names one of the forms: a long form anywhere (accents, case, punctuation and an OCR line-end
    hyphen aside), a prefix « stem* » at the start of a word, a short name (« Apt », « Die ») as a whole word, written as
    the name is written.

    Args:
        text (str): the passage.
        forms (list[str]): the name's forms.

    Returns:
        bool: True when one of them is there.
    """
    folded = None
    for f in forms:
        key = fold(f.rstrip("*"))
        if not key:
            continue
        if f.endswith("*") or len(key) >= 4:
            if folded is None:
                folded = fold(text)
                folded = folded + " " + re.sub(r"(\w)- (\w)", r"\1\2", folded)
            if (re.search(r"(?<!\w)" + re.escape(key), folded) if f.endswith("*") else key in folded):
                return True
        elif re.search(r"(?<!\w)%s(?!\w)" % re.escape(f.strip()), text):
            return True
    return False


YEAR_RANGE = re.compile(r"(?<!\d)(\d{3,4})\s*(?:[-–—]|\bà\b|\ba\b|\bal\b|\bau\b|\bbis\b|\bto\b)\s*(\d{2,4})(?!\d)")
YEAR_ONE = re.compile(r"(?<!\d)(\d{3,4})(?!\d)")


def years_cover(text, year):
    """Whether a title holds the year: a span of years around it (« (473-516) », « de 1099 à 1135 », « 1135-38 »), or
    the year itself, give or take one.

    Args:
        text (str): a chapter's title.
        year (int): the year sought.

    Returns:
        bool: True when the chapter is about that year.
    """
    for m in YEAR_RANGE.finditer(text):
        a, b = m.group(1), m.group(2)
        b = int(a[:len(a) - len(b)] + b) if len(b) < len(a) else int(b)
        a = int(a)
        if 100 <= a < b <= 1900 and b - a <= 400 and a <= year <= b:
            return True
    return any(100 <= int(m.group(1)) <= 1900 and abs(int(m.group(1)) - year) <= 1 for m in YEAR_ONE.finditer(text))


def table_ranges(entries):
    """The pages of each entry of a table: its own span (« S. 13 — 56 »), else up to the page before the next entry
    (at most sixty pages), ten pages for the last one.

    Args:
        entries (list): [title, first page, last page or None].

    Returns:
        list: [title, first page, last page].
    """
    out = []
    for i, (title, first, last) in enumerate(entries):
        if last is None:
            nxt = next((e[1] for e in entries[i + 1:] if e[1] > first), None)
            last = min(nxt - 1, first + 60) if nxt else first + 10
        out.append([title, first, max(first, last)])
    return out


# The title of a table of contents, in the languages of the library (an index's own title is not one: INDEX_TITLE).
TOC_TITLE = re.compile(r"^\W{0,4}(?:table\s+d\w{0,3}s?\s+mat|table\s+analytique|table\s+g[ée]n[ée]rale|tables?\s+des\s+chap|table\s*[.:]?\s*$"
                       r"|sommaire|inhalt|contents|table\s+of\s+contents|[íi]ndice(?!\s+(?:alfab|onom|de\s+nombres|de\s+personas|dei\s+nomi|analitico|toponim))"
                       r"|[Íí]ndex|tabla\s+de|sumario|(?:inhalts)?[üu]bersicht|index\s+capitulorum|capitula\b)", re.I)
INDEX_TITLE = re.compile(r"^\W{0,4}(?:index\b(?!\s+capitulorum)|table\s+alphab|table\s+des\s+noms|table\s+onomastique|(?:namen|orts|personen|sach|wort)[- ]?(?:und\s+\w+)?register"
                         r"|register\b|[íi]ndice\s+(?:alfab|onom|de\s+nombres|dei\s+nomi|analitico))", re.I)
# A page given in the text of a table (« S. 13 — 56 », « p. 301-309 », « pp. 12-15 »), and a page at the end of a line
# (« II. Noms modernes ........ 633 »).
TOC_REF = re.compile(r"(?<!\w)(?:S|p|pp|pag|Seite|Seiten|page|pages|pág|págs)\.?\s*(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?(?!\d)", re.I)
TOC_END = re.compile(r"^(.*?(?:[^\W\d_]|[)\]»’']))[\s.·…_,:;\-–—]+(\d{1,4})\s*\.?\s*$")
LONE_NUMBER = re.compile(r"^\W*\d{1,4}\W*$")


def _toc_join(pieces):
    """The pieces of a title, across its lines (a word cut by a line-end hyphen joined again), without the dots, dashes
    and colons around it."""
    out = ""
    for piece in pieces:
        piece = piece.strip()
        if not piece:
            continue
        if out.endswith("-") and piece[:1].islower():
            out = out[:-1] + piece
        else:
            out = (out + " " + piece) if out else piece
    return re.sub(r"\s+", " ", out).strip(" .;,:—–-·…_")


def _toc_add(entries, title, first, last, max_page):
    """One entry of a table, when it is one: a title with letters and a page the book has."""
    if sum(1 for c in title if c.isalpha()) < 2 or first < 1 or (max_page and first > max_page):
        return False
    if last is not None and (last < first or last - first > 300 or (max_page and last > max_page)):
        last = None
    entries.append([title[:200], first, last])
    return True


def _read_toc(lines, start, max_page):
    """The entries of a table from the line after its title, to the index that follows it or forty lines without a page.

    Returns:
        tuple[list, int]: ([title, first, last or None]...; the last line read).
    """
    entries, buf, quiet, i = [], [], 0, start
    while i < len(lines) and i < start + 4000:
        text = lines[i].strip()
        i += 1
        if not text or LONE_NUMBER.match(text) or (len(text) <= 70 and TOC_TITLE.match(text)):
            continue
        if entries and len(text) <= 70 and INDEX_TITLE.match(text):
            break
        refs = list(TOC_REF.finditer(text))
        if refs:
            pos, added = 0, False
            for m in refs:
                added = _toc_add(entries, _toc_join(buf + [text[pos:m.start()]]), int(m.group(1)),
                                 int(m.group(2)) if m.group(2) else None, max_page) or added
                buf, pos = [], m.end()
            buf = [text[pos:]] if text[pos:].strip(" .;,:—–-") else []
            if added:
                quiet = 0
                continue
        else:
            m = TOC_END.match(text)
            if m and _toc_add(entries, _toc_join(buf + [m.group(1)]), int(m.group(2)), None, max_page):
                buf, quiet = [], 0
                continue
            buf = (buf + [text])[-3:]
        quiet += 1
        if quiet > (40 if entries else 60):
            break
    return entries, i


def parse_toc(lines, max_page=None):
    """The table of contents of a book, as a reader uses it when the book has no index: each chapter or paragraph with
    its pages. The table is looked for under its title (« Table des matières », « Inhalt », « Contents », « Índice »…)
    at the front of the book (the first 15 %) and at its end (the last 40 %), and read as it is printed: a title with
    its page at the end of the line (the title may run over two or three lines), or an analytical table where each item
    carries its pages (« Lyon S. 13 — 56: Haupt- und Residenzstadt S. 13. — Syagrius S. 15 »). A table is kept with six
    entries at least, their pages going up (seven times in ten); the longest one when the book has several.

    Args:
        lines (list[str]): the book's lines.
        max_page (int | None): above this, a number is not a page of the book (a year, say).

    Returns:
        dict: {"entries": [[title, first page, last page]...], "start": the title's line or None, "how"}.
    """
    n = len(lines)
    heads = [i for i in list(range(0, max(1, int(n * 0.15)))) + list(range(max(int(n * 0.15), int(n * 0.6)), n))
             if len(lines[i].strip()) <= 70 and TOC_TITLE.match(lines[i])]
    best, read_to = {"entries": [], "start": None, "how": None}, -1
    for h in heads:
        if h < read_to:
            continue
        entries, read_to = _read_toc(lines, h + 1, max_page)
        firsts = [e[1] for e in entries]
        up = sum(1 for a, b in zip(firsts, firsts[1:]) if b >= a) / float(max(1, len(firsts) - 1))
        if len(entries) >= 6 and up >= 0.7 and len(entries) > len(best["entries"]):
            best = {"entries": table_ranges(entries), "start": h, "how": "sous son titre"}
    return best


def _fetch_json(url):
    """GET a JSON document (Wikidata).

    Args:
        url (str): the URL.

    Returns:
        dict: the document.
    """
    req = urllib.request.Request(url, headers={"User-Agent": "historical-atlas-research/0.1 (non-commercial)"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))
