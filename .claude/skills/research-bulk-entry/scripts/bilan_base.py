#!/usr/bin/env python3
"""Le bilan de la base : chaque fiche d'une année classée par sa faiblesse, et les lots de correction que la chasse
(chasse.py) traite en mode correction. Lit la base en lecture seule ; n'écrit jamais dans le CMS. Python 3.8.

The plan (files/plans/historian/fiabiliser-la-recherche.md, § 2 and 3, 2026-12-15): every sheet already in the base
is a hypothesis, never a proof; the questions of a place depend on what its sheet rests on. This script reads the
base, measures what each sheet of a year rests on, and writes the lots of correction, the most fragile first.

  python3 -I bilan_base.py <year> [--toutes] [--territoires] [--taille 13] [--refaire] [--essai] [--db <cms.db>] [--archive <dir>]

The sheets of a year are those that START at the year (date_start_year = <year>), the rule of build_saisie.py and
count_sheets.py: the volumes of 2026-12-15 (500: 337, 1100: 13 705, 1200: 6 455, 1300: 6 219, 1400: 10 310). A sheet
that only runs through the year belongs to an earlier map.

What a sheet rests on, the criteria of count_sheets.py and count_chains.py (2026-11):
  - the holder: a line on the holder from a work (primary, scholarly, historian-atlas) about the town itself; by the
    district (by_district) ; a line marked « source requise » (the catch-up of 2026-12-06: a zone of influence) ;
    encyclopaedia or map lines only, or no line at all: « sans_ligne » (no work carries the holder);
  - the existence: a line on another subject than the holder (importance, population, reason, community) from a work;
    none: « existence_non_attestee »;
  - the chain, from the sheet's holder title up its links that cover the year (start <= year <= end, an empty end
    being the start): a link of nature « homage » (« hommage » : the de jure taken for the de facto), a link without a
    line (« lien_sans_source »); the top title, the one ticked sovereign, its territory's QID;
  - the top outside the frame (« sommet_hors_cadre »): the top's QID is no polity of the year's frame (the union of
    the year's cadre.tsv, written by the historian from the cartotheque's maps). No frame at the year: not measured,
    said in the bilan (« cadre absent »), and the lots cannot be hunted until the historian writes it;
  - the isolated place (« isole »): at least three neighbours within 50 km with a known top, and more than 80 % of
    them under another top;
  - a place with two sheets at the year (« doublon »): a merge to decide (build_saisie.py's « fusionner »).

Writes, under <archive>/workspaces/find-sources/<year>/correction/:
  travail/lots/<lot>.json   the lots, {"lot", "mode": "correction", "pouvoir", "places": [...]}: one power a lot (the
                            frame's expected polity, else the top of the base's chain), near places together, even sizes;
                            the modern country only names it; each place with its « base »
                            (holder, title, chain, lines, weaknesses), « expectedMacroQid » only when an older lot of
                            the year had it from the maps (never taken from the base: the base would be its own frame);
  resultats/bilan.md        the measure, as the plan's table, in French, for the dev;
  resultats/bilan.tsv       one row per sheet, its weaknesses;
  resultats/lots-ordre.tsv  the lots in the order to hunt them, the most fragile first;
  resultats/cadre.tsv       the union of the year's frames, only when none is there yet (never overwritten);
  resultats/CADRE-A-ECRIRE.md when the year has no frame at all.
--territoires (REPO-782): the lots of territories first (territory_lots: the fiefs that hold the year's towns, grouped
by power, the deepest first, « t-<power>-<country>-NN »), then the lots of towns: the research goes territory by
territory from the fief up, and a town lot only asks which territory each town is under — the rest is the junction.
--toutes: every sheet of the year, with or without a weakness (500: all of them, none is held sure). Without it, only
the sheets with a weakness. --refaire: write the lots again, except those whose hunt has already started (their
state, travail/chasse/<lot>/etat.json, is kept and so is their lot). --essai: everything under <archive>/TMP/bilan-essai/.
Exit 0: written. 1: lots already there (without --refaire), or the base unreadable. 2: bad arguments.
"""
import collections
import csv
import datetime
import glob
import json
import math
import os
import re
import sqlite3
import sys
import unicodedata

