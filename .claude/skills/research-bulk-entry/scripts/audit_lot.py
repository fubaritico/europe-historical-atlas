#!/usr/bin/env python3
"""Audit one researcher's report (JSON): python3 -I audit_lot.py <report.json> prints the verdict as JSON; exit
0 = PASS, 1 = REJECT. Checks: every quotation is found verbatim in its file; chain links rest on a work
(primary, scholarly, historian-atlas), never on an encyclopaedia; every chain reaches a sovereign; every
holder's top territory (topTerritoryQid) agrees with the cartotheque macro-frame (expectedMacroQid, from
cadre.tsv) or the town carries borderConflict with two scholarly witnesses. The reports of a year before feudalism
(/research-peoples-and-territories) keep their witnesses under 'peoples' and 'limits': every quotation of those is checked the
same way, and each people or limit must have one; so are the 'findings' of a book reader (agents/book-reader.md). A report in which nothing was checked is refused, never passed
(2026-12-16: the lots of India 500 had passed with checkedCount 0). Writes nothing. Imported by build_saisie.py,
rapport_html.py and chasse.py.
"""
import functools
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pages_livre import strip_marks  # noqa: E402

# A page mark a quotation copied across two pages carries (« … live === page 57 === in the north … »): the book's text is
# compared without its marks (pages_livre.strip_marks), so the quotation is too.
INLINE_MARK_RE = re.compile(r"\s*={2,}\s*page\s+[^=\n]+?\s*={2,}\s*", re.IGNORECASE)

SCHOLARLY = {"primary", "scholarly", "historian-atlas"}
# A bishop's see and an archbishop's (or a patriarch's), by the words of their names (REPO-764): « évêché de Liège »,
# « prince-évêque », « Hochstift »… — never « archevêché », whose « évêché » is inside a word.
EPISCOPAL_RE = re.compile(r"\b(évêchés?|évêques?|evêchés?|eveches?|eveques?|diocèses?|dioceses?|bishoprics?|bishops?|"
                          r"prince-évêchés?|hochstifts?|bistums?|fürstbistums?|bischofs?)\b", re.IGNORECASE)
ARCHIEPISCOPAL_RE = re.compile(r"(archevêché|archevêque|archeveche|archeveque|archidiocèse|archdiocese|archbishop|"
                               r"erzbistum|erzstift|erzbischof|patriarca|patriarch)", re.IGNORECASE)

# The lists this audit reads. Any other non-empty list of a report (links, lords, territories, findings…) is named in
# the refusal of a report where nothing was checked, so the reader knows what was left unread.
READ_KEYS = ("districts", "towns", "territories", "peoples", "limits", "findings")
# The status of a limit nobody has read yet: it claims nothing, so it needs no witness.
OPEN_LIMIT = "à lire"
# The prefixes of a people's and a limit's place in an error (people_place, limit_place): blocages.py reads them to
# know that such an error concerns no town.
PEOPLE_PREFIX = "peuple "
LIMIT_PREFIX = "limite "
FINDING_PREFIX = "trouvaille "

def people_place(name) -> str:
    """The place of a people in an error or a claim, shared by audit_lot.py, juge_sens.py and blocages.py.

    Args:
        name (str | None): the people's name.

    Returns:
        str: « peuple <name> »; a « / » in the name becomes « - », because blocages.py splits a place on « / ».
    """
    return PEOPLE_PREFIX + (name or "?").replace(" / ", " - ")

def limit_place(between) -> str:
    """The place of a limit between territories in an error or a claim, shared like people_place.

    Args:
        between (list[str] | None): the territories on each side.

    Returns:
        str: « limite <A> et <B> », never a « / » (blocages.py splits a place on it).
    """
    return LIMIT_PREFIX + " et ".join((side or "?").replace(" / ", " - ") for side in (between or ["?"]))

def norm(text: str) -> str:
    """Normalise whitespace so a quotation can be compared with its source file.

    Args:
        text (str): any text, None accepted.

    Returns:
        str: every run of whitespace collapsed to one space, trimmed; empty for None.
    """
    return re.sub(r"\s+", " ", text or "").strip()

