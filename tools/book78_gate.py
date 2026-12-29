"""I §§20.5.5.1–2. Check condensed tree zoom, six-interval score maps and original scores."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit78', 'web-visit78', 'scores78']
IMAGES=[k+'78' for k in ['membership', 'zoom']]

from math import isfinite
from itertools import groupby
from functools import lru_cache


@lru_cache(maxsize=48)
def breaks(values):
    # Independent weighted 1D SSE partition using an exhaustive search
    # over each possible last bin. Never separate a tied group.
    pairs=[(v,len(list(g))) for v,g in groupby(sorted(values))]
    best={0:(0.,[])}
    for c in range(1,min(6,len(pairs))+1):
        new={}
        for j in range(c,len(pairs)+1):
            s=q=m=0
            for i in range(j-1,c-2,-1):
                x,n=pairs[i]
                s+=x*n
                q+=x*x*n
                m+=n
                if i in best:
                    loss=best[i][0]+max(0.,q-s*s/m)
                    if j not in new or loss<new[j][0]:
                        new[j]=(loss,best[i][1]+[pairs[j-1][0]])
        best=new
    return best[len(pairs)][1]


def verify_scores(r):
    a=r['scores78']
    u=r['native-visit78']
    old=read(ROOT/'tests/reference/density30-legacy.json')
    keys=[str(f['id']) for f in features('ItalyBanks')]
    check(len(keys)==261 and keys==a['keys'] and old['revision']==a['revision'] and
          digest(ROOT/'assets/demo/ItalyBanks.geojson')==a['fixture']==old['sha256'],'bank source')
    check(set(a['cases'])=={c+t for c in ['fifty','k9','k11','k12','leaf'] for t in ['','Old']},'settings')
    hist={}
    for name,v in a['cases'].items():
        src=old['cases'][name.removesuffix('Old')]
        check(v['clusters']==src['hdbscan'],'original partition')
        for score in ['membership','outlier']:
            data=v[score]
            check(len(data)==261 and all(isfinite(z) and 0<=z<=1 for z in data),'score domain')
            if name.endswith('Old'):
                check(all(abs(x-y)<1e-10 for x,y in zip(src[score],data)),'original score')
            cuts=breaks(tuple(data))
            check(v['scoreBreaks'][score]==cuts[:-1],'SSE minimum')
            if name!='fifty':
                continue
            view=u[score]
            ids=[sum(x>c for c in cuts) for x in data]
            hist[score]=[ids.count(i) for i in range(6)]
            slots=[i for i,g in enumerate(ids) if g==5]
            check(view['bins']==[list(pair) for pair in zip(cuts,hist[score])] and
                  view['selected']==[0,0,0,0,0,len(slots)],'legend')
            check(view['slots']==slots and view['keys']==sorted(keys[i] for i in slots),'score brush')
    check(hist=={'membership':[78,20,31,30,31,71],'outlier':[88,57,34,31,31,20]},'Figure 20.21 settings')
    ids=[i for i,c in enumerate(a['cases']['fifty']['clusters']) if c==2]
    for action in ['zoom','reset']:
        check(len(ids)==41 and u[action]['slots']==ids and u[action]['keys']==sorted(keys[i] for i in ids),'tree link')
    # Density30 now sizes the dendrogram by branch count with a 370px minimum.
    width=524 if r.recorded(78,'native-visit78') else 370
    check(u['zoom']['anchor'] is True and u['zoom']['scale']==1.25 and u['reset']['box']==[0,0,width,240],'zoom extent')
    return dict(rows=261,maps=20,selectedBranch=41,histograms=hist,original=[6,78],bookFigure2018=[7,69])


CASES=[('1/20','20.5.5.1 20.5.5.2',verify_scores)]
CHANGES=[(name,k,v,verify_scores) for name,k,v in [
    ('scores78',['keys',1],'1'),('scores78',['cases','fiftyOld','membership',2],.95),
    ('scores78',['cases','k9','scoreBreaks','membership',1],-1),
    ('scores78',['cases','fifty','outlier',0],2),
    ('native-visit78',['membership','bins',0,1],69),('native-visit78',['outlier','selected',5],21),
    ('native-visit78',['membership','slots',0],999),('native-visit78',['outlier','keys',0],'000'),
    ('native-visit78',['zoom','scale'],1),('native-visit78',['zoom','anchor'],False),
    ('native-visit78',['reset','box',0],1),('native-visit78',['reset','keys',0],'-')
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit78',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book78.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book78.json'),'changed book78 evidence')
