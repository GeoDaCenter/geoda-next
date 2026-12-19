"""Oaxaca §14.3–4. Verify axes, saved columns, OLS and linked records independently."""
from functools import lru_cache
from math import exp, fsum, isclose, lgamma, pi, sqrt
from pathlib import Path
from statistics import mean, stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit100','web-visit100']
IMAGES=['orientation100','space-time100','joint100']


def close(a,b):
    return isclose(a,b,rel_tol=2e-11,abs_tol=2e-11)


def equal(a,b):
    if isinstance(a,dict):return isinstance(b,dict) and a.keys()==b.keys() and all(equal(a[k],b[k]) for k in a)
    if isinstance(a,list):return isinstance(b,list) and len(a)==len(b) and all(equal(x,y) for x,y in zip(a,b))
    if isinstance(a,float) and isinstance(b,(float,int)):return close(a,b)
    return a==b


def pvalue(t,df):
    # Integrate Student's density independently of GeoDa's incomplete beta.
    h=abs(t)/2048
    c=exp(lgamma((df+1)/2)-lgamma(df/2))/sqrt(df*pi)
    s=fsum((1 if i in (0,2048) else 2 if i%2==0 else 4)*
           (1+(i*h)**2/df)**(-(df+1)/2) for i in range(2049))
    return 1-2*c*h*s/3


def ols(outcome,*predictors):
    # Center first to solve a 1x1 or 2x2 system. Include an intercept.
    n=len(outcome)
    means=list(map(mean,predictors))
    cols=[[v-m for v in x] for x,m in zip(predictors,means)]
    def dot(a,b):return fsum(x*y for x,y in zip(a,b))
    xx=dot(cols[0],cols[0])
    inv=[[1/xx]]
    if len(cols)==2:
        xy,yy=dot(*cols),dot(cols[1],cols[1])
        det=xx*yy-xy*xy
        inv=[[yy/det,-xy/det],[-xy/det,xx/det]]
    rhs=[dot(col,outcome) for col in cols]
    slopes=[dot(row,rhs) for row in inv]
    intercept=mean(outcome)-dot(means,slopes)
    fitted=[intercept+dot(row,slopes) for row in zip(*predictors)]
    residuals=[observed-fit for observed,fit in zip(outcome,fitted)]
    df=n-1-len(slopes)
    ss=dot(residuals,residuals)
    r2=1-ss/(stdev(outcome)**2*(n-1))
    diagonal=[1/n+dot(means,[dot(means,row) for row in inv])]+[row[i] for i,row in enumerate(inv)]
    coef=[]
    for beta,variance in zip([intercept]+slopes,diagonal):
        se=sqrt(variance*ss/df)
        coef.append((beta,se,pvalue(beta/se,df)))
    return dict(coef=coef,df=df,r2=r2,adjusted=1-(1-r2)*(n-1)/df,first=[fitted[0],residuals[0]])