@functools.lru_cache(maxsize=16)
def book_text(path: str, mtime: float) -> str:
    """A source file's text without its page marks, whitespace normalised, kept for the next quotations of the same book.

    Args:
        path (str): the file.
        mtime (float): its modification time, part of the key so that a changed file is read again.

    Returns:
        str: the normalised text.
    """
    with open(path, "r", encoding="utf-8", errors="replace") as f:
        return norm(strip_marks(f.read()))

def check_witness(w: dict, label: str, errors: list, seen=None):
    """Check one witness (a quotation with its file) and append any error found.

    Args:
        w (dict): the witness: 'file' (path of the source text), 'quote' (the quotation), 'kind' and other keys.
        label (str): what the witness is about, written in the error's 'place'.
        errors (list): the error list, appended to in place with {'place', 'check', 'detail'}; checks: missing_witness, missing_file, empty_quote (under 5 characters), quote_mismatch (not found verbatim after whitespace normalisation).
        seen (set | None): the ids of the witnesses already checked in this audit, added to; audit_report's walk skips them.
    """
    if seen is not None:
        seen.add(id(w))
    if not isinstance(w, dict):
        errors.append({"place": label, "check": "missing_witness", "detail": "Witness is not a dict."})
        return
    fpath = w.get("file")
    quote = w.get("quote")
    if not fpath or not os.path.isfile(fpath):
        errors.append({"place": label, "check": "missing_file", "detail": f"File not found: {fpath}"})
        return
    if not quote or len(norm(quote)) < 5:
        errors.append({"place": label, "check": "empty_quote", "detail": "Quote is empty or too short."})
        return
    if norm(INLINE_MARK_RE.sub(" ", quote)) not in book_text(fpath, os.path.getmtime(fpath)):
        errors.append({"place": label, "check": "quote_mismatch", "detail": f"Quote not found verbatim in {fpath}"})

def limit_witnesses(limit: dict) -> list:
    """The witnesses of one limit between territories: its 'witnesses' list, or the single 'witness' some reports write.

    Args:
        limit (dict): a limit of a report ('between', 'feature', 'witnesses' or 'witness').

    Returns:
        list[dict]: the witnesses, empty when the limit has none.
    """
    found = list(limit.get("witnesses") or [])
    if isinstance(limit.get("witness"), dict):
        found.append(limit["witness"])
    return found

def finding_place(finding: dict) -> str:
    """The place of a book reader's finding in an error or a claim, shared like people_place.

    Args:
        finding (dict): a finding ('name', else 'event', else 'question').

    Returns:
        str: « trouvaille <name> », never a « / » (blocages.py splits a place on it).
    """
    name = finding.get("name") or finding.get("event") or finding.get("question") or "?"
    return FINDING_PREFIX + str(name).replace(" / ", " - ")

def finding_witnesses(finding: dict) -> list:
    """The witnesses of one finding of a book reader (agents/book-reader.md, « findings »): its 'witnesses' list, its
    'otherWitnesses', the 'witnesses' of each author's answer it holds (« wood »: {'position', 'witnesses'}, Tolbiac,
    2026-12-14), and the quotation written on the finding itself when it names its file (the first reports, Jordanes,
    2026-12-14). A quotation on the finding without a file is the summary of a witness of the list, not a witness.

    Args:
        finding (dict): a finding of a report.

    Returns:
        list[dict]: the witnesses, empty when the finding has none.
    """
    found = list(finding.get("witnesses") or []) + list(finding.get("otherWitnesses") or [])
    for value in finding.values():
        if isinstance(value, dict):
            found += list(value.get("witnesses") or [])
    if finding.get("file") and finding.get("quote"):
        found.insert(0, finding)  # the finding itself, never a copy: the audit's walk knows it by its identity
    return found

