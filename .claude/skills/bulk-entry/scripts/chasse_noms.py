#!/usr/bin/env python3
"""Names as clues, the way a reader hunts them: one name becomes every spelling a book may give it.

A historian looking for Mopsuestia also looks for Mamistra and Misis, for the Latin genitive, for the OCR's « rn »
in place of « m » and the old prints' long s read as « f » (« epifcopus »). This module builds those search forms; it
never says what a name means. Used by chasse.py; no I/O, no model. Python 3.8.

The search forms go to the oracle's full-text index (FTS5, accents ignored by its tokenizer):
  - the name itself and every label or alias Wikidata gives its QID (other languages, old names);
  - OCR forms: one « m » read « rn », one inner « s » read « f » (old prints), « v » read « u », « j » read « i »;
  - the stem of a single word of seven letters or more, as a prefix (« Godegis* »: Godegiselus, Godegisels,
    Godegisilus); the hunt drops a stem the index finds everywhere (too vague, as a reader would).
"""
import re
import unicodedata

# Words that never make a clue on their own: articles, titles, common nouns of the reports.
STOP = {
    "le", "la", "les", "de", "du", "des", "et", "en", "au", "aux", "un", "une", "the", "of", "and", "der", "die", "das",
    "von", "und", "im", "am", "zu", "royaume", "comte", "comté", "duché", "seigneurie", "cité", "civitas", "regnum",
    "kingdom", "county", "roi", "rex", "comes", "dux", "episcopus", "évêque", "saint", "sainte", "st", "ste",
}


