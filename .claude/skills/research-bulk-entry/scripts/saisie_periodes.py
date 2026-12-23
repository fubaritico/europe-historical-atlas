#!/usr/bin/env python3
"""La saisie par éléments « sous l'autorité de »: from the list of the territories already researched for the year, which the research lots share so as never to research the same territory twice and a zone's reports, the `pnpm cms:batch` file that enters the chain
in the CMS — the territories' « sous l'autorité de » elements (`authority-elements`, CMS-775), then every town's sheet under the
authority of its territory (`place-periods.underAuthorityOf`), the person as a bonus (`holderPerson`) (REPO-783, epic
CMS-772; the dev, 2026-12-22).

What enters, and in which order:
  1. the periods the list of the territories already researched for the year holds for the territories this zone's chains pass through, and those above them, **from
     the top down** — the CMS refuses a period whose suzerain has no period covering its start, so the sovereign comes
     first, then its vassals (the CMS-775 rule, given by the coder of the schema);
  2. each town of the reports whose sheet exists at the year: `underAuthorityOf` its chain's first territory, and
     `holderPerson` when the base knows the person — a bonus, never needed.
A territory is the base's when its QID or its one name finds it; a territory the base lacks is created when its kind
reads from its name (« comté de … » → county), with its English name (nom_anglais.py: required, never left empty),
else listed for the historian, never guessed. A person the base lacks is
left out (the bonus), said. **Nothing is matched by the scripts against the base's periods for entry**: `cms:batch`
looks for a period by its territory, answersTo, suzerain, nature and start before creating it (`batchMatch.ts`), so a
file run again creates nothing twice. The base's periods are read only to say, for the historian, what is confirmed,
what is new, and what another reading already holds.

**The lines of source**: each witness of a period from a work (primary, scholarly, historian-atlas — never an
encyclopaedia, the rule of every line), or the Wikidata item that dated it in the first pass (premiere_passe.py, the dev's
call of 2026-12-22), becomes a line of the period (`lines`: source, where, quotation; the field added
by CMS-775 on 2026-12-22, optional: a period enters without one). Its source is the base's of that file (`meta.path`),
else created with the work's label as its title and its citation (`cms:batch` finds it again by its path and title).

**A start the book does not give** (a reading « in 1400, X under Y »): the base requires a start year. It is entered at
the year it was read for, marked « vers » (`circa`), and said (« début non trouvé par la recherche » — the hunt asked its dates first): a reading of that year, never a
beginning.

Pure but for the base it is handed (a read-only sqlite connection): `operations()` is what build_saisie.py calls,
`markdown()` its part of saisie.md.
"""
import os
import re
import sqlite3
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import releve  # noqa: E402
from chasse_noms import fold  # noqa: E402
from nom_anglais import EnglishNames  # noqa: E402

# The kinds of a work that make a line of source (an encyclopaedia never does).
WORKS = ("primary", "scholarly", "historian-atlas")

# The kind of a territory read from the first word of its name (the CMS's `kind`); a name that starts otherwise is not
# guessed: the territory is listed for the historian to create.
KINDS = (("empire", "empire"), ("royaume", "kingdom"), ("kingdom", "kingdom"), ("duché", "duchy"), ("duchy", "duchy"),
         ("grand-duché", "duchy"), ("comté", "county"), ("county", "county"), ("vicomté", "viscounty"),
         ("principauté", "principality"), ("marquisat", "march"), ("marche", "march"), ("seigneurie", "lordship"),
         ("république", "republic"), ("sultanat", "sultanate"), ("califat", "caliphate"), ("khanat", "khanate"),
         ("émirat", "emirate"), ("despotat", "despotate"), ("évêché", "episcopal_lordship"),
         ("archevêché", "archiepiscopal_lordship"), ("abbaye", "abbey"))


