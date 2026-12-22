"""Independent GDAL reads of both hosts' actual output, including archive members."""
import base64
import json
from pathlib import Path
import subprocess
import sys

out=Path(sys.argv[1])
src=json.loads(Path('assets/demo/Carjackings.geojson').read_text())['features'][:2]
for host in ('desktop','web'):
    report=json.loads((out/(host+'.json')).read_text())
    assert len(report['files'])==4
    for name,b64 in report['files'].items():
        path=out/(host+'-'+name)
        path.write_bytes(base64.b64decode(b64,validate=True))
        if path.suffix=='.zip':
            from zipfile import ZipFile
            fmt=path.stem.split('_')[-1]
            with ZipFile(path) as bundle:
                assert bundle.testzip() is None
                names=set(bundle.namelist())
                if fmt=='gdb':
                    assert 'features.gdb/a00000001.gdbtable' in names
                else:
                    assert names=={'features.'+e for e in (['tab','dat','map','id'] if fmt=='tab' else ['mif','mid'])}
            path='/vsizip/'+str(path.resolve())+'/features.'+fmt
        info=subprocess.check_output(['ogrinfo','-ro','-al','-so','-json',path],text=True)
        layer=json.loads(info)['layers'][0]
        assert layer['featureCount']==2
        field=layer['geometryFields'][0]
        if name.endswith('.sqlite') or '_gdb.' in name:
            assert field['coordinateSystem']['projjson']['id']['code']==3857
        else:
            # GDAL can defer the MIF SRS until it reads a feature.
            assert 'Mercator' in subprocess.check_output(['ogrinfo','-al','-ro',path],text=True)
        got=json.loads(subprocess.check_output(['ogr2ogr','-t_srs','EPSG:4326','-f','GeoJSON','/vsistdout/',path]))['features']
        assert len(got)==len(src)
        for expected,row in zip(src,got):
            props=row['properties']
            assert props.pop('geoda_id')==str(expected['id'])
            for key,value in expected['properties'].items():
                k=key if key in props else ('Date_' if key=='Date' else key.replace(' ','_'))
                assert props[k]==value or (type(value)==float and abs(props[k]-value)<1e-7),(key,props[k],value)
            assert row['geometry']['type']=='Point'
            assert max(abs(a-b) for a,b in zip(row['geometry']['coordinates'],expected['geometry']['coordinates']))<1e-6
        print('PASS',host,name,'2 points EPSG:3857')
