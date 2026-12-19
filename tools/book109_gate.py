"""GeoDa Vol I §2.4.1.3. Confirm the complete observed set before and after
delete/undo, including all 77 community identities, values and column order."""
import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit109','web-visit109','delete109']
IMAGES=['dropmany109','undrop109']
REMOVED=['MEDINC','TOT_POP','community']
NEGATIVE=['empty','wrong count','duplicate','stale field','identifier','single identifier',
          'wrong undo','twice','persisted history','weight key','association key']


def compare(m,u):
    check(m['fixture']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['point']==digest(ROOT/'assets/demo/Carjackings.geojson') and
          m['comparisons']==64064 and m['maxError']==0 and
          m['negative']==NEGATIVE,'source and transactional controls')
    check(m['names']==REMOVED and m['columns']==[232,229,232]
          and m['format']==dict(kind='number',digits=0,style='comma')
          and m['selected']==['35','36','1'],'project state, formats, selection')
    records=features('ChicagoCCA')
    columns=sorted(records[0]['properties'])
    vals=[[r['properties'][key] for key in ['area_num_1','community','MEDINC','TOT_POP']] for r in records]
    check(len(vals)==77 and vals==m['values'] and vals[0]==[35,'DOUGLAS',31856,21325],'all values')
    state=u['before']
    check(state['values']==vals and state['display']=='21,325' and sorted(state['fields'])==columns,
          'all cells and display')
    check(u['confirm']==dict(targets=', '.join(REMOVED),preview='3 selected · 231 cells',
                             protectedKey=True,countBlocked=True),'preflight and protected fields')
    check(sorted(u['reduced']['kept'])==[f for f in columns if f not in REMOVED]
          and u['reduced']['removed']=='Removed in the last variable edit · '+', '.join(REMOVED),
          'remaining columns and undo history')
    check(state==u['after'],'identical restored columns, formats and data')
    check(u['selected']==u['during']==u['retained']==['35'],'linked selection')
    return dict(rows=len(vals),columns=m['columns'],fields=REMOVED,restored=231,linked=u['retained'],
                controls=len(NEGATIVE),comparisons=m['comparisons'])


def report(r):
    return compare(r['delete109'],r['native-visit109'])


CASES=[('1/2','2.4.1 2.4.1.1 2.4.1.3',report)]
CHANGES=[
    ('delete109',['columns',1],232,report),
    ('delete109',['negative',1],'duplicate',report),
    ('delete109',['selected',0],'36',report),
    ('delete109',['values',76,2],-1,report),
    ('delete109',['format','digits'],2,report),
    ('native-visit109',['before','fields',0],'community',report),
    ('native-visit109',['confirm','protectedKey'],False,report),
    ('native-visit109',['confirm','countBlocked'],False,report),
    ('native-visit109',['reduced','kept',6],'TOT_POP',report),
    ('native-visit109',['reduced','removed'],'community',report),
    ('native-visit109',['after','values',76,2],-1,report),
    ('native-visit109',['after','display'],'21325',report),
    ('native-visit109',['during',0],'36',report)
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit109',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book109.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book109.json'),'changed book109 evidence')
