"""Time-aware EDA and spatial clustering. No displays opened by this replay."""
import sys
from pathlib import Path
from book18_gate import run_gate
from book20_gate import ids
from benchmark import check
from prepare import ROOT,digest
from multi_gate import read
from sustained import save

NAMES=['native-visit21','web-visit21','time20','spatial21','regional21']
IMAGES=['editor21','player21','periods21','lagged21','policy21','spatial21','regional21']

def time(r):
    a,u=r['time20'],r['native-visit21']
    check(a['sha256']==digest(ROOT/'assets/demo/Oaxaca.geojson') and a['rows']==570 and
      a['spaceTimeRows']==1710 and len(a['maxAbsoluteDelta'])==8 and
      max(a['maxAbsoluteDelta'].values())<1e-10,'panel')
    check(u['time']['groups']==[g['name'] for g in a['groups']]==['p_P614NS','p_PJOB','p_PHA','p_CAR']
       and u['time']['labels']==a['labels']==['2000','2010','2020'] and
       u['play']==[dict(index=i,time=a['labels'][i]) for i in [1,2,0]],'time editor')
    check(u['outliers']==sorted(a['selected']) and u['box']==dict(medians=[9.13,4.53,4.51],
        iqr=[6.79,4.27,3.85],upper=[16,13,22],selected=22) and
        [sum(item['counts'][3:]) for item in a['fixed']]==[5,48,84],'time views')
    check(u['scatter']==dict(slopes=[.288,.600],r2=[.1,.249],span=.4) and
        u['treated']==ids(lambda p:p['ALTID']>=1807) and
        u['policy']==dict(means=[[10.45,14.74],[55.5,52.32],[79.51,73.9]],interaction=9.90215,r2=.830374),
        'time lags and intervention')
    return dict(periods=3,rows=1710,groups=4,upper=[16,13,22],treated=190)

def spatial(r):
    a,u=r['spatial21'],r['native-visit21']
    check(a['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and a['rows']==184 and
       a['epsg']==32724 and a['maxRelativeWithinDifference']<1e-10 and
       a['nativeWasmEqualLabels'] and a['saved']==['CLkm','CLSCkm'],'Ceará')
    check(len(a['cases'])==10 and all(a['cases'][k]['cppEqualLabels'] for k in
       ['attributes','only','include','auto','manual','repair']) and
       a['cases']['repair']['components']==[1]*12 and a['moves']==86 and
       round(a['autoWeight'],6)==.890015 and a['appliedWeight']==.89,'Make Spatial')
    check(u['spatial']==dict(passed=True,original=.682038,auto=.247392,weight=.890015,repaired=.285235,
       selected=114,painted=114) and len(set(u['changed']))==a['selected']==114,'linked changes')
    return dict(cases=10,legacy=6,moved=86,changed=114,limitation='Projected-only ratios differ from printed results')

def regional(r):
    a,u=r['regional21'],r['native-visit21']
    check(a['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and a['rows']==184 and
        a['nativeWasmIdentical'] and a['cuts']==76 and a['gwtDirectedRecords']==[344,366] and
        a['saved']=='CLskater' and len(a['cases'])==12,'regionalization')
    check(all(v['treeEdges']==183 and v['cppPartition'] and sum(v['sizes'])==184 for v in a['cases'].values()),
        'tree partitions')
    c=a['cases']['population']
    check((c['requested'],c['k'])==(7,6) and min(c['boundSums'])>=845238 and
        u['regional']==dict(passed=True,skater=.432524,minSize=.266069,population=.223103,treeEdges=183,
            regions=6,selected=43,painted=43) and len(set(u['members']))==a['selected']==43,'SKATER under bound')
    return dict(cuts=76,trees=12,requested=7,achieved=6,population=845238)
CASES=[
    ('1/9','9.2.1 9.2.1.1 9.2.1.2 9.3.1 9.3.1.1 9.3.2 9.3.3 9.4.2.1',time),
    ('2/9','9.2.1 9.3.1 9.4.1.1 9.4.2 9.5.1',spatial),
    ('2/10','10.2.2 10.3.2 10.3.2.1 10.3.2.2 10.4.2',regional)
]
CHANGES=[
    ('time20',['spaceTimeRows'],1709,time),
    ('native-visit21',['policy','interaction'],-9.90215,time),
    ('spatial21',['cases','repair','components',0],2,spatial),
    ('regional21',['cases','population','boundSums',0],845237,regional),
    ('native-visit21',['regional','regions'],7,regional)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit21')

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book21.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book21.json'),'changed book21 evidence')
