"""The catch-up of a zone: one `pnpm cms:batch` file entering every place its reports found and the base does not hold
(`check_dropped.missing`), by the rules of 2026-12-06 (`/research-enter-in-cms`; files/plans/evidence-system.md § 2, principles
11 and 12) — never a place dropped for want of proof:

- a holder read in a report gives its line (a work's; an encyclopaedia's or a page's quoted text marked « source
  requise »), its title found in the base or created from the report's district (person, territory, title, links up);
- a holder read at the date is also the witness that the place existed then;
- a place with no holder line takes the country of its zone of influence (`influence.deduce`), marked « source requise »;
- a place that cannot be built is not skipped: the run stops and names it, with its reason.

The base is read only; Wikidata is read for the labels a new record needs (cached in the zone's wikidata-cache.json).

  python3 -I rattrapage.py <year> <zone>
Writes <year>/<zone>/travail/rattrapage/rattrapage-<zone>-<year>.json (the operations) and its bilan; exits 1 when a
place could not be built.
"""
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

ROOT = '/Volumes/Acer/atlas-historien'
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
        self.texts, self.src, self.wpsrc, self.people, self.terr, self.titles = {}, {}, {}, {}, {}, {}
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
        """English, French and German labels of an item, and its last country (cached in the zone's cache)."""
        if not q or not re.match(r'^Q\d+$', q):
            return {}
        if q in self.wd:
            return self.wd[q]
        e = None
        for attempt in range(4):
            try:
                u = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims&ids=' + q
                e = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))['entities'][q]
                break
            except Exception:  # a network failure is retried, then the record is made from the report's words alone
                time.sleep(5 * (attempt + 1))
        if not e:
            self.notes.append(('wikidata illisible, libellés du rapport', q))
            return {}
        p17 = [c['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for c in e.get('claims', {}).get('P17', [])]
        labels = e.get('labels', {})
        r = {k: labels.get(k, {}).get('value') for k in ('en', 'fr', 'de')}
        # a place labelled only in its own language (Charleroi, 06/12: nl and wa): the first of the others
        r['any'] = next((labels[k]['value'] for k in ('nl', 'it', 'es', 'pt', 'pl', 'cs', 'hu', 'ca', 'mul') if k in labels), None) \
            or next((v['value'] for v in labels.values()), None)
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
    def title_for(self, qid):
        """The base's title of a person or a territory at the year, or one this run creates."""
        if not qid:
            return None
        if qid in self.titles:
            return self.titles[qid]
        row = self.db.execute(
            '''select t.id from titles t join people p on p.id = t.person_id join territories te on te.id = t.territory_id
               where t.deleted_at is null and (p.wikidata = ? or te.wikidata = ?) and t.date_start_year <= ?
                 and (t.date_end_year is null or t.date_end_year >= ?)
               order by t.date_start_year desc limit 1''', (qid, qid, self.year, self.year)).fetchone()
        return row and row[0]

    def person(self, qid, name, kind):
        """A person or house, found by QID or name, else created."""
        name = ' '.join(re.sub(r'\s*\([^)]*\)', '', name or '').split()).strip(' ,;:')
        key = qid or name
        if key in self.people:
            return self.people[key]
        # by QID, else by name among the records without a QID (06/12: « la ville de Berne » made twice — 1956 without
        # a QID, 2527 with Q70 — because a QID given was never looked for by name)
        row = (qid and self.db.execute('select id from people where wikidata = ? and deleted_at is null', (qid,)).fetchone()) or \
            self.db.execute('select id from people where name = ? and (wikidata is null or wikidata = ?) and deleted_at is null',
                            (name, qid or '')).fetchone()
        if row:
            self.people[key] = row[0]
            return row[0]
        w = self.wikidata(qid)
        data = {'name': name, 'kind': 'house' if kind == 'house' else 'person',
                'otherNames': [{'language': 'en', 'form': w.get('en') or name}]}
        if qid:
            data['wikidata'] = qid
        ref = 'p-' + re.sub(r'\W+', '-', key.lower())
        self.ops.append({'op': 'create', 'collection': 'people', 'ref': ref, 'data': data})
        self.people[key] = {'$ref': ref}
        return self.people[key]

    def territory(self, qid, name, kind):
        """A territory, found by QID or name, else created."""
        key = qid or name
        if key in self.terr:
            return self.terr[key]
        row = (qid and self.db.execute('select id from territories where wikidata = ? and deleted_at is null', (qid,)).fetchone()) or \
            self.db.execute('select id from territories where name = ? and deleted_at is null', (name,)).fetchone()
        if row:
            self.terr[key] = row[0]
            return row[0]
        w = self.wikidata(qid)
        k = (kind or '').lower()
        kinds = ('empire', 'kingdom', 'sultanate', 'duchy', 'republic', 'principality', 'county', 'emirate', 'lordship',
                 'march', 'viscounty', 'city', 'abbey', 'office', 'episcopal_lordship', 'archiepiscopal_lordship')
        data = {'name': name, 'kind': k if k in kinds else 'lordship', 'otherNames': [{'language': 'en', 'form': w.get('en') or name}]}
        if qid:
            data['wikidata'] = qid
        ref = 't-' + re.sub(r'\W+', '-', key.lower())
        self.ops.append({'op': 'create', 'collection': 'territories', 'ref': ref, 'data': data})
        self.terr[key] = {'$ref': ref}
        return self.terr[key]

    def title_of_district(self, d, holder_qid, lines):
        """The title a district's holder holds: found, else created with its lines and its links up its chain."""
        found = self.title_for(d.get('holderPersonQid')) if d.get('holderPersonQid') else None
        found = found or self.title_for(d.get('territoryQid')) or self.title_for(holder_qid)
        if found:
            return found
        if not d.get('holderPerson') and not d.get('holderPersonQid'):
            return None
        dl = [self.line(w) for w in d.get('witnesses') or []]
        tl = [x for x in dl if x and not x['weak']] or [x for x in lines if not x['weak']]
        if not tl:
            return None
        p = self.person(d.get('holderPersonQid'), d.get('holderPerson'), d.get('holderPersonKind'))
        t = self.territory(d.get('territoryQid') or holder_qid, d.get('territory') or d.get('holder') or d.get('district'),
                           d.get('territoryKind'))
        if isinstance(p, int) and isinstance(t, int):
            row = self.db.execute('select id from titles where person_id = ? and territory_id = ? and deleted_at is null '
                                  'order by date_start_year desc', (p, t)).fetchone()
            if row:   # the holder's title is in the base under no QID the report gave: reused, with its links
                return row[0]
        ref = 'title-' + hashlib.md5(json.dumps([p, t], sort_keys=True).encode()).hexdigest()[:10]
        if ref in self.titles:   # two districts of the reports name the same holder of the same land
            return self.titles[ref]
        self.titles[ref] = {'$ref': ref}
        self.ops.append({'op': 'create', 'collection': 'titles', 'ref': ref, 'match': {'and': [{'person': {'equals': p}}, {'territory': {'equals': t}}]},
                         'data': {'person': p, 'territory': t, 'sovereign': bool(d.get('sovereign')),
                                  'date': {'start': {'year': self.year, 'circa': True}},
                                  'lines': [{k: x[k] for k in ('source', 'where', 'quotation')} for x in tl[:3]]}})
        title = {'$ref': ref}
        for k in (d.get('holderPersonQid'), d.get('territoryQid'), holder_qid):
            if k:
                self.titles.setdefault(k, title)
        for c in d.get('chain') or []:
            up = self.title_for(c.get('holdsOfQid'))
            ll = self.line(c.get('witness'))
            if not up or not ll or ll['weak'] or (c.get('bond') or '').replace(' ', '-').startswith('de-jure'):
                self.notes.append(('titre créé sans maillon vérifié vers', d.get('district'), c.get('holdsOf')))
                continue
            self.ops.append({'op': 'create', 'collection': 'hierarchy-links', 'ref': 'link-' + ref + '-' + str(up),
                             'data': {'vassal': title, 'answersTo': 'suzerain', 'suzerain': up,
                                      'date': {'start': {'year': self.year}},
                                      'lines': [{k: ll[k] for k in ('source', 'where', 'quotation')}]}})
            break
        return title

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
                title = self.title_of_district(d, t.get('holderQid'), got) if d else self.title_for(t.get('holderQid'))
                title = title or self.title_for(t.get('holderQid'))
                sheet = {'holderName': t['holder']}
                if t.get('holderQid'):
                    sheet['holderQid'] = t['holderQid']
                if title:
                    sheet['holderTitle'] = title
                else:
                    self.notes.append(('fiche sans titre du détenteur', t.get('name'), t['holder']))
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
            name, tq = self.db.execute('''select te.name, te.wikidata from titles ti join territories te on te.id = ti.territory_id
                                          where ti.id = ?''', (deduced['title'],)).fetchone()
            n = deduced['neighbour']
            if deduced['rank'] == 'uncertain':
                why = 'appartenance incertaine, zone d’influence de %s, %g km%s : ' % (
                    n['name'], deduced['km'], ' (%s à %g km)' % (deduced['rival']['name'], deduced['rival']['km']) if deduced['rival'] else '')
            else:
                why = 'déduit de la zone d’influence de %s, %g km : ' % (n['name'], deduced['km'])
            sheet = {'holderName': name, 'holderTitle': deduced['title']}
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
            if not (t.get('nameToday') or t.get('name') or w.get('fr') or w.get('de') or w.get('en')) and 'any' not in w:
                self.wd.pop(q, None)   # cached before every language was read: read again
                w = self.wikidata(q)
            name = t.get('nameToday') or w.get('fr') or w.get('de') or t.get('name') or w.get('en') or w.get('any')
            if not name:
                return self.errors.append((q, None, 'aucun nom (ni rapport ni Wikidata)'))
            data = {'name': name, 'otherNames': [{'language': 'en', 'form': w.get('en') or name}],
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
