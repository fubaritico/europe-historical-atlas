#!/usr/bin/env python3
"""Les chaînes de la base: the CMS's « sous l'autorité de » elements (`authority-elements`, CMS-775) read as the list of the territories already researched for the year reads
its own, and a sheet's chain climbed from the territory it is under the authority of (`under_authority_of_id`) — the one
reading of the base's chains every script of the research shares (REPO-783, epic CMS-772). No title and no link of
titles: the chain is the territories'.

The rule of a period in force is releve.py's, which is core's (`elementsInForce`): the effective periods of the latest
start not after the year, unless their end is before it, else the homages. An « unknown » period takes part in that
race like any other — a later « unknown » ends an earlier reading — and yields only to a reading of the same start
(core's climb): a territory whose period in force says « unknown » has no reading, and its chain ends « unknown ».

Read-only: every function takes a sqlite connection the caller opened.
"""
import collections
import os
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import releve  # noqa: E402


def key(tid):
    """The list of the territories already researched for the year's key of a territory of the base."""
    return "t%d" % int(tid)


class Chains(object):
    """The base's periods, indexed once, and what is climbed from them.

    Args:
        db (sqlite3.Connection): the base, read-only.

    Attributes:
        names (dict[int, str]): the territories' names by id.
        periods (dict[int, dict]): every period by id — {id, territory, answersTo, suzerain, nature, start, end, created,
            updated}.
        index (dict): the periods as a list of the territories already researched keyed by « t<id> ».
        migrated (bool): False when the base lacks the periods' tables or the sheets' « sous l'autorité de » (before
            CMS-775's migration): the scripts that read it stop and say so (the coder's call, 2026-12-22 — nothing of
            the research can be read or entered before the migration, and a silent empty chain looked like a finding).
    """

    def __init__(self, db):
        self.db = db
        self.names = {tid: name for tid, name in db.execute("select id, name from territories where deleted_at is null")}
        self.periods, self.index, self.migrated = {}, {"year": 0, "version": releve.VERSION, "territoires": {}}, True
        try:
            rows = db.execute("select id, territory_id, answers_to, suzerain_id, nature, date_start_year, date_end_year, "
                              "created_at, updated_at from authority_elements where deleted_at is null").fetchall()
        except sqlite3.OperationalError as e:
            if "no such table" not in str(e):
                raise
            rows, self.migrated = [], False
        if self.migrated:
            have = {r[0] for r in db.execute("select name from sqlite_master where type='table'")}
            cols = {r[1] for r in db.execute("pragma table_info(place_periods)")}
            self.migrated = {"authority_elements_lines", "authority_elements_persons"} <= have and "under_authority_of_id" in cols
        for pid, tid, ans, sid, nature, s, e, created, updated in rows:
            p = {"id": pid, "territory": tid, "answersTo": ans, "suzerain": sid, "nature": nature, "start": int(s),
                 "end": int(e) if e is not None else None, "created": created or "", "updated": updated or ""}
            self.periods[pid] = p
            entry = self.index["territoires"].setdefault(key(tid), {"name": key(tid), "qid": None, "periods": []})
            entry["periods"].append({"answersTo": ans, "suzerain": key(sid) if sid else None, "nature": nature,
                                     "start": p["start"], "end": p["end"], "readAt": None, "id": pid})

    def name(self, tid):
        """A territory's name, or « #<id> » for one the base no longer has."""
        return self.names.get(tid, "#%s" % tid)

    def in_force(self, tid, year):
        """The ids of the readings of a territory its chain follows in a year — its periods in force but « unknown »,
        which yields to any of them and, alone, is no reading: an empty list for a territory with nothing read there."""
        return [p["id"] for p in releve.en_vigueur(self.index, key(tid), year) if p["answersTo"] != "unknown"]

    def paths(self, tid, year):
        """Every path of a territory's chain at a year, from it up.

        Returns:
            list[dict]: {ids: [territory ids, it first], names, periods: [period ids], end: sovereign | unknown | loop}.
        """
        out = []
        for path in releve.chemins(self.index, key(tid), year):
            ids = [int(t[1:]) for t in path["territories"]]
            out.append({"ids": ids, "names": [self.name(i) for i in ids], "periods": [p["id"] for p in path["periods"]],
                        "end": path["end"]})
        return out

    def wikidata(self, tid):
        """A territory's QID, or None."""
        row = self.db.execute("select wikidata from territories where id=?", (tid,)).fetchone() if tid else None
        return row[0] if row else None

    def lines(self, period_id):
        """A period's lines of source: [(source id, quotation)]."""
        return [(r[0], r[1] or "") for r in self.db.execute(
            "select source_id, quotation from authority_elements_lines where _parent_id=?", (period_id,))]

    def all_lines(self):
        """Every period's lines: {period id: [(source id, quotation)]}."""
        out = collections.defaultdict(list)
        for parent, sid, quotation in self.db.execute("select _parent_id, source_id, quotation from authority_elements_lines"):
            out[parent].append((sid, quotation or ""))
        return out

    def persons(self):
        """Every period's persons: {period id: [person id]}."""
        out = collections.defaultdict(list)
        for parent, person in self.db.execute("select _parent_id, person_id from authority_elements_persons"):
            out[parent].append(person)
        return out


def sheets_under(db, year):
    """The year's sheets and the territory each is under the authority of.

    Returns:
        list[dict]: {sheet, place, name, wikidata, location, holderName, territory (id or None)}. Read on a base
        Chains says migrated: before CMS-775's migration the column is absent and sqlite raises.
    """
    rows = db.execute(
        "select pp.id, p.id, p.name, p.wikidata, p.location, pp.holder_name, pp.under_authority_of_id from place_periods pp "
        "join places p on p.id = pp.place_id where pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null",
        (year,)).fetchall()
    return [{"sheet": r[0], "place": r[1], "name": r[2], "wikidata": r[3], "location": r[4], "holderName": r[5], "territory": r[6]}
            for r in rows]


NOT_MIGRATED = "la base n'a pas encore les éléments « sous l'autorité de » des territoires ni le champ « sous l'autorité de » des fiches (la migration de CMS-775) : rien à lire"


def vassals(chains, tid, year):
    """The territories directly under a territory at a year: those whose period in force names it as suzerain.

    Returns:
        list[int]: their ids, sorted by name.
    """
    out = []
    for entry in chains.index["territoires"].values():
        for p in releve.en_vigueur(chains.index, entry["name"], year):
            if p["suzerain"] == key(tid):
                out.append(int(entry["name"][1:]))
    return sorted(set(out), key=lambda i: chains.name(i))