ARCHIVE = "/Volumes/Acer/atlas-historien"
DB = "/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db"
WORKS = ("primary", "scholarly", "historian-atlas")
ZONE = "correction"
# the most fragile first (the plan, § 3): what carries nothing, then what carries the wrong thing, then what needs a second work
ORDER = ["zone_influence", "hommage", "sans_ligne", "lien_sans_source", "par_district", "sommet_hors_cadre", "isole",
         "doublon", "existence_non_attestee", "aucune"]
LABELS = {
    "zone_influence": "zone d'influence (« source requise »)",
    "hommage": "hommage dans la chaîne",
    "sans_ligne": "sans ligne d'un ouvrage sur le détenteur",
    "lien_sans_source": "lien sans source dans la chaîne",
    "par_district": "rattachée par le district",
    "sommet_hors_cadre": "sommet hors du cadre",
    "isole": "lieu isolé parmi ses voisins",
    "doublon": "deux fiches pour un lieu",
    "existence_non_attestee": "existence non attestée à l'année",
    "aucune": "aucune faiblesse mesurée",
}
MAX_LEVEL = 12


def say(message):
    """One dated line in the research journal the dev follows (copied from research_log.py, never imported)."""
    day = os.environ.get("ATLAS_DAY") or datetime.date.today().isoformat()
    path = os.environ.get("ATLAS_JOURNAL") or "%s/workspaces/bulk-entry/research-log/%s.log" % (ARCHIVE, day)
    line = "%s  [%s]  %s" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), os.environ.get("ATLAS_WHO", "historien"), message)
    print(line, flush=True)
    try:
        with open(path, "a", encoding="utf-8") as out:
            out.write(line + "\n")
    except OSError:
        pass


def covers(start, end, year):
    """count_chains.py's rule: start <= year <= end, an empty end being the start; False without a start."""
    return start is not None and start <= year <= (end if end is not None else start)


def slug(text):
    """A file-safe name: « Royaume-Uni » -> « royaume-uni »."""
    t = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-") or "sans-pays"


def km(a, b):
    """The distance in km between two (lon, lat)."""
    lon1, lat1, lon2, lat2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 6371 * 2 * math.asin(min(1, math.sqrt(h)))


def read_frames(archive, year):
    """The union of the year's frames (every <year>/<zone>/resultats/cadre.tsv but the correction's own).

    Returns:
        tuple[collections.OrderedDict, list[str]]: {qid: {name, keys, maps, zones}} and the files read.
    """
    out, files = collections.OrderedDict(), []
    for path in sorted(glob.glob(os.path.join(archive, "workspaces/find-sources/%d/*/resultats/cadre.tsv" % year))):
        zone = path.split(os.sep)[-3]
        if zone == ZONE or zone.startswith("._"):
            continue
        files.append(path)
        with open(path, encoding="utf-8") as f:
            for row in csv.DictReader(f, delimiter="\t"):
                q = (row.get("polity_qid") or "").strip()
                if not re.fullmatch(r"Q\d+", q):
                    continue
                e = out.setdefault(q, {"name": (row.get("polity_name") or q).strip(), "keys": [], "maps": [], "zones": []})
                for k in (row.get("regions_or_districts") or "").split(","):
                    k = k.strip()
                    if k and not k.startswith("(") and k not in e["keys"]:
                        e["keys"].append(k)
                m = (row.get("source_maps") or "").strip()
                if m and m not in e["maps"]:
                    e["maps"].append(m)
                if zone not in e["zones"]:
                    e["zones"].append(zone)
    return out, files


def read_old_lots(archive, year):
    """The places of the year's older lots, by QID: what the historian already tagged from the maps (expectedMacro*, region)."""
    out = {}
    for path in sorted(glob.glob(os.path.join(archive, "workspaces/find-sources/%d/*/travail/lots/*.json" % year))):
        if os.path.basename(path).startswith("._") or path.split(os.sep)[-4] == ZONE:
            continue
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, ValueError):
            continue
        for p in (data.get("places") if isinstance(data, dict) else data) or []:
            if isinstance(p, dict) and p.get("qid"):
                keep = {k: p[k] for k in ("region", "expectedMacroQid", "expectedMacroPolity", "note") if p.get(k)}
                keep["_lot"] = "%s/%s" % (path.split(os.sep)[-4], os.path.basename(path)[:-5])
                out.setdefault(p["qid"], keep)
    return out


