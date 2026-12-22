"""Generate both reference MapInfo families with an independent GDAL."""
from pathlib import Path
import json
import subprocess
import sys

out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
source=out/'points208.geojson'
source.write_text(json.dumps({"type":"FeatureCollection","features":[{"type":"Feature","properties":{"code":"001","City":"Chicago","count":10},"geometry":{"type":"Point","coordinates":[-87.65,41.88]}},{"type":"Feature","properties":{"code":"002","City":"Evanston","count":11},"geometry":{"type":"Point","coordinates":[-87.69000000000001,41.900000000000006]}},{"type":"Feature","properties":{"code":"003","City":"Oak Park","count":12},"geometry":{"type":"Point","coordinates":[-87.73,41.92]}}]}))
for name,args in [('towns208.mif',['-lco','ENCODING=UTF-8']),('areas208.tab',['-t_srs','EPSG:3857'])]:
    target=out/name
    if not target.exists():
        subprocess.run(['ogr2ogr','-f','MapInfo File',target,source,*args],check=True)
