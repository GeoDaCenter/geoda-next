"""Independent GDAL reads of both hosts' actual output, including GeoArrow."""
import base64
import json
from pathlib import Path
import subprocess
import sys

out=Path(sys.argv[1])
src=json.loads(Path('assets/demo/Carjackings.geojson').read_text())['features'][:2]
for host in ('desktop','web'):
    report=json.loads((out/(host+'.json')).read_text())
    assert set(report['files'])=={'Export211.parquet','Export211.arrow'}
    for name,b64 in report['files'].items():
        path=out/(host+'-'+name)
        path.write_bytes(base64.b64decode(b64,validate=True))
        info=subprocess.check_output(['ogrinfo','-ro','-al','-so','-json',path],text=True)
        layer=json.loads(info)['layers'][0]
        assert layer['featureCount']==2
        field=layer['geometryFields'][0]
        assert field['coordinateSystem']['projjson']['id']['code']==3857
        got=json.loads(subprocess.check_output(['ogr2ogr','-t_srs','EPSG:4326','-f','GeoJSON','/vsistdout/',path]))['features']
        assert len(got)==len(src)
        for expected,row in zip(src,got):
            props=row['properties']
            assert props.pop('geoda_id')==str(expected['id'])
            for key,value in expected['properties'].items():
                assert props[key]==value,(key,props[key],value)
            assert row['geometry']['type']=='Point'
            assert max(abs(a-b) for a,b in zip(row['geometry']['coordinates'],expected['geometry']['coordinates']))<1e-7
        print('PASS',host,name,'2 points EPSG:3857')
