"""Regenerate the optional projected Chicago reference with pyproj + GEOS.
The normal offline gate reads the checked-in JSON and requires neither library.
"""
import json
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape,box,MultiPoint
from shapely.ops import transform,voronoi_diagram

folder=Path(__file__).resolve().parent
src=json.loads((folder.parents[1]/'assets/demo/ChicagoCCA.geojson').read_text())
convert=Transformer.from_crs(4326,3435,always_xy=True)
rows=[]
for f in src['features']:
    geom=transform(convert.transform,shape(f['geometry']))
    parts=[geom] if geom.geom_type=='Polygon' else list(geom.geoms)
    coords=[xy for part in parts for ring in [part.exterior,*part.interiors] for xy in ring.coords]
    # The original Shape Center average includes the closing vertex.
    mx,my=[sum(column)/len(column) for column in zip(*coords)]
    rows.append([int(f['id']),f['properties']['community'],mx,my,geom.centroid.x,geom.centroid.y])
sites=MultiPoint([(r[2],r[3]) for r in rows])
w,s,e,n=sites.bounds
pad=.02*max(e-w,n-s)
crop=box(w-pad,s-pad,e+pad,n+pad)
areas=voronoi_diagram(sites,envelope=crop)
cells=[]
for site in sites.geoms:
    cell,=[poly for poly in areas.geoms if poly.contains(site)]
    cells.append(cell.intersection(crop).area)
assert len(cells)==77 and abs(sum(cells)-crop.area)<.01
out=dict(crs=3435,centerRows=rows,cellAreaFt2=cells)
(folder/'shape-centers.json').write_text(json.dumps(out,indent=2)+'\n')
