#!/usr/bin/env python3
"""La chasse aux indices : the research loop of a lot, driven by Python, round after round, as a person reads.

The dev, 2026-12-15: « que le lecteur lise et relise encore, que le chercheur recherche et recherche encore, de sa
propre initiative, en partant des bibliographies, qu'il fasse de la chasse aux noms […] Un nom est un indice. La
toponymie, ce sont des indices. » A research agent stopped when its turns ran out, and its chains stopped with it: the
maps of 1100 to 1400 show enclaves that never were. Here no model holds the loop: Python does, in files, and stops only
when every question is answered and judged, or when the ladder (/research-find-sources, references/ladder.md) is climbed.

The questions of a lot, per place: does it exist at the year (existence); who holds it in fact (feudal mode), or which
kingdom or people it belongs to (territory mode, before 800: peoples and civitates, no feudal ladder); then, rung after
rung, of whom that holder holds in fact (lien), until the chain reaches a territory of the cartotheque's frame (cadre.tsv):
where it stops. A chain that ends at a territory the frame does not list is kept as read and marked « hors cadre ».
No rule blocks a research (the dev, 2026-12-21: « une recherche sur une chaîne hiérarchique peut être incomplète mais
elle doit donner un résultat »): the judge, the audit, the kind of a work are remarks kept on the answers and in the
journal, never a refusal; an answer, full or partial, closes its question.

One round:
  1. the strategist (a model) reads the open questions, what was searched and what came back, the rungs not yet climbed,
     and proposes searches: other names, the district, the dates around, another kind of witness, the next book. Its
     memory is a key to search, never a proof;
  2. Python searches the oracle (every filed book, by words, by word starts, two names close to each other) under every
     spelling of each clue (chasse_noms.py), and adds what must be read again: the page before and after a passage that
     gave a hint; a book already read comes back by itself when a new name is searched;
  3. the reader (a model) reads the passages, every open question of the lot in view, and gives back answers with their
     quotation, the names it met (people, places, peoples, institutions, authors), the other spellings, the works the
     notes cite, the leads it would follow;
  4. Python finds every quotation in its passage (word for word, OCR line-end hyphens tolerated); the judge (juge_sens.py)
     reads each answer alone and leaves its remark on it; a quotation not found in its passage is the one answer
     dropped (it is not in the book);
  5. the names become clues for the next round; the works cited are looked for on the disk (read the next round) or
     queued in a-lire.jsonl (archive.org, Gallica, the BnF, JSTOR: the historian's browser);
  6. an answer that names a holder opens the question above it.
The reader's gestures, kept in the state and on each place's card (travail/chasse/<lot>/fiches/<lieu>.md):
  - the highlighter: the answering sentence, found word for word in the book, then judged;
  - the margin: a note on every passage read, useful or not (a homonym, another date): a crossed-out passage never comes
    back for the same place; the names, spellings, works cited and leads become clues;
  - the bookmark: the page before and after a hint; a page left « for when we look for <name> », served back as soon as
    a question looks for that name;
  - the book's own index: for the books that already helped for a place, or that a note cites, the name's pages and the
    other spellings it sends to (« voir »); a book without an index (six in ten) is opened by its table of contents
    (the chapters whose title names the place or holds the year, their pages looked through for the name), then searched
    in its text; a rung is climbed only when something was looked through;
  - a contradiction is written on the card and asked (who held it the longer part of the year?) as soon as it arrives.
The correction mode (a lot written by bilan_base.py, {"mode": "correction"}; the plan, § 2): each place carries what
the base says of it (« base »: the holder, its title, its chain, its lines, its weaknesses) — a hypothesis with no more
weight than the others, NEVER an answer: a sheet is confirmed only by a work read here and judged. The holder is always
asked (a place left without a holder would be emptied by build_saisie.py); the weaknesses decide the rest: no line or a
zone of influence -> who holds it, the base's holder a lead among others; by the district -> a sentence on the town
itself, the district a lead; existence not attested -> the existence; a homage or a link without source in the base's
chain -> a note on that link when the climb reaches it (the link in fact). The base reaches the strategist (on each place's card), never the reader. A lot of
correction is not hunted without the year's frame (resultats/cadre.tsv).
A lot may carry territories beside its places (REPO-764, {"territories": [{territory, titleId, qid, holder,
expectedMacroQid}]}): each asks its link above at once, with no town, and the report lists them under « territories »
in the districts' schema — their chain checked by audit_lot.py and judged by juge_sens.py as a district's.
Questions from outside (chasse_zone.py: an incoherence between lots) arrive in travail/chasse/<lot>/questions-externes.json
and are opened at the next start, once each; a finished hunt opens again for them.
The cost is measured on every call (calls, seconds, tokens and dollars when claude -p gives them), by round and by
role (stratège, lecteur, juge), in the state and in `etat`.
When no question is open, the report is built (the researchers' schema), audited (audit_lot.py) and judged again as a
whole, with the coherence of the year (juge_sens.py); their errors are remarks in the journal.

Usage (python3 -I, the disk Acer mounted; a second run resumes where the first stopped):
  python3 -I chasse.py lancer <year> <zone> <lot> [--tours 10] [--mode feodal|territoire] [--modele opus] [--juge sonnet]
  python3 -I chasse.py essai <year> <zone> <lot>   one round, no model: what would be searched, and the passages found
  python3 -I chasse.py etat <year> <zone> <lot>    where the hunt stands, in French
  --archive <dir>: another place for /Volumes/Acer/atlas-historien. CHASSE_CMD: the model command (default: claude -p).
Writes <zone>/travail/chasse/<lot>/ (etat.json, journal.md, tours/), the report <zone>/travail/reports/<lot>-chasse.json,
its judgment in <zone>/travail/audits/, the works to fetch in <zone>/travail/a-lire.jsonl, its oracle queries in
<zone>/travail/work/<lot>/attempts.jsonl (reporter_tentatives.py carries them into the register), and the journal.
An essai writes only under <archive>/TMP/chasse-essai/ (disposable, the dev's rule of 2026-12-13).
Exit 0: every question answered, the report written. 1: questions left without an answer, the report written all the
same. 2: the oracle does not answer.
3: the model does not answer. The state is kept in every case; the next run resumes.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))

from places import CMS_DB  # noqa: E402

import collections
import csv
import datetime
import json
import math
import os
import re
import sqlite3
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from chasse_noms import ambiguous, find_quote, fold, key_stems, near_query, same_name, search_forms  # noqa: E402
import premiere_passe  # noqa: E402
from chasse_oracle import ARCHIVE, Oracle, OracleDown  # noqa: E402
import audit_lot  # noqa: E402
import juge_sens  # noqa: E402
import releve  # noqa: E402

RUNGS = ["autres_noms", "district", "dates_autour", "autre_temoin", "livre_suivant", "porte_fermee"]
LADDER_DONE = set(RUNGS[:5])
MAX_LEVEL = 6
PROOF_YEARS = 50  # a reading dated farther from the year is a clue, never a proof (2026-12-22)
PER_QUESTION_TERMS = 4
PER_QUESTION_PASSAGES = 10
BATCH_PASSAGES = 10
BATCH_CHARS = 16000


class ModelDown(Exception):
    """The model did not answer: the hunt stops, its state kept."""


def say(message, who=None):
    """One dated line in the research journal the dev follows (copied from research_log.py, never imported).

    Args:
        message (str): what is done or found, in French.
        who (str | None): the writer; ATLAS_WHO, else « historien ».
    """
    day = os.environ.get("ATLAS_DAY") or datetime.date.today().isoformat()
    path = os.environ.get("ATLAS_JOURNAL") or f"{ARCHIVE}/workspaces/bulk-entry/research-log/%s.log" % day
    line = "%s  [%s]  %s" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), who or os.environ.get("ATLAS_WHO", "historien"), message)
    print(line, flush=True)
    try:
        with open(path, "a", encoding="utf-8") as out:
            out.write(line + "\n")
    except OSError:
        pass


def norm_kind(kind):
    """The kind of a witness as the reports name it, from the catalogue's free text.

    Args:
        kind (str | None): the catalogue's kind (« primary (charters) », « scholarly (in copyright) », « dev-atlas »…).

    Returns:
        str: primary, scholarly, historian-atlas, encyclopaedia or other (the last two never prove anything).
    """
    k = (kind or "").lower()
    if not k or "website" in k or "press article" in k:
        return "other"
    if "encyclop" in k and "signed scholarly" not in k:
        return "encyclopaedia"
    if "primary" in k or "primaire" in k or k.startswith("source ("):
        return "primary"
    if "atlas" in k:
        return "historian-atlas"
    return "scholarly"


def parse_json(text, expect="object"):
    """The JSON a model gave back (it may wrap it in prose or a code fence).

    Args:
        text (str): the answer.
        expect (str): « object » or « array ».

    Returns:
        dict | list: the JSON.

    Raises:
        ValueError: when none can be read.
    """
    return juge_sens.first_json(text, dict if expect == "object" else list)


def split_title(label):
    """A title of the base, « Person — Territory, 1100–1118 », as (person, territory); ("", "") for none."""
    if not label:
        return "", ""
    person, _, territory = label.partition(" — ")
    if not territory:
        territory, person = person, ""
    territory = re.sub(r",\s*[\d?–\-→ ]+$", "", territory).strip()
    return person.strip(), territory


def as_str(x):
    """A text field of a model's answer, stripped; None when the model wrote something else (a list, a number), which the
    caller says (review SEC-001: a malformed answer never crashes a lot).

    Args:
        x: the value as the model wrote it.

    Returns:
        str | None: the text, or None for a value that is not text.
    """
    if x is None:
        return ""
    return x.strip() if isinstance(x, str) else None


def as_int(x):
    """A passage number as the model wrote it (« 1610810 », 1610810), or None."""
    try:
        return int(str(x).strip())
    except (TypeError, ValueError):
        return None


class Hunt(object):
    """The hunt of one lot: its state on disk, and every step of a round.

    Args:
        year (int): the year of the research.
        zone (str): the zone, as the archive names it.
        lot (str): the lot (travail/lots/<lot>.json, a dict {"lot", "places": [...]}).
        archive (str): the archive's root.
        oracle (Oracle | None): injected by the tests.
        model_fn (callable | None): (prompt, model) -> text, injected by the tests; None: juge_sens.call_model (claude -p).
        mode (str | None): feodal or territoire; None: territoire before 800, feodal after.
        model (str): the strategist's and the reader's model.
        judge_model (str): the judge's model.
        state_dir (str | None): where the hunt keeps its state (default <zone>/travail/chasse/<lot>).
        dry (bool): a trial: nothing is written outside state_dir, no attempt is logged.
    """

    def __init__(self, year, zone, lot, archive=ARCHIVE, oracle=None, model_fn=None, mode=None, model="opus",
                 judge_model="sonnet", state_dir=None, dry=False, dates_fn=None):
        self.year, self.zone, self.lot, self.archive, self.dry = int(year), zone, lot, archive, dry
        self.zone_dir = os.path.join(archive, "workspaces/find-sources/%d/%s" % (self.year, zone))
        self.work_dir = os.path.join(self.zone_dir, "travail")
        self.dir = state_dir or os.path.join(self.work_dir, "chasse", lot)
        os.makedirs(os.path.join(self.dir, "tours"), exist_ok=True)
        self.model, self.judge_model = model, judge_model
        self.model_fn = model_fn or (lambda prompt, m: juge_sens.call_model(prompt, m, cmd_env="CHASSE_CMD"))
        self.who = "%d-%s · chasse %s" % (self.year, zone, lot)
        self.oracle = oracle or Oracle(
            db_path=os.path.join(archive, "oracle/data/oracle.sqlite"),
            catalogue_path=os.path.join(archive, "oracle/data/catalogue.json"),
            book_dirs=[os.path.join(archive, "atlas et livres/livres"), os.path.join(archive, "atlas et livres/atlases/transcripts")],
            wikidata_cache=os.path.join(archive, "oracle/data/wikidata-cache"),
            own_cache=os.path.join(self.dir, "wikidata"))
        # the first pass on a territory's dates (premiere_passe.py): Wikidata, through the oracle's own reader
        self.dates_fn = dates_fn or (lambda territory, suzerain, **kw: premiere_passe.first_pass(
            territory, suzerain, same_name, fetch=getattr(self.oracle, "_fetch", None) or premiere_passe.fetch_json, **kw))
        self.state_path = os.path.join(self.dir, "etat.json")
        self.lot_data = self._read_lot()
        self.correction = self.lot_data.get("mode") == "correction"
        self.cadre = self._read_cadre()
        self.base_links = self._base_links()
        if os.path.exists(self.state_path):
            with open(self.state_path, encoding="utf-8") as f:
                self.s = json.load(f)
        else:
            self.s = None
            self._new_state(mode or ("territoire" if self.year < 800 else "feodal"))
            self.save()
        self.mode = self.s["mode"]
        self._upgrade_state()
        self.import_external()

    # ---------------------------------------------------------------------------------------------- files, state

    def _read_lot(self):
        path = os.path.join(self.work_dir, "lots", self.lot + ".json")
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict) or not isinstance(data.get("places"), list):
            raise ValueError("lot illisible : %s (attendu {\"lot\", \"places\": [...]})" % path)
        return data

    def _read_cadre(self):
        """The territories of the frame (resultats/cadre.tsv) and the lot's expected ones: the only tops a chain may reach on one witness."""
        territories = collections.OrderedDict()
        path = os.path.join(self.zone_dir, "resultats", "cadre.tsv")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                for row in csv.DictReader(f, delimiter="\t"):
                    q = (row.get("territory_qid") or "").strip()
                    if re.fullmatch(r"Q\d+", q):
                        territories[q] = (row.get("territory_name") or q).strip()
        for p in self.lot_data["places"]:
            q = p.get("expectedMacroQid")
            if q and q not in territories:
                territories[q] = p.get("expectedMacroTerritory") or q
        return territories

    def _new_state(self, mode):
        self.s = {"lot": self.lot, "year": self.year, "zone": self.zone, "mode": mode, "tour": 0, "statut": "en cours",
                  "questions": {}, "indices": {}, "oeuvres": {}, "lus": {}, "reponses": {}, "rejets": [],
                  "souverains": {}, "n": 0, "annotations": {}, "marque_pages": [], "contradictions": []}
        self.s["cout"] = {}
        self.s["externes"] = []
        self.s["territoires"] = {}
        for t in self.lot_data.get("territories") or []:
            self.add_territory(t)
        sourced = self.sourced_sheets()
        self.s["existence_en_base"] = sorted(sourced)
        for p in self.lot_data["places"]:
            holder_q = "territoire" if mode == "territoire" else "detenteur"
            b = p.get("base") if self.correction else None
            if not b:
                if p.get("sheet") not in sourced:
                    self.add_question("existence", p.get("name"), p.get("qid"), place=p)
                self.add_question(holder_q, p.get("name"), p.get("qid"), place=p)
                continue
            weak = set(b.get("faiblesses") or [])
            if "existence_non_attestee" in weak:
                self.add_question("existence", p.get("name"), p.get("qid"), place=p,
                                  note="la base n'atteste pas l'existence à l'année par un ouvrage")
            note, terms = self.base_note(p, b, weak)
            self.add_question(holder_q, p.get("name"), p.get("qid"), place=p, note=note, terms=terms)

    def sourced_sheets(self):
        """The lot's sheets whose place the base already attests at the year by a work — a source line of the sheet, its
        importance or its holder, that is not a « source requise »: their existence is not asked again (the dev, 2026-12-22).

        Returns:
            set[int]: the sheets' ids; none for a lot that names no sheet, nor before 800, where a town's survival is the question.
        """
        ids = [p["sheet"] for p in self.lot_data["places"] if isinstance(p.get("sheet"), int)]
        if not ids or self.s["mode"] == "territoire":
            return set()
        db = sqlite3.connect("file:%s?mode=ro" % CMS_DB, uri=True)
        try:
            return {r[0] for r in db.execute(
                "select distinct pp.id from place_periods pp join place_periods_testimonies t on t._parent_id = pp.id "
                "where pp.deleted_at is null and pp.date_start_year = ? and t.source_id is not null "
                "and lower(coalesce(t.quotation, '')) not like '%%source requise%%' and pp.id in (%s)" % ",".join("?" * len(ids)),
                [self.year] + ids)}
        finally:
            db.close()

    def base_note(self, p, b, weak):
        """The note and the leads a place of correction starts with, from what the base says and its weaknesses.

        Returns:
            tuple[str, list[str]]: the note (the place's own note first), the leads (the base's holder and title: keys to
            search, never answers).
        """
        holder = b.get("detenteur") or "personne"
        person, territory = split_title(b.get("titre"))
        said = "la base dit : %s%s (une hypothèse, jamais une preuve)" % (holder, (", par %s" % territory) if territory else "")
        parts = [p.get("note") or "", said]
        if "sans_ligne" in weak:
            parts.append("aucune ligne d'un ouvrage n'appuie ce détenteur : qui la tient de fait ?")
        if "zone_influence" in weak:
            parts.append("détenteur donné par une zone d'influence (« source requise ») : qui la tient de fait ?")
        if "par_district" in weak:
            parts.append("rattachée par le district (%s) : la ville était-elle dans ce district en %d ? il faut une phrase sur la ville elle-même" % (territory or holder, self.year))
        if "sommet_hors_cadre" in weak or "isole" in weak:
            parts.append("%s : un second ouvrage, indépendant du premier" % (
                "sommet hors du cadre" if "sommet_hors_cadre" in weak else "lieu isolé parmi ses voisins"))
        if "doublon" in weak:
            parts.append("deux fiches pour ce lieu dans la base")
        if weak <= {"aucune", "existence_non_attestee", "doublon"} and "aucune" in weak:
            parts.append("la base cite un ouvrage : il est relu et jugé, jamais repris tel quel")
        terms = [t for t in (b.get("detenteur"), territory, person) if t and t != p.get("name")]
        return " ; ".join(x for x in parts if x), terms[:3]

    def _base_links(self):
        """The weak links of the bases' chains, by the folded names of their lower title (its person, its territory):
        {name: note}. When the climb asks a link of one of them, the note goes on the question (the link in fact)."""
        out = {}
        if not self.correction:
            return out
        for p in self.lot_data["places"]:
            for link in ((p.get("base") or {}).get("chaine") or []):
                if not link.get("lien"):
                    continue
                why = []
                if link.get("nature") == "homage":
                    why.append("la base passe ici par un hommage (de jure) vers %s : le lien de fait ?" % link["lien"])
                if not link.get("lignes"):
                    why.append("la base a ce lien vers %s sans aucune source" % link["lien"])
                if not why:
                    continue
                for name in split_title(link.get("titre")):
                    if name:
                        out.setdefault(fold(name), "; ".join(why))
        return out

    def import_external(self):
        """Open the questions chasse_zone.py left in questions-externes.json (an incoherence between lots), once each."""
        path = os.path.join(self.dir, "questions-externes.json")
        if not os.path.exists(path):
            return 0
        with open(path, encoding="utf-8") as f:
            items = json.load(f)
        n = 0
        for it in items:
            if it.get("id") in self.s["externes"]:
                continue
            place = next((p for p in self.lot_data["places"] if p.get("name") == it.get("lieu")), None)
            qtype = it.get("type") if it.get("type") in ("conflit", "lien", "detenteur", "territoire") else "conflit"
            subject = it.get("sujet") or it.get("lieu")
            if place is None and qtype != "lien":
                self.journal("Question extérieure sans lieu du lot, gardée en note : %s" % json.dumps(it, ensure_ascii=False)[:300])
            elif place is None:
                # A link of no town of the lot is a territory's (REPO-764): kept with its title for the report.
                title = re.fullmatch(r"titre-(\d+)", str(it.get("id") or ""))
                self.add_territory({"territory": subject, "titleId": int(title.group(1)) if title else None},
                                   note="contrôle entre les lots : %s" % (it.get("note") or "")[:300], terms=it.get("termes") or [])
                n += 1
            else:
                self.add_question(qtype, subject, place=place, level=1 if qtype == "lien" else 0,
                                  note="contrôle entre les lots : %s" % (it.get("note") or "")[:300], terms=it.get("termes") or [])
                n += 1
            self.s["externes"].append(it.get("id"))
        if n:
            if self.s["statut"] == "fini" or self.s["statut"].startswith("arrêté") or self.s["statut"].startswith("bloqué"):
                self.s["statut"] = "en cours"
            self.journal("### Questions venues du contrôle entre les lots : %d ouvertes" % n)
        self.save()
        return n

    def _upgrade_state(self):
        """A state written before the reader's gestures (notes, bookmarks, contradictions) gets their empty places."""
        for key, empty in (("annotations", {}), ("marque_pages", []), ("contradictions", []), ("souverains", {}),
                           ("cout", {}), ("externes", []), ("territoires", {})):
            self.s.setdefault(key, empty)

    def save(self):
        """Write the state, atomically (a crash never leaves half a file)."""
        tmp = self.state_path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.s, f, ensure_ascii=False, indent=1)
        os.replace(tmp, self.state_path)

    def journal(self, text):
        """A paragraph of the hunt's own journal (journal.md, in French, for the dev)."""
        with open(os.path.join(self.dir, "journal.md"), "a", encoding="utf-8") as f:
            f.write(text.rstrip() + "\n\n")

    def next_id(self, prefix):
        self.s["n"] += 1
        return "%s%d" % (prefix, self.s["n"])

    # ---------------------------------------------------------------------------------------------- questions

    def question_text(self, qtype, subject):
        y = self.year
        return {
            "existence": "%s existait-il en %d (ou avant, sans disparition connue) ?" % (subject, y),
            "detenteur": "Sous l'autorité de quel territoire %s était-il en %d (le comté, le duché, le royaume où l'on y lève l'impôt, commande, juge) ? Qui le tenait, en bonus." % (subject, y),
            "territoire": "En %d, de quel royaume, peuple ou pouvoir %s relevait-il de fait ?" % (y, subject),
            "lien": "En %d, sous l'autorité de quel territoire %s était-il, depuis quand, jusqu'à quand, de fait ou par hommage seul (pas une alliance) ; ou ne relevait-il d'aucun (souverain) ? Qui le tenait, en bonus." % (y, subject),
            "second_temoin": "Un second ouvrage, indépendant du premier, dit-il que %s ne relevait de personne en %d ?" % (subject, y),
            # the dates of an element read without them (the dev, 2026-12-22: « il faut une date de début, une date de
            # fin … autant que possible trouvé »): asked until a work dates it; its text names the suzerain (_ask_dates)
            "dates": "Depuis quelle année %s est-il sous l'autorité qu'il a en %d, et jusqu'à quand ?" % (subject, y),
            "conflit": "Sous l'autorité de quel territoire %s était-il la plus longue partie de %d ? (deux lectures nomment deux territoires)" % (subject, y),
        }.get(qtype, "%s ?" % subject)

    def add_question(self, qtype, subject, subject_qid=None, place=None, parent=None, level=0, note=None, terms=None):
        """Open a question, once: a link (lien, second_temoin) is the same for every place held through it.

        Returns:
            str | None: the question's id (None for an empty subject).
        """
        if not (subject or "").strip():
            return None
        place = place or {}
        if qtype == "lien" and self.base_links.get(fold(subject)):
            extra = self.base_links[fold(subject)]
            note = (note + " ; " + extra) if note and extra not in note else (note or extra)
        shared = qtype in ("lien", "second_temoin", "dates")
        for q in self.s["questions"].values():
            if q["type"] == qtype and fold(q["sujet"]) == fold(subject) and (shared or q["lieu"] == (place.get("name") or subject)):
                if q["etat"] != "ouverte" and qtype in ("conflit", "second_temoin"):
                    q["etat"] = "ouverte"
                    q["sans_neuf"] = 0
                if note and note not in q["note"]:
                    q["note"] = (q["note"] + " ; " + note).strip(" ;")
                for t in terms or []:
                    self.add_clue(t, "piste", question=q["id"], source={"de": "boucle", "pourquoi": note or ""})
                return q["id"]
        qid = self.next_id("Q")
        self.s["questions"][qid] = {
            "id": qid, "type": qtype, "sujet": subject, "sujet_qid": subject_qid, "lieu": place.get("name") or subject,
            "lieu_qid": place.get("qid"), "parent": parent, "niveau": level, "texte": self.question_text(qtype, subject),
            "attendu": {"qid": place.get("expectedMacroQid"), "nom": place.get("expectedMacroTerritory")},
            "note": note or place.get("note") or "", "etat": "ouverte", "echelons": [], "termes": {}, "sans_neuf": 0,
            "reponses": [], "partiels": [], "relire": [], "ouvert_au_tour": self.s.get("tour", 0)}
        for t in terms or []:
            self.add_clue(t, "piste", question=qid, source={"de": "boucle", "pourquoi": note or ""})
        return qid

    def open_questions(self):
        return [q for q in self.s["questions"].values() if q["etat"] == "ouverte"]

    def add_territory(self, t, note=None, terms=None):
        """A territory to climb from, with no town (REPO-764): its link above asked at once, its title kept for the report.

        Args:
            t (dict): the lot's entry — 'territory' (its name), 'titleId' (the base's title, to find its sheet), 'qid',
                'holder', 'expectedMacroQid', 'expectedMacroTerritory', 'note'.
            note (str | None): the question's note; the entry's own by default.
            terms (list[str] | None): leads to search; the holder's name by default.

        Returns:
            str | None: the question's id; None for an entry with no name.
        """
        name = (t.get("territory") or t.get("name") or "").strip()
        if not name:
            self.journal("Territoire du lot sans nom, ignoré : %s" % json.dumps(t, ensure_ascii=False)[:300])
            return None
        entry = self.s["territoires"].setdefault(fold(name), {
            "territory": name, "titleId": t.get("titleId"), "qid": t.get("qid"), "holder": t.get("holder"),
            "expectedMacroQid": t.get("expectedMacroQid"), "expectedMacroTerritory": t.get("expectedMacroTerritory")})
        frame = {"expectedMacroQid": t.get("expectedMacroQid"), "expectedMacroTerritory": t.get("expectedMacroTerritory")}
        if self.s["mode"] != "territoire" and not self.dry:
            # a territory the list of the territories already researched for the year, which the research lots share so as never to research the same territory twice already has: its chain is taken up, nothing asked (REPO-782)
            seed = {"id": None, "lieu": name, "niveau": 0, "note": ""}
            taken = {"oeuvre": "", "kind": "", "where": "", "citation": "", "file": "", "titre": name, "sujet": "",
                     "sujet_qid": None, "au_dessus": ""}
            if self._junction(name, seed, taken, frame, 1):
                entry["jonction"] = taken
                return None
        return self.add_question("lien", name, t.get("qid"), place=frame, level=1, note=note or t.get("note"),
                                 terms=terms if terms is not None else [x for x in (t.get("holder"),) if x])

    # ---------------------------------------------------------------------------------------------- clues

    def add_clue(self, name, ctype, question=None, source=None, variants=None, qid=None):
        """Record a clue (a name met, a lead): once per name, every provenance kept.

        Returns:
            dict | None: the clue; None for an empty or too short name.
        """
        name = (name or "").strip()
        key = fold(name)
        if len(key) < 3:
            return None
        c = self.s["indices"].get(key)
        if not c:
            c = {"nom": name, "type": ctype, "qid": qid, "variantes": [], "de": [], "pour": [], "cherche": {}}
            self.s["indices"][key] = c
        if qid and not c.get("qid"):
            c["qid"] = qid
        for v in variants or []:
            if v and fold(v) != key and v not in c["variantes"]:
                c["variantes"].append(v)
        if source and source not in c["de"]:
            c["de"].append(source)
        if question and question not in c["pour"]:
            c["pour"].append(question)
        return c

    def clue_forms(self, clue):
        labels = list(clue.get("variantes") or [])
        if clue.get("qid"):
            labels += self.oracle.labels(clue["qid"])
        forms = self.sharp(search_forms(clue["nom"], labels))
        return forms or [clue["nom"]]

    def subject_forms(self, q):
        qid = q.get("sujet_qid") or (q.get("lieu_qid") if q["sujet"] == q["lieu"] else None)
        c = self.s["indices"].get(fold(q["sujet"])) or {}
        return self.sharp(search_forms(q["sujet"], list(c.get("variantes") or []) + self.oracle.labels(qid)))

    def sharp(self, forms, cap=1500):
        """The forms without the vague ones: a prefix the index finds everywhere, a name too short to mean anything alone."""
        out = []
        for f in forms:
            if f.endswith("*") and self.oracle.count(f, cap + 1) > cap:
                continue
            if ambiguous(f):
                continue
            out.append(f)
        return out

    def centuries(self):
        """The centuries of the year (the one it is in, and its neighbours), for ranking the books."""
        c = (self.year - 1) // 100 + 1
        return c, {c - 1, c, c + 1}

    def book_rank(self, work):
        """How close a book is to the year and how good a witness: books of the century first, primary sources first."""
        info = self.oracle.work_info(work)
        c, near = self.centuries()
        cs = set(info["centuries"] or [])
        when = 0 if c in cs else (1 if cs & near else (2 if not cs else 3))
        kind = {"primary": 0, "historian-atlas": 1, "scholarly": 1}.get(norm_kind(info["kind"]), 3)
        return when, kind

    # ---------------------------------------------------------------------------------------------- the loop

    def run(self, max_rounds=10):
        """Rounds until every question is answered, nothing is left to try, or the rounds are spent; the report is
        written in every case.

        Returns:
            int: 0 every question answered; 1 questions left without an answer (the report written all the same).
        """
        if self.correction and not os.path.exists(os.path.join(self.zone_dir, "resultats", "cadre.tsv")):
            say("CHASSE %s : REFUSÉ, lot de correction sans le cadre de l'année (%s) : l'historien l'écrit d'après la cartothèque" % (
                self.lot, os.path.join(self.zone_dir, "resultats", "cadre.tsv")), self.who)
            return 1
        say("CHASSE %s : début (mode %s, tour %d, %d questions ouvertes ; index de l'oracle lu %s)" % (
            self.lot, self.mode, self.s["tour"], len(self.open_questions()), self.oracle.open_mode), self.who)
        if self.oracle.warning:
            say("CHASSE %s : ATTENTION, %s" % (self.lot, self.oracle.warning), self.who)
        again = self.reopen_clues()
        if again:
            say("CHASSE %s : %d questions rouvertes, lues seulement à plus de %d ans de %d" % (self.lot, again, PROOF_YEARS, self.year), self.who)
        stale = 0
        while self.s["tour"] < max_rounds:
            if not self.open_questions():
                self.check_report()
                self.s["statut"] = "fini"
                self.save()
                say("CHASSE %s : FINI, rapport écrit (%d tours)" % (self.lot, self.s["tour"]), self.who)
                return 0
            gained = self.round()
            stale = 0 if gained else stale + 1
            if stale >= 3:
                break
        if not self.dry:
            self.check_report()
        left = self.open_questions()
        if not left and not self.dry:
            self.s["statut"] = "fini"
            self.save()
            return 0
        self.s["statut"] = "arrêté : %d questions sans réponse après %d tours, rapport écrit" % (len(left), self.s["tour"])
        self.save()
        say("CHASSE %s : ARRÊT après %d tours, %d questions sans réponse ; le rapport est écrit avec ce qui est lu (voir journal.md)" % (self.lot, self.s["tour"], len(left)), self.who)
        return 1

    def round(self, with_model=True):
        """One round: plan, search, read, check, judge, climb.

        Args:
            with_model (bool): False for a trial (essai): searches only, nothing read, judged or kept.

        Returns:
            bool: whether the round found anything new (an answer, a clue, a passage).
        """
        self.s["tour"] += 1
        t = self.s["tour"]
        questions = self.open_questions()
        say("CHASSE %s : TOUR %d, %d questions ouvertes" % (self.lot, t, len(questions)), self.who)
        plan = self.strategist(questions) if (with_model and t > 1) else []
        wanted = self.choose_searches(questions, plan)
        found = self.search(wanted)
        n_passages = sum(len(v) for v in found.values())
        log = {"tour": t, "plan": plan, "recherches": wanted, "passages": {q: [p.id for p in ps] for q, ps in found.items()}}
        if not with_model:
            self._write_round(t, log)
            return n_passages > 0
        before = (len(self.s["reponses"]), len(self.s["indices"]))
        readings = self.read(found)
        accepted = self.check_and_judge(readings)
        log["lectures"] = [{"passages": r["passages"], "reponse": r["reponse"]} for r in readings]
        log["acceptees"] = accepted
        self.climb()
        self.exhaust()
        self._write_round(t, log)
        self.write_cards()
        self.save()
        after = (len(self.s["reponses"]), len(self.s["indices"]))
        self.journal_round(t, wanted, found, accepted)
        say("CHASSE %s : TOUR %d fini, %d passages lus, %d réponses acceptées, %d nouveaux indices, %d questions ouvertes"
            % (self.lot, t, n_passages, after[0] - before[0], after[1] - before[1], len(self.open_questions())), self.who)
        return n_passages > 0 or after != before

    def _write_round(self, t, log):
        with open(os.path.join(self.dir, "tours", "tour-%02d.json" % t), "w", encoding="utf-8") as f:
            json.dump(log, f, ensure_ascii=False, indent=1, default=str)

    # -- 1. the strategist

    def strategist(self, questions):
        """Ask the strategist which searches to make next, question by question.

        Returns:
            list[dict]: searches {question, termes, echelon, pourquoi}, kept only for a known question and a known rung.
        """
        rows = []
        for q in questions[:30]:
            rows.append({"id": q["id"], "question": q["texte"], "lieu": q["lieu"], "note": q["note"][:300],
                         "echelons_tentes": q["echelons"], "echelons_restants": [r for r in RUNGS if r not in q["echelons"]],
                         "tours_sans_rien_de_neuf": q["sans_neuf"], "termes_cherches": q["termes"],
                         "indices": [c["nom"] for c in self.s["indices"].values() if q["id"] in c["pour"]][:15],
                         "reponses_refusees": [r["raison"][:200] for r in self.s["rejets"] if r.get("question") == q["id"]][-4:],
                         "oeuvres_citees": [o["titre"] for o in self.s["oeuvres"].values() if q["id"] in o["pour"]][:6],
                         "attendu_par_le_cadre": q["attendu"].get("nom"), "fiche_du_lieu": self.card_summary(q["lieu"])[:700]})
        prompt = STRATEGIST.format(year=self.year, mode=self.mode, cadre=json.dumps(self.cadre, ensure_ascii=False),
                                   context=self.region_context()) + json.dumps(rows, ensure_ascii=False, indent=1)
        data = self.ask(prompt, self.model, expect="object")
        out, known = [], {q["id"] for q in questions}
        for r in data.get("recherches") or []:
            if r.get("question") in known and isinstance(r.get("termes"), list):
                rung = r.get("echelon") if r.get("echelon") in RUNGS else "autres_noms"
                terms = [str(x).strip() for x in r["termes"] if str(x).strip()][:PER_QUESTION_TERMS]
                out.append({"question": r["question"], "termes": terms, "echelon": rung, "pourquoi": str(r.get("pourquoi") or "")[:300]})
                for term in terms:
                    self.add_clue(term, "piste", question=r["question"], source={
                        "de": "stratège (mémoire : clé de recherche, jamais preuve)", "tour": self.s["tour"], "pourquoi": r.get("pourquoi")})
        return out

    def region_context(self):
        path = os.path.join(self.zone_dir, "resultats", "note-de-region.md")
        if not os.path.exists(path):
            return ""
        with open(path, encoding="utf-8") as f:
            return f.read()[:3500]

    # -- 2. choosing and running the searches

    def choose_searches(self, questions, plan):
        """This round's searches, per question: the subject's own names, the frame's territory close to it, the strategist's,
        the clues met while reading, the books cited and on the disk, the pages to read again.

        Returns:
            dict: question id -> list of searches {kind: forms|near|work|reread, label, forms|query|work|ids, rung}.
        """
        planned = collections.defaultdict(list)
        for p in plan:
            planned[p["question"]].append(p)
        out = {}
        for q in questions:
            todo, done = [], q["termes"]
            if not any(k in done for k in (q["sujet"], q["sujet"] + " ~siècle", q["sujet"] + " ~contexte")):
                forms = self.subject_forms(q)
                if forms:
                    todo.append({"kind": "forms", "label": q["sujet"], "forms": forms, "rung": "autres_noms"})
                if ambiguous(q["sujet"]) or not forms:
                    # a name too short to search alone (« Die », « Apt »): in the books of the century only, and close to
                    # its region and to the frame's territory
                    todo.append({"kind": "forms", "label": q["sujet"] + " ~siècle", "forms": [q["sujet"]], "century": True, "rung": "autres_noms"})
                    place = self._place(q)
                    context = [w for w in re.findall(r"[A-Za-zÀ-ÿ]{5,}", " ".join(filter(None, [place.get("region"), q["attendu"].get("nom")])))]
                    query = near_query([q["sujet"]] + forms[:2], key_stems(context, 3) or context[:3], 25)
                    if query:
                        todo.append({"kind": "near", "label": q["sujet"] + " ~contexte", "query": query, "rung": "district"})
                    if "nom bref" not in q["note"]:
                        q["note"] = (q["note"] + " ; nom bref ou ambigu : chercher ses autres noms (latin, ancien)").strip(" ;")
            other = q.get("cherche_avec")
            if other and ("~" + other) not in done:
                query = near_query(self.subject_forms(q)[:3] or [q["sujet"]], key_stems([other]) or [other], 40)
                if query:
                    todo.append({"kind": "near", "label": "~" + other, "query": query, "rung": "autre_temoin"})
            exp = q["attendu"].get("nom")
            if exp and q["type"] not in ("existence", "confirmation") and ("~" + exp) not in done:
                stems = key_stems([exp] + self.oracle.labels(q["attendu"].get("qid"))[:12])
                query = near_query(self.subject_forms(q)[:3] or [q["sujet"]], stems, 40)
                if query:
                    todo.append({"kind": "near", "label": "~" + exp, "query": query, "rung": "district"})
            for p in planned.get(q["id"], []):
                for term in p["termes"]:
                    if term not in done:
                        c = self.s["indices"].get(fold(term)) or {"nom": term}
                        todo.append({"kind": "forms", "label": term, "forms": self.clue_forms(c), "rung": p["echelon"]})
            for c in sorted(self.s["indices"].values(), key=lambda c: -len(c["de"])):
                if q["id"] in c["pour"] and c["nom"] not in done and q["id"] not in c["cherche"]:
                    rung = "district" if c["type"] in ("lieu", "institution") else ("autres_noms" if c["type"] == "variante" else "autre_temoin")
                    todo.append({"kind": "forms", "label": c["nom"], "forms": self.clue_forms(c), "rung": rung})
            for o in self.s["oeuvres"].values():
                if q["id"] in o["pour"]:
                    for folder in o.get("dossiers", [])[:2]:
                        if ("@" + folder) not in done:
                            todo.append({"kind": "work", "label": "@" + folder, "work": folder, "forms": self.subject_forms(q), "rung": "livre_suivant"})
            if q["relire"]:
                todo.append({"kind": "reread", "label": "relire t%d" % self.s["tour"], "ids": list(q["relire"]), "rung": "dates_autour"})
                if not self.dry:
                    q["relire"] = []
            # the bookmarks left for a name this question now looks for (« revenir ici quand on cherchera Godégisel »)
            names = [q["sujet"]] + [t for p in planned.get(q["id"], []) for t in p["termes"]] + \
                    [c["nom"] for c in self.s["indices"].values() if q["id"] in c["pour"]]
            read = set(self.s["lus"].get(q["id"], []))
            marks = [m for m in self.s["marque_pages"] if q["id"] not in m["servi"] and m["passage"] not in read
                     and any(same_name(m["nom"], n) for n in names)]
            if marks:
                todo.append({"kind": "reread", "label": "marque-pages t%d" % self.s["tour"], "ids": [m["passage"] for m in marks],
                             "rung": None, "marks": [self.s["marque_pages"].index(m) for m in marks]})
            # the index at the end of the books that already helped for this place, or that a note cites: the name's pages
            for folder in self.books_to_index(q)[:3]:
                if ("#" + folder) not in done:
                    todo.append({"kind": "index", "label": "#" + folder, "work": folder, "forms": self.subject_forms(q) or [q["sujet"]], "rung": "livre_suivant"})
            seen, chosen = set(), []
            for s in todo:
                if s["label"] not in seen:
                    seen.add(s["label"])
                    chosen.append(s)
            out[q["id"]] = chosen[:PER_QUESTION_TERMS + 2]
        return out

    def books_to_index(self, q):
        """The books whose index a person would open for this question: those that already answered or helped for the
        same place (an answer, a useful margin note), then those a note cites and that are on the disk."""
        out = []
        mine = {x["id"] for x in self.s["questions"].values() if x["lieu"] == q["lieu"]}
        for a in self.s["reponses"].values():
            if a["question"] in mine and a["work"] not in out:
                out.append(a["work"])
        for notes in self.s["annotations"].values():
            for n in notes:
                if n.get("utile") and set(n.get("questions") or []) & mine and n["oeuvre"] not in out:
                    out.append(n["oeuvre"])
        for o in self.s["oeuvres"].values():
            if q["id"] in o["pour"]:
                out += [f for f in o.get("dossiers", [])[:1] if f not in out]
        return out

    def open_book(self, s, q, qid, skip):
        """A book opened for a name, as a person opens it: its index first; without one, or when the index is silent, its
        table of contents (the chapters whose title names the place, or holds the year), the pages looked through for
        the name; then the name looked for in the book's whole text. What was done is said in `s["comment"]` (the
        journal shows it), and `s["fait"]` is False when nothing was looked through: a book with no text, or a short or
        common name with no other name yet (« Die »: every page of a German book).

        Args:
            s (dict): the search (« #<folder> »), with its forms; filled with what was done.
            q (dict): the question.
            qid (str): its id.
            skip (set): the passages already read for it, or already taken this round.

        Returns:
            list[Passage]: the passages to read.
        """
        folder, cache = s["work"], os.path.join(self.dir, "index")
        if not self.oracle.searchable(folder):
            s["fait"], s["comment"] = False, "ni passages ni texte de ce livre : rien à regarder"
            return []
        # a short or common name (« Die », « Apt ») is not looked for alone in one book: in a German book « Die » is on
        # every page (Jahn, 15/12); its other names are (« Dea Augusta », « Apta Iulia »), once they are known
        forms = [f for f in s["forms"] if not ambiguous(f.rstrip("*"))]
        if not forms:
            s["fait"], s["comment"] = False, "nom trop court ou trop commun pour être cherché seul dans un livre : il attend ses autres noms"
            return []
        s["fait"], steps, out = True, [], []
        idx = self.oracle.book_index(folder, cache)
        if idx.get("kind") == "index":
            pages, entries, see = self.oracle.index_lookup(folder, forms, cache_dir=cache)
            s["pages"], s["entrees"] = pages, entries
            out = [p for p in self.oracle.passages_on_pages(folder, pages, limit=PER_QUESTION_PASSAGES, forms=forms) if p.id not in skip]
            steps.append(("index : p. %s, %d passages nouveaux" % (", ".join(str(p) for p in pages[:8]), len(out))) if pages else "index : le nom n'y est pas")
            if not self.dry:
                for other in see:
                    self.add_clue(other, "variante", question=qid, source={"de": "index de %s (voir)" % folder, "tour": self.s["tour"],
                                                                          "pourquoi": "l'index renvoie de %s à %s" % (", ".join(entries[:2]), other)})
                # an entry that names the subject within another (« Arsens, château, au diocèse de Carcassonne »):
                # a place or a person of the same district, a clue as a reader takes it from the index
                for entry in entries[:6]:
                    head = re.split(r"[,(;]", entry)[0].strip()
                    if head and not same_name(head, q["sujet"]) and len(fold(head)) >= 4:
                        self.add_clue(head, "index", question=qid, source={"de": "index de %s" % folder, "tour": self.s["tour"],
                                                                          "pourquoi": "entrée de l'index : %s" % entry[:120]})
        else:
            steps.append("pas d'index")
        if not out:
            if self.oracle.book_toc(folder, cache)["entries"]:
                pages, chapters = self.oracle.toc_lookup(folder, forms, year=self.year, cache_dir=cache)
                s["chapitres"] = chapters
                out = [p for p in self.oracle.passages_on_pages(folder, pages, limit=PER_QUESTION_PASSAGES, forms=forms, strict=True) if p.id not in skip]
                steps.append(("table des matières : %s, %d passages qui le nomment" % (" ; ".join(chapters[:3]), len(out))) if chapters
                             else "table des matières : aucun chapitre pour ce nom ni pour %d" % self.year)
            else:
                steps.append("pas de table des matières lisible")
        if not out:
            out = self.oracle.search(forms, limit=PER_QUESTION_PASSAGES, works=[folder], exclude_ids=skip) or \
                [p for p in self.oracle.unindexed_search(folder, forms) if p.id not in skip]
            steps.append("texte du livre : %d passages" % len(out))
        s["comment"] = " ; ".join(steps)
        return out

    def search(self, wanted):
        """Run the searches; keep, per question, the passages not yet read for it, primary sources first.

        Returns:
            dict: question id -> list of Passage.
        """
        found, attempts = {}, []
        for qid, searches in wanted.items():
            q = self.s["questions"][qid]
            read = set(self.s["lus"].get(qid, []))
            got, ids = [], set()
            for s in searches:
                if s["kind"] == "forms" and s.get("century"):
                    c, near = self.centuries()
                    ps = [p for p in self.oracle.search(s["forms"], limit=400, exclude_ids=read | ids)
                          if not self.oracle.work_info(p.work)["centuries"] or set(self.oracle.work_info(p.work)["centuries"]) & near]
                elif s["kind"] == "forms":
                    ps = self.oracle.search(s["forms"], limit=4 * PER_QUESTION_PASSAGES, exclude_ids=read | ids)
                elif s["kind"] == "near":
                    ps = self.oracle.search([], limit=4 * PER_QUESTION_PASSAGES, exclude_ids=read | ids, query=s["query"])
                elif s["kind"] == "work":
                    s["fait"] = self.oracle.searchable(s["work"])
                    ps = self.oracle.search(s["forms"], limit=PER_QUESTION_PASSAGES, works=[s["work"]], exclude_ids=read | ids)
                    if not ps:
                        ps = self.oracle.unindexed_search(s["work"], s["forms"])
                elif s["kind"] == "index":
                    ps = self.open_book(s, q, qid, read | ids)
                else:
                    ps = [p for p in (self.oracle.get(i) for i in s["ids"]) if p and p.id not in read]
                ps = sorted((p for p in ps if p.id not in ids), key=lambda p: self.book_rank(p.work))[:PER_QUESTION_PASSAGES]
                ids.update(p.id for p in ps)
                got += ps
                if not self.dry:
                    q["termes"][s["label"]] = len(ps)
                    # a rung is climbed only when something was looked through: a book with no text gives nothing to
                    # look at, and its « livre suivant » is not climbed (the third installation counted it, 15/12)
                    if s["rung"] and s.get("fait", True) and s["rung"] not in q["echelons"]:
                        q["echelons"].append(s["rung"])
                    for k in s.get("marks") or []:
                        if qid not in self.s["marque_pages"][k]["servi"]:
                            self.s["marque_pages"][k]["servi"].append(qid)
                    c = self.s["indices"].get(fold(s["label"]))
                    if c:
                        c["cherche"][qid] = self.s["tour"]
                if s["kind"] in ("forms", "near", "work", "index"):
                    # a search in one book is not a search of the oracle: « nothing » there says nothing of the others
                    # (reporter_tentatives.py takes the oracle's searches to the register, not these)
                    tool = {"index": "book-index", "work": "book-text"}.get(s["kind"], "oracle.search")
                    attempts.append({"tool": tool, "q": s.get("query") or " | ".join(s["forms"][:6]),
                                     "result": ", ".join(sorted({p.work for p in ps})) or "nothing", "question": qid, "tour": self.s["tour"],
                                     "comment": s.get("comment") or ""})
            got.sort(key=lambda p: self.book_rank(p.work))
            found[qid] = got[:PER_QUESTION_PASSAGES]
            if not self.dry:
                q["sans_neuf"] = 0 if found[qid] else q["sans_neuf"] + 1
        if attempts and not self.dry:
            d = os.path.join(self.work_dir, "work", self.lot)
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "attempts.jsonl"), "a", encoding="utf-8") as f:
                for a in attempts:
                    f.write(json.dumps(a, ensure_ascii=False) + "\n")
        return found

    # -- 3. reading

    def read(self, found):
        """The reader reads the passages in batches, every open question of the lot in view.

        Returns:
            list[dict]: per batch: {passages: ids, reponse: what the reader gave back, _by_id: the passages}.
        """
        by_id, wanted_for = collections.OrderedDict(), collections.defaultdict(set)
        for qid, ps in found.items():
            for p in ps:
                by_id[p.id] = p
                wanted_for[p.id].add(qid)
        if not by_id:
            return []
        questions = [{"id": q["id"], "question": q["texte"], "lieu": q["lieu"], "situation": self._where(q["lieu"]), "note": q["note"][:200]}
                     for q in self.open_questions()]
        batches, cur, size = [], [], 0
        for p in by_id.values():
            if cur and (len(cur) >= BATCH_PASSAGES or size + len(p.text) > BATCH_CHARS):
                batches.append(cur)
                cur, size = [], 0
            cur.append(p)
            size += len(p.text)
        if cur:
            batches.append(cur)
        out = []
        for batch in batches:
            shown = [{"passage": p.id, "oeuvre": self.oracle.work_label(p.work), "type": norm_kind(self.oracle.work_info(p.work)["kind"]),
                      "ou": p.where(), "ocr": p.ocr, "texte": p.text} for p in batch]
            prompt = READER.format(year=self.year, mode=self.mode, cadre=json.dumps(self.cadre, ensure_ascii=False)) + json.dumps(
                {"questions": questions, "passages": shown}, ensure_ascii=False, indent=1)
            data = self.ask(prompt, self.model, expect="object")
            for p in batch:
                for qid in wanted_for[p.id]:
                    lus = self.s["lus"].setdefault(qid, [])
                    if p.id not in lus:
                        lus.append(p.id)
            out.append({"passages": [p.id for p in batch], "reponse": data, "_by_id": {p.id: p for p in batch},
                        "_wanted_for": {p.id: set(wanted_for[p.id]) for p in batch}})
        return out

    # -- 4. quotations, judgment, names, works, leads

    def check_and_judge(self, readings):
        """Find every quotation in its passage, judge every answer that survives, file the names, works and leads.

        Returns:
            list[str]: the answers accepted this round.
        """
        candidates = []
        for r in readings:
            data, by_id = r["reponse"] or {}, r["_by_id"]
            self._annotate(data.get("notes") or [], by_id, r.get("_wanted_for") or {})
            for b in data.get("marque_pages") or []:
                p = by_id.get(as_int(b.get("passage")))
                if p and (b.get("nom") or "").strip():
                    mark = {"passage": p.id, "oeuvre": p.work, "ou": p.where(), "nom": b["nom"].strip(), "cle": fold(b["nom"]),
                            "pourquoi": str(b.get("pourquoi") or "")[:200], "tour": self.s["tour"],
                            "pose_pour": sorted((r.get("_wanted_for") or {}).get(p.id, [])), "servi": []}
                    if not any(m["passage"] == p.id and m["cle"] == mark["cle"] for m in self.s["marque_pages"]):
                        self.s["marque_pages"].append(mark)
            for a in data.get("reponses") or []:
                c = self._candidate(a, by_id)
                if c:
                    candidates.append(c)
            for n in data.get("noms") or []:
                p = by_id.get(as_int(n.get("passage")))
                q = n.get("question") if n.get("question") in self.s["questions"] else None
                self.add_clue(n.get("nom"), n.get("type") or "nom", question=q, source={
                    "de": "lecteur", "tour": self.s["tour"], "passage": p.id if p else None, "oeuvre": p.work if p else None,
                    "ou": p.where() if p else None, "pourquoi": str(n.get("pourquoi") or "")[:200]})
                if q and p:
                    self._reread_around(q, p)
            for v in data.get("variantes") or []:
                if not v.get("variante") or not v.get("de"):
                    continue
                base = self.s["indices"].get(fold(v["de"])) or self.add_clue(v["de"], "nom")
                if base and v["variante"] not in base["variantes"] and fold(v["variante"]) != fold(v["de"]):
                    base["variantes"].append(v["variante"])
                    base["cherche"] = {}  # a new spelling: every question it serves searches it again
                for q in self.s["questions"].values():
                    if q["etat"] == "ouverte" and fold(q["sujet"]) == fold(v["de"]):
                        q["termes"].pop(q["sujet"], None)  # the subject is searched again, under its new spelling
            for w in data.get("oeuvres") or []:
                self._cited_work(w, by_id)
            for lead in data.get("pistes") or []:
                q = lead.get("question") if lead.get("question") in self.s["questions"] else None
                for term in (lead.get("termes") or [])[:4]:
                    self.add_clue(term, "piste", question=q, source={"de": "lecteur", "tour": self.s["tour"], "pourquoi": str(lead.get("pourquoi") or "")[:200]})
        return self._judge(candidates)

    def _annotate(self, notes, by_id, wanted_for):
        """Keep the reader's margin note on every passage it read; a passage left without one gets a note saying so.

        A passage the reader calls useless is marked read for every open question of the same places, so it never comes
        back for them (a homonym, another date): a person does not reread a page they crossed out.
        """
        said = {}
        for n in notes:
            pid = as_int(n.get("passage"))
            if pid in by_id:
                said[pid] = n
        for pid, p in by_id.items():
            n = said.get(pid) or {"utile": None, "note": "le lecteur n'a rien noté sur ce passage"}
            useful = n.get("utile")
            entry = {"tour": self.s["tour"], "questions": sorted(wanted_for.get(pid, [])), "utile": useful,
                     "note": str(n.get("note") or "")[:300], "oeuvre": p.work, "ou": p.where()}
            self.s["annotations"].setdefault(str(pid), []).append(entry)
            if useful is False:
                places = {self.s["questions"][q]["lieu"] for q in wanted_for.get(pid, []) if q in self.s["questions"]}
                for q in self.open_questions():
                    if q["lieu"] in places:
                        lus = self.s["lus"].setdefault(q["id"], [])
                        if pid not in lus:
                            lus.append(pid)

    def _reread_around(self, qid, passage):
        q = self.s["questions"].get(qid)
        if not q or passage.id < 0:
            return
        for nb in self.oracle.neighbours(passage):
            if nb.id not in self.s["lus"].get(qid, []) and nb.id not in q["relire"]:
                q["relire"].append(nb.id)

    def _reject(self, q, reason, p=None, quote=None):
        self.s["rejets"].append({"tour": self.s["tour"], "question": q, "passage": p.id if p else None,
                                 "oeuvre": p.work if p else None, "raison": reason, "citation": (quote or "")[:300]})

    def _candidate(self, a, by_id):
        """An answer as a candidate witness, or None (said in the rejects) when its quotation is not in its passage."""
        q = self.s["questions"].get(a.get("question"))
        p = by_id.get(as_int(a.get("passage")))
        if not q or not p:
            self._reject(a.get("question"), "réponse sans question ou sans passage connu", p)
            return None
        quote = find_quote(p.text, a.get("citation") or "")
        if not quote and p.id > 0:
            # a sentence may run on into the next passage, as onto the next page: read on
            nxt = self.oracle.get(p.id + 1)
            if nxt and nxt.work == p.work:
                quote = find_quote(p.text + "\n" + nxt.text, a.get("citation") or "")
        if not quote:
            self._reject(q["id"], "citation introuvable mot pour mot dans le passage", p, a.get("citation"))
            return None
        # The kind of the work is kept as information, never a refusal (the dev, 2026-12-21: no rule blocks a research).
        kind = norm_kind(self.oracle.work_info(p.work)["kind"])
        statut = a.get("statut") if a.get("statut") in ("souverain", "independant", "vassal", "inconnu") else "inconnu"
        # The territory the place or the territory asked is under (REPO-782): kept as « titre », the key the state has
        # always had; the person is a bonus (« sujet »). A territory question names its own territory when the reader
        # leaves it empty: the subject asked is that territory.
        fields = {k: as_str(a.get(k)) for k in ("territoire", "sujet", "au_dessus")}
        bad = sorted(k for k, v in fields.items() if v is None)
        if bad:
            self.journal("Réponse mal formée du lecteur (%s n'est pas un texte) pour %s : lue sans ces champs." % (", ".join(bad), q["id"]))
            fields = {k: v or "" for k, v in fields.items()}
        territory = fields["territoire"]
        if not territory and q["type"] in ("lien", "second_temoin", "dates"):
            territory = q["sujet"]
        return {"question": q["id"], "passage": p.id, "work": p.work, "file": self.oracle.text_file(p.work), "where": p.where(),
                "kind": kind, "oeuvre": self.oracle.work_label(p.work), "citation": quote, "sujet": fields["sujet"],
                "sujet_qid": a.get("sujet_qid"), "titre": territory, "au_dessus": fields["au_dessus"],
                # a nature the reader does not give is read « de fait », the bond the hunt always asked, and marked so
                # (the dev, 2026-12-22, review ARCH-002): the junction works, the doubt stays visible
                "nature": "homage" if a.get("nature") == "hommage" else "effective",
                "nature_dite": a.get("nature") in ("de_fait", "hommage"),
                "debut": as_int(a.get("debut")), "fin": as_int(a.get("fin")),
                "sujet_cadre": a.get("sujet_cadre_qid") if a.get("sujet_cadre_qid") in self.cadre else None,
                "au_dessus_cadre": a.get("au_dessus_cadre_qid") if a.get("au_dessus_cadre_qid") in self.cadre else None,
                "statut": statut, "existe": a.get("existe"), "date_lue": a.get("date_lue"), "_p": p}

    def claim_of(self, q, c):
        """The claim an answer makes, in one sentence, as the judge reads it: territories only (the place exists, it
        depends on a territory, or on no one); the holder and the nature of the bond are the judge's bonus, never in it.

        Returns:
            tuple[str, str]: (claim type for juge_sens: existence | detenteur | lien, the sentence).
        """
        y = self.year
        if q["type"] == "existence":
            if c.get("existe") is False:
                return "existence", "En %d, %s n'existe pas encore." % (y, q["lieu"])
            return "existence", "%s existe en %d (ou avant, sans disparition connue)." % (q["lieu"], y)
        if q["type"] == "detenteur":
            return "detenteur", "En %d, %s dépend de %s." % (y, q["lieu"], c["titre"] or c["sujet"])
        # « confirmation »: a question only hunts started before 2026-12-21 hold (none is opened since); kept to resume them.
        if q["type"] in ("territoire", "confirmation"):
            return "detenteur", "En %d, %s dépend de %s." % (y, q["lieu"], c["sujet"])
        if q["type"] == "dates":
            above = q.get("dessus") or "personne"
            if c.get("debut") is None:
                return "lien", "En %d, %s dépend de %s." % (y, q["sujet"], above)
            return "lien", "Depuis %d, %s dépend de %s%s." % (c["debut"], q["sujet"], above,
                                                              ", jusqu'en %d" % c["fin"] if c.get("fin") is not None else "")
        if q["type"] in ("lien", "second_temoin"):
            if c["statut"] in ("souverain", "independant") or not c["au_dessus"]:
                return "lien", "En %d, %s ne dépend de personne (souverain ou indépendant)." % (y, q["sujet"])
            return "lien", "En %d, %s dépend de %s." % (y, q["sujet"], c["au_dessus"])
        return "detenteur", "En %d, %s dépend de %s la plus longue partie de l'année." % (y, q["sujet"], c["titre"] or c["sujet"])

    def _judge(self, candidates):
        """Judge the candidates claim by claim (juge_sens.py) and keep the ones its rules let through."""
        if not candidates:
            return []
        items = []
        for i, c in enumerate(candidates):
            q = self.s["questions"][c["question"]]
            ctype, claim = self.claim_of(q, c)
            subject = q.get("sujet") or q["lieu"]
            items.append({"id": "C%d" % i, "type": ctype, "affirmation": claim, "sujet": subject, "citation": c["citation"], "oeuvre": c["oeuvre"],
                          "kind": c["kind"], "ou": c["where"], "fragile": False, "lieu": q["lieu"],
                          "drapeaux": juge_sens.flags_for(c["citation"], c["oeuvre"], c["kind"], c["where"], self.year, subject)})
            if q["type"] in ("detenteur", "territoire", "conflit") and c["statut"] in ("souverain", "independant"):
                items.append({"id": "S%d" % i, "type": "lien", "sujet": c["sujet"], "affirmation": "En %d, %s ne dépend de personne (souverain ou indépendant)." % (self.year, c["titre"] or c["sujet"]),
                              "citation": c["citation"], "oeuvre": c["oeuvre"], "kind": c["kind"], "ou": c["where"], "drapeaux": [], "fragile": False, "lieu": q["lieu"]})
            if c["au_dessus"] and q["type"] in ("detenteur", "territoire", "conflit"):
                items.append({"id": "U%d" % i, "type": "lien", "sujet": c["titre"] or c["sujet"], "affirmation": "En %d, %s dépend de %s." % (self.year, c["titre"] or c["sujet"], c["au_dessus"]),
                              "citation": c["citation"], "oeuvre": c["oeuvre"], "kind": c["kind"], "ou": c["where"], "drapeaux": [], "fragile": False, "lieu": q["lieu"]})
        verdicts = self.ask_judge(items)
        by_id = {v.get("id"): v for v in verdicts}
        asked = {it["id"] for it in items}

        def up_asked(i):
            return ("U%d" % i) in asked

        accepted = []
        for i, c in enumerate(candidates):
            item = next(it for it in items if it["id"] == "C%d" % i)
            v = by_id.get(item["id"])
            errors, warnings = juge_sens.decide([item], {item["id"]: v} if v else {}, self.year)
            q = self.s["questions"][c["question"]]
            sov, up = by_id.get("S%d" % i), by_id.get("U%d" % i)
            # The judge's word is a remark kept on the answer (the dev, 2026-12-21: no refusal): what it doubts is noted,
            # what the reader read is kept as read, and the page around is read again when it doubts the date or the subject.
            remarks = ["%s : %s" % (e["check"], e["detail"][:200]) for e in errors] or ([] if v else ["pas de verdict du juge"])
            if c["statut"] in ("souverain", "independant") and not self._supports(sov):
                remarks.append("le juge ne lit pas d'indépendance dans la citation")
            if up_asked(i) and not self._supports(up):
                remarks.append("le juge ne lit pas le lien au-dessus dans la citation")
            if any(e["check"] in ("date_mismatch", "subject_not_named") for e in errors):
                self._reread_around(q["id"], c["_p"])
            rid = self.next_id("R")
            c.pop("_p", None)
            c.update({"id": rid, "affirmation": item["affirmation"], "verdict": v, "avertissements": [w["check"] for w in warnings],
                      "remarques_du_juge": remarks, "partiel": bool(errors), "tour": self.s["tour"]})
            self.s["reponses"][rid] = c
            (q["partiels"] if errors else q["reponses"]).append(rid)
            if c["statut"] in ("souverain", "independant"):
                self.s["souverains"].setdefault(fold(c["titre"] or c["sujet"] if q["type"] != "lien" else q["sujet"]), []).append(rid)
            accepted.append(rid)
            self._contradiction(q, c)
        return accepted

    def _agree(self, a, b, key):
        """Whether two readings say the same thing of a place or a territory. They are held against each other by their
        TERRITORIES alone (the dev, 2026-12-22: « c'est basé sur les territoires » ; « une personne compte, mais elle
        renforce, c'est tout »): two persons never make a contradiction, and the same person strengthens.

        Args:
            a (dict): a reading.
            b (dict): the other.
            key (str): « titre », the territory the place is under; « au_dessus », the one above a territory.

        Returns:
            bool: True when the territories are the same, when one of them is not named, when one stands above the other
            in the chain (Toulouse under its seneschalcy, under the kingdom of France), or when one person holds both.
        """
        frame = "sujet_cadre" if key == "titre" else "au_dessus_cadre"
        # before 800 a reader may give the kingdom or the people as the holder alone: there it is the territory
        x, y = ((r.get(key) or (r.get("sujet") if self.mode == "territoire" and key == "titre" else "") or "").strip() for r in (a, b))
        if not x or not y or same_name(x, y):
            return True
        if key == "titre" and self.mode != "territoire" and same_name(a.get("sujet"), b.get("sujet")):
            return True
        qa, qb = a.get(frame) or self._cadre_qid(x), b.get(frame) or self._cadre_qid(y)
        if qa and qa == qb:
            return True
        return self._stands_above(x, y, a) or self._stands_above(y, x, b)

    def _stands_above(self, low, high, reading):
        """Whether the territory `high` is above `low`: said by the reading of `low`, or by a chain already established
        in the list of the territories already researched for the year."""
        if same_name(reading.get("au_dessus"), high):
            return True
        if self.dry or self.mode == "territoire":
            return False
        return any(same_name(t, high) for path in releve.chemins(self.releve(), low, self.year) for t in path["territories"][1:])

    @staticmethod
    def _of_another_time(a):
        """Whether the judge read in the quotation a date that is not the year's: such a reading contradicts nothing."""
        return any(r.startswith("date_mismatch") for r in a.get("remarques_du_juge") or [])

    def _contradiction(self, q, a):
        """A new reading that contradicts one already kept, for the same place or the same territory: written on the
        place's card at once, and asked, as a person goes back to an earlier highlight. Only two territories read for the
        year contradict each other (`_agree`); a reading of another time, or another person, does not."""
        holder_types = ("detenteur", "territoire", "confirmation", "conflit")
        if q["type"] not in holder_types + ("lien", "second_temoin") or self._of_another_time(a):
            return
        key = "titre" if q["type"] in holder_types else "au_dessus"
        related = [q]
        if q["type"] in holder_types:
            related += [x for x in self.s["questions"].values() if x["id"] != q["id"] and x["lieu"] == q["lieu"] and x["type"] in holder_types]
        for x in related:
            for rid in x["reponses"] + x["partiels"]:
                b = self.s["reponses"].get(rid)
                if not b or b.get("id") == a.get("id") or self._of_another_time(b) or self._agree(a, b, key):
                    continue
                pair = sorted([b["id"], a["id"]])
                if any(sorted(c["reponses"]) == pair for c in self.s["contradictions"]):
                    return
                said = [r.get(key) or r.get("sujet") for r in (b, a)]
                self.s["contradictions"].append({
                    "tour": self.s["tour"], "lieu": q["lieu"], "sujet": q["sujet"], "question": q["id"], "reponses": pair,
                    "lectures": ["%s (%s, %s, lu %s)" % (t, r.get("oeuvre", "")[:60], r.get("where"), r.get("date_lue")) for t, r in zip(said, (b, a))]})
                if q["type"] != "conflit" and x["type"] != "conflit":
                    subject = q["lieu"] if q["type"] in holder_types else q["sujet"]
                    self.add_question("conflit", subject, place=self._place(q), note="deux lectures s'opposent : « %s » (%s, %s) et « %s » (%s, %s)" % (
                        said[0], b.get("oeuvre", "")[:50], b.get("date_lue"), said[1], a.get("oeuvre", "")[:50], a.get("date_lue")),
                        terms=said)
                return

    @staticmethod
    def _supports(v):
        # the territory's support alone: the nature of the bond is a bonus, never asked (the dev, 2026-12-21)
        return bool(v) and v.get("soutien") == "oui" and not v.get("hypothetique")

    def _cited_work(self, w, by_id):
        """A work a note or a bibliography cites: looked for on the disk (read next round), else queued for the historian."""
        title, author = (w.get("titre") or "").strip(), (w.get("auteur") or "").strip()
        if not title and not author:
            return
        key = fold(author + " " + title)[:120]
        o = self.s["oeuvres"].get(key)
        q = w.get("question") if w.get("question") in self.s["questions"] else None
        p = by_id.get(as_int(w.get("passage")))
        if not o:
            folders = self.oracle.find_work(author, title, w.get("annee"))
            o = {"auteur": author, "titre": title, "annee": w.get("annee"), "dossiers": folders[:3], "de": [], "pour": [],
                 "etat": "sur le disque" if folders else "à chercher"}
            self.s["oeuvres"][key] = o
            if not folders and not self.dry:
                line = {"lot": self.lot, "work": ", ".join(x for x in (author, title, str(w.get("annee") or "")) if x),
                        "why": str(w.get("pourquoi") or "")[:300], "where": "à chercher (archive.org, Gallica, BnF, JSTOR)",
                        "from": "chasse %s, tour %d, cité dans %s %s" % (self.lot, self.s["tour"], p.work if p else "?", p.where() if p else "")}
                with open(os.path.join(self.work_dir, "a-lire.jsonl"), "a", encoding="utf-8") as f:
                    f.write(json.dumps(line, ensure_ascii=False) + "\n")
        if q and q not in o["pour"]:
            o["pour"].append(q)
        src = {"tour": self.s["tour"], "passage": p.id if p else None, "oeuvre": p.work if p else None, "pourquoi": str(w.get("pourquoi") or "")[:200]}
        if src not in o["de"]:
            o["de"].append(src)

    # -- 5. closing questions, climbing chains

    def climb(self):
        """Close the questions their answers settle; open the question above every holder not yet at the frame."""
        for q in list(self.s["questions"].values()):
            if q["etat"] != "ouverte":
                continue
            full = [self.s["reponses"][r] for r in q["reponses"]]
            part = [self.s["reponses"][r] for r in q["partiels"]]
            if not full and not part:
                continue
            if q["type"] == "dates":
                self._settle_dates(q, full + part)
                continue
            if self._only_clues(q):
                self._keep_open(q)
                continue
            q["etat"] = "resolue"
            q["fragile"] = not full  # information: the question closed on partial readings only
            if q["type"] == "confirmation":
                parent = self.s["questions"].get(q["parent"])
                if parent:
                    for r in q["reponses"] + q["partiels"]:
                        if r not in parent["reponses"] + parent["partiels"]:
                            (parent["reponses"] if r in q["reponses"] else parent["partiels"]).append(r)
                continue
            if q["type"] != "existence":
                a = self._answers(q)[0]
                self._next_rung(q, a)
                if q["etat"] == "resolue":
                    self._record(q, a)
                    if q["type"] in ("lien", "second_temoin") and all(x.get("debut") is None for x in full + part):
                        self._ask_dates(q, a)

    def _ask_dates(self, q, a):
        """Open the question of the dates of an element its answers did not date: a work must give its start, its end
        when it is said (the dev, 2026-12-22). One question a territory; the element itself is already in the list of
        the territories already researched for the year, its start filled when a work gives it (releve.ajoute)."""
        above = a["au_dessus"] or ("personne" if a["statut"] in ("souverain", "independant") else "")
        if not above:
            return
        if self._dates_from_wikidata(q, a, above):
            return
        qid = self.add_question("dates", q["sujet"], parent=q["id"], level=q["niveau"])
        if qid:
            d = self.s["questions"][qid]
            d["dessus"], d["lien"] = above, q["id"]
            d["texte"] = ("Depuis quelle année %s est-il %s, et jusqu'à quand ? Une année de début ; une de fin si elle est dite." % (
                q["sujet"], "souverain" if above == "personne" else "sous l'autorité de %s" % above))

    def _dates_from_wikidata(self, q, a, above):
        """The first pass (the dev, 2026-12-22): what Wikidata dates of the territory — its existence, and its element
        under the suzerain — entered as the element's dates; True when it gave the element's start.

        Returns:
            bool: True when no question of dates is needed any more.
        """
        if self.dry or self.mode == "territoire":
            return False
        found = self.dates_fn(q["sujet"], None if above == "personne" else above,
                              territory_qid=self._checked_qid(q.get("sujet_qid"), q["sujet"]),
                              suzerain_qid=a.get("au_dessus_cadre"))
        if found.get("qid") and any(y is not None for y in found["exists"]):
            with releve.verrou(self.archive, self.year) as rel:
                releve.existe(rel, q["sujet"], found["exists"][0], found["exists"][1], qid=found["qid"])
            self.journal("Wikidata : %s (%s) existe de %s à %s." % (q["sujet"], found["qid"], found["exists"][0], found["exists"][1]))
        element, w = found.get("element"), found.get("witness")
        if not element or not w:
            self.journal("Wikidata ne date pas %s sous %s : la question de ses dates est posée aux ouvrages." % (q["sujet"], above))
            return False
        dated = dict(a, debut=element["start"], fin=element["end"], citation=w["quote"], oeuvre=w["work"], kind=w["kind"],
                     where=w["where"], file=w["file"], wikidata=w["wikidata"])
        self._record(q, dated)
        self.journal("Wikidata date %s sous %s : depuis %d%s (%s)." % (
            q["sujet"], above, element["start"], ", jusqu'en %d" % element["end"] if element["end"] is not None else "", w["where"]))
        return True

    def _settle_dates(self, q, answers):
        """Close a question of dates on the first answer that gives a start, written as the element's start (and its
        end) in the list of the territories already researched for the year; an answer without one leaves it open."""
        dated = [x for x in answers if x.get("debut") is not None]
        if not dated:
            q["note"] = (q["note"] + " ; une réponse ne date pas le lien : la question reste ouverte").strip(" ;") \
                if "ne date pas le lien" not in q["note"] else q["note"]
            return
        q["etat"] = "resolue"
        link = self.s["questions"].get(q.get("lien") or "")
        base = self.s["reponses"].get(((link or {}).get("reponses") or (link or {}).get("partiels") or [None])[0]) if link else None
        a = dict(base or dated[0])
        for key in ("debut", "fin", "citation", "work", "file", "where", "kind", "oeuvre", "passage"):
            if key in dated[0]:
                a[key] = dated[0][key]
        self._record(link or q, a)

    def _next_rung(self, q, a):
        """From an accepted answer: the chain's top (a territory of the frame), the junction with a territory the year's
        list of the territories already researched for the year already has (REPO-782), or the question above it. The climb goes from territory to territory: its key is
        the territory the answer names, never the person (a bonus)."""
        place = self._place(q)
        if q["type"] in ("lien", "second_temoin"):
            lord = q["sujet"]
        elif self.mode == "territoire":
            lord = a["titre"] or a["sujet"]  # before 800 the holder is a kingdom or a people: a territory already
        else:
            lord = a["titre"]
            if not lord:
                # a person without a territory builds no chain (the dev, 2026-12-22): the question stays open, the answer kept
                q["etat"] = "ouverte"
                q["note"] = (q["note"] + " ; une réponse nomme %s sans territoire : sous l'autorité de quel territoire ?" % (
                    a["sujet"] or "quelqu'un")).strip(" ;")
                return
        if a["au_dessus"]:
            top = a["au_dessus_cadre"] or self._cadre_qid(a["au_dessus"])
            if top:
                a["sommet"] = top
                return
            if self._junction(a["au_dessus"], q, a, place, q["niveau"] + 1):
                return
            if q["niveau"] + 1 >= MAX_LEVEL:
                q["note"] = (q["note"] + " ; chaîne de plus de %d étages : arrêtée, à lire par l'historien" % MAX_LEVEL).strip(" ;")
                return
            self.add_question("lien", a["au_dessus"], place=place, parent=q["id"], level=q["niveau"] + 1)
            return
        top = a["sujet_cadre"] if q["type"] != "lien" else None
        top = top or self._cadre_qid(lord) or (self._cadre_qid(a["sujet"]) if q["type"] != "lien" else None)
        if top:
            a["sommet"] = top
            return
        if a["statut"] in ("souverain", "independant"):
            # a top the frame does not list: kept as read, marked (the dev, 2026-12-21: no second work asked)
            a["sommet"], a["hors_cadre"] = "hors-cadre:" + lord, True
            return
        if q["niveau"] + 1 >= MAX_LEVEL:
            q["note"] = (q["note"] + " ; chaîne de plus de %d étages : arrêtée, à lire par l'historien" % MAX_LEVEL).strip(" ;")
            return
        if q["type"] in ("lien", "second_temoin") and fold(lord) == fold(q["sujet"]):
            # the answer says nothing above the subject it was asked about: the question stays open, its answer kept
            q["etat"] = "ouverte"
            q["note"] = (q["note"] + " ; une réponse ne nomme aucun territoire au-dessus : la question reste ouverte").strip(" ;")
            return
        if self._junction(lord, q, a, place, q["niveau"] + 1):
            return
        self.add_question("lien", lord, place=place, parent=q["id"], level=q["niveau"] + 1)

    # -- the list of the territories already researched for the year (REPO-782): the junction, and what a hunt writes in it

    def releve(self):
        """The list of the territories already researched for the year as it stands now (a snapshot; what another lot writes after is read at the next rung).

        Returns:
            dict: the list of the territories already researched for the year (releve.py).
        """
        return releve.lire(self.archive, self.year)

    def _junction(self, name, q, a, place, level):
        """Stop the climb at a territory the list of the territories already researched for the year already has in force — the junction: its chain is taken up,
        never researched again; when the list's chain stops short of a top, the climb goes on from where it stops.

        Args:
            name (str): the territory the climb would ask about next.
            q (dict): the question whose answer names it.
            a (dict): that answer; it gets « jonction » (the territory, its path in the list of the territories already researched for the year) and, when the path
                reaches a top, « sommet ».
            place (dict): the place the climb is for.
            level (int): the level the next question would have.

        Returns:
            bool: True when the junction is taken (the caller opens no question), False when the list of the territories already researched for the year does not have it.
        """
        rel = self.releve()
        if not releve.etabli(rel, name, self.year):
            return False
        paths = releve.chemins(rel, name, self.year)
        path = paths[0]
        last = path["territories"][-1]
        a["jonction"] = {"territoire": name, "chemin": path, "lectures": len(paths)}
        if len(paths) > 1:
            # a divided history: the first reading is followed, the others said — on the question, in the journal, and on
            # the links the report carries (« lectures »); chasse_zone.py asks which held the longer part of the year
            others = ["%s — %s" % (" → ".join(x["territories"]), x["end"]) for x in paths[1:]]
            a["jonction"]["autres"] = others
            q["note"] = (q["note"] + " ; la liste des territoires déjà recherchés pour l'année a %d lectures au-dessus de %s : la première suivie, les autres : %s" % (
                len(paths), name, " ; ".join(others))).strip(" ;")
            self.journal("Jonction divisée : %d lectures au-dessus de « %s » dans la liste des territoires déjà recherchés pour %d ; suivie : %s ; les autres : %s." % (
                len(paths), name, self.year, " → ".join(path["territories"]), " ; ".join(others)))
        self.s.setdefault("jonctions", []).append({"tour": self.s["tour"], "question": q["id"], "lieu": q["lieu"], "territoire": name,
                                                   "crans": len(path["territories"]), "fin": path["end"]})
        self.journal("Jonction : %s rejoint dans la liste des territoires déjà recherchés pour %d « %s » (%s) : %d cran(s) repris, rien recherché deux fois." % (
            q["lieu"], self.year, name, " → ".join(path["territories"]) + " — " + path["end"], len(path["territories"])))
        top = self._cadre_qid(last)
        if path["end"] == "sovereign":
            a["sommet"] = top or "hors-cadre:" + last
            a["hors_cadre"] = not top
        elif top:
            a["sommet"] = top
        elif path["end"] == "loop":
            q["note"] = (q["note"] + " ; la liste des territoires déjà recherchés pour l'année tourne en rond au-dessus de %s : à lire par l'historien" % name).strip(" ;")
        elif level + len(path["territories"]) - 1 < MAX_LEVEL:
            self.add_question("lien", last, place=place, parent=q["id"], level=level + len(path["territories"]) - 1)
        else:
            q["note"] = (q["note"] + " ; chaîne de plus de %d étages : arrêtée, à lire par l'historien" % MAX_LEVEL).strip(" ;")
        return True

    def _record(self, q, a):
        """Write in the list of the territories already researched for the year the « sous l'autorité de » element an answer reads (REPO-782), for the next lots' junctions:
        the territory under its suzerain territory, or sovereign; nothing for an answer that reads neither.

        Args:
            q (dict): the question, resolved.
            a (dict): its first answer — the one the chain follows.

        Returns:
            bool: True when a period was written.
        """
        if self.dry or self.mode == "territoire":
            return False
        territory = q["sujet"] if q["type"] in ("lien", "second_temoin", "dates") else a["titre"]
        if not territory:
            return False
        if a["statut"] in ("souverain", "independant") and not a["au_dessus"]:
            answers, suzerain = "sovereign", None
        elif a["au_dessus"]:
            answers, suzerain = "suzerain", a["au_dessus"]
            if a["statut"] in ("souverain", "independant"):
                self.journal("Liste des territoires déjà recherchés pour %d : %s dit %s et sous %s à la fois ; écrit sous %s (le territoire nommé)." % (
                    self.year, territory, a["statut"], suzerain, suzerain))
        else:
            self.journal("Liste des territoires déjà recherchés pour %d : rien écrit pour %s (%s) : la lecture ne nomme ni suzerain ni souveraineté." % (
                self.year, territory, q["id"]))
            return False
        persons = [{"name": a["sujet"], "qid": None, "from": None}] if a["sujet"] and fold(a["sujet"]) != fold(territory) else []
        said = a.get("nature_dite", True)
        period = releve.periode(answers, a.get("nature") or "effective", a.get("debut"), end=a.get("fin"), suzerain=suzerain,
                                persons=persons, witnesses=[self._witness(a)], read_at=self.year, lot=self.lot, zone=self.zone,
                                nature_said=said)
        if not said:
            self.journal("Liste des territoires déjà recherchés pour %d : %s, nature du lien non dite par la lecture : écrite « de fait », marquée « nature non dite »." % (
                self.year, territory))
        with releve.verrou(self.archive, self.year) as rel:
            new = releve.ajoute(rel, territory, period)
        self.journal("Liste des territoires déjà recherchés pour %d : %s %s %s%s." % (
            self.year, territory, "sous" if suzerain else "souverain", suzerain or "", "" if new else " (lecture déjà dans la liste des territoires déjà recherchés pour l'année, témoin ajouté)"))
        return True

    def _cadre_qid(self, name):
        """The QID of the frame's territory this name is (its name or one of its Wikidata labels), or None."""
        if not name:
            return None
        for qid, pname in self.cadre.items():
            if same_name(name, pname) or any(same_name(name, lab) for lab in self.oracle.labels(qid)[:40]):
                return qid
        return None

    def _place(self, q):
        for p in self.lot_data["places"]:
            if p.get("name") == q["lieu"]:
                return p
        return {"name": q["lieu"], "qid": q.get("lieu_qid"), "expectedMacroQid": q["attendu"].get("qid"), "expectedMacroTerritory": q["attendu"].get("nom")}

    def exhaust(self):
        """A question that found nothing new two rounds running, with the five rungs climbed, is « inconnu » — an answer, said with its rungs."""
        for q in self.open_questions():
            if q["sans_neuf"] >= 2 and LADDER_DONE.issubset(set(q["echelons"])):
                q["etat"] = "epuisee"
                books = [o for o in self.s["oeuvres"].values() if q["id"] in o["pour"] and o["etat"] == "à chercher"]
                if books and "porte_fermee" not in q["echelons"]:
                    q["echelons"].append("porte_fermee")
                q["note"] = (q["note"] + " ; échelle montée (%s) ; ouvrages à ouvrir : %s" % (
                    ", ".join(q["echelons"]), "; ".join(o["titre"] for o in books) or "aucun")).strip(" ;")

    # -- 6. the report, its audit, its judgment

    def _answers(self, q):
        """A question's answers, the best first: the one that names a territory (or, for a territory, what is above it),
        read for the year by the judge, supported whole, the nearest territory before the kingdom at the top (Toulouse:
        its seneschalcy, not « royaume de France »), then the closest to the year. The first one is the one the chain
        follows: Nîmes had 29 answers naming its seneschalcy behind one that named the king alone, and stayed open ten
        rounds (2026-12-22)."""
        partial = set(q["partiels"])
        return sorted((self.s["reponses"][r] for r in q["reponses"] + q["partiels"]),
                      key=lambda a: (not self._says_above(q, a), self._is_clue(a), self._of_another_time(a), a.get("id") in partial,
                                     self._names_the_top(q, a), self._years_away(a)))

    def _says_above(self, q, a):
        """Whether an answer gives what its question asks: the territory of a place, or what is above a territory."""
        if q["type"] in ("detenteur", "territoire", "conflit", "confirmation"):
            return bool(a.get("titre") or (self.mode == "territoire" and a.get("sujet")))
        if q["type"] in ("lien", "second_temoin"):
            return bool(a.get("au_dessus")) or a.get("statut") in ("souverain", "independant")
        return True

    def _names_the_top(self, q, a):
        """Whether an answer on a place names a territory of the frame at once, jumping over the territories between."""
        return q["type"] in ("detenteur", "conflit") and self.mode != "territoire" and bool(self._cadre_qid(a.get("titre")))

    def _where(self, name):
        """Where a place of the lot stands, for the reader to tell it from its homonyms (Tournay in Bigorre, never
        Tournai in Flanders): its position and its two nearest neighbours of the lot; "" when the lot gives none."""
        placed = {p["name"]: p for p in self.lot_data["places"] if p.get("name") and p.get("lon") is not None and p.get("lat") is not None}
        here = placed.get(name)
        if not here:
            return ""
        near = sorted((n for n in placed if n != name), key=lambda n: math.hypot(
            (placed[n]["lon"] - here["lon"]) * math.cos(math.radians(here["lat"])), placed[n]["lat"] - here["lat"]))[:2]
        return "latitude %.2f, longitude %.2f%s" % (here["lat"], here["lon"], (" ; près de %s" % " et de ".join(near)) if near else "")

    def _is_clue(self, a):
        """Whether a reading is a clue and no proof: dated more than PROOF_YEARS from the year (the dev, 2026-12-22:
        Lyon stood under the Empire on a sentence of before 1312). An undated reading is not refused here, and before
        feudalism (mode « territoire »), where the texts are too few, nothing is."""
        if self.mode == "territoire":
            return False
        start, end = a.get("debut"), a.get("fin")
        if start is not None and end is not None and start <= self.year <= end:
            return False
        return self._years_away(a) > PROOF_YEARS

    def _only_clues(self, q):
        """Whether a question on a territory has answers, and none of them proves anything for the year."""
        if q["type"] not in ("detenteur", "territoire", "conflit", "lien", "second_temoin"):
            return False
        answers = [self.s["reponses"][r] for r in q["reponses"] + q["partiels"]]
        told = [a for a in answers if self._says_above(q, a)]
        return bool(told) and all(self._is_clue(a) for a in told)

    def _keep_open(self, q):
        """Leave a question open on its clues: nothing climbs from them, nothing enters the year's list."""
        said = "lu seulement à plus de %d ans de %d : un indice, pas une preuve" % (PROOF_YEARS, self.year)
        q["etat"] = "ouverte"
        if said not in q["note"]:
            q["note"] = (q["note"] + " ; " + said).strip(" ;")
            self.journal("%s (%s) reste ouverte : %s." % (q["id"], q["sujet"], said))

    def reopen_clues(self):
        """Open again, when a hunt is taken up, the questions an earlier one closed on clues alone.

        Returns:
            int: how many were opened again.
        """
        again = [q for q in self.s["questions"].values() if q["etat"] == "resolue" and self._only_clues(q)]
        for q in again:
            self._keep_open(q)
            q["sans_neuf"] = 0
        return len(again)

    def _years_away(self, a):
        """How far from the year an answer speaks, by the years of its « date_lue » (« 1370-1371 », « vers 1360 »); an
        undated one counts as half a century, after a dated one that is close and before one that is far."""
        years = [int(y) for y in re.findall(r"\d{3,4}", str(a.get("date_lue") or ""))]
        if not years:
            return 50
        return 0 if min(years) <= self.year <= max(years) else min(abs(y - self.year) for y in years)

    @staticmethod
    def _witness(a):
        w = {"work": a["oeuvre"], "kind": a["kind"], "where": a["where"], "quote": a["citation"], "file": a["file"]}
        if a.get("wikidata"):
            w["wikidata"] = a["wikidata"]  # a date of Wikidata's first pass: its line is the item's (saisie_periodes)
        return w

    def _link_question(self, subject):
        for q in self.s["questions"].values():
            if q["type"] in ("lien", "second_temoin") and fold(q["sujet"]) == fold(subject) and self._answers(q) and q["etat"] == "resolue":
                return q
        return None

    def chain_of(self, a, holder):
        """The chain above a holder, link by link, each with its witness, up to the frame's territory or to « unknown ».

        Args:
            a (dict): the accepted answer that names the holder (detenteur, territoire or conflit).
            holder (str): the holder's name.

        Returns:
            tuple[list[dict], str | None]: the links (the researchers' schema) and the top territory's QID.
        """
        links, visited = [], set()
        # the chain goes from territory to territory (REPO-782): its first lord is the territory the answer names, the
        # holder only when it names none (a people or a kingdom before 800, an answer of an older hunt)
        lord, cur = (a.get("titre") or holder), a
        subject = a["titre"] or a["sujet"]
        for _ in range(MAX_LEVEL + 1):
            top = cur.get("sommet")
            above = cur.get("au_dessus") or None
            w = self._witness(cur)
            if cur.get("jonction"):
                junction = cur["jonction"]["territoire"]
                if above and fold(above) == fold(junction):
                    links.append({"rank": "tenure" if not links else "suzerain", "lord": lord, "lordQid": self._checked_qid(cur.get("sujet_qid"), lord),
                                  "holdsOf": above, "holdsOfQid": None, "status": "vassal", "witness": w})
                more, top = self._junction_links(cur, bool(links))
                links += more
                if top is None and links and links[-1]["status"] == "unknown":
                    q = self._link_question(links[-1]["lord"])
                    if q and q["id"] not in visited:
                        # the climb went on above the list's chain: its answers follow
                        visited.add(q["id"])
                        links.pop()
                        lord, cur, subject = q["sujet"], self._answers(q)[0], q["sujet"]
                        continue
                return links, top
            if top and above:
                links.append({"rank": "tenure" if not links else "suzerain", "lord": lord, "lordQid": self._checked_qid(cur.get("sujet_qid"), lord),
                              "holdsOf": above, "holdsOfQid": None if str(top).startswith("hors") else top, "status": "vassal", "witness": w})
                links.append({"rank": "souverain", "lord": above, "lordQid": None if str(top).startswith("hors") else top,
                              "holdsOf": None, "holdsOfQid": None, "status": "sovereign", "witness": w})
                return links, (None if str(top).startswith("hors") else top)
            if top:
                hors = str(top).startswith("hors")
                own = self._checked_qid(cur.get("sujet_qid"), cur.get("titre") or cur.get("sujet")) if hors else top
                links.append({"rank": "souverain" if not hors else "indépendant", "lord": lord, "lordQid": own,
                              "holdsOf": None, "holdsOfQid": None, "status": "independent" if hors else "sovereign", "witness": w})
                return links, own
            nxt_subject = above or subject
            q = self._link_question(nxt_subject)
            if q and q["id"] in visited:
                q = None
            if q:
                visited.add(q["id"])
            if above:
                links.append({"rank": "tenure" if not links else "suzerain", "lord": lord, "lordQid": self._checked_qid(cur.get("sujet_qid"), lord),
                              "holdsOf": above, "holdsOfQid": None, "status": "vassal", "witness": w})
                lord = above
            if not q:
                if not above:
                    links.append({"rank": "tenure" if not links else "suzerain", "lord": lord, "lordQid": None, "holdsOf": None,
                                  "holdsOfQid": None, "status": "unknown", "witness": w})
                else:
                    links.append({"rank": "suzerain", "lord": lord, "lordQid": None, "holdsOf": None, "holdsOfQid": None, "status": "unknown", "witness": w})
                return links, None
            cur = self._answers(q)[0]
            subject = q["sujet"]
        if links:
            links[-1]["status"] = "unknown"
        return links, None

    def _junction_links(self, a, below):
        """The links of a chain taken up from the list of the territories already researched for the year at a junction (REPO-782), each with the witness the lot
        that read it kept, up to its top.

        Args:
            a (dict): the answer that met the junction (« jonction »: the territory, its path in the list of the territories already researched for the year).
            below (bool): whether links are already under the junction (its first link is then a « suzerain »).

        Returns:
            tuple[list[dict], str | None]: the links (the researchers' schema, each marked « fromReleve ») and the top's QID.
        """
        path = a["jonction"]["chemin"]
        names, periods, links = path["territories"], path["periods"], []
        for i, name in enumerate(names[:-1]):
            p = periods[i]
            links.append({"rank": "suzerain" if links or below else "tenure", "lord": name, "lordQid": None, "holdsOf": names[i + 1],
                          "holdsOfQid": self._cadre_qid(names[i + 1]), "status": "vassal", "nature": p["nature"],
                          "start": p.get("start"), "end": p.get("end"), "persons": p.get("persons") or [],
                          "witness": (p.get("witnesses") or [None])[0], "fromReleve": True,
                          "lectures": a["jonction"].get("lectures", 1)})
        last = names[-1]
        top = a.get("sommet")
        # the top's own reading (a sovereign period) when the list of the territories already researched for the year has it; the last rung's witness otherwise, as
        # chain_of does for a chain that ends without a reading above
        wit = (periods[-1].get("witnesses") or [None])[0] if len(periods) == len(names) else None
        wit = wit or (links[-1]["witness"] if links else (self._witness(a) if a.get("file") else None))
        if top and not str(top).startswith("hors"):
            links.append({"rank": "souverain", "lord": last, "lordQid": top, "holdsOf": None, "holdsOfQid": None,
                          "status": "sovereign", "witness": wit, "fromReleve": True})
            return links, top
        if top:
            links.append({"rank": "indépendant", "lord": last, "lordQid": None, "holdsOf": None, "holdsOfQid": None,
                          "status": "independent", "witness": wit, "fromReleve": True})
            return links, None
        links.append({"rank": "suzerain", "lord": last, "lordQid": None, "holdsOf": None, "holdsOfQid": None,
                      "status": "loop" if path["end"] == "loop" else "unknown", "witness": wit, "fromReleve": True})
        return links, None

    def build_report(self):
        """The report in the researchers' schema, from the accepted answers only.

        Returns:
            dict: {lot, year, methode, districts, towns, territories (REPO-764), worksFound, notFound}.
        """
        qs, districts, towns = self.s["questions"], collections.OrderedDict(), []
        for p in self.lot_data["places"]:
            name = p.get("name")
            town = {"qid": p.get("qid"), "name": name, "existedAtYear": "unknown", "existence": None, "holder": None,
                    "holderQid": None, "districtRef": None, "expectedMacroQid": p.get("expectedMacroQid"),
                    "expectedMacroTerritory": p.get("expectedMacroTerritory"), "borderConflict": False, "holderBasis": "town",
                    "fragile": False, "witnesses": [], "divergence": None, "checkedWorks": [], "chasse": {}}
            mine = [q for q in qs.values() if q["lieu"] == name]
            for q in mine:
                town["chasse"][q["id"]] = "%s : %s" % (q["type"], q["etat"])
            ex = next((q for q in mine if q["type"] == "existence" and q["etat"] == "resolue"), None)
            if ex:
                a = self._answers(ex)[0]
                town["existedAtYear"] = "not-yet" if a.get("existe") is False else "existed"
                town["existence"] = {"firstAttested": a.get("date_lue"), "witness": self._witness(a)}
                town["fragile"] = bool(ex.get("fragile"))
            elif p.get("sheet") in self.s.get("existence_en_base", []):
                town["existedAtYear"] = "existed"  # attested by a work in the base already, its line stays there
            held = [q for q in mine if q["type"] == "conflit" and q["etat"] == "resolue"] or \
                   [q for q in mine if q["type"] in ("detenteur", "territoire") and q["etat"] == "resolue"]
            if held:
                q = held[0]
                answers = self._answers(q)
                a = answers[0]
                holder = a["sujet"]
                district = a["titre"] or (holder if self.mode == "territoire" else "%s (%s)" % (name, holder))
                if district not in districts:
                    links, top = self.chain_of(a, holder)
                    districts[district] = {"district": district, "holder": holder, "holderQid": self._checked_qid(a.get("sujet_qid"), holder) or (top if self.mode == "territoire" else None),
                                           "topTerritoryQid": top, "deJureSuzerain": None, "chain": links, "fragile": bool(q.get("fragile"))}
                town.update({"holder": holder, "holderQid": districts[district]["holderQid"], "districtRef": district,
                             "fragile": town["fragile"] or bool(q.get("fragile")), "witnesses": [self._witness(x) for x in answers if not self._is_clue(x)]})
                others = sorted({x["titre"] or x["sujet"] for x in answers if not self._of_another_time(x) and not self._agree(a, x, "titre")})
                if others:
                    town["divergence"] = "autres lectures : %s" % ", ".join(others)
                top = districts[district]["topTerritoryQid"]
                if districts[district]["chain"] and districts[district]["chain"][-1]["status"] == "independent":
                    for r in self.s["souverains"].get(fold(district), []) + self.s["souverains"].get(fold(holder), []):
                        w = self._witness(self.s["reponses"][r])
                        if w not in town["witnesses"]:
                            town["witnesses"].append(w)
                if top and p.get("expectedMacroQid") and top != p["expectedMacroQid"]:
                    town["borderConflict"] = len({w["work"] for w in town["witnesses"]}) >= 2
            else:
                # read, but of another time: said in the report, never as the place's territory
                clues = [a for q in mine if self._only_clues(q) for a in self._answers(q)]
                if clues:
                    town["clues"] = [{"territory": a["titre"] or a["sujet"], "date": a.get("date_lue"), "witness": self._witness(a)} for a in clues]
            works = collections.OrderedDict()
            notes = {}
            for pid, n in self._place_notes(name):
                notes.setdefault(n["oeuvre"], n.get("note") or "")
            for q in mine:
                answered = {self.s["reponses"][r]["work"] for r in q["reponses"] + q["partiels"]}
                for pid in self.s["lus"].get(q["id"], []):
                    pp = self.oracle.get(pid) if pid > 0 else None
                    if pp:
                        why = "a répondu" if pp.work in answered else ("ne répond pas : %s" % notes[pp.work] if notes.get(pp.work) else "ne répond pas à la question")
                        works.setdefault(pp.work, "lu par la chasse pour « %s » : %s" % (q["type"], why))
            town["checkedWorks"] = [{"work": w, "why": why} for w, why in works.items()]
            towns.append(town)
        territories = self.territories_of_report()
        not_found = [{"question": q["texte"], "lieu": q["lieu"], "etat": q["etat"], "echelons": q["echelons"], "note": q["note"]}
                     for q in qs.values() if q["etat"] != "resolue"]
        return {"lot": self.lot, "year": self.year, "methode": "chasse.py, %d tours" % self.s["tour"],
                "districts": list(districts.values()), "towns": towns, "territories": territories,
                "worksFound": sorted({a["oeuvre"] for a in self.s["reponses"].values()}), "notFound": not_found}

    def territories_of_report(self):
        """The lot's territories whose link above was read (REPO-764): each with its chain up to the frame's territory,
        in the districts' schema, so the audit and the judge read it as they read a district.

        Returns:
            list[dict]: {territory, titleId, witnesses (its link's other witnesses), qid, holder, chain, topTerritoryQid, date,
            expectedMacroQid, expectedMacroTerritory, fragile}; a territory whose question is still open is left to notFound.
        """
        out = []
        for key, t in self.s.get("territoires", {}).items():
            if t.get("jonction"):
                # the chain_of of a town: the list's links, then the climb the junction opened where the list of the territories already researched for the year stops
                links, top = self.chain_of(t["jonction"], t["territory"])
                out.append({"territory": t["territory"], "titleId": t.get("titleId"), "witnesses": [],
                            "qid": self._checked_qid(t.get("qid"), t["territory"]) or t.get("qid"), "holder": t.get("holder"),
                            "chain": links, "topTerritoryQid": top, "date": None, "fromReleve": True,
                            "expectedMacroQid": t.get("expectedMacroQid"), "expectedMacroTerritory": t.get("expectedMacroTerritory"),
                            "fragile": False})
                continue
            q = next((q for q in self.s["questions"].values() if q["type"] == "lien" and fold(q["sujet"]) == key
                      and q["etat"] == "resolue" and self._answers(q)), None)
            if q is None:
                continue
            a = self._answers(q)[0]
            links, top = self.chain_of(a, t["territory"])
            # Every witness of its link above, the confirmations' and second works' too (Copilot, PR #12): the audit
            # counts the independent works, the judge reads each.
            more = [x for c in self.s["questions"].values() if c["etat"] == "resolue" and self._answers(c)
                    and (c.get("parent") == q["id"] or (c["type"] == "second_temoin" and fold(c["sujet"]) == key))
                    for x in self._answers(c)]
            witnesses = [self._witness(x) for x in self._answers(q)[1:] + more]
            out.append({"territory": t["territory"], "titleId": t.get("titleId"), "witnesses": witnesses,
                        "qid": self._checked_qid(t.get("qid"), t["territory"]) or t.get("qid"), "holder": t.get("holder"),
                        "chain": links, "topTerritoryQid": top, "date": a.get("date_lue"),
                        "expectedMacroQid": t.get("expectedMacroQid"), "expectedMacroTerritory": t.get("expectedMacroTerritory"),
                        "fragile": bool(q.get("fragile"))})
        return out

    def _checked_qid(self, qid, name):
        """A QID a model proposed, kept only when Wikidata gives it this name (never trusted on its word)."""
        if not qid or not re.fullmatch(r"Q\d+", str(qid)) or not name:
            return None
        return qid if any(same_name(name, lab) for lab in self.oracle.labels(qid)[:80]) else None

    def check_report(self):
        """Build the report, audit it, judge it whole; their errors are remarks in the journal, never a hold.

        Returns:
            list[dict]: the remarks, the audit's and the judge's errors ({'place', 'check', 'detail'}); the report is
            written whatever they are (the dev, 2026-12-21: a research always gives a result).
        """
        report = self.build_report()
        self.write_cards()
        rdir = os.path.join(self.work_dir, "reports")
        os.makedirs(rdir, exist_ok=True)
        path = os.path.join(rdir, "%s-chasse.json" % self.lot)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(report, f, ensure_ascii=False, indent=2)
        audit = audit_lot.audit_report(path)
        vpath = os.path.join(self.dir, "verdicts-rapport.json")
        with open(vpath, "w", encoding="utf-8") as f:
            json.dump({"verdicts": self._verdicts_for(report), "coherence": [],
                       "juge": "chasse.py : verdicts rendus pendant la boucle, juge %s" % self.judge_model}, f, ensure_ascii=False, indent=1)
        judged = juge_sens.judge_report(path, model=self.judge_model, verdicts_file=vpath, coherence=True,
                                        coherence_fn=self._coherence)
        errors = audit["errors"] + judged["errors"]
        self.journal("### Rapport, tour %d\n\nAudit : %s (%d erreurs). Juge : %s (%d erreurs, %d avertissements). `%s`" % (
            self.s["tour"], audit["status"], len(audit["errors"]), judged["status"], len(judged["errors"]), len(judged["warnings"]), path)
            + "".join("\n- %s : %s, %s" % (e.get("check"), e.get("place"), e.get("detail", "")[:250]) for e in errors[:40]))
        say("CHASSE %s : rapport écrit, audit %s, juge %s (%d remarques, dans journal.md)" % (self.lot, audit["status"], judged["status"], len(errors)), self.who)
        # The remarks never hold the report (the dev, 2026-12-21: « une recherche peut être incomplète mais elle doit
        # donner un résultat »): they are in the journal, for us.
        return errors

    def _verdicts_for(self, report):
        """The loop's verdicts, given back to the judge under the ids its extraction gives the report's claims; the others judged now."""
        by_quote = {}
        for a in self.s["reponses"].values():
            by_quote.setdefault(re.sub(r"\s+", " ", a["citation"]).strip(), a.get("verdict"))
        items = juge_sens.extract_claims(report, self.year)
        out, missing = [], []
        for it in items:
            v = by_quote.get(it["citation"])
            if v:
                out.append(dict(v, id=it["id"]))
            else:
                missing.append(it)
        if missing:
            out += self.ask_judge(missing)
        return out

    def _coherence(self, items, verdicts, year):
        """The coherence pass juge_sens.judge_report calls (its coherence_fn): the claims that cannot be true together.

        Args:
            items (list[dict]): the report's claims (extract_claims).
            verdicts (list[dict]): their verdicts, for the date each quotation gives.
            year (int): the year.

        Returns:
            list[dict]: conflicts {'ids', 'raison'}; none when fewer than two claims are not existences.
        """
        rows = [{"id": it["id"], "affirmation": it["affirmation"], "date_lue": next((v.get("date_lue") for v in verdicts if v.get("id") == it["id"]), None),
                 "citation": it["citation"][:400]} for it in items if it["type"] != "existence"]
        if len(rows) < 2:
            return []
        return self.ask(juge_sens.COHERENCE_HEAD.format(year=year) + json.dumps(rows, ensure_ascii=False, indent=1), self.judge_model, expect="array")

    # -- model calls

    def ask(self, prompt, model, expect="object"):
        """One call to the model and its JSON; one retry (a failed call, an unreadable answer); ModelDown after two failures."""
        last = None
        for attempt in range(2):
            started = time.time()
            juge_sens.LAST_CALL.clear()
            try:
                text = self.model_fn(prompt if attempt == 0 else prompt + "\n\nRéponds UNIQUEMENT par le JSON demandé, sans outil, sans texte autour.", model)
            except Exception as e:  # noqa: BLE001 — a failed command is retried once, then the hunt stops (ModelDown)
                self.count_cost(prompt, "", time.time() - started, failed=True)
                last = e
                continue
            self.count_cost(prompt, text, time.time() - started)
            try:
                return parse_json(text, expect)
            except ValueError as e:
                last = e
        raise ModelDown(str(last)[:300])

    def count_cost(self, prompt, answer, seconds, failed=False):
        """Count one call, by round and by role: calls, seconds, characters, and the tokens and dollars claude -p gave."""
        role = "stratège" if prompt.startswith("Tu es le stratège") else ("lecteur" if prompt.startswith("Tu es le lecteur") else "juge")
        info = dict(juge_sens.LAST_CALL)
        for key in ("total", str(self.s.get("tour", 0))):
            c = self.s["cout"].setdefault(key, {}).setdefault(role, {})
            for k, v in (("appels", 1), ("echecs", 1 if failed else 0), ("secondes", round(seconds, 1)),
                         ("caracteres_envoyes", len(prompt)), ("caracteres_recus", len(answer or "")),
                         ("dollars", info.get("total_cost_usd", 0) or 0), ("jetons_entree", info.get("input_tokens", 0) or 0),
                         ("jetons_sortie", info.get("output_tokens", 0) or 0), ("jetons_cache", info.get("cache_read_input_tokens", 0) or 0)):
                c[k] = round(c.get(k, 0) + v, 4)

    def cost_lines(self):
        """The cost of the hunt so far, in French."""
        total = self.s.get("cout", {}).get("total") or {}
        if not total:
            return ["Coût : aucun appel au modèle encore."]
        allc = collections.Counter()
        for c in total.values():
            allc.update(c)
        rounds = max(1, self.s.get("tour", 1))
        lines = ["Coût : %d appels (%d échecs), %.0f s, %.2f $, %d jetons en entrée, %d en sortie ; par tour : %.1f appels, %.0f s." % (
            allc["appels"], allc["echecs"], allc["secondes"], allc["dollars"], allc["jetons_entree"], allc["jetons_sortie"],
            allc["appels"] / float(rounds), allc["secondes"] / float(rounds))]
        for role, c in sorted(total.items()):
            lines.append("  %s : %d appels, %.0f s, %.2f $" % (role, c.get("appels", 0), c.get("secondes", 0), c.get("dollars", 0)))
        return lines

    def ask_judge(self, items):
        """The judge's verdicts on these claims, eight a call, each judged alone.

        Args:
            items (list[dict]): the claims (juge_sens's items).

        Returns:
            list[dict]: the verdicts, one per claim answered.
        """
        out = []
        for k in range(0, len(items), 8):
            chunk = [juge_sens.judge_row(it) for it in items[k:k + 8]]
            out += self.ask(juge_sens.PROMPT_HEAD.format(year=self.year) + json.dumps(chunk, ensure_ascii=False, indent=1), self.judge_model, expect="array")
        return out

    # -- the place's card: what a person keeps on one town, kept up to date every round

    def _place_questions(self, name):
        return [q for q in self.s["questions"].values() if q["lieu"] == name]

    def _place_notes(self, name):
        """The margin notes of the passages read for this place's questions: (passage id, note), latest first."""
        mine = {q["id"] for q in self._place_questions(name)}
        out = []
        for pid, notes in self.s["annotations"].items():
            for n in notes:
                if set(n.get("questions") or []) & mine:
                    out.append((int(pid), n))
        return sorted(out, key=lambda x: -x[1]["tour"])

    def chain_view(self, name):
        """The chain of a place as far as it is known, rung by rung: « Balaguer → Ermengol V (comté d'Urgell) → ? (Q5) »."""
        qs = self._place_questions(name)
        held = [q for q in qs if q["type"] == "conflit" and q["etat"] == "resolue"] or \
               [q for q in qs if q["type"] in ("detenteur", "territoire")]
        if not held:
            return name
        q = held[0]
        answers = self._answers(q)
        if not answers:
            return "%s → ? (%s, %s)" % (name, q["id"], q["etat"])
        a = answers[0]
        parts = [name, a["sujet"] + (" (%s)" % a["titre"] if a.get("titre") and not same_name(a["titre"], a["sujet"]) else "")]
        cur, seen = a, set()
        for _ in range(MAX_LEVEL):
            if cur.get("sommet"):
                top = cur["sommet"]
                if cur.get("au_dessus"):
                    parts.append(cur["au_dessus"])
                parts[-1] += " (%s)" % ("hors cadre, deux ouvrages" if str(top).startswith("hors") else "cadre ✓")
                return " → ".join(parts)
            nxt = cur.get("au_dessus") or (cur.get("titre") or cur.get("sujet"))
            if cur.get("au_dessus"):
                parts.append(cur["au_dessus"])
            lq = next((x for x in self.s["questions"].values() if x["type"] in ("lien", "second_temoin") and fold(x["sujet"]) == fold(nxt)), None)
            if not lq or lq["id"] in seen:
                parts.append("?")
                return " → ".join(parts)
            seen.add(lq["id"])
            la = self._answers(lq)
            if not la:
                parts.append("? (%s %s)" % (lq["id"], lq["etat"]))
                return " → ".join(parts)
            cur = la[0]
        parts.append("…")
        return " → ".join(parts)

    def card_summary(self, name):
        """The place's card in one line, for the strategist (what is established, suspected, crossed out)."""
        qs = self._place_questions(name)
        est = ["%s : %s (%s)" % (q["type"], (self._answers(q)[0]["sujet"] or "oui"), self._answers(q)[0]["oeuvre"][:40]) for q in qs if self._answers(q)]
        mine = {q["id"] for q in qs}
        sus = [c["nom"] for c in self.s["indices"].values() if set(c["pour"]) & mine][:12]
        useless = collections.Counter()
        for _, n in self._place_notes(name):
            if n.get("utile") is False:
                useless[(n.get("note") or "")[:40]] += 1
        contra = [c for c in self.s["contradictions"] if c["lieu"] == name]
        line = "chaîne : %s ; établi : %s ; soupçonné : %s ; lu sans résultat : %d (%s) ; contradictions : %d" % (
            self.chain_view(name), "; ".join(est) or "rien", ", ".join(sus) or "rien",
            sum(useless.values()), "; ".join("%s ×%d" % kv for kv in useless.most_common(3)), len(contra))
        base = self.base_line(name)
        return (base + " ; " + line) if base else line

    def base_line(self, name):
        """What the base says of a place, in one line, for the strategist: a hypothesis to search, never an answer."""
        if not self.correction:
            return ""
        p = next((x for x in self.lot_data["places"] if x.get("name") == name), None)
        b = (p or {}).get("base")
        if not b:
            return ""
        chain = " → ".join(x.get("lien") or "?" for x in (b.get("chaine") or []) if "lien" in x)
        return "la base (hypothèse, jamais une preuve) : %s%s%s ; appui : %s ; faiblesses : %s" % (
            b.get("detenteur") or "aucun détenteur", (" (%s)" % b["titre"]) if b.get("titre") else "",
            (" → " + chain) if chain else "", b.get("appui") or "?", ", ".join(b.get("faiblesses") or []))

    def write_cards(self):
        """Write every place's card (fiches/<lieu>.md) and their index: the dev reads them, the strategist reads their summary."""
        d = os.path.join(self.dir, "fiches")
        os.makedirs(d, exist_ok=True)
        rows = []
        for p in self.lot_data["places"]:
            name = p.get("name")
            qs = self._place_questions(name)
            mine = {q["id"] for q in qs}
            L = ["# %s (%d)" % (name, self.year), ""]
            L.append("Le cadre attend : %s. %s" % (p.get("expectedMacroTerritory") or "rien", ("Note du lot : %s" % p["note"]) if p.get("note") else ""))
            if p.get("base"):
                L.append("")
                L.append("Ce que dit la base (une hypothèse, jamais une preuve) : %s" % json.dumps(p["base"], ensure_ascii=False)[:600])
            L += ["", "## Chaîne", "", self.chain_view(name), "", "## Établi (surligné)", ""]
            est = 0
            for q in qs:
                for a in self._answers(q):
                    est += 1
                    L.append("- %s%s : « %s » (%s, %s)%s" % (
                        a["affirmation"].rstrip("."), " (en partie)" if a.get("partiel") else "", a["citation"][:300], a["oeuvre"][:90], a["where"],
                        (" ; avertissements : %s" % ", ".join(a["avertissements"])) if a.get("avertissements") else ""))
            if not est:
                L.append("- rien encore")
            contra = [c for c in self.s["contradictions"] if c["lieu"] == name]
            if contra:
                L += ["", "## Contradictions", ""]
                for c in contra:
                    L.append("- %s contre %s (tour %d)" % (c["lectures"][0], c["lectures"][1], c["tour"]))
            clues = [c for c in self.s["indices"].values() if set(c["pour"]) & mine]
            L += ["", "## Soupçonné (notes de marge)", ""]
            for c in clues[:30]:
                src = next((d for d in c["de"] if isinstance(d, dict) and d.get("oeuvre")), (c["de"] or [{}])[0] if c["de"] else {})
                L.append("- %s (%s)%s%s" % (c["nom"], c["type"], (" : %s %s" % (src.get("oeuvre"), src.get("ou") or "")) if isinstance(src, dict) and src.get("oeuvre") else "",
                                           (" : %s" % src.get("pourquoi")) if isinstance(src, dict) and src.get("pourquoi") else ""))
            for pid, n in self._place_notes(name):
                if n.get("utile"):
                    L.append("- %s %s : %s" % (n["oeuvre"], n["ou"], n["note"]))
            if not clues:
                L.append("- rien encore")
            barred = [r for r in self.s["rejets"] if r.get("question") in mine]
            if barred:
                L += ["", "## Barré (réponses refusées)", ""]
                for r in barred[-12:]:
                    L.append("- %s%s" % (r.get("raison", "")[:220], (" : « %s »" % r["citation"][:160]) if r.get("citation") else ""))
            marks = [m for m in self.s["marque_pages"] if set(m["pose_pour"]) & mine]
            pending = sum(len(q["relire"]) for q in qs if q["etat"] == "ouverte")
            L += ["", "## Marque-pages", ""]
            if pending:
                L.append("- À relire au prochain tour : %d page%s (avant et après un passage qui a donné une piste)." % (pending, "s" if pending > 1 else ""))
            for m in marks:
                L.append("- Quand on cherchera « %s » : %s %s (%s)%s" % (m["nom"], m["oeuvre"], m["ou"], m["pourquoi"], " ; déjà relu" if m["servi"] else ""))
            if not pending and not marks:
                L.append("- aucun")
            books = [o for o in self.s["oeuvres"].values() if set(o["pour"]) & mine]
            if books:
                L += ["", "## Livres cités", ""]
                for o in books:
                    L.append("- %s, %s%s : %s" % (o["auteur"], o["titre"], (", %s" % o["annee"]) if o.get("annee") else "",
                                                  ("sur le disque (%s)" % ", ".join(o["dossiers"])) if o.get("dossiers") else "à trouver (a-lire.jsonl)"))
            useless = [(pid, n) for pid, n in self._place_notes(name) if n.get("utile") is False]
            if useless:
                L += ["", "## Lu sans résultat", ""]
                for pid, n in useless[:15]:
                    L.append("- %s %s : %s" % (n["oeuvre"], n["ou"], n["note"]))
                if len(useless) > 15:
                    L.append("- et %d autres passages" % (len(useless) - 15))
            L += ["", "## Questions", ""]
            for q in qs:
                L.append("- %s %s : %s ; échelons montés : %s" % (q["id"], q["texte"], q["etat"], ", ".join(q["echelons"]) or "aucun"))
            slug = re.sub(r"[^a-z0-9]+", "-", fold(name)).strip("-") or "lieu"
            with open(os.path.join(d, slug + ".md"), "w", encoding="utf-8") as f:
                f.write("\n".join(L) + "\n")
            state = "ouvert" if any(q["etat"] == "ouverte" for q in qs) else "fermé"
            rows.append("| [%s](%s.md) | %s | %d | %d | %s |" % (name, slug, state, est, len(contra), self.chain_view(name)))
        with open(os.path.join(d, "index.md"), "w", encoding="utf-8") as f:
            f.write("# Fiches du lot %s (%d, tour %d)\n\n| lieu | état | surlignés | contradictions | chaîne |\n|---|---|---|---|---|\n%s\n" % (
                self.lot, self.year, self.s["tour"], "\n".join(rows)))

    # -- the dev's view

    def journal_round(self, t, wanted, found, accepted):
        lines = ["## Tour %d" % t]
        for qid, searches in wanted.items():
            q = self.s["questions"][qid]
            got = found.get(qid, [])
            lines.append("- %s %s — cherché : %s ; %d passages (%s)." % (
                qid, q["texte"], ", ".join(s["label"] + (" (%s)" % s["comment"] if s.get("comment") else "") for s in searches) or "rien",
                len(got), ", ".join(sorted({p.work for p in got}))[:300] or "aucun"))
        for rid in accepted:
            a = self.s["reponses"][rid]
            lines.append("  - RÉPONSE %s%s : %s — %s, %s : « %s »" % (rid, " (partielle)" if a["partiel"] else "", a["affirmation"], a["oeuvre"][:80], a["where"], a["citation"][:200]))
        for r in [r for r in self.s["rejets"] if r.get("tour") == t][:20]:
            lines.append("  - refusé (%s) : %s" % (r.get("question"), r.get("raison", "")[:250]))
        new = [c for c in self.s["indices"].values() if any(isinstance(d, dict) and d.get("tour") == t for d in c["de"])]
        if new:
            lines.append("  - indices notés : %s" % ", ".join("%s (%s)" % (c["nom"], c["type"]) for c in new[:40]))
        self.journal("\n".join(lines))

    def summary(self):
        """Where the hunt stands, in French."""
        qs = list(self.s["questions"].values())
        count = collections.Counter(q["etat"] for q in qs)
        lines = ["Chasse %s (%d, %s, mode %s) : tour %d, %s. Les fiches : %s" % (self.lot, self.year, self.zone, self.mode, self.s["tour"], self.s["statut"], os.path.join(self.dir, "fiches", "index.md")),
                 "Questions : %d résolues, %d ouvertes, %d épuisées (inconnu, échelle montée)." % (count["resolue"], count["ouverte"], count["epuisee"]),
                 "Réponses acceptées : %d ; refusées : %d ; indices : %d ; ouvrages cités : %d (%d à chercher hors du disque)." % (
                     len(self.s["reponses"]), len(self.s["rejets"]), len(self.s["indices"]), len(self.s["oeuvres"]),
                     sum(1 for o in self.s["oeuvres"].values() if o["etat"] == "à chercher"))]
        junctions = self.s.get("jonctions") or []
        if junctions:
            # what the list of the territories already researched for the year saved (REPO-782): each rung taken up is a question neither asked nor paid
            lines.append("Jonctions avec la liste des territoires déjà recherchés pour l'année : %d, %d crans repris sans recherche (%s)." % (
                len(junctions), sum(j["crans"] for j in junctions),
                ", ".join(sorted({j["territoire"] for j in junctions}))[:300]))
        lines += self.cost_lines()
        for q in sorted(qs, key=lambda q: (q["lieu"], q["niveau"], q["id"])):
            ans = self._answers(q)
            what = ("%s (%s)" % (ans[0]["sujet"] or "oui", ans[0]["oeuvre"][:60])) if ans else "—"
            lines.append("  [%s] %s %s : %s" % (q["etat"], q["id"], q["texte"], what))
        return "\n".join(lines)


