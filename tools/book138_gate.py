import sys
from pathlib import Path
from benchmark import check
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from sustained import save

NAMES=['native-visit138','web-visit138']
IMAGES=['table138']

def portable(r):
    a=r[NAMES[0]]
    check(a['layers']==[85,125],'project layers')
    check(a['first']=='k24' and a['selected']==1,'page two and selection')
    return dict(rows=sum(a['layers']),selected=a['selected'])

CASES=[('1/1','1.2.1',portable),('1/2','2.4.1.4',portable)]
CHANGES=[(NAMES[0],['layers',0],0,portable),(NAMES[0],['first'],'k0',portable),
         (NAMES[0],['selected'],0,portable)]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit138',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book138.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book138.json'),'changed book138 evidence')