def measure(con, year, frame_qids):
    """Every sheet of the year with what it rests on.

    Args:
        con (sqlite3.Connection): the base, read-only.
        year (int): the year.
        frame_qids (set[str] | None): the frame's polities; None when the year has no frame.

    Returns:
        list[dict]: one per sheet: id, place, name, qid, lon, lat, country, region, holder, title, chain, top, lines,
        weaknesses (in ORDER), support (the plan's column).
    """
    con.row_factory = sqlite3.Row
    people = {r["id"]: r["name"] for r in con.execute("select id, name from people")}
    terr = {r["id"]: (r["name"], r["wikidata"]) for r in con.execute("select id, name, wikidata from territories")}
    titles = {}
    for r in con.execute("select * from titles where deleted_at is null"):
        name, qid = terr.get(r["territory_id"], (None, None))
        titles[r["id"]] = {"id": r["id"], "label": r["label"], "person": people.get(r["person_id"]), "territory": name,
                           "qid": qid, "sovereign": bool(r["sovereign"])}
    sources = {r["id"]: (r["kind"], r["title"], r["author"]) for r in con.execute("select id, kind, title, author from sources")}
    llines = collections.Counter(r[0] for r in con.execute("select _parent_id from hierarchy_links_lines"))
    links = collections.defaultdict(list)
    for r in con.execute("select * from hierarchy_links where deleted_at is null"):
        if covers(r["date_start_year"], r["date_end_year"], year):
            links[r["vassal_id"]].append({"id": r["id"], "suzerain": r["suzerain_id"], "nature": r["nature"] or "effective",
                                          "lines": llines[r["id"]]})
    lines = collections.defaultdict(list)
    for r in con.execute('select t._parent_id, t.subject, t.source_id, t."where", t.quotation, t.by_district, '
                         't.holder_name from place_periods_testimonies t'):
        kind, title, author = sources.get(r["source_id"], (None, None, None))
        lines[r["_parent_id"]].append({"sujet": r["subject"], "kind": kind, "oeuvre": title or "", "auteur": author or "",
                                       "ou": r["where"] or "", "citation": (r["quotation"] or "")[:300],
                                       "par_district": bool(r["by_district"]), "detenteur": r["holder_name"] or ""})
    sheets = []
    for r in con.execute(
            "select pp.id, pp.place_id, pp.holder_name, pp.holder_qid, pp.holder_title_id, p.name, p.wikidata, p.location, "
            "p.country_name, p.region_name from place_periods pp join places p on p.id = pp.place_id "
            "where pp.deleted_at is null and p.deleted_at is null and pp.date_start_year = ? order by pp.id", (year,)):
        try:
            lon, lat = json.loads(r["location"])["coordinates"][:2]
        except (TypeError, ValueError, KeyError):
            lon = lat = None
        mine = lines.get(r["id"], [])
        held = [x for x in mine if x["sujet"] == "holder"]
        other = [x for x in mine if x["sujet"] != "holder"]
        required = [x for x in held if "source requise" in (x["citation"] + " " + x["ou"]).lower()]
        work_held = [x for x in held if x["kind"] in WORKS and x not in required]
        weak = []
        if [x for x in work_held if not x["par_district"]]:
            support = "citation sur la ville"
        elif work_held:
            support = "par le district"
            weak.append("par_district")
        elif required:
            support = "zone d'influence"
            weak.append("zone_influence")
        else:
            support = "Wikipédia ou carte seule" if held else "aucune ligne"
            weak.append("sans_ligne")
        if not [x for x in other if x["kind"] in WORKS]:
            weak.append("existence_non_attestee")
        chain, top, seen, tid = [], None, set(), r["holder_title_id"]
        t = titles.get(tid)
        for _ in range(MAX_LEVEL):
            if t is None or t["id"] in seen:
                if t is not None:
                    chain.append({"boucle": t["label"]})
                break
            seen.add(t["id"])
            if t["sovereign"]:
                top = {"qid": t["qid"], "nom": t["territory"], "titre": t["label"]}
                break
            ls = links.get(t["id"], [])
            if not ls:
                chain.append({"titre": t["label"], "lien": None, "etat": "sans suzerain à l'année"})
                break
            ln = ls[0]
            up = titles.get(ln["suzerain"])
            chain.append({"titre": t["label"], "lien": up["label"] if up else None, "nature": ln["nature"],
                          "lignes": ln["lines"], "lectures": len(ls)})
            if ln["nature"] == "homage" and "hommage" not in weak:
                weak.append("hommage")
            if not ln["lines"] and "lien_sans_source" not in weak:
                weak.append("lien_sans_source")
            t = up
        if top is None and t is None and not chain and r["holder_qid"]:
            # no title (the territory mode, before 800): the holder named on the sheet is the polity itself
            top = {"qid": r["holder_qid"], "nom": r["holder_name"], "titre": None}
        if top and frame_qids is not None and top["qid"] not in frame_qids:
            weak.append("sommet_hors_cadre")
        holder = r["holder_name"] or (titles[r["holder_title_id"]]["person"] if r["holder_title_id"] in titles else None)
        sheets.append({"id": r["id"], "place": r["place_id"], "name": r["name"], "qid": r["wikidata"], "lon": lon, "lat": lat,
                       "country": r["country_name"] or "", "region": r["region_name"] or "", "holder": holder,
                       "holderQid": r["holder_qid"], "titleId": r["holder_title_id"],
                       "title": titles[r["holder_title_id"]]["label"] if r["holder_title_id"] in titles else None,
                       "territory": titles[r["holder_title_id"]]["territory"] if r["holder_title_id"] in titles else None,
                       "territoryQid": titles[r["holder_title_id"]]["qid"] if r["holder_title_id"] in titles else None,
                       "chain": chain, "top": top, "lines": mine, "support": support, "weak": weak})
    mark_isolated(sheets)
    by_place = collections.Counter(s["place"] for s in sheets)
    for s in sheets:
        if by_place[s["place"]] > 1:
            s["weak"].append("doublon")
        s["weak"] = sorted(set(s["weak"]), key=ORDER.index) or ["aucune"]
    return sheets


