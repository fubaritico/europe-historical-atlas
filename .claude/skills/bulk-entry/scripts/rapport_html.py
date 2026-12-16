#!/usr/bin/env python3
"""The report of a research, as one HTML page the dev reads and answers (no JSON, no tool needed to open it).

  python3 -I rapport_html.py <year> <zone>

Reads, under /Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/ :
  resultats/saisie.json        the sheets to enter (a list, written by build_saisie.py) — required
  resultats/cadre.tsv          the macro-frame of the cartotheque (optional)
  travail/reports/*.json       the researchers' reports, re-audited here by audit_lot.py (optional)
  travail/a-lire.jsonl         the books still to read (optional)
  resultats/carte-dessinee.json  where the zone's drawn map is (optional): a mini-map in each card, the city dotted
Writes resultats/rapport.html and nothing else; reads nothing of the CMS. Exit 1 when saisie.json is missing or is not
a list.

The page (the dev, 2026-12-10: "put yourself in the place of the person who reads this — do you think I want a
slab of text?"): the counts on top; then one card a city — its three sources in one table (the books, the base, the
drawn map), the action to take in plain words, and, where the choice is the dev's, buttons he ticks; a bar at the
bottom copies or downloads his choices (kept in the browser between two openings) so he answers in one gesture.
Then the frame, the audits, the books still to read.

Since 2026-12-15 (the dev: a pass is made of rejected elements, not rejected whole): a town build_saisie.py holds back
(action « à décider ») is a choice of the dev's card like the others, with what holds it back (the audit's or the
judge's error in plain words, the hunt's questions still open) and what the hunt read on it, partial quotations
included — shown, never entered. Above the cities, the gauge: what the passes consumed (chasse.py's measure in
travail/chasse/<lot>/etat.json), by role and by lot — calls, model time, tokens. The plan's quota is not in it: claude
-p does not give it (/usage does). A zone of correction (bilan_base.py) reads the same; the drawn map stays optional.
"""
import csv
import datetime
import glob
import html
import json
import math
import os
import pathlib
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audit_lot import audit_report  # noqa: E402
import blocages  # noqa: E402

# One sovereign state may carry several QIDs in the base and the reports (the crown, its kingdoms): each group counts as
# one state when two chains are compared. Extend it when a research meets a new one.
STATE_GROUPS = (
    ("Castille", {"Q217196", "Q179293", "Q175276"}),
    ("Aragon", {"Q199442", "Q204920", "Q142417", "Q836676", "Q1233672"}),
    ("France", {"Q70972"}),        # the base's « royaume de France »; it sat in Aragon's group by mistake until 2026-12-11
    ("Portugal", {"Q45670"}),
    ("Navarre", {"Q200262"}),
    ("Grenade", {"Q238445"}),
)
PALETTE = ("#b03a2e", "#c99a06", "#2e7d32", "#6a1b9a", "#00838f", "#1565c0", "#ad1457", "#5d4037", "#37474f", "#e65100")

# The kinds of city, in the order of the page and of the cards on top: (key, card label).
KINDS = (
    ("choix", "Choix du dev nécessaire"),
    ("auto", "Corrigées selon les livres"),
    ("juste", "Déjà justes"),
    ("corbeille", "À la corbeille (n'existaient pas)"),
)

# The dev chooses one of the columns he reads (the dev, 2026-12-10: "I read the columns, I read the map, I choose"),
# or to search further. « 1. Les livres » is offered only when something was read.
BOOKS, BASE, MAP, MORE = "1. Les livres", "2. La base", "3. La carte dessinée", "Chercher encore"


def options_for(read_state: str) -> tuple:
    """The dev's options: the columns that hold an answer, then « Chercher encore ».

    Args:
        read_state (str): the state read in the books ('' when nothing read).

    Returns:
        tuple[str, ...]: the options, in the order of the columns.
    """
    return ((BOOKS,) if read_state else ()) + (BASE, MAP, MORE)


