"""Ceará Chapter 11, single-lane C++ solver on pinned source."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json,hashlib,subprocess,os,sys
import azp,azp_constraints,maxp_constraints
az=sys.argv[1:]==['--arizona']
if sys.argv[1:] and not az:
    raise SystemExit('Usage: zoning.py [--arizona]')
if az:
    src=azp.ROOT/'assets/demo/Arizona14.geojson'
    base=tree=json.loads(Path(__file__).with_name('arizona33-legacy.json').read_text())
else:
    src=azp.ROOT/'assets/demo/Ceara.geojson'
    base=json.loads(Path(__file__).with_name('spatial21-legacy.json').read_text())
    tree=json.loads(Path(__file__).with_name('regional21-legacy.json').read_text())
assert base['sha256']==tree['sha256']==hashlib.sha256(src.read_bytes()).hexdigest()
rows=[f['properties'] for f in json.loads(src.read_bytes())['features']]
fields=base['fields']
result=dict(sha256=base['sha256'],revision=azp.REV,cases={})
def execute(exe,o,method):
    args=[len(rows),len(fields)]+[o[k] for k in ('k','seed','starts','search','iterations','tabu','cooling')]
    for adj in base['adjacency']:args.extend([len(adj),*adj])
    for col in fields:args.extend([row[col] for row in rows])
    labels=[]
    if o['initialField']:
        labels=[row['INITIAL'] for row in rows] if az else tree['cases']['schcward']['labels']
    args.extend([len(labels),*labels])
    controls=azp_constraints.controls(o)
    args.append(len(controls))
    for lower,val,column in controls:args.extend([lower,val,*[row[column] for row in rows]])
    out=subprocess.check_output([exe],input=' '.join(map(str,args)),text=True,timeout=180)
    boost,before,after,*ids=out.split()
    if method=='maxp':
        del o['k'],o['initialField']
    assert len(ids)==len(rows)
    return dict(method=method,options=o,initialSS=float(before),withinSS=float(after),
        ratio=1-float(after)/((len(rows)-1)*len(fields)),regions=len(set(ids)),values=list(map(int,ids)))
plans=dict(greedy={},tabu=dict(search='tabu',iterations=15),tabu50=dict(search='tabu',iterations=25,tabu=50),
 sa=dict(search='sa',iterations=1),sa5=dict(search='sa',iterations=5),
 anneal=dict(search='sa',iterations=5,cooling=.8),arisel10=dict(search='sa',iterations=5,cooling=.8,starts=10),
 arisel50=dict(search='sa',iterations=5,cooling=.8,starts=50),schc=dict(search='sa',iterations=5,cooling=.8,initialField='CLschc'))
bounds=dict(max10=dict(bound=845238,boundField='pop',starts=99),
 max5=dict(bound=422619,boundField='pop',search='sa',iterations=5,cooling=.9,starts=9999),
 max3=dict(bound=253571,boundField='pop',search='sa',iterations=5,cooling=.9,starts=9999))
if az:
    plans=dict(greedy=dict(initialField='INITIAL'))
    bounds=dict(maxp=dict(bound=250000,boundField='PO90',starts=99))
with TemporaryDirectory() as tmp:
    for method,driver,cases in [('azp',azp_constraints.driver,plans),('maxp',maxp_constraints.driver,bounds)]:
        cpp,files=driver()
        # A successful move erases area_it. The legacy loop increments that
        # invalidated iterator before testing !moved, which crashes here.
        # Skip only that final increment. Leave all candidate scoring intact.
        guard='!moved && area_it != areas.end(); ++area_it)'
        assert cpp.count(guard)==2
        cpp=cpp.replace(guard,'!moved && area_it != areas.end(); moved ? area_it : ++area_it)')
        result['driver']='Serial, skip invalidated iterator increment after a successful move.'
        exe=Path(tmp)/method
        subprocess.run(['c++', '-I'+os.environ.get('BOOST_INCLUDE','/opt/homebrew/include'),
          '-std=c++17','-fwrapv','-ffp-contract=off','-O1','-x','c++','-','-o',exe],input=cpp.encode(),check=True)
        for case,settings in cases.items():
            o=azp_constraints.settings(k=4 if az else 12,seed=123456789,**settings)
            r=execute(exe,o,method)
            result['cases'][case]=r
            print(case,r['regions'],round(r['initialSS'],4),round(r['withinSS'],4),round(r['ratio'],6),flush=True)
Path(__file__).with_name('moves33-legacy.json' if az else 'zoning22-legacy.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
