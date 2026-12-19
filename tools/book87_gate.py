"""II §11.3. Verify every construction and recompute all finalists' loss and bounds."""
from collections import Counter
from math import isclose
from pathlib import Path
from statistics import mean,stdev
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit87','web-visit87','growth87']
IMAGES=['max587','max387']


def near(a,b,label):
    check(isclose(a,b,rel_tol=2e-11,abs_tol=1e-10),label)


def evaluate(labels,k,minimum,pop,cols,edges):
    check(len(labels)==184 and set(labels)==set(range(1,k+1)),'complete partition')
    groups=[[] for _ in range(k)]
    for i,g in enumerate(labels):
        groups[g-1].append(i)
    ss=0.
    totals=[]
    for g in groups:
        todo=g[:1]
        unseen=set(g[1:])
        while todo:
            for j in edges[todo.pop()]:
                if j in unseen:
                    unseen.remove(j)
                    todo.append(j)
        check(not unseen,'Queen-connected regions')
        totals.append(sum(pop[i] for i in g))
        for col in cols:
            center=sum(col[i] for i in g)/len(g)
            ss+=sum((col[i]-center)**2 for i in g)
    check(min(totals)>=minimum,'population bound')
    return totals,ss


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/maxp87-legacy.json')
    old=read(ROOT/'tests/reference/zoning22-legacy.json')
    base=read(ROOT/'tests/reference/spatial21-legacy.json')
    rows=features('Ceara')
    check(a['passed'] and u['passed'] and a['rejections']==6 and
          a['fixture']==ref['sha256']==base['sha256']==old['sha256']==digest(ROOT/'assets/demo/Ceara.geojson')
          and a['revision']==ref['revision']==old['revision'] and a['fields']==base['fields']==ref['fields'] and
          a['comparisons']>=94166 and a['maxError']<1e-9,'sources and paired engines')
    cols=[]
    for name in a['fields']:
        values=[row['properties'][name] for row in rows]
        mu,sd=mean(values),stdev(values)
        cols.append([(v-mu)/sd for v in values])
    pop=[row['properties']['pop'] for row in rows]
    tests=finalists=0
    book=[]
    for pct,k,n,winner,moved,printed in [(10,6,9,1,24,.2756),(5,12,178,17,73,.3846),(3,19,7,0,64,.4389)]:
        key='max'+str(pct)
        result,c,record,v=a['cases'][key],ref['cases'][key],old['cases'][key],u[key]
        minimum=sum(pop)*pct//100
        g=result['growth']
        check(g['field']=='pop' and g['bound']==v['bound']==record['options']['bound']==minimum and
              v['serial']==g['serial']==(pct<10) and g['minSize']==1,'population settings')
        check(g['counts']==c['growth'] and len(g['counts'])==record['options']['starts'] and
              max(g['counts'])==k==result['regions']==v['regions'],'all p outcomes')
        freq={str(x):count for x,count in Counter(c['growth']).items()}
        check(v['frequency']==freq and len(g['finalists'])==v['num']==len(c['finalists'])==n,'histogram')
        tests+=len(g['counts'])
        finalists+=n
        check(g['best']==c['best']==winner==min(range(n),key=lambda j:g['finalists'][j]['withinSS']),'best finalist')
        for f,b in zip(g['finalists'],c['finalists']):
            check(f['seed']==b['seed'] and f['searchSeed']==b['searchSeed']==123456789+int(f['initialSS']),'seed lineage')
            check(f['initial']==b['initial'] and f['final']==[v+1 for v in b['final']],'original search order')
            for name,val in [('initial','initialSS'),('final','withinSS')]:
                _,cost=evaluate(f[name],k,minimum,pop,cols,base['adjacency'])
                near(f[val],cost,'independent within SS')
                near(f[val],b[val],'GeoDa solver within SS')
            check(f['withinSS']<=f['initialSS']+1e-9,'local improvement')
        for field,index in [('initial',winner),('last',n-1)]:
            row=v[field]
            check(row['index']==index,'inspected finalist')
            for name in ['seed','searchSeed','initialSS','withinSS']:
                near(row[name],g['finalists'][index][name],'visible finalist '+name)
        check(record['values']==result['labels'],'mapped labels')
        totals,within=evaluate(result['labels'],k,minimum,pop,cols,base['adjacency'])
        check(totals==result['populations'],'region population totals')
        chosen=g['finalists'][winner]
        near(result['initialSS'],chosen['initialSS'],'winning initial objective')
        near(record['initialSS'],g['finalists'][-1]['initialSS'],'legacy display uses last candidate')
        near(result['withinSS'],within,'winning objective')
        near(result['betweenRatio'],1-within/1098,'BSS/TSS')
        for name in ['initialSS','withinSS','betweenRatio']:
            near(v[name],result[name],'UI '+name)
        keys=sorted(str(rows[i]['id']) for i,(start,end) in enumerate(zip(chosen['initial'],chosen['final'])) if start!=end)
        check(v['keys']==result['keys']==keys and len(keys)==v['moved']==moved,'linked municipalities')
        book.append([printed,round(result['betweenRatio'],6)])
    check(tests==20097 and finalists==194,'all constructions and candidates')
    return dict(attempts=tests,finalists=finalists,linked=[24,73,64],bookVsCurrent=book,boundary=a['boundary'])


def lesson(r):
    return verify_data(r['growth87'],r['native-visit87'])


CASES=[('2/11','11.3.1 11.3.2 11.3.3',lesson)]
CHANGES=[
    ('growth87',['cases','max10','initialSS'],967.2387078292109,lesson),
    ('growth87',['cases','max5','growth','best'],177,lesson),
    ('growth87',['cases','max5','growth','counts',506],19,lesson),
    ('growth87',['cases','max5','growth','finalists',17,'final',3],0,lesson),
    ('growth87',['cases','max5','growth','finalists',101,'searchSeed'],123456789,lesson),
    ('growth87',['cases','max3','betweenRatio'],.4389,lesson),
    ('growth87',['cases','max3','populations',0],253570,lesson),
    ('native-visit87',['max10','frequency','6'],8,lesson),
    ('native-visit87',['max5','last','index'],17,lesson),
    ('native-visit87',['max3','keys',0],'bad',lesson),
    ('native-visit87',['max3','bound'],422619,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit87',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book87.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book87.json'),'changed book87 evidence')
