"""The deliverable of a research: from the lots' reports (checked), the data to enter in the CMS, sheet by sheet — the
action (confirmer, corriger, vider, supprimer, créer), the holder and its title in the base, the lines of the works
(holder, existence) with their quotation and page. Only works make a line (primary, scholarly, historian-atlas); an
encyclopaedia never does. The historian's arbitrations (a reading the reports could not settle, decided from works he
read) are applied from <zone>/resultats/arbitrages.json when it exists. Reads the base read-only.

A report the audit or the judge rejects is no longer refused whole (the dev, 2026-12-15): its errors are tied to the
towns they name (blocages.py), and those towns, with every town whose hunt left a question open, get the action
« à décider » — nothing of them is entered, and the base's holder is never emptied on a question still open; the
dev decides on its card in rapport.html, and his decision comes back through arbitrages.json. The other towns of the
report go on. A report the judge never judged is still refused whole.

  python3 -I build_saisie.py <year> <zone>
Writes <year>/<zone>/resultats/saisie.json and saisie.md (French, for the dev), says it in the journal; a report with
territories (REPO-764) also writes resultats/liens.json, their link operations (links_of_territory).
"""
import datetime
import glob
import json
import pathlib
import re
import sqlite3
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from audit_lot import audit_report
from juge_sens import latest_judgment
import blocages

YEAR, ZONE = int(sys.argv[1]), sys.argv[2]
# ATLAS_ARCHIVE: another root than the disk's (the installer's trial in TMP, 2026-12-15); the disk's by default.
ARCH = pathlib.Path('%s/workspaces/find-sources/%d/%s' % (__import__('os').environ.get('ATLAS_ARCHIVE') or '/Volumes/Acer/atlas-historien', YEAR, ZONE))
T = ARCH / 'travail'
WORKS = ('primary', 'scholarly', 'historian-atlas')
# ATLAS_CMS_DB: another base, read-only too (the tests' small one); the CMS's own by default.
db = sqlite3.connect('file:%s?mode=ro' % (__import__('os').environ.get('ATLAS_CMS_DB') or '/Users/stephanecottereau/Desktop/WebstormProjects/europe-map/packages/cms/cms.db'), uri=True)


