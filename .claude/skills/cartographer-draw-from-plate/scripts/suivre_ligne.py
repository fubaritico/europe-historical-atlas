"""Follow a printed boundary line on a calibrated plate, inside a narrow corridor around a first guess, and say where the
line is missing.

  O=/Volumes/Acer/atlas-historien/outils
  $O/py suivre_ligne.py <calage.json> <out.json> --country PRT --colour green [--radius 20] [--step 12] [--scale 2]

The first guess is today's outline of the country (Natural Earth, mainland) projected on the plate: the medieval
border is near it nearly everywhere. Between two consecutive guess points a shortest path is searched through the
plate's pixels, cheap on pixels of the line's colour, FORBIDDEN outside a corridor of `radius` working pixels around
the guess (so the path cannot shortcut through a province line or another state's line). Where the line is absent the
path goes straight and that stretch is reported with its coverage (share of path pixels on the line): a stretch with
low coverage is a place where the printed line is not where today's border is, or is not printed — to look at, never to hide.
Output: the ring in (lon, lat), its area against today's, and the low-coverage stretches with their (lon, lat).
numpy, pillow, shapely, pyproj.
"""
import argparse
import heapq
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import caler_grille as C  # noqa: E402
import relever_region as R  # noqa: E402
import verifier_calage as V  # noqa: E402
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '../../research-bulk-entry/scripts'))
import plan_geo as PG  # noqa: E402

ON_LINE, OFF_LINE = 0.1, 1.0


def corridor(shape, ring_w, radius):
    """Rasterise a corridor around a closed polyline.

    Args:
        shape (tuple): (height, width) of the working image, in pixels.
        ring_w (Sequence[Sequence[float]]): the polyline's points (x, y) in working pixels; the polyline is closed.
        radius (float): half-width of the corridor in working pixels.

    Returns:
        numpy.ndarray: boolean mask, True inside the corridor.
    """
    im = Image.new('L', (shape[1], shape[0]), 0)
    pts = [tuple(p) for p in ring_w] + [tuple(ring_w[0])]
    ImageDraw.Draw(im).line(pts, fill=255, width=int(2 * radius + 1))
    return np.asarray(im) > 0


def shortest(cost, a, b, window):
    """Find the cheapest 8-connected path between two pixels (Dijkstra).

    Args:
        cost (numpy.ndarray): float cost per pixel; np.inf forbids a pixel.
        a (tuple): start pixel (x, y).
        b (tuple): end pixel (x, y).
        window (tuple): (x0, y0, x1, y1), the half-open box the search is confined to.

    Returns:
        list | None: the pixels from `a` to `b`, or None when `b` cannot be reached inside the window.
    """
    x0, y0, x1, y1 = window
    dist = {a: 0.0}
    prev = {}
    heap = [(0.0, a)]
    while heap:
        d, (x, y) = heapq.heappop(heap)
        if (x, y) == b:
            path = [b]
            while path[-1] != a:
                path.append(prev[path[-1]])
            return path[::-1]
        if d > dist.get((x, y), 1e18):
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                nx, ny = x + dx, y + dy
                if not (x0 <= nx < x1 and y0 <= ny < y1) or not np.isfinite(cost[ny, nx]):
                    continue
                nd = d + cost[ny, nx] * (1.4142 if dx and dy else 1.0)
                if nd < dist.get((nx, ny), 1e18):
                    dist[(nx, ny)] = nd
                    prev[(nx, ny)] = (x, y)
                    heapq.heappush(heap, (nd, (nx, ny)))
    return None


def resample(ring, step):
    """Place points at regular spacing along a closed polyline.

    Args:
        ring (Sequence[Sequence[float]]): the polyline's points (x, y).
        step (float): spacing along the line, in the same units.

    Returns:
        list[numpy.ndarray]: the new points, in order; the polyline is treated as closed.
    """
    pts = [np.asarray(p, float) for p in ring] + [np.asarray(ring[0], float)]
    out, carry = [pts[0]], 0.0
    for p, q in zip(pts[:-1], pts[1:]):
        seg = np.linalg.norm(q - p)
        t = step - carry
        while t <= seg:
            out.append(p + (q - p) * (t / seg))
            t += step
        carry = (carry + seg) % step if seg else carry
    return out[:-1] if len(out) > 1 and np.linalg.norm(out[-1] - out[0]) < step / 2 else out