def mark_isolated(sheets, radius=50.0, share=0.8, least=3):
    """« isole »: at least `least` neighbours within `radius` km with a known top, more than `share` of them under another."""
    grid = collections.defaultdict(list)
    for s in sheets:
        if s["lon"] is not None and s["top"] and s["top"].get("qid"):
            grid[(int(s["lon"] * 2), int(s["lat"] * 2))].append(s)
    for s in sheets:
        if s["lon"] is None or not (s["top"] and s["top"].get("qid")):
            continue
        gx, gy = int(s["lon"] * 2), int(s["lat"] * 2)
        near = [o for dx in (-1, 0, 1) for dy in (-1, 0, 1) for o in grid.get((gx + dx, gy + dy), [])
                if o is not s and o["place"] != s["place"] and km((s["lon"], s["lat"]), (o["lon"], o["lat"])) <= radius]
        if len(near) >= least and sum(1 for o in near if o["top"]["qid"] != s["top"]["qid"]) > share * len(near):
            s["weak"].append("isole")


def base_of(sheets):
    """The « base » a hunt reads for one place (one sheet, or two for a duplicate): a hypothesis, never a proof."""
    out = []
    for s in sheets:
        out.append({"ficheId": s["id"], "detenteur": s["holder"], "detenteurQid": s["holderQid"], "titre": s["title"],
                    "titreId": s["titleId"], "appui": s["support"], "chaine": s["chain"], "sommet": s["top"],
                    "lignes": [{k: x[k] for k in ("sujet", "kind", "oeuvre", "ou", "citation", "par_district")} for x in s["lines"][:8]],
                    "faiblesses": s["weak"]})
    first = out[0]
    if len(out) > 1:
        first = dict(first, autres_fiches=out[1:])
        first["faiblesses"] = sorted(set(sum((o["faiblesses"] for o in out), [])), key=ORDER.index)
    first["avertissement"] = "ce que dit la base : une hypothèse, jamais une preuve ; confirmée seulement par un ouvrage lu et jugé"
    return first


