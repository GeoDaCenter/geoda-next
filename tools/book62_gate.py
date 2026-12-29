"""Spectral and singular-value decompositions with real ItalyBanks scores."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit62', 'web-visit62', 'factors62']
IMAGES=[k+'62' for k in ['eigenvector', 'reconstruction']]

from statistics import mean,stdev
from math import isclose,sqrt

FIELDS='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split()
def close(x,y):
    return isclose(x,y,abs_tol=1e-10,rel_tol=1e-10)
def vector(a,b):
    return len(a)==len(b) and all(close(x,y) for x,y in zip(a,b))
def dot(x,y):
    return sum(a*b for a,b in zip(x,y))

def pca(r):
    m=r['factors62']
    u=r['native-visit62']
    check(m['values']==10440 and m['products']==15 and m['rows']==261 and m['x']==FIELDS and
          m['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and m['comparisons']>=13504 and
          0<=m['maxError']<1e-12 and u['blocked'] and u['keys']==['8'],'complete bank input')
    check(len(u['demo'])==3 and u['demo'][0]['v']==[1,2],'Figure 2.2')
    eigen=[(3+sqrt(37))/2,(3-sqrt(37))/2]
    for i,d in enumerate(u['demo']):
        a,b=d['v']
        check(vector(d['values'],eigen) and vector(d['product'],[a+3*b,3*a+2*b]) and
              vector(d['product'],d['spectral']),'matrix times vector')
        if i:
            check(vector(d['product'],[a*eigen[i-1],b*eigen[i-1]]) and close(a*a+b*b,1),'eigenpair')
    samples=features('ItalyBanks')
    raw=[[f['properties'][key] for f in samples] for key in FIELDS]
    centered=[[v-center for v in col] for col,center in zip(raw,map(mean,raw))]
    norm=[[v/sd for v in col] for col,sd in zip(centered,map(stdev,raw))]
    check(len(m['fits'])==4,'solvers')
    recorded = r.recorded(62, 'factors62')
    for solver in ('SVD','Eigen'):
        for method,x in [('center',centered),('z',norm)]:
            a=m['fits'][solver+'-'+method]
            ev=a['lambda']
            v=a['vectors']
            # Eigen divides each transformed column by its population RMS,
            # including when the requested transform was only centering.
            divisor = len(samples) - 1
            if solver == 'Eigen' and not recorded:
                divisor = len(samples)
                rms = [sqrt(dot(col, col) / divisor) for col in x]
                x = [[value / scale for value in col] for col, scale in zip(x, rms)]
            cov=[[dot(col,row)/divisor for col in x] for row in x]
            trace=sum(cov[i][i] for i in range(10))
            check(len(ev)==len(v)==10 and all(len(col)==10 for col in v) and
                  close(trace,a['trace']) and close(sum(ev),trace) and ev==sorted(ev,reverse=True),'trace')
            for i,col in enumerate(v):
                check(vector([dot(col,other) for other in v],[int(i==j) for j in range(10)]),'orthonormal')
                check(vector([dot(col,row) for row in cov],[ev[i]*e for e in col]),'covariance eigenpair')
            check(vector(a['residuals'],[sum(ev[j:]) for j in range(1,11)]) and
                  vector(a['variance'],[sum(ev[:j])/trace for j in range(1,11)]) and
                  all(0<=a[k]<1e-10 for k in ['maxResidual','maxMatrix','maxUnit']),'spectral reconstruction')
    a=m['fits']['SVD-z']
    check(a['reaches95']==8 and round(a['lambda'][0],4)==2.9867,'SVD summary')
    for tag,k in [('one',1),('limit',8),('full',10)]:
        w=u[tag]
        check(len(w['terms'])==k,'component count')
        estimate=cross=0
        for j,t in enumerate(w['terms']):
            v=a['vectors'][j]
            ev=a['lambda'][j]
            sigma=sqrt(260*ev)
            score=dot(v,[col[1] for col in norm])
            check(vector(t,[ev,sigma,score/sigma,v[5],v[7],score*v[5],ev*v[5]*v[7]]),'SVD factor')
            estimate+=score*v[5]
            cross+=ev*v[5]*v[7]
        expected=dict(input=norm[5][1],estimate=estimate,share=a['variance'][k-1],
                      restored=estimate*stdev(raw[5])+mean(raw[5]),spectral=cross,cov=dot(norm[5],norm[7])/260)
        check(all(close(w['view'][t],value) for t,value in expected.items()),'retained scores '+tag)
    return dict(eigen=eigen,n=261,identified='8',trace=sum(a['lambda']),retained=a['reaches95'],
        reconstructions={tag:u[tag]['view'] for tag in ['one','limit','full']})

CASES=[('2/2','2.2 2.2.1 2.2.2 2.2.2.1 2.2.2.2 2.3 2.3.2 2.4',pca)]
CHANGES=[
    ('native-visit62',['demo',2,'values',1],1.541,pca),
    ('native-visit62',['blocked'],False,pca),
    ('native-visit62',['one','terms',0,2],0,pca),
    ('native-visit62',['limit','view','share'],.95,pca),
    ('native-visit62',['full','view','restored'],0,pca),
    ('factors62',['fits','Eigen-center','vectors',0,0],2,pca),
    ('factors62',['fits','SVD-z','residuals',0],0,pca),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit62',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book62.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book62.json'),'changed book62 evidence')