def guide_from_mask(line, close_r):
    """Make a first-guess ring from the line mask itself, for a state with no useful modern outline.

    Closes the gaps of the line by a dilation, fills what the line encloses, keeps the biggest enclosed shape, erodes it back and returns its outline.
    The result is only a corridor guide: the ring finally kept follows the printed line.

    Args:
        line (numpy.ndarray): boolean mask of the line, in working pixels.
        close_r (int): dilation radius in working pixels that closes the gaps of the line.

    Returns:
        numpy.ndarray: the outline's (x, y) vertices in working pixels, shape (n, 2).
    """
    closed = R.dilate(line, close_r)
    free = R.label_regions(closed)
    outside = free[0, 0]
    filled = (free != outside) | closed                       # everything the line encloses, line included
    filled = ~R.dilate(~filled, close_r)                      # erosion by the same radius
    lab = R.label_regions(~filled)                            # the filled shapes as regions
    sizes = np.bincount(lab.ravel())
    sizes[0] = 0
    shape = lab == int(np.argmax(sizes))
    geom = R.vectorise(shape, 1).buffer(0)
    poly = max(geom.geoms, key=lambda g: g.area) if geom.geom_type == 'MultiPolygon' else geom
    return np.array(poly.simplify(2.0).exterior.coords)


