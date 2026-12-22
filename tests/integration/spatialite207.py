"""Generate an independent two-layer SpatiaLite reference with GDAL."""
import json
from pathlib import Path
import sqlite3
import subprocess
import sys

out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
source=out/'points207.geojson'
source.write_text(json.dumps({"type":"FeatureCollection","features":[{"type":"Feature","properties":{"code":"001","City":"Chicago","count":10},"geometry":{"type":"Point","coordinates":[-87.65,41.88]}},{"type":"Feature","properties":{"code":"002","City":"Evanston","count":11},"geometry":{"type":"Point","coordinates":[-87.69000000000001,41.900000000000006]}},{"type":"Feature","properties":{"code":"003","City":"Oak Park","count":12},"geometry":{"type":"Point","coordinates":[-87.73,41.92]}}]}))
target=out/'towns207.sqlite'
if not target.exists():
    subprocess.run(['ogr2ogr','-f','SQLite',target,source,'-dsco','SPATIALITE=YES',
                    '-dsco','INIT_WITH_EPSG=NO','-nln','towns','-lco','SPATIAL_INDEX=NO'],check=True)
    subprocess.run(['ogr2ogr','-update',target,source,'-t_srs','EPSG:3857','-nln','projected',
                    '-lco','SPATIAL_INDEX=NO','-where','count < 12'],check=True)
with sqlite3.connect(target.as_uri()+'?mode=ro',uri=True) as db:
    assert dict(db.execute('select f_table_name,srid from geometry_columns'))==dict(towns=4326,projected=3857)
    assert db.execute('select city from projected order by count').fetchall()==[('Chicago',),('Evanston',)]
