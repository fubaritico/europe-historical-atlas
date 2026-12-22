#!/usr/bin/env python3
"""Plusieurs lots, une zone ou une année : chasse.py lancé lot par lot comme processus (trois au plus en même temps),
chaque lot reprenable là où il s'est arrêté, puis la cohérence entre les lots contrôlée. Python 3.8.

The plan (files/plans/historian/fiabiliser-la-recherche.md, § 4, 2026-12-15): the multizone research, led by agents
that led their own teams of agents, left no report and catastrophic maps. Here no agent launches an agent: Python
launches chasse.py processes (which call the model one prompt at a time, `claude -p --max-turns 1`), keeps their state
in files, and checks the lots against each other when they are done:
  - one title (a district) with two holders in two lots;
  - one district under two sovereigns (two tops);
  - a town attached to a power that no neighbouring lot knows (at least three towns of other lots within 50 km, none
    under that top);
  - a territory of the list of the territories already researched for the year, which the research lots share so as never to research the same territory twice (releve.py, REPO-782) with two readings in force at the year — two suzerains, or
    one and « sovereign » — asked in every lot whose towns it holds (who held it the longer part of the year?).
The lots share the list of the territories already researched for the year: a lot that meets a territory another lot established joins its chain there (the junction),
and `etat` says how many rungs were taken up without research.
Each incoherence becomes a question in the lot concerned (travail/chasse/<lot>/questions-externes.json, read by
chasse.py at its next start, once), and the lot is hunted again, a few rounds more.

  python3 -I chasse_zone.py lancer <year> [<zone>] [--lots a,b] [--max N] [--paralleles 3] [--tours 10] [--passes 2]
                                   [--modele opus] [--juge sonnet] [--archive <dir>]
  python3 -I chasse_zone.py controle <year> [<zone>]   the coherence between the lots already reported, nothing launched
  python3 -I chasse_zone.py etat <year> [<zone>]       where the lots stand, and the cost measured so far
Without <zone>: every zone of the year that has lots. The lots in the order of resultats/lots-ordre.tsv (bilan_base.py:
the most fragile first), else by name. A lot of correction is not launched without its zone's frame (cadre.tsv).
To run it in the background (the historian's session, 2026-12-15):
  nohup python3 -I chasse_zone.py lancer 500 correction > /Volumes/Acer/atlas-historien/TMP/chasse-zone-500.log 2>&1 &
A second run resumes: a finished lot is not launched again (unless questions from outside wait for it); a lot stopped
with questions open gets --tours more rounds. One run at a time per zone (a lock, its pid inside).
Writes <zone>/travail/chasse-zone/: etat.json, logs/<lot>.log, controle.md, cout.md. Never writes the base.
Exit 0: every lot finished and coherent. 1: lots stopped, or incoherences left (each said). 2: the oracle does not
answer. 3: the model does not answer (the lots running are let finish, no new one is launched). 4: another run holds the lock.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import collections
import datetime
import glob
import hashlib
import json
import math
import os
import re
import signal
import subprocess
import sys
import time
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import releve  # noqa: E402
MAX_PARALLEL = 3
NEAR_KM = 50.0
NEAR_LEAST = 3


def say(message):
    """One dated line in the research journal the dev follows (copied from research_log.py, never imported)."""
    day = os.environ.get("ATLAS_DAY") or datetime.date.today().isoformat()
    path = os.environ.get("ATLAS_JOURNAL") or "%s/workspaces/bulk-entry/research-log/%s.log" % (ARCHIVE, day)
    line = "%s  [%s]  %s" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), os.environ.get("ATLAS_WHO", "historien · chasse_zone"), message)
    print(line, flush=True)
    try:
        with open(path, "a", encoding="utf-8") as out:
            out.write(line + "\n")
    except OSError:
        pass


def fold(text):
    t = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()


def km(a, b):
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(h)))


def read_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(path + ".tmp", path)


def alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except (OSError, TypeError):
        return False


class Zone(object):
    """The lots of one zone of one year: their order, their hunts' states, the zone's own state and lock."""

    def __init__(self, archive, year, zone):
        self.archive, self.year, self.zone = archive, int(year), zone
        self.dir = os.path.join(archive, "workspaces/find-sources/%d/%s" % (self.year, zone))
        self.work = os.path.join(self.dir, "travail")
        self.own = os.path.join(self.work, "chasse-zone")
        self.state_path = os.path.join(self.own, "etat.json")
        self.state = read_json(self.state_path, {}) or {}

    def lots(self):
        """The lots, in the order of resultats/lots-ordre.tsv when it exists, else by name."""
        names = sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(self.work, "lots", "*.json"))
                       if not os.path.basename(p).startswith("._"))
        order_path = os.path.join(self.dir, "resultats", "lots-ordre.tsv")
        if os.path.exists(order_path):
            with open(order_path, encoding="utf-8") as f:
                ranked = [line.split("\t")[1] for line in f.read().splitlines()[1:] if "\t" in line]
            known = set(names)
            names = [n for n in ranked if n in known] + [n for n in names if n not in set(ranked)]
        return names

    def lot(self, name):
        return read_json(os.path.join(self.work, "lots", name + ".json"), {}) or {}

    def hunt_state(self, name):
        return read_json(os.path.join(self.work, "chasse", name, "etat.json"), {}) or {}

    def report(self, name):
        return read_json(os.path.join(self.work, "reports", name + "-chasse.json"))

    def has_frame(self):
        return os.path.exists(os.path.join(self.dir, "resultats", "cadre.tsv"))

    def external_waiting(self, name):
        """Questions from outside the hunt has not opened yet."""
        items = read_json(os.path.join(self.work, "chasse", name, "questions-externes.json"), []) or []
        done = set(self.hunt_state(name).get("externes") or [])
        return [it for it in items if it.get("id") not in done]

    def to_hunt(self, name):
        """Whether a lot still has something to hunt: not finished, or questions from outside waiting."""
        st = self.hunt_state(name)
        return st.get("statut") != "fini" or bool(self.external_waiting(name))

    def save(self):
        write_json(self.state_path, self.state)

    def lock(self):
        """Take the zone's lock (a file with our pid); False when a living run holds it."""
        path = os.path.join(self.own, "verrou")
        os.makedirs(self.own, exist_ok=True)
        held = read_json(path, {}) or {}
        if held.get("pid") and held["pid"] != os.getpid() and alive(held["pid"]):
            return False
        write_json(path, {"pid": os.getpid(), "depuis": datetime.datetime.now().isoformat(timespec="seconds")})
        return True

    def unlock(self):
        try:
            os.remove(os.path.join(self.own, "verrou"))
        except OSError:
            pass


