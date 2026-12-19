"""Uncertainty in rates, linked graphical options and embedding weights."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit30', 'web-visit30', 'rates19', 'multivariate20', 'embedding32']
IMAGES=[k+'30' for k in ['rate32', 'risk32', 'eb32', 'boxOptions32', 'bubble32', 'cube32', 'pcp32', 'conditional32', 'mds-weights']]

from statistics import mean, stdev, median
from math import isclose

def rates(r):
    a,u=r['rates19'],r['native-visit30']['rates']
    rows=[f['properties'] for f in features('Ceara')]
    check(len(rows)==184 and a['cppChecks']==1472 and a['cppMaxAbsError']<1e-10,'rates')
    for k,x,y,i in [('rate','gdp','pop',151),('risk','gdp','pop',151),
                    ('small','acu_zik_3q','pop_zikv',68),('large','acu_zik_3q','pop_zikv',58)]:
        t=u.get(k,u['eb'].get(k))
        total=sum(f[y] for f in rows)
        mu=sum(f[x] for f in rows)/total
        var=sum(f[y]*(f[x]/f[y]-mu)**2 for f in rows)/total-mu*len(rows)/total
        events,base=rows[i][x],rows[i][y]
        posterior=(events+mu*mu/var)/(base+mu/var)
        estimate={'rate':events/base,'risk':events/(mu*base)}.get(k,posterior)
        expected=dict(events=events,base=base,raw=events/base,mu=mu,expected=mu*base,variance=var,
                      posterior=posterior,estimate=estimate)
        if k in ['small','large']:
            expected['weight']=var/(var+mu/base)
        check(all(isclose(t[key],val,rel_tol=1e-11,abs_tol=1e-17) for key,val in expected.items()),k)
    check(u['rate']['keys']==u['risk']['keys']==['2311504'] and u['eb']['keys']==['2304400'],'places')
    return dict(relativeRisk=u['risk']['estimate'],smallRate=u['eb']['small']['estimate']*1e5)

def box(r):
    z=r['native-visit30']['plots']['boxOptions32']
    rows=features('Oaxaca')
    x=lambda f:f['properties']['c_ptot12']
    vals=sorted(map(x,rows))
    q1,q3=median(vals[:285]),median(vals[285:])
    expected=sorted(str(f['id']) for f in rows if x(f)>q3+3*(q3-q1))
    check(z['mean']==format(mean(vals),'.4f') and z['keys']==expected and z['selected']==len(expected)==5,'box')
    return z

def plots(r):
    a,u=r['multivariate20'],r['native-visit30']['plots']
    rows=features('Oaxaca')
    keys=lambda fn:sorted(str(f['id']) for f in rows if fn(f['properties']))
    v=[f['properties']['pepov_20'] for f in rows]
    cut=mean(v)+2*stdev(v)
    for name,n,fn in [('bubble32',121,lambda f:f['Region']==8),
        ('pcp32',21,lambda f:f['pepov_20']>cut),
        ('conditional32',202,lambda f:f['pch12']==1 and 1000<=f['ALTID']<2000)]:
        check(u[name]['keys']==keys(fn) and u[name]['selected']==n==len(u[name]['keys']),name)
    pairs=[' ↔ '.join(str(rows[i]['id']) for i in t['slots']) for t in a['nearest']]
    z=u['cube32']
    check(z['pairs']==pairs and z['center']==3 and z['selected']==len(set(z['keys']))==9 and
          u['conditional32']['custom']==[77,56,109,202,33,93] and a['cppRadii']==570,'nearest neighbors')
    return dict(linked=[121,9,21,202],nearest=pairs)

def weights(r):
    a,u=r['embedding32'],r['native-visit30']['embedding']
    check(a['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and a['k']==6 and a['n']==261 and
          a['comparisons']>=21645 and a['maxError']<1e-12,'MDS')
    for model,count in [('smacof',109),('classic3',109),('first',38),('tsne',129)]:
        for name,n in [('knn',1566),('intersection',count)]:
            c=a['cases'][model+'_'+name]
            check(c['links']==n==sum(i*v for i,v in enumerate(c['counts'])) and sum(c['counts'])==261 and
                  c['islands']==c['counts'][0],model)
    check(u['matrices']==[dict(name='MDS K6',links=1566,islands=0),
          dict(name='MDS K6 intersection',links=109,islands=173)] and
          u['histogram']==dict(common=[[173,0],[67,0],[21,21]],full=[[261,21]]) and
          u['keys']==a['keys'] and len(set(u['keys']))==21,'weights')
    return dict(rows=261,links=[1566,109],selected=21)

CASES=[
    ('1/6','6.2.2 6.3.1 6.3.2 6.4.1 6.4.2 6.4.2.2 6.4.3.1',rates),
    ('1/7','7.2.2.1 7.2.2.3',box),
    ('1/8','8.2.1 8.3.1.2 8.3.1.3 8.3.2.2 8.3.2.3 8.3.2.4 8.4.1.1 8.4.2 8.5.1.1 8.5.1.2 8.5.2',plots),
    ('2/3','3.5.2 3.5.2.1 3.5.2.2 3.5.3',weights)
]
CHANGES=[
    ('native-visit30',['rates','eb','small','weight'],1,rates),
    ('native-visit30',['rates','risk','estimate'],40,rates),
    ('native-visit30',['plots','boxOptions32','mean'],'3.993',box),
    ('native-visit30',['plots','bubble32','keys',0],'other',plots),
    ('native-visit30',['plots','cube32','center'],9,plots),
    ('native-visit30',['embedding','histogram','common',2,1],0,weights),
    ('embedding32',['cases','tsne_intersection','links'],1566,weights)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit30',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book30.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book30.json'),'changed book30 evidence')
