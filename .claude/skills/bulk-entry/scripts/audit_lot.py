#!/usr/bin/env python3
"""Audit one researcher's report (JSON): python3 -I audit_lot.py <report.json> prints the verdict as JSON; exit
0 = PASS, 1 = REJECT. Checks: every quotation is found verbatim in its file; chain links rest on a work
(primary, scholarly, historian-atlas), never on an encyclopaedia; every chain reaches a sovereign; every
holder's top polity (topPolityQid) agrees with the cartotheque macro-frame (expectedMacroQid, from
cadre.tsv) or the town carries borderConflict with two scholarly witnesses. The reports of a year before feudalism
(/peoples-and-territories) keep their witnesses under 'peoples' and 'limits': every quotation of those is checked the
same way, and each people or limit must have one. A report in which nothing was checked is refused, never passed
(2026-12-16: the lots of India 500 had passed with checkedCount 0). Writes nothing. Imported by build_saisie.py,
rapport_html.py and chasse.py.
"""
import json
import os
import re
import sys

SCHOLARLY = {"primary", "scholarly", "historian-atlas"}

# The lists this audit reads. Any other non-empty list of a report (links, lords, territories, findings…) is named in
# the refusal of a report where nothing was checked, so the reader knows what was left unread.
READ_KEYS = ("districts", "towns", "peoples", "limits")
# The status of a limit nobody has read yet: it claims nothing, so it needs no witness.
OPEN_LIMIT = "à lire"
# The prefixes of a people's and a limit's place in an error (people_place, limit_place): blocages.py reads them to
# know that such an error concerns no town.
PEOPLE_PREFIX = "peuple "
LIMIT_PREFIX = "limite "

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

def check_witness(w: dict, label: str, errors: list):
    """Check one witness (a quotation with its file) and append any error found.

    Args:
        w (dict): the witness: 'file' (path of the source text), 'quote' (the quotation), 'kind' and other keys.
        label (str): what the witness is about, written in the error's 'place'.
        errors (list): the error list, appended to in place with {'place', 'check', 'detail'}; checks: missing_witness, missing_file, empty_quote (under 5 characters), quote_mismatch (not found verbatim after whitespace normalisation).
    """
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
    with open(fpath, "r", encoding="utf-8", errors="replace") as f:
        content = norm(f.read())
    if norm(quote) not in content:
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

def audit_peoples_and_limits(data: dict, errors: list) -> int:
    """Check the 'peoples' and 'limits' of a report of a year before feudalism (/peoples-and-territories).

    Every quotation is checked by check_witness. A people or a limit without any witness is refused (people_without_witness,
    limit_without_witness) unless it declares the gap itself: a people marked fragile, a limit whose status is « à lire »
    (nothing read yet, nothing claimed). Kinds are not checked: these reports do not always declare one.

    Args:
        data (dict): the report.
        errors (list): the error list, appended to in place.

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
            check_witness(w, name, errors)
    for l in limits:
        name = limit_place(l.get("between"))
        witnesses = limit_witnesses(l)
        checked += 1 if witnesses else 0
        if not witnesses and l.get("status") != OPEN_LIMIT:
            errors.append({"place": name, "check": "limit_without_witness", "detail": "Limit given without any witness: a witness, or status « à lire »."})
        for w in witnesses:
            check_witness(w, name, errors)
    return checked

def chain_top_status(chain: list):
    """Read the status of a chain's top link.

    Args:
        chain (list[dict]): the links of a hierarchy chain, each with a 'status'.

    Returns:
        str | None: the last link's status ('sovereign', 'independent', 'unknown'...), None for an empty chain.
    """
    return chain[-1].get("status") if chain else None

def audit_report(report_path: str) -> dict:
    """Audit one researcher's or reader's report against the saved texts and the macro-frame.

    Checks every witness of districts, towns, peoples and limits, that a chain reaches a sovereign and its top polity is set (topPolityQid), that towns carry expectedMacroQid, that a holder is not asserted on an encyclopaedia alone, and that a top polity differing from the macro-frame carries borderConflict with two scholarly witnesses. Writes nothing.

    Args:
        report_path (str): path of the report JSON ('districts', 'towns', 'peoples', 'limits').

    Returns:
        dict: {'report': file name, 'status': 'PASS' or 'REJECT', 'checkedCount': int (districts, towns, and the
        peoples and limits that carry a witness), 'errors': [{'place', 'check', 'detail'}]}; a report with nothing to check is REJECT (nothing_checked).
    """
    with open(report_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    errors = []
    districts = data.get("districts") or []
    towns = data.get("towns") or []
    district_index = {}

    for d in districts:
        dname = d.get("district", "unknown-district")
        chain = d.get("chain") or []
        district_index[dname] = d
        if d.get("holder") and not chain:
            errors.append({"place": dname, "check": "empty_chain", "detail": "District has a holder but no hierarchical chain."})

        reached_top = False
        for idx, link in enumerate(chain):
            lord = link.get("lord", f"link-{idx}")
            w = link.get("witness")
            check_witness(w, f"{dname} -> {lord}", errors)
            if isinstance(w, dict) and w.get("kind") not in SCHOLARLY:
                errors.append({"place": f"{dname} -> {lord}", "check": "weak_chain_source", "detail": f"Chain link relies on {w.get('kind')}"})
            if link.get("status") in {"sovereign", "unknown", "independent"}:
                reached_top = True

        if chain and not reached_top:
            errors.append({"place": dname, "check": "incomplete_chain", "detail": "Chain does not reach status 'sovereign', 'independent', or 'unknown'."})

        if d.get("holder") and chain and not d.get("topPolityQid") and chain_top_status(chain) != "unknown":
            errors.append({"place": dname, "check": "missing_top_polity", "detail": "District has a holder and a closed chain but no topPolityQid, so the macro-frame cannot be checked."})

    for t in towns:
        tname = t.get("name", "unknown-town")
        holder = t.get("holder")
        witnesses = t.get("witnesses") or []

        for w in witnesses:
            check_witness(w, tname, errors)

        ex_w = (t.get("existence") or {}).get("witness")
        if ex_w:
            check_witness(ex_w, f"{tname} (existence)", errors)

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
        top_qid = dref.get("topPolityQid") or t.get("topPolityQid")
        if holder and not top_qid and not dref:
            errors.append({"place": tname, "check": "missing_top_polity", "detail": "Holder asserted without any topPolityQid (on the town or its district)."})
        if holder and top_qid and top_qid != macro_qid:
            if not t.get("borderConflict") or len(scholarly_w) < 2:
                errors.append({
                    "place": tname,
                    "check": "unverified_enclave",
                    "detail": f"Top polity QID '{top_qid}' contradicts macro-frame '{macro_qid}' without borderConflict + 2 scholarly witnesses."
                })

    checked = len(districts) + len(towns) + audit_peoples_and_limits(data, errors)
    if not checked:
        unread = sorted(k for k, v in data.items() if k not in READ_KEYS and isinstance(v, list) and v)
        errors.append({"place": os.path.basename(report_path), "check": "nothing_checked",
                       "detail": "No district, town, people or limit in this report: nothing was checked%s." % (
                           " (lists not read by this audit: %s)" % ", ".join(unread) if unread else "")})

    return {
        "report": os.path.basename(report_path),
        "status": "PASS" if not errors else "REJECT",
        "checkedCount": checked,
        "errors": errors,
    }

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python3 -I audit_lot.py <path/to/report.json>", file=sys.stderr)
        sys.exit(2)
    res = audit_report(sys.argv[1])
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["status"] == "PASS" else 1)
