"""I §4.6.3 and §7.2. Original project profile shared across a map and a histogram."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit114', 'web-visit114']
IMAGES=[k+'114' for k in ['class-cross', 'higher']]


def compare(r):
    a=r['native-visit114']
    check(a['layer']=='Ceara · Ceara.geojson' and a['start']['labels']==
          ['Very low','Low','Moderate','High','Very high'],'project definition')
    check(a['start']['disabled']==14,'empty classes')
    def group(x):
        return (x>=.4)+(x>=.6)+(x>.8)+(x>.9)
    rows=features('Ceara')
    labels=[(group(p['sanitation']),group(p['infra'])) for p in [row['properties'] for row in rows]]
    counts=[labels.count((i,j)) for i in range(5) for j in range(5)]
    check(a['start']['counts']==counts and sum(counts)==184,'cell counts')
    check([sum(counts[i:i+5]) for i in range(0,25,5)]==[0,75,95,12,2] and
          [sum(counts[j::5]) for j in range(5)]==[16,139,28,1,0],'map and histogram totals')
    for key,n in [('cell',74),('0',103),('1',75),('2',6)]:
        def wanted(i,j):
            return (i,j)==(2,1) if key=='cell' else 1+(j>i)-(j<i)==int(key)
        ids=sorted(str(row['id']) for row,pair in zip(rows,labels) if wanted(*pair))
        cells=[v if wanted(*divmod(i,5)) else 0 for i,v in enumerate(counts)]
        check(a[key]==dict(keys=ids,cells=cells) and len(ids)==n,'brush '+key)
    return dict(cells=25,nonempty=11,selected=[74,103,75,6])

CASES=[('1/4','4.6.2 4.6.3',compare)]
CHANGES=[('native-visit114',path,bad,compare) for path,bad in [
    (['start','labels',0],'bad'),(['start','counts',8],5),(['start','disabled'],0),
    (['cell','keys',2],'bad'),(['0','cells',10],0),(['1','keys',0],'bad'),(['2','cells',7],0)
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit114',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book114.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book114.json'),'changed book114 evidence')
