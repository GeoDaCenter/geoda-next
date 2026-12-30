"""Independent reads of table-only Save Selected As outputs."""
import base64, csv, io, json, subprocess, sys
from pathlib import Path

out=Path(sys.argv[1])
for mode in sys.argv[2:]:
    files=json.loads((out/(mode+'.json')).read_text())['files']
    assert set(files)=={'sqlite','arrow','parquet','zip'}
    for ext,data in files.items():
        path=out/(mode+'.'+ext)
        path.write_bytes(base64.b64decode(data,validate=True))
        target='/vsizip/'+str(path.resolve())+'/features.gdb' if ext=='zip' else str(path)
        info=json.loads(subprocess.check_output(['ogrinfo','-ro','-al','-so','-json',target]))['layers'][0]
        assert not info['geometryFields'],info
        raw=subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/',target],text=True)
        rows=list(csv.DictReader(io.StringIO(raw)))
        assert len(rows)==2,(mode,ext,len(rows))
        for i,record in enumerate(rows):
            r={k.lower():v for k,v in record.items()}
            assert r['geoda_id']=='row:'+str(i+2) and r['code']==['008','009'][i],r
            assert r['title']==['East','市中心'][i] and float(r['n'])==[20,15][i],r
            assert r['average']=='' if not i else float(r['average'])==-0.7,r
        print('PASS',mode,ext,'2 rows')
    sql='SELECT geoda_id,code,title,n,average FROM public."Totals_'+mode+'" ORDER BY code'
    results=subprocess.check_output(['psql','-XAt','--set=ON_ERROR_STOP=on','-c',sql],text=True)
    assert results.splitlines()==['row:2|008|East|20|','row:3|009|市中心|15|-0.7'],results
    print('PASS',mode,'PostgreSQL')