def kind_of(name):
    """The CMS kind a territory's name says by its first word.

    Args:
        name (str): the territory's name.

    Returns:
        str | None: the kind, None when the first word says none (never guessed).
    """
    first = (name or "").strip().split(" ")[0].lower()
    for word, kind in KINDS:
        if first == word:
            return kind
    return None


class Base(object):
    """What the entry reads of the CMS's base, read-only: territories, persons, the periods already there, the sheets.

    Args:
        db (sqlite3.Connection): the base, opened read-only by the caller.
        fetch (callable | None): a URL → its JSON, to read Wikidata's English names; None reads the base alone.
    """

    def __init__(self, db, fetch=None):
        self.db = db
        self.english = EnglishNames(db, fetch)

    def territory(self, name, qid=None):
        """The base's territory of this QID, else of this one name.

        Returns:
            int | None: its id; None when none, or several, bear the name (Catanzaro, Gerace are two each).
        """
        if qid:
            row = self.db.execute("select id from territories where wikidata=? and deleted_at is null", (qid,)).fetchone()
            if row:
                return row[0]
        rows = self.db.execute("select id from territories where name=? and deleted_at is null", (name,)).fetchall() if name else []
        return rows[0][0] if len(rows) == 1 else None

    def person(self, name, qid=None):
        """The base's person of this QID, else of this one name; None otherwise."""
        if qid:
            row = self.db.execute("select id from people where wikidata=?", (qid,)).fetchone()
            if row:
                return row[0]
        rows = self.db.execute("select id from people where name=?", (name,)).fetchall() if name else []
        return rows[0][0] if len(rows) == 1 else None

    def source(self, path):
        """The base's source of this file (`meta.path`); None when the base has none (or several, said by None too)."""
        rows = self.db.execute("select id from sources where meta_path=? and deleted_at is null", (path,)).fetchall() if path else []
        return rows[0][0] if len(rows) == 1 else None

    def periods(self, territory_id):
        """The base's periods of a territory: [{answersTo, suzerain, nature, start, end}]; [] before the schema's migration."""
        try:
            rows = self.db.execute("select answers_to, suzerain_id, nature, date_start_year, date_end_year from authority_elements "
                                   "where territory_id=? and deleted_at is null", (territory_id,)).fetchall()
        except sqlite3.OperationalError as e:
            # a base not yet migrated (CMS-775) has no periods: said by the empty list; any other fault is raised
            if "no such table" not in str(e):
                raise
            return []
        return [{"answersTo": r[0], "suzerain": r[1], "nature": r[2], "start": int(r[3]), "end": int(r[4]) if r[4] is not None else None}
                for r in rows]


def _slug(text):
    return re.sub(r"[^a-z0-9]+", "-", fold(text)).strip("-")[:60]


