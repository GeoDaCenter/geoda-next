"""Vol I §13.4–13.6 and Vol II §11.2–11.3. Independent dense moments and growth decisions."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit34', 'web-visit34', 'moves33', 'inference34']
IMAGES=[k+'34' for k in ['azp-moves', 'maxp-moves', 'analytical']]

from math import erfc, isclose, sqrt
from statistics import mean

def near(a,b):
    check(isclose(a,b,rel_tol=2e-11,abs_tol=1e-25),str((a,b)))

def contacts(feature,rook):
    geo=feature['geometry']
    polys=geo['coordinates']
    if geo['type']=='Polygon':
        polys=[polys]
    units=set()
    for poly in polys:
        for ring in poly:
            points=list(map(tuple,ring))
            if rook:
                units.update(tuple(sorted(e)) for e in zip(points,points[1:]))
            else:
                units.update(points)
    return units

def moran(r):
    data=features('ChicagoCCA')
    raw=[p['properties']['INCPERCAP'] for p in data]
    n=len(raw)
    center=mean(raw)
    d=[x-center for x in raw]
    ss=sum(v*v for v in d)
    k=n*sum(v**4 for v in d)/ss**2
    ref=read(ROOT/'tests/reference/moran23-legacy.json')
    report=r['inference34']
    ui=r['native-visit34']['inference']
    check(ui['passed'] and report['fixture']==ref['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          n==77 and report['maxError']<1e-12,'Chicago dataset')
    check(ui['pairs']==report['queen']['keys'][:2]==[['7','8'],['33','34']],'selected endpoints')
    for key in ['queen','rook']:
        a,b=report[key],ui[key]
        parts=[contacts(f,key=='rook') for f in data]
        binary=[[int(i!=j and not row.isdisjoint(col)) for j,col in enumerate(parts)] for i,row in enumerate(parts)]
        w=[[v/sum(row) for v in row] for row in binary]
        terms=[(i,j) for i in range(n) for j in range(n)]
        s=sum(map(sum,w))
        s1=sum((w[i][j]+w[j][i])**2 for i,j in terms)/2
        s2=sum((sum(row)+sum(col))**2 for row,col in zip(w,zip(*w)))
        value=n*sum(w[i][j]*d[i]*d[j] for i,j in terms)/s/ss
        near(value,ref['cases'][key]['i'])
        e=-1/(n-1)
        c=(n-1)*sum(w[i][j]*(raw[i]-raw[j])**2 for i,j in terms)/(2*s*ss)
        gap=sum(w[i][j]*abs(raw[i]-raw[j]) for i,j in terms)/s
        for name,val in dict(i=value,c=c,meanGap=gap,expected=e,n=n,s0=s,s1=s1,s2=s2,b2=k).items():
            near(a[name],val)
            if name in ('i','c','meanGap','expected'):
                near(b[name],val)
        normal=(n**2*s1-n*s2+3*s**2)/(s**2*(n**2-1))
        random=(n*((n**2-3*n+3)*s1-n*s2+3*s**2)-k*((n**2-n)*s1-2*n*s2+6*s**2))/((n-1)*(n-2)*(n-3)*s**2)
        for label,moment in [('normal',normal),('random',random)]:
            var=moment-e**2
            near(a[label]['variance'],var)
            z=(value-e)/sqrt(var)
            for source in [a,b]:
                near(source[label]['z'],z)
                near(source[label]['twoSided'],erfc(abs(z)/sqrt(2)))
        check(b['smooth']==a['smooth']['n']==n,'smoother')
    check(report['queen']['smooth']==dict(n=77,dips=6,interval=11),'Figure 13.12')
    return ui

def moves(r):
    m,u=r['moves33'],r['native-visit34']['moves']
    ref=read(ROOT/'tests/reference/moves33-legacy.json')
    check(m['fixture']==ref['sha256']==digest(ROOT/'assets/demo/Arizona14.geojson') and m['cppEqualLabels'] and
          m['candidates']==21 and u['passed'] and m['maxError']<1e-12,'Arizona worksheet')
    for k,code in [('azp','greedy'),('maxp','maxp')]:
        near(m[k]['withinSS'],ref['cases'][code]['withinSS'])
        check(abs(m[k]['withinSS']-u[k]['within'])<.000001,'optimizer')
    check(len(u['azp']['examples'])==3 and [v['reason'] for v in m['trials']]==['disconnect','noGain','improve'] and
          u['azp']['keys']==['11','12','3','4','8'] and u['maxp']['keys']==['10','12','4','5'],'trial IDs')
    near(m['within'],u['azp']['initial'])
    for actual,(county,reason,ss) in zip(m['trials'],u['azp']['examples']):
        check(actual['slot']+1==county and reason==actual['reason'],'classification')
        near(actual['within'],ss)
    population={p['properties']['county_id']:p['properties']['PO90'] for p in features('Arizona14')}
    total=0
    stages=[]
    for county in [12,4,10,5]:
        total+=population[county]
        stages.append([county,total,'Below minimum' if total<250000 else 'Meets bounds'])
    check(u['maxp']['growth']==stages and u['maxp']['sums']==m['maxp']['lowerSums'] and
          min(u['maxp']['sums'])>=250000 and stages[2][1]==234253 and total==260807,'growth')
    return dict(trials=m['trials'],population=m['population'],sums=u['maxp']['sums'])

CASES=[
    ('1/13','13.2.1 13.4.1 13.4.2 13.4.3 13.4.3.1 13.4.3.2 13.4.3.3 13.5.2.1 13.6.2.3',moran),
    ('2/11','11.2.1 11.2.1.1 11.3.1 11.3.1.1',moves)
]
CHANGES=[
    ('inference34',['queen','normal','twoSided'],0,moran),
    ('inference34',['rook','s1'],33,moran),
    ('native-visit34',['inference','pairs',0,0],'10',moran),
    ('native-visit34',['moves','maxp','growth',2,1],277334,moves),
    ('moves33',['trials',0,'reason'],'improve',moves)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit34',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book34.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book34.json'),'changed book34 evidence')
