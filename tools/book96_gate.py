"""Validate V1 §2.4.2 against Chicago records and independently compiled GeoDa."""
from collections import Counter
from datetime import datetime
from math import isclose
from pathlib import Path
from statistics import mean, stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES=['native-visit96','web-visit96']
IMAGES=['standard96','months96','hours96']


def close(x,y):
    return isclose(x,y,rel_tol=1e-11,abs_tol=1e-10)


def compare(rows,keys,values,label):
    check([pair[0] for pair in rows]==keys and len(values)==len(keys)
          and all(close(pair[1],v) for pair,v in zip(rows,values)),label)


def calculate(r):
    d=r['native-visit96']
    old=read(ROOT/'tests/reference/calculator-statistics.json')
    check(old['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95' and
          old['fixtures']=={name:digest(ROOT/('assets/demo/'+name+'.geojson')) for name in ['ChicagoCCA','Carjackings']},
          'Chicago source data')
    cca=features('ChicagoCCA')
    keys=[str(row['id']) for row in cca]
    order=sorted(range(len(keys)),key=keys.__getitem__)
    if not r.recorded(96,'native-visit96'):
        order=list(range(len(keys)))
    ids=[keys[i] for i in order]
    a=d['income']
    u=a['univariate']
    x=[cca[i]['properties']['INCPERCAP'] for i in order]
    pop=[cca[i]['properties']['TOT_POP'] for i in order]
    compare(u['assign'],ids,x,'Income ID lookup')
    check(u['shuffle']==dict(first=True,second=True,different=True),'Two distinct random permutations')
    for op,fn in [('add',lambda a,b:a+b),('subtract',lambda a,b:a-b),('multiply',lambda a,b:a*b),
                  ('divide',lambda a,b:a/b),('power',lambda a,b:a**2)]:
        compare(a['binary'][op],ids,[fn(v,p) for v,p in zip(x,pop)],'Binary '+op)
    centered=[v-mean(x) for v in x]
    mad=mean(map(abs,centered))
    span=max(x)-min(x)
    for op,values in dict(center=centered,z=[v/stdev(x) for v in centered],mad=[v/mad for v in centered],
                          adjust=[v/span for v in x],range=[(v-min(x))/span for v in x]).items():
        current=u[op]
        compare(current['rows'],ids,values,'Book equation '+op)
        compare(current['rows'],ids,[old['income'][op][i] for i in order],'GeoDa C++ '+op)
        expected=dict(mean=mean(values),sd=stdev(values),mad=mean(abs(v-mean(values)) for v in values))
        check(all(close(current['stats'][k],v) for k,v in expected.items()),'Full column summary '+op)
    check(len(cca)==77 and ids[x.index(max(x))]=='8' and a['keys']==['8'] and a['maximum']==1,
          'Linked highest income')
    compare(a['saved'],keys,old['income']['z'],'Saved Z with original record IDs')

    points=features('Carjackings')
    keys=[str(f['id']) for f in points]
    calendar=d['calendar']
    hours=d['hour']
    times=[datetime.strptime(f['properties']['Date'],'%m/%d/%Y %I:%M:%S %p') for f in points]
    preview=sorted if r.recorded(96,'native-visit96') else list
    for part in ['Year','Month','Day','Hour','Minute','Second']:
        values=[getattr(t,part.lower()) for t in times]
        check(old['calendar'][part]==values,'Original date-time extraction '+part)
        current=hours if part=='Hour' else calendar['periods'][part]
        check(current['groups']==[list(pair) for pair in sorted(Counter(values).items())] and
              current['rows']==[list(pair) for pair in preview(zip(keys,values))[:100]],'All groups and preview IDs '+part)
    check(len(points)==1412 and calendar['november']==207 and
          calendar['keys']==sorted(k for k,t in zip(keys,times) if t.month==11),'Figure 2.25 November')
    check(hours['midnight']==75 and hours['noon']==44 and
          hours['keys']==sorted(k for k,t in zip(keys,times) if t.hour==0) and
          hours['selected']==sorted(k for k,t in zip(keys,times) if t.hour==12),'12 AM vs 12 PM linked IDs')
    check(hours['blank'] and hours['blocked'] and '"ID"' in hours['changed'] and
          '%Y-%m-%d' in hours['formula'] and '"Date"' in hours['formula'],'Stale expression and invalid format')
    compare(hours['saved'],keys,old['calendar']['Hour'],'Saved hour on all Grid pages')
    return dict(standardized=5*77,bivariate=5*77,calendar=6*1412,
                linked=[1,207,75,44],saved=1412+77)


CASES=[('1/2','2.4.2.2 2.4.2.3 2.4.2.4 2.4.2.5 2.5.1',calculate)]
CHANGES=[('native-visit96',path,value,calculate) for path,value in [
    (['income','binary','power',0,1],2),(['income','univariate','shuffle','second'],False),
    (['income','univariate','z','stats','sd'],0.99),(['income','univariate','mad','rows',22,1],-99),
    (['income','univariate','adjust','rows',32,1],44),(['income','keys',0],'7'),
    (['income','saved',7,1],0),(['calendar','periods','Day','groups',0,1],0),
    (['calendar','keys',103],'x'),(['hour','changed'],'Date'),(['hour','formula'],'Date'),
    (['hour','blank'],False),(['hour','blocked'],False),(['hour','selected',23],'x'),
    (['hour','rows',2,0],'x'),(['hour','saved',1411,1],24),
]]


def equal(a,b):
    if isinstance(a,dict):
        return isinstance(b,dict) and a.keys()==b.keys() and all(equal(a[k],b[k]) for k in a)
    if isinstance(a,list):
        return isinstance(b,list) and len(a)==len(b) and all(equal(x,y) for x,y in zip(a,b))
    if isinstance(a,(float,int)) and isinstance(b,(float,int)) and (isinstance(a,float) or isinstance(b,float)):
        return close(a,b)
    return a==b


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit96',equal=equal)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book96.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book96.json'),'changed book96 evidence')
