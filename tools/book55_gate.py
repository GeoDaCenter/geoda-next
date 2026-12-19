"""Vol II §§5.3.1 and 5.4.6. Check matrix updates directly from source points."""
from itertools import combinations
from math import dist, sqrt, isclose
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

NAMES=['native-visit55','web-visit55','updates55','compare55']
IMAGES=['update55','compare-cut55']
RULES={'single':'min(u, v)','complete':'max(u, v)','average':'(m × u + n × v) / (m + n)',
       'ward':'√[((m + p) × u² + (n + p) × v² − p × d²) / (m + n + p)]'}


def near(x,y,label):
    check(isclose(x,y,abs_tol=1e-11,rel_tol=1e-12),label)


def source(report,example,ref):
    old=read(ROOT/('tests/reference/'+ref+'-legacy.json'))
    check(old['sha256']==report['fixture']==digest(ROOT/('assets/demo/'+example+'.geojson')),'raw input')
    check(old['revision']==report['revision'] and report['maxError']==0,'cross-platform')
    return old


def direct(points,name):
    method,metric=name.split('-')
    def center(slots):
        return [mean(points[i][j] for i in slots) for j in range(2)]
    def distance(a,b):
        if method=='ward':
            return sqrt(2*len(a)*len(b)/(len(a)+len(b)))*dist(center(a),center(b))
        def pair(i,j):
            if metric=='euclidean':
                return dist(points[i],points[j])
            return sum(abs(x-y) for x,y in zip(points[i],points[j]))
        return {'single':min,'complete':max,'average':mean}[method](pair(i,j) for i in a for j in b)
    return distance


def updates(a,u):
    old=source(a,'SevenPoints','seven34')
    points=[[f['properties'][k] for k in ('X','Y')] for f in features('SevenPoints')]
    check(a['rows']==len(points)==7 and len(old['cases'])==len(a['cases'])==7,'seven example')
    errors=[]
    for name,ref in old['cases'].items():
        method,metric=name.split('-')
        distance=direct(points,name)
        active={i:[i] for i in range(7)}
        steps=a['cases'][name]
        check(len(steps)==6,'round count')
        for i,(x,y,height) in enumerate(ref['merges']):
            left,right=active.pop(int(x)),active.pop(int(y))
            step=steps[i]
            A,B=step['pair']
            check(sorted([sorted(A),sorted(B)])==sorted([left,right]),'original pair')
            d=distance(A,B)
            near(d,height,'C++ merge height')
            rows=step['values']
            check(sorted(sorted(v['ids']) for v in rows)==sorted(active.values()),'complete list of P')
            for j,v in enumerate(rows):
                P=v['ids']
                check([v[k] for k in ('m','n','p')]==list(map(len,[A,B,P])),'group sizes')
                for k,number in [('u',distance(A,P)),('v',distance(B,P)),('d',d),
                                 ('value',distance(A+B,P)),('observed',distance(A+B,P))]:
                    near(v[k],number,'matrix '+k)
                errors.append(abs(v['value']-v['observed']))
                if metric=='euclidean' and i==1:
                    visible=u['methods'][method]
                    check(visible['formula']==RULES[method] and len(visible['rows'])==4,'visible formula')
                    cell=visible['rows'][j]
                    check(cell['p']==', '.join(str(p+1) for p in P),'P labels')
                    near(cell['calculated'],v['value'],'formula on screen')
                    near(cell['observed'],v['observed'],'matrix on screen')
            active[7+i]=sorted(A+B)
    check(a['checked']==len(errors)==105 and max(errors)==a['maxUpdateError'],'update error')
    check(u['keys']==['4','5'] and u['selected']==2,'brush P')
    return len(errors)


def changes(a,b):
    lost=gained=0
    touched=set()
    for i,j in combinations(range(len(a)),2):
        old=a[i]==a[j]
        new=b[i]==b[j]
        if old!=new:
            touched.update([i,j])
            if old:
                lost+=1
            else:
                gained+=1
    return dict(lost=lost,gained=gained,changed=len(touched))