class Entry(object):
    """The operations of one zone's entry, built step by step, every territory resolved once.

    Args:
        base (Base): the base, read-only.
        rel (dict): the list of the territories already researched for the year.
        year (int): the year.
    """

    def __init__(self, base, rel, year):
        self.base, self.rel, self.year = base, rel, int(year)
        self.ops, self.records, self.unknown_territories = [], [], []
        self.no_english, self.english_to_check = [], []
        self._ids, self._sources, self._refs = {}, {}, set()

    def territory_id(self, name):
        """The id of a territory, or the `$ref` of its creation in this file, or None when it can be neither.

        Returns:
            int | dict | None: an id, {"$ref": …}, or None (listed in unknown_territories).
        """
        key = releve.cle(self.rel, name)
        if key in self._ids:
            return self._ids[key]
        entry = self.rel["territoires"].get(key) or {}
        if key != fold(name):
            name = entry["name"]  # joined into another by the historian: that one is entered, never the duplicate
        found = self.base.territory(name, entry.get("qid"))
        if found is None:
            kind = kind_of(name)
            english, check = self.base.english.of(name.strip(), entry.get("qid")) if kind else (None, None)
            if kind and not english:
                self.no_english.append(name)  # never created without its English name (the dev's rule, 2026-11-22)
            elif kind:
                if check:
                    self.english_to_check.append("%s → %s (%s)" % (name.strip(), english, check))
                ref = self._ref("t-" + _slug(name))
                data = {"name": name.strip(), "kind": kind, "otherNames": [{"language": "en", "form": english}]}
                if entry.get("qid"):
                    data["wikidata"] = entry["qid"]
                exists = entry.get("exists") or {}
                if exists.get("from") is not None:
                    data["existsFrom"] = {"year": exists["from"]}
                if exists.get("to") is not None:
                    data["existsTo"] = {"year": exists["to"]}
                self.ops.append({"op": "create", "collection": "territories", "ref": ref, "data": data})
                found = {"$ref": ref}
            else:
                self.unknown_territories.append(name)
        self._ids[key] = found
        return found

    def chain_territories(self, name):
        """The territories of a chain in the list of the territories already researched for the year from this one up, every reading, each once — the deepest first.

        Returns:
            list[str]: the names, the start first.
        """
        out, seen = [], set()
        for path in releve.chemins(self.rel, name, self.year):
            for n in path["territories"]:
                if fold(n) not in seen:
                    seen.add(fold(n))
                    out.append(n)
        return out

    def add_periods(self, names):
        """The periods of these territories in force at the year, from the top down.

        Args:
            names (list[str]): the territories the zone's chains pass through (each with all above it).
        """
        depth = {}
        for n in names:
            for path in releve.chemins(self.rel, n, self.year):
                rungs = path["territories"]
                for i, t in enumerate(rungs):
                    depth[fold(t)] = max(depth.get(fold(t), 0), len(rungs) - 1 - i)
        ordered = sorted({fold(n): n for n in names}.values(), key=lambda n: (depth.get(fold(n), 0), fold(n)))
        for n in ordered:
            for p in releve.en_vigueur(self.rel, n, self.year):
                self._period(n, p)

    def _period(self, name, p):
        tid = self.territory_id(name)
        if tid is None:
            self.records.append({"kind": "élément", "territory": name, "action": "territoire à créer", "period": p})
            return
        data = {"territory": tid, "answersTo": p["answersTo"], "nature": p["nature"]}
        remarks = []
        if p["answersTo"] == "suzerain":
            sid = self.territory_id(p["suzerain"])
            if sid is None:
                self.records.append({"kind": "élément", "territory": name, "action": "suzerain à créer", "period": p})
                return
            data["suzerain"] = sid
        start = p.get("start")
        date = {"start": {"year": start if start is not None else p["readAt"]}}
        if start is None:
            date["start"]["circa"] = True
            remarks.append("début non trouvé par la recherche : entré à l'année de la lecture, « vers »")
        if p.get("end") is not None:
            date["end"] = {"year": p["end"]}
        data["date"] = date
        lines = [x for x in (self._line(w) for w in p.get("witnesses") or []) if x]
        if lines:
            data["lines"] = lines
        persons = [x for x in (self.base.person(x.get("name"), x.get("qid")) for x in p.get("persons") or []) if x]
        if persons:
            data["persons"] = [{"person": x} for x in persons]
        if len(persons) < len(p.get("persons") or []):
            remarks.append("personne absente de la base, laissée (le bonus)")
        if p.get("natureNotSaid"):
            remarks.append("nature non dite par la lecture : « de fait »")
        if p.get("otherEnds"):
            remarks.append("autres fins lues : %s" % ", ".join(str(e) for e in p["otherEnds"]))
        ref = self._ref("p-%s-%s-%s-%s" % (_slug(name), _slug(p.get("suzerain") or p["answersTo"]), p["nature"], date["start"]["year"]))
        self.ops.append({"op": "create", "collection": "authority-elements", "ref": ref, "data": data})
        self.records.append({"kind": "élément", "territory": name, "ref": ref, "action": self._against_base(tid, data),
                             "answersTo": p["answersTo"], "suzerain": p.get("suzerain"), "nature": p["nature"],
                             "start": date["start"]["year"], "end": p.get("end"), "lines": p.get("witnesses") or [],
                             "lots": sorted({p.get("lot") or "?"}), "remarks": remarks})

    def _line(self, w):
        """A period's line from a witness of a work, its source found or created; None for an encyclopaedia or a witness
        without quotation or file (the rule of every line: only works make one — and the Wikidata item that dated an
        element in the first pass)."""
        from_wikidata = isinstance(w, dict) and bool(w.get("wikidata"))  # a date of the first pass (the dev, 2026-12-22)
        if not isinstance(w, dict) or (w.get("kind") not in WORKS and not from_wikidata) or not w.get("quote") or not w.get("file"):
            return None
        key = w["file"]
        if key not in self._sources:
            found = self.base.source(key)
            if found is None:
                ref = self._ref("s-" + _slug(w.get("work") or key))
                label = (w.get("work") or os.path.basename(os.path.dirname(key))).strip()
                data = {"title": label, "kind": w["kind"], "citation": label, "meta": {"path": key}}
                if from_wikidata:
                    data["url"] = key  # the item's page: the reader's link
                self.ops.append({"op": "create", "collection": "sources", "ref": ref, "data": data})
                found = {"$ref": ref}
            self._sources[key] = found
        line = {"source": self._sources[key], "quotation": w["quote"]}
        if w.get("where"):
            line["where"] = w["where"]
        return line

    def _against_base(self, tid, data):
        """What the base already holds of this period, for the historian: « confirmer », « créer », or « créer (autre
        lecture en base) » when a period of the base in force at the year names another suzerain."""
        if not isinstance(tid, int):
            return "créer"
        start = data["date"]["start"]["year"]
        mine = (data["answersTo"], data.get("suzerain"), data["nature"], start)
        olds = self.base.periods(tid)
        if any((o["answersTo"], o["suzerain"], o["nature"], o["start"]) == mine for o in olds):
            return "confirmer"
        live = [o for o in olds if o["nature"] == data["nature"] and o["start"] <= self.year and (o["end"] is None or self.year <= o["end"])]
        return "créer (autre lecture en base)" if live else "créer"

    def add_town(self, sheet, name, territory, person=None, person_qid=None):
        """A town's sheet under the authority of its territory, the person as a bonus.

        Args:
            sheet (int | None): the sheet at the year; None for a place new to the year (listed: its sheet is entered
                with the place by the historian's file).
            name (str): the town.
            territory (str | None): its chain's first territory.
            person (str | None): who holds it, a bonus.
            person_qid (str | None): the person's QID.
        """
        rec = {"kind": "ville", "town": name, "sheet": sheet, "territory": territory, "remarks": []}
        if not territory:
            rec["action"] = "sans territoire lu"
        elif sheet is None:
            rec["action"] = "fiche à créer"
        else:
            tid = self.territory_id(territory)
            if tid is None:
                rec["action"] = "territoire à créer"
            else:
                data = {"underAuthorityOf": tid}
                pid = self.base.person(person, person_qid) if person else None
                if pid:
                    data["holderPerson"] = pid
                elif person:
                    rec["remarks"].append("personne absente de la base, laissée (le bonus)")
                in_base = isinstance(tid, int) and any(
                    o["start"] <= self.year and (o["end"] is None or self.year <= o["end"]) for o in self.base.periods(tid))
                if not releve.etabli(self.rel, territory, self.year) and not in_base:
                    rec["remarks"].append("aucun élément « sous l'autorité de » connu de %s en %d : la fiche sera refusée" % (territory, self.year))
                self.ops.append({"op": "update", "collection": "place-periods", "id": sheet, "data": data})
                rec["action"] = "rattacher"
        self.records.append(rec)

    def _ref(self, ref):
        """A name no other operation of the file has: a slug cut at 60 characters can meet another (review ARCH-007)."""
        n, out = 1, ref
        while out in self._refs:
            n += 1
            out = "%s-%d" % (ref, n)
        self._refs.add(out)
        return out

    def batch(self):
        """The `pnpm cms:batch` file.

        Returns:
            dict: {"operations": [...]}, the sources and the territories first, then the periods top down, then the sheets.
        """
        rank = {"sources": 0, "territories": 1, "authority-elements": 2, "place-periods": 3}
        return {"operations": sorted(self.ops, key=lambda o: rank[o["collection"]])}


