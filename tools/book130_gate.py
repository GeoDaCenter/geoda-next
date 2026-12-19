"""I §7.2.1.4. Compare Figure 7.6 with the ordinal classes, municipal IDs and the elevation distribution."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit130', 'web-visit130']
IMAGES=[k+'130' for k in ['second-bin', 'both-bins']]

from book43_gate import counts,sixths
def ordinal(r):
    a=r['native-visit130']
    rows=features('Oaxaca')
    x=[row['properties']['ALTID'] for row in rows]
    rank=[row['properties']['CATMAX20'] for row in rows]
    cuts=sixths(x)
    full=counts(x,cuts,True)
    check(a['totals']==full and a['bins']==[rank.count(i) for i in range(1,10)]==
          [26,73,123,191,80,42,16,15,4],'nine categories and six map classes')
    selected={}
    for k,targets,n in [('replace',[2],73),('add',[1,2],99),('subtract',[2],73),('toggle',[1,2],99)]:
        slots=[i for i,v in enumerate(rank) if v in targets]
        active=counts([x[i] for i in slots],cuts,True)
        check(len(slots)==n and a[k]['keys']==sorted(str(rows[i]['id']) for i in slots),'class members '+k)
        check(a[k]['map']==[[v,t,round(n*t/570,2)] for v,t in zip(active,full)],'map distribution '+k)
        selected[k]=active
    check(a['replace']==a['subtract'] and a['add']==a['toggle'],'brush reversibility')
    return dict(second=73,both=99,elevation=selected)
CASES=[('1/7','7.2.1.2 7.2.1.3 7.2.1.4',ordinal)]
CHANGES=[('native-visit130',k,v,ordinal) for k,v in [
    (['bins',1],99),(['totals',1],1),(['replace','keys',0],'bad'),(['add','map',3,0],99),
    (['subtract','map',0,2],9),(['toggle','keys',2],'bad')
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit130',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book130.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book130.json'),'changed book130 evidence')
