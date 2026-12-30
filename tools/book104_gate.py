"""GeoDa I, §2.4–2.5. Chicago calendar queries and ranks on all 15 Grid pages."""
from datetime import datetime
from hashlib import sha256
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit104','web-visit104']
IMAGES=['intersection104','append104','enumerate104']


def queries(r):
    d=r['native-visit104']
    cpp=read(ROOT/'tests/reference/selection-order.json')
    check(cpp['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95' and
          cpp['fixture']==digest(ROOT/'assets/demo/Carjackings.geojson'),'Pinned GeoDa and Chicago incidents')
    records={str(f['id']):datetime.strptime(f['properties']['Date'],'%m/%d/%Y %I:%M:%S %p')
             for f in features('Carjackings')}
    november={k for k,t in records.items() if t.month==11}
    december={k for k,t in records.items() if t.month==12}
    same_day={k for k,t in records.items() if t.day==21}
    selected=november & same_day
    combined=november | december
    other=set(records)-november
    check([len(items) for items in [records,november,same_day,selected,combined,other]]==[1412,207,52,16,356,1205],
          'Figure 2.25 and independently parsed November 21, December and complement')
    def signature(name,values):
        check(sha256(' '.join(map(str,values)).encode()).hexdigest()==cpp['signatures'][name], 'GeoDa C++ '+name)
    def query(name,operation,before,matched,after):
        actual=d[name]
        check(actual['keys']==sorted(after),'Source IDs '+name)
        if name in cpp['signatures']:
            slots=set(actual['keys'])
            signature(name,[k for k in records if k in slots])
        expected=dict(operation=operation,before=len(before),matched=len(matched),kept=len(before&after),
                      added=len(after-before),removed=len(before-after),total=len(after))
        check(all(actual['report'][k]==v for k,v in expected.items()),'Selection changes '+name)
    query('november','new',set(),november,november)
    query('day','sub',november,same_day,selected)
    query('union','append',november,december,combined)
    query('complement','invert',november,set(),other)
    query('missing','missing',november,other,other)
    query('clean','invert',other,set(),november)
    front=[k for k in records if k in november]
    check(d['clean']['first']==front[:100] and d['union']['first']==[k for k in records if k in combined][:100],
          'Selection dialog retains the correct first page')
    ids=sorted(records,key=int,reverse=True)
    check(d['grid']['cycle']==[ids[-1],ids[0],next(iter(records))] and d['grid']['counts']==[100,100,7]
          and d['grid']['pinned']==front and len(set(d['grid']['rearranged']))==2,'Original order, sorting, drag and pin')
    top=front+[k for k in records if k not in november]
    for name,keys in [('top',top),('sorted',ids)]:
        check(d[name]==[[k,i+1] for i,k in enumerate(keys[:100])],'ENUMERATE from first source page '+name)
    a={k:i+1 for i,k in enumerate(top)}
    b={k:i+1 for i,k in enumerate(ids)}
    expected=[[k,t.month,t.day,1 if k in november else None,a[k],b[k]] for k,t in records.items()]
    check(d['saved']==expected and d['final']==sorted(november),'Month, Day, indicator, ranks and linked IDs after edits')
    signature('top',[row[4] for row in d['saved']])
    signature('sorted',[row[5] for row in d['saved']])
    return dict(records=len(records),november=len(november),day21=len(selected),union=len(combined),complement=len(other),
                savedCells=len(records)*5,rankColumns=2,legacy=len(cpp['signatures']))


CASES=[('1/2','2.4.1.4 2.4.2.1 2.5.1.1 2.5.1.2 2.5.2',queries)]
CHANGES=[('native-visit104',path,value,queries) for path,value in [
    (['november','keys',0],'x'),(['day','report','matched'],16),(['day','report','kept'],52),
    (['union','report','added'],356),(['union','first',4],'x'),(['complement','keys',0],'x'),
    (['missing','report','total'],207),(['clean','first',3],'x'),(['grid','counts',2],0),
    (['top',0,1],0),(['sorted',20,1],121),(['saved',0,3],0),(['saved',1411,4],0),
    (['saved',1200,5],0),(['saved',100,2],0),(['final',28],'x'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit104')


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book104.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book104.json'),'changed book104 evidence')
