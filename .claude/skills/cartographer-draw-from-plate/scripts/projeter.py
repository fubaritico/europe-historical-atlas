"""Project a calibrated plate into a drawing plan — one command, one folder, nothing left over.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py projeter.py <spec.json>

Steps, always in this order: (1) calibrate the plate by its graticule (caler_grille.py), error in km; (2) trace each state on the
plate (suivre_ligne.py); (3) complete the partition (etats_peninsule.py); (4) join the borders of the states (raccord_frontieres.py: median line, `prefer` pairs, one simplification per border), then the direct vassals of the
states named in `vassals_of` from the CMS (the territory under the sovereign in each place's chain, a Voronoi cell of its places
inside the state's outline); (5) write `polities.json` and `registry.json` in the Cartographer's format with SHARED anchors
(exporter_plan.py); (6) draw them over the atlas's relief (rendre_plan.py); (7) optionally set every place of the CMS against the
states (montrer_peninsule.py). Every intermediate file goes through espace_travail.Workspace: when the run ends well, the script
itself deletes them, and `manifest.json` says what stays and what went; when it fails, it deletes nothing and names the folder.

spec.json: see projeter.iberie-1400.json next to this file. Reads packages/cms/cms.db read-only; writes under spec['out'], and,
with « confrontation », the sovereign expected for each place in spec['souverain_attendu'] (the research's resultats/).
"""

import os as _os
import sys as _sys

_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', '_lib'))
from places import ARCHIVE  # noqa: E402

import json
import os
import shutil
import sqlite3
import subprocess
import sys

from shapely.geometry import Point

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '../../research-bulk-entry/scripts'))
import controle_cadre as K  # noqa: E402
import espace_travail as E  # noqa: E402
import exporter_plan as X  # noqa: E402
import grouper_desaccords as GD  # noqa: E402
import montrer_peninsule as MP  # noqa: E402
import mordre_mer as MB  # noqa: E402
import plan_geo as PG  # noqa: E402
import montrer_vassaux as MV  # noqa: E402
import raccord_frontieres as RF  # noqa: E402
import rendre_plan as RP  # noqa: E402
import temoins as TM  # noqa: E402
import verifier_calage as V  # noqa: E402

ENV = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
PY = f'{ARCHIVE}/outils/py'     # the disk's launcher: it puts outils/python (numpy, pillow, shapely…) on the path


def run(script: str, *args: str) -> None:
    """Run one script of this folder through the disk's launcher.

    Args:
        script (str): the script's file name, in this folder.
        *args (str): its command-line arguments.

    Raises:
        subprocess.CalledProcessError: if the script exits non-zero; the run stops there.
    """
    subprocess.run([PY, os.path.join(HERE, script)] + list(args), check=True, env=ENV)


def chain_rows(db, title_id: int, year: int, limit: int = 12) -> list:
    """Climb the chain of effective hierarchy links from a title to a sovereign.

    Args:
        db (sqlite3.Connection): the CMS database, read-only.
        title_id (int): the holder's title.
        year (int): the links must cover this year.
        limit (int): safety cap on the chain's length (default 12); a cycle also ends the climb.

    Returns:
        list[tuple]: (territory id, name, kind, wikidata) from the holder up to the sovereign.
    """
    rows, seen, tid = [], set(), title_id
    while tid and tid not in seen and len(rows) < limit:
        seen.add(tid)
        row = db.execute('select tr.id, tr.name, tr.kind, tr.wikidata, t.sovereign from titles t left join territories tr on tr.id = t.territory_id '
                         'where t.id = ?', (tid,)).fetchone()
        if not row:
            break
        rows.append(row[:4])
        if row[4]:
            break
        link = db.execute("select suzerain_id from hierarchy_links where vassal_id = ? and nature = 'effective' and deleted_at is null "
                          'and date_start_year <= ? and (date_end_year is null or date_end_year >= ?) order by date_start_year desc',
                          (tid, year, year)).fetchone()
        tid = link[0] if link else None
    return rows