def operations(base, rel, year, towns, territories=()):
    """The entry of a zone: the periods its chains pass through, then its towns — what build_saisie.py calls.

    Args:
        base (Base): the base, read-only.
        rel (dict): the list of the territories already researched for the year.
        year (int): the year.
        towns (list[dict]): {sheet, name, territory (the chain's first), person, personQid}.
        territories (Iterable[str]): the territories the zone's reports read with no town under them (a lot of
            territories): their chains are entered too.

    Returns:
        Entry: its batch() and its records (for saisie.md and rapport.html).
    """
    e = Entry(base, rel, year)
    names = []
    for name in [t["territory"] for t in towns if t.get("territory")] + list(territories):
        names += e.chain_territories(name)
    e.add_periods(names)
    for t in towns:
        e.add_town(t.get("sheet"), t.get("name"), t.get("territory"), t.get("person"), t.get("personQid"))
    return e


def markdown(entry, year):
    """The entry's part of saisie.md, in French, for the dev and the historian.

    Args:
        entry (Entry): the entry built.
        year (int): the year.

    Returns:
        list[str]: its lines.
    """
    periods = [x for x in entry.records if x["kind"] == "élément"]
    md = ["## Les éléments « sous l'autorité de » (%d) et les villes rattachées — `saisie-cms.json`" % len(periods), "",
          "Le fichier de `pnpm cms:batch` : les éléments « sous l'autorité de » de la liste des territoires déjà recherchés pour %d, du souverain vers le fief, chacun avec ses "
          "lignes de source, puis chaque fiche « sous l'autorité de » son territoire. Le détail de chaque opération "
          "(ses citations, ses remarques) est dans `saisie-cms-lignes.json`." % year, ""]
    for x in periods:
        md.append("- **%s** %s%s, %s, depuis %s%s — %s%s" % (
            x["territory"], "sous " if x.get("suzerain") else "", x.get("suzerain") or x.get("answersTo") or x.get("action"),
            "hommage" if x.get("nature") == "homage" else "de fait", x.get("start", "?"),
            " jusqu'à %s" % x["end"] if x.get("end") else "", x["action"],
            " (%s)" % "; ".join(x["remarks"]) if x.get("remarks") else ""))
    towns = [x for x in entry.records if x["kind"] == "ville"]
    by_action = {}
    for x in towns:
        by_action.setdefault(x["action"], []).append(x)
    md += ["", "Villes : %s." % (", ".join("%s %d" % (k, len(v)) for k, v in sorted(by_action.items())) or "aucune")]
    for x in towns:
        if x["action"] != "rattacher" or x["remarks"]:
            md.append("- %s : %s%s" % (x["town"], x["action"], " — %s" % "; ".join(x["remarks"]) if x["remarks"] else ""))
    if entry.unknown_territories:
        md += ["", "Territoires à créer à la main (leur nature ne se lit pas dans leur nom) : %s." % ", ".join(sorted(set(entry.unknown_territories)))]
    if entry.no_english:
        md += ["", "Territoires non créés, faute de nom anglais (obligatoire) : %s." % ", ".join(sorted(set(entry.no_english)))]
    if entry.english_to_check:
        md += ["", "Noms anglais à vérifier :"] + ["- %s" % x for x in sorted(set(entry.english_to_check))]
    md.append("")
    return md
