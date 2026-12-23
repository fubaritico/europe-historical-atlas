"""The catch-up of a zone: one `pnpm cms:batch` file entering every place its reports found and the base does not hold
(`check_dropped.missing`), by the rules of 2026-12-06 (`/research-enter-in-cms`; files/plans/evidence-system.md § 2, principles
11 and 12) — never a place dropped for want of proof:

- a holder read in a report gives its line (a work's; an encyclopaedia's or a page's quoted text marked « source
  requise »); the sheet is « sous l'autorité de » the district's territory, found in the base or created, the person
  in bonus when the base knows it (REPO-783: no title, no link of titles — the chain above the territory is its
  « sous l'autorité de » elements, entered by build_saisie.py's saisie-cms.json, to run BEFORE this file: the CMS refuses a sheet
  whose territory has no period covering its year);
- a holder read at the date is also the witness that the place existed then;
- a place with no holder line is put under the territory of its zone of influence (`influence.deduce`: the country, or
  the n-1), marked « source requise »;
- a place that cannot be built is not skipped: the run stops and names it, with its reason.

The base is read only; Wikidata is read for the labels a new record needs (cached in the zone's wikidata-cache.json).

  python3 -I rattrapage.py <year> <zone>
Writes <year>/<zone>/travail/rattrapage/rattrapage-<zone>-<year>.json (the operations) and its bilan; exits 1 when a
place could not be built.
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import ast
import glob
import hashlib
import json
import os
import re
import sqlite3
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import check_dropped  # noqa: E402
import influence  # noqa: E402
import nom_anglais  # noqa: E402
import premiere_passe  # noqa: E402
import saisie_periodes  # noqa: E402

ROOT = ARCHIVE
O = ROOT + '/atlas et livres/livres/'
OLD_O = ROOT + '/ouvrages/'   # where the books were until 2026-12-13: the reports written before still cite it
WORKS = ('primary', 'scholarly', 'historian-atlas')
ENCYC = ('ei2-', 'houtsma-', 'oesterley-')
FREE_YEAR = 1925
UA = {'User-Agent': 'atlas-research/1.0 (historical atlas research)'}
REQUIRED = 'source requise — '


def norm(s):
    """Text compared as written, whitespace collapsed, Unicode composed.

    :param s: a text or None
    :returns: the normalised text
    """
    return ' '.join(unicodedata.normalize('NFC', s or '').split())


def free(folder):
    """Whether a filed work is in the public domain (its folder's year at most 1925).

    :param folder: the work's folder name, author-year-title
    :returns: True when free
    """
    m = re.match(r'^[^-]+(?:-[^-]+)*?-(\d{4})-', folder)
    return bool(m) and int(m.group(1)) <= FREE_YEAR


def literal(path, name):
    """A literal assigned at the top of a zone's preparer (its arbitrations, its known sources), or None.

    :param path: the preparer's file
    :param name: the variable's name
    :returns: the value, or None when absent or not a literal
    """
    if not os.path.exists(path):
        return None
    for node in ast.parse(open(path, encoding='utf-8').read()).body:
        if isinstance(node, ast.Assign) and any(getattr(t, 'id', None) == name for t in node.targets):
            try:
                return ast.literal_eval(node.value)
            except ValueError:
                return None
    return None


class Zone:
    """What one zone's catch-up reads and writes: its reports, its caches, the base, the operations built."""

    def __init__(self, year, zone, db):
        """Open a zone's catch-up: keep the year, zone and database, load the zone's working files (sources, files map,
        existence choices, Wikidata cache) and start the empty lists of operations, errors and notes."""
        self.year, self.zone, self.db = year, zone, db
        self.T = os.path.join(ROOT, 'workspaces/find-sources', str(year), zone, 'travail') + '/'
        self.ops, self.errors, self.notes, self.kept = [], [], [], []
        self.texts, self.src, self.wpsrc, self.terr = {}, {}, {}, {}
        self.src.update(literal(self.T + 'scripts/saisie.py', 'SRC') or {})
        self.fmap = json.load(open(self.T + 'files-map.json')) if os.path.exists(self.T + 'files-map.json') else {}
        self.exist = json.load(open(self.T + 'work/lead/existence-choix.json')) \
            if os.path.exists(self.T + 'work/lead/existence-choix.json') else {}
        self.wdc = self.T + 'wikidata-cache.json'
        self.wd = json.load(open(self.wdc)) if os.path.exists(self.wdc) else {}
        self.coord = {}
        for f in glob.glob(self.T + 'lots/*.json'):
            if os.path.basename(f).startswith('._'):
                continue
            lot = json.load(open(f))
            for p in lot if isinstance(lot, list) else lot.get('places', []):   # a lot is a list in some zones
                if isinstance(p, dict) and p.get('qid') and p.get('lon') is not None:
                    self.coord[p['qid']] = (p['lon'], p['lat'])
        self.districts = {}
        for f in glob.glob(self.T + 'reports/*.json'):
            if os.path.basename(f).startswith(('._', '_')):
                continue
            for d in json.load(open(f)).get('districts', []):
                for key in (d.get('district'), d.get('territoryQid') and 'Q:' + d['territoryQid']):
                    if key:
                        self.districts.setdefault(key, d)

    # --- reading ---
    def wikidata(self, q):
        """An item's names — its English and French labels, the titles of its English and French Wikipedia pages without
        their qualifier (« Vienne, Isère »), its label for every language (« mul ») —, its last country and its
        coordinates (cached in the zone's cache)."""
        if not q or not re.match(r'^Q\d+$', q):
            return {}
        if q in self.wd:
            return self.wd[q]
        e = None
        for attempt in range(4):
            try:
                u = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims|sitelinks&sitefilter=enwiki|frwiki&ids=' + q
                e = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))['entities'][q]
                break
            except Exception:  # a network failure is retried, then the record is made from the report's words alone
                time.sleep(5 * (attempt + 1))
        if not e:
            self.notes.append(('wikidata illisible, libellés du rapport', q))
            return {}
        p17 = [c['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for c in e.get('claims', {}).get('P17', [])]
        labels = e.get('labels', {})
        r = {k: labels.get(k, {}).get('value') for k in ('en', 'fr', 'mul')}
        for wiki in ('enwiki', 'frwiki'):
            title = e.get('sitelinks', {}).get(wiki, {}).get('title')
            r[wiki] = re.split(r', | \(', title)[0] if title else None
        r['country'] = p17[-1] if p17 else None
        p625 = [c['mainsnak'].get('datavalue', {}).get('value') for c in e.get('claims', {}).get('P625', [])]
        if p625 and p625[0]:
            r['lonlat'] = [p625[0]['longitude'], p625[0]['latitude']]
        self.wd[q] = r
        json.dump(self.wd, open(self.wdc, 'w'), ensure_ascii=False, indent=1)
        time.sleep(0.5)
        return r

    def text(self, f):
        """A saved text, normalised, with its hyphenated line ends also joined."""
        if f not in self.texts:
            raw = open(f, encoding='utf-8', errors='replace').read()
            self.texts[f] = norm(raw) + ' ␞ ' + norm(re.sub(r'(\w)[¬\-]\s*\n\s*(\w)', r'\1\2', raw))
        return self.texts[f]

    def source(self, folder):
        """The base's source of a filed work, found by title, or a create operation from its fiche.md."""
        if folder in self.src:
            return self.src[folder]
        fiche = {}
        try:
            for row in open(O + folder + '/fiche.md', encoding='utf-8'):
                m = re.match(r'^\| (auteur|titre|éditeur, année|sorte|trouvé) \| (.*) \|$', row.strip())
                if m:
                    fiche[m.group(1)] = m.group(2)
        except FileNotFoundError:
            pass
        if not fiche.get('titre'):
            self.notes.append(('ouvrage sans fiche.md', folder))
            return None
        title = fiche['titre'].strip('*').strip()
        row = self.db.execute('select id from sources where title = ? and deleted_at is null', (title,)).fetchone()
        if row:
            self.src[folder] = row[0]
            return row[0]
        pub, _, year = fiche.get('éditeur, année', '').rpartition(', ')
        kind = 'encyclopaedia' if folder.startswith(ENCYC) else \
            'primary' if fiche.get('sorte', '').startswith('primary') else 'scholarly'
        data = {'title': title, 'author': fiche.get('auteur', ''), 'publisher': pub or fiche.get('éditeur, année', ''),
                'kind': kind, 'licence': 'public-domain' if free(folder) else 'all-rights-reserved'}
        y = re.search(r'\d{4}', year or fiche.get('éditeur, année', ''))
        if y:
            data['editionYear'] = int(y.group(0))
        m = re.search(r'archive\.org ([\w.\-]+)', fiche.get('trouvé', ''))
        if m and m.group(1) not in ('search', 'advancedsearch', 'téléchargé', 'find_book.py'):
            data['url'] = 'https://archive.org/details/' + m.group(1).rstrip(',.')
        ref = 'src-' + folder
        self.ops.append({'op': 'create', 'collection': 'sources', 'ref': ref, 'data': data, 'match': {'title': {'equals': title}}})
        self.src[folder] = {'$ref': ref}
        return self.src[folder]

    def line(self, w):
        """A witness → a checked line {source, where, quotation, weak}, or None when its quotation is not in its file.

        A filed work of kind primary, scholarly or historian-atlas makes a full line; an encyclopaedia makes a weak one,
        its `where` beginning « source requise ».
        """
        if not w:
            return None
        f = (w.get('file') or '').replace(OLD_O, O, 1)
        if f and not f.startswith(O) and self.fmap.get(f):
            f = O + self.fmap[f] + '/texte.txt'
        if not f.startswith('/'):
            f = self.T + f
        if not w.get('quote') or not os.path.exists(f) or not (f.startswith(O) or f.startswith(self.T)):
            return None
        if norm(w['quote']) not in self.text(f):
            self.notes.append(('citation absente de son texte', f, w['quote'][:60]))
            return None
        if f.startswith(self.T):
            return self.lot_line(w)
        folder = f[len(O):].split('/')[0]
        weak = folder.startswith(ENCYC) or (w.get('kind') or 'scholarly') not in WORKS
        quote = norm(w['quote'])
        if not free(folder) and len(quote) > 200:
            quote = quote[:200].rsplit(' ', 1)[0]
        s = self.source(folder)
        if s is None:
            return None
        where = (w.get('where') or '').strip() or '—'
        if weak:
            where = REQUIRED + 'encyclopédie seule : ' + where
        return {'source': s, 'where': where, 'quotation': quote, 'weak': weak}

    def lot_line(self, w):
        """A line from a text a lot saved but never filed in atlas et livres/livres/ (a round 3 reading): its source is the work the
        witness names, found by that title or created from it; an encyclopaedia, a page or a witness without a named
        work is weak (« source requise »)."""
        work = norm(w.get('work'))
        kind = w.get('kind') or 'scholarly'
        weak = kind not in WORKS or not work or 'wikip' in work.lower()
        if not work:
            return None
        if work not in self.src:
            row = self.db.execute('select id from sources where title = ? and deleted_at is null', (work,)).fetchone()
            if row:
                self.src[work] = row[0]
            else:
                y = re.findall(r'\b(1[0-9]\d\d|20\d\d)\b', work)
                ref = 'srcw-' + hashlib.md5(work.encode()).hexdigest()[:12]
                self.ops.append({'op': 'create', 'collection': 'sources', 'ref': ref, 'match': {'title': {'equals': work}},
                                 'data': {'title': work, 'kind': kind if kind in WORKS + ('encyclopaedia',) else 'encyclopaedia',
                                          'licence': 'public-domain' if y and int(y[-1]) <= FREE_YEAR else 'all-rights-reserved',
                                          **({'editionYear': int(y[-1])} if y else {})}})
                self.src[work] = {'$ref': ref}
                self.notes.append(('source créée depuis le nom de l’ouvrage du rapport (texte du lot, non classé)', work[:80]))
        quote = norm(w['quote'])
        y = re.findall(r'\b(1[0-9]\d\d|20\d\d)\b', work)
        if not (y and int(y[-1]) <= FREE_YEAR) and len(quote) > 200:
            quote = quote[:200].rsplit(' ', 1)[0]
        where = (w.get('where') or '').strip() or '—'
        if weak:
            where = REQUIRED + 'encyclopédie seule : ' + where
        return {'source': self.src[work], 'where': where, 'quotation': quote, 'weak': weak}

    # --- the register ---
    def territory_for(self, qid):
        """The base's territory of a QID, or one this run creates; None without a QID or for one the base lacks."""
        if not qid:
            return None
        if qid in self.terr:
            return self.terr[qid]
        row = self.db.execute('select id from territories where wikidata = ? and deleted_at is null', (qid,)).fetchone()
        return row and row[0]

    def person_found(self, qid, name):
        """The base's person of a QID, else of one name — the bonus, never created for it; None otherwise. The entry by
        periods' own reading (saisie_periodes.Base), so that the two files name the same person (review ARCH-002)."""
        return saisie_periodes.Base(self.db).person(name, qid)

    def territory(self, qid, name, kind):
        """A territory, found by QID or name, else created with its English name; None, said in the notes, when nothing
        gives that name (required, never the French name in its place: nom_anglais.py)."""
        key = qid or name
        if key in self.terr:
            return self.terr[key]
        row = (qid and self.db.execute('select id from territories where wikidata = ? and deleted_at is null', (qid,)).fetchone()) or \
            self.db.execute('select id from territories where name = ? and deleted_at is null', (name,)).fetchone()
        if row:
            self.terr[key] = row[0]
            return row[0]
        english, check = nom_anglais.EnglishNames(self.db, premiere_passe.fetch_json).of(name, qid)
        if not english:
            self.notes.append(('territoire non créé, faute de nom anglais (obligatoire)', name))
            return None
        if check:
            self.notes.append((check, name, english))
        k = (kind or '').lower()
        kinds = ('empire', 'kingdom', 'sultanate', 'duchy', 'republic', 'principality', 'county', 'emirate', 'lordship',
                 'march', 'viscounty', 'city', 'abbey', 'office', 'episcopal_lordship', 'archiepiscopal_lordship')
        data = {'name': name, 'kind': k if k in kinds else 'lordship', 'otherNames': [{'language': 'en', 'form': english}]}
        if qid:
            data['wikidata'] = qid
        ref = 't-' + re.sub(r'\W+', '-', key.lower())
        self.ops.append({'op': 'create', 'collection': 'territories', 'ref': ref, 'data': data})
        self.terr[key] = {'$ref': ref}
        return self.terr[key]

    def territory_of_district(self, d, holder_qid):
        """The territory a district's town is under the authority of: the district's own when the base has its QID; else
        the territory of the holder's QID (a kingdom, a people), said in the notes when the district named its own; else
        the district's own, found by name or created from the report (`territory()`) — a territory created has no
        period yet, and its sheet waits for one (the CMS refuses it until then)."""
        own = self.territory_for(d.get('territoryQid'))
        if own:
            return own
        above = self.territory_for(holder_qid)
        if above:
            if d.get('territoryQid'):
                self.notes.append(('territoire du district absent de la base, la fiche sous celui du détenteur',
                                   d.get('territory') or d.get('district'), holder_qid))
            return above
        name = d.get('territory') or d.get('district')
        if not name:
            return None
        return self.territory(d.get('territoryQid'), name, d.get('territoryKind'))

    # --- a place ---
    def holder_lines(self, t):
        """The checked holder lines of a town: its own witnesses, else its district's (« par son district »)."""
        own = [x for x in (self.line(w) for w in t.get('witnesses') or []) if x]
        if own:
            return own, False
        d = self.districts.get(t.get('district')) or (t.get('holderQid') and self.districts.get('Q:' + t['holderQid'])) or {}
        return [x for x in (self.line(w) for w in d.get('witnesses') or []) if x], True

    def build(self, entry, read, limits):
        """The operations of one place, or an error naming why it cannot be built."""
        t, q = entry['town'], entry['qid']
        lonlat = (t.get('lon'), t.get('lat')) if t.get('lon') is not None else self.coord.get(q)
        if not lonlat:
            row = self.db.execute('select location from places where wikidata = ? and deleted_at is null', (q,)).fetchone()
            lonlat = tuple(json.loads(row[0])['coordinates']) if row else None
        if not lonlat:
            if q in self.wd and 'lonlat' not in self.wd[q]:
                del self.wd[q]   # cached before coordinates were read: read again
            got = self.wikidata(q).get('lonlat')
            lonlat = tuple(got) if got else None
        if not lonlat:
            return self.errors.append((q, t.get('name'), 'coordonnées non lues (ni rapport, ni lot, ni base, ni Wikidata)'))
        sheet, lines, deduced = None, [], None
        if t.get('holder'):
            got, by_district = self.holder_lines(t)
            if got:
                d = self.districts.get(t.get('district')) or (t.get('holderQid') and self.districts.get('Q:' + t['holderQid'])) or {}
                territory = self.territory_of_district(d, t.get('holderQid')) if d else self.territory_for(t.get('holderQid'))
                sheet = {'holderName': t['holder']}
                if t.get('holderQid'):
                    sheet['holderQid'] = t['holderQid']
                if territory:
                    sheet['underAuthorityOf'] = territory
                else:
                    self.notes.append(('fiche sous aucun territoire', t.get('name'), t['holder']))
                person = self.person_found(d.get('holderPersonQid'), d.get('holderPerson')) if d else None
                if person:
                    sheet['holderPerson'] = person
                for x in got:
                    where = ('par son district (%s) — %s' % (t.get('district'), x['where'])) if by_district else x['where']
                    line = {'source': x['source'], 'subject': 'holder', 'where': where, 'quotation': x['quotation'],
                            'holderName': t['holder'], 'holderAsWritten': t['holder'], 'byDistrict': by_district}
                    if t.get('holderQid'):
                        line['holderQid'] = t['holderQid']
                    lines.append(line)
        if sheet is None:
            deduced = influence.deduce(lonlat, read, limits)
            if not deduced:
                return self.errors.append((q, t.get('name'), 'aucun lieu lu autour pour la zone d’influence'))
            name, tq = self.db.execute('select name, wikidata from territories where id = ?', (deduced['territory'],)).fetchone()
            n = deduced['neighbour']
            if deduced['rank'] == 'uncertain':
                why = 'appartenance incertaine, zone d’influence de %s, %g km%s : ' % (
                    n['name'], deduced['km'], ' (%s à %g km)' % (deduced['rival']['name'], deduced['rival']['km']) if deduced['rival'] else '')
            else:
                why = 'déduit de la zone d’influence de %s, %g km : ' % (n['name'], deduced['km'])
            sheet = {'holderName': name, 'underAuthorityOf': deduced['territory']}
            if tq:
                sheet['holderQid'] = tq
            line = {'source': n['line']['source'], 'subject': 'holder', 'where': REQUIRED + why + (n['line']['where'] or '—'),
                    'quotation': n['line']['quotation'], 'holderName': name, 'holderAsWritten': name, 'byDistrict': False}
            if tq:
                line['holderQid'] = tq
            lines.append(line)
        row = self.db.execute('select id from places where wikidata = ? and deleted_at is null', (q,)).fetchone()
        if row:
            place = row[0]
        else:
            w = self.wikidata(q)
            if 'enwiki' not in w:
                self.wd.pop(q, None)   # cached before the English and French pages were read: read again
                w = self.wikidata(q)
            # Both names are obtained, never one put in the other's place (the dev, 2026-12-22)
            name = t.get('nameToday') or w.get('fr') or w.get('frwiki') or t.get('name') or w.get('mul')
            english = w.get('en') or w.get('enwiki') or w.get('mul')
            if not name or not english:
                return self.errors.append((q, name, 'ville non créée : aucun nom %s trouvé' % ('français' if not name else 'anglais')))
            data = {'name': name, 'otherNames': [{'language': 'en', 'form': english}],
                    'location': [lonlat[0], lonlat[1]], 'wikidata': q}
            self.ops.append({'op': 'create', 'collection': 'places', 'ref': 'place-' + q, 'match': {'wikidata': {'equals': q}}, 'data': data})
            place = {'$ref': 'place-' + q}
        lines += self.existence(t, q, lines, deduced)
        self.ops.append({'op': 'create', 'collection': 'place-periods', 'ref': 'sheet-' + q,
                         'data': dict(sheet, place=place, date={'start': {'year': self.year}}, importance='city',
                                      testimonies=lines)})
        self.kept.append((q, t.get('name'), sheet['holderName'], 'zone d’influence ' + deduced['rank'] if deduced else 'lu'))
        return None

    def existence(self, t, q, holder, deduced):
        """The existence line of a place: its witness of existence, else the dated sentence chosen, else — a holder read at
        the date being a witness that it existed — none more (the holder line says it). Deduced places add nothing."""
        w = (t.get('existence') or {}).get('witness')
        x = self.line(w) if w and w.get('quote') else None
        if x:
            return [{'source': x['source'], 'subject': 'importance', 'importance': 'city', 'where': x['where'], 'quotation': x['quotation']}]
        e = self.exist.get(q)
        if e and e.get('src') == 'wp' and e.get('file') and os.path.exists(e['file']) and norm(e['sentence']) in self.text(e['file']):
            url = e['url']
            if url not in self.wpsrc:
                row = self.db.execute('select id from sources where url = ? and deleted_at is null', (url,)).fetchone() or \
                    self.db.execute('select id from sources where url = ? and deleted_at is null', (urllib.parse.unquote(url),)).fetchone()
                if row:
                    self.wpsrc[url] = row[0]
                else:
                    ref = 'wp-' + hashlib.md5(url.encode()).hexdigest()[:12]
                    self.ops.append({'op': 'create', 'collection': 'sources', 'ref': ref, 'match': {'url': {'equals': url}},
                                     'data': {'title': '« %s » (Wikipedia)' % e['title'], 'publisher': 'Wikipedia (%s)' % e['lang'],
                                              'url': url, 'kind': 'encyclopaedia', 'licence': 'cc-by-sa'}})
                    self.wpsrc[url] = {'$ref': ref}
            return [{'source': self.wpsrc[url], 'subject': 'importance', 'importance': 'city',
                     'where': 'phrase datée — %s' % (e.get('year') or ''), 'quotation': norm(e['sentence'])}]
        if not deduced and not any(x.get('byDistrict') for x in holder):
            self.notes.append(('existence prouvée par la ligne du détenteur', q, t.get('name')))
        return []


def main(argv):
    """Build one zone's catch-up file, print what it holds, exit 1 when a place could not be built."""
    if len(argv) != 3:
        sys.exit('usage: python3 -I rattrapage.py <year> <zone>')
    year, zone = int(argv[1]), argv[2]
    db = sqlite3.connect(influence.DB, uri=True)
    losses, _, _ = check_dropped.missing(year, None, db)
    mine = [x for x in losses if x['zone'] == zone]
    read = influence.read_places(db, year)
    limits = influence.thresholds(influence.agreement(read))
    z = Zone(year, zone, db)
    for entry in mine:
        z.build(entry, read, limits)
    out = os.path.join(z.T, 'rattrapage')
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, 'rattrapage-%s-%d.json' % (zone, year))
    json.dump({'operations': z.ops}, open(path, 'w'), ensure_ascii=False, indent=1)
    json.dump({'kept': z.kept, 'errors': z.errors, 'notes': z.notes, 'limits': limits},
              open(path.replace('.json', '.bilan.json'), 'w'), ensure_ascii=False, indent=1)
    count = {}
    for o in z.ops:
        count[o['op'] + ' ' + o['collection']] = count.get(o['op'] + ' ' + o['collection'], 0) + 1
    how = {}
    for k in z.kept:
        how[k[3]] = how.get(k[3], 0) + 1
    print('%s %d : %d lieux perdus, %d bâtis (%s), %d impossibles — distances : pays %g km, n-1 %g km'
          % (zone, year, len(mine), len(z.kept), ', '.join('%s %d' % kv for kv in how.items()), len(z.errors),
             limits['country'], limits['n1']))
    print('  opérations : ' + ', '.join('%s %d' % kv for kv in sorted(count.items())))
    print('  le fichier : ' + path)
    for e in z.errors:
        print('  IMPOSSIBLE', e)
    sys.exit(1 if z.errors else 0)


if __name__ == '__main__':
    main(sys.argv)