def audit_findings(data: dict, errors: list, seen=None) -> int:
    """Check the 'findings' of a book reader's report (agents/book-reader.md): every quotation by check_witness; a
    finding without any witness is refused (finding_without_witness) unless it is marked fragile.

    Args:
        data (dict): the report.
        errors (list): the error list, appended to in place.
        seen (set | None): forwarded to check_witness.

    Returns:
        int: the number of findings that carry at least one witness.
    """
    checked = 0
    for f in data.get("findings") or []:
        name = finding_place(f)
        witnesses = finding_witnesses(f)
        checked += 1 if witnesses else 0
        if not witnesses and not f.get("fragile"):
            errors.append({"place": name, "check": "finding_without_witness", "detail": "Finding given without any witness: a witness, or fragile: true."})
        for w in witnesses:
            check_witness(w, name, errors, seen)
    return checked

def audit_peoples_and_limits(data: dict, errors: list, seen=None) -> int:
    """Check the 'peoples' and 'limits' of a report of a year before feudalism (/research-peoples-and-territories).

    Every quotation is checked by check_witness. A people or a limit without any witness is refused (people_without_witness,
    limit_without_witness) unless it declares the gap itself: a people marked fragile, a limit whose status is « à lire »
    (nothing read yet, nothing claimed). Kinds are not checked: these reports do not always declare one.

    Args:
        data (dict): the report.
        errors (list): the error list, appended to in place.
        seen (set | None): forwarded to check_witness.

    Returns:
        int: the number of peoples and limits that carry at least one witness: a declared gap (fragile people,
        limit « à lire ») is let through but never counted, so a report made only of gaps is still nothing_checked.
    """
    peoples = data.get("peoples") or []
    limits = data.get("limits") or []
    checked = 0
    for p in peoples:
        name = people_place(p.get("people"))
        witnesses = p.get("witnesses") or []
        checked += 1 if witnesses else 0
        if not witnesses and not p.get("fragile"):
            errors.append({"place": name, "check": "people_without_witness", "detail": "People given without any witness: a witness, or fragile: true with what was searched in the note."})
        for w in witnesses:
            check_witness(w, name, errors, seen)
    for l in limits:
        name = limit_place(l.get("between"))
        witnesses = limit_witnesses(l)
        checked += 1 if witnesses else 0
        if not witnesses and l.get("status") != OPEN_LIMIT:
            errors.append({"place": name, "check": "limit_without_witness", "detail": "Limit given without any witness: a witness, or status « à lire »."})
        for w in witnesses:
            check_witness(w, name, errors, seen)
    return checked

def quoted_witnesses(node, path=""):
    """Every witness of a report, whatever its format: each dict that carries both a 'quote' and a 'file'.

    Args:
        node: any part of the report (dict, list or value).
        path (str): where the part stands in the report (« links[3].witnesses[0] »), for the error's place.

    Returns:
        list[tuple[str, dict]]: (path, witness) in report order; a witness is not searched inside.
    """
    found = []
    if isinstance(node, dict):
        if node.get("quote") and node.get("file"):
            return [(path or "rapport", node)]
        for key, value in node.items():
            found += quoted_witnesses(value, "%s.%s" % (path, key) if path else str(key))
    elif isinstance(node, list):
        for i, value in enumerate(node):
            found += quoted_witnesses(value, "%s[%d]" % (path, i))
    return found

def chain_top_status(chain: list):
    """Read the status of a chain's top link.

    Args:
        chain (list[dict]): the links of a hierarchy chain, each with a 'status'.

    Returns:
        str | None: the last link's status ('sovereign', 'independent', 'unknown'...), None for an empty chain.
    """
    return chain[-1].get("status") if chain else None

def audit_chain(name: str, chain: list, errors: list, seen=None):
    """Check a chain link by link: its witness word for word, a work and never an encyclopaedia, and a top reached.

    Args:
        name (str): the district's or territory's name, written in the errors' 'place'.
        chain (list[dict]): the links, each with 'lord', 'witness' and 'status'.
        errors (list): appended to with weak_chain_source, incomplete_chain and the witnesses' own checks.
        seen (set | None): the witnesses already checked, added to.
    """
    reached_top = False
    for idx, link in enumerate(chain):
        lord = link.get("lord", f"link-{idx}")
        w = link.get("witness")
        check_witness(w, f"{name} -> {lord}", errors, seen)
        if isinstance(w, dict) and w.get("kind") not in SCHOLARLY:
            errors.append({"place": f"{name} -> {lord}", "check": "weak_chain_source", "detail": f"Chain link relies on {w.get('kind')}"})
        # « ended »: a title the reading says no longer exists at the year has no one above (REPO-764)
        if link.get("status") in {"sovereign", "unknown", "independent", "ended"}:
            reached_top = True
    if chain and not reached_top:
        errors.append({"place": name, "check": "incomplete_chain", "detail": "Chain does not reach status 'sovereign', 'independent', 'ended', or 'unknown'."})


