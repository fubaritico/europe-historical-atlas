"""The one working plane of the drawing scripts: the Cartographer's own, Web Mercator, in kilometres.

The atlas and the Cartographer display the map in Web Mercator (packages/core/src/geo/mercator.ts) and store every anchor as a (lon, lat)
in degrees. A script that cuts, joins and cleans polygons needs a flat plane in which a circle is a circle; Web Mercator is conformal
(shapes are kept, one plane for the whole of Europe, neighbouring regions join without a seam) — so the scripts work in it and give
back degrees, losslessly (the inverse is exact). Its one price: a plane kilometre is longer than a true one by 1 / cos(latitude), so a
threshold written in TRUE kilometres goes through a `Plane`, which scales it at the region's reference latitude (and the areas it
reports are true areas at that latitude). Replaces the plane around 40 degrees north that each script carried a copy of (2026-12-10).

Pure functions; no dependency but the standard library and shapely.
"""
import math
from typing import Iterable, List, Tuple

from shapely.geometry import Polygon
from shapely.geometry.base import BaseGeometry

EARTH_RADIUS_KM = 6378.137          # Web Mercator's sphere (EPSG:3857), the one the Cartographer's relief grid uses
MAX_LATITUDE = 85.05112878          # beyond it the projection does not exist (core's MERCATOR_MAX_LATITUDE)


def to_plane(lon: float, lat: float) -> Tuple[float, float]:
    """Project a point to the working plane.

    Args:
        lon (float): longitude in degrees.
        lat (float): latitude in degrees, between -85.05 and 85.05.

    Returns:
        tuple: (x km, y km) in Web Mercator.

    Raises:
        ValueError: when the latitude is beyond what Web Mercator can represent — a wrong coordinate, never clamped.
    """
    if abs(lat) > MAX_LATITUDE:
        raise ValueError('latitude %r is beyond Web Mercator (%.2f)' % (lat, MAX_LATITUDE))
    return (EARTH_RADIUS_KM * math.radians(lon),
            EARTH_RADIUS_KM * math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def to_deg(x: float, y: float) -> Tuple[float, float]:
    """Unproject a point of the working plane to degrees (the exact inverse of `to_plane`).

    Args:
        x (float): x in km.
        y (float): y in km.

    Returns:
        tuple: (lon, lat) in degrees.
    """
    return (math.degrees(x / EARTH_RADIUS_KM),
            math.degrees(2 * math.atan(math.exp(y / EARTH_RADIUS_KM)) - math.pi / 2))


def ring_to_plane(ring_lonlat: Iterable[Tuple[float, float]]) -> List[Tuple[float, float]]:
    """Project a ring of (lon, lat) to the plane.

    Args:
        ring_lonlat (Iterable): (lon, lat) vertices.

    Returns:
        list[tuple]: (x km, y km) vertices.
    """
    return [to_plane(lon, lat) for lon, lat in ring_lonlat]


def ring_to_deg(ring_xy: Iterable[Tuple[float, float]]) -> List[Tuple[float, float]]:
    """Unproject a ring of the plane to (lon, lat).

    Args:
        ring_xy (Iterable): (x km, y km) vertices.

    Returns:
        list[tuple]: (lon, lat) vertices.
    """
    return [to_deg(x, y) for x, y in ring_xy]


def polygon(ring_lonlat: Iterable[Tuple[float, float]]) -> BaseGeometry:
    """Build a polygon of the plane from a (lon, lat) ring.

    Args:
        ring_lonlat (Iterable): (lon, lat) vertices.

    Returns:
        BaseGeometry: a Polygon, repaired with buffer(0) when the ring crossed itself (then possibly a MultiPolygon).
    """
    poly = Polygon(ring_to_plane(ring_lonlat))
    return poly if poly.is_valid else poly.buffer(0)


def scale_at(lat: float) -> float:
    """Say how much longer a plane kilometre is than a true one at a latitude.

    Args:
        lat (float): latitude in degrees.

    Returns:
        float: 1 / cos(lat) — 1.0 at the equator, 1.3 at 40 degrees, 2.0 at 60.
    """
    return 1.0 / math.cos(math.radians(lat))


class Plane:
    """A region's reference latitude, which turns true kilometres into plane units and back.

    Attributes:
        lat_ref (float): the latitude, in degrees, at which a threshold in true kilometres is exact (the region's centre).
        scale (float): plane kilometres per true kilometre at that latitude.
    """

    def __init__(self, lat_ref: float) -> None:
        """Fix the reference latitude.

        Args:
            lat_ref (float): the region's central latitude in degrees.
        """
        self.lat_ref = lat_ref
        self.scale = scale_at(lat_ref)

    def km(self, true_km: float) -> float:
        """Convert a length.

        Args:
            true_km (float): a length in true kilometres.

        Returns:
            float: the same length in plane units.
        """
        return true_km * self.scale

    def km2(self, true_km2: float) -> float:
        """Convert an area.

        Args:
            true_km2 (float): an area in true square kilometres.

        Returns:
            float: the same area in plane units.
        """
        return true_km2 * self.scale ** 2

    def true_km2(self, plane_km2: float) -> float:
        """Convert an area of the plane back to true square kilometres, at the reference latitude.

        Args:
            plane_km2 (float): an area in plane units.

        Returns:
            float: the area in true square kilometres (exact at `lat_ref`, off by a few percent a few degrees away).
        """
        return plane_km2 / self.scale ** 2


def true_area_km2(geom: BaseGeometry) -> float:
    """Measure the true area of a geometry of the plane, on the WGS84 ellipsoid.

    The plane's own area is off by 1 / cos(lat) squared; this unprojects the geometry to degrees and measures it geodesically, so a state's
    area is exact wherever it lies, from Portugal to Norway. Use it for every figure that is displayed; the plane's area is only for work.

    Args:
        geom (BaseGeometry): a Polygon or MultiPolygon of the plane.

    Returns:
        float: the area in true square kilometres (holes subtracted).
    """
    from pyproj import Geod
    from shapely.ops import transform
    geod = Geod(ellps='WGS84')
    total = 0.0
    for part in (list(geom.geoms) if geom.geom_type == 'MultiPolygon' else [geom]):
        if part.is_empty:
            continue
        deg = transform(lambda x, y, z=None: tuple(zip(*[to_deg(a, b) for a, b in zip(x, y)])), part)
        area, _ = geod.geometry_area_perimeter(deg)
        total += abs(area) / 1e6
    return total
