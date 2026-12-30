"""Build a fresh GDB and a transport fixture for the two file inputs."""
import base64
import json
from pathlib import Path
import subprocess
import sys

out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
source=out/'points209.geojson'
source.write_text(json.dumps({"type":"FeatureCollection","features":[{"type":"Feature","properties":{"code":"001","City":"Chicago","count":10},"geometry":{"type":"Point","coordinates":[-87.65,41.88]}},{"type":"Feature","properties":{"code":"002","City":"Evanston","count":11},"geometry":{"type":"Point","coordinates":[-87.69000000000001,41.900000000000006]}},{"type":"Feature","properties":{"code":"003","City":"Oak Park","count":12},"geometry":{"type":"Point","coordinates":[-87.73,41.92]}}]}))
target=out/'towns209.gdb'
if not target.exists():
    subprocess.run(['ogr2ogr','-f','OpenFileGDB',target,source,'-nln','towns'],check=True)
    subprocess.run(['ogr2ogr','-update',target,source,'-t_srs','EPSG:3857','-nln','projected','-where','count<12'],check=True)
(out/'folder209.json').write_text(json.dumps({p.name:base64.b64encode(p.read_bytes()).decode() for p in target.iterdir() if p.is_file()}))