def clip_mask(shape, to_px, scale, keep='ESP,PRT', drop='FRA', sea_km=15.0, drop_shrink_km=5.0):
    """Rasterise where a state's line can be: some countries with a sea margin, minus other countries shrunk.

    Computed in local flat kilometres, then back to degrees, then to the plate's pixels, so the margins are real distances.

    Args:
        shape (tuple): (height, width) of the working image.
        to_px (Callable): maps (lon, lat) rows to ORIGINAL plate pixels (the inverse model of the calibration).
        scale (int): original pixels per working pixel.
        keep (str): comma-separated Natural Earth codes whose land is kept (default 'ESP,PRT').
        drop (str): comma-separated codes whose land is removed (default 'FRA').
        sea_km (float): margin of sea kept around `keep`, in km (default 15.0).
        drop_shrink_km (float): how far `drop` is shrunk before removal, so a strip along the border stays (default 5.0).

    Returns:
        numpy.ndarray: boolean mask, True where line pixels are accepted.
    """
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    def km(ring):
        """Project a (lon, lat) ring to the working plane (Web Mercator, plan_geo.py).

        Args:
            ring (Iterable): (lon, lat) pairs.

        Returns:
            list[tuple]: (x km, y km) pairs of the plane.
        """
        return PG.ring_to_plane(ring)

    def deg(ring):
        """Project a ring of the working plane back to (lon, lat).

        Args:
            ring (Iterable): (x km, y km) pairs of the plane.

        Returns:
            list[tuple]: (lon, lat) pairs.
        """
        return PG.ring_to_deg(ring)

    def union(codes):
        """Union the polygons of several countries, in kilometres.

        Args:
            codes (str): comma-separated Natural Earth codes.

        Returns:
            shapely.geometry.base.BaseGeometry: the union.
        """
        return unary_union([Polygon(km(r)).buffer(0) for c in codes.split(',') for r in V.country_rings(c)])

    zone = union(keep).buffer(sea_km).difference(union(drop).buffer(-drop_shrink_km))
    img = Image.new('L', (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(img)
    for part in (list(zone.geoms) if zone.geom_type == 'MultiPolygon' else [zone]):
        d.polygon([tuple(p) for p in to_px(np.array(deg(part.exterior.coords))) / scale], fill=255)
        for hole in part.interiors:
            d.polygon([tuple(p) for p in to_px(np.array(deg(hole.coords))) / scale], fill=0)
    return np.asarray(img) > 0


def follow_ring(line, guess_w, radius, step):
    """Follow a printed line around a closed first guess, inside a narrow corridor, and report where the line is missing.

    Each guess point is snapped to a line pixel within 5 px if one lies in the corridor; between consecutive snapped points the cheapest path is searched (line pixels cost 0.1, others 1.0, pixels outside the corridor are forbidden), so the path cannot shortcut through a line outside the corridor.

    Args:
        line (numpy.ndarray): boolean mask of the line colour, working pixels.
        guess_w (Sequence): the first guess ring, points (x, y) in working pixels.
        radius (float): corridor half-width in working pixels.
        step (float): spacing of the guess points in working pixels.

    Returns:
        tuple: (path, coverage). `path` is the list of (x, y) pixels around the ring; `coverage` is a list of (index in path where a stretch starts, share of that stretch's pixels that lie on the line, 0-1).
    """
    cost = np.where(line, ON_LINE, OFF_LINE).astype(float)
    cost[~corridor(line.shape, guess_w, radius)] = np.inf
    pts = resample(guess_w, step)
    snapped = []
    for p in pts:                       # snap each guess point to a line pixel within 5 px, if one exists in the corridor
        x, y = int(round(p[0])), int(round(p[1]))
        best, bd = (x, y), 1e9
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                xx, yy = x + dx, y + dy
                if 0 <= yy < line.shape[0] and 0 <= xx < line.shape[1] and line[yy, xx] and np.isfinite(cost[yy, xx]):
                    dd = dx * dx + dy * dy
                    if dd < bd:
                        best, bd = (xx, yy), dd
        snapped.append(best)
    path, coverage = [], []
    for i, a in enumerate(snapped):
        b = snapped[(i + 1) % len(snapped)]
        win = (max(min(a[0], b[0]) - int(radius) - 2, 0), max(min(a[1], b[1]) - int(radius) - 2, 0),
               min(max(a[0], b[0]) + int(radius) + 3, line.shape[1]), min(max(a[1], b[1]) + int(radius) + 3, line.shape[0]))
        seg = shortest(cost, a, b, win) or [a, b]
        on = sum(1 for x, y in seg if line[y, x]) / max(len(seg), 1)
        coverage.append((len(path), on))
        path.extend(seg[:-1])
    return path, coverage


def main() -> None:
    """Follow one state's line on a calibrated plate and write the ring, its area and its weak stretches.

    Usage: see the module docstring. Writes `<out.json>` (country, areaKm2, ringLonLat, ringPixels, weakStretches, meanCoverage) and `<out>-overlay.png`.
    The first guess is today's outline of --country, or, with --guide-close, made from the line itself.
    """
    ap = argparse.ArgumentParser()
    ap.add_argument('calage')
    ap.add_argument('out')
    ap.add_argument('--country', help='Natural Earth adm0_a3, e.g. PRT (the first guess is today\'s outline)')
    ap.add_argument('--name', help='name for the output when there is no --country')
    ap.add_argument('--guide-close', type=int, help='no modern outline: make the first guess from the line itself, closing gaps of this many working pixels')
    ap.add_argument('--colour', required=True, choices=sorted(R.COLOURS))
    ap.add_argument('--radius', type=float, default=20.0, help='corridor half-width, working pixels')
    ap.add_argument('--step', type=float, default=12.0, help='spacing of the guess points, working pixels')
    ap.add_argument('--scale', type=int, default=2)
    ap.add_argument('--clip', action='store_true', help='keep only line pixels on the peninsula (+15 km of sea), out of France')
    a = ap.parse_args()
    cal = json.load(open(a.calage))
    to_px = V.inverse_model(cal)
    line = R.dilate(R.line_mask(cal['image'], a.colour, a.scale), 1)
    if a.clip:
        line &= clip_mask(line.shape, to_px, a.scale)
    if a.country:
        rings = V.country_rings(a.country)
        main_ring = max(rings, key=lambda r: C.km_between(r[:-1], r[1:]).sum())      # the mainland: the longest outline
        guess_px = to_px(main_ring) / a.scale
    else:
        guess_px = guide_from_mask(line, a.guide_close)
        main_ring = None
    path, coverage = follow_ring(line, guess_px, a.radius, a.step)
    coef = np.array(cal['coef'])
    ring_px = np.array(path, float) * a.scale
    ring_ll = C.apply(coef, ring_px, cal['degree'])
    weak = []
    for (i, cov), (j, _) in zip(coverage, coverage[1:] + [(len(path), 1.0)]):
        if cov < 0.5 and j > i:
            lon, lat = ring_ll[i]
            weak.append({'lon': round(float(lon), 3), 'lat': round(float(lat), 3), 'coverage': round(cov, 2)})
    json.dump({'country': a.country or a.name, 'plate': cal['image'], 'areaKm2': R.area_km2(ring_ll), 'todayAreaKm2': R.area_km2(main_ring) if main_ring is not None else None,
               'ringLonLat': ring_ll.tolist(), 'ringPixels': ring_px.tolist(), 'weakStretches': weak,
               'meanCoverage': float(np.mean([c for _, c in coverage]))}, open(a.out, 'w'), indent=1)
    im = Image.open(cal['image']).convert('RGB')
    ImageDraw.Draw(im).line([tuple(p) for p in ring_px] + [tuple(ring_px[0])], fill=(255, 0, 255), width=4)
    ImageDraw.Draw(im).line([tuple(p) for p in guess_px * a.scale], fill=(0, 200, 255), width=2)
    im.resize((im.width // 2, im.height // 2)).save(a.out.rsplit('.', 1)[0] + '-overlay.png')
    print('%s : %d points, surface %.0f km2%s, trait suivi sur %.0f %% du tour, %d tronçon(s) sans trait' % (
        a.country or a.name, len(path), R.area_km2(ring_ll), (' (aujourd\'hui %.0f)' % R.area_km2(main_ring)) if main_ring is not None else '',
        100 * np.mean([c for _, c in coverage]), len(weak)))


if __name__ == '__main__':
    main()
