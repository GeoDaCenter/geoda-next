"""II §10.3.2.2. Exhaust all remaining cuts on the GeoDa Ceará trees."""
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


NAMES=['native-visit119','web-visit119','bounds119']
IMAGES=['size119','pop119']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'forest fit')


def examine(edges,labels,opts,pop):
    n=len(labels)
    links=[set() for _ in labels]
    records=[]
    minimum,bound=opts['minSize'],opts['bound']
    active=sorted(sorted((a,b)) for a,b in edges if labels[a]==labels[b])
    check(len(active)==n-len(set(labels)),'retained tree')
    for i,j in active:
        links[i].add(j)
        links[j].add(i)

    def component(i,j):
        seen={j}
        stack=[i]
        while stack:
            current=stack.pop()
            seen.add(current)
            stack.extend(links[current]-seen)
        seen.remove(j)
        total=sum(pop[id] for id in seen) if bound else 0
        return dict(slots=sorted(seen),size=len(seen),sum=total,short=max(0,minimum-len(seen)),
                    deficit=max(0,bound-total))

    def ratio(side):
        return min(side['size']/minimum,side['sum']/bound if bound else float('inf'))

    for i,j in active:
        sides=sorted([component(i,j),component(j,i)],key=ratio)
        check(sum(v['size'] for v in sides)==labels.count(labels[i]),'sides cover group')
        score=ratio(sides[0])
        records.append(dict(edge=[i,j],group=labels[i],valid=score>=1,children=sides,score=score))
    return sorted(records,key=lambda r:-r['score'])


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/bounds119-legacy.json')
    original=read(ROOT/'tests/reference/regional21-legacy.json')
    raw=features('Ceara')
    check(a['passed'] and u['passed'] and len(raw)==184 and
          a['fixture']==ref['sha256']==original['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['revision']==ref['revision']==original['revision'] and
          a['comparisons']>=6231 and a['maxError']<1e-10,'Ceará and both engines')
    pop=[row['properties']['pop'] for row in raw]
    expected={'size12':(12,3),'size13':(13,0),'size14':(13,0),'size15':(13,0),'pop6':(6,0),'pop7':(6,0)}
    check(a['cases'].keys()==expected.keys()==ref['cases'].keys(),'all requested k')
    observed={}
    total=0
    for key,(groups,eligible) in expected.items():
        cpp=ref['cases'][key]
        opts=cpp['options']
        r=a['cases'][key]
        canonical=lambda v:[v.index(j) for j in v]
        check(r['requested']==opts['k'] and r['k']==len(set(r['values']))==groups and
              canonical(r['values'])==canonical(cpp['labels']),'GeoDa group membership')
        near(r['ratio'],cpp['ratio'])
        candidates=examine(cpp['edges'],r['values'],opts,pop)
        total+=len(candidates)
        matrix=[c['edge']+[int(c['valid'])]+[v for s in c['children'] for v in [s['size'],s['sum']]]
                for c in candidates]
        best=candidates[0]
        check(matrix==r['rows'] and best==r['best'],'rank all cuts and verify best membership')
        check(sum(c['valid'] for c in candidates)==r['eligible']==eligible and
              r['blocked']==184-groups-eligible,'eligibility')
        if key in ['size13','pop6']:
            continue
        ui=u['pop07' if key=='pop7' else key]
        sides=[[s[k] for k in ('size','sum','short','deficit')] for s in best['children']]
        check(ui['edge']==best['edge'] and ui['focus']==1 and ui['sides']==sides and
              ui['blocked']==r['blocked'] and ui['eligible']==eligible,'inspect balanced edge')
        ids=best['children'][0]['slots']
        check(ui['n']==len(ids) and ui['keys']==sorted(str(raw[i]['id']) for i in ids),'preview members')
        check(ui['shortfall']==(groups<opts['k']) and ui['k']==groups and
              abs(ui['ratio']-r['ratio'])<=.0000005,'report actual k and BSS/TSS')
        observed[key]=dict(k=groups,eligible=eligible,blocked=r['blocked'],sides=sides,linked=len(ids))
    check(total==1041 and observed['size15']['linked']==9 and observed['pop7']['linked']==18,'failed splits')
    return dict(cases=observed,cuts=total,boundary=a['boundary'])


def lesson(r):
    return verify_data(r['bounds119'],r['native-visit119'])


CASES=[('2/10','10.3.2.2',lesson)]
CHANGES=[
    ('bounds119',['cases','size12','rows',1,2],0,lesson),
    ('bounds119',['cases','size13','requested'],14,lesson),
    ('bounds119',['cases','size14','k'],14,lesson),
    ('bounds119',['cases','size15','values',0],0,lesson),
    ('bounds119',['cases','pop6','best','score'],1,lesson),
    ('bounds119',['cases','pop7','best','children',0,'sum'],845238,lesson),
    ('native-visit119',['size12','eligible'],2,lesson),
    ('native-visit119',['size14','shortfall'],False,lesson),
    ('native-visit119',['size15','sides',0,0],10,lesson),
    ('native-visit119',['pop07','edge',0],2,lesson),
    ('native-visit119',['pop07','keys',0],'0',lesson),
    ('native-visit119',['pop07','focus'],2,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit119',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book119.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book119.json'),'changed book119 evidence')
