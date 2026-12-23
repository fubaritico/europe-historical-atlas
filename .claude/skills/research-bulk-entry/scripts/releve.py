#!/usr/bin/env python3
"""La liste des territoires déjà recherchés pour l'année, que les lots de recherche se partagent pour ne pas rechercher deux
fois le même territoire: the territories already researched for a year, each with its « sous l'autorité de » elements
(an element of the dated sequence « sous l'autorité de » of a territory, with its dated span: a start, an end), shared by
every lot of the year (REPO-782, epic CMS-772; the dev, 2026-12-22, who gives this list no name: it is written in full).

The chain belongs to the territory, not to the town: Nantes and Rennes are both under the authority of the duchy of
Brittany, and the chain above it — the duchy under the kingdom of France, sovereign — is researched once and taken up by
both. The research climbs from the fief, territory after territory, and stops at **the junction** (« la jonction »): the
first territory of its climb this list already has in force at the year — at the first rung (two towns of one county)
or several rungs up (a lordship under a county under the duchy of Burgundy meets the kingdom of France at the fourth).
Above the junction everything is taken up, nothing is researched twice.

A « sous l'autorité de » element is the one of the CMS (`authority-elements`, CMS-775) and of core (`AuthorityElement`,
`packages/core/src/data/territoryChain.ts`), read by name since a research knows names before records:
  answersTo   « suzerain » (a territory above), « sovereign » (a reading says no one is above), « unknown » (never
              written by a reading: the state of a territory without one — it is not written here);
  suzerain    the territory above, when answersTo is « suzerain »;
  nature      « effective » (de fait) or « homage »;
  start, end  years; end None when the source does not give it — the period lasts until the next of its nature starts;
  persons     who holds the territory over the period, a bonus: it never builds a chain.
**When a period is in force** is core's rule (`elementsInForce`), with one addition for a start not given (below), at
its year a start like any other — the latest wins: by nature, the periods of the latest start
not after the year, unless their end entered is before it; the effective ones, else the homages; two of one nature and
one start are two readings, kept both.

**A start the book does not give** (a reading of « in 1400 X was under Y », no date of beginning): the period is written
with `start` None and `readAt` the year it was read for, and is in force at that year only — never stretched backwards
or forwards on a guess. Its entry into the CMS asks for a start: build_saisie.py (REPO-783) says so.

One file per year, `<archive>/workspaces/find-sources/<year>/releve.json`, written under a lock
(`releve.lock`, fcntl) since three lots run at once: read, changed and written atomically inside one `verrou()`.
"""
import contextlib
import fcntl
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chasse_noms import fold  # noqa: E402

VERSION = 1
ANSWERS = ("suzerain", "sovereign")
NATURES = ("effective", "homage")
FOLLOWED = "effective"
MAX_DEPTH = 12


def chemin(archive, year):
    """The list of the territories already researched for the year.

    Args:
        archive (str): the archive's root.
        year (int): the year.

    Returns:
        str: its path.
    """
    return os.path.join(archive, "workspaces/find-sources/%d/releve.json" % int(year))


def vide(year):
    """An empty list of the territories already researched for the year.

    Args:
        year (int): the year.

    Returns:
        dict: {year, version, territoires: {}}.
    """
    return {"year": int(year), "version": VERSION, "territoires": {}}


def lire(archive, year):
    """The list of the territories already researched for the year as it stands on the disk, without the lock (a snapshot: what another lot writes after is not in it).

    Args:
        archive (str): the archive's root.
        year (int): the year.

    Returns:
        dict: the list of the territories already researched for the year; an empty one when no lot has written it yet.

    Raises:
        ValueError: a file of another version, or of another year — never read as if it were this one.
    """
    path = chemin(archive, year)
    if not os.path.exists(path):
        return vide(year)
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if data.get("version") != VERSION or data.get("year") != int(year):
        raise ValueError("liste des territoires déjà recherchés illisible : %s (version %r, année %r ; attendu %d, %d)" % (
            path, data.get("version"), data.get("year"), VERSION, int(year)))
    return data


