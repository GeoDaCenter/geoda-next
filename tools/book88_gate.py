"""ChicagoSDOH. Validate indicator maps, directional joins and every saved cell."""
from functools import lru_cache
from pathlib import Path
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit88','web-visit88']
IMAGES=['neighbors88','colocation88','indicator88']


@lru_cache(maxsize=1)
def inputs():
    raw=features('ChicagoSDOH')
    ref=read(ROOT/'tests/reference/lisa88-legacy.json')
    check(ref['fixture']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
          (ref['permutations'],ref['seed'],ref['ranges'])==(99999,123456789,6) and
          len(raw)==len(ref['queen'])==791 and sum(map(len,ref['queen']))==5186,
          'Chicago SDOH, Queen adjacency and C++ settings')
    return ref,[f['properties'] for f in raw],[str(f['id']) for f in raw]


def joins(r):
    report=r['native-visit88']
    ref,rows,keys=inputs()
    queen=ref['queen']
    def selection(entry,ids,case):
        check(entry['keys']==sorted(keys[i] for i in ids) and entry['marks']==[sorted(ids),sorted(ids)],
              'Linked map, significance, plots and table: '+case)
    summary={}
    for tag,case,fields,counts,expected in [
            ('Hisp','hisp',['Hisp'],[618,173],[132,103]),
            ('Blk','blk',['Blk'],[504,287],[227,188]),
            ('hispBlk','hispBlk',['Hisp','Blk'],[331,173,287],[12]),
            ('blkHisp','blkHisp',['Blk','Hisp'],[331,287,173],[7]),
            ('co','blkCar',['Blk','CAR'],[254,167,370],[90,57])]:
        legacy=ref['cases'][case]
        separate=case in ('hispBlk','blkHisp')
        data=[[row[name] for name in fields] for row in rows]
        categories=[1 if (x[0] if separate else all(x)) else 2 if any(x) else 0 for x in data]
        focal=[i for i,c in enumerate(categories) if c==1]
        target=2 if separate else 1
        jc=[sum(categories[j]==target for j in queen[i]) if c==1 else 0 for i,c in enumerate(categories)]
        check(jc==legacy['local'] and counts==[categories.count(i) for i in range(len(counts))],
              'Binary indicators and observed joins for '+tag)
        for t,n in enumerate(expected):
            view=report[tag+('01' if t else '')]
            thresholds=[.05,.01,.001,.0001,.00001][t:]
            bins=[sum(p<=cut for cut in thresholds) if p is not None else 0 for p in legacy['p']]
            selected=[i for i,b in enumerate(bins) if b>0]
            check(view['counts']==counts and view['sites']==focal and len(selected)==n and
                  view['cuts']==[bins.count(i) for i in range(len(thresholds)+1)],'Significance bands '+tag)
            selection(view,selected,tag)
        if len(fields)==1:
            saved=report[tag]['save']
            restricted=tag=='Hisp'
            suffix='' if restricted else '_2'
            check(saved['focal']==restricted and saved['keys']==report[tag+'01']['keys'] and
                  sorted(saved['names'])==[name+suffix for name in ['JC','NN','PP_VAL']],'Saved fields and filter')
            complete=[[key,*([jc[i],legacy['p'][i],len(queen[i])] if not restricted or categories[i]==1
                               else [None,None,None])] for i,key in enumerate(keys)]
            names=[name+suffix for name in ['JC','PP_VAL','NN']]
            order=[names.index(name)+1 for name in saved['names']]
            check(saved['rows']==[[row[0],*(row[i] for i in order)] for row in complete],'Saved joins, neighbors and p-values '+tag)
        summary[tag]=expected
    core=keys.index('17031843500')
    neighbors=queen[core]
    outlier=report['outlier']
    check(len(neighbors)==11 and rows[core]['Blk']==1 and all(rows[j]['Hisp']==1 for j in neighbors)
          and outlier['hit']==neighbors and outlier['key']==keys[core] and
          outlier['text']==keys[core]+' · JC 11 / NN 11 · p = 0.00001','Figure 19.4 eleven opposite neighbors')
    selection(outlier,[core],'outlier')
    selection(report['neighbors'],neighbors,'neighbors')
    selection(report['both'],[core,*neighbors],'core and neighbors')
    return dict(cpp=ref['revision'],counts=summary,core=keys[core],neighbors=len(neighbors),savedCells=2*791*3,
                note='The minimum possible probability for 99,999 permutations is 0.00001.')


CASES=[('1/19','19.2 19.2.1 19.2.1.1 19.2.1.2 19.3 19.3.1 19.4 19.4.1',joins)]
CHANGES=[('native-visit88',path,bad,joins) for path,bad in [
    (['Hisp','cuts',0],0),(['Blk01','marks',1,0],999),(['Blk','save','rows',0,2],.01),
    (['Hisp','save','rows',0,1],0),(['Hisp','save','rows',1,3],1),(['Blk','save','names',0],'JC'),
    (['Hisp','save','focal'],False),(['hispBlk','keys',0],'x'),(['blkHisp','sites',1],999),
    (['co','counts',2],0),(['co01','cuts',0],0),(['outlier','hit',0],2),
    (['neighbors','keys',2],'x'),(['both','marks',0,1],42),(['outlier','text'],'p < 0.00001'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit88')


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book88.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book88.json'),'changed book88 evidence')