def zones_of(archive, year, zone=None):
    if zone:
        return [Zone(archive, year, zone)]
    out = []
    for d in sorted(glob.glob(os.path.join(archive, "workspaces/find-sources/%d/*/travail/lots" % int(year)))):
        z = d.split(os.sep)[-3]
        if not z.startswith("._") and glob.glob(os.path.join(d, "*.json")):
            out.append(Zone(archive, year, z))
    return out


def command(zone, name, tours, model, judge, archive):
    """The command line of one lot's hunt; CHASSE_ZONE_CMD replaces the program (the tests)."""
    prog = os.environ.get("CHASSE_ZONE_CMD")
    base = [sys.executable, "-I", prog] if prog else [sys.executable, "-I", os.path.join(HERE, "chasse.py")]
    done = int(zone.hunt_state(name).get("tour") or 0)
    return base + ["lancer", str(zone.year), zone.zone, name, "--tours", str(done + tours), "--modele", model,
                   "--juge", judge, "--archive", archive]


def run_lots(zones, tours=10, parallel=MAX_PARALLEL, model="opus", judge="sonnet", archive=ARCHIVE, only=None, limit=None, sleep=2.0,
             external_only=False):
    """Launch the lots that still have something to hunt, `parallel` at most at once (never more than three).
    external_only: only the lots that questions from outside wait for (the passes after a control).

    Returns:
        int: 0 all launched lots finished; 1 some stopped; 2 the oracle down; 3 the model down.
    """
    parallel = max(1, min(int(parallel), MAX_PARALLEL))
    queue = []
    for z in zones:
        if not z.has_frame() and any(z.lot(n).get("mode") == "correction" for n in z.lots()):
            say("CHASSE-ZONE %d %s : REFUSÉ, lots de correction sans cadre (%s) : l'historien l'écrit d'après la cartothèque"
                % (z.year, z.zone, os.path.join(z.dir, "resultats", "cadre.tsv")))
            continue
        for n in z.lots():
            if (only is None or n in only) and (z.external_waiting(n) if external_only else z.to_hunt(n)):
                queue.append((z, n))
    if limit is not None:
        queue = queue[:int(limit)]
    say("CHASSE-ZONE : %d lots à chasser, %d au plus en même temps" % (len(queue), parallel))
    running, worst, stop = {}, 0, None
    stopping = {"now": False}

    def on_term(signum, frame):
        stopping["now"] = True
    old = signal.signal(signal.SIGTERM, on_term)
    try:
        while (queue and stop is None and not stopping["now"]) or running:
            while queue and len(running) < parallel and stop is None and not stopping["now"]:
                z, n = queue.pop(0)
                os.makedirs(os.path.join(z.own, "logs"), exist_ok=True)
                log = open(os.path.join(z.own, "logs", n + ".log"), "a", encoding="utf-8")
                cmd = command(z, n, tours, model, judge, archive)
                env = dict(os.environ, ATLAS_WHO="%d-%s · chasse %s" % (z.year, z.zone, n))
                proc = subprocess.Popen(cmd, stdout=log, stderr=subprocess.STDOUT, env=env, cwd=HERE)
                running[proc.pid] = (proc, z, n, log, time.time())
                z.state.setdefault(n, {})
                z.state[n].update({"statut": "en cours", "pid": proc.pid, "debut": datetime.datetime.now().isoformat(timespec="seconds")})
                z.state[n]["lancements"] = z.state[n].get("lancements", 0) + 1
                z.save()
                say("CHASSE-ZONE %d %s : lot %s lancé (pid %d)" % (z.year, z.zone, n, proc.pid))
            if stopping["now"]:
                for proc, z, n, log, t0 in running.values():
                    proc.terminate()
            for pid in list(running):
                proc, z, n, log, t0 = running[pid]
                code = proc.poll()
                if code is None:
                    continue
                log.close()
                del running[pid]
                st = {0: "fini", 1: "arrêté", 2: "oracle hors service", 3: "modèle hors service"}.get(code, "erreur %s" % code)
                z.state[n].update({"statut": st, "code": code, "pid": None, "fin": datetime.datetime.now().isoformat(timespec="seconds"),
                                   "secondes": round(z.state[n].get("secondes", 0) + time.time() - t0)})
                z.save()
                say("CHASSE-ZONE %d %s : lot %s %s (code %s)" % (z.year, z.zone, n, st, code))
                if code in (2, 3) and stop is None:
                    stop = code
                    say("CHASSE-ZONE : %s, aucun nouveau lot n'est lancé ; ceux qui tournent finissent" % st)
                elif code not in (0,):
                    worst = max(worst, 1)
            if running:
                time.sleep(sleep)
    finally:
        signal.signal(signal.SIGTERM, old)
    if stopping["now"]:
        say("CHASSE-ZONE : arrêté sur demande (SIGTERM) ; la prochaine commande reprend")
        return 1
    return stop or worst


