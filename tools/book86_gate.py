"""Compare classification, significant Moran quadrants and neighbor profiles in Oaxaca."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit86', 'web-visit86', 'inspect86']
IMAGES=[k+'86' for k in ['focal20549', 'focal20323', 'focal20260', 'adjacent']]

from collections import defaultdict
from statistics import mean,median,stdev
from functools import lru_cache
from math import isclose

@lru_cache(None)
def source():
    f=features('Oaxaca')
    keys=[str(a['id']) for a in f]
    values=[a['properties']['p_PHA10'] for a in f]
    avg=mean(values)
    sd=stdev(values)
    y=sorted(values)
    q1,mid,q3=median(y[:285]),median(y),median(y[285:])
    fences=[q1-1.5*(q3-q1),q1,mid,q3,q3+1.5*(q3-q1)]
    classes=[sum(v>=b for b in fences[:3])+sum(v>b for b in fences[3:]) for v in values]
    places=defaultdict(set)
    edges=defaultdict(set)
    for i,a in enumerate(f):
        g=a['geometry']
        for poly in g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]:
            for ring in poly:
                for p,q in zip(ring,ring[1:]):
                    edges[tuple(sorted((tuple(p),tuple(q))))].add(i)
                for p in ring:
                    places[tuple(p)].add(i)
    links=[set() for _ in f]
    for loc in places.values():
        for i in loc:
            links[i].update(loc-{i})
    rook=[set() for _ in f]
    for loc in edges.values():
        for i in loc:
            rook[i].update(loc-{i})
    ref=read(ROOT/'tests/reference/lisa26-legacy.json')['cases']['99999']
    return keys,values,classes,links,avg,mid,sd,ref,rook


def close(a,b):
    return isclose(a,b,rel_tol=1e-12,abs_tol=1e-12)


def investigation(r):
    a=r['inspect86']
    u=r['native-visit86']
    k,x,c,links,avg,mid,sd,ref,rook=source()
    check(a['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and a['rejected']==3 and
          a['revision']==read(ROOT/'tests/reference/lisa26-legacy.json')['revision'] and
          a['maxError']<1e-12 and a['error']<1e-12 and len(k)==570,'Oaxaca')
    check(k==ref['keys'] and round(avg,1)==53.4 and round(mid,1)==56.9,'Figure 16.6')
    for name,graph in [('queen',links),('wide',links),('rook',rook)]:
        b=a['cases'][name]
        check(close(b['mean'],avg) and b['pool']==570 and b['classes']==c and
              close(b['cuts'][2],mid) and len(b['lag'])==len(b['counts'])==570,'box classification')
        y=sorted(x)
        q1,q3=median(y[:285]),median(y[285:])
        delta=(3 if name=='wide' else 1.5)*(q3-q1)
        check(all(close(z,v) for z,v in zip(b['cuts'],[q1-delta,q1,mid,q3,q3+delta])),'fences')
        for i,neighbors in enumerate(graph):
            m=mean(x[j] for j in neighbors)
            check(close(m,b['lag'][i]) and b['counts'][i]==[sum(c[j]==v for j in neighbors) for v in range(6)],'raw lag and categories')
            if name=='queen':
                check(close((m-avg)/sd,ref['lag'][i]),'original spatial lag')
    check(sum(map(len,links))==3306 and sum(map(len,rook))==3182,'independent graph')
    v=u['high']
    check(close(v['mean'],avg) and close(v['median'],mid) and v['pool']==570 and
          v['classes']==[0,142,143,143,142,0] and v['counts']==[453,42,48,12,15],'box and cluster legends')
    def selected(row,slots):
        check(row['slots']==sorted(slots) and row['keys']==sorted(k[j] for j in slots),'linked brush')
    for q,name,detail,n in [(1,'high','highGap',42),(4,'outliers','outlierGap',15)]:
        group=[i for i,j in enumerate(ref['quadrant']) if j==q]
        sig=[i for i in group if ref['p'][i]<=.05]
        gap=[i for i in sig if avg<x[i]<mid]
        check(len(group)==u[name]['quadrant'] and u[name]['size']==len(sig)==n and
              u[detail]['rows']==[k[i] for i in gap],'significant vs quadrant')
        selected(u[name],sig)
        selected(u[detail],gap)
    targets=['20228','20549','20323','20260']
    check(set(targets)==set(u['sites']),'example keys')
    for key in targets:
        i=k.index(key)
        p=u['sites'][key]
        row=p['core']
        check(close(row['local'],ref['local'][i]) and close(row['p'],ref['p'][i]) and
              row['bin']==c[i] and row['raw']==x[i] and close(row['lag'],mean(x[j] for j in links[i])) and
              row['counts']==a['cases']['queen']['counts'][i],'individual neighborhood')
        selected(row,[i])
        selected(p['near'],links[i])
    check(u['restore']['before']==u['restore']['after']==sorted(links[k.index('20260')]),'retained selection')
    return dict(mean=avg,median=mid,high=[233,42],outliers=[108,15],textHighLowQuadrant=106,
                mixed=[4,9],neighbors=[len(links[k.index(key)]) for key in targets])


CASES=[('1/4','4.2.3 4.2.4',investigation),('1/16','16.4 16.4.1 16.4.2',investigation)]
CHANGES=[(name,keys,v,investigation) for name,keys,v in [
    ('native-visit86',['high','mean'],53.4),
    ('native-visit86',['outliers','quadrant'],106),
    ('native-visit86',['outlierGap','rows',0],'00000'),
    ('native-visit86',['highGap','slots',0],0),
    ('native-visit86',['sites','20549','core','bin'],3),
    ('native-visit86',['sites','20228','near','keys',1],'0'),
    ('native-visit86',['sites','20260','core','local'],0),
    ('native-visit86',['sites','20323','core','lag'],33),
    ('native-visit86',['restore','after',0],999),
    ('inspect86',['cases','rook','counts',1,1],-1),
    ('inspect86',['cases','queen','lag',3],0),
    ('inspect86',['cases','wide','cuts',0],0)
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit86',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book86.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book86.json'),'changed book86 evidence')
