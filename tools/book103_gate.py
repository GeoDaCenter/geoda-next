"""II §§5.2–3. Rebuild all cuts from the original GeoDa merge trees."""
from functools import lru_cache
from math import dist,fsum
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



NAMES=['native-visit103','web-visit103','dissimilarity103']
IMAGES=['ward103','complete103']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-8,rel_tol=1e-12),'pair loss')


@lru_cache(maxsize=2)
def expected(name):
    seven=name=='SevenPoints'
    source='seven34' if seven else 'hierarchy18'
    ref=read(ROOT/('tests/reference/'+source+'-legacy.json'))
    rows=features(name)
    cols=[]
    for field in ref['fields']:
        raw=[r['properties'][field] for r in rows]
        mu,sd=mean(raw),stdev(raw)
        cols.append(raw if seven else [(x-mu)/sd for x in raw])
    points=list(zip(*cols))
    ids=[str(f['id']) for f in rows]
    n=len(points)
    euclid=[[dist(a,b) for a in points] for b in points]
    city=[[sum(abs(x-y) for x,y in zip(a,b)) for a in points] for b in points]
    out={}
    for key,c in ref['cases'].items():
        metric=key.split('-')[1]
        d=city if metric=='manhattan' else euclid
        labs=list(range(n))
        cuts={}
        for k in range(n,1,-1):
            if k<=20:
                sizes={g:labs.count(g) for g in set(labs)}
                within=[(i,j) for i in range(n) for j in range(i) if labs[i]==labs[j]]
                total=fsum(x for row in d for x in row)/2
                w=fsum(d[i][j] for i,j in within)
                wss=fsum(euclid[i][j]**2/sizes[labs[i]] for i,j in within)
                near_other=[]
                for i,g in enumerate(labs):
                    sets=[[j for j,h in enumerate(labs) if j!=i and (h==g)==which] for which in (True,False)]
                    nearest=[min([(d[i][j],j) for j in js],default=None) for js in sets]
                    if nearest[0] and nearest[1][0]<nearest[0][0]:
                        near_other.append(i)
                    if i==0:
                        part=[sum(d[i][j] for j in js)/2 for js in sets]
                        peers=[[v[1],v[0]] if v else None for v in nearest]
                pairs=n*(n-1)//2
                cuts[k]=dict(k=k,metric=metric,sums=[total,w,total-w],counts=[pairs,len(within),pairs-len(within)],
                             wss=wss,first=part,nearest=peers,outsiders=near_other)
            a,b,_=c['merges'][n-k]
            labs=[2*n-k if label in [a,b] else label for label in labs]
        out[key]=cuts
    return ref,ids,out


def compare(actual,ref,ui=False):
    outsiders=len(ref['outsiders']) if ui else ref['outsiders']
    check(actual['counts']==ref['counts'] and actual['metric']==ref['metric'] and
          actual['k']==ref['k'] and actual['outsiders']==outsiders,'cut labels, counts and metric')
    for name in ['sums','first']:
        check(len(actual[name])==len(ref[name]),'contribution count')
        for a,b in zip(actual[name],ref[name]):
            near(a,b)
    near(actual['wss'],ref['wss'])
    for i in [0,1]:
        a,b=actual['nearest'][i],ref['nearest'][i]
        if b is None:
            check(a is None,'singleton')
        else:
            check(a and a[0]==b[0],'nearest peer')
            near(a[1],b[1])


def verify_data(a,u):
    check(a['passed'] and u['passed'],'both runs')
    total=0
    for name,n in [('SevenPoints',3671),('ChicagoCCA',95457)]:
        r=a[name]
        ref,ids,out=expected(name)
        check(r['fixture']==ref['sha256']==digest(ROOT/('assets/demo/'+name+'.geojson')) and
              ref['revision']==r['revision'] and ref['fields']==r['fields'] and r['comparisons']>=n and
              r['maxError']<1e-10 and set(out)==set(r['cases']),'source and paired engines')
        for key,cuts in out.items():
            check(len(cuts)==len(r['cases'][key]),'all cuts')
            for k,cut in cuts.items():
                compare(r['cases'][key][k-2],cut)
                total+=1
        for task,m,k,h in ([('seven','ward-euclidean',2,7)] if name=='SevenPoints' else
                            [('ward','ward-euclidean',5,8),('complete','complete-manhattan',5,None)]):
            v=u[task]
            compare(v['before'],out[m][k],True)
            if h:
                compare(v['after'],out[m][h],True)
            else:
                check(v['after'] is None,'unchanged cut')
            d=out[m][h or k]
            slots=d['outsiders'] if task=='ward' else [0,d['nearest'][1][0]]
            check(v['keys']==sorted(ids[i] for i in slots) and v['n']==len(slots),'linked observations')
            if task!='complete':
                check(r['keys']==v['keys'],'numeric and UI selections')
    check(total==175,'14 trees')
    return dict(trees=14,cuts=total,linked=[2,5,2],wardPairs=u['ward']['after']['counts'])


def lesson(r):
    return verify_data(r['dissimilarity103'],r['native-visit103'])


CASES=[('2/5','5.2 5.3',lesson)]
CHANGES=[
    ('dissimilarity103',['SevenPoints','cases','single-manhattan',0,'metric'],'euclidean',lesson),
    ('dissimilarity103',['SevenPoints','cases','ward-euclidean',5,'nearest',0],[0,0],lesson),
    ('dissimilarity103',['ChicagoCCA','cases','average-manhattan',5,'counts',0],2000,lesson),
    ('dissimilarity103',['ChicagoCCA','cases','complete-euclidean',1,'sums',1],100,lesson),
    ('dissimilarity103',['ChicagoCCA','cases','ward-euclidean',9,'wss'],0,lesson),
    ('native-visit103',['seven','before','first',1],5,lesson),
    ('native-visit103',['seven','after','counts',1],1,lesson),
    ('native-visit103',['ward','after','outsiders'],0,lesson),
    ('native-visit103',['ward','keys',0],'1',lesson),
    ('native-visit103',['complete','before','nearest',1,0],0,lesson),
    ('native-visit103',['complete','keys',1],'1',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit103',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book103.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book103.json'),'changed book103 evidence')
