"""Regenerate projection fingerprints for book49_gate using PROJ and GEOS."""
import hashlib
import json
from pathlib import Path
from statistics import mean
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

to_utm = Transformer.from_crs(4326,32616,always_xy=True).transform
geo = json.loads(Path('assets/demo/ChicagoCCA.geojson').read_bytes())['features']


def vertices(f):
    for p in (f.geoms if f.geom_type=='MultiPolygon' else [f]):
        yield from p.exterior.coords
        for ring in p.interiors:
            yield from ring.coords


areas = [transform(to_utm,shape(f['geometry'])) for f in geo]
for name,scale,points in [
    ('mean',100,[list(map(mean,zip(*vertices(a)))) for a in areas]),
    ('centroid',10,[(a.centroid.x,a.centroid.y) for a in areas]),
]:
    rounded = [[round(v*scale) for v in p] for p in points]
    print(name,scale,hashlib.sha256(json.dumps(rounded).encode()).hexdigest())
