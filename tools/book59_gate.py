"""II §§11.2.2–5. Rebuild the two Tabu searches and every starting partition."""
from math import exp, isclose
from statistics import mean, stdev
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit59','web-visit59','search59']
IMAGES=['tabu59','cool59','arisel59','initial59']


def near(x,y,label):
    check(isclose(x,y,abs_tol=1e-12,rel_tol=1e-11),label)


def partition(labels):
    check(len(labels)==184 and set(labels)==set(range(1,13)),'all 184 municipalities and all 12 regions')
    return [labels.index(x) for x in labels]


def evaluator(records,columns,edges):
    standardized=[]
    for name in columns:
        raw=[f['properties'][name] for f in records]
        avg,sd=mean(raw),stdev(raw)
        standardized.append([(x-avg)/sd for x in raw])

    def within(labels):
        partition(labels)
        groups=[set() for _ in range(12)]
        for i,k in enumerate(labels):
            groups[k-1].add(i)
        wss=0.
        for g in groups:
            remaining=g.copy()
            stack=[remaining.pop()]
            while stack:
                for j in edges[stack.pop()]:
                    if j in remaining:
                        remaining.remove(j)
                        stack.append(j)
            check(not remaining,'Queen-connected partition')
            for col in standardized:
                mu=sum(col[i] for i in g)/len(g)
                wss+=sum((col[i]-mu)**2 for i in g)
        return wss
    return within


def replay_tabu(t,o,within,edges):
    state=t['initial'][:]
    best=within(state)
    forbidden=[]
    counter=1
    for row in t['steps']:
        slot,old,new=row['slot'],row['from'],row['to']
        check(state[slot]==old and old!=new and any(state[j]==new for j in edges[slot]),'adjoining boundary move')
        check(row['aspiration']==((slot,new) in forbidden),'tabu reversal')
        reverse=slot,old
        forbidden=([reverse]+[x for x in forbidden if x!=reverse])[:o['tabu']]
        state[slot]=new
        current=within(state)
        near(row['wss'],current,'step WSS')
        if current<best-1e-10:
            counter=1
            best=current
            solution=state[:]
        else:
            counter+=1
        check(row['counter']==counter,'non-improving steps')
        near(row['best'],best,'best WSS')
    check(solution==t['final'] and counter==o['iterations'],'best partition and stop criterion')