def audit_territories(territories: list, errors: list, seen=None):
    """Check the territories of a report with no town (REPO-764) as a district and its towns are checked.

    Each chain is checked link by link (audit_chain); a closed chain needs its top territory; a top that differs from the
    frame's territory (cadre.tsv, expectedMacroQid), or a territory with no frame, needs two independent scholarly works.

    Args:
        territories (list[dict]): {territory, chain, topTerritoryQid, expectedMacroQid…}, as chasse.py writes them.
        errors (list): appended to with empty_chain, spiritual_link, missing_top_territory, missing_macro_frame,
            unverified_enclave and the chain's own checks.
        seen (set | None): the witnesses already checked, added to.
    """
    for t in territories:
        name = t.get("territory", "unknown-territory")
        chain = t.get("chain") or []
        if not chain:
            errors.append({"place": name, "check": "empty_chain", "detail": "Territory has no hierarchical chain."})
            continue
        audit_chain(name, chain, errors, seen)
        for link in chain:
            # The Church: the link sought is temporal; a bishopric under its archbishopric is the spiritual order, never
            # entered as a subjection (the historian, 2026-12-21; the base holds none in 1400).
            if EPISCOPAL_RE.search(link.get("lord") or "") and ARCHIEPISCOPAL_RE.search(link.get("holdsOf") or ""):
                errors.append({"place": f"{name} -> {link.get('lord')}", "check": "spiritual_link",
                               "detail": f"A bishopric under an archbishopric ({link.get('holdsOf')}) is a spiritual bond, not the temporal link sought."})
        for w in t.get("witnesses") or []:
            check_witness(w, f"{name} (second témoin)", errors, seen)
        top, macro = t.get("topTerritoryQid"), t.get("expectedMacroQid")
        # an ended title has no territory above it to check against the frame
        if not top and chain_top_status(chain) not in ("unknown", "ended"):
            errors.append({"place": name, "check": "missing_top_territory", "detail": "Territory has a closed chain but no topTerritoryQid, so the macro-frame cannot be checked."})
        all_w = [l.get("witness") for l in chain] + list(t.get("witnesses") or [])
        works = {w.get("work") for w in all_w if isinstance(w, dict) and w.get("kind") in SCHOLARLY} - {None}
        # The top in the frame, or two independent works (the historian, 2026-12-20): a territory from another lot has
        # no frame of its own.
        if not macro and len(works) < 2:
            errors.append({"place": name, "check": "missing_macro_frame", "detail": "No expectedMacroQid from cadre.tsv, and fewer than two independent scholarly works in its chain."})
        elif macro and top and top != macro and len(works) < 2:
            errors.append({"place": name, "check": "unverified_enclave",
                           "detail": f"Top territory QID '{top}' contradicts macro-frame '{macro}' without two independent scholarly works in its chain."})


