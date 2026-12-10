"""Follow a printed line (a coast, a boundary) on a plate, between guide points, through the ink, and say where the ink is missing.

The guide is a rough polyline in pixels (today's coast projected on the plate, say): it only keeps the path in a narrow corridor, so it
cannot shortcut through a river, a label or another boundary. The path itself is the cheapest one through the plate's ink between
consecutive guide points snapped onto the ink; where there is no ink it goes straight and the stretch is reported with its coverage
(share of its pixels on ink). A stretch with low coverage is a place to look at, never to hide. numpy and shapely (pillow only to draw
the corridor).
"""
import heapq

import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString

ON_INK, OFF_INK = 0.1, 1.0


def corridor_mask(shape: tuple, polyline: list, radius: float) -> np.ndarray:
    """Mark the pixels within `radius` of a polyline.

    Args:
        shape (tuple): (height, width) of the plate.
        polyline (list): points (x, y) in pixels.
        radius (float): half-width of the corridor in pixels.

    Returns:
        numpy.ndarray: boolean mask, shape `shape`.
    """
    img = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(img).line([tuple(p) for p in polyline], fill=255, width=int(round(2 * radius)) + 1)
    return np.asarray(img) > 0


def cheapest_path(cost: np.ndarray, a: tuple, b: tuple, window: tuple):
    """Find the cheapest 8-connected path between two pixels (Dijkstra).

    Args:
        cost (numpy.ndarray): cost per pixel; np.inf forbids a pixel.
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
                nx, ny = x + dx, y + dy
                if (dx == 0 and dy == 0) or not (x0 <= nx < x1 and y0 <= ny < y1) or not np.isfinite(cost[ny, nx]):
                    continue
                nd = d + cost[ny, nx] * (1.4142 if dx and dy else 1.0)
                if nd < dist.get((nx, ny), 1e18):
                    dist[(nx, ny)] = nd
                    prev[(nx, ny)] = (x, y)
                    heapq.heappush(heap, (nd, (nx, ny)))
    return None


def resample(polyline: list, step: float) -> list:
    """Place points along a polyline at an even spacing, ends included.

    Args:
        polyline (list): points (x, y).
        step (float): spacing in pixels.

    Returns:
        list: the points, as (x, y) floats; at least the two ends.
    """
    line = LineString(polyline)
    n = max(int(line.length // step), 1)
    pts = [line.interpolate(i * line.length / n) for i in range(n + 1)]
    return [(p.x, p.y) for p in pts]


def snap_to_ink(ink: np.ndarray, usable: np.ndarray, p: tuple, radius: int):
    """Move a point onto the nearest usable ink pixel within `radius`.

    Args:
        ink (numpy.ndarray): boolean mask of the printed line.
        usable (numpy.ndarray): boolean mask of the corridor.
        p (tuple): the point (x, y), floats.
        radius (int): search half-width in pixels.

    Returns:
        tuple | None: (x, y) integer pixel, or None when there is no ink within `radius`.
    """
    x, y = int(round(p[0])), int(round(p[1]))
    best, best_d = None, 1e9
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            xx, yy = x + dx, y + dy
            if 0 <= yy < ink.shape[0] and 0 <= xx < ink.shape[1] and ink[yy, xx] and usable[yy, xx] and dx * dx + dy * dy < best_d:
                best, best_d = (xx, yy), dx * dx + dy * dy
    return best


def follow(ink: np.ndarray, guide: list, radius: float, step: float) -> tuple:
    """Follow the ink along an open guide polyline, inside a corridor around it.

    Args:
        ink (numpy.ndarray): boolean mask of the printed line, shape (height, width).
        guide (list): the rough path, points (x, y) in pixels.
        radius (float): corridor half-width in pixels.
        step (float): spacing of the guide points the path is anchored to, in pixels.

    Returns:
        tuple: (path, coverage). `path` is the list of (x, y) pixels from the first guide point to the last; `coverage` is a list of
        (index in path where a stretch starts, share of that stretch's pixels on ink, 0-1).
    """
    usable = corridor_mask(ink.shape, guide, radius)
    cost = np.where(ink, ON_INK, OFF_INK).astype(float)
    cost[~usable] = np.inf
    points = resample(guide, step)
    snapped = [snap_to_ink(ink, usable, p, int(radius)) for p in points]
    # an interior guide point with no ink near it is dropped (it would drag the path off the line); the two ends stay where they are
    snapped[0] = snapped[0] or (int(round(points[0][0])), int(round(points[0][1])))
    snapped[-1] = snapped[-1] or (int(round(points[-1][0])), int(round(points[-1][1])))
    anchors = [a for a in snapped if a is not None]
    path, coverage = [], []
    for a, b in zip(anchors, anchors[1:]):
        if a == b:
            continue
        r = int(radius)
        window = (max(min(a[0], b[0]) - r - 2, 0), max(min(a[1], b[1]) - r - 2, 0),
                  min(max(a[0], b[0]) + r + 3, ink.shape[1]), min(max(a[1], b[1]) + r + 3, ink.shape[0]))
        seg = cheapest_path(cost, a, b, window) or [a, b]
        coverage.append((len(path), sum(1 for x, y in seg if ink[y, x]) / len(seg)))
        path.extend(seg[:-1])
    path.append(anchors[-1])
    return path, coverage


def straighten(path: list, tolerance: float) -> list:
    """Replace a pixel path by straight segments that stay within a tolerance of it (Douglas-Peucker).

    Args:
        path (list): points (x, y).
        tolerance (float): the largest distance a dropped point may lie from the simplified line, in the same unit as the points.

    Returns:
        list: the kept points, ends included.
    """
    kept = LineString(path).simplify(tolerance, preserve_topology=False)
    return [(x, y) for x, y in kept.coords]