def say(message):
    """Print one dated line and append it to the research journal (copied from research_log.py)."""
    line = '%s  [%s]  %s' % (datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S'), __import__('os').environ.get('ATLAS_WHO', 'historien'), message)
    print(line, flush=True)
    with open(__import__('os').environ.get('ATLAS_JOURNAL') or ('/Volumes/Acer/atlas-historien/workspaces/bulk-entry/research-log/%s.log' % (__import__('os').environ.get('ATLAS_DAY') or __import__('datetime').date.today().isoformat())), 'a', encoding='utf-8') as out:
        out.write(line + '\n')


def path_of(witness):
    """The absolute file a quotation was copied from."""
    f = witness.get('file') or ''
    return f if f.startswith('/') else str(T / f)


def line(subject, w):
    """One testimony line of a work, or None for an encyclopaedia or a witness without quotation."""
    if not w or w.get('kind') not in WORKS or not w.get('quote'):
        return None
    return {'subject': subject, 'work': w.get('work'), 'kind': w.get('kind'), 'where': w.get('where'),
            'quote': w['quote'], 'file': path_of(w), 'holder': w.get('_holder'), 'holderQid': w.get('_qid')}


def titles_for(qid):
    """The titles of the base whose person or territory is this QID and which run through the year."""
    rows = db.execute(
        'select t.id, t.label, tr.wikidata, pe.wikidata from titles t join territories tr on tr.id=t.territory_id '
        'join people pe on pe.id=t.person_id where (tr.wikidata=? or pe.wikidata=?) and t.date_start_year<=? '
        'and (t.date_end_year is null or t.date_end_year>=?)', (qid, qid, YEAR, YEAR)).fetchall()
    return [{'titleId': r[0], 'label': r[1]} for r in rows]


def cms_chain(title_id):
    """The chain the base holds above a sheet's title at the year, title by title up to the one that answers to no-one.

    Two links of a title at the year (Bar in 1400: homage to France, effective to Germany): the effective one is
    climbed, a homage only when the title has no other (the historian, 2026-12-21).

    Args:
        title_id (int | None): the sheet's holder title.

    Returns:
        list[dict]: one entry a title, {'name': '<person> — <territory>', 'qid': <territory QID or None>, 'titleId',
        'territoryId', 'start', 'end' (the title's years), and of the link from the title below: 'nature' ('effective'
        or 'homage'), 'linkId', 'lineCount' (its lines of a source) — None for the first}, the holder first and the
        sovereign last; empty without a title. A loop in the links stops the climb at the repeated title.
    """
    out, seen, up = [], set(), None
    while title_id and title_id not in seen:
        seen.add(title_id)
        row = db.execute('select pe.name, tr.name, tr.wikidata, t.date_start_year, t.date_end_year, tr.id from titles t '
                         'join territories tr on tr.id=t.territory_id join people pe on pe.id=t.person_id where t.id=?',
                         (title_id,)).fetchone()
        if not row:
            break
        out.append({'name': '%s — %s' % (row[0], row[1]), 'qid': row[2], 'titleId': title_id, 'territoryId': row[5],
                    'start': row[3], 'end': row[4], 'nature': up[1] if up else None, 'linkId': up[2] if up else None,
                    'lineCount': up[3] if up else None})
        up = db.execute("select l.suzerain_id, l.nature, l.id, (select count(*) from hierarchy_links_lines s "
                        "where s._parent_id=l.id) from hierarchy_links l where l.vassal_id=? and l.deleted_at is null "
                        "and l.date_start_year<=? and (l.date_end_year is null or l.date_end_year>=?) "
                        "order by l.nature='effective' desc, l.date_start_year desc, l.id", (title_id, YEAR, YEAR)).fetchone()
        title_id = up[0] if up else None
    return out


# The keys cms_chain gives for the territories' links (REPO-764), kept out of a sheet's cmsChain, which stays as it was.
LINK_KEYS = ('nature', 'titleId', 'territoryId', 'start', 'end', 'linkId', 'lineCount')
# The natures of a reading and the base's (HierarchyLinks): effective and homage only; a pledge, a tribute or a personal
# union has none in the base yet, and is decided, never entered as « de fait » (the historian, 2026-12-21, point F).
NATURES = {None: 'effective', 'effective': 'effective', 'de fait': 'effective', 'homage': 'homage', 'hommage': 'homage'}
NATURE_WORDS = {'effective': 'de fait', 'homage': 'hommage'}


YEAR_RE = re.compile(r'\b\d{3,4}\b')


def years_read(date):
    """The years a read date names (« 1400 », « 1390-1410 », « vers 1395 »), as (first, last); None when it names none."""
    found = [int(y) for y in YEAR_RE.findall(str(date or ''))]
    return (min(found), max(found)) if found else None


def territory_by_name(name):
    """The base's one territory of this very name, by its id; None when no territory or several bear it (Catanzaro,
    Gerace, Calvi, Dubica are each two in the base)."""
    rows = db.execute('select id from territories where name=? and deleted_at is null', (name,)).fetchall() if name else []
    return rows[0][0] if len(rows) == 1 else None


def same_suzerain(before, name, qid):
    """Whether the base's title above is the suzerain read (the historian, 2026-12-21, point E).

    By the QID of its territory when the reading carries one; else by the base's one territory of that name, compared
    by its id; else undecided — a name several territories bear, or none, settles nothing.

    Args:
        before (dict): cms_chain's entry above.
        name (str | None): the suzerain read.
        qid (str | None): its QID read.

    Returns:
        bool | None: True the same, False another, None undecided.
    """
    if qid:
        if before.get('qid'):
            return before['qid'] == qid
        found = db.execute('select id from territories where wikidata=?', (qid,)).fetchone()
        return before.get('territoryId') == found[0] if found else None
    tid = territory_by_name(name)
    return before.get('territoryId') == tid if tid else None


def covers_year(terr, link):
    """Whether a link read at another date holds for the year (point G): a date naming no year, or naming the year, holds;
    one of another year holds only when the reading says it covers the year ('coversYear')."""
    span = years_read(link.get('date') or terr.get('date'))
    return span is None or span[0] <= YEAR <= span[1] or bool(link.get('coversYear') or terr.get('coversYear'))


def works_of(terr, link):
    """The distinct works a territory's own link rests on: its witness and the report's other witnesses of it."""
    ws = [link.get('witness')] + list(terr.get('witnesses') or [])
    return {w.get('work') for w in ws if isinstance(w, dict) and w.get('kind') in WORKS and w.get('quote')} - {None}


def links_of_territory(terr, errors, lot):
    """The link operations a territory of a report asks (REPO-764): one per link of its chain, vassal to suzerain.

    The rules (the historian, 2026-12-21, from build_saisie.py and the base): a link is compared with the base's above
    its title — « confirmer » the same suzerain by the same nature; the same suzerain held by homage in the base and read
    de fait: « créer » the effective link beside, the homage never touched (C); another suzerain: « créer » the reading
    and keep the base's link, as a contrary reading, when it has a line of a source; « corriger » (replace) it only when
    it has none (D); the same or not undecided by QID and name: « à décider » (E). A link no work states is « à lire »;
    one the audit or the judge holds back, a pledge, a tribute or a personal union (natures the base lacks, F), or a
    date of another year the reading does not say covers the year (G) is « à décider ». The territory's own « no one
    above » is entered when it is read independent, never when the frame stopped the chain on it (« sovereign »): the
    frame is no proof of independence (H). A territory the base holds as a sovereign (Valachie, Bosnie, Achaïe) given a
    suzerain by a reading needs two works (H). A title the reading says no longer exists at the year is « clore le
    titre », no link (I).

    Args:
        terr (dict): the report's territory — 'territory', 'titleId', 'chain', 'date', 'witnesses', 'coversYear'; each
            link 'lord', 'holdsOf', 'holdsOfQid', 'status' ('vassal', 'sovereign', 'independent', 'ended'), 'nature',
            'date', 'coversYear', 'monthsHeld' (how long it held in the year), 'witness'.
        errors (list[dict]): the audit's and the judge's errors of its report, each naming its place.
        lot (str | None): the report's lot.

    Returns:
        list[dict]: {lot, territory, titleId, vassal, vassalQid, suzerain, suzerainQid, nature, date, monthsHeld, action,
        previous, previousKept, lines, blocages}.
    """
    name = terr.get('territory') or ''
    held = sorted({e.get('check') for e in errors if name in blocages.territories_of_error(e, [terr])} - {None})
    base_chain = cms_chain(terr.get('titleId'))
    out, diverged = [], False
    for i, link in enumerate(terr.get('chain') or []):
        above = link.get('holdsOf')
        own = i == 0
        # The territory's own « no one above » read independent, or its end, is a reading to enter; the frame's stop
        # (« sovereign ») and a sovereign at the top of a longer chain are not links (Copilot, PR #12; point H).
        if not above and not (own and link.get('status') in ('independent', 'ended')):
            continue
        ln = line('link', link.get('witness'))
        nature = NATURES.get(link.get('nature'))
        rec = {'lot': lot, 'territory': name, 'titleId': terr.get('titleId') if own else None,
               'vassal': link.get('lord'), 'vassalQid': link.get('lordQid'), 'suzerain': above,
               'suzerainQid': link.get('holdsOfQid'), 'nature': NATURE_WORDS.get(nature, link.get('nature')),
               'date': link.get('date') or terr.get('date'), 'previous': None, 'previousKept': False,
               'monthsHeld': link.get('monthsHeld'), 'lines': [ln] if ln else [], 'blocages': list(held)}
        # The base's title above this link's vassal, while the two chains have the same vassals: past a divergence the
        # base's next title is another vassal's, never compared (Copilot, PR #12).
        before = base_chain[i + 1] if not diverged and len(base_chain) > i + 1 else None
        if nature is None:
            rec['blocages'].append('nature_absente_de_la_base')
        if not covers_year(terr, link):
            rec['blocages'].append('date_hors_annee')
        if own and above and len(base_chain) == 1 and title_sovereign(terr.get('titleId')) and len(works_of(terr, link)) < 2:
            rec['blocages'].append('souverain_sans_deux_temoins')
        # The two chains stay aligned only while the base's title above is the suzerain read, whatever the link's action:
        # a link held back or unread that reads another suzerain stops the comparison too (review ARCH-001).
        same = same_suzerain(before, above, rec['suzerainQid']) if before else None
        if rec['blocages']:
            rec['action'] = 'à décider'
        elif not ln:
            rec['action'] = 'à lire'
        elif own and link.get('status') == 'ended':
            rec['action'], rec['suzerain'], rec['nature'] = 'clore le titre', None, None
        elif before:
            if same is None:
                rec['action'], rec['previous'] = 'à décider', before
                rec['blocages'].append('suzerain_non_identifie')
            elif same and before.get('nature') == nature:
                rec['action'] = 'confirmer'
            elif same:
                # the same suzerain by the other nature: the base's link stays, the reading's is made beside it
                rec['action'] = 'créer'
            elif before.get('lineCount'):
                rec['action'], rec['previous'], rec['previousKept'] = 'créer', before, True
            else:
                rec['action'], rec['previous'] = 'corriger', before
        elif own and not above and terr.get('titleId') and len(base_chain) == 1:
            # read independent, and the base's title has no one above either (review ARCH-002)
            rec['action'] = 'confirmer'
        else:
            rec['action'] = 'créer'
        diverged = diverged or same is not True
        out.append(rec)
    return out


def group_territory_links(links):
    """The territories' link operations, a vassal and a date at a time (REPO-764).

    The operations of a vassal and a date are the latest report's (reports run oldest first, as the towns are merged);
    a suzerain an earlier report read for it is kept in 'superseded', never an operation (Copilot, PR #12). Two
    suzerains de fait of one report the same year, or one that changed in the year (the historian, 2026-12-21, cases 1
    and 6): both are kept, 'shown' the one that held longest in the year (monthsHeld); unknown how long, or a tie, both
    are « à décider » (duree_inconnue). The base's unsourced link is replaced once, by the one shown (review QUAL-001).

    Args:
        links (list[dict]): links_of_territory's operations, oldest report first; changed in place.

    Returns:
        list[dict]: the operations kept, a vassal and a date at a time.
    """
    latest = {}
    for x in links:
        olds = latest.get((x['vassal'], x['date'])) or []
        same_lot = [o for o in olds if o['lot'] == x['lot'] and o['suzerain'] != x['suzerain']]
        gone = [o for o in olds if o['lot'] != x['lot'] and o['suzerain'] != x['suzerain']]
        if gone:
            x['superseded'] = [s for o in gone for s in o.get('superseded', [])] + [{'suzerain': o['suzerain'], 'lot': o['lot']} for o in gone]
        latest[(x['vassal'], x['date'])] = same_lot + [x]
    for group in latest.values():
        if len(group) < 2:
            continue
        months = [g.get('monthsHeld') for g in group]
        longest = max(months) if all(isinstance(m, (int, float)) for m in months) else None
        for g in group:
            if longest is None or months.count(longest) > 1:
                g['blocages'] = g.get('blocages', []) + ['duree_inconnue']
                g['action'] = 'à décider'
            g['shown'] = longest is not None and months.count(longest) == 1 and g.get('monthsHeld') == longest
            if g['action'] == 'corriger' and not g['shown']:
                g['action'], g['previous'] = 'créer', None
    return [x for group in latest.values() for x in group]


def title_sovereign(title_id):
    """Whether the base's title is ticked sovereign; False without a title."""
    row = db.execute('select sovereign from titles where id=?', (title_id,)).fetchone() if title_id else None
    return bool(row and row[0])


sheets = {}
for f in glob.glob(str(T / 'lots/*.json')):
    lot = json.load(open(f))
    if not isinstance(lot, dict) or not isinstance(lot.get('places'), list):
        say('LOT ILLISIBLE (attendu : {"lot", "places": [...]}) : %s' % f)
        sys.exit(1)
    for p in lot['places']:
        sheets[p['qid']] = p
base = {}
for sheet, title, hname, hqid, terr, pers, label in db.execute(
        'select pp.id, pp.holder_title_id, pp.holder_name, pp.holder_qid, tr.wikidata, pe.wikidata, t.label '
        'from place_periods pp left join titles t on t.id=pp.holder_title_id left join territories tr on tr.id=t.territory_id '
        'left join people pe on pe.id=t.person_id where pp.date_start_year=?', (YEAR,)):
    base[sheet] = {'titleId': title, 'label': label, 'holderName': hname, 'holderQid': hqid, 'qids': {terr, pers} - {None}}
# The year's sheet of each place, by the place's QID: a lot written without 'sheet' (500, 13/12/2026) would otherwise
# « create » a second sheet for a place that already has one (Metz, Toul, Avignon, Nevers were about to be doubled).
sheet_of_place = {}
for sid, pq in db.execute('select pp.id, p.wikidata from place_periods pp join places p on p.id=pp.place_id '
                          'where pp.date_start_year=? and pp.deleted_at is null and p.deleted_at is null', (YEAR,)):
    if pq:
        sheet_of_place.setdefault(pq, sid)
arb = json.load(open(ARCH / 'resultats/arbitrages.json')) if (ARCH / 'resultats/arbitrages.json').exists() else {}

def tagged(report):
    """The report's witnesses, each tagged with the holder it supports — so a line keeps its own reading once merged."""
    out = []
    for w in report.get('witnesses') or []:
        w = dict(w)
        w.setdefault('_holder', report.get('holder'))
        w.setdefault('_qid', report.get('holderQid'))
        out.append(w)
    return out


def merge(first, later):
    """A later report (a later round's, a reader's) is the latest research on the place: its holder wins when it names
    one, the earlier holder is kept as a contrary reading (its lines keep their own holder); its works are added; it
    gives the existence the first lacked — it never erases a reading."""
    t = dict(first)
    t['witnesses'] = tagged(first) + tagged(later)
    if later.get('holder'):
        if first.get('holder') and first.get('holder') != later.get('holder'):
            t['divergence'] = 'earlier reading: %s' % first['holder']
        for key in ('holder', 'holderQid', 'under', 'underQid', 'holderBasis', 'fragile'):
            t[key] = later.get(key)
    if t.get('existed1100') not in ('existed', 'not-yet') and later.get('existed1100') in ('existed', 'not-yet'):
        t['existed1100'], t['existence'] = later['existed1100'], later.get('existence')
    t['divergence'] = ' / '.join(d for d in (t.get('divergence'), later.get('divergence')) if d) or None
    # what holds a town back is the latest research's: a later report that passes clears an earlier rejection
    for key in ('_blocages', '_ouvertes', '_lu'):
        t[key] = later.get(key) or []
    return t

per, lot_of, district_map = {}, {}, {}
territory_links = []
accepted = 0
for rep in sorted(glob.glob(str(T / 'reports/*.json')), key=lambda p: pathlib.Path(p).stat().st_mtime):
    rep_path = pathlib.Path(rep)
    audit_res = audit_report(rep)
    # The judge of meaning (juge_sens.py, 2026-12-15): a report it did not judge, or judged in an older version, is
    # refused whole — nothing in it was checked for meaning. A report it rejected goes on, town by town (blocages.py).
    jugement = latest_judgment(rep)
    if not jugement:
        say('REFUSÉ (pas jugé par juge_sens.py, ou jugé avant sa dernière modification) : %s' % rep_path.name)
        continue
    accepted += 1
    r = json.load(open(rep))
    held = blocages.blockers(r, audit_res, jugement)
    hunt = blocages.read_hunt(str(T), r.get('lot'))
    if held:
        say('ACCEPTÉ EN PARTIE : %s (audit %s, juge %s) — %d ville(s) à décider par le dev : %s' % (
            rep_path.name, audit_res["status"], jugement["status"], len(held), ', '.join(sorted(held))))
    else:
        note = blocages.refusal_without_town(audit_res, jugement)
        if note:
            say('ACCEPTÉ, REFUS SANS VILLE : %s — %s' % (rep_path.name, note))
    for t in r.get('towns', []):
        t['_blocages'] = held.get(t.get('name'), []) + blocages.partial_only(t)
        t['_ouvertes'] = blocages.open_questions(t)
        t['_lu'] = blocages.what_was_read(hunt, t.get('name')) if (t['_blocages'] or t['_ouvertes']) else []
    for terr in r.get('territories', []):
        territory_links += links_of_territory(terr, (audit_res.get('errors') or []) + (jugement.get('errors') or []), r.get('lot'))
    for d in r.get('districts', []):
        dname = d.get('district')
        if dname:
            district_map[dname] = d
    for t in r.get('towns', []):
        q = t.get('qid')
        if not q:
            continue
        if 'existedAtYear' in t and 'existed1100' not in t:
            t['existed1100'] = t['existedAtYear']
        dref = district_map.get(t.get('districtRef'))
        if dref and dref.get('chain'):
            t['chain'] = dref['chain']
            t.setdefault('topPolityQid', dref.get('topPolityQid'))
            if not t.get('under') and len(dref['chain']) > 0:
                t['under'] = dref['chain'][0].get('holdsOf')
                t['underQid'] = dref['chain'][0].get('holdsOfQid')
        per[q] = merge(per[q], t) if q in per else t
        lot_of.setdefault(q, r.get('lot') or r.get('book', {}).get('folder'))

if not accepted:
    say('AUCUN RAPPORT ACCEPTÉ : rien à saisir (voir les REFUSÉ ci-dessus, ou aucun rapport dans %s)' % (T / 'reports'))
    sys.exit(1)

out = []
for q, t in per.items():
    r = {'lot': lot_of[q]}
    a = dict(arb.get(q, {}))
    lot = sheets.get(q)
    sheet = (lot.get('sheet') if lot else None) or sheet_of_place.get(q)   # none: the place is new to the year
    b = base.get(sheet, {}) if sheet else {}
    holder, hq = a.get('holder', t.get('holder')), a.get('holderQid', t.get('holderQid'))
    existed = a.get('existed', t.get('existed1100'))
    lines = [l for l in (line('holder', w) for w in t.get('witnesses', [])) if l] if holder else []
    if holder and not lines and 'holder' not in a:
        # A holder no work states is no holder (the method's rule): the sheet is emptied, the reading kept as a note.
        a.setdefault('why', 'holder read without a line of a work: %s' % holder)
        holder, hq = None, None
    ex = line('existence', (t.get('existence') or {}).get('witness'))
    if ex:
        lines.append(ex)
    rec = {'qid': q, 'name': t.get('name'), 'lot': r.get('lot'), 'sheet': sheet, 'existed': existed,
           'holder': holder, 'holderQid': hq, 'under': t.get('under'), 'chain': t.get('chain'),
           'holderBasis': t.get('holderBasis'), 'fragile': a.get('fragile', t.get('fragile')),
           'divergence': a.get('divergence', t.get('divergence')), 'baseHolder': b.get('label'),
           'baseHolderName': b.get('holderName'), 'baseHolderQid': b.get('holderQid'),
           'lines': lines, 'why': a.get('why'),
           'topPolityQid': t.get('topPolityQid') if holder else None,
           # the sheet's chain as it always was: the links' nature is the territories' (REPO-764), not the sheets'
           'cmsChain': [{k: v for k, v in e.items() if k not in LINK_KEYS} for e in cms_chain(b.get('titleId'))],
           'planState': (lot or {}).get('expectedMacroPolity') or (lot or {}).get('mapState'),
           'planQid': (lot or {}).get('expectedMacroQid'), 'nearBorder': bool((lot or {}).get('nearBorder')),
           'lon': (lot or {}).get('lon'), 'lat': (lot or {}).get('lat')}
    if a.get('action'):
        rec['action'] = a['action']
    elif t.get('_blocages') or t.get('_ouvertes'):
        rec['action'] = 'à décider'
    elif sheet is None:
        rec['action'] = 'créer' if existed == 'existed' else 'ignorer'
    elif existed == 'not-yet':
        rec['action'] = 'supprimer'
    elif not holder:
        rec['action'] = 'vider' if (b.get('titleId') or b.get('holderName') or b.get('holderQid')) else 'rien'
    elif not hq:
        rec['action'] = 'rattacher'  # a holder named by the works, without a QID: its title found or made by name
    elif hq in b.get('qids', set()):
        rec['action'] = 'confirmer'
    else:
        rec['action'] = 'corriger'
    if hq and rec['action'] in ('corriger', 'créer'):
        found = titles_for(hq)
        rec['titles'] = found or 'à créer'
    if holder and not [l for l in lines if l['subject'] == 'holder']:
        rec['problem'] = 'détenteur sans ligne de livre'
    if rec['action'] == 'à décider':
        # nothing of it is entered: what the books said, what holds it back, what is still open, what was read
        rec['blocages'], rec['ouvertes'], rec['lu'] = t.get('_blocages') or [], t.get('_ouvertes') or [], t.get('_lu') or []
    out.append(rec)

new = json.dumps(out, ensure_ascii=False, indent=1)
old_path = ARCH / 'resultats/saisie.json'
if old_path.exists() and old_path.read_text(encoding='utf-8') != new:
    # the previous deliverable is kept, never overwritten unseen (2026-12-15: a zone's saisie of 13/12 would have gone)
    keep = ARCH / ('resultats/saisie-avant-%s.json' % datetime.datetime.now().strftime('%Y-%m-%d-%H%M'))
    keep.write_text(old_path.read_text(encoding='utf-8'), encoding='utf-8')
    say('saisie précédente gardée : %s' % keep.name)
old_path.write_text(new, encoding='utf-8')
count = {}
for rec in out:
    count[rec['action']] = count.get(rec['action'], 0) + 1
md = ['# Saisie de %s, %d — ce que les livres disent, fiche par fiche' % (ZONE, YEAR), '',
      'Fait le %s à partir des rapports vérifiés. Actions : %s.' % (datetime.date.today().isoformat(),
                                                                    ', '.join('%s %d' % kv for kv in sorted(count.items()))), '']
for action in ('corriger', 'rattacher', 'vider', 'fusionner', 'supprimer', 'créer', 'confirmer', 'à décider'):
    rows = [x for x in out if x['action'] == action]
    if not rows:
        continue
    md += ['## %s (%d)' % (action.capitalize(), len(rows)), '']
    if action == 'à décider':
        md += ['Rien de ces fiches n\'est saisi : une erreur de l\'audit ou du juge, ou une question restée ouverte, les '
               'retient. Le dev décide sur leur carte dans `rapport.html` ; sa décision revient par `arbitrages.json`.', '']
    for x in rows:
        works = sorted({l['work'].split(',')[0] for l in x['lines'] if l['subject'] == 'holder' and l.get('work')})
        md.append('- **%s** — %s%s%s%s' % (
            x['name'], x['holder'] or 'aucun détenteur prouvé',
            ' (avant : %s)' % x['baseHolder'] if x['baseHolder'] and action in ('corriger', 'vider') else '',
            ' — %s' % ', '.join(works) if works else '', ' — fragile' if x.get('fragile') else '')
            + (' — retenue : %s' % '; '.join(sorted({b['label'] for b in x.get('blocages') or []} | {'question ouverte (%s)' % o['label'] for o in x.get('ouvertes') or []}))
               if action == 'à décider' else ''))
    md.append('')
problems = [x for x in out if x.get('problem')]
if problems:
    md += ['## À reprendre avant la saisie (%d)' % len(problems), ''] + ['- %s : %s' % (x['name'], x['problem']) for x in problems]
territory_links = group_territory_links(territory_links)
links_path = ARCH / 'resultats/liens.json'
links_new = json.dumps(territory_links, ensure_ascii=False, indent=1)
if links_path.exists() and links_path.read_text(encoding='utf-8') != links_new:
    # the previous links kept, never overwritten unseen, nor left stale when no territory is read any more
    keep = ARCH / ('resultats/liens-avant-%s.json' % datetime.datetime.now().strftime('%Y-%m-%d-%H%M%S-%f'))
    with open(keep, 'x', encoding='utf-8') as f:  # never over an archive already there
        f.write(links_path.read_text(encoding='utf-8'))
    links_path.unlink()
    say('liens précédents gardés : %s' % keep.name)
if territory_links:
    # The territories' links (REPO-764), apart from the sheets: saisie.json stays what it was for a lot of towns. Not
    # yet read by rapport_html.py nor decided through arbitrages.json: a link « à décider » is read in saisie.md.
    links_path.write_text(links_new, encoding='utf-8')
    md += ['## Liens entre territoires (%d) — `liens.json`' % len(territory_links), '']
    for x in territory_links:
        md.append('- **%s** relève (%s) de %s — %s%s' % (x['vassal'], x['nature'] or '—', x['suzerain'] or 'personne', x['action'],
                  ' (avant : %s)' % x['previous']['name'] if x.get('previous') else ''))
    md.append('')
(ARCH / 'resultats/saisie.md').write_text('\n'.join(md) + '\n', encoding='utf-8')
say('saisie %s %d : %d fiches — %s ; %d à reprendre' % (ZONE, YEAR, len(out), ', '.join('%s %d' % kv for kv in sorted(count.items())), len(problems)))