@lru_cache(maxsize=1)
def reference():
    source=features('Oaxaca')
    legacy=read(ROOT/'tests/reference/moran24-legacy.json')
    check(legacy['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and legacy['seed']==123456789 and
          legacy['permutations']==999 and len(source)==570,'Pinned Oaxaca and C++ source')
    keys=[str(f['id']) for f in source]
    now,past=([f['properties'][field] for f in source] for field in ('p_PHA20','p_PHA10'))
    def z(column):
        center,sd=mean(column),stdev(column)
        return [(v-center)/sd for v in column]
    cpp=legacy['cases']['bivariate']
    # Recover W z(now) by linearity from independent C++ runs, using the
    # same Queen graph on complete pairs for the difference and the lag.
    diff=[x-y for x,y in zip(now,past)]
    a,b,c=map(stdev,[now,past,diff])
    lag=[(c*d+b*y)/a for d,y in zip(legacy['cases']['differential']['lag'],cpp['lag'])]
    columns=dict(Z2020=z(now),Z2010=z(past),W2020=lag,W2010=cpp['lag'])
    check(all(close(x,y) for x,y in zip(columns['Z2020'],cpp['z'])),'GeoDa C++ standardization')
    specs=dict(serial=['Z2020','Z2010'],neighbors=['W2020','W2010'],space_time=['Z2020','W2010'],
               moran=['W2010','Z2020'],joint=['Z2020','Z2010','W2010'])
    fits={kind:ols(*(columns[f] for f in fields)) for kind,fields in specs.items()}
    check([tuple(round(v,3) for v in [fit['coef'][1][0],fit['r2'],fit['coef'][1][2]])
           for fit in list(fits.values())[:3]]==[(.157,.025,0),(.073,.004,.132),(-.028,0,.718)],'Figures 14.7–9')
    check(round(cpp['i'],3)==-.008 and cpp['p']==.363 and round(fits['joint']['adjusted'],2)==.03 and
          round(fits['joint']['coef'][2][2],2)==.04,'Figures 14.6, 14.10')
    return keys,columns,specs,fits,cpp


def space_time(r):
    keys,columns,specs,expected,cpp=reference()
    d=r['native-visit100']
    moran=d['moran']
    check(d['time']==dict(groups=['p_PHA'],labels=['2000','2010','2020']) and moran['fields']==['p_PHA20','p_PHA10']
          and close(moran['i'],cpp['i']) and moran['p']==cpp['p'] and moran['selected']==173 and
          moran['slopes']==[.1572,.0733,-.0279],'Time Editor and Bivariate Moran')
    check(d['saved']==dict(existing=True,duplicate=True,names=list(columns)) and len(d['table'])==570,
          'Duplicate and existing field protection')
    for row,key,values in zip(d['table'],keys,zip(*columns.values())):
        check(row[0]==key and len(row)==5 and all(close(x,y) for x,y in zip(row[1:],values)), 'Saved fields '+key)
    labels=dict(zip(columns,['z(p_PHA20)','z(p_PHA10)','W·z(p_PHA20)','W·z(p_PHA10)']))
    linked=[]
    for kind,(y,*x) in specs.items():
        result=d['fits'][kind]
        fit=expected[kind]
        check(result['y']==y and result['x']==x and result['formula']==y+' ~ 1 + '+' + '.join(x)
              and [row[0] for row in result['coefficients']]==['CONSTANT',*x],'Active regression '+kind)
        for row,values in zip(result['coefficients'],fit['coef']):
            check(len(row)==4 and all(close(x,y) for x,y in zip(row[1:],values)),'OLS estimate, SE and p '+kind)
        check(result['df']==fit['df'] and all(close(result[k],fit[k]) for k in ['r2','adjusted']),'Model fit '+kind)
        if kind=='joint':
            check(result['before']==173 and d['keys']==[result['selected'][0]]==[keys[0]] and
                  all(close(x,y) for x,y in zip(result['selected'][1:],fit['first'])),'Residual row selection')
            continue
        view=d['orientation'][kind]
        positive=sorted(k for k,xv,yv in zip(keys,columns[x[0]],columns[y]) if xv>0 and yv>0)
        check(view['keys']==positive and view['n']==len(positive) and view['x']==labels[x[0]] and
              view['y']==labels[y] and close(view['slope'],fit['coef'][1][0]) and
              view['p']==(cpp['p'] if kind=='moran' else None),'Scatter directions and shared IDs '+kind)
        linked.append(len(positive))
    check(linked==[202,171,173,173],'Positive quadrant counts')
    return dict(cells=570*4,linked=linked,models=len(expected),permutationP=cpp['p'],
                spaceTime=round(expected['space_time']['coef'][1][0],6),
                jointP=round(expected['joint']['coef'][2][2],6))


CASES=[('1/14','14.3 14.3.1 14.3.1.1 14.4 14.4.1 14.4.2 14.4.3 14.4.4',space_time)]
CHANGES=[('native-visit100',path,bad,space_time) for path,bad in [
    (['saved','existing'],False),(['saved','duplicate'],False),(['table',569,2],1),(['table',320,3],1),
    (['moran','p'],.718),(['orientation','moran','x'],'W·z(p_PHA10)'),
    (['orientation','space_time','slope'],-.008),(['orientation','serial','keys',20],'x'),
    (['orientation','neighbors','n'],172),(['fits','space_time','formula'],'W2020 ~ 1 + W2010'),
    (['fits','serial','coefficients',1,2],0),(['fits','joint','coefficients',2,3],.718),
    (['fits','moran','r2'],.03),(['fits','joint','adjusted'],.04),(['fits','joint','selected',2],0),
    (['keys',0],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit100',equal=equal)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book100.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book100.json'),'changed book100 evidence')
