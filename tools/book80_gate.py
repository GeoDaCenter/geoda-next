"""Vol I §§15.3.2.2 and 15.4.1–3. Independent sample and pair geometry checks."""
from functools import lru_cache
from itertools import combinations
from math import hypot,isclose,sqrt
from pathlib import Path
from statistics import stdev
import sys

from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit80','web-visit80']
IMAGES=['draws80','euclidean80','legacy80']


def close(a,b):
    return isclose(a,b,abs_tol=1e-12,rel_tol=1e-12)


@lru_cache(maxsize=1)
def geometry():
    rows=features('ItalyBanks')
    keys=[str(f['id']) for f in rows]
    def values(k):
        return [f['properties'][k] for f in rows]
    x,y=values('COORD_X'),values('COORD_Y')
    a,b=values('LLP_16'),values('TE_IN_16')
    sa,sb=stdev(a),stdev(b)
    # Keep the original two-dimensional calculation stable across hypot versions.
    dx,dy=max(x)-min(x),max(y)-min(y)
    diagonal=sqrt(dx*dx+dy*dy)/2
    count=0
    pairs=[]
    for i,j in combinations(range(len(keys)),2):
        d=hypot(x[i]-x[j],y[i]-y[j])
        count+=int(d<diagonal)
        if d<150000:
            u,v=abs(a[i]-a[j])/sa,abs(b[i]-b[j])/sb
            pairs.append((d,i,j,dict(euclidean=hypot(u,v),cityblock=u+v,rootL1=sqrt(u+v))))
    pairs.sort()
    check(len(keys)==261 and len(pairs)==6579 and count==27338,'ItalyBanks independent distances')
    return keys,pairs,count,diagonal


def check_pair_sampling(r):
    view=r['native-visit80']
    keys,pairs,count,diagonal=geometry()
    measures=view['multivariate']
    sample=view['sampling']
    cpp=read(ROOT/'tests/reference/pair-sampling.json')
    all_pairs=read(ROOT/'tests/reference/distance-plots.json')
    check(digest(ROOT/'assets/demo/ItalyBanks.geojson')==cpp['sha256']==all_pairs['sha256'] and
          cpp['revision']==all_pairs['revision'],'Original source and data')
    fine=all_pairs['correlograms']['fine']
    draw=sample['distinct']
    check(not draw['legacy'] and draw['requested']==1000000 and draw['evaluated']==33930 and
          draw['count']==6579 and draw['selfPairs']==0 and draw['counts']==fine['count'] and
          len(draw['avg'])==15 and all(close(a,b) for a,b in zip(draw['avg'],fine['avg'])),
          'Default sample saturates at the number of distinct pairs')
    for key,case in [('million',0),('small',1),('changed',3),('repeat',1)]:
        row=sample[key]
        t=cpp['cases'][case]
        check(row['legacy'] and row['seed']==t['seed'] and row['evaluated']==row['requested']==t['size'] and
              row['selfPairs']==t['selfPairs'] and row['count']==t['count'] and row['counts']==t['counts'] and
              len(row['avg'])==15 and all(close(a,b) for a,b in zip(row['avg'],t['avg'])),
              'Legacy random draw '+key)
    check(cpp['cases'][0]['firstBinIDs']==260 and cpp['cases'][0]['lastSlot']==259 and
          sample['small']==sample['repeat'] and sample['keys']==sorted(keys[:-1]),
          'Reproduction and legacy exclusion of final record')
    check(close(view['diagonal']['bound'],diagonal) and view['diagonal']['count']==count,
          'Half diagonal of bounding box')
    linked={}
    endpoints=pairs[0][1:3]
    expected=[keys[i] for i in endpoints]
    check(set(measures)=={'euclidean','cityblock','rootL1'},'All three variable distance choices')
    for k,entry in measures.items():
        check(entry['ids']==expected and entry['keys']==sorted(expected) and
              entry['count']==len(pairs) and entry['top']=='2','Inspect closest pair, y maximum and link')
        linked[k]=sum(1 for d,i,j,values in pairs if (i in endpoints or j in endpoints) and values[k]<=2)
        check(entry['linked']==linked[k] and len(entry['witness'])==4,'Linked pair count after clipping')
        for observed,idx,legacy in zip(entry['witness'],[0,75,300,6578],cpp['witness']):
            i,j,d,v=observed
            geo,a,b,values=pairs[idx]
            check(i==a==legacy['i'] and j==b==legacy['j'] and close(d,geo) and close(v,values[k]) and
                  close(v,legacy['rootL1']**2 if k=='cityblock' else legacy[k]),'Standardized dissimilarity '+k)
        check(len(entry['curve'])==len(cpp['grids'][k])==20 and
              all(close(d,a) and close(v,b) for (d,v),(a,b) in zip(entry['curve'],cpp['grids'][k])),
              '20 original LOESS abscissae, span .5, degree 2, '+k)
    return dict(cpp=cpp['revision'],distinct=draw['count'],legacy=sample['million']['count'],
                selfPairs=sample['million']['selfPairs'],linked=linked,closest=expected,
                diagonal=diagonal,diagonalCount=count)


CASES=[('1/15','15.3.2.2 15.4.1 15.4.2 15.4.3 15.4.3.1',check_pair_sampling)]
CHANGES=[('native-visit80',path,bad,check_pair_sampling) for path,bad in [
    (['sampling','distinct','evaluated'],1000000),(['sampling','distinct','counts',0],99),
    (['sampling','million','selfPairs'],0),(['sampling','million','count'],6579),
    (['sampling','million','avg',2],1),(['sampling','small','counts',0],0),
    (['sampling','changed','seed'],123456789),(['sampling','repeat','avg',12],0),
    (['sampling','keys',0],'x'),(['diagonal','count'],24320),(['diagonal','bound'],1000000),
    (['multivariate','euclidean','curve',3,1],0),(['multivariate','cityblock','witness',0,3],1.1),
    (['multivariate','rootL1','witness',3,3],3),(['multivariate','cityblock','linked'],47),
    (['multivariate','euclidean','top'],'1.5'),(['multivariate','rootL1','keys',0],'8'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit80',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book80.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book80.json'),'changed book80 evidence')
