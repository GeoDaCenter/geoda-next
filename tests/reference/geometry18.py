"""Volume 1 §§3.3–3.4: independent PROJ, GEOS, SciPy and planar checks."""
import json, sys
from pathlib import Path
import numpy as np
from pyproj import Transformer
from scipy.spatial.distance import cdist
from scipy.sparse.csgraph import minimum_spanning_tree
from shapely.geometry import shape, Polygon
from shapely.ops import transform, unary_union

root=Path(sys.argv[1])
data=json.loads((root/'geometry18-values.json').read_bytes())
to_utm=Transformer.from_crs(4326,32616,always_xy=True).transform
areas=json.loads(Path('assets/demo/ChicagoCCA.geojson').read_bytes())['features']
assert len(areas)==77 and list(map(lambda f:str(f['id']),areas))==data['keys']
polys=[transform(to_utm,shape(f['geometry'])) for f in areas]
centroids=np.array([[p.centroid.x,p.centroid.y] for p in polys])

def vertices(feature):
    for p in (feature.geoms if feature.geom_type=='MultiPolygon' else [feature]):
        yield from p.exterior.coords
        for ring in p.interiors:
            yield from ring.coords

means=np.array([np.mean(list(vertices(f)),axis=0) for f in polys])
def distance(a,b):
    return float(np.max(np.linalg.norm(np.asarray(a)-np.asarray(b),axis=1)))
errors={'means':distance(data['mean'],means),'centroids':distance(data['centroid'],centroids),
        'afterSave':distance(data['sites'],means)}
assert max(errors.values())<.002,errors
# Independent Kruskal solver; compare endpoints, weights and total length.
matrix=cdist(means,means)
tree=minimum_spanning_tree(matrix).tocoo()
edges={tuple(sorted((int(i),int(j)))):float(w) for i,j,w in zip(tree.row,tree.col,tree.data)}
actual={tuple(sorted((i,j))):w for i,j,w in data['edges']}
assert len(edges)==len(actual)==len(data['edges'])==76 and edges.keys()==actual.keys()
errors['edges']=max(abs(edges[k]-actual[k]) for k in edges)
assert errors['edges']<.002
# A complete tiling of the padded rectangle, no interior overlap, all
# vertices closer to their generating site than to any other site.
sites=np.array(data['sites'])
rings=data['rings']
cells=[Polygon(r) for r in rings]
assert len(cells)==77
for i,(cell,ring) in enumerate(zip(cells,rings)):
    assert cell.is_valid and cell.area>0 and ring[0]==ring[-1]
    dist=cdist(ring,sites)
    assert np.max(dist[:,i]-dist.min(axis=1))<1e-6
merged=unary_union(cells)
extent=sites.max(axis=0)-sites.min(axis=0)
expected=np.prod(extent+.04*max(extent))
cover_error=abs(merged.area/expected-1)
overlap=abs(sum(c.area for c in cells)/expected-merged.area/expected)
assert max(cover_error,overlap)<1e-10
print(json.dumps(dict(maxErrorMeters=errors,area=float(expected),coverError=float(cover_error),
    overlap=float(overlap),length=sum(edges.values()),firstMean=means[0].tolist(),firstCentroid=centroids[0].tolist())))