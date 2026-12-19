"""ItalyBank isolates, inverse window and Oaxaca rate paths."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit35', 'web-visit35', 'weights32', 'weights32-italy']
IMAGES=[k+'35' for k in ['isolates32', 'neighbors32', 'inverse32', 'rateCalc32', 'weightedRate32']]

def graph(r):
    u=r['native-visit35']['neighbors']
    m=r['weights32']['italy']
    check(r['weights32-italy']['comparisons']>=27169 and r['weights32-italy']['maxError']<1e-12 and
          r['weights32']['comparisons']>=14235 and r['weights32']['maxError']<1e-12,'native/Wasm')
    check(u['passed'] and u['isolates']==list(map(str,m['ids']))==['269','287'] and
          u['connected']==len(features('ItalyBanks'))-2==259 and u['none']==0 and
          u['knn']==m['linked']==12,'isolates')
    return dict(isolates=m['ids'],knn=m['linked'],connected=u['connected'])

def rates(r):
    u=r['native-visit35']['neighbors']
    for k,v in [('sum',.733908521),('window',1.204542535)]:
        check(abs(r['weights32']['italy']['first'][k]-v)<5.01e-10 and u['window'][k]==v,k)
    o=r['weights32']['oaxaca']
    check(u['municipality']==['20001'] and u['queen']==o['queenNeighbors']==6,'Oaxaca focus')
    for key,field,value in [('queen','oaxaca_q',.103271126),('region','block',.053500614),
                            ('knn','oaxaca_k6',.113559322),('binary','oaxaca_idk6',.113559322),
                            ('numerator','ID_EVENT',62.257720281),('denominator','ID_BASE',518.465111341),
                            ('ratio','ratio',.120080829)]:
        check(abs(o['first'][key]-value)<5.01e-10 and u['rates'].get(field,u.get(field))==value,field)
    check(abs(u['ratio']-u['ID_EVENT']/u['ID_BASE'])<5.01e-10,'weighted ratio')
    return dict(window=u['window'],rates=u['rates'],weighted=u['ratio'])

CASES=[
    ('1/10','10.4.5 10.4.5.1',graph),
    ('1/11','11.4.2.1',graph),
    ('1/12','12.3.2.3 12.4.1.2 12.4.2.2',rates),
]
CHANGES=[
    ('native-visit35',['neighbors','knn'],11,graph),
    ('weights32',['italy','ids',0],270,graph),
    ('native-visit35',['neighbors','ratio'],.113559322,rates),
    ('weights32',['oaxaca','first','region'],.05,rates),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit35',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book35.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book35.json'),'changed book35 evidence')