# ---------------------------------------------------------------------------------------------- coherence

def towns_of(zones):
    """Every town of every reported lot: (zone, lot, town, its district, its top, its coordinates)."""
    out = []
    for z in zones:
        for n in z.lots():
            rep = z.report(n)
            if not rep:
                continue
            places = {p.get("name"): p for p in z.lot(n).get("places") or []}
            districts = {d.get("district"): d for d in rep.get("districts") or []}
            for t in rep.get("towns") or []:
                d = districts.get(t.get("districtRef")) or {}
                p = places.get(t.get("name")) or {}
                out.append({"zone": z, "lot": n, "name": t.get("name"), "district": t.get("districtRef"),
                            "holder": d.get("holder") or t.get("holder"), "holderQid": d.get("holderQid") or t.get("holderQid"),
                            "top": d.get("topPolityQid"), "lonlat": (p["lon"], p["lat"]) if p.get("lon") is not None and p.get("lat") is not None else None})
    return out


def coherence(zones):
    """The incoherences between the lots of the zones (a year, or a zone).

    Returns:
        list[dict]: {check, lot, zone, lieu, note, termes, other}, one per town concerned.
    """
    towns = towns_of(zones)
    issues = []
    by_district = collections.defaultdict(list)
    for t in towns:
        # a district the hunt made of the town itself (« Ville (Holder) ») is no shared title
        if t["district"] and t["holder"] and not fold(t["district"]).startswith(fold(t["name"]) + " "):
            by_district[fold(t["district"])].append(t)
    for key, ts in by_district.items():
        holders = collections.OrderedDict()
        tops = collections.OrderedDict()
        for t in ts:
            holders.setdefault(t["holderQid"] or fold(t["holder"]), []).append(t)
            if t["top"]:
                tops.setdefault(t["top"], []).append(t)
        lots = {(t["zone"].zone, t["lot"]) for t in ts}
        if len(lots) < 2:
            continue
        if len(holders) > 1:
            names = sorted({t["holder"] for t in ts})
            for t in ts:
                others = sorted({"%s (lot %s)" % (o["holder"], o["lot"]) for o in ts if o["lot"] != t["lot"] and (o["holderQid"] or fold(o["holder"])) != (t["holderQid"] or fold(t["holder"]))})
                if others:
                    issues.append({"check": "titre_deux_detenteurs", "zone": t["zone"], "lot": t["lot"], "lieu": t["name"],
                                   "note": "« %s » a deux détenteurs en %d selon les lots : %s ; ici %s" % (t["district"], t["zone"].year, ", ".join(others), t["holder"]),
                                   "termes": [n for n in names if n != t["holder"]][:3]})
        if len(tops) > 1:
            for t in ts:
                others = sorted({"%s (lot %s)" % (o["top"], o["lot"]) for o in ts if o["lot"] != t["lot"] and o["top"] and o["top"] != t["top"]})
                if others and t["top"]:
                    issues.append({"check": "district_deux_souverains", "zone": t["zone"], "lot": t["lot"], "lieu": t["name"],
                                   "note": "« %s » est sous deux souverains en %d selon les lots : %s ; ici %s" % (t["district"], t["zone"].year, ", ".join(others), t["top"]),
                                   "termes": [t["district"]]})
    issues += releve_issues(zones, towns)
    placed = [t for t in towns if t["lonlat"] and t["top"]]
    for t in placed:
        near = [o for o in placed if o["lot"] != t["lot"] and km(t["lonlat"], o["lonlat"]) <= NEAR_KM]
        if len(near) >= NEAR_LEAST and not any(o["top"] == t["top"] for o in near):
            tops = collections.Counter(o["top"] for o in near)
            issues.append({"check": "pouvoir_inconnu_des_voisins", "zone": t["zone"], "lot": t["lot"], "lieu": t["name"],
                           "note": "rattachée à %s, qu'aucun lot voisin ne connaît (à moins de %d km : %s)" % (
                               t["top"], NEAR_KM, ", ".join("%s ×%d" % kv for kv in tops.most_common(3))),
                           "termes": [o["name"] for o in near[:3]]})
    return issues


