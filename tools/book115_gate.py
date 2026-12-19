"""II §§8.2–8.3. Rebuild the affinity graph and audit linked non-convex partitions."""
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


NAMES=['native-visit115','web-visit115','spirals115']
IMAGES=['split115','patterns115']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'partition fit or agreement')


def pairs(n):
    return n*(n-1)//2


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/spirals115-legacy.json')
    legacy=read(ROOT/'tests/reference/spectral18-legacy.json')
    raw=features('Spirals')
    check(a['passed'] and u['passed'] and a['rows']==len(raw)==300 and
          a['fixture']==ref['sha256']==legacy['sha256']==digest(ROOT/'assets/demo/Spirals.geojson') and
          a['revision']==ref['revision']==legacy['revision'] and
          a['comparisons']>=1560 and a['maxError']<1e-10,'two spirals and dual engine provenance')
    rows=[f['properties'] for f in raw]
    n=len(rows)
    z=[]
    for col in ['x','y']:
        vals=[v[col] for v in rows]
        avg,sd=mean(vals),stdev(vals)
        z.append([(v-avg)/sd for v in vals])
    links=set()
    for i in range(n):
        distance=lambda j:sum((v[i]-v[j])**2 for v in z)
        for j in sorted((j for j in range(n) if j!=i),key=distance)[:3]:
            links.add((i,j))
    edges={(min(i,j),max(i,j)) for i,j in links}
    weight={(i,j):0.5*(((i,j) in links)+((j,i) in links)) for i,j in edges}
    degree=[sum(w for edge,w in weight.items() if i in edge) for i in range(n)]
    check(sum(degree)==900 and a['degree']==degree and len(edges)==a['edges']==532,'symmetric graph')
    check(sorted(a['medoids'])==sorted(ref['medoids'])==[13,116],'C++ medoids')
    fits={}
    for name in ['kmeans','pam','spectral']:
        cpp=ref['cases'][name]
        row=a['cases'][name]
        ui=u['fit'][name]
        labels=row['labels']
        groups=[[i for i,v in enumerate(labels) if v==g] for g in [1,2]]
        canonical=lambda v:[v.index(j) for j in v]
        check(len(labels)==n and set(labels)=={1,2} and
              canonical(labels)==canonical(cpp['labels']),'original assignments')
        total=sum(v*v for col in z for v in col)
        between=sum(sum(col[i] for i in g)**2/len(g) for col in z for g in groups)
        for rec in [row,ui,cpp]:
            near(rec['ratio'],between/total)
        cross=sorted([[i,j,w] for (i,j),w in weight.items() if labels[i]!=labels[j]])
        cut=sum(w for _,_,w in cross)
        endpoints=sorted({i for a1,a2,_ in cross for i in [a1,a2]})
        vols=[sum(degree[i] for i in g) for g in groups]
        check(cross==sorted(row['crossing']) and endpoints==row['endpoints'] and
              ui['links']==len(cross) and ui['n']==300 and ui['disabled']==(not cross),'cut edges')
        for rec in [row,ui]:
            check(vols==rec['volumes'] and cut==rec['cut'],'graph volumes')
            near(rec['ncut'],sum(cut/v for v in vols))
        truth=[[sum(rows[i]['cl']==g for i in ids) for ids in groups] for g in [1,2]]
        check(truth==row['truth'] and [sum(r) for r in truth]==[150,150],'reference classification')
        positive=sum(pairs(v) for r in truth for v in r)
        solution=sum(pairs(len(g)) for g in groups)
        expected=solution*2*pairs(150)/pairs(n)
        ari=(positive-expected)/((solution+2*pairs(150))/2-expected)
        near(ui['ari'],ari)
        selection=endpoints or groups[0]
        keys=sorted(str(raw[i]['id']) for i in selection)
        linked=u[name]
        check(len(selection)==linked['count']==row['count'] and linked['keys']==keys and
              linked['orange']==[len(selection)]*3,'cross-view highlight')
        fits[name]=dict(ari=ari,cut=cut,ratio=row['ratio'],linked=len(selection))
    check([c['linked'] for c in fits.values()]==[21,20,150] and
          fits['spectral']['ari']==1 and fits['pam']['ari']<0<fits['kmeans']['ari']<.04,'two spiral recovery')
    return fits


def lesson(r):
    return verify_data(r['spirals115'],r['native-visit115'])


CASES=[('2/8','8.2 8.3',lesson)]
CHANGES=[
    ('spirals115',['degree',0],3,lesson),
    ('spirals115',['medoids',1],110,lesson),
    ('spirals115',['cases','pam','labels',0],0,lesson),
    ('spirals115',['cases','kmeans','ratio'],.39,lesson),
    ('spirals115',['cases','spectral','truth',0,0],47,lesson),
    ('spirals115',['cases','kmeans','crossing',0,2],0,lesson),
    ('native-visit115',['fit','kmeans','volumes',0],450,lesson),
    ('native-visit115',['fit','spectral','disabled'],False,lesson),
    ('native-visit115',['fit','pam','ari'],1,lesson),
    ('native-visit115',['fit','pam','ncut'],.05,lesson),
    ('native-visit115',['kmeans','keys',0],'11',lesson),
    ('native-visit115',['spectral','orange',1],149,lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit115',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book115.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book115.json'),'changed book115 evidence')
