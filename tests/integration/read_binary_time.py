"""Check typed time-table files independently of the writers."""
import base64, csv, io, json, math, subprocess, sys
from pathlib import Path

root=Path(sys.argv[1])
source=json.loads(Path('assets/demo/Oaxaca.geojson').read_text())['features']
for host in ('desktop','web'):
    report=json.loads((root/(host+'.json')).read_text())
    assert not report['errors'], report['errors']
    assert set(report['files'])=={'ods','dbf','sqlite','zip','arrow','parquet'}
    for ext,content in report['files'].items():
        path=root/(host+'.'+ext)
        path.write_bytes(base64.b64decode(content,validate=True))
        target='/vsizip/'+str(path.resolve())+'/features.gdb' if ext=='zip' else str(path)
        raw=subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/',target],text=True)
        rows=list(csv.DictReader(io.StringIO(raw)))
        assert len(rows)==1710,(host,ext,len(rows))
        for i,row in enumerate(rows):
            p,r=divmod(i,570)
            fields={name.lower():v for name,v in row.items()}
            assert int(float(fields['stid']))==i+1 and fields['id']==str(r),(i,row)
            assert fields['time']==str(2000+10*p)
            assert [int(float(fields['t_'+year])) for year in ['2000','2010','2020']]==[int(p==j) for j in range(3)]
            actual=fields['cars']
            expected=None if p==1 else source[r]['properties']['p_CAR'+str(p)+'0']
            assert (actual=='' if expected is None else math.isclose(float(actual),expected,rel_tol=1e-12,abs_tol=1e-13)),(i,actual,expected)
        print('PASS',host,ext,len(rows))
