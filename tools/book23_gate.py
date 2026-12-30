"""Integrated textbook checks for global Moran, nonparametric plots and medoids."""
from pathlib import Path
import sys
from book18_gate import run_gate
from book20_gate import same
from benchmark import check
from prepare import ROOT,digest
from multi_gate import read
from sustained import save

NAMES=['native-visit23','web-visit23','moran23','moran24','pairs23','sampling23']
IMAGES=['moran-random23','moran-regimes23','differential23','ebrate23','serial23','correlogram23','loess23','sampling23']

def moran(r):
    a,u=r['moran23'],r['native-visit23']['moran']
    b=a['book']
    check(a['fixture']==digest(ROOT/a['source']) and a['rows']==77 and a['hostChecks']>=7813 and
        a['legacyChecks']>=1514 and a['maxDelta']<1e-12,'Chicago')
    d=u['distribution']
    check(d['n']==77 and d['fields']==['INCPERCAP'] and
        d['random']=={k:v for k,v in b['queen'].items() if k!='i'} and
        d['i']==b['queen']['i'] and round(d['i'],6)==.601129 and d['random']['p']==.001 and
        round(d['random']['z'],6)==8.822277 and d['random']['seed']==123456789 and
        d['random']['permutations']==999,'inference')
    check(u['save']==['MORAN_STD','MORAN_LAG'] and len(set(u['high']))==19 and
        a['quadrants']==[19,43,11,4] and len(set(u['brush']))==18 and
        sorted(u['brush'])==sorted(b['scatter']['keys']),'Moran selection')
    check([round(u[k][f],4) for k in ['dynamic','static'] for f in ['selected','other']]==
        [.0352,.7503,.1867,.6120] and round(b['knn']['i'],6)==.472417,'regimes')
    return dict(rows=77,legacy=a['legacyChecks'],statistic=d['i'],selected=18,seed=d['random']['seed'])

def extended(r):
    a,u=r['moran24'],r['native-visit23']['extended']
    check(a['source']=='assets/demo/Oaxaca.geojson' and a['n']==570 and a['comparisons']>=41062 and
        a['maxError']<1e-10 and a['permutations']==999,'Oaxaca')
    for kind,test,i,p,n in [('differential','differential',.278891,.001,148),
      ('ebrate','eb',.268021,.001,156),('serial','bivariate',-.008251,.363,173)]:
        item=u[kind]
        check(len(set(item['keys']))==item['selected']==n and round(item['i'],6)==i and p==item['p']
            and all(item[k]==a['book'][test][k] for k in ['i','z','p']),kind)
    check(u['serial']['slopes']==[round(a['book'][k]['slope'],4) for k in
        ['serial','neighbors','space_time']]==[.1572,.0733,-.0279] and
        round(a['book']['joint']['adjusted'],5)==.02875 and round(a['book']['joint']['p'][2],6)==.036898,
        'space-time regression')
    return dict(rows=570,comparisons=a['comparisons'],maxError=a['maxError'],selected=[148,156,173])

def pairs(r):
    a,u=r['pairs23'],r['native-visit23']['pairs']
    check(a['sha256']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
        a['maxHostDelta']<1e-10 and a['maxLegacyDelta']<1e-10 and a['sample']==2000 and
        a['comparisons']>=96000 and len(a['curves'])==7,'pair references')
    curves=read(ROOT/'tests/reference/distance-plots.json')['curves']
    c,s=a['correlograms'],u['scatter']
    for k,ref in [('full','all'),('cut','limit'),('fine','fine')]:
        item=c[ref]
        check(u['corr'][k]==dict(first=round(item['first'],6),last=item['last'],count=item['count'],
           range=round(item['range']['estimate'],6)),k)
    check(c['all']['count']==33930 and c['half']['count']==24320 and c['all']['last']==104 and
          c['fine']['count']==6579 and c['fine']['range']['lower']==50000 and
          [round(c[k]['first'],3) for k in ['all','limit','fine']]==[.081,.506,.503] and
          u['ids']==c['fine']['slots'][1] and len(set(u['ids']))==a['linked']==228,'distance range')
    for view,k in [('gaussian','default'),('linear','linear'),('robust','robust'),('both','both')]:
        check(s[view]==[round(y,6) for x,y in curves[k]['grid']],view)
    check(s['first']==69 and len(set(u['selected']))==s['selected']==92 and s['painted']==3430 and
        u['selected']==read(ROOT/'tests/reference/distance-plots.json')['moved'],'both endpoints')
    return dict(comparisons=a['comparisons'],maxError=a['maxLegacyDelta'],pairs=6579,loessPoints=140,
          range=c['fine']['range'],linked=[228,69,92],limitations=a['discrepancies'])

def sampling(r):
    a,u=r['sampling23'],r['native-visit23']
    check(a['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
       a['rows']==791 and a['nativeWasmIdentical'] and len(a['cases'])==a['cppMedoidSets']==8 and
       all(abs(v['cppSearchScore']-v['searchScore'])<1e-8 and sum(v['sizes'])==791 for v in a['cases'].values()),'sampling')
    for k,n,cost in [('clara',149,584.58083),('clarans',131,576.492204)]:
        v=a['cases'][k]
        check(u['sampling'][k]==dict(medoids=v['medoids'],cost=cost,selected=n) and
              len(set(v['medoids']))==8 and v['sizes'][0]==n and abs(v['cost']-cost)<.00000051,k)
    check(len(set(u['keys']))==a['selected']==u['sampling']['painted']==131,'linked medoids')
    return dict(rows=791,cppMedoids=8,linked=131,limitations=a['boundary'])

CASES=[
    ('1/13','13.2.2 13.5.1 13.5.2.2 13.5.3.1 13.5.4 13.5.4.1 13.6.1 13.6.2 13.6.2.1 13.6.2.2 13.6.3 13.6.3.1',moran),
    ('1/14','14.2.1 14.2.1.1 14.2.2 14.2.2.1 14.3.1 14.3.1.1 14.4.1 14.4.2 14.4.3 14.4.4',extended),
    ('1/15','15.3.1 15.3.1.1 15.3.2 15.3.2.1 15.3.2.2 15.4.1 15.4.2 15.4.3 15.4.3.1',pairs),
    ('2/7','7.3.2.1 7.3.2.2 7.3.2.3 7.3.3 7.3.4.1 7.3.4.2',sampling)
]
CHANGES=[
    ('moran23',['book','queen','seed'],1,moran),
    ('native-visit23',['moran','dynamic','selected'],.186746,moran),
    ('native-visit23',['extended','serial','p'],.001,extended),
    ('moran24',['book','joint','p',2],.067,extended),
    ('pairs23',['correlograms','fine','range','lower'],45000,pairs),
    ('native-visit23',['pairs','scatter','linear',0],.5,pairs),
    ('native-visit23',['pairs','selected',0],'wrong',pairs),
    ('sampling23',['cases','clarans','searchScore'],576.492204,sampling)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit23',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book23.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book23.json'),'changed book23 evidence')