CSS = """
body{font:16px/1.5 Georgia,serif;max-width:62rem;margin:2rem auto 6rem;padding:0 1rem;color:#222;background:#faf8f3}
h1{font-size:1.6rem;margin-bottom:.2rem}h2{margin-top:2.2rem;border-bottom:2px solid #c9b88f;padding-bottom:.2rem}
.sub{color:#666;margin-top:0}.cards{display:flex;flex-wrap:wrap;gap:.6rem;margin:1rem 0}
.card{background:#fff;border:1px solid #d9cfb4;border-radius:8px;padding:.5rem .9rem;min-width:8rem;cursor:pointer}
.card b{display:block;font-size:1.6rem}.card span{font-size:.85rem;color:#555}.card.choix{border:2px solid #c62828}
.legend{font-size:.85rem;color:#555;margin:.4rem 0 1rem}
.tag{display:inline-block;font-size:.75rem;border-radius:4px;padding:0 .4rem;background:#eee;margin-left:.4rem;font-weight:normal}
.tag.frag{background:#ffe3b3}.tag.border{background:#f8d0d0}
.city{background:#fff;border:1px solid #e2d9c0;border-left:6px solid #2e7d32;border-radius:6px;padding:.5rem .9rem;margin:.9rem 0}
.city.choix{border-left-color:#c62828}.city.auto{border-left-color:#1565c0}.city.corbeille{border-left-color:#757575}
.where{display:grid;grid-template-columns:1fr 13rem;gap:.8rem;align-items:start}svg.mini{width:13rem;height:auto;background:#eef3f7;border:1px solid #d9cfb4;border-radius:4px}
.city h3{margin:.2rem 0 .5rem;font-size:1.1rem}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #e2d9c0;padding:.3rem .5rem;text-align:left;vertical-align:top;font-size:.9rem}
table.cmp{table-layout:fixed}table.cmp th{background:#f3eedf;font-size:.85rem}table.cmp tr th:first-child{width:9rem}
td.sov{color:#fff;font-weight:bold}td.none{color:#888;font-style:italic}td.na{color:#bbb}
.action{margin:.6rem 0 .2rem;font-size:1rem}.action b{color:#b71c1c}
.choices{background:#fdf3f3;border-radius:6px;padding:.4rem .7rem;margin:.4rem 0}
.choices label{display:block;cursor:pointer;padding:.15rem 0}.choices input[type=text]{width:100%;margin-top:.3rem;padding:.3rem}
.why{font-size:.85rem;color:#555;margin:.3rem 0}
details{margin:.3rem 0}summary{cursor:pointer;color:#555;font-size:.9rem}
blockquote{margin:.4rem 0 .6rem 0;padding:.3rem .8rem;border-left:3px solid #c9b88f;background:#fbf8ef;font-size:.9rem}
.src{font-size:.8rem;color:#555}.hidden{display:none}
.held{background:#fff4e5;border-radius:6px;padding:.3rem .7rem;margin:.4rem 0;font-size:.9rem}.held ul{margin:.2rem 0;padding-left:1.2rem}
.gauge{display:flex;height:1.1rem;border-radius:5px;overflow:hidden;background:#eee;margin:.4rem 0}.gauge span{display:block;height:100%}
#bar{position:fixed;left:0;right:0;bottom:0;background:#2b2b2b;color:#fff;padding:.6rem 1rem;display:flex;gap:1rem;align-items:center;justify-content:center}
#bar button{font:inherit;padding:.3rem .8rem;border-radius:5px;border:0;cursor:pointer}#bar label{cursor:pointer}
"""

SCRIPT = """
var KEY='choix-'+document.body.dataset.zone, store=JSON.parse(localStorage.getItem(KEY)||'{}');
var cities=[].slice.call(document.querySelectorAll('.city.choix'));
function save(){localStorage.setItem(KEY,JSON.stringify(store));count();}
function count(){var n=cities.filter(function(c){return store[c.dataset.city]&&store[c.dataset.city].choice;}).length;
 document.getElementById('done').textContent=n+' / '+cities.length+' choix faits';}
cities.forEach(function(c){var name=c.dataset.city, s=store[name]||{};
 c.querySelectorAll('input[type=radio]').forEach(function(r){r.checked=(s.choice===r.value);
  r.addEventListener('change',function(){store[name]=store[name]||{};store[name].choice=r.value;save();});});
 var note=c.querySelector('input[type=text]');note.value=s.note||'';
 note.addEventListener('input',function(){store[name]=store[name]||{};store[name].note=note.value;save();});});
function text(){return cities.map(function(c){var s=store[c.dataset.city]||{};
 return c.dataset.city+' : '+(s.choice||'(pas encore choisi)')+(s.note?' — '+s.note:'');}).join('\\n');}
document.getElementById('copy').onclick=function(){navigator.clipboard.writeText(text()).then(function(){
 document.getElementById('copy').textContent='Copié ✔';});};
document.getElementById('dl').onclick=function(){var a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify({zone:document.body.dataset.zone,choix:store},null,1)],{type:'application/json'}));
 a.download='choix-'+document.body.dataset.zone+'.json';a.click();};
document.getElementById('only').onchange=function(e){document.querySelectorAll('.city').forEach(function(c){
 c.classList.toggle('hidden',e.target.checked&&!c.classList.contains('choix'));});};
document.querySelectorAll('.card[data-kind]').forEach(function(k){k.onclick=function(){
 var first=document.querySelector('.city.'+k.dataset.kind);if(first)first.scrollIntoView({behavior:'smooth'});};});
count();
"""


