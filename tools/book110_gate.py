"""I §7.3–7.4. Directed slopes, correlations, selected and other fits in the same matrix."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit110', 'web-visit110']
IMAGES=[k+'110' for k in ['paired', 'correlation']]

from math import isclose,sqrt
from math import fsum

def near(a,b):
    return isclose(a,b,abs_tol=1e-10,rel_tol=1e-10)

def compare(r):
    data=features('Oaxaca')
    names=['ppov_20','pfood_20','c_ptot12','ALTID']
    ui=r['native-visit110']
    classic=read(ROOT/'tests/reference/scatter19-legacy.json')
    check(classic['sha256']==digest(ROOT/'assets/demo/Oaxaca.geojson'),'Oaxaca hash')
    columns=[[f['properties'][name] for f in data] for name in names]
    selected=[i for i,x in enumerate(columns[0]) if 35<=x<=77.3]
    other=sorted(set(range(570))-set(selected))
    expected=sorted(str(data[i]['id']) for i in selected)
    info=ui['range']
    check(info['blocked'] and len(data)==570 and len(expected)==206 and
          expected==ui['keys']==ui['retained'],'range, swap and stable links')
    check(near(info['p'],classic['models']['selected']['slope']['p']) and
          near(info['chow'],classic['chow']['p']) and
          round(info['p'],3)==.542 and round(info['chow'],3)==.039,'Fig 7.11')
    def calc(row,col,idx=range(570),z=False):
        x,y=[[columns[j][i] for i in idx] for j in (col,row)]
        a,b=fsum(x)/len(x),fsum(y)/len(y)
        xx=sum((v-a)**2 for v in x)
        yy=sum((v-b)**2 for v in y)
        xy=sum((u-a)*(v-b) for u,v in zip(x,y))
        return xy/(sqrt(xx*yy) if z else xx)
    for name,mode in [(ui['raw'],False),(ui['correlations'],True),(info['pairs'],False)]:
        weak=[]
        check(len(name)==12 and len({(p['row'],p['col']) for p in name})==12,'pair count')
        for p in name:
            a,b=p['row'],p['col']
            check(a!=b and p['n']==570 and near(p['value'],calc(a,b,z=mode)),'directed coefficient')
            if name is info['pairs']:
                check(p['marked']==206 and near(p['selected'],calc(a,b,selected)) and
                      near(p['other'],calc(a,b,other)),'regimes')
            if p['p']>=.05:weak.append((a,b))
        check(sorted(weak)==[(1,2),(2,1)],'Fig 7.16')
    for item,a,b,z in [(info,1,0,False),(ui['reverse'],0,1,False),
                       (ui['standard']['first'],0,1,True),(ui['standard']['weak'],1,2,True),
                       (ui['standard']['altitude'],3,0,True)]:
        check(item['pair']==f'{a}-{b}' and near(item['slope'],calc(a,b,z=z)) and
              near(item['back'],calc(b,a,z=z)),'swapped pair')
    return dict(rows=570,directed=12,significant=10,selected=206,p=info['p'],chow=info['chow'])

CASES=[('1/7','7.3 7.3.1.1 7.4 7.4.1.1 7.4.1.2',compare)]
CHANGES=[('native-visit110',path,bad,compare) for path,bad in [
    (['range','blocked'],False),(['range','pairs',6,'selected'],5),(['range','pairs',1,'other'],2),
    (['range','chow'],0),(['range','p'],.55),(['correlations',1,'value'],0),(['reverse','back'],0),
    (['standard','first','pair'],'1-0'),(['keys',0],'bad'),(['retained',0],'bad'),(['raw',0,'p'],.1)
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit110',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book110.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book110.json'),'changed book110 evidence')