def vassal_polities(db, year: int, sovereign: dict, outline, plane) -> tuple:
    """Build the direct vassals of one state, as polity records with a provisional territory each.

    A place held by the sovereign himself reserves its Voronoi cell for him (no polity); a vassal with no place inside the outline gets no territory and is reported.

    Args:
        db (sqlite3.Connection): the CMS database, read-only.
        year (int): the plan's year.
        sovereign (dict): the state's spec ('id' and 'words', the words of its name in the CMS).
        outline (shapely.geometry.base.BaseGeometry): the state's disjoint outline in the working plane.
        plane (plan_geo.Plane): the region's plane, to read the areas of the report in true km2.

    Returns:
        tuple: (polity records with 'geometry' in the working plane, report lines).
    """
    words = [w.lower() for w in sovereign['words']]
    rows = db.execute("select p.name, p.location, pp.holder_title_id from place_periods pp join places p on p.id = pp.place_id "
                      "where pp.date_start_year = ? and pp.deleted_at is null and p.deleted_at is null and pp.holder_title_id is not null",
                      (year,)).fetchall()
    sites, labels, info, outside = [], [], {}, {}
    for name, loc, tid in rows:
        chain = chain_rows(db, tid, year)
        if not chain or not any(w in (chain[-1][1] or '').lower() for w in words):
            continue
        lon, lat = json.loads(loc)['coordinates'][:2]
        label = MV.DIRECT if len(chain) <= 1 else (chain[-2][1] or '?')
        if len(chain) > 1:
            info[label] = chain[-2]
        if outline.contains(Point(*K.to_km(lon, lat))):
            sites.append(K.to_km(lon, lat))
            labels.append(label)
        else:
            outside[label] = outside.get(label, 0) + 1
    cells = MV.partition(sites, labels, outline)
    polities, report = [], []
    colours = ['#c0392b', '#2471a3', '#d4ac0d', '#1e8449', '#7d3c98', '#117a8b', '#cb4b8a', '#7e5109', '#4d4d4d']
    for i, label in enumerate(sorted((l for l in set(labels) if l != MV.DIRECT), key=lambda l: -labels.count(l))):
        tr = info[label]
        polities.append({'id': X.slug(label), 'name': label, 'rank': tr[2] or 'lordship', 'colour': colours[i % len(colours)],
                         'suzerain': sovereign['id'], 'geometry': cells[label], 'wikidata': tr[3], 'territory': tr[0]})
        report.append('%-50s %4d lieux dans le contour, territoire provisoire %7.0f km2' % (label, labels.count(label), plane.true_km2(cells[label].area)))
    for label, n in sorted(outside.items(), key=lambda kv: -kv[1]):
        report.append('%-50s %4d lieux HORS du contour (îles, Roussillon, Sicile… : à dessiner ailleurs) %s' % (
            label, n, '— et %d dans le contour' % labels.count(label) if label in labels else ''))
    return polities, report