def esc(value) -> str:
    """Escape a value for HTML.

    Args:
        value (Any): anything; None becomes an empty string.

    Returns:
        str: the HTML-escaped text.
    """
    return html.escape("" if value is None else str(value))


# The names of the states the page shows, by QID (filled by build_page from the cadre and the records: a QID alone
# told the dev nothing, 2026-12-15).
NAMES = {}


def shown(state: str) -> str:
    """A state as the dev reads it: its name when one is known, else itself."""
    return NAMES.get(state, state)


def state_of(qid) -> str:
    """The state a QID belongs to, for comparing two chains.

    Args:
        qid (str | None): a polity's QID.

    Returns:
        str: the group's name, the QID itself outside every group, '' for None.
    """
    if not qid:
        return ""
    for name, qids in STATE_GROUPS:
        if qid in qids:
            return name
    return qid


def state_colour(state: str) -> str:
    """A stable colour for a state, so one state has one colour all through the page.

    Args:
        state (str): a state's name or QID; '' for none.

    Returns:
        str: a CSS colour; grey for none.
    """
    if not state:
        return "#9e9e9e"
    names = [n for n, _ in STATE_GROUPS]
    index = names.index(state) if state in names else len(names) + sum(map(ord, state))
    return PALETTE[index % len(PALETTE)]


def read_steps(chain) -> list:
    """The names of a chain read in the works, holder first, the sovereign polity last.

    Args:
        chain (list[dict] | None): links with 'lord', 'holdsOf'.

    Returns:
        list[str]: the names, each once.
    """
    names = []
    for link in chain or []:
        for key in ("lord", "holdsOf"):
            if link.get(key) and link[key] not in names:
                names.append(link[key])
    return names


def verdict(read_state: str, other_state: str) -> tuple:
    """Compare the sovereign read with another's (the base, the map).

    Args:
        read_state (str): the state read in the works ('' when nothing read).
        other_state (str): the state of the other chain ('' when it has none).

    Returns:
        tuple[str, str]: (css class, short French text).
    """
    if not read_state:
        return "unknown", "rien lu"
    if not other_state:
        return "unknown", "vide"
    if read_state == other_state:
        return "agree", "✔ même souverain"
    return "differ", "✖ autre souverain"


def states(rec: dict) -> tuple:
    """The three sovereigns of a city, as states.

    Args:
        rec (dict): a saisie record (topPolityQid, cmsChain, planQid, planState).

    Returns:
        tuple[str, str, str]: (read in the books, held by the base, drawn on the map), '' where there is none.
    """
    cms = rec.get("cmsChain") or []
    base = state_of(cms[-1].get("qid")) if cms else state_of(rec.get("baseHolderQid"))
    return (state_of(rec.get("topPolityQid")), base,
            state_of(rec.get("planQid")) or (rec.get("planState") or ""))


def situation(rec: dict) -> tuple:
    """What is to be done with a city, from its three sources — the dev's choice whenever the books contradict the
    map, the city lies near the map's border, or nothing was read.

    Args:
        rec (dict): a saisie record (existed, holder, nearBorder, and the fields of states()).

    Returns:
        tuple[str, str, tuple]: (kind — one of KINDS, the action in plain French, the options offered, empty when the
        action is decided).
    """
    read, base, plan = states(rec)
    if rec.get("action") == "à décider":
        why = sorted({b.get("label") for b in rec.get("blocages") or []} |
                     {"question restée ouverte : %s" % o.get("label") for o in rec.get("ouvertes") or []})
        return "choix", "Retenue, rien n'est saisi sans toi : %s. Quelle colonne garder ?" % " ; ".join(why), options_for(read or rec.get("holder") or "")
    if rec.get("existed") == "not-yet":
        return "corbeille", "La ville n'existait pas encore à cette date : sa fiche de l'année ira à la corbeille.", ()
    if not read:
        return "choix", "Aucun livre lu ne nomme son détenteur à cette date. Quelle colonne garder ?", options_for(read)
    if plan and read != plan:
        if base == read:
            return "choix", "Les livres et la base disent l'un, la carte dessinée l'autre. Quelle colonne a raison ?", options_for(read)
        return "choix", "Les livres disent l'un, la base et la carte autre chose. Quelle colonne a raison ?", options_for(read)
    if base != read:
        if rec.get("nearBorder"):
            return ("choix", "Les livres et la carte s'accordent contre la base, mais la ville est près de la frontière. "
                             "Quelle colonne a raison ?", options_for(read))
        return "auto", "La base est fausse : elle sera corrigée selon les livres.", ()
    return "juste", "Livres, base et carte d'accord : rien à changer, les citations seront ajoutées.", ()


