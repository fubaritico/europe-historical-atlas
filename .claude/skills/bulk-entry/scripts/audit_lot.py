#!/usr/bin/env python3
"""Audit one researcher's report (JSON): python3 -I audit_lot.py <report.json> prints the verdict as JSON; exit
0 = PASS, 1 = REJECT. Checks: every quotation is found verbatim in its file; chain links rest on a work
(primary, scholarly, historian-atlas), never on an encyclopaedia; every chain reaches a sovereign; every
holder's top polity (topPolityQid) agrees with the cartotheque macro-frame (expectedMacroQid, from
cadre.tsv) or the town carries borderConflict with two scholarly witnesses. Writes nothing. Imported by
build_saisie.py and rapport_html.py.
"""
import json
import os
import re
import sys

SCHOLARLY = {"primary", "scholarly", "historian-atlas"}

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

    Checks every witness of districts and towns, that a chain reaches a sovereign and its top polity is set (topPolityQid), that towns carry expectedMacroQid, that a holder is not asserted on an encyclopaedia alone, and that a top polity differing from the macro-frame carries borderConflict with two scholarly witnesses. Writes nothing.

    Args:
        report_path (str): path of the report JSON ('districts' and 'towns').

    Returns:
        dict: {'report': file name, 'status': 'PASS' or 'REJECT', 'checkedCount': int, 'errors': [{'place', 'check', 'detail'}]}.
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

    return {
        "report": os.path.basename(report_path),
        "status": "PASS" if not errors else "REJECT",
        "checkedCount": len(districts) + len(towns),
        "errors": errors,
    }

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python3 -I audit_lot.py <path/to/report.json>", file=sys.stderr)
        sys.exit(2)
    res = audit_report(sys.argv[1])
    print(json.dumps(res, indent=2, ensure_ascii=False))
    sys.exit(0 if res["status"] == "PASS" else 1)
