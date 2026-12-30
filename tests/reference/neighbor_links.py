"""Independent EPSG:3435 centroid distances on the four exceptions in Fig. 18.17."""
from pathlib import Path
from hashlib import sha256
import json
from shapely.geometry import shape
from shapely.ops import transform
from pyproj import Transformer

ref=json.loads(Path(__file__).with_name('lisa54-legacy.json').read_text())
source=Path('assets/demo/ChicagoSDOH.geojson').read_bytes()
assert sha256(source).hexdigest()==ref['fixture']
features=json.loads(source)['features']
proj=Transformer.from_crs(4326,3435,always_xy=True)
centers=[transform(proj.transform,shape(r['geometry'])).centroid for r in features]
result={}
for i,row in enumerate(ref['matches']):
    if len(row)!=2 or ref['cases']['multi']['p'][i]<=.01/791:
        continue
    ring=set(ref['spatial'][i])|set(ref['attribute'][i])
    assert len(ring)==10
    result[i]={j:centers[i].distance(centers[j]) for j in sorted(ring)}
assert sorted(result)==[183,285,700,770]
Path(__file__).with_suffix('.json').write_text(json.dumps(dict(sha256=ref['fixture'],epsg=3435,
    units='US survey feet',distances=result),indent=2)+'\n')
