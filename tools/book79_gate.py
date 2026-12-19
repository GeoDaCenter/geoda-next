"""Vol II §§8.3–5. Verify spectrum and coordinates independently of map labels."""
from collections import Counter
from functools import lru_cache
from itertools import permutations
from math import isclose,sqrt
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

NAMES=['native-visit79','web-visit79','modes79']
IMAGES=['spectrum79','projected79']


def near(x,y,label,tol=1e-10):
    check(isclose(x,y,rel_tol=1e-10,abs_tol=tol),label)


@lru_cache(None)
def source(name,fields):
    rows=features(name)
    columns=[]
    for field in fields:
        raw=[r['properties'][field] for r in rows]
        center,scale=mean(raw),stdev(raw)
        columns.append([(v-center)/scale for v in raw])
    points=list(zip(*columns))
    order=[]
    for i,p in enumerate(points):
        dist=[sum((x-y)**2 for x,y in zip(p,q)) for q in points]
        order.append(sorted((j for j in range(len(rows)) if i!=j),key=dist.__getitem__))
    return points,order


@lru_cache(None)
def graph(name,fields,nn,mutual):
    points,order=source(name,fields)
    edges=[{} for row in points]
    for i,ids in enumerate(order):
        for j in ids[:nn]:
            if mutual and i not in order[j][:nn]:
                continue
            weight=edges[i].get(j,0)+.5
            edges[i][j]=edges[j][i]=weight
    return edges,[sum(row.values()) for row in edges]


