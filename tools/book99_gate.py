"""II §9.2. Original SQLite projection and eight GeoDa numerical references."""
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



NAMES=['native-visit99','web-visit99','coordinates99']
IMAGES=['ward99','spectral99']


def near(a,b,eps=2e-11):
    check(isclose(a,b,abs_tol=eps,rel_tol=1e-13),'projected-coordinate measurement')


def fit(points,labels):
    def ss(v):
        center=mean(v)
        return sum((x-center)**2 for x in v)
    total=sum(ss(v) for v in zip(*points))
    within=sum(ss(v) for g in range(1,13) for v in zip(*(p for p,i in zip(points,labels) if i==g)))
    return 1-within/total


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/coordinates99-legacy.json')
    base=read(ROOT/'tests/reference/spatial21-legacy.json')
    check(a['passed'] and u['passed'] and a['revision']==ref['revision']==base['revision'] and
          a['fixture']==ref['sha256']==base['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['maxError']<1e-10 and a['comparisons']>=4932,'source and paired engines')
    check(ref['srid']==4330 and all(s in ref['wkt'] for s in ['Mercator_2SP','GRS 1980','-43','-2','5000000','10000000']),
          'original GeoDa database-local projection')
    points=ref['points']
    check(len(points)==len(a['points'])==184 and all(len(x)==2 for x in a['points']),'all centroids')
    delta=max(abs(x-y) for p,q in zip(points,a['points']) for x,y in zip(p,q))
    check(delta==a['maxCoordinateError'] and delta<1e-6,'SQLite geometry agreement')
    sd=[stdev(col) for col in zip(*points)]
    center=[mean(col) for col in zip(*points)]
    z=[[(x-mu)/s for x,mu,s in zip(p,center,sd)] for p in points]
    ids=[str(f['id']) for f in features('Ceara')]
    check(a['printed']==dict(kmeans=.941,pam=.933,ward=.937,spectral=.929),'textbook fits')
    contrasts={}
    for method,n in [('kmeans',25),('pam',17),('ward',18),('spectral',15)]:
        item=a['cases'][method]
        ui=u[method]
        for j in range(2):
            near(a['scales'][j],sd[j],1e-6)
            near(ui['scales'][j],sd[j],1e-6)
        for j,scale in enumerate(['raw','zscore']):
            c=ref['cases'][method+'_'+scale]
            r=item[scale]
            display=ui['variants'][j]
            labels=r['labels']
            check(len(labels)==184 and set(labels)==set(range(1,13)) and
                  [labels.index(x) for x in labels]==[c['labels'].index(x) for x in c['labels']],'legacy memberships')
            check(c['sizes'][0]==max(labels.count(g) for g in set(labels))==display['largest']==r['largest'],'largest cluster')
            near(r['ratio'],fit(z if j else points,labels))
            near(r['ratio'],c['ratio'])
            near(display['ratio'],r['ratio'])
        near(item['rawRatio'],fit(points,item['zscore']['labels']))
        near(item['rawRatio'],ui['rawRatio'])
        printed=a['printed'][method]
        check(round(item['raw']['ratio'],3)!=printed,'raw scale and published fit differ')
        near(item['zscore']['ratio'],printed if method!='spectral' else .932,.0005)
        groups=[[i for i,(v,w) in enumerate(zip(item['raw']['labels'],item['zscore']['labels'])) if v==1 and w==g]
                for g in range(1,13)]
        check(item['overlap']==ui['overlap']==list(map(len,groups)) and
              ui['keys']==item['keys']==sorted(ids[i] for i in max(groups,key=len)) and len(ui['keys'])==ui['n']==n,'linked overlap')
        contrasts[method]=[printed,round(item['raw']['ratio'],6),round(item['zscore']['ratio'],6)]
    check(u['saved']=='CLscaled' and u['after']==u['spectral']['keys'],'save and preserve linked selection')
    return dict(partitions=8,linked=[25,17,18,15],maxCoordinateError=delta,
                printedRawStandardized=contrasts,boundary=a['boundary'])


def lesson(r):
    return verify_data(r['coordinates99'],r['native-visit99'])


CASES=[('2/9','9.2 9.2.1',lesson)]
CHANGES=[
    ('coordinates99',['points',5,1],0,lesson),
    ('coordinates99',['cases','kmeans','zscore','labels',5],0,lesson),
    ('coordinates99',['cases','pam','raw','ratio'],.933,lesson),
    ('coordinates99',['cases','ward','rawRatio'],.937,lesson),
    ('coordinates99',['printed','spectral'],.932,lesson),
    ('native-visit99',['kmeans','variants',0,'ratio'],.941,lesson),
    ('native-visit99',['pam','scales',1],1,lesson),
    ('native-visit99',['ward','variants',1,'largest'],32,lesson),
    ('native-visit99',['ward','overlap',1],88,lesson),
    ('native-visit99',['spectral','variants',1,'ratio'],.929,lesson),
    ('native-visit99',['spectral','keys',0],'5',lesson),
    ('native-visit99',['after',0],'5',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit99',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book99.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book99.json'),'changed book99 evidence')