def chain_table(rec: dict) -> str:
    """The city's three sources in one table, a column a source, a row a level (the dev, 2026-12-10: "three sources
    must fit in a table to be compared").

    Args:
        rec (dict): a saisie record (chain, holder, existed, cmsChain, topPolityQid, planQid, planState).

    Returns:
        str: HTML.
    """
    read_state, cms_state, plan_state = states(rec)
    if rec.get("existed") == "not-yet":
        read = None
    else:
        read = read_steps(rec.get("chain")) if rec.get("holder") else []
    cms = [c.get("name") for c in rec.get("cmsChain") or []] or ([rec["baseHolderName"]] if rec.get("baseHolderName") else [])

    def cell(steps, part):
        if not steps or (part == "holder" and len(steps) < 2):
            return "<td></td>"
        if part == "holder":
            return "<td>%s</td>" % esc(steps[0])
        return "<td>%s</td>" % "<br>".join(esc(s) for s in steps[1:-1])

    def top(steps, state, empty):
        if steps is None:
            return '<td class="none">n\'existait pas encore</td>'
        if not steps:
            return '<td class="none">%s</td>' % empty
        return '<td class="sov" style="background:%s">%s</td>' % (state_colour(state), esc(steps[-1]))

    plan_top = ('<td class="sov" style="background:%s">%s</td>' % (state_colour(plan_state), esc(shown(plan_state)))
                if plan_state else '<td class="none">—</td>')
    return ('<table class="cmp"><tr><th></th><th>1. Les livres</th><th>2. La base (CMS)</th><th>3. La carte dessinée</th></tr>'
            '<tr><th>Détenteur</th>%s%s<td class="na">—</td></tr>'
            '<tr><th>Au-dessus de lui</th>%s%s<td class="na">—</td></tr>'
            '<tr><th>Souverain</th>%s%s%s</tr></table>') % (
        cell(read, "holder"), cell(cms, "holder"), cell(read, "middle"), cell(cms, "middle"),
        top(read, read_state, "rien lu"), top(cms, cms_state, "vide"), plan_top)


def citations(rec: dict) -> str:
    """The quotations behind the city's reading, folded.

    Args:
        rec (dict): a saisie record (lines: subject, quote, work, where, kind).

    Returns:
        str: HTML; empty without a quotation.
    """
    lines = rec.get("lines") or []
    if not lines:
        return ""
    items = "".join('<blockquote>« %s »<div class="src">%s — %s, %s (%s)</div></blockquote>' % (
        esc(l.get("quote")), "existence" if l.get("subject") == "existence" else "détenteur", esc(l.get("work")),
        esc(l.get("where")), esc(l.get("kind"))) for l in lines)
    return "<details><summary>Les citations (%d)</summary>%s</details>" % (len(lines), items)


def load_drawn_map(pointer: pathlib.Path):
    """The drawn map of the zone, as shapes to draw — read from the Cartographer's files the pointer names.

    Args:
        pointer (pathlib.Path): resultats/carte-dessinee.json, {"polities": <polities.json>, "registry": <registry.json>};
            may be missing.

    Returns:
        list[tuple[str, list[list[tuple[float, float]]]]] | None: (state, rings of (lon, lat)) a polity; None without a
        pointer. A pointer naming a file that is missing raises: the report never silently drops the map it was given.
    """
    if not pointer.exists():
        return None
    where = json.loads(pointer.read_text(encoding="utf-8"))
    doc = json.loads(pathlib.Path(where["polities"]).read_text(encoding="utf-8"))
    registry = json.loads(pathlib.Path(where["registry"]).read_text(encoding="utf-8"))
    qid = {p.get("id"): p.get("wikidata") for p in registry.get("polities", [])}
    anchors = doc.get("anchors") or []
    return [(state_of(qid.get(c.get("polity"))), [[tuple(anchors[i]) for i in ring] for ring in c.get("rings", [])])
            for c in doc.get("claims", [])]


def map_frame(shapes: list) -> tuple:
    """The frame of the mini-maps: the bounds of the drawn map, and the scale that keeps its shapes true at its latitude.

    Args:
        shapes (list): load_drawn_map's shapes.

    Returns:
        tuple[float, float, float, float, float]: (west, south, east, north, cos of the middle latitude).
    """
    lons = [x for _, rings in shapes for ring in rings for x, _ in ring]
    lats = [y for _, rings in shapes for ring in rings for _, y in ring]
    return min(lons), min(lats), max(lons), max(lats), math.cos(math.radians((min(lats) + max(lats)) / 2))


