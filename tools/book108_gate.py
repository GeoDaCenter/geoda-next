"""Ceará topology, §10.2.4 and Figures 10.20–22, using original polygon weights."""
from collections import Counter
from pathlib import Path
from statistics import median
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save


NAMES=['native-visit108','web-visit108']
IMAGES=['linked-histograms108','sparse108']


def topology(r):
    d=r['native-visit108']
    src=features('Ceara')
    keys=[str(f['id']) for f in src]
    cpp=read(ROOT/'tests/reference/histogram-topology.json')
    check(cpp['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and cpp['precision']==1e-8 and
          cpp['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95' and len(keys)==184 and
          all(key==str(f['properties']['code7']) for key,f in zip(keys,src)), 'Original Ceará topology')
    rook,queen=([len(row) for row in cpp[name]] for name in ['rook','queen'])
    check(sum(rook)==936 and sum(queen)==1000 and
          all(set(r)<=set(q) for r,q in zip(cpp['rook'],cpp['queen'])),'Queen includes Rook')
    def bins(values,slots=()):
        counts=Counter(values)
        marked=Counter(values[i] for i in slots)
        return [[k,counts[k],marked[k]] for k in range(min(counts),max(counts)+1)]
    for name,tolerance in [('zero',0),('suggested',cpp['precision']),('exact',0)]:
        check(d['start'][name]==dict(active='ceara_q',preview='false' if name=='zero' else 'true',
              tolerance=tolerance,bins=bins(queen)), 'Precision preview keeps the active matrix '+name)
    for stats,v,m in zip(d['start']['stats'],[rook,queen],[5.09,5.43]):
        n=len(v)
        check(stats[:3]==[n,min(v),max(v)] and round(stats[3],2)==m and abs(stats[3]-sum(v)/n)<1e-12 and
              stats[4]==median(v) and abs(stats[5]-100*sum(v)/(n*n))<1e-12 and stats[6]==[5],
              'Display Statistics and mode')
    def selected(name,fn,n):
        view=d[name]
        slots=[i for i,(a,b) in enumerate(zip(rook,queen)) if fn(a,b)]
        expected=sorted(keys[i] for i in slots)
        counts=Counter(f'{rook[i]} / {queen[i]}' for i in slots)
        check(len(expected)==n and expected==view['keys'] and view['active']=='ceara_q' and
              view['pairs']==dict(counts) and view['rook']==bins(rook,slots) and view['queen']==bins(queen,slots),
              'Source IDs and both marginal distributions '+name)
    selected('six',lambda a,b:b==6,36)
    selected('pair',lambda a,b:(a,b)==(4,6),2)
    selected('different',lambda a,b:a!=b,57)
    selected('sparse',lambda a,b:a<=1,1)
    selected('largest',lambda a,b:b==13,2)
    check(d['six']['pairs']=={'4 / 6':2,'5 / 6':12,'6 / 6':22} and
          d['largest']['keys']==d['keys']==['2308708','2312205'],'Figures 10.21–22')
    check(d['rows']==[[k,n] for k,n in zip(keys,rook)],'Saved comparison graph cardinalities')
    return dict(rows=184,rookLinks=sum(rook),queenLinks=sum(queen),distribution=d['six']['pairs'],
                sparse=d['sparse']['keys'],different=57,precision=cpp['precision'])


CASES=[('1/10','10.2.4 10.3.2 10.3.3 10.4.1 10.4.2 10.4.2.1',topology)]
CHANGES=[('native-visit108',path,bad,topology) for path,bad in [
    (['start','zero','tolerance'],1),(['start','suggested','tolerance'],1e-4),(['start','exact','active'],'ceara_r'),
    (['start','stats',0,3],5.43),(['start','stats',1,6,0],6),(['six','rook',3,2],22),(['six','pairs','6 / 6'],36),
    (['pair','keys',0],'x'),(['largest','queen',12,2],1),(['largest','keys',1],'x'),(['sparse','keys',0],'x'),
    (['different','keys',35],'x'),(['rows',180,1],0),(['keys',0],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit108')


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book108.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book108.json'),'changed book108 evidence')
