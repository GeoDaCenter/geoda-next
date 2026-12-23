"""Independent GeoPackage metadata and GDAL reads for non-spatial outputs."""
import base64
import csv
import io
import json
from pathlib import Path
import sqlite3
import subprocess
import sys

out = Path(sys.argv[1])
for mode in sys.argv[2:]:
    files = json.loads((out/(mode+'.json')).read_text())['files']
    assert set(files) == {'All','Selected','Totals'}
    for key, data in files.items():
        path = out/(mode+key+'.gpkg')
        path.write_bytes(base64.b64decode(data, validate=True))
        with sqlite3.connect(path.resolve().as_uri()+'?mode=ro', uri=True) as db:
            assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
            assert db.execute('PRAGMA foreign_key_check').fetchall()==[]
            assert db.execute('SELECT data_type,srs_id FROM gpkg_contents').fetchall()==[('attributes',None)]
            assert db.execute('SELECT * FROM gpkg_geometry_columns').fetchall()==[]
        info = json.loads(subprocess.check_output(['ogrinfo','-ro','-al','-so','-json',path]))['layers']
        assert len(info)==1 and not info[0]['geometryFields'], info
        raw = subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/',path],text=True)
        rows = list(csv.DictReader(io.StringIO(raw)))
        if key=='Totals':
            assert rows==[{'group_value':'All','AGG_COUNT':'3','n':'65'}],rows
        else:
            start = int(key=='Selected')
            assert len(rows)==3-start
            for i,r in enumerate(rows,start):
                assert r['code']==['007','008','009'][i] and r['geoda_id']=='row:'+str(i+1),r
                assert r['title']==['West','East','市中心'][i] and float(r['n'])==[30,20,15][i],r
                assert r['average']=='' if i==1 else float(r['average'])==[2.5,None,-0.7][i],r
        print('PASS',mode,key,len(rows))
