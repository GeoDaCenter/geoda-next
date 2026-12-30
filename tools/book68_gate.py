"""Selected Oaxaca histogram and PCP exercises, with linked rows and GeoDa's sample SD."""
from math import isclose
from pathlib import Path
from statistics import mean, stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from book43_gate import counts,sixths
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit68','web-visit68']
IMAGES=[name+'68' for name in ['distribution','axes','lines']]


def histogram(r):
    view=r['native-visit68']['distribution']
    reference=read(ROOT/'tests/reference/averages-chart.json')
    rows={str(f['id']):f['properties'] for f in features('Oaxaca')}
    elevation=[p['ALTID'] for p in rows.values()]
    check(reference['sha256']==digest(ROOT/'assets/demo/Oaxaca.geojson') and len(rows)==570 and
          view['elevation']==counts(elevation,sixths(elevation),True),'ALTID six classes')
    def bins(keys):
        return [sum(rows[k]['CATMAX20']==i for k in keys) for i in range(1,10)]
    totals=bins(rows)
    # Two lowest categories contain 26 and 73, i.e. 99 together, even though
    # the paragraph beside Fig 7.6 gives 73 for the two combined.
    check(totals==view['bins']==[26,73,123,191,80,42,16,15,4] and len(view['regions'])==2,
          'settlement classes')
    samples=[]
    for i,region in enumerate(view['regions']):
        keys=sorted(reference['panels'][i]['ids'])
        selected=bins(keys)
        n=len(keys)
        check(region['keys']==keys and n==[213,215][i] and region['moving']==bool(i),
              'moving map brush and municipal IDs')
        target=[[s,f'{100*s/n:.2f}%',f'{total*n/570:.2f}'] for total,s in zip(totals,selected)]
        check(target==region['final'] and sum(selected)==n,'selected distribution and expected counts')
        samples.append(selected)
    return dict(bins=totals,combinedLow=sum(totals[:2]),selected=samples)


def pcp(r):
    view=r['native-visit68']['pcp']
    ref=read(ROOT/'tests/reference/pcp68-legacy.json')
    rows=features('Oaxaca')
    check(ref['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and len(rows)==view['valid']==570,
          'Oaxaca source or complete lines')
    names=['peduc_20','pserv_20','pepov_20','pss_20']
    options=view['options']
    check(names==view['initial']==view['retained'] and
          options['afterMove']==names[0] and options['afterClick']==names[2],'PCP controls')
    def values(field):
        return [row['properties'][field] for row in rows]
    color=values(names[2])
    check(options['counts']==counts(color,sixths(color),True),'PCP classification follows label click')
    cpp_max=0
    for standard,axes in [(False,view['original']),(True,options['shown'])]:
        expected=[names[1],names[0],*names[2:]] if standard else names
        check([a['name'] for a in axes]==expected,'PCP axis order')
        for axis in axes:
            name=axis['name']
            v=values(name)
            lo,hi,m,s=min(v),max(v),mean(v),stdev(v)
            actual=axis['values']
            if not standard:
                cpp_max=max(cpp_max,max(abs(x-y) for x,y in zip(ref['axes'][name],actual)))
            expected=[(lo-m)/s,(hi-m)/s,0,1] if standard else [lo,hi,m,s]
            check(len(actual)==4 and all(isclose(x,y,rel_tol=1e-12) for x,y in zip(expected,actual)),
                  'raw/standardized statistics '+name)
            low,high,avg,sd=[format(v,'.3f' if standard else '.2f') for v in expected]
            check(axis['labels']==[f'[{low}, {high}]','mean  '+avg,'s.d.  '+sd],
                  'PCP visible precision '+name)
    check(cpp_max<1e-10,'C++ PCP statistics')
    low=sorted(str(f['id']) for f in sorted(rows,key=lambda f:f['properties']['peduc_20'])[:3])
    high=[str(max(rows,key=lambda f:f['properties']['pepov_20'])['id'])]
    check(low==['20035','20157','20350'] and high==['20450'] and
          view['low']==dict(fields=names[:3],held=True,selected=3,keys=low) and
          view['high']==dict(fields=names[:3],held=True,selected=1,keys=high) and
          view['cube']==dict(fields=names[:3],selected=1,keys=high),'linked PCP and 3D observations')
    return dict(cpp=ref['revision'],maxAxisDifference=cpp_max,low=low,high=high,
                legend=options['counts'])


CASES=[('1/7','7.2 7.2.1 7.2.1.2 7.2.1.3 7.2.1.4',histogram),
       ('1/8','8.5 8.5.1 8.5.1.1 8.5.1.2 8.5.2',pcp)]
CHANGES=[('native-visit68',['distribution',*path],bad,histogram) for path,bad in [
    (['bins',0],0),(['elevation',1],1),(['regions',1,'moving'],False),
    (['regions',1,'keys',0],'x'),(['regions',0,'final',0,1],'25.00%'),(['regions',1,'final',0,2],'0'),
]]+[('native-visit68',['pcp',*path],bad,pcp) for path,bad in [
    (['retained',1],'ALTID'),(['original',0,'values',3],9),(['options','shown',0,'values',1],0),
    (['options','shown',1,'labels',1],'mean  1.00'),(['options','counts',0],99),
    (['options','afterMove'],'pserv_20'),(['options','afterClick'],'peduc_20'),(['low','held'],False),
    (['low','keys',1],'20001'),(['high','keys',0],'20451'),(['cube','keys',0],'20449'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit68',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book68.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book68.json'),'changed book68 evidence')