def to_xy(lon: float, lat: float, frame: tuple) -> tuple:
    """A point of the map in the mini-map's units (x eastward, y downward).

    Args:
        lon (float): longitude.
        lat (float): latitude.
        frame (tuple): map_frame's result.

    Returns:
        tuple[float, float]: (x, y), rounded to 0.01.
    """
    west, _, _, north, k = frame
    return round((lon - west) * k * 100, 2), round((north - lat) * 100, 2)


def map_symbol(shapes: list, frame: tuple) -> str:
    """The drawn map once, as an SVG symbol every mini-map reuses (the page stays light: one map, many dots).

    Args:
        shapes (list): load_drawn_map's shapes.
        frame (tuple): map_frame's result.

    Returns:
        str: an invisible SVG holding the symbol « carte ».
    """
    west, south, east, north, k = frame
    paths = []
    for state, rings in shapes:
        d = " ".join("M" + " L".join("%s,%s" % to_xy(x, y, frame) for x, y in ring) + "Z" for ring in rings if ring)
        paths.append('<path d="%s" fill="%s" fill-opacity=".45" stroke="#555" stroke-width="12" fill-rule="evenodd"/>' % (
            d, state_colour(state)))
    return ('<svg width="0" height="0" style="position:absolute"><symbol id="carte" viewBox="0 0 %s %s">%s</symbol></svg>' % (
        round((east - west) * k * 100, 2), round((north - south) * 100, 2), "".join(paths)))


def mini_map(rec: dict, frame) -> str:
    """Where the city lies on the drawn map: the map, a red dot on the city.

    Args:
        rec (dict): a saisie record with lon and lat.
        frame (tuple | None): map_frame's result; None when the zone has no drawn map.

    Returns:
        str: an SVG; empty without a map or a position.
    """
    if not frame or rec.get("lon") is None or rec.get("lat") is None:
        return ""
    west, south, east, north, k = frame
    w, h = round((east - west) * k * 100, 2), round((north - south) * 100, 2)
    x, y = to_xy(rec["lon"], rec["lat"], frame)
    return ('<svg class="mini" viewBox="0 0 %s %s"><use href="#carte" width="%s" height="%s"/>'
            '<circle cx="%s" cy="%s" r="%s" fill="#e00" stroke="#fff" stroke-width="%s"/></svg>') % (
        w, h, w, h, x, y, round(w / 45, 2), round(w / 180, 2))


def held_back(rec: dict) -> str:
    """What holds a town back (action « à décider »): the errors in plain words, the questions still open, and what the
    hunt read on it, partial quotations included — to decide on, never entered as such.

    Args:
        rec (dict): a saisie record (blocages, ouvertes, lu).

    Returns:
        str: HTML; empty for a town nothing holds back.
    """
    if rec.get("action") != "à décider":
        return ""
    out = []
    groups = {}
    for b in rec.get("blocages") or []:
        g = groups.setdefault((b.get("label"), b.get("source")), [])
        if b.get("detail") and b["detail"] not in g:
            g.append(b["detail"])
    if groups:
        out.append('<div class="held"><b>Ce qui la retient</b><ul>%s</ul></div>' % "".join(
            '<li>%s <span class="src">(%s%s)</span><details><summary>le détail</summary>%s</details></li>' % (
                esc(label), esc({"juge": "le juge", "audit": "l'audit", "chasse": "la chasse"}.get(src, src)),
                ", %d fois" % len(details) if len(details) > 1 else "", "".join('<p class="why">%s</p>' % esc(d) for d in details))
            for (label, src), details in groups.items()))
    if rec.get("ouvertes"):
        out.append('<p class="why"><b>Questions restées ouvertes :</b> %s</p>' % esc(", ".join(o.get("label") for o in rec["ouvertes"])))
    read = rec.get("lu") or []
    if read:
        items = "".join('<blockquote>%s« %s »<div class="src">%s — %s, %s%s</div>%s</blockquote>' % (
            '<span class="tag frag">partielle</span> ' if x.get("partiel") else "", esc(x.get("citation")),
            esc(x.get("question")), esc(x.get("oeuvre")), esc(x.get("ou")), (" — date lue : %s" % esc(x.get("date"))) if x.get("date") else "",
            ('<div class="src">le juge : %s</div>' % esc(x.get("raison"))) if x.get("raison") else "") for x in read)
        out.append("<details open><summary>Ce que la chasse a lu (%d), pas encore une preuve</summary>%s</details>" % (len(read), items))
    return "".join(out)