@contextlib.contextmanager
def verrou(archive, year):
    """The list of the territories already researched for the year, locked against the other lots for the time of the block, written back atomically at its end.

    Args:
        archive (str): the archive's root.
        year (int): the year.

    Yields:
        dict: the list of the territories already researched for the year, to change in place; written when the block ends without an exception, left as it was otherwise.
    """
    path = chemin(archive, year)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(os.path.join(os.path.dirname(path), "releve.lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        try:
            data = lire(archive, year)
            yield data
            tmp = path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=1)
                f.flush()
                os.fsync(f.fileno())  # the disk can unmount (Acer, 2026-12-11): never a half-written list
            os.replace(tmp, path)
        finally:
            fcntl.flock(lock, fcntl.LOCK_UN)


def periode(answers_to, nature, start, end=None, suzerain=None, persons=None, witnesses=None, read_at=None, lot=None, zone=None,
            nature_said=True):
    """A « sous l'autorité de » element, as a reading gives it.

    Args:
        answers_to (str): « suzerain » or « sovereign ».
        nature (str): « effective » or « homage ».
        start (int | None): its first year; None when the book does not give it (then read_at says the year it was read for).
        end (int | None): its last year; None: until the next period of its nature.
        suzerain (str | None): the territory above, required with « suzerain ».
        persons (list[dict] | None): {name, qid, from}, the bonus.
        witnesses (list[dict] | None): {work, kind, where, quote, file}, the quotations that give it.
        read_at (int | None): the year the reading was for; required when start is None.
        lot (str | None): the lot that read it.
        zone (str | None): its zone.
        nature_said (bool): False when the reading did not give the nature and « effective » was written for it (the dev,
            2026-12-22): kept on the period as « natureNotSaid », for the entry and the historian to see.

    Returns:
        dict: the period.

    Raises:
        ValueError: a period the model has no place for (unknown answersTo or nature, a suzerain missing, no year at all).
    """
    if answers_to not in ANSWERS:
        raise ValueError("élément « sous l'autorité de » : answersTo %r (attendu suzerain ou sovereign ; inconnu ne s'écrit pas)" % (answers_to,))
    if nature not in NATURES:
        raise ValueError("élément « sous l'autorité de » : nature %r (attendu effective ou homage)" % (nature,))
    if answers_to == "suzerain" and not (suzerain or "").strip():
        raise ValueError("élément « sous l'autorité de » : sous un suzerain sans suzerain nommé")
    if start is None and read_at is None:
        raise ValueError("élément « sous l'autorité de » : ni début ni année de lecture")
    return {"answersTo": answers_to, "suzerain": suzerain.strip() if answers_to == "suzerain" else None,
            "nature": nature, "start": start, "end": end, "readAt": read_at, "persons": list(persons or []),
            "witnesses": list(witnesses or []), "lot": lot, "zone": zone, "natureNotSaid": not nature_said}


def cle(rel, name):
    """The key a territory is kept under: its own name's, or that of the territory it was joined into. The historian
    joins the names of one territory (« reunis », 2026-12-22): a joined name must find it, or the duplicate comes back.

    Args:
        rel (dict): the list of the territories already researched for the year.
        name (str | None): the territory's name as read.

    Returns:
        str: the key in rel["territoires"]; the folded name when no territory has it yet.
    """
    k = fold(name or "")
    if k in rel["territoires"]:
        return k
    return next((key for key, t in rel["territoires"].items() if k and k in {fold(n) for n in t.get("reunis") or []}), k)


def _same(a, b):
    return (a["answersTo"], fold(a.get("suzerain") or ""), a["nature"], a.get("start"), a.get("readAt") if a.get("start") is None else None) == \
           (b["answersTo"], fold(b.get("suzerain") or ""), b["nature"], b.get("start"), b.get("readAt") if b.get("start") is None else None)


def _same_bond(a, b):
    return (a["answersTo"], fold(a.get("suzerain") or ""), a["nature"]) == (b["answersTo"], fold(b.get("suzerain") or ""), b["nature"])


def ajoute(rel, name, p, qid=None):
    """Write a period of a territory in the list of the territories already researched for the year, once: the same reading again (same suzerain, nature, start) adds its
    witnesses and persons to the one there; another reading is kept beside it.

    Args:
        rel (dict): the list of the territories already researched for the year, inside `verrou()`.
        name (str): the territory.
        p (dict): the period (`periode()`).
        qid (str | None): the territory's QID, when known.

    Returns:
        bool: True when the period is new, False when it joined one already there (an end entered differently is kept
        in its « otherEnds »).
    """
    t = rel["territoires"].setdefault(cle(rel, name), {"name": name.strip(), "qid": qid, "periods": []})
    if qid and not t.get("qid"):
        t["qid"] = qid
    if p.get("start") is not None:
        # the same bond read earlier without its start (a reading « in 1400, X under Y »): a work now dates it, and the
        # element takes that start rather than standing beside it as another reading (the dev, 2026-12-22)
        for old in t["periods"]:
            if old.get("start") is None and _same_bond(old, p) and old.get("readAt") == p.get("readAt"):
                old["start"] = p["start"]
                if p.get("end") is not None and old.get("end") is None:
                    old["end"] = p["end"]
                for key in ("witnesses", "persons"):
                    for x in p.get(key) or []:
                        if x not in old[key]:
                            old[key].append(x)
                return False
    for old in t["periods"]:
        if _same(old, p):
            if old.get("natureNotSaid") and not p.get("natureNotSaid"):
                old["natureNotSaid"] = False  # a second work says the nature: no longer a doubt
            if p.get("end") is not None and old.get("end") is None:
                old["end"] = p["end"]
            elif p.get("end") is not None and p["end"] != old["end"]:
                # two works end the same reading at two years: the first kept, the other said (review QUAL-006)
                if p["end"] not in old.setdefault("otherEnds", []):
                    old["otherEnds"].append(p["end"])
            for key in ("witnesses", "persons"):
                for x in p.get(key) or []:
                    if x not in old[key]:
                        old[key].append(x)
            return False
    t["periods"].append(p)
    return True


def existe(rel, name, start, end, qid=None):
    """Note the years a territory exists, as the first pass read them (premiere_passe.py), once: a later reading does
    not overwrite them.

    Args:
        rel (dict): the list of the territories already researched for the year, inside `verrou()`.
        name (str): the territory.
        start (int | None): its inception.
        end (int | None): its dissolution.
        qid (str | None): its QID.

    Returns:
        bool: True when they were noted, False when the territory already had them.
    """
    t = rel["territoires"].setdefault(cle(rel, name), {"name": name.strip(), "qid": qid, "periods": []})
    if qid and not t.get("qid"):
        t["qid"] = qid
    if t.get("exists"):
        return False
    t["exists"] = {"from": start, "to": end, "source": "wikidata", "qid": qid}
    return True


def _first(p):
    return p["start"] if p.get("start") is not None else p["readAt"]


def _of_nature(periods, nature, year):
    # a start the book did not give: the period exists at the year it was read for, nowhere else — out of the race for
    # the latest start at any other year, so it never hides a dated period in force (review ARCH-001)
    started = [p for p in periods if p["nature"] == nature and _first(p) <= year
               and (p.get("start") is not None or p["readAt"] == year)]
    if not started:
        return []
    latest = max(_first(p) for p in started)
    return [p for p in started if _first(p) == latest and (p.get("end") is None or year <= p["end"])]


def en_vigueur(rel, name, year):
    """The periods of a territory its chain follows in a year: the effective ones in force, else the homages in force.

    Args:
        rel (dict): the list of the territories already researched for the year.
        name (str): the territory.
        year (int): the year.

    Returns:
        list[dict]: the periods — two or more when the readings divide, none in a gap or for a territory not established.
    """
    t = rel["territoires"].get(cle(rel, name))
    if not t:
        return []
    followed = _of_nature(t["periods"], FOLLOWED, year)
    return followed or _of_nature(t["periods"], "homage", year)


def etabli(rel, name, year):
    """Whether a territory is established for the year: a reading of what lies above it is in force — a junction.

    Args:
        rel (dict): the list of the territories already researched for the year.
        name (str): the territory.
        year (int): the year.

    Returns:
        bool: True when a period of the list of the territories already researched for the year is in force for it at the year.
    """
    return bool(en_vigueur(rel, name, year))


def chemins(rel, name, year):
    """Every path of a territory's chain in the list of the territories already researched for the year at a year, from it up — one per reading when they divide.

    Args:
        rel (dict): the list of the territories already researched for the year.
        name (str): the territory the chain starts from.
        year (int): the year.

    Returns:
        list[dict]: {territories: [names, the start first], periods: [the period of each rung], end: « sovereign » (a
        reading says no one is above the last), « unknown » (the list of the territories already researched for the year has nothing in force for the last: the climb goes
        on from it) or « loop » (a territory met twice)}.
    """
    out = []

    def climb(cur, names, periods):
        key = cle(rel, cur)
        if key != fold(cur):
            cur = rel["territoires"][key]["name"]  # a joined name: the chain says the one the list keeps
        if len(names) > MAX_DEPTH or fold(cur) in {fold(n) for n in names}:
            out.append({"territories": names + [cur], "periods": periods, "end": "loop"})
            return
        # « unknown » yields to any reading in force beside it (core's climb, territoryChain.ts): it is followed only
        # alone, and then ends the branch as no period does — the base holds such periods, a list of the territories already researched never writes one
        inforce = [p for p in en_vigueur(rel, cur, year) if p["answersTo"] != "unknown"]
        if not inforce:
            out.append({"territories": names + [cur], "periods": periods, "end": "unknown"})
            return
        for p in inforce:
            if p["answersTo"] == "sovereign":
                out.append({"territories": names + [cur], "periods": periods + [p], "end": "sovereign"})
            else:
                climb(p["suzerain"], names + [cur], periods + [p])

    climb(name, [], [])
    seen, unique = set(), []
    for path in out:
        key = (tuple(fold(n) for n in path["territories"]), path["end"])
        if key not in seen:
            seen.add(key)
            unique.append(path)
    return unique


def resume(rel, year):
    """The list of the territories already researched for the year in a few French lines, for the journal and `chasse_zone.py etat`.

    Args:
        rel (dict): the list of the territories already researched for the year.
        year (int): the year.

    Returns:
        str: how many territories, how many in force at the year, how many with two readings.
    """
    ts = list(rel["territoires"].values())
    inforce = [t for t in ts if en_vigueur(rel, t["name"], year)]
    divided = [t for t in inforce if len(en_vigueur(rel, t["name"], year)) > 1]
    return "Liste des territoires déjà recherchés pour %d : %d territoires, %d avec un élément « sous l'autorité de » en vigueur cette année-là, %d à deux lectures." % (year, len(ts), len(inforce), len(divided))