def build_places(sheets, old):
    """One lot place per place of the base (its sheets of the year together), the base and the older tags attached."""
    by_place = collections.OrderedDict()
    for s in sheets:
        by_place.setdefault(s["place"], []).append(s)
    places = []
    for group in by_place.values():
        s = group[0]
        p = {"qid": s["qid"], "name": s["name"], "lon": s["lon"], "lat": s["lat"], "pays": s["country"],
             "region_moderne": s["region"], "base": base_of(group)}
        tag = old.get(s["qid"]) if s["qid"] else None
        if tag:
            for k in ("region", "expectedMacroQid", "expectedMacroPolity"):
                if tag.get(k):
                    p[k] = tag[k]
            p["note"] = ("lot d'origine %s ; %s" % (tag["_lot"], tag.get("note") or "")).strip(" ;")
        places.append(p)
    return places


def power_of(p):
    """The power a place is grouped under: the frame's expected polity when the maps gave it, else the top of the base's
    chain, else the base's holder; « sans pouvoir » when the base holds none. Returns (key, name)."""
    b = p.get("base") or {}
    top = b.get("sommet") or {}
    if p.get("expectedMacroQid"):
        return p["expectedMacroQid"], p.get("expectedMacroPolity") or p["expectedMacroQid"]
    if top.get("qid") or top.get("nom"):
        return top.get("qid") or slug(top.get("nom")), top.get("nom") or top.get("qid")
    if b.get("detenteurQid") or b.get("detenteur"):
        return b.get("detenteurQid") or slug(b.get("detenteur")), b.get("detenteur") or b.get("detenteurQid")
    return "sans-pouvoir", "sans pouvoir"


def split_near(places, k):
    """Cut places into k groups of near-equal size, near places together: the wider spread (longitude or latitude) cut
    at the share of the groups on each side, again on each side (places without coordinates last, in their order)."""
    if k <= 1 or len(places) <= 1:
        return [places]
    located = [p for p in places if p.get("lon") is not None and p.get("lat") is not None]
    blind = [p for p in places if p not in located]
    if len(located) >= 2:
        lons, lats = [p["lon"] for p in located], [p["lat"] for p in located]
        axis = "lon" if (max(lons) - min(lons)) * math.cos(math.radians(sum(lats) / len(lats))) >= max(lats) - min(lats) else "lat"
        located = sorted(located, key=lambda p: (p[axis], p["name"]))
    ordered = located + blind
    k1 = k // 2
    cut = int(round(len(ordered) * k1 / float(k)))
    return split_near(ordered[:cut], k1) + split_near(ordered[cut:], k - k1)


def centre(ps):
    pts = [(p["lon"], p["lat"]) for p in ps if p.get("lon") is not None and p.get("lat") is not None]
    return (sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts)) if pts else None


