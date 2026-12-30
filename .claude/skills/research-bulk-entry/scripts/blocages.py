"""The remarks on each town of a report, town by town: the audit's and the judge's errors tied to the towns they name,
the questions the hunt left open, what it read. Since 2026-12-21 they are internal notes, never a hold (the dev: « une
recherche peut être incomplète mais elle doit donner un résultat »): build_saisie.py keeps them on the record and enters
the town all the same, rapport_html.py shows them under its card. (The names of the functions — blockers, « blocages »
— are older than that decision.) Pure functions but read_hunt (it reads a hunt's state),
used by build_saisie.py and rapport_html.py. Python 3.9.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audit_lot import FINDING_PREFIX, LIMIT_PREFIX, PEOPLE_PREFIX  # noqa: E402

# The hunt's question types, in French for the dev.
QUESTION_TYPES = {"existence": "existence", "detenteur": "détenteur", "territoire": "pouvoir dont la ville relève",
                  "lien": "lien au-dessus", "conflit": "deux lectures s'opposent", "confirmation": "second ouvrage demandé",
                  "second_temoin": "second témoin"}
# The checks of audit_lot.py and juge_sens.py, in French for the dev (the rest shown as they are).
CHECKS = {
    "partial_support_not_fragile": "les citations ne le disent qu'en partie",
    "semantic_unsupported": "aucune citation ne le dit",
    "calendar_conflict": "deux affirmations ne tiennent pas ensemble à cette date",
    "date_mismatch": "les citations parlent d'une autre date",
    "hypothetical_witness": "la citation le présente comme une hypothèse",
    "homage_not_control": "un hommage, pas un contrôle de fait",
    "existence_after_year": "le lieu n'est attesté que bien après l'année",
    "unverified_enclave": "pouvoir différent du cadre des cartes sans second ouvrage",
    "quote_mismatch": "citation introuvable mot pour mot dans le livre",
    "missing_file": "le texte du livre est introuvable",
    "wikipedia_only_holder": "détenteur sur une encyclopédie seule",
    "missing_top_territory": "chaîne sans souverain",
    "incomplete_chain": "chaîne incomplète",
    "empty_chain": "district ou territoire sans chaîne",
    "weak_chain_source": "maillon de chaîne sur une source faible",
    "missing_macro_frame": "pouvoir attendu du cadre manquant",
    "unknown_district_ref": "district inconnu du rapport",
    "nothing_checked": "rien de contrôlé dans ce rapport",
    "nothing_judged": "rien de jugé dans ce rapport",
    "people_without_witness": "peuple sans aucune citation",
    "limit_without_witness": "limite sans aucune citation",
    "juge_sans_verdict": "le juge n'a pas rendu de verdict",
    "finding_without_witness": "trouvaille sans aucune citation",
    "subject_not_named": "aucune citation ne nomme le lieu",
    "identification_du_chercheur": "c'est le rapport, pas la citation, qui identifie le lieu",
    "existence_contredite": "une citation dit que le lieu a disparu",
    "existence_non_suivie": "le lieu n'est plus attesté depuis longtemps",
}
# The places audit_lot.py and juge_sens.py give a people's, a limit's or a finding's error (audit_lot.people_place,
# limit_place, finding_place):
# they concern no town of the report.
NOT_A_TOWN = (PEOPLE_PREFIX, LIMIT_PREFIX, FINDING_PREFIX)


def names_in(place):
    """The names an error's place holds: « royaume des Ostrogoths [D1.c0] / Valence [T2.w0] » -> [royaume des
    Ostrogoths, Valence]; « Lyon -> Gundobad » -> [Lyon]; « Grenoble [T3.w0,T3.w1] » -> [Grenoble].

    Args:
        place (str | None): the error's 'place'.

    Returns:
        list[str]: the names, in order, without their item marks.
    """
    out = []
    for part in (place or "").split(" / "):
        part = re.sub(r"\s*\[[^\]]*\]\s*$", "", part.split(" -> ")[0]).strip()
        if part and part not in out:
            out.append(part)
    return out


def territories_of_error(error, territories):
    """The territories of a report an error names (REPO-764), by the names its place carries (names_in, exact).

    Args:
        error (dict): {'place', 'check', 'detail'} of audit_lot.py or juge_sens.py.
        territories (list[dict]): the report's territories ({'territory'}).

    Returns:
        list[str]: the territories it names, in the report's order.
    """
    names = names_in(error.get("place"))
    return [t.get("territory") for t in territories if t.get("territory") in names]


def towns_of_error(error, towns, territories=None):
    """The towns of a report an error concerns: the towns it names, and the towns of every district it names.

    Args:
        error (dict): {'place', 'check', 'detail'} of audit_lot.py or juge_sens.py.
        towns (list[dict]): the report's towns ({'name', 'districtRef'}).

    Returns:
        list[str]: town names; every town of the report when the error names none of them nor of their districts
        (an error that cannot be placed is a remark on the whole report, never on nothing); none for an error that
        names only peoples or limits (« peuple Gupta », « limite Huns et royaumes indiens »): a people or a limit of a
        year before feudalism is a claim of its own, and its error is never a remark on the report's towns; none either
        for an error that names only territories of the report (REPO-764): it is a remark on their links.
    """
    every = names_in(error.get("place"))
    # A name both a town and a territory stays a town's (Copilot, PR #12): its blockers are kept, never dropped.
    towns_named = {t.get("name") for t in towns} | {t.get("districtRef") for t in towns}
    known = {t.get("territory") for t in territories or []} - towns_named
    names = [n for n in every if not n.startswith(NOT_A_TOWN) and n not in known]
    if every and not names:
        return []
    hit = []
    for t in towns:
        if t.get("name") in names or (t.get("districtRef") and t.get("districtRef") in names):
            hit.append(t.get("name"))
    return hit or [t.get("name") for t in towns]


def blockers(report, audit, judgment):
    """The remarks on each town of a report: the audit's and the judge's errors tied to it (notes, never a hold).

    Args:
        report (dict): the report ({'towns', ...}).
        audit (dict): audit_lot.audit_report's result ({'status', 'errors'}).
        judgment (dict | None): juge_sens.latest_judgment's result ({'status', 'errors'}).

    Returns:
        dict: {town name: [{'source': 'audit' | 'juge', 'check', 'label', 'place', 'detail'}]}; empty when both passed.
    """
    towns = report.get("towns") or []
    territories = report.get("territories") or []
    out = {}
    for source, res in (("audit", audit), ("juge", judgment)):
        if not res or res.get("status") == "PASS":
            continue
        for e in res.get("errors") or []:
            for name in towns_of_error(e, towns, territories):
                out.setdefault(name, []).append({"source": source, "check": e.get("check"),
                                                 "label": CHECKS.get(e.get("check"), e.get("check")),
                                                 "place": e.get("place"), "detail": (e.get("detail") or "")[:600]})
    return out


def refusal_without_town(audit, judgment):
    """What to say of a report rejected by the audit or the judge when no town of it is held back (nothing checked, an
    error on a people or a limit): the refusal is said, never silent (the dev, 2026-10-11).

    Args:
        audit (dict): audit_lot.audit_report's result ({'status', 'errors'}).
        judgment (dict | None): juge_sens.latest_judgment's result ({'status', 'errors'}).

    Returns:
        str | None: « audit REJECT, juge PASS — <checks> », or None when both passed.
    """
    results = [("audit", audit), ("juge", judgment or {})]
    if not any(res.get("status") == "REJECT" for _, res in results):
        return None
    checks = sorted({e.get("check") for _, res in results for e in (res.get("errors") or [])})
    return "%s — %s" % (", ".join("%s %s" % (k, res.get("status") or "?") for k, res in results), ", ".join(checks))


def open_questions(town):
    """The hunt's questions on a town left open (the report's 'chasse': {question id: '<type> : <state>'}).

    Returns:
        list[dict]: {'id', 'type', 'label'}, the open ones only.
    """
    out = []
    for qid, state in sorted((town.get("chasse") or {}).items()):
        qtype, _, etat = (state or "").partition(" : ")
        if etat.strip() == "ouverte":
            out.append({"id": qid, "type": qtype.strip(), "label": QUESTION_TYPES.get(qtype.strip(), qtype.strip())})
    return out


def partial_only(town):
    """A town of a hunt (chasse.py) whose holder rests on partial quotations only (the hunt's « fragile »: its question
    was closed without one full answer — the historian's review of G2, 2026-12-15: Apt, Carpentras, Cavaillon, Grenoble).
    An older report's fragile town is not concerned: it was entered marked fragile, by the method of its day.

    Returns:
        list[dict]: one blocker, or none.
    """
    if "chasse" in town and town.get("holder") and town.get("fragile"):
        return [{"source": "chasse", "check": "partial_only", "place": town.get("name"),
                 "label": "détenteur appuyé seulement par des citations partielles",
                 "detail": "Aucune citation ne dit en entier qui tient la ville à l'année : la question a été fermée sur des lectures partielles."}]
    return []


def read_hunt(work_dir, lot):
    """A lot's hunt state (travail/chasse/<lot>/etat.json), or None when the lot was not hunted by chasse.py."""
    path = os.path.join(work_dir, "chasse", lot or "", "etat.json")
    if not lot or not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def what_was_read(state, town_name, limit=12):
    """What the hunt read on a town, partial answers included — shown to the dev, never entered as such.

    Args:
        state (dict | None): the hunt state.
        town_name (str): the town.
        limit (int): at most this many, full answers first.

    Returns:
        list[dict]: {'question', 'sujet', 'partiel', 'citation', 'oeuvre', 'ou', 'date', 'raison'}.
    """
    if not state:
        return []
    out = []
    answers = state.get("reponses") or {}
    for q in (state.get("questions") or {}).values():
        if q.get("lieu") != town_name:
            continue
        for rid in (q.get("reponses") or []) + (q.get("partiels") or []):
            a = answers.get(rid)
            if not a:
                continue
            out.append({"question": QUESTION_TYPES.get(q.get("type"), q.get("type")), "sujet": a.get("sujet"),
                        "partiel": rid in (q.get("partiels") or []), "citation": (a.get("citation") or "")[:500],
                        "oeuvre": a.get("oeuvre"), "ou": a.get("where"), "date": a.get("date_lue"),
                        "raison": ((a.get("verdict") or {}).get("raison") or "")[:300]})
    uniq = {}
    for x in sorted(out, key=lambda x: x["partiel"]):
        key = x["citation"][:160]
        if key in uniq:
            if x["question"] not in uniq[key]["question"]:
                uniq[key]["question"] += ", " + x["question"]
            continue
        uniq[key] = x
    return list(uniq.values())[:limit]


def cost_of(state):
    """The cost a hunt measured (chasse.py's 'cout'): by role in all, and the number of rounds.

    Returns:
        dict: {'tours', 'roles': {role: {appels, secondes, jetons_entree, jetons_cache, jetons_sortie, echecs}}}; empty
        roles when nothing was measured.
    """
    if not state:
        return {"tours": 0, "roles": {}}
    total = (state.get("cout") or {}).get("total") or {}
    keep = ("appels", "echecs", "secondes", "jetons_entree", "jetons_cache", "jetons_sortie")
    return {"tours": state.get("tour", 0), "roles": {r: {k: c.get(k, 0) for k in keep} for r, c in total.items()}}