def audit_report(report_path: str) -> dict:
    """Audit one researcher's or reader's report against the saved texts and the macro-frame.

    Checks every witness of districts, towns, territories (REPO-764), peoples, limits and findings, then every other quotation with its file
    wherever it stands (quoted_witnesses), that a chain reaches a sovereign and its top territory is set (topTerritoryQid), that towns carry expectedMacroQid, that a holder is not asserted on an encyclopaedia alone, and that a top territory differing from the macro-frame carries borderConflict with two scholarly witnesses. Writes nothing.

    Args:
        report_path (str): path of the report JSON ('districts', 'towns', 'territories', 'peoples', 'limits', 'findings').

    Returns:
        dict: {'report': file name, 'status': 'PASS' or 'REJECT', 'checkedCount': int (districts, towns, territories, the
        peoples, limits and findings that carry a witness, and every other quotation with its file), 'quotesChecked':
        int (the quotations checked word for word), 'errors': [{'place', 'check', 'detail'}]}; a report with nothing to check is REJECT (nothing_checked).
    """
    with open(report_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    errors = []
    seen = set()
    districts = data.get("districts") or []
    towns = data.get("towns") or []
    district_index = {}

    for d in districts:
        dname = d.get("district", "unknown-district")
        chain = d.get("chain") or []
        district_index[dname] = d
        if d.get("holder") and not chain:
            errors.append({"place": dname, "check": "empty_chain", "detail": "District has a holder but no hierarchical chain."})
        audit_chain(dname, chain, errors, seen)

        if d.get("holder") and chain and not d.get("topTerritoryQid") and chain_top_status(chain) != "unknown":
            errors.append({"place": dname, "check": "missing_top_territory", "detail": "District has a holder and a closed chain but no topTerritoryQid, so the macro-frame cannot be checked."})

    for t in towns:
        tname = t.get("name", "unknown-town")
        holder = t.get("holder")
        witnesses = t.get("witnesses") or []

        for w in witnesses:
            check_witness(w, tname, errors, seen)

        ex_w = (t.get("existence") or {}).get("witness")
        if ex_w:
            check_witness(ex_w, f"{tname} (existence)", errors, seen)

        scholarly_w = [w for w in witnesses if isinstance(w, dict) and w.get("kind") in SCHOLARLY]
        if holder and not scholarly_w and t.get("holderBasis") != "district":
            errors.append({"place": tname, "check": "wikipedia_only_holder", "detail": "Holder asserted without primary/scholarly/historian-atlas witness."})

        macro_qid = t.get("expectedMacroQid")
        if not macro_qid:
            errors.append({"place": tname, "check": "missing_macro_frame", "detail": "Missing expectedMacroQid from cadre.tsv."})
            continue

        ref = t.get("districtRef")
        dref = district_index.get(ref) or {}
        if ref and not dref:
            errors.append({"place": tname, "check": "unknown_district_ref", "detail": f"districtRef '{ref}' names no district of this report."})
        top_qid = dref.get("topTerritoryQid") or t.get("topTerritoryQid")
        if holder and not top_qid and not dref:
            errors.append({"place": tname, "check": "missing_top_territory", "detail": "Holder asserted without any topTerritoryQid (on the town or its district)."})
        if holder and top_qid and top_qid != macro_qid:
            if not t.get("borderConflict") or len(scholarly_w) < 2:
                errors.append({
                    "place": tname,
                    "check": "unverified_enclave",
                    "detail": f"Top territory QID '{top_qid}' contradicts macro-frame '{macro_qid}' without borderConflict + 2 scholarly witnesses."
                })

    territories = data.get("territories") or []
    audit_territories(territories, errors, seen)
    checked = len(districts) + len(towns) + len(territories) + audit_peoples_and_limits(data, errors, seen) + audit_findings(data, errors, seen)
    # Every other quotation with its file, wherever it stands and whatever the report's format (links, lords, a format
    # to come): checked word for word too, so that no new format passes unread (the dev, 2026-12-16).
    for path, w in quoted_witnesses(data):
        if id(w) not in seen:
            check_witness(w, "%s : %s" % (os.path.basename(report_path), path), errors, seen)
            checked += 1
    if not checked:
        unread = sorted(k for k, v in data.items() if k not in READ_KEYS and isinstance(v, list) and v)
        errors.append({"place": os.path.basename(report_path), "check": "nothing_checked",
                       "detail": "No district, town, territory, people, limit or finding with a witness, and no quotation with its file, in this report: nothing was checked%s." % (
                           " (lists not read by this audit: %s)" % ", ".join(unread) if unread else "")})

    return {
        "report": os.path.basename(report_path),
        "status": "PASS" if not errors else "REJECT",
        "checkedCount": checked,
        "quotesChecked": len(seen),
        "errors": errors,
    }

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python3 -I audit_lot.py <path/to/report.json>", file=sys.stderr)
        sys.exit(2)
    res = audit_report(sys.argv[1])
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["status"] == "PASS" else 1)