def city_card(rec: dict, frame=None) -> str:
    """One city: its name, the table of its three sources, the action, the dev's options when the choice is his, why
    nothing was read when nothing was, the quotations.

    Args:
        rec (dict): a saisie record.
        frame (tuple | None): map_frame's result, for the mini-map beside the table; None draws none.

    Returns:
        str: HTML.
    """
    kind, action, options = situation(rec)
    name = rec.get("name") or "?"
    flags = ('<span class="tag frag">fragile</span>' if rec.get("fragile") else "") + \
            ('<span class="tag border">près de la frontière</span>' if rec.get("nearBorder") else "")
    parts = ['<div class="city %s" data-city="%s"><h3>%s%s</h3>' % (kind, esc(name), esc(name), flags),
             '<div class="where">%s%s</div>' % (chain_table(rec), mini_map(rec, frame))]
    if kind == "choix":
        parts.append('<p class="action"><b>Choix du dev nécessaire</b> — %s</p>' % esc(action))
        radios = "".join('<label><input type="radio" name="c-%s" value="%s"> %s</label>' % (esc(name), esc(o), esc(o))
                         for o in options)
        parts.append('<div class="choices">%s<input type="text" placeholder="Une remarque (facultatif)"></div>' % radios)
    else:
        parts.append('<p class="action">%s</p>' % esc(action))
    if not states(rec)[0] and not rec.get("holder") and rec.get("divergence"):
        parts.append('<p class="why"><b>Pourquoi rien lu :</b> %s</p>' % esc(rec["divergence"]))
    parts.append(held_back(rec))
    parts.append(citations(rec))
    parts.append("</div>")
    return "".join(parts)


def section_cities(records: list, frame=None) -> str:
    """Every city as a card, the dev's choices first, then the corrections, the cities already right, the bin.

    Args:
        records (list[dict]): the saisie records.
        frame (tuple | None): map_frame's result, passed to each card.

    Returns:
        str: HTML: the legend of colours, then the cards.
    """
    order = [k for k, _ in KINDS]
    ranked = sorted(records, key=lambda r: (order.index(situation(r)[0]), r.get("name") or ""))
    seen = []
    for rec in records:
        for st in states(rec):
            if st and st not in seen:
                seen.append(st)
    legend = " ".join('<span class="tag" style="background:%s;color:#fff">%s</span>' % (state_colour(s), esc(shown(s))) for s in seen)
    return ('<h2>Les villes (%d)</h2><p class="legend">Pour chaque ville, ses trois sources : <b>1. les livres</b> (lus ce '
            'jour, citations à l\'appui), <b>2. la base</b> (le CMS aujourd\'hui, ce que l\'atlas afficherait), <b>3. la carte '
            'dessinée</b> (le pays où tombe la ville sur la carte calquée). Le souverain est en couleur : %s</p>%s') % (
        len(records), legend, "\n".join(city_card(r, frame) for r in ranked))


def section_gauge(costs: dict) -> str:
    """The gauge: what the passes consumed, by role and by lot (chasse.py's measure).

    Args:
        costs (dict): {lot: blocages.cost_of(state)}.

    Returns:
        str: HTML; empty when no pass was measured.
    """
    lots = {lot: c for lot, c in (costs or {}).items() if c.get("roles")}
    if not lots:
        return ""
    roles = {}
    for c in lots.values():
        for role, v in c["roles"].items():
            r = roles.setdefault(role, {"appels": 0, "secondes": 0.0, "lus": 0, "ecrits": 0, "echecs": 0})
            r["appels"] += v.get("appels", 0)
            r["secondes"] += v.get("secondes", 0)
            r["lus"] += v.get("jetons_entree", 0) + v.get("jetons_cache", 0)
            r["ecrits"] += v.get("jetons_sortie", 0)
            r["echecs"] += v.get("echecs", 0)
    total = sum(r["secondes"] for r in roles.values()) or 1.0
    colours = {"stratège": "#6a1b9a", "lecteur": "#1565c0", "juge": "#c99a06"}
    bar = "".join('<span style="width:%.1f%%;background:%s" title="%s : %d min"></span>' % (
        100.0 * r["secondes"] / total, colours.get(role, "#777"), esc(role), round(r["secondes"] / 60)) for role, r in sorted(roles.items()))
    rows = "".join("<tr><td>%s</td><td>%d</td><td>%d</td><td>%d min</td><td>%s</td><td>%s</td></tr>" % (
        esc(role), r["appels"], r["echecs"], round(r["secondes"] / 60), "{:,}".format(r["lus"]).replace(",", " "),
        "{:,}".format(r["ecrits"]).replace(",", " ")) for role, r in sorted(roles.items()))
    per_lot = "".join("<tr><td>%s</td><td>%d</td><td>%d</td><td>%d min</td></tr>" % (
        esc(lot), c.get("tours", 0), sum(v.get("appels", 0) for v in c["roles"].values()),
        round(sum(v.get("secondes", 0) for v in c["roles"].values()) / 60)) for lot, c in sorted(lots.items()))
    calls = sum(r["appels"] for r in roles.values())
    return ('<h2>Ce que la recherche a consommé</h2><p class="sub">%d appels au modèle, %d minutes de modèle, sur %d lot(s). '
            'La part de ton quota n\'est pas mesurée ici (claude -p ne la donne pas : <code>/usage</code> la donne).</p>'
            '<div class="gauge">%s</div><p class="legend">%s</p>'
            '<table><tr><th>Rôle</th><th>Appels</th><th>Échecs</th><th>Temps de modèle</th><th>Jetons lus</th><th>Jetons écrits</th></tr>%s</table>'
            '<details><summary>Par lot</summary><table><tr><th>Lot</th><th>Tours</th><th>Appels</th><th>Temps de modèle</th></tr>%s</table></details>') % (
        calls, round(total / 60), len(lots), bar,
        " ".join('<span class="tag" style="background:%s;color:#fff">%s</span>' % (colours.get(r, "#777"), esc(r)) for r in sorted(roles)),
        rows, per_lot)