STRATEGIST = """Tu es le stratège d'une recherche historique pour un atlas ({year}, mode {mode}). Pour chaque question
encore ouverte, tu proposes les prochaines recherches dans une bibliothèque de livres numérisés (recherche par mots,
dans toutes les graphies). Tu raisonnes comme un historien qui cherche : un nom est un indice, un lieu voisin aussi,
un toponyme aussi (le nom d'un peuple qui a donné son nom à une cité, un suffixe, un nom latin).

Les échelons, dans l'ordre où on les monte quand un livre se tait (pour une question qui stagne, propose un échelon
de "echelons_restants") :
- "autres_noms" : les autres noms du lieu ou de la personne (latin, grec, arabe, allemand, anciennes graphies, le
  peuple de la cité : Leuci pour Toul, Mediomatrici pour Metz) ;
- "district" : la forteresse au-dessus, le diocèse, la vallée, le pagus, la cité, les villes voisines ;
- "dates_autour" : ce qui est dit juste avant et juste après l'année (les événements datés, les règnes) ;
- "autre_temoin" : un autre genre de source (chronique du temps, liste d'évêques, actes de concile, souscriptions,
  dictionnaire topographique, monnaies, chartes) : donne les mots qui les trouvent (« episcopus Tullensis », « concilium ») ;
- "livre_suivant" : un ouvrage cité dans les notes d'un livre déjà lu (donne l'auteur et un mot du titre) ;
- "porte_fermee" : un livre que seule la BnF, JSTOR ou Gallica ouvrent.

Chaque question porte la fiche de son lieu : ce qui est déjà établi, soupçonné, lu sans résultat et pourquoi (un
homonyme, une autre date) ; ne relance pas une piste que la fiche dit morte, cherche ce qui manque à la chaîne.
Une fiche peut dire ce que dit la base (« la base (hypothèse, jamais une preuve) ») : un détenteur, une chaîne, sur
quoi ils reposent, et leurs faiblesses. C'est une piste comme une autre, sans plus de poids : cherche de quoi la
confirmer ET de quoi la contredire (un autre détenteur, une autre date) ; une faiblesse dit ce qui manque (une phrase
sur la ville elle-même plutôt que sur son district, le lien de fait plutôt que l'hommage, un second ouvrage).
Ta mémoire sert UNIQUEMENT à trouver des mots à chercher (des noms, des graphies, des titres), jamais à répondre.
Ne propose pas un terme déjà cherché. Au plus 4 termes par question : des noms ou des expressions courtes.

Le cadre (les seuls sommets acceptés d'une chaîne, d'après les cartes) : {cadre}

Contexte de la région (à vérifier, jamais une preuve) :
{context}

Réponds UNIQUEMENT par un objet JSON :
{{"recherches": [{{"question": "Q…", "termes": ["…"], "echelon": "…", "pourquoi": "une phrase"}}]}}

Les questions :
"""

