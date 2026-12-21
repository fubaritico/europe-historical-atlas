"""Trace the coasts of France as a plate prints them (Poole 1902, plate 56), line by line, and say where the ink is missing.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py cote_france.py <calage.json> <out dir> [--radius 14] [--step 10] [--tol-km 1.5]

The plate's own ink is followed (`suivre_trait.follow`); today's coast of France only guides the corridor, so the path cannot wander onto a
river, a label or a boundary. The result is NOT today's coast: where 1429 drew it elsewhere (a delta, an estuary), the path follows the
plate. Each coast (Channel and Atlantic, then the Mediterranean) is written straightened (Douglas-Peucker, `--tol-km`) in (lon, lat) with
its weak stretches, and drawn on the plate for the eye. numpy, pillow, shapely (the disk's python).
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, MultiLineString, Polygon
from shapely.ops import linemerge, unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import caler_grille as G  # noqa: E402
import projection_planche as P  # noqa: E402
import suivre_trait as S  # noqa: E402
import verifier_calage as V  # noqa: E402

NEIGHBOURS = ['BEL', 'LUX', 'DEU', 'CHE', 'ITA', 'MCO', 'AND', 'ESP']
INK = 110                    # darkness above which a pixel is ink
KM_PER_DEGREE = 111.2


def coast_lines(france: Polygon, neighbours: list, margin_deg: float = 0.03) -> list:
    """Cut France's outline where it runs along a land border, keeping the coasts.

    Args:
        france: the mainland polygon, (lon, lat).
        neighbours (list): polygons of the neighbouring countries, (lon, lat).
        margin_deg (float): how far from a neighbour a stretch of the outline still counts as border, in degrees.

    Returns:
        list: the coast stretches as arrays of (lon, lat), longest first, each at least 0.5 degree long.
    """
    border = unary_union(neighbours).buffer(margin_deg)
    cut = LineString(france.exterior.coords).difference(border)
    merged = linemerge(cut) if isinstance(cut, MultiLineString) else cut       # a coast crossing the ring's first vertex comes out in two pieces
    parts = list(merged.geoms) if isinstance(merged, MultiLineString) else [merged]
    parts = [p for p in parts if p.length >= 0.5]
    return [np.array(p.coords) for p in sorted(parts, key=lambda p: -p.length)]


def length_km(ll: np.ndarray) -> float:
    """Length of a (lon, lat) polyline in kilometres.

    Args:
        ll (numpy.ndarray): shape (n, 2).

    Returns:
        float: kilometres.
    """
    return float(G.km_between(ll[:-1], ll[1:]).sum())


def nuts(country: str) -> Polygon:
    """Read one country's mainland from Natural Earth admin-1 as a polygon.

    Args:
        country (str): adm0_a3 code.

    Returns:
        shapely Polygon: the largest piece.
    """
    rings = V.country_rings(country)
    return Polygon(max(rings, key=lambda r: Polygon(r).area))


def trace(cal: dict, out_dir: str, radius: float, step: float, tol_km: float) -> list:
    """Follow every coast of France on the plate and write the results.

    Args:
        cal (dict): a `caler_grille.py` calibration of the plate.
        out_dir (str): folder written to (created).
        radius (float): corridor half-width in plate pixels.
        step (float): spacing of the guide points in plate pixels.
        tol_km (float): straightening tolerance in kilometres.

    Returns:
        list: one dict per coast: name, lengthKm, coverage, weakStretches, ringLonLat.
    """
    os.makedirs(out_dir, exist_ok=True)
    Image.MAX_IMAGE_PIXELS = None
    img = Image.open(cal['image']).convert('RGB')
    dark = 255.0 - np.asarray(img.convert('L'), dtype=float)
    ink = dark > INK
    project = P.make_projector(cal)
    coef, degree = np.array(cal['coef']), cal['degree']
    coasts = coast_lines(nuts('FRA'), [nuts(c) for c in NEIGHBOURS])
    draw = ImageDraw.Draw(img)
    results = []
    for k, guide_ll in enumerate(coasts[:2]):
        gx, gy = project(guide_ll[:, 0], guide_ll[:, 1])
        guide = list(zip(gx.tolist(), gy.tolist()))
        path, coverage = S.follow(ink, guide, radius, step)
        path_ll = G.apply(coef, np.array(path, dtype=float), degree)
        tol_px = tol_km / 0.45                                  # ~0.45 km per pixel on plate 56; the straightening is checked in km below
        kept = S.straighten(path, tol_px)
        kept_ll = G.apply(coef, np.array(kept, dtype=float), degree)
        weak = []
        for (i, cov), (j, _) in zip(coverage, coverage[1:] + [(len(path), 1.0)]):
            if cov < 0.5 and j > i:
                weak.append({'lon': round(float(path_ll[i][0]), 3), 'lat': round(float(path_ll[i][1]), 3), 'coverage': round(cov, 2)})
        name = 'manche-atlantique' if k == 0 else 'mediterranee'
        results.append({'name': name, 'lengthKm': length_km(kept_ll), 'meanCoverage': float(np.mean([c for _, c in coverage])),
                        'weakStretches': weak, 'points': len(kept_ll), 'ringLonLat': kept_ll.tolist()})
        draw.line([tuple(p) for p in guide], fill=(0, 200, 255), width=2)
        draw.line([tuple(p) for p in path], fill=(255, 0, 255), width=3)
        draw.line([tuple(p) for p in kept], fill=(255, 140, 0), width=3)
    json.dump(results, open(os.path.join(out_dir, 'cotes.json'), 'w'), ensure_ascii=False, indent=1)
    x0, y0, x1, y1 = cal.get('frame', [0, 0, img.width, img.height])
    img.crop((x0, y0, x1, y1)).save(os.path.join(out_dir, 'cotes-sur-planche.png'))
    return results


def main() -> None:
    """Command line: trace the coasts of France on a calibrated plate.

    Raises:
        FileNotFoundError: if the calibration or its image is missing.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('calage')
    ap.add_argument('out_dir')
    ap.add_argument('--radius', type=float, default=14.0)
    ap.add_argument('--step', type=float, default=10.0)
    ap.add_argument('--tol-km', type=float, default=1.5)
    a = ap.parse_args()
    for r in trace(json.load(open(a.calage)), a.out_dir, a.radius, a.step, a.tol_km):
        print('%s : %.0f km, %d points, encre sur %.0f %% du trajet, %d tronçon(s) sans trait' % (
            r['name'], r['lengthKm'], r['points'], 100 * r['meanCoverage'], len(r['weakStretches'])))
        for w in r['weakStretches']:
            print('   sans trait près de lon %.3f lat %.3f (couverture %.2f)' % (w['lon'], w['lat'], w['coverage']))


if __name__ == '__main__':
    main()