def section_cadre(rows: list) -> str:
    """Render the macro-frame as a table.

    Args:
        rows (list[dict]): cadre.tsv rows.

    Returns:
        str: HTML; empty when there are none.
    """
    if not rows:
        return ""
    cells = "".join("<tr><td>%s</td><td>%s</td><td>%s</td></tr>" % (
        esc(r.get("polity_name")), esc(r.get("regions_or_districts")), esc(r.get("source_maps"))) for r in rows)
    return ("<h2>Le cadre des cartes</h2><p class=\"sub\">Les États que les cartes de la cartothèque montrent pour cette zone ; "
            "chaque ville est confrontée à ce cadre.</p><table><tr><th>État</th><th>Régions</th><th>Cartes</th></tr>%s</table>" % cells)


def section_audits(audits: list) -> str:
    """Render one line per researcher's report with its verdict.

    Args:
        audits (list[dict]): results of audit_lot.audit_report.

    Returns:
        str: HTML; empty when there are none. At most 12 errors are listed per report.
    """
    if not audits:
        return ""
    rows = []
    for a in audits:
        errs = "".join("<li>%s — %s : %s</li>" % (esc(e.get("place")), esc(e.get("check")), esc(e.get("detail"))) for e in a["errors"][:12])
        more = "<li>… %d autres</li>" % (len(a["errors"]) - 12) if len(a["errors"]) > 12 else ""
        rows.append("<tr><td>%s</td><td>%s</td><td>%d</td><td><ul>%s%s</ul></td></tr>" % (
            esc(a["report"]), "accepté" if a["status"] == "PASS" else "<b>refusé</b>", a["checkedCount"], errs, more))
    return ("<h2>Les rapports des chercheurs</h2><p class=\"sub\">Chaque rapport est revérifié ici : citations retrouvées dans le livre, "
            "chaînes complètes, cadre des cartes.</p><table><tr><th>Rapport</th><th>Verdict</th><th>Éléments vérifiés</th><th>Erreurs</th></tr>%s</table>" % "".join(rows))


def section_books(books: list) -> str:
    """Render the books still to read — whatever the researcher named them (title and author, or work).

    Args:
        books (list[dict]): entries of a-lire.jsonl (title + author, or work; where; why, question or places).

    Returns:
        str: HTML; empty when there are none.
    """
    if not books:
        return ""
    items = []
    for b in books:
        title = b.get("title") or b.get("work") or "?"
        author = " — %s" % esc(b["author"]) if b.get("author") else ""
        why = b.get("why") or b.get("question") or b.get("places") or ""
        items.append("<li><b>%s</b>%s <span class=\"src\">(%s)</span>%s</li>" % (
            esc(title), author, esc(b.get("where")), " — pour : %s" % esc(why) if why else ""))
    return "<h2>Livres à lire (%d)</h2><ul>%s</ul>" % (len(books), "".join(items))


