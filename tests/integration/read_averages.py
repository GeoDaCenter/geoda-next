"""Read the actual Averages files independently. No use of Next predictions."""
import base64, csv, io, json, statistics, subprocess, sys
from pathlib import Path

root=Path(sys.argv[1])
data=[f['properties'] for f in json.loads(Path('assets/demo/Oaxaca.geojson').read_text())['features']]
def treated(p):
    return int(1807<=p['ALTID']<=2616)
means={(i,g):statistics.mean(p['p_PHA'+str(i*2)+'0'] for p in data if treated(p)==g)
       for i in range(2) for g in range(2)}
for host in ('desktop','web'):
    files=json.loads((root/(host+'.json')).read_text())['files']
    assert set(files)=={'Dummy.sqlite','Diff-in-Diff.parquet'}
    for name,body in files.items():
        path=root/(host+'-'+name)
        path.write_bytes(base64.b64decode(body,validate=True))
        raw=subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/',path],text=True)
        rows=list(csv.DictReader(io.StringIO(raw)))
        assert len(rows)==1140
        for j,row in enumerate(rows):
            i,r=divmod(j,570)
            p=data[r]
            g=treated(p)
            assert int(float(row['STID']))==j+1 and row['KEY']==str(p['ID'])
            assert row['PERIOD']==str(2000+i*20)
            assert [float(row[k]) for k in ['TIME','SPACE','INTERACT']]==[i,g,i*g]
            y=p['p_PHA'+str(i*2)+'0']
            assert abs(float(row['p_PHA'])-y)<1e-9
            if name.endswith('parquet'):
                expected=means[i,g]
                assert abs(float(row['OLS_PREDIC'])-expected)<1e-9
                assert abs(float(row['OLS_RESIDU'])-(y-expected))<1e-9
        print('PASS',host,name,len(rows))