def make_lots(places, size, rare=4):
    """Lots of at most `size` places of ONE power (bilan of 2026-12-15: lots by modern country mixed Ctesiphon, Tipaza and
    Castulo), near places together, as even as can be: a power of n places makes ceil(n / size) lots. A power with fewer
    than `rare` places in the whole year joins the nearest lot (said in the place's note). Never two places of one name
    in a lot (the hunt knows a place by its name). The modern country only names the lot (the most frequent one).

    Returns:
        list[dict]: {lot, mode, faiblesse, pouvoir, pays, places}, the most fragile first (a lot ranked by its most
        fragile place).
    """
    groups = collections.OrderedDict()
    names = {}
    for p in places:
        key, name = power_of(p)
        groups.setdefault(key, []).append(p)
        names.setdefault(key, name)
    chunks, strays = [], []
    for key, ps in groups.items():
        if len(ps) < rare and len(groups) > 1:
            strays += [(key, p) for p in ps]
            continue
        for part in split_near(ps, int(math.ceil(len(ps) / float(size)))):
            chunks.append([key, part])
    if not chunks:
        chunks = [[k, [p]] for k, p in strays]
        strays = []
    homeless = []
    for key, p in strays:
        here = (p["lon"], p["lat"]) if p.get("lon") is not None and p.get("lat") is not None else None

        def dist(c):
            mid = centre(c[1])
            return km(here, mid) if (here and mid) else 1e9
        room = [c for c in chunks if len(c[1]) < size and p["name"] not in {x["name"] for x in c[1]}]
        if not room:
            homeless.append((key, p))
            continue
        target = min(room, key=dist)
        p["note"] = ("%s ; pouvoir rare dans la base (%s) : rattaché au lot voisin de %s" % (
            p.get("note") or "", names[key], names[target[0]])).strip(" ;")
        target[1].append(p)
    if homeless:
        # no lot near has room: the rare powers together, near places together, said on each place
        names["pouvoirs-rares"] = "pouvoirs rares"
        ps = []
        for key, p in homeless:
            p["note"] = ("%s ; pouvoir rare dans la base (%s) : lot des pouvoirs rares" % (p.get("note") or "", names[key])).strip(" ;")
            ps.append(p)
        for part in split_near(ps, int(math.ceil(len(ps) / float(size)))):
            chunks.append(["pouvoirs-rares", part])
    # two places of one name in a lot: the second goes to the smallest lot of its power without that name, else its own
    fixed = []
    for key, ps in chunks:
        seen, keep, out = set(), [], []
        for p in ps:
            (out if p["name"] in seen else keep).append(p)
            seen.add(p["name"])
        fixed.append([key, keep])
        for p in out:
            homes = [c for c in fixed if c[0] == key and p["name"] not in {x["name"] for x in c[1]}]
            if homes:
                min(homes, key=lambda c: len(c[1]))[1].append(p)  # the smallest, a place over `size` at worst
            else:
                fixed.append([key, [p]])
    out, counter = [], collections.Counter()
    for key, ps in sorted(fixed, key=lambda c: (min(ORDER.index(p["base"]["faiblesses"][0]) for p in c[1]), slug(names[c[0]]))):
        if not ps:
            continue
        weak = min((p["base"]["faiblesses"][0] for p in ps), key=ORDER.index)
        countries = collections.Counter(slug(p["pays"]) for p in ps if p.get("pays"))
        country = countries.most_common(1)[0][0] if countries else "sans-pays"
        stem = "c-%s-%s" % (slug(names[key])[:40].strip("-"), country)
        counter[stem] += 1
        out.append({"lot": "%s-%02d" % (stem, counter[stem]), "mode": "correction", "faiblesse": weak,
                    "pouvoir": names[key], "pays": country, "places": ps})
    return out


def territory_lots(sheets, size, old=None):
    """The lots of territories (REPO-782): the territories that hold the year's towns — the fiefs — grouped by power,
    the deepest first, so that their climbs fill the year's relevé before the lots of towns run, and each town lot meets
    its territory at the first rung (the junction). The territories above the fiefs are not listed: a fief's climb
    reaches them, and the next fief joins it there.

    Measured on the base's titles until the base holds the dependency periods (CMS-775, 776): a fief is the territory of
    a sheet's title, its depth the number of rungs of the base's chain above it — a hypothesis, never a proof, as
    everything the base says.

    Args:
        sheets (list[dict]): measure()'s sheets.
        size (int): the most territories in a lot.
        old (dict | None): read_old_lots(), the maps' expected polities by QID.

    Returns:
        list[dict]: {lot, mode « correction », faiblesse « territoires », pouvoir, pays, places [], territories: [{territory,
        titleId, qid, holder, expectedMacroQid, expectedMacroPolity, note}]}, the deepest power first.
    """
    fiefs = collections.OrderedDict()
    for s in sheets:
        if not s.get("territory"):
            continue
        f = fiefs.setdefault(s["territory"], {"territory": s["territory"], "titleId": s["titleId"], "qid": s.get("territoryQid"),
                                              "holder": s["holder"], "towns": [], "depth": len(s["chain"]), "top": s["top"]})
        f["towns"].append(s)
    lots, counter = [], collections.Counter()
    groups = collections.OrderedDict()
    for f in fiefs.values():
        top = f["top"] or {}
        key = top.get("qid") or slug(top.get("nom") or "sans-pouvoir")
        groups.setdefault(key, {"name": top.get("nom") or "sans pouvoir", "fiefs": []})["fiefs"].append(f)
    ranked = sorted(groups.values(), key=lambda g: (-max(f["depth"] for f in g["fiefs"]), slug(g["name"])))
    for g in ranked:
        fs = sorted(g["fiefs"], key=lambda f: (-f["depth"], -len(f["towns"]), slug(f["territory"])))
        for i in range(0, len(fs), size):
            part = fs[i:i + size]
            countries = collections.Counter(slug(t["country"]) for f in part for t in f["towns"] if t["country"])
            country = countries.most_common(1)[0][0] if countries else "sans-pays"
            stem = "t-%s-%s" % (slug(g["name"])[:40].strip("-"), country)
            counter[stem] += 1
            entries = []
            for f in part:
                tag = (old or {}).get(f["qid"]) if f["qid"] else None
                tag = tag or next(((old or {}).get(t["qid"]) for t in f["towns"] if t["qid"] and (old or {}).get(t["qid"])), None) or {}
                entries.append({"territory": f["territory"], "titleId": f["titleId"], "qid": f["qid"], "holder": f["holder"],
                                "expectedMacroQid": tag.get("expectedMacroQid"), "expectedMacroPolity": tag.get("expectedMacroPolity"),
                                "note": "la base : %d ville(s) sous lui (%s), %d cran(s) au-dessus dans sa chaîne — une hypothèse, jamais une preuve" % (
                                    len({t.get("place", t["name"]) for t in f["towns"]}),
                                    ", ".join(sorted({t["name"] for t in f["towns"]})[:5]), f["depth"])})
            lots.append({"lot": "%s-%02d" % (stem, counter[stem]), "mode": "correction", "faiblesse": "territoires",
                         "pouvoir": g["name"], "pays": country, "places": [], "territories": entries})
    return lots