def releve_issues(zones, towns):
    """The territories of the list of the territories already researched for the year read two ways at the year (two suzerains, or one and « sovereign »), as a
    question for every town of a lot whose district is that territory.

    Args:
        zones (list[Zone]): the zones checked.
        towns (list[dict]): their towns (towns_of).

    Returns:
        list[dict]: {check « territoire_deux_lectures », zone, lot, lieu, note, termes}, one per town concerned.
    """
    issues, rels = [], {}
    for t in towns:
        year = t["zone"].year
        if year not in rels:
            rels[year] = releve.lire(t["zone"].archive, year)
        if not t["district"]:
            continue
        inforce = releve.en_vigueur(rels[year], t["district"], year)
        readings = sorted({p["suzerain"] or "souverain" for p in inforce})
        if len(readings) < 2:
            continue
        issues.append({"check": "territoire_deux_lectures", "zone": t["zone"], "lot": t["lot"], "lieu": t["name"],
                       "note": "« %s » est lu de deux façons dans la liste des territoires déjà recherchés pour %d : %s (lots %s)" % (
                           t["district"], year, ", ".join(readings), ", ".join(sorted({p.get("lot") or "?" for p in inforce}))),
                       "termes": [r for r in readings if r != "souverain"][:3]})
    return issues


def write_questions(issues):
    """Each incoherence as a question in its lot (questions-externes.json), once: its id is the hash of what it says.

    Returns:
        int: the questions added.
    """
    added = 0
    by_lot = collections.defaultdict(list)
    for it in issues:
        by_lot[(it["zone"].dir, it["lot"], id(it["zone"]))].append(it)
    for (zdir, lot, _), its in by_lot.items():
        z = its[0]["zone"]
        path = os.path.join(z.work, "chasse", lot, "questions-externes.json")
        items = read_json(path, []) or []
        ids = {x.get("id") for x in items}
        for it in its:
            qid = "X" + hashlib.sha1(("%s|%s|%s|%s" % (it["check"], lot, it["lieu"], it["note"])).encode("utf-8")).hexdigest()[:10]
            if qid in ids:
                continue
            items.append({"id": qid, "type": "conflit", "lieu": it["lieu"], "note": it["note"], "termes": it.get("termes") or [], "controle": it["check"]})
            ids.add(qid)
            added += 1
        if items:
            write_json(path, items)
    return added