def fold(text):
    """A comparison key: lower case, no accents, no punctuation, single spaces.

    Args:
        text (str | None): any text.

    Returns:
        str: the key; empty for None.
    """
    t = unicodedata.normalize("NFKD", text or "")
    t = "".join(c for c in t if not unicodedata.combining(c)).lower()
    t = t.replace("ſ", "s").replace("æ", "ae").replace("œ", "oe")
    t = re.sub(r"[^\w\s-]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def ambiguous(name):
    """Whether a name is too short or too common to be searched alone (« Die », « Apt », « Sion »): it is then searched
    close to its context (its region, the frame's polity) until its other names are known.

    Args:
        name (str): a name.

    Returns:
        bool: True for a name of four letters or fewer, or a common word.
    """
    k = fold(name)
    return len(k) <= 4 or k in STOP


def ocr_forms(name):
    """The spellings an OCR or an old print may give a name, at most one substitution each.

    Args:
        name (str): a name as written.

    Returns:
        list[str]: other forms, without the name itself, each once.
    """
    out = []
    low = name
    if "m" in low:
        i = low.index("m")
        out.append(low[:i] + "rn" + low[i + 1:])
    inner = [m.start() for m in re.finditer(r"s(?=[a-zà-ÿ])", low)]
    if inner:
        i = inner[0]
        out.append(low[:i] + "f" + low[i + 1:])
    if "v" in low.lower():
        out.append(re.sub(r"[vV]", lambda m: "u" if m.group(0) == "v" else "U", low, count=1))
    if "j" in low.lower():
        out.append(re.sub(r"[jJ]", lambda m: "i" if m.group(0) == "j" else "I", low, count=1))
    seen, res = {fold(name)}, []
    for f in out:
        if fold(f) not in seen:
            seen.add(fold(f))
            res.append(f)
    return res


def stem_prefix(name):
    """The prefix form of a single long word, for its declensions and inflections.

    Args:
        name (str): a name.

    Returns:
        str | None: « <stem>* » for one word of six letters or more (two letters cut), else None.
    """
    word = name.strip()
    if " " in word or "-" in word or len(word) < 7 or not word.isalpha():
        return None
    return word[:-2] + "*"


def search_forms(name, labels=None, limit=12):
    """Every form under which to search a name: itself, its labels, its OCR forms, its stem.

    Args:
        name (str): the name of the clue.
        labels (list[str] | None): labels and aliases of its QID (Wikidata), any language.
        limit (int): at most this many forms.

    Returns:
        list[str]: forms, the name first, each once (compared folded). A form ending in « * » is a prefix.
    """
    forms, seen = [], set()

    def add(f):
        k = fold(f)
        if f and k and k not in seen and k not in STOP and len(k) > 2:
            seen.add(k)
            forms.append(f)

    add(name)
    for lab in labels or []:
        # Only scripts the books on disk are in (Latin script): Cyrillic or Arabic labels find nothing.
        if re.search(r"[A-Za-zÀ-ÿ]", lab or "") and not re.search(r"[Ѐ-ۿ֐-׿぀-鿿]", lab):
            add(lab)
    for f in list(forms[:3]):
        for o in ocr_forms(f):
            add(o)
    # the stems of the name and of its first long labels, as prefixes: Latin and German endings
    # (« Avennio » -> « Avenn* » finds « civitas Avennicorum »)
    for f in [name] + [x for x in forms[1:4] if not x.endswith("*")]:
        p = stem_prefix(f)
        if p:
            add(p)
    return forms[:limit]


def match_query(forms):
    """The FTS5 expression for any of the forms: each a quoted phrase, a prefix kept as « "stem" * ».

    Args:
        forms (list[str]): the forms (search_forms).

    Returns:
        str | None: the MATCH expression, None when nothing is left.
    """
    parts = []
    for f in forms:
        f = f.replace('"', " ").strip()
        if not f:
            continue
        if f.endswith("*"):
            stem = f[:-1].strip()
            if len(stem) >= 4:
                parts.append('"%s" *' % stem)
        else:
            parts.append('"%s"' % f)
    return " OR ".join(parts) if parts else None


def _phrase(form):
    """One form as an FTS5 phrase: « "Tours" », or « "wisig" * » for a prefix of four letters or more."""
    f = (form or "").replace('"', " ").strip()
    if f.endswith("*"):
        stem = f[:-1].strip()
        return '"%s" *' % stem if len(stem) >= 4 else None
    return '"%s"' % f if f else None


def near_query(firsts, seconds, distance=30, limit=12):
    """The FTS5 expression for two names close to each other in a passage (a place and its holder, say).

    Args:
        firsts (list[str] | str): the forms of one name (a prefix « stem* » allowed).
        seconds (list[str] | str): the forms of the other.
        distance (int): at most this many words between them.
        limit (int): at most this many NEAR clauses (joined by OR).

    Returns:
        str | None: the expression, None when either side is empty.
    """
    firsts = [firsts] if isinstance(firsts, str) else firsts
    seconds = [seconds] if isinstance(seconds, str) else seconds
    a = [p for p in (_phrase(x) for x in firsts) if p]
    b = [p for p in (_phrase(x) for x in seconds) if p]
    parts = ["NEAR(%s %s, %d)" % (x, y, distance) for x in a for y in b][:limit]
    return " OR ".join(parts) if parts else None


def key_stems(names, n=4):
    """The distinctive words of a polity's names, as prefixes for any language: « royaume wisigoth » -> « wisig* ».

    Args:
        names (list[str]): its names (the frame's, Wikidata's labels).
        n (int): at most this many stems.

    Returns:
        list[str]: stems ending in « * », each once.
    """
    out, seen = [], set()
    for name in names:
        for w in re.findall(r"[A-Za-zÀ-ÿ]+", name or ""):
            k = fold(w)
            if len(k) < 5 or k in STOP or k in {"royaume", "kingdom", "konigreich", "regnum", "empire", "reich", "republic",
                                                  "republique", "principaute", "county", "duchy", "herzogtum", "grafschaft"}:
                continue
            for suffix in ("reich", "land", "ia"):
                if k.endswith(suffix) and len(k) - len(suffix) >= 5:
                    w = w[:len(w) - len(suffix)]
                    break
            stem = w[:max(5, len(w) - 3)]
            if fold(stem) not in seen:
                seen.add(fold(stem))
                out.append(stem + "*")
            break
        if len(out) >= n:
            break
    return out


def dehyphen_map(text):
    """The text with OCR line-end hyphens and runs of whitespace removed, and the map back to the original.

    « Gode- \\nghiseltus » (or « Gode- ghiseltus », as a copy shows it) becomes « Godeghiseltus »; every other run of
    whitespace becomes one space. The map gives,
    for each character kept, its index in the original, so a quotation found in the clean text is copied back from
    the original exactly as it stands in the book.

    Args:
        text (str): the original text.

    Returns:
        tuple[str, list[int]]: (clean text, original index of each clean character).
    """
    out, idx = [], []
    i, n = 0, len(text)
    while i < n:
        c = text[i]
        if c == "-" and i + 1 < n and text[i + 1] in " \t\r\n":
            j = i + 1
            while j < n and text[j] in " \t\r\n":
                j += 1
            if j < n and text[j].isalpha() and out and out[-1].isalpha():
                # « Avig-\nnon » in the book, « Avig- non » or « Avignon » in a copy: the same word, read through
                i = j
                continue
        if c in " \t\r\n":
            j = i
            while j < n and text[j] in " \t\r\n":
                j += 1
            if out and out[-1] != " ":
                out.append(" ")
                idx.append(i)
            i = j
            continue
        out.append(c)
        idx.append(i)
        i += 1
    return "".join(out), idx


def find_quote(passage, quote):
    """Find a quotation in a passage, tolerant only of whitespace and OCR line-end hyphens, and give it back as the book has it.

    Args:
        passage (str): the passage's original text.
        quote (str): the quotation a reader copied.

    Returns:
        str | None: the original span (whitespace collapsed to single spaces, as audit_lot.py compares), or None when
        the quotation is not in the passage.
    """
    if not quote or len(quote.strip()) < 5:
        return None
    clean, idx = dehyphen_map(passage)
    q_clean, _ = dehyphen_map(quote.strip())
    pos = clean.find(q_clean)
    if pos < 0:
        return None
    start, end = idx[pos], idx[pos + len(q_clean) - 1] + 1
    return re.sub(r"\s+", " ", passage[start:end]).strip()


def same_name(a, b, ratio=0.85):
    """Whether two names are the same name (folded equal, or one folded form close to the other).

    Args:
        a (str): a name.
        b (str): another.
        ratio (float): the similarity at or above which they are the same (difflib).

    Returns:
        bool: True when they match.
    """
    import difflib
    fa, fb = fold(a), fold(b)
    if not fa or not fb:
        return False
    if fa == fb or (len(fa) > 4 and (fa in fb.split() or fb in fa.split())):
        return True
    return difflib.SequenceMatcher(None, fa, fb).ratio() >= ratio
