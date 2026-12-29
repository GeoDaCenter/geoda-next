"""I §2.4.2 Result, §2.4.2.2 ASSIGN. Do not change the source.
Test 2010_POP over TOT_POP for all Chicago community areas, then undo."""
import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit121','web-visit121','replace121']
IMAGES=['review121','recover121']
NEGATIVE=['implicit collision','SQL text target','confirmation','ID','text target',
          'missing target','incomplete','bad key','duplicate','text value','non-numeric before',
          'stale','undo other','fractional','session undo','weights']


def compare(m,u):
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['comparisons']==64372 and m['maxError']==0 and m['negative']==NEGATIVE,
          'source and keyed transaction controls')
    records=[f['properties'] for f in features('ChicagoCCA')]
    keys=[str(int(p['area_num_1'])) for p in records]
    old=[p['TOT_POP'] for p in records]
    new=[p['2010_POP'] for p in records]
    check(m['oldValues']==old and m['newValues']==new and
          m['changed']==sum(a!=b for a,b in zip(old,new))==77 and m['cleared']==m['missing']==1,
          'population and missing value controls')
    controls=u['controls']
    check(controls['protectedKey'] and controls['wrongCase'] and controls['confirmed']=='TOT_POP'
          and controls['counts']==[77,0,0,0],'review controls')
    check(sorted(controls['preview'])==sorted([k,a,b] for k,a,b in zip(keys,old,new)),
          'old and new values in every preview row')
    check(controls['before']==[[k,a] for k,a in zip(keys,old)] and
          u['assigned']['changed']==[[k,a] for k,a in zip(keys,new)],'committed values')
    check(u['assigned']['undo']=='Undo last assignment to TOT_POP' and
          u['after']['restored']==controls['before'] and u['after']['cleared'],'one-step undo')
    check(m['selected']==u['selected']==u['during']==u['retained']==['35'],'selection retained')
    check(sum(old)==2708500 and sum(new)==2695598,'totals')
    return dict(rows=len(keys),selected=u['retained'],douglas=[old[0],new[0],old[0]],
                totals=[sum(old),sum(new),sum(old)],comparisons=m['comparisons'],controls=len(NEGATIVE))


def report(r):
    return compare(r['replace121'],r['native-visit121'])


CASES=[('1/2','2.4.2 2.4.2.2',report)]
CHANGES=[
    ('replace121',['oldValues',0],0,report),
    ('replace121',['newValues',76],0,report),
    ('replace121',['negative',11],'out of range',report),
    ('replace121',['missing'],0,report),
    ('native-visit121',['controls','protectedKey'],False,report),
    ('native-visit121',['controls','wrongCase'],False,report),
    ('native-visit121',['controls','counts',0],1,report),
    ('native-visit121',['controls','preview',0,1],0,report),
    ('native-visit121',['controls','preview',76,2],0,report),
    ('native-visit121',['assigned','changed',0,1],21325,report),
    ('native-visit121',['assigned','undo'],'',report),
    ('native-visit121',['after','restored',0,1],18238,report),
    ('native-visit121',['after','cleared'],False,report),
    ('native-visit121',['during',0],'36',report)
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit121',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book121.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book121.json'),'changed book121 evidence')