def write_control(zones, issues, out_zone):
    L = ["# Contrôle entre les lots, %d (%s)" % (out_zone.year, datetime.datetime.now().strftime("%Y-%m-%d %H:%M")), "",
         "Zones : %s. Lots avec un rapport : %d." % (", ".join(z.zone for z in zones), sum(1 for z in zones for n in z.lots() if z.report(n))), ""]
    if not issues:
        L.append("Aucune incohérence entre les lots.")
    for check, label in (("titre_deux_detenteurs", "Un même titre avec deux détenteurs"),
                         ("district_deux_souverains", "Un même district sous deux souverains"),
                         ("pouvoir_inconnu_des_voisins", "Une ville rattachée à un pouvoir qu'aucun lot voisin ne connaît"),
                         ("territoire_deux_lectures", "Un territoire de la liste des territoires déjà recherchés pour l'année lu de deux façons")):
        its = [i for i in issues if i["check"] == check]
        if its:
            L += ["## %s (%d)" % (label, len(its)), ""]
            L += ["- %s, lot %s : %s" % (i["lieu"], i["lot"], i["note"]) for i in its]
            L.append("")
    os.makedirs(out_zone.own, exist_ok=True)
    with open(os.path.join(out_zone.own, "controle.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


# ---------------------------------------------------------------------------------------------- cost

def cost(zones):
    """The cost measured by the hunts (chasse.py's « cout »), lot by lot and in all, with what it says of 1100-1400."""
    rows, total = [], collections.Counter()
    for z in zones:
        for n in z.lots():
            st = z.hunt_state(n)
            c = collections.Counter()
            for role in ((st.get("cout") or {}).get("total") or {}).values():
                c.update(role)
            # what the list of the territories already researched for the year saved: each rung taken up at a junction is a question neither asked nor paid (REPO-782)
            c["jonctions"] = len(st.get("jonctions") or [])
            c["crans_repris"] = sum(j.get("crans", 0) for j in st.get("jonctions") or [])
            if c["appels"]:
                places = len(z.lot(n).get("places") or [])
                rows.append((z.zone, n, st.get("tour", 0), places, c))
                total.update(c)
                total["lots"] += 1
                total["lieux"] += places
                total["tours"] += st.get("tour", 0)
    return rows, total


def write_cost(zones, out_zone):
    rows, total = cost(zones)
    L = ["# Coût mesuré, %d (%s)" % (out_zone.year, datetime.datetime.now().strftime("%Y-%m-%d %H:%M")), ""]
    if not rows:
        L.append("Aucun appel au modèle mesuré encore.")
    else:
        L += ["| zone | lot | tours | lieux | appels | secondes | dollars | jetons entrée | jetons sortie | jonctions | crans repris |",
              "|---|---|---|---|---|---|---|---|---|---|---|"]
        for zone, n, tours, places, c in rows:
            L.append("| %s | %s | %d | %d | %d | %.0f | %.2f | %d | %d | %d | %d |" % (
                zone, n, tours, places, c["appels"], c["secondes"], c["dollars"], c["jetons_entree"], c["jetons_sortie"], c["jonctions"], c["crans_repris"]))
        lots = float(total["lots"])
        L += ["", "En tout : %d lots, %d lieux, %d tours ; %d appels, %.0f s de modèle, %.2f $ ; %d jonctions avec la liste des territoires déjà recherchés pour l'année, %d crans repris sans recherche." % (
            total["lots"], total["lieux"], total["tours"], total["appels"], total["secondes"], total["dollars"], total["jonctions"], total["crans_repris"]),
              "Par lot : %.1f tours, %.0f appels, %.0f s de modèle, %.2f $ ; par appel : %.0f s." % (
            total["tours"] / lots, total["appels"] / lots, total["secondes"] / lots, total["dollars"] / lots,
            total["secondes"] / max(1, total["appels"])),
              "", "Ce que cela dit de 1100 à 1400 (36 689 fiches, 2 986 lots de correction au bilan du 15/12), au coût par lieu mesuré ici :",
              "%.0f $ et %.0f heures de modèle à la suite (environ %.0f heures avec trois lots en même temps). Une mesure sur peu de lots : une estimation, pas un devis." % (
            total["dollars"] / max(1, total["lieux"]) * 36689, total["secondes"] / max(1, total["lieux"]) * 36689 / 3600.0,
            total["secondes"] / max(1, total["lieux"]) * 36689 / 3600.0 / MAX_PARALLEL)]
        if not total["dollars"]:
            L.append("(La commande du modèle n'a pas donné son prix : les dollars sont à zéro ; les appels et les secondes valent.)")
    os.makedirs(out_zone.own, exist_ok=True)
    with open(os.path.join(out_zone.own, "cout.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    return "\n".join(L)


def status(zones):
    L = []
    for year, archive in sorted({(z.year, z.archive) for z in zones}):
        L.append(releve.resume(releve.lire(archive, year), year))
    for z in zones:
        counts = collections.Counter()
        for n in z.lots():
            st = z.hunt_state(n).get("statut") or "pas commencé"
            counts[st.split(" :")[0]] += 1
        L.append("%d %s : %d lots — %s%s" % (z.year, z.zone, len(z.lots()), ", ".join("%s %d" % kv for kv in counts.most_common()),
                                           "" if z.has_frame() else " ; CADRE ABSENT"))
    return "\n".join(L)


def main(argv):
    if len(argv) < 2 or argv[0] not in ("lancer", "controle", "etat"):
        print(__doc__, file=sys.stderr)
        return 2
    cmd, year = argv[0], argv[1]
    opts = {"--lots": None, "--max": None, "--paralleles": str(MAX_PARALLEL), "--tours": "10", "--passes": "2",
            "--modele": "opus", "--juge": "sonnet", "--archive": ARCHIVE}
    rest, zone, k = argv[2:], None, 0
    if rest and not rest[0].startswith("--"):
        zone, rest = rest[0], rest[1:]
    while k < len(rest):
        if rest[k] in opts and k + 1 < len(rest):
            opts[rest[k]] = rest[k + 1]
            k += 2
        else:
            print("option inconnue : %s" % rest[k], file=sys.stderr)
            return 2
    archive = opts["--archive"]
    zones = zones_of(archive, year, zone)
    if not zones:
        print("aucun lot pour %s %s" % (year, zone or "(toutes zones)"), file=sys.stderr)
        return 1
    out_zone = zones[0] if zone else Zone(archive, year, "toutes-zones")
    if cmd == "etat":
        print(status(zones))
        print(write_cost(zones, out_zone))
        return 0
    if cmd == "controle":
        issues = coherence(zones)
        added = write_questions(issues)
        write_control(zones, issues, out_zone)
        say("CHASSE-ZONE %s %s : contrôle, %d incohérences, %d questions nouvelles dans les lots" % (year, zone or "toutes zones", len(issues), added))
        return 0 if not issues else 1
    held = [z for z in zones if not z.lock()]
    if held:
        say("CHASSE-ZONE : une autre commande tient le verrou de %s : rien n'est lancé" % ", ".join(z.zone for z in held))
        for z in zones:
            if z not in held:
                z.unlock()
        return 4
    try:
        only = set(opts["--lots"].split(",")) if opts["--lots"] else None
        code, issues = 0, []
        for p in range(int(opts["--passes"])):
            code = run_lots(zones, tours=int(opts["--tours"]), parallel=int(opts["--paralleles"]), model=opts["--modele"],
                            judge=opts["--juge"], archive=archive, only=only, limit=opts["--max"], external_only=p > 0)
            if code in (2, 3):
                break
            issues = coherence(zones)
            added = write_questions(issues)
            write_control(zones, issues, out_zone)
            say("CHASSE-ZONE %s %s : passe %d, contrôle entre les lots : %d incohérences, %d questions nouvelles" % (
                year, zone or "toutes zones", p + 1, len(issues), added))
            if not added:
                break
        write_cost(zones, out_zone)
        say("CHASSE-ZONE %s %s : %s ; le coût mesuré est dans %s" % (year, zone or "toutes zones", status(zones).replace("\n", " | "),
                                                                    os.path.join(out_zone.own, "cout.md")))
        if code in (2, 3):
            return code
        return 0 if (code == 0 and not issues) else 1
    finally:
        for z in zones:
            z.unlock()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