READER = """Tu es le lecteur d'une recherche historique pour un atlas ({year}, mode {mode}). On te donne les questions
ouvertes d'un lot et des passages de livres (texte d'OCR : des lettres peuvent être abîmées). Lis chaque passage en entier.
"situation" dit où est le lieu : un passage qui parle d'un homonyme situé ailleurs (Tournai en Flandre pour Tournay en
Bigorre) ne répond pas à sa question.

1. "reponses" : seulement ce qu'un passage AFFIRME et qui répond à une question. Pour chacune :
   "question" (son id), "passage" (son numéro), "citation" (une ou deux phrases du passage, recopiées EXACTEMENT, lettre
   pour lettre, avec les fautes d'OCR et les mots coupés en fin de ligne, au plus 400 caractères),
   "territoire" (LE TERRITOIRE sous l'autorité duquel est le lieu : « comté d'Urgell », « duché de Bretagne »,
   « royaume des Burgondes » ; pour une question sur un territoire, ce territoire lui-même ; jamais une personne ; ""
   si le passage ne nomme aucun territoire),
   "sujet" (en bonus : la personne ou le peuple qui tient ce territoire, si le passage le dit, sinon "" ; pour une
   existence, le lieu),
   "au_dessus" (le TERRITOIRE sous l'autorité duquel est ce territoire, si le passage le dit : « royaume de France »,
   pas « Charles VI » ; sinon ""),
   "nature" ("de_fait" si le passage dit une dépendance réelle : on y lève l'impôt, on y commande, on y juge ;
   "hommage" s'il ne dit qu'un hommage, un tribut ou une suzeraineté nominale),
   "debut", "fin" (l'année où commence et celle où finit cette dépendance, en chiffres, si le passage les donne, sinon
   null : une fin inconnue est permise),
   "statut" ("souverain" ou "independant" si le passage dit que le territoire ne relève d'aucun autre, "vassal" s'il
   dit qu'il relève d'un autre, sinon "inconnu" : « inconnu » n'est pas « souverain »),
   "existe" (question d'existence : true, ou false si le lieu n'existe pas encore),
   "date_lue" (l'année ou la période dont parle le passage, en chiffres, ou null),
   "sujet_cadre_qid" (si le territoire est un des pouvoirs du cadre ci-dessous, son QID, sinon null),
   "au_dessus_cadre_qid" (si au_dessus est un des pouvoirs du cadre, son QID, sinon null),
   "sujet_qid" (le QID Wikidata du territoire si tu le connais avec certitude, sinon null : il sera vérifié).
   Un hommage ou un tribut disent aussi une dépendance : donne-la dans "au_dessus" ; une alliance ou un mariage n'en
   disent aucune. Une hypothèse (« peut-être »,
   « si », « vermutlich », « selon la tradition ») n'est pas une affirmation : mets-la dans les pistes.
2. "noms" : seulement un nom qu'il faut CHERCHER pour répondre à une question encore sans réponse — d'abord un territoire,
   un district, un autre nom du lieu ; une personne seulement si elle mène à un territoire ; au plus trois par question :
   {{"nom", "type": "personne|lieu|peuple|institution|auteur|evenement", "passage", "question", "pourquoi" (cinq mots)}}.
3. "variantes" : les autres graphies d'un nom déjà connu que le passage donne : {{"de", "variante", "passage"}}.
4. "oeuvres" : les ouvrages que les notes ou la bibliographie citent et qui pourraient répondre :
   {{"auteur", "titre", "annee", "passage", "question", "pourquoi"}}.
5. "pistes" : au plus une par question encore sans réponse : {{"question", "termes": ["…"], "pourquoi" (cinq mots)}}.
6. "notes" : pour CHAQUE passage, sans exception, ta note de marge, comme au crayon :
   {{"passage", "utile": true ou false, "note": "dix mots au plus : homonyme, autre lieu, autre date (1213), seulement un
   nom, ne dit pas le territoire…"}}.
7. "marque_pages" : au plus un, un passage à relire plus tard, quand on cherchera un nom précis (une note qui liste les graphies
   d'un roi, une liste de vassaux, une généalogie) : {{"passage", "nom", "pourquoi"}}.

Le cadre (les pouvoirs que les cartes de l'année montrent) : {cadre}

Réponds UNIQUEMENT par un objet JSON avec ces sept clés (des listes vides s'il n'y a rien, mais une note par passage).

"""