def main() -> None:
    """Run the whole projection for one spec file given as the first argument.

    Steps: calibrate, trace the states, complete the partition, make them disjoint, add the vassals, write the plan, draw it, optionally confront the CMS.
    The Workspace deletes the intermediates when the run ends well and keeps them, naming the folder, when it fails.

    Raises:
        subprocess.CalledProcessError: when a step's script fails.
    """
    spec = json.load(open(sys.argv[1], encoding='utf-8'))
    ws = E.Workspace(spec['out'])
    ok = False
    try:
        calage = ws.work('calage.json')
        spec_file = ws.work('calage.spec.json')
        json.dump(spec['plate'], open(spec_file, 'w'))
        run('caler_grille.py', spec_file, calage)
        outlines = {}
        for st in spec['states']:
            t = st.get('trace')
            if not t:
                continue
            out = ws.work('%s.json' % st['code'])
            ws.work('%s-overlay.png' % st['code'])
            args = [calage, out, '--colour', t['line'], '--radius', str(t['radius']), '--step', str(t['step']), '--scale', '2']
            args += ['--country', t['country']] if 'country' in t else ['--name', st['code'], '--guide-close', str(t['guide_close'])]
            if t.get('clip'):
                args.append('--clip')
            run('suivre_ligne.py', *args)
            outlines[st['code']] = out
        navarre, aragon = ws.work('navarre.json'), ws.work('aragon.json')
        run('etats_peninsule.py', ws.work_dir, '--portugal', outlines['PRT'], '--castille', outlines['CAS'], '--grenade', outlines['GRA'])
        outlines.update({'NAV': navarre, 'ARA': aragon})
        w_, s_, e_, n_ = [float(v) for v in spec.get('crop', '-11,35.5,5,45').split(',')]
        plane = PG.Plane(spec.get('lat_ref', (s_ + n_) / 2))        # every threshold of the spec is in TRUE km at this latitude; the work is done in the Cartographer's plane
        raccord = dict(spec.get('raccord', {}))
        for key, default in (('gap_km', 10.0), ('simplify_km', 0.4), ('spacing_km', 0.5)):
            raccord[key] = plane.km(raccord.get(key, default))
        polys, joined = RF.raccord({c: K.km_polygon(json.load(open(f))['ringLonLat']) for c, f in outlines.items()}, **raccord)
        witness_report = []
        if spec.get('temoins'):      # cities whose state is decided: the border moves to them, never the city
            tspec = spec['temoins']
            cms = sqlite3.connect('file:%s?mode=ro' % K.DB, uri=True)
            witnesses = []
            for name, _said, chosen in TM.read_decisions(tspec['decisions']):
                lon, lat = TM.locate(cms, name, spec['year'])
                witnesses.append({'name': name, 'point': Point(*K.to_km(lon, lat)), 'state': TM.state_code(chosen, spec['states'])})
            polys, witness_report = TM.apply(polys, witnesses, plane.km(tspec.get('margin_km', 6.0)), plane.km(tspec.get('max_bridge_km', 40.0)))
        land_polys = dict(polys)                                   # the land as traced and as the witnesses fixed it, before the sea is taken
        sea_km = spec.get('sea_km', 20.0)
        region_land = __import__('shapely.ops', fromlist=['unary_union']).unary_union(
            [K.km_polygon(list(r)) for c in spec.get('land_countries', ['ESP', 'PRT', 'FRA', 'AND', 'MAR', 'DZA']) for r in V.country_rings(c)])
        polys = MB.bite_sea(polys, region_land, plane.km(sea_km), spacing_km=plane.km(4.0))     # every state bites into the sea, up to sea_km
        polys, cleaned = RF.clean_partition(polys, radius_km=plane.km(spec.get('smooth_km', 1.5)), enclave_km2=plane.km2(spec.get('enclave_km2', 40.0)),
                                            hole_km2=plane.km2(spec.get('fill_holes_km2', 300.0)), coast_simplify_km=plane.km(0.15),
                                            settle_km2=plane.km2(5.0), min_sliver_km2=plane.km2(1.0))      # nothing parasitic along the coasts or between states
        sea_gain = {c: PG.true_area_km2(polys[c]) - PG.true_area_km2(land_polys[c]) for c in polys}      # true areas, geodesic: exact from Portugal to Norway
        year = spec['year']
        db = sqlite3.connect('file:%s?mode=ro' % K.DB, uri=True)
        polities, report = [], []
        for st in spec['states']:
            polities.append({'id': st['id'], 'name': st['name'], 'rank': st['rank'], 'colour': st['colour'], 'suzerain': None,
                             'geometry': polys[st['code']], 'wikidata': st.get('wikidata')})
        for st in spec['states']:
            if st['code'] in spec.get('vassals_of', []):
                vp, vr = vassal_polities(db, year, st, polys[st['code']], plane)
                polities += vp
                report += ['', 'Vassaux directs de %s :' % st['name']] + vr
        plan, registry = X.build(polities, year)
        X.write(ws.deliver('polities.json'), ws.deliver('registry.json'), plan, registry)
        areas = ['%-40s terre %8.0f km2 + mer %6.0f km2 (jusqu\'à %g km)%s' % (st['name'], PG.true_area_km2(land_polys[st['code']]), sea_gain[st['code']], sea_km,
                 ' (PROVISOIRE : province actuelle)' if st['code'] == 'NAV' else '') for st in spec['states']]
        from shapely.ops import unary_union
        land = unary_union([K.km_polygon(list(r)) for c in ('ESP', 'PRT') for r in V.country_rings(c)])
        gaps = [(g[0] / plane.scale ** 2, g[1]) for g in X.uncovered(land, [land_polys[st['code']] for st in spec['states']], plane.km2(20.0)) if w_ <= g[1][0] <= e_ and s_ <= g[1][1] <= n_]
        report = RF.describe(joined, plane.scale) + (TM.describe(witness_report, plane.scale) if witness_report else []) + RF.describe_cleaning(cleaned, spec.get('smooth_km', 1.5), spec.get('enclave_km2', 40.0), X.to_deg, plane.scale) + report
        report = ['Plan de travail : Web Mercator (celui du Cartographe) ; seuils en km vrais à %.2f° nord (échelle du plan x%.3f) ; les aires des États sont géodésiques (exactes), celles des détails du nettoyage lues à cette latitude.' % (plane.lat_ref, plane.scale), ''] + report
        report += ['', 'Terre de la péninsule (côtes d\'aujourd\'hui) qu\'aucun État ne couvre : %d morceaux de plus de 20 km2, %.0f km2 en tout' % (
            len(gaps), sum(g[0] for g in gaps))] + ['  %6.0f km2 vers (%.2f, %.2f)' % (a, ll[0], ll[1]) for a, ll in gaps[:8]]
        with open(ws.deliver('rapport.txt'), 'w', encoding='utf-8') as f:
            f.write('Plan de dessin %d\nCalage : voir manifest.json et l\'erreur ci-dessous\n\nÉtats :\n  ' % year + '\n  '.join(areas) + '\n' + '\n'.join(report) + '\n')
        RP.render(spec['out'], ws.deliver('plan.png'), spec.get('crop', '-11,35.5,5,45'), 2000)
        if spec.get('confrontation'):
            # the places are set against the plan AS IT WILL BE LAID (joined, cleaned, bitten by the sea), never against the raw traces
            MP.render(polys, ws.deliver('confrontation.png'), year, spec.get('crop', '-11,35.5,5,45'), 2000, spec.get('band_km', 5.0), spec.get('near_km', 15.0))
            ws.deliver('confrontation.txt')
            table = ws.deliver('confrontation.tsv')
            # The sovereign each place's chain must end at, read on the maps: it belongs to the research that uses it to check
            # the top of the chains (the dev, 2026-12-13), never to the drawing's folder. The spec names it, or the run stops.
            dest = spec.get('souverain_attendu')
            if not dest:
                sys.exit("ARRÊT : la spec n'a pas « souverain_attendu » — le chemin workspaces/find-sources/<année>/<zone>/resultats/"
                         "souverain-attendu-par-lieu-d-apres-les-cartes.tsv de la recherche qui s'en sert")
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            shutil.move(os.path.join(spec['out'], 'cadre-lieux.tsv'), dest)
            with open(ws.deliver('desaccords-par-cause.md'), 'w', encoding='utf-8') as f:      # the brief of the historian who corrects the cities
                f.write(GD.render(GD.read_table(table), 'confrontation.tsv') + '\n')
        ok = True
    finally:
        result = ws.finish(ok=ok)
    print('Plan écrit dans %s : %s ; %d fichiers de travail effacés par le script' % (spec['out'], ', '.join(result['kept']), len(result['removed'])))


if __name__ == '__main__':
    main()
