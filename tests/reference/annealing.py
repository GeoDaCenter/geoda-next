"""Trace the pinned serial AZP-SA solver without changing its decisions.
Like zoning.py, skip increment of an erased iterator on loop exit.
Only print at LocalImproving entry/exit, direct moves and random tests.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import math,json,subprocess
import azp,azp_constraints

legacy=Path(__file__).resolve().parent
base=json.loads((legacy/'spatial21-legacy.json').read_bytes())
cases=json.loads((legacy/'zoning22-legacy.json').read_bytes())['cases']
tree=json.loads((legacy/'regional21-legacy.json').read_bytes())['cases']['schcward']['labels']
rows=[f['properties'] for f in json.loads((azp.ROOT/'assets/demo/Ceara.geojson').read_bytes())['features']]
fields=base['fields']
cpp,_=azp_constraints.driver()
guard='!moved && area_it != areas.end(); ++area_it)'
cpp=cpp.replace(guard,'!moved && area_it != areas.end(); moved ? area_it : ++area_it)')
front,body=cpp.split('void AZPSA::LocalImproving()')
body=body.replace('int totalMoves = 0;',r'''std::cerr<<std::setprecision(17)<<"L "<<temperature<<" "<<this->objInfo<<"\n";
    int totalMoves = 0;''',1)
body=body.replace('                            if (obj <= bestOBJ && contiguous) {',r'''                            if (obj <= bestOBJ && contiguous) {
                                std::cerr<<"G "<<region<<" "<<randomArea<<" "<<move<<" "<<currentOBJ<<" "<<obj<<" "<<bestOBJ<<"\n";''',1)
body=body.replace('                                    totalMoves += 1;',r'''                                    std::cerr<<"P "<<region<<" "<<randomArea<<" "<<move<<" "<<currentOBJ<<" "<<obj<<" "<<bestOBJ<<" "<<random<<"\n";
                                    totalMoves += 1;''',1)
body=body.replace('    this->objInfo = bestOBJ;',r'''    std::cerr<<"E "<<temperature<<" "<<bestOBJ<<" "<<totalMoves<<" "<<acceptedMoves<<"\n";
    this->objInfo = bestOBJ;''',1)
cpp=front+'void AZPSA::LocalImproving()'+body

def summarize(lines,n):
    steps=[]
    for line in lines:
        kind,*fields=line.split()
        if kind=='L':
            temp,before=map(float,fields)
            if not steps or temp!=steps[-1]['temperature']:
                steps.append(dict(temperature=temp,before=before,direct=0,accepted=0,tests=0,passes=0,proposal=None))
                h=14695981039346656037
            step=steps[-1]
            step['passes']+=1
            tests=accepted=0
        if kind=='E':
            _,wss,count,ok=map(float,fields)
            assert tests==count and accepted==ok
            step['wss']=wss
        event=4 if kind=='L' else 5
        a=i=b=0
        draw=0.
        if kind in ('G','P'):
            a,i,b=map(int,fields[:3])
            if kind=='G':
                event=1
                step['direct']+=1
            else:
                current,obj,best,draw=map(float,fields[3:])
                delta=obj-current
                prob=math.exp(-delta*n/(current*temp))
                ok=prob>draw
                if not step['proposal'] and delta>0:
                    step['proposal']={'slot':i,'from':a+1,'to':b+1,'delta':delta,'current':current,
                                      'draw':draw,'probability':prob}
                event=2 if ok else 3
                tests+=1
                accepted+=ok
                step['tests']+=1
                step['accepted']+=ok
        for code in [event,a,i,b,int(draw*2**53)]:
            h=((h^code)*1099511628211)%(2**64)
        step['signature']=f'{h:016x}'
    return steps

result=dict(sha256=base['sha256'],revision=azp.REV,fields=fields,cases={})
with TemporaryDirectory() as tmp:
    dir=Path(tmp)
    exe=dir/'anneal83'
    subprocess.run(['c++','-I/opt/homebrew/include','-std=c++17','-fwrapv','-ffp-contract=off','-O1','-x','c++','-','-o',exe],input=cpp.encode(),check=True)
    for name in ['sa','sa5','anneal','arisel10','arisel50','schc']:
        o=cases[name]['options']
        args=[len(rows),len(fields)]+[o[k] for k in ('k','seed','starts','search','iterations','tabu','cooling')]
        for adj in base['adjacency']:args.extend([len(adj),*adj])
        for col in fields:args.extend([row[col] for row in rows])
        labels=tree if o['initialField'] else []
        args.extend([len(labels),*labels,0])
        text=' '.join(map(str,args))
        proc=subprocess.run([exe],input=text,text=True,capture_output=True,check=True)
        version,before,after,*ids=proc.stdout.split()
        assert version=='1_90' and list(map(int,ids))==cases[name]['values']
        assert float(after)==cases[name]['withinSS']
        steps=summarize(proc.stderr.splitlines(),len(rows))
        assert all(s['passes']==o['iterations'] for s in steps)
        result['cases'][name]=steps
        print(name,len(steps),len(proc.stderr.splitlines()),steps[-1]['wss'])
(legacy/'anneal83-legacy.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