def audit(name,fields,c,r,single):
    o=c['options']
    k=o['k']
    edges,degree=graph(name,fields,o['neighbors'],o['affinity']=='mutual')
    n=len(edges)
    labels=r['labels']
    check(len(labels)==n and set(labels)==set(range(1,k+1)) and degree==r['degrees'],'degrees and labels')
    check(len(r['groups'])==c['components'] and len(r['isolates'])==c['isolates'] and
          r['isolates']==[i for i,d in enumerate(degree) if not d] and
          sorted(sum(r['groups'],[])+r['isolates'])==list(range(n)),'components and isolates')
    for g in r['groups']:
        seen={g[0]}
        stack=[g[0]]
        while stack:
            for j in edges[stack.pop()]:
                if j not in seen:
                    stack.append(j)
                    seen.add(j)
        check(seen==set(g),'connected component')
    groups=[[i for i,v in enumerate(labels) if group==v] for group in range(1,k+1)]
    near(r['ncut'],sum(sum(w for i in g for j,w in edges[i].items() if labels[j]!=labels[i])/sum(degree[i] for i in g)
                       for g in groups if any(degree[i] for i in g)),'normalized cut')
    def ss(points):
        total=0.
        for g in groups:
            for col in zip(*(points[i] for i in g)):
                center=sum(col)/len(col)
                total+=sum((x-center)**2 for x in col)
        return total
    points,_=source(name,fields)
    near(r['ratio'],1-ss(points)/((n-1)*len(fields)),'SS of original variables')
    z=r['coordinates']
    check(len(z)==n and all(len(row)==k for row in z),'coordinate shape')
    near(r['within'],ss(z),'K-Means objective')
    roots=[sqrt(v or 1) for v in degree]
    axes=[[x*w for x,w in zip(col,roots)] for col in zip(*z)]
    for j,q in enumerate(axes):
        near(r['full'][j],c['eigenvalues'][j],'lowest eigenvalues')
        near(r['used'][j],c['spectrum' if single else 'eigenvalues'][j],'actual modes')
        for h,q2 in enumerate(axes):
            near(sum(a*b for a,b in zip(q,q2)),float(h==j),'orthogonal basis')
        def residual(v,lam):
            return sqrt(sum(((1-lam)*v[i]-sum(v[t]*w/roots[t] for t,w in row.items())/roots[i])**2
                            for i,row in enumerate(edges)))
        err=residual(q,r['used'][j])
        near(err,r['residual'][j],'eigenvector residual')
        check(err<1e-10,'high residual')
        old=[row[j] for row in c['embedding']]
        check(residual(old,c['rayleigh'][j])<1e-6,'C++ eigenvector residual')
        near(abs(sum(a*b for a,b in zip(q,old))),r['alignment'][j],'C++ axis alignment')
        p=[row[j] for row in c['projected']]
        near(abs(sum(a*b for a,b in zip(q,p))),r['fit'][j],'NumPy axis alignment')
        if single:
            near(r['fit'][j],1,'projected coordinates')
    error=min(sum(mapping[v-1]!=w for v,w in zip(labels,c['labels'])) for mapping in permutations(range(1,k+1)))
    check(r['disagreement']==error and r['aliases']==sum(v!=w for v,w in zip(labels,c['labels'])),'label differences')
    if single and min(c['alignment'])>.999999:
        check(error==0 and min(r['alignment'])>.999999,'projected modes and C++ labels')
        near(r['within'],c['within'],'C++ objective',1e-7)


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/modes79-legacy.json')
    check(a['passed'] and u['passed'] and a['rejections']==3 and a['revision']==ref['revision'],'source')
    tests=0
    for name,spec in ref['datasets'].items():
        data=a[name]
        check(data['fixture']==spec['sha256']==digest(ROOT/'assets/demo'/(name+'.geojson')) and
              data['fields']==spec['fields'] and data['maxError']<1e-11 and
              data['comparisons']>={'Spirals':14616,'Chicago':9186}[name],'engine parity')
        for key,c in spec['cases'].items():
            for single in [False,True] if c['components']>c['options']['k'] else [False]:
                audit(name,tuple(data['fields']),c,data['cases'][key+('Single' if single else '')],single)
                tests+=1
    check(tests==26,'settings')
    s=a['Spirals']['cases']
    full,proj=s['mutual3'],s['mutual3Single']
    check(full['disagreement']==139 and proj['disagreement']==proj['aliases']==0 and
          Counter(proj['labels'])=={1:163,2:137} and proj['ranks']==[1,11] and proj['multiplicity']==[10,1] and
          s['mutual4']['disagreement']==0 and s['mutual4Single']['disagreement']==109,'non-unique partitions')
    near(proj['used'][1],.00121016553,'first positive eigenvalue')
    near(ref['datasets']['Spirals']['cases']['mutual3']['rayleigh'][1],proj['used'][1],'observed original mode')
    rows=features('Spirals')
    keys=lambda group:sorted(str(rows[i]['id']) for i in group)
    slots=[i for i in proj['groups'][9] if proj['labels'][i]==2]
    for key,group in [('knn3',s['knn3']['groups'][0]),('mutual4',s['mutual4']['groups'][1]),
                      ('mutual3',full['groups'][9]),('mutual3Single',slots)]:
        r=s[key]
        v=u[key]
        check(len(group)==v['count'] and v['keys']==keys(group) and v['groups']==list(map(len,r['groups'])) and
              v['isolates']==len(r['isolates']),'selected component '+key)
        cells=[]
        for j,g in enumerate(r['groups'],1):
            counts=Counter(r['labels'][i] for i in g)
            cells.extend([[f'{j}-{i}',counts[i]] for i in sorted(counts)])
        check(v['cells']==cells and len(v['axes'])==2,'component intersections')
        for j,axis in enumerate(v['axes']):
            near(axis['value'],r['used'][j],'axis shown')
            near(axis['lowest'],r['full'][j],'reference shown')
            check(axis['rank']==r['ranks'][j] and axis['multiplicity']==r['multiplicity'][j],'positions shown')
        for metric in ['ncut','ratio']:
            near(v[metric],r[metric],metric)
        truth=[row['properties']['cl'] for row in rows]
        pairs=lambda side:sum(n*(n-1)//2 for n in Counter(side).values())
        l,rp=pairs(truth),pairs(r['labels'])
        exp=l*rp/(300*299/2)
        near(v['ari'],(pairs(zip(truth,r['labels']))-exp)/((l+rp)/2-exp),'adjusted Rand',.00000051)
    check(u['isolates']['keys']==keys(full['isolates'])==['33','4','43'] and u['isolates']['count']==3,'isolates')
    saved=a['saved']
    check(u['after']==saved['keys']==keys(slots) and len(slots)==31 and
          u['saved']==saved['fields']==['SPComp','SP1','SP2'],'saved columns and linked keys')
    components=[0]*300
    for j,g in enumerate(proj['groups'],1):
        for i in g: components[i]=j
    check(saved['components']==components and list(map(list,zip(saved['v1'],saved['v2'])))==proj['coordinates'],'saved values')
    return dict(settings=tests,linked=[150,41,67,3,31],disagreement=[139,0],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['modes79'],r['native-visit79'])


CASES=[('2/8','8.3.1 8.4.2 8.5.2.1',lesson)]
CHANGES=[
    ('modes79',['Spirals','cases','mutual3Single','used',1],0,lesson),
    ('modes79',['Spirals','cases','mutual3Single','labels',0],0,lesson),
    ('modes79',['Spirals','cases','mutual3','disagreement'],0,lesson),
    ('modes79',['Spirals','cases','mutual4Single','disagreement'],0,lesson),
    ('modes79',['Chicago','cases','mutual4k3Single','coordinates',5,1],3,lesson),
    ('modes79',['Chicago','cases','knn3Single','ncut'],0,lesson),
    ('modes79',['saved','components',3],1,lesson),
    ('native-visit79',['mutual3Single','axes',1,'rank'],2,lesson),
    ('native-visit79',['knn3','ari'],.04,lesson),
    ('native-visit79',['isolates','keys',1],'33',lesson),
    ('native-visit79',['mutual4','cells',0,1],2,lesson),
    ('native-visit79',['after',0],'1',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit79',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book79.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book79.json'),'changed book79 evidence')
