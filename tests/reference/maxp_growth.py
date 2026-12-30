"""Ceará Vol II 11.3. Record every construction's p, then each finalist.
Run unmodified algorithms on one lane with the iterator guard from zoning22.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib, json, subprocess
import azp,azp_constraints,maxp_constraints

legacy=Path(__file__).resolve().parent
old=json.loads((legacy/'zoning22-legacy.json').read_bytes())
base=json.loads((legacy/'spatial21-legacy.json').read_bytes())
source=azp.ROOT/'assets/demo/Ceara.geojson'
assert base['sha256']==old['sha256']==hashlib.sha256(source.read_bytes()).hexdigest()
rows=[f['properties'] for f in json.loads(source.read_bytes())['features']]
fields=base['fields']
cpp,_=maxp_constraints.driver()
guard='!moved && area_it != areas.end(); ++area_it)'
assert cpp.count(guard)==2
cpp=cpp.replace(guard,'!moved && area_it != areas.end(); moved ? area_it : ++area_it)')
cpp=cpp.replace('double of = rm_local.GetInitObjectiveFunction();',r'''double of = rm_local.GetInitObjectiveFunction();
    std::cerr<<std::setprecision(17)<<"C "<<seed<<" "<<tmp_p<<" "<<of<<"\n";''')
cpp=cpp.replace('double of = azp.GetFinalObjectiveFunction();',r'''double of = azp.GetFinalObjectiveFunction();
    std::cerr<<std::setprecision(17)<<"F "<<seed<<" "<<initial_objectivefunction<<" "<<of;
    for(auto id:solution)std::cerr<<" "<<id;
    for(auto id:result)std::cerr<<" "<<id;
    std::cerr<<"\n";''')
ref=dict(sha256=base['sha256'],revision=azp.REV,fields=fields,cases={})
with TemporaryDirectory() as tmp:
    exe=Path(tmp)/'driver'
    subprocess.run(['c++','-I/opt/homebrew/include','-std=c++17','-fwrapv','-ffp-contract=off','-O1','-x','c++','-','-o',exe],input=cpp.encode(),check=True)
    for name in ['max10','max5','max3']:
        o=old['cases'][name]['options']
        args=[len(rows),len(fields),12]+[o[k] for k in ('seed','starts','search','iterations','tabu','cooling')]
        for adj in base['adjacency']:args.extend([len(adj),*adj])
        for col in fields:args.extend([row[col] for row in rows])
        args.extend([0,1,1,o['bound'],*[row['pop'] for row in rows]])
        stream=subprocess.run([exe],input=' '.join(map(str,args)),text=True,capture_output=True,check=True)
        version,before,after,*ids=stream.stdout.split()
        assert version=='1_90' and list(map(int,ids))==old['cases'][name]['values']
        growth=[]
        seeds={}
        finals=[]
        for line in stream.stderr.splitlines():
            phase,seed,left,right,*values=line.split()
            if phase=='C':
                assert int(seed)==o['seed']+len(growth)
                growth.append(int(left))
                seeds[float(right)]=int(seed)
            else:
                assert phase=='F' and len(values)==len(rows)*2
                finals.append(dict(seed=seeds[float(left)],searchSeed=int(seed),initialSS=float(left),withinSS=float(right),
                                   initial=list(map(int,values[:len(rows)])),final=list(map(int,values[len(rows):]))))
        assert len(growth)==o['starts'] and len(finals)>0
        best=min(range(len(finals)),key=lambda i:finals[i]['withinSS'])
        assert float(before)==finals[-1]['initialSS'] and float(after)==finals[best]['withinSS']
        ref['cases'][name]=dict(growth=growth,finalists=finals,best=best)
        print(name,max(growth),len(finals),best,finals[best]['seed'],finals[best]['initialSS'],finals[best]['withinSS'],flush=True)
(legacy/'maxp87-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
