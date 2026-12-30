"""Compare simulated spatial autocorrelation, Chicago income and ItalyBank MDS."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit39', 'web-visit39', 'viz36', 'shuffle39', 'grid39']
IMAGES=[k+'39' for k in ['basemap-settings', 'mds-region', 'mds-pair', 'mds-pcp', 'mds-rotate', 'compare-shuffle', 'grid-shuffle']]

from spatial_grid import grid
from book34_gate import contacts
from statistics import mean
from math import isclose

def base(r):
    u=r['native-visit39']['base']
    keys=sorted(str(f['properties']['code7']) for f in features('Ceara') if f['properties']['housing']>=.89899999)
    check(u['passed'] and u['keys']==keys and u['counts']==[9,36,66,67,6] and
          u['source']=='Natural Earth' and u['city']=='Fortaleza' and
          u['opacity']==[.31,.6,1] and u['transparency']==[.69,.4],'base map')
    return u

def quantiles(values,k):
    # Percentile from midpoints of ranked observations, with the middle
    # cut assigned to the upper class as in GeoDa's map classification.
    vals=sorted(values)
    cuts=[]
    for j in range(1,k):
        pos=len(vals)*j/k-.5
        v=int(pos)
        cuts.append(vals[v]+(pos-v)*(vals[v+1]-vals[v]))
    return [sum(c<x or (c==x and i<k//2) for i,c in enumerate(cuts)) for x in values]

def classes(numeric,shown,x,y,keys,k):
    a,b=quantiles(x,k),quantiles(y,k)
    codes=[i*k+j for i,j in zip(a,b)]
    counts=[codes.count(i) for i in range(k*k)]
    pick=counts.index(max(counts))
    chosen=sorted(key for key,code in zip(keys,codes) if code==pick)
    check(numeric['data']==shown['data']==[a,b] and numeric['counts']==shown['counts']==counts,'classes')
    check(shown['same']==sum(i==j for i,j in zip(a,b)) and shown['pick']==pick and
          shown['keys']==chosen and shown['n']==len(chosen),'linked classes')

def spatial(r):
    a,b,u=r['shuffle39'],r['grid39'],r['native-visit39']['shuffle']
    check(u['passed'] and a['maxError']<1e-11 and b['maxError']<1e-11 and
          a['comparisons']>=485 and b['comparisons']>=638,'Native Rust and Wasm')
    data=features('ChicagoCCA')
    keys=[str(int(f['properties']['area_num_1'])) for f in data]
    income=[f['properties']['INCPERCAP'] for f in data]
    values=u['values']
    check(values==a['values'] and sorted(values)==sorted(income) and
          values[:5]==[19842,59666,21920,35294,25944],'assignment')
    classes(a['compare'],u['compare'],income,values,keys,8)
    def graph(data,rook):
        parts=[contacts(f,rook) for f in data]
        return [[j for j,s in enumerate(parts) if i!=j and not p.isdisjoint(s)] for i,p in enumerate(parts)]
    def score(x,rows):
        center=mean(x)
        z=[v-center for v in x]
        return sum(z[i]*mean(z[j] for j in row) for i,row in enumerate(rows))/sum(v*v for v in z)
    chicago=graph(data,False)
    check(isclose(score(income,chicago),a['observed'],rel_tol=1e-12) and
          isclose(score(values,chicago),a['random'],rel_tol=1e-12),'observed vs shuffled')
    demo=features('SpatialGrid')
    check(len(demo)==100 and demo==grid()['features'],'simulation fixture')
    rook=graph(demo,True)
    columns={name:[f['properties'][name] for f in demo] for name in ['IID','POSITIVE','NEGATIVE']}
    for field,rho in [('IID',0),('POSITIVE',.9),('NEGATIVE',-.9)]:
        x=columns[field]
        check(all(abs(x[i]-rho*mean(x[j] for j in row)-columns['IID'][i])<1e-11
                  for i,row in enumerate(rook)),'spatial autoregression')
        value=score(x,rook)
        for output in [b,u]:
            check(abs(value-output['scores'][field])<1e-12,'grid Moran')
    classes(b['grid'],u['grid'],columns['POSITIVE'],columns['NEGATIVE'],[f['id'] for f in demo],6)
    return dict(Chicago=[a['observed'],a['random']],same=u['compare']['same'],
                selected=u['compare']['keys'],illustrative=u['scores'])

def banks(r):
    a,u=r['viz36'],r['native-visit39']['viz']
    check(u['passed'] and a['rows']==261 and a['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          a['comparisons']>=2356 and a['maxError']<1e-12 and abs(a['stress3']-.295)<.0005 and
          abs(a['rank3']-.866)<.0005,'MDS 3D')
    members=sorted(f['id'] for f in features('ItalyBanks') if f['properties']['REGCODE']==4)
    check(u['region']['keys']==sorted(a['trentino'])==members and len(members)==63,'region 4')
    check(u['pcp']['keys']==u['pair']['keys']==sorted(a['pair']['keys'])==['250','268'] and
          len(u['pcp']['fields'])==10 and sum(x<.1 for x in a['differences'])==5,'PCP')
    check(u['rotate']['keys']==sorted(a['four']['keys'])==['266','41','422','8'] and
          max(u['rotate']['distance'])<.314 and max(u['rotate']['current'])>6.13,'projection')
    for view,source in [('pair','pair'),('rotate','four')]:
        for metric,key in [('distance','d'),('full','full')]:
            check(same(u[view][metric],[p[key] for p in a[source]['nearest']]),'neighbors')
    return dict(region=len(members),pair=u['pair'],rotate=u['rotate'],boundary=a['boundary'])

CASES=[
    ('1/4','4.5.3 4.5.3.1',base),
    ('1/13','13.2.3 13.3.1 13.3.2',spatial),
    ('2/3','3.4.1 3.4.2 3.4.3',banks),
]
CHANGES=[
    ('native-visit39',['base','opacity',0],.69,base),
    ('native-visit39',['shuffle','scores','NEGATIVE'],.79,spatial),
    ('shuffle39',['values',1],0,spatial),
    ('grid39',['grid','counts',0],6,spatial),
    ('viz36',['stress3'],.32,banks),
    ('native-visit39',['viz','rotate','current',2],.3,banks),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit39',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book39.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book39.json'),'changed book39 evidence')