def table(sheets, year, frame_files):
    """The bilan in French, as the plan's table."""
    n = len(sheets) or 1
    sup = collections.Counter(s["support"] for s in sheets)
    weak = collections.Counter(w for s in sheets for w in s["weak"])
    L = ["# Bilan de la base, %d (lu le %s, en lecture seule)" % (year, datetime.date.today().isoformat()), "",
         "%d fiches commencent en %d (non supprimées)." % (len(sheets), year), "",
         "| appui du détenteur | fiches | part |", "|---|---|---|"]
    for k in ("citation sur la ville", "par le district", "zone d'influence", "Wikipédia ou carte seule", "aucune ligne"):
        L.append("| %s | %d | %d %% |" % (k, sup[k], round(100.0 * sup[k] / n)))
    L += ["", "| faiblesse | fiches |", "|---|---|"]
    for k in ORDER:
        if weak[k]:
            L.append("| %s | %d |" % (LABELS[k], weak[k]))
    L.append("")
    outside = collections.Counter((s["top"] or {}).get("nom") or "?" for s in sheets if "sommet_hors_cadre" in s["weak"])
    if outside:
        L += ["Sommets hors du cadre (un cadre incomplet, ou de vraies enclaves : à lire par l'historien) :", ""]
        L += ["- %s : %d fiches" % kv for kv in outside.most_common(40)]
        L.append("")
    if frame_files:
        L.append("Cadre de l'année (union des cadres des zones) : " + ", ".join(os.path.relpath(f, os.path.dirname(os.path.dirname(os.path.dirname(f)))) for f in frame_files) + ".")
    else:
        L.append("**Cadre absent** : aucune zone de %d n'a de `cadre.tsv`. « Sommet hors du cadre » n'est pas mesuré, et "
                 "les lots ne se chassent pas avant que l'historien écrive `resultats/cadre.tsv` d'après la cartothèque." % year)
    return "\n".join(L) + "\n"


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    opts = {a for a in argv if a.startswith("--")}

    def val(name, default):
        return argv[argv.index(name) + 1] if name in argv and argv.index(name) + 1 < len(argv) else default
    for name in ("--taille", "--db", "--archive"):
        if name in argv:
            args.remove(val(name, None))
    if len(args) != 1 or not re.fullmatch(r"\d{2,4}", args[0]):
        print(__doc__, file=sys.stderr)
        return 2
    year, size = int(args[0]), int(val("--taille", "13"))
    archive, db = val("--archive", ARCHIVE), val("--db", DB)
    out_root = os.path.join(archive, "TMP", "bilan-essai") if "--essai" in opts else os.path.join(archive, "workspaces", "find-sources")
    zone_dir = os.path.join(out_root, str(year), ZONE)
    lots_dir = os.path.join(zone_dir, "travail", "lots")
    existing = sorted(f for f in glob.glob(os.path.join(lots_dir, "*.json")) if not os.path.basename(f).startswith("._"))
    if existing and "--refaire" not in opts:
        print("ERREUR : %d lots de correction déjà écrits dans %s ; --refaire pour les réécrire (ceux dont la chasse a commencé sont gardés)."
              % (len(existing), lots_dir), file=sys.stderr)
        return 1
    try:
        con = sqlite3.connect("file:%s?mode=ro" % db, uri=True)
        con.execute("select 1 from place_periods limit 1")
    except sqlite3.Error as e:
        print("ERREUR : base illisible (%s) : %s" % (db, e), file=sys.stderr)
        return 1
    frames, frame_files = read_frames(archive, year)
    sheets = measure(con, year, set(frames) if frames else None)
    places = build_places(sheets if "--toutes" in opts else [s for s in sheets if s["weak"] != ["aucune"]], read_old_lots(archive, year))
    lots = make_lots(places, size)
    if "--territoires" in opts:
        # the lots of territories first: their climbs fill the year's relevé, the towns join them at the first rung
        lots = territory_lots(sheets, size, read_old_lots(archive, year)) + lots
    os.makedirs(lots_dir, exist_ok=True)
    os.makedirs(os.path.join(zone_dir, "resultats"), exist_ok=True)
    started = {os.path.basename(os.path.dirname(p)) for p in glob.glob(os.path.join(zone_dir, "travail", "chasse", "*", "etat.json"))}
    kept = 0
    for lot in lots:
        path = os.path.join(lots_dir, lot["lot"] + ".json")
        if lot["lot"] in started:
            kept += 1
            continue
        with open(path + ".tmp", "w", encoding="utf-8") as f:
            json.dump(lot, f, ensure_ascii=False, indent=1)
        os.replace(path + ".tmp", path)
    res = os.path.join(zone_dir, "resultats")
    with open(os.path.join(res, "bilan.md"), "w", encoding="utf-8") as f:
        f.write(table(sheets, year, frame_files))
    with open(os.path.join(res, "bilan.tsv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(["fiche", "lieu", "qid", "pays", "detenteur", "appui", "sommet", "faiblesses"])
        for s in sheets:
            w.writerow([s["id"], s["name"], s["qid"] or "", s["country"], s["holder"] or "", s["support"],
                        (s["top"] or {}).get("nom") or "", ",".join(s["weak"])])
    with open(os.path.join(res, "lots-ordre.tsv"), "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="\t")
        w.writerow(["rang", "lot", "faiblesse", "pouvoir", "pays", "lieux"])
        for i, lot in enumerate(lots, 1):
            w.writerow([i, lot["lot"], lot["faiblesse"], lot["pouvoir"], lot["pays"], len(lot["places"]) + len(lot.get("territories") or [])])
    cadre_path = os.path.join(res, "cadre.tsv")
    if frames and not os.path.exists(cadre_path):
        with open(cadre_path, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, delimiter="\t")
            w.writerow(["polity_qid", "polity_name", "regions_or_districts", "source_maps"])
            for q, e in frames.items():
                w.writerow([q, e["name"], ", ".join(e["keys"]), " ; ".join(e["maps"]) + " (cadres de : %s)" % ", ".join(e["zones"])])
    if not frames:
        with open(os.path.join(res, "CADRE-A-ECRIRE.md"), "w", encoding="utf-8") as f:
            f.write("# %d : le cadre est à écrire\n\nAucune zone de %d n'a de `cadre.tsv`. La chasse ne lance pas ces lots avant "
                    "que l'historien écrive `resultats/cadre.tsv` ici (colonnes polity_qid, polity_name, regions_or_districts, "
                    "source_maps), d'après les cartes de la cartothèque (`cartes/cartotheque/%d/`), jamais d'après la base.\n" % (year, year, year))
    weak = collections.Counter(w for s in sheets for w in s["weak"])
    say("BILAN %d : %d fiches lues (lecture seule), %d lieux en %d lots de correction (%s)%s ; %s" % (
        year, len(sheets), len(places), len(lots), ", ".join("%s %d" % (k, weak[k]) for k in ORDER if weak[k]),
        (" ; %d lots gardés, leur chasse a commencé" % kept) if kept else "",
        "cadre : %d pouvoirs" % len(frames) if frames else "CADRE ABSENT, lots non chassables avant le cadre"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
