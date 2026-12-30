"""Vol. 1 §§2.2, 2.5.3 and 3.2. Verify exports without trusting their writer."""
import csv
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
from zipfile import ZipFile

root = Path(sys.argv[1])
demo = Path('assets/demo')
def features(name):
    return json.loads((demo/(name+'.geojson')).read_bytes())['features']

expected = {str(f['id']):f for f in features('Carjackings')
            if f['properties']['Date'].startswith('11/')}
areas = {str(f['id']):f for f in features('ChicagoCCA')}
assert len(expected)==207 and len(areas)==77

def convert(path, spatial=True):
    cmd=['ogr2ogr','-f','GeoJSON','/vsistdout/',str(path)]
    if spatial:
        target=4326
        if path.suffix in ('.shp','.gpkg'):
            illinois=(path.stem=='November' or path.parent.name=='Communities-shape')
            epsg=3435 if illinois else 32616
            assert subprocess.check_output(['gdalsrsinfo','-o','epsg',str(path)],text=True).strip()=='EPSG:'+str(epsg)
            # DuckDB's embedded PROJ uses NAD83 to WGS 84 (1), the null
            # transformation. Invert Illinois East to its geographic base
            # explicitly so optional NOAA grids on the test host don't change it.
            if illinois: target=4269
        cmd.extend(['-t_srs','EPSG:'+str(target)])
    return json.loads(subprocess.check_output(cmd))['features']

def unpack(path):
    folder=path.parent/(path.stem+'-shape')
    folder.mkdir(exist_ok=True)
    with ZipFile(path) as z:
        assert set(z.namelist())=={'features.'+ext for ext in ('shp','shx','dbf','prj','cpg')}|{'fields.json'}
        assert z.testzip() is None
        for name in z.namelist():
            (folder/name).write_bytes(z.read(name))
    return folder/'features.shp'

def validate_db(path,epsg,n):
    db=sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
    try:
        assert db.execute('pragma application_id').fetchone()[0]==0x47504b47
        assert db.execute('pragma integrity_check').fetchone()==('ok',)
        assert db.execute('pragma foreign_key_check').fetchall()==[]
        assert db.execute('select srs_id from gpkg_geometry_columns').fetchone()==(epsg,)
        assert db.execute('select count(*) from features').fetchone()==(n,)
        assert db.execute('select feature_count from gpkg_ogr_contents').fetchone()==(n,)
    finally:
        db.close()

def points(node):
    if isinstance(node[0],list):
        for part in node:
            yield from points(part)
    else:
        yield node

result={}
for host in ['native','web']:
    p=root/host
    validate_db(p/'November.gpkg',3435,207)
    validate_db(p/'Communities.gpkg',32616,77)
    with (p/'November.csv').open(newline='') as source:
        records=list(csv.DictReader(source))
    assert len(records)==207 and {r['geoda_id'] for r in records}==expected.keys()
    xy=''.join('{} {}\n'.format(r['X'],r['Y']) for r in records)
    coords=subprocess.check_output(['gdaltransform','-s_srs','EPSG:3435','-t_srs','EPSG:4269'],
        input=xy,text=True).splitlines()
    error=max(abs(float(v)-ref) for r,line in zip(records,coords)
              for v,ref in zip(line.split(),expected[r['geoda_id']]['geometry']['coordinates']))
    for ext in ['geojson','dbf','zip','gpkg']:
        path=p/('November.'+ext)
        rows=convert(unpack(path) if ext=='zip' else path,ext!='dbf')
        assert len(rows)==207
        assert {str(int(f['properties']['ID'])) for f in rows}==expected.keys()
        for f in rows:
            ref=expected[str(int(f['properties']['ID']))]
            assert f['properties']['Date']==ref['properties']['Date']
            if ext!='dbf':
                error=max(error,max(abs(v-r) for v,r in zip(f['geometry']['coordinates'],ref['geometry']['coordinates'])))
    for path in [unpack(p/'Communities.zip'),p/'Communities.gpkg']:
        rows=convert(path)
        assert len(rows)==77 and {str(int(f['properties']['GEOID'])) for f in rows}==areas.keys()
        for f in rows:
            ref=areas[str(int(f['properties']['GEOID']))]
            assert f['properties']['TOT_POP']==ref['properties']['TOT_POP']
            def vertices(record):
                return sorted((round(x,6),round(y,6)) for x,y in points(record['geometry']['coordinates']))
            a,b=vertices(f),vertices(ref)
            assert len(a)==len(b)
            assert all(abs(x-u)<2e-6 and abs(y-v)<2e-6 for (x,y),(u,v) in zip(a,b))
    assert error<1e-7, error
    result[host]={'pointErrorDegrees':error,'communityPolygons':77,'november':207,'files':7}

print(json.dumps(dict(passed=True,hosts=result)))
