"""Feed Fig 11.26's best assignment to the pinned original AZP solver.
The worksheet's five partial sums are checked separately from this optimizer.
"""
import json, os, subprocess
from tempfile import TemporaryDirectory
from pathlib import Path
from hashlib import sha256
import azp,azp_constraints

here=Path(__file__).resolve().parent
reference=json.loads((here/'arizona33-legacy.json').read_bytes())
data=(azp.ROOT/'assets/demo/Arizona14.geojson').read_bytes()
assert sha256(data).hexdigest()==reference['sha256'] and reference['revision']==azp.REV
rows=[f['properties'] for f in json.loads(data)['features']]
assert [r['county_id'] for r in rows]==list(range(1,15))
graph=reference['adjacency']
groups=[[2,6,11,13],[8],[3,7,9,14],[1,4,5,10,12]]
labels=[next(i for i,g in enumerate(groups,1) if j in g) for j in range(1,15)]
options=azp_constraints.settings(k=4,seed=123456789,initialField='CLinit',boundField='PO90',bound=250000)
args=[14,1]+[options[k] for k in ('k','seed','starts','search','iterations','tabu','cooling')]
for neighbors in graph:
    args.extend([len(neighbors),*neighbors])
args.extend(r['ue90'] for r in rows)
args.extend([14,*labels,1,1,options['bound']])
args.extend(r['PO90'] for r in rows)
cpp,_=azp_constraints.driver()
# Same erased iterator guard as zoning.py, without changing legal moves.
guard='!moved && area_it != areas.end(); ++area_it)'
cpp=cpp.replace(guard,'!moved && area_it != areas.end(); moved ? area_it : ++area_it)')
with TemporaryDirectory() as td:
    exe=Path(td)/'azp'
    subprocess.run(['c++','-I'+os.environ.get('BOOST_INCLUDE','/opt/homebrew/include'),
                    '-std=c++17','-fwrapv','-ffp-contract=off','-O1','-x','c++','-','-o',exe],
                   input=cpp,text=True,check=True)
    output=subprocess.check_output([exe],input=' '.join(map(str,args)),text=True,timeout=10)
boost,before,after,*solution=output.split()
assert len(solution)==14 and float(after)<=float(before)
result=dict(revision=azp.REV,sha256=reference['sha256'],boost=boost,options=options,initial=labels,
            initialSS=float(before),withinSS=float(after),values=list(map(int,solution)))
(here/'enclaves91-legacy.json').write_text(json.dumps(result,indent=2)+'\n')
print(result)