def main(argv):
    """Command line: lancer | essai | etat.

    Returns:
        int: the exit code.
    """
    if len(argv) < 4 or argv[0] not in ("lancer", "essai", "etat"):
        print(__doc__, file=sys.stderr)
        return 2
    cmd, year, zone, lot = argv[0], int(argv[1]), argv[2], argv[3]
    opts = {"--tours": "10", "--mode": None, "--modele": "opus", "--juge": "sonnet", "--archive": ARCHIVE}
    rest, k = argv[4:], 0
    while k < len(rest):
        if rest[k] in opts and k + 1 < len(rest):
            opts[rest[k]] = rest[k + 1]
            k += 2
        else:
            print("option inconnue : %s" % rest[k], file=sys.stderr)
            return 2
    os.environ.setdefault("ATLAS_WHO", "%d-%s · chasse %s" % (year, zone, lot))
    try:
        if cmd == "essai":
            tmp = os.path.join(opts["--archive"], "TMP", "chasse-essai", "%d-%s-%s" % (year, zone, lot))
            hunt = Hunt(year, zone, lot, archive=opts["--archive"], mode=opts["--mode"], state_dir=tmp, dry=True)
            hunt.round(with_model=False)
            with open(os.path.join(hunt.dir, "tours", "tour-%02d.json" % hunt.s["tour"]), encoding="utf-8") as f:
                log = json.load(f)
            for qid, searches in log["recherches"].items():
                q = hunt.s["questions"][qid]
                print("%s %s" % (qid, q["texte"]))
                for s in searches:
                    print("    cherche %-30s %s" % (s["label"][:30], (" | ".join(s.get("forms") or []) or s.get("query") or "")[:160]))
                ids = log["passages"].get(qid, [])
                works = sorted({p.work for p in (hunt.oracle.get(i) for i in ids) if p})
                print("    %d passages à lire : %s" % (len(ids), ", ".join(works)[:400]))
            print("(essai : rien n'est écrit dans la recherche ; l'essai est dans %s, à effacer)" % tmp)
            return 0
        hunt = Hunt(year, zone, lot, archive=opts["--archive"], mode=opts["--mode"], model=opts["--modele"], judge_model=opts["--juge"])
        if cmd == "etat":
            print(hunt.summary())
            return 0
        return hunt.run(int(opts["--tours"]))
    except OracleDown as e:
        say("ORACLE HORS SERVICE — arrêt : %s" % e)
        return 2
    except ModelDown as e:
        say("MODÈLE HORS SERVICE — arrêt (état gardé, la prochaine commande reprend) : %s" % e)
        return 3


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