def compare(r,u):
    records=features('ChicagoCCA')
    z=source(r,'ChicagoCCA','hierarchy18')
    ranged=source(r,'ChicagoCCA','sensitivity55')
    check(r['rows']==len(records)==77 and len(r['sources'])==14,'sensitivity cases')
    base=z['cases']['ward-euclidean']['labels']
    stats={}
    for mode,ref in [('zscore',z),('range',ranged)]:
        cols=[[f['properties'][k] for f in records] for k in ref['fields']]
        scaled=[[v/(stdev(col) if mode=='zscore' else max(col)-min(col)) for v in col] for col in cols]
        def ss(slots):
            total=0.
            for col in scaled:
                center=mean(col[i] for i in slots)
                total+=sum((col[i]-center)**2 for i in slots)
            return total
        total=ss(range(77))
        for name,tree in ref['cases'].items():
            key=mode+'-'+name
            cuts=r['sources'][key]
            check(set(cuts)=={'3','5','8'},'cut count')
            groups={i:[i] for i in range(77)}
            for i,(x,y,d) in enumerate(tree['merges']):
                groups[77+i]=groups.pop(int(x))+groups.pop(int(y))
                k=len(groups)
                if k not in (3,5,8):
                    continue
                ordered=sorted(groups.values(),key=lambda g:(-len(g),min(g)))
                labels=[0]*77
                for j,group in enumerate(ordered,1):
                    for slot in group:
                        labels[slot]=j
                cut=cuts[str(k)]
                check(labels==cut['labels'] and cut['sizes']==list(map(len,ordered)),'tree cut '+key+' '+str(k))
                near(cut['ratio'],1-sum(ss(g) for g in ordered)/total,'between / total')
                if k==5:
                    check(labels==tree['labels'],'original membership')
                    near(cut['ratio'],tree['ratio'],'original partition')
                counts=changes(base,labels)
                check(all(cut[t]==v for t,v in counts.items()),'pair counts')
                stats[key+'-'+str(k)]=counts
    selected=['zscore-ward-euclidean-5','zscore-ward-euclidean-8','zscore-complete-manhattan-5','range-complete-manhattan-5']
    check(u['stats']=={k:stats[k] for k in selected} and u['warning'] is True,'sensitivity UI')
    final=r['sources']['range-complete-manhattan']['5']['labels']
    ids=sorted(str(f['id']) for f,a,b in zip(records,base,final) if (a,b)==(2,1))
    check(u['overlap']=='2-1' and u['selected']==len(ids)==4 and u['keys']==ids,'overlap brush')
    return len(stats)


def verify_data(a,r,ui):
    return dict(updates=updates(a,ui['seven']),cuts=compare(r,ui['compare']),
                maxUpdateError=a['maxUpdateError'],boundary=r['boundary'])


def lesson(r):
    return verify_data(r['updates55'],r['compare55'],r['native-visit55'])


CASES=[('2/5','5.3.1 5.4.6',lesson)]
CHANGES=[
    ('updates55',['cases','ward-euclidean',1,'values',1,'value'],6.99,lesson),
    ('updates55',['cases','single-manhattan',0,'pair',0,0],6,lesson),
    ('updates55',['cases','average-euclidean',2,'values',0,'m'],20,lesson),
    ('updates55',['cases','complete-manhattan',2,'values',1,'u'],99,lesson),
    ('compare55',['sources','range-ward-euclidean','8','labels',0],9,lesson),
    ('compare55',['sources','zscore-complete-manhattan','5','ratio'],1,lesson),
    ('compare55',['sources','range-complete-manhattan','5','lost'],138,lesson),
    ('native-visit55',['seven','methods','single','formula'],'max(u, v)',lesson),
    ('native-visit55',['seven','methods','average','rows',2,'observed'],55,lesson),
    ('native-visit55',['seven','keys',0],'7',lesson),
    ('native-visit55',['compare','stats','zscore-ward-euclidean-8','changed'],77,lesson),
    ('native-visit55',['compare','keys',0],'75',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit55',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book55.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book55.json'),'changed book55 evidence')