def replay_sa(t,o,initial,final):
    prev=initial
    counter=0
    for i,s in enumerate(t['steps']):
        temp=o['cooling']**i
        near(s['temperature'],temp,'temperature')
        near(s['before'],prev,'retained incumbent')
        check(s['wss']<=prev+1e-10,'best solution retained')
        counter=0 if s['wss']<prev-1e-12 else counter+1
        check(s['counter']==counter,'cooling stage')
        p=s['proposal']
        prob=exp(-184*p['delta']/(p['current']*temp))
        check(p['delta']>0 and 0<=p['draw']<=1 and
              isclose(p['probability'],prob,rel_tol=1e-11),'Metropolis probability')
        prev=s['wss']
    check(counter==3,'three non-improving temperatures')
    near(prev,final,'last accepted optimum')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/zoning22-legacy.json')
    raw=read(ROOT/'tests/reference/spatial21-legacy.json')
    schc=read(ROOT/'tests/reference/regional21-legacy.json')['cases']['schcward']['labels']
    records=features('Ceara')
    edges=raw['adjacency']
    ids=[str(f['id']) for f in records]
    cases=a['cases']
    check(a['fixture']==ref['sha256']==raw['sha256']==digest(ROOT/'assets/demo/Ceara.geojson'),'source bytes')
    check(a['fields']==raw['fields'] and a['revision']==ref['revision'] and a['rows']==184 and
          a['maxError']==0 and a['comparisons']>70000,'native/Wasm checks')
    check(a['schc']==schc==cases['schc']['trace']['initial'] and u['field']=='CLschc','saved SCHC partition')
    within=evaluator(records,a['fields'],edges)
    check(u['ratio']==round(1-within(schc)/1098,6),'SCHC fit')
    parts=a['candidates']
    check(len(parts)==49,'distinct ARiSeL starts')
    costs=[within(labels) for labels in parts]
    steps=0
    ui=u['cases']
    check(ui['tabu']['auto']=='Auto · 15' and ui['tabu']['fewer']=='Auto · 23','dynamic ConvTabu')
    tabs={'tabu':['tabu','tabu50'],'cool':['sa','sa5','anneal'],'arisel':['arisel10','arisel50'],'initial':['schc']}
    check(set(cases)=={'greedy'}|{name for names in tabs.values() for name in names},'nine runs')
    for name,result in cases.items():
        cpp=ref['cases'][name]
        o,t=result['options'],result['trace']
        check(o==dict(cpp['options'],searchTrace=True,statistics=True),'original search settings')
        check(t['total']==len(t['steps']),'complete trace')
        steps+=t['total']
        initial=within(t['initial'])
        final=within(t['final'])
        near(initial,cpp['initialSS'],'C++ initial objective')
        near(initial,result['initialSS'],'initial WSS')
        near(final,result['withinSS'],'final WSS')
        near(1-final/1098,result['betweenRatio'],'between to total SS')
        near(result['cppWithin'],cpp['withinSS'],'C++ final WSS')
        check(partition(t['final'])==partition(result['labels']),'map relabeling')
        actual=partition(t['final'])==partition(cpp['values'])
        check(result['cppEqual']==actual,'legacy result comparison')
        if o['search']!='sa':
            check(actual,'legacy partition')
            near(final,cpp['withinSS'],'legacy objective')
        if o['search']=='tabu':
            replay_tabu(t,o,within,edges)
            check(round(final,3)==(689.083 if name=='tabu' else 658.326),'book Tabu SS')
        elif o['search']=='sa':
            replay_sa(t,o,initial,final)
        seeds=t['starts']
        check(len(seeds)==max(o['starts']-1,1),'distinct seed count')
        for j,s in enumerate(seeds):
            check(s['feasible'] and s['seed']==123456789+j,'feasible seed')
            near(s['wss'],initial if name=='schc' else costs[j],'recomputed start')
        best=min(range(len(seeds)),key=lambda j:seeds[j]['wss'])
        check(best==t['chosen'] and (name=='schc' or parts[best]==t['initial']),'best seed')
        moved=[i for i,(x,y) in enumerate(zip(t['initial'],t['final'])) if x!=y]
        check(moved==result['moved'],'reassigned units')
        if name=='greedy':
            continue
        item=ui[next(k for k,v in tabs.items() if name in v)][name]
        origin='CLschc' if name=='schc' else 'ARiSeL' if o['starts']>1 else 'Region growth'
        check(item['source']==origin and item['seed']==o['seed'] and item['searchMethod']==o['search'] and
              item['moved']==len(moved),'dialog and cluster selection')
        for value in ['withinSS','initialSS','betweenRatio']:
            near(item[value],result[value],'displayed '+value)
    for tab,name,step in [('tabu','tabu50',17),('cool','anneal',4)]:
        shown=ui[tab]['step']
        row=cases[name]['trace']['steps'][step-1]
        slot=row['slot'] if tab=='tabu' else row['proposal']['slot']
        check(shown['i']==step and shown['slot']==slot and shown['counter']==row['counter'] and
              shown['aspiration']==row.get('aspiration',False) and ui[tab]['keys']==[ids[slot]],'search brush')
        near(shown['wss'],row['wss'],'displayed search step')
    check(ui['arisel']['seed']==123456789+costs.index(min(costs)) and ui['arisel']['count']==49,'selected start')
    check(a['keys']==ui['initial']['keys']==sorted(ids[i] for i in cases['schc']['moved']) and
          len(a['keys'])==26,'SCHC to SA linked rows')
    return dict(checks=a['comparisons'],searchSteps=steps,starts=len(costs),moved=len(a['keys']),
                boundary=a['boundary'])


def lesson(r):
    return verify_data(r['search59'],r['native-visit59'])


CASES=[('2/11','11.2.2 11.2.3 11.2.4 11.2.5 11.2.7 11.2.8',lesson)]
CHANGES=[
    ('search59',['cases','tabu','trace','steps',0,'from'],20,lesson),
    ('search59',['cases','tabu50','trace','steps',16,'aspiration'],False,lesson),
    ('search59',['cases','sa','trace','steps',0,'proposal','probability'],1,lesson),
    ('search59',['cases','sa5','trace','steps',1,'temperature'],.8,lesson),
    ('search59',['cases','anneal','options','iterations'],1,lesson),
    ('search59',['cases','arisel10','trace','chosen'],0,lesson),
    ('search59',['candidates',44,0],99,lesson),
    ('search59',['cases','schc','trace','initial',1],12,lesson),
    ('search59',['cases','schc','withinSS'],545.063,lesson),
    ('native-visit59',['cases','tabu','fewer'],'Auto · 15',lesson),
    ('native-visit59',['cases','cool','keys',0],'2308609',lesson),
    ('native-visit59',['cases','arisel','seed'],123456789,lesson),
    ('native-visit59',['cases','initial','schc','source'],'SCHC · Ward',lesson),
    ('native-visit59',['cases','initial','keys',0],'bad',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit59',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book59.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book59.json'),'changed book59 evidence')
