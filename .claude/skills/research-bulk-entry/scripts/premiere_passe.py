"""The first pass on the dates of a territory, on Wikidata, before the hunt asks a work (the dev, 2026-12-22: « une
première passe sur Wikidata et Wikipédia … dans la base comme date de l'élément ») — read by chasse.py.

Two pairs of dates, each kept only when Wikidata states it, never guessed:

- **the territory's existence**: its inception (P571) and its dissolution (P576);
- **the « sous l'autorité de » element**: a statement of the territory whose value is its suzerain — its country
  (P17), what it is part of (P361), where it lies (P131), its parent organization (P749) — and its start time (P580),
  end time (P582) qualifiers. The comté de Flandre under the royaume de France: P17 with P580 864, P582 1529.

The Wikipedia article is not read here: its infobox gives the existence of a territory, which Wikidata already holds, and
its prose is read by the hunt like any text. A date found here enters the base as the element's (or the territory's),
its source the Wikidata item (kind « crowd-database »); what Wikidata does not date stays the hunt's question.

Pure but for the reads it is handed (``fetch``: a URL → its JSON); a failed read is said and gives nothing.
"""
import json
import re
import sys
import urllib.parse
import urllib.request

#: The statements that can say a territory is under the authority of another.
DEPENDENCE_PROPERTIES = ('P17', 'P361', 'P131', 'P749')

#: Wikidata's own API and its entities' data.
API = 'https://www.wikidata.org/w/api.php'
ENTITY = 'https://www.wikidata.org/wiki/Special:EntityData/%s.json'
PAGE = 'https://www.wikidata.org/wiki/%s'

#: Wikidata asks automated clients to name themselves (no contact address: a generic name).
USER_AGENT = 'historical-atlas-research/0.1 (non-commercial)'


def fetch_json(url):
    """GET a JSON document from Wikidata.

    Args:
        url (str): the URL.

    Returns:
        dict: the document.
    """
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as r:  # noqa: S310 — a fixed https address of Wikidata
        return json.loads(r.read().decode('utf-8'))


def year_of(time):
    """The year of a Wikidata time value (« +0864-00-00T00:00:00Z », « -0044-03-15T00:00:00Z »).

    Args:
        time (str | None): the value's ``time``.

    Returns:
        int | None: the year, negative before the era; None when it cannot be read.
    """
    m = re.match(r'^([+-])(\d+)-', time or '')
    if not m:
        return None
    year = int(m.group(2))
    return -year if m.group(1) == '-' else year


def _snak_year(snak):
    value = (snak.get('datavalue') or {}).get('value')
    return year_of(value.get('time')) if isinstance(value, dict) else None


def _value_id(snak):
    value = (snak.get('datavalue') or {}).get('value')
    return value.get('id') if isinstance(value, dict) else None


def existence(entity):
    """The years a territory exists, as Wikidata states them.

    Args:
        entity (dict): the item's data (``entities[qid]``).

    Returns:
        tuple[int | None, int | None]: its inception and its dissolution.
    """
    claims = entity.get('claims') or {}

    def first(prop):
        for st in claims.get(prop) or []:
            year = _snak_year(st.get('mainsnak') or {})
            if year is not None:
                return year
        return None

    return first('P571'), first('P576')


def dependence(entity, suzerain_qid):
    """The dates of the territory's dependence on a suzerain, as a statement of Wikidata gives them.

    Args:
        entity (dict): the territory's item data.
        suzerain_qid (str): the suzerain's QID.

    Returns:
        dict | None: ``{'start', 'end', 'property'}`` from the first statement naming the suzerain with a start time;
        None when no statement dates it.
    """
    claims = entity.get('claims') or {}
    for prop in DEPENDENCE_PROPERTIES:
        for st in claims.get(prop) or []:
            if _value_id(st.get('mainsnak') or {}) != suzerain_qid:
                continue
            quals = st.get('qualifiers') or {}
            starts = [y for y in (_snak_year(s) for s in quals.get('P580') or []) if y is not None]
            ends = [y for y in (_snak_year(s) for s in quals.get('P582') or []) if y is not None]
            if starts:
                return {'start': min(starts), 'end': max(ends) if ends else None, 'property': prop}
    return None


def entity_of(qid, fetch):
    """The item data of a QID.

    Args:
        qid (str): the QID.
        fetch (callable): a URL → its JSON.

    Returns:
        dict | None: the item's data; None when it cannot be read (said on the standard error).
    """
    try:
        return ((fetch(ENTITY % qid).get('entities') or {}).get(qid)) or None
    except Exception as error:  # noqa: BLE001 — a read that fails gives no date, and is said
        print('[premiere_passe] Wikidata %s illisible : %s' % (qid, error), file=sys.stderr)
        return None


def find_qid(name, same_name, fetch, language='fr'):
    """The QID of a territory found by its name, kept only when one of its labels is that name.

    Args:
        name (str): the territory's name.
        same_name (callable): two names → whether they name the same thing (chasse_noms.same_name).
        fetch (callable): a URL → its JSON.
        language (str): the language searched.

    Returns:
        str | None: the QID, or None when no result bears the name.
    """
    url = API + '?' + urllib.parse.urlencode(
        {'action': 'wbsearchentities', 'search': name, 'language': language, 'uselang': language, 'format': 'json', 'limit': 5})
    try:
        results = fetch(url).get('search') or []
    except Exception as error:  # noqa: BLE001 — a search that fails finds nothing, and is said
        print('[premiere_passe] recherche Wikidata « %s » impossible : %s' % (name, error), file=sys.stderr)
        return None
    for r in results:
        labels = [r.get('label') or ''] + [m for m in [(r.get('match') or {}).get('text')] if m]
        if any(same_name(name, lab) for lab in labels):
            return r.get('id')
    return None


def first_pass(territory, suzerain, same_name, fetch=fetch_json, territory_qid=None, suzerain_qid=None):
    """What Wikidata dates of a territory and of its element under a suzerain.

    Args:
        territory (str): the territory's name.
        suzerain (str | None): its suzerain's name; None for a sovereign element (only the existence is read).
        same_name (callable): two names → whether they name the same thing.
        fetch (callable): a URL → its JSON.
        territory_qid (str | None): the territory's QID when already known.
        suzerain_qid (str | None): the suzerain's QID when already known.

    Returns:
        dict: ``{'qid', 'exists': (start, end), 'element': {'start', 'end', 'property'} | None, 'witness': dict | None}``;
        ``qid`` None when the territory is not found — then nothing else is read.
    """
    out = {'qid': None, 'exists': (None, None), 'element': None, 'witness': None}
    qid = territory_qid or find_qid(territory, same_name, fetch)
    if not qid:
        return out
    entity = entity_of(qid, fetch)
    if entity is None:
        return out
    out['qid'], out['exists'] = qid, existence(entity)
    above = suzerain_qid or (find_qid(suzerain, same_name, fetch) if suzerain else None)
    if above:
        element = dependence(entity, above)
        if element:
            out['element'] = element
            end = ', P582 %d' % element['end'] if element['end'] is not None else ''
            out['witness'] = {
                'work': 'Wikidata, %s' % qid, 'kind': 'crowd-database', 'wikidata': qid,
                'where': '%s %s, P580 %d%s' % (element['property'], above, element['start'], end),
                'quote': '%s (%s) %s %s (%s) : début %d%s' % (
                    territory, qid, element['property'], suzerain, above, element['start'],
                    ', fin %d' % element['end'] if element['end'] is not None else ''),
                'file': PAGE % qid,
            }
    return out