def build_page(year: int, zone: str, records: list, cadre: list, audits: list, books: list, shapes=None, costs=None) -> str:
    """Build the whole page; pure, every input is already read.

    Args:
        year (int): the research's year.
        zone (str): the zone's name.
        records (list[dict]): saisie records.
        cadre (list[dict]): cadre.tsv rows.
        audits (list[dict]): audit results.
        books (list[dict]): books still to read.
        shapes (list | None): the drawn map (load_drawn_map), for a mini-map in each card; None draws none.
        costs (dict | None): {lot: blocages.cost_of(state)}, the gauge; None draws none.

    Returns:
        str: the HTML document.
    """
    frame = map_frame(shapes) if shapes else None
    symbol = map_symbol(shapes, frame) if shapes else ""
    NAMES.clear()
    for row in cadre or []:
        if row.get("polity_qid") and row.get("polity_name"):
            NAMES.setdefault(state_of(row["polity_qid"]), row["polity_name"])
    for rec in records:
        if rec.get("planQid") and rec.get("planState"):
            NAMES.setdefault(state_of(rec["planQid"]), rec["planState"])
        if rec.get("baseHolderQid") and rec.get("baseHolderName"):
            NAMES.setdefault(state_of(rec["baseHolderQid"]), rec["baseHolderName"])
        if rec.get("topPolityQid") and rec.get("chain"):
            NAMES.setdefault(state_of(rec["topPolityQid"]), (read_steps(rec["chain"]) or [""])[-1])
    counts = {k: sum(1 for r in records if situation(r)[0] == k) for k, _ in KINDS}
    cards = "".join('<div class="card %s" data-kind="%s"><b>%d</b><span>%s</span></div>' % (k, k, counts[k], esc(label))
                    for k, label in KINDS)
    refused = [a for a in audits if a["status"] != "PASS"]
    note = ('<p class="why"><b>%d rapport(s) refusé(s) à l\'audit</b> — détail en bas de page.</p>' % len(refused)) if refused else ""
    bar = ('<div id="bar"><span id="done"></span><label><input type="checkbox" id="only"> ne montrer que les choix à faire</label>'
           '<button id="copy">Copier mes choix</button><button id="dl">Télécharger</button></div>')
    return """<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Recherche %s %d</title><style>%s</style></head><body data-zone="%s-%d">%s
<h1>Recherche — %s, %d</h1><p class="sub">Rapport du %s · %d villes</p>
<div class="cards">%s</div>%s%s
%s%s%s%s%s<script>%s</script></body></html>
""" % (esc(zone), year, CSS, esc(zone), year, symbol, esc(zone), year, datetime.date.today().strftime("%d/%m/%Y"), len(records),
       cards, note, section_gauge(costs), section_cities(records, frame), section_cadre(cadre), section_audits(audits), section_books(books), bar, SCRIPT)


def read_jsonl(path: pathlib.Path) -> list:
    """Read a .jsonl file.

    Args:
        path (pathlib.Path): the file; may be missing.

    Returns:
        list[dict]: the lines that are valid JSON; a damaged line is reported on stderr, never silently dropped.
    """
    rows = []
    if path.exists():
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except ValueError:
                print("AVERTISSEMENT : %s ligne %d illisible, ignorée." % (path.name, n), file=sys.stderr)
    return rows


def main():
    """Read a zone's files and write resultats/rapport.html.

    Usage: rapport_html.py <year> <zone>. Exit 1 when saisie.json is missing or not a list.
    """
    if len(sys.argv) != 3:
        print("Usage: python3 -I rapport_html.py <year> <zone>", file=sys.stderr)
        sys.exit(2)
    year, zone = int(sys.argv[1]), sys.argv[2]
    base = pathlib.Path("%s/workspaces/find-sources/%d/%s" % (os.environ.get("ATLAS_ARCHIVE") or "/Volumes/Acer/atlas-historien", year, zone))
    saisie = base / "resultats" / "saisie.json"
    if not saisie.exists():
        print("ERREUR : %s introuvable — lancer build_saisie.py d'abord." % saisie, file=sys.stderr)
        sys.exit(1)
    records = json.load(open(saisie, encoding="utf-8"))
    if not isinstance(records, list):
        print("ERREUR : %s n'est pas une liste de fiches (ancien format de saisie)." % saisie, file=sys.stderr)
        sys.exit(1)
    cadre_path = base / "resultats" / "cadre.tsv"
    cadre = list(csv.DictReader(open(cadre_path, encoding="utf-8"), delimiter="\t")) if cadre_path.exists() else []
    audits = [audit_report(p) for p in sorted(glob.glob(str(base / "travail" / "reports" / "*.json")))]
    books = read_jsonl(base / "travail" / "a-lire.jsonl")
    out = base / "resultats" / "rapport.html"
    shapes = load_drawn_map(base / "resultats" / "carte-dessinee.json")
    costs = {}
    for state_path in sorted(glob.glob(str(base / "travail" / "chasse" / "*" / "etat.json"))):
        lot = pathlib.Path(state_path).parent.name
        costs[lot] = blocages.cost_of(blocages.read_hunt(str(base / "travail"), lot))
    out.write_text(build_page(year, zone, records, cadre, audits, books, shapes, costs), encoding="utf-8")
    print("%s  rapport écrit : %s (%d villes, %d rapports audités)" % (datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"), out, len(records), len(audits)))


if __name__ == "__main__":
    main()
