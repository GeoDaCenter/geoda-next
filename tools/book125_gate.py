import sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book_replay import recorded_ui
from book20_gate import same
from multi_gate import read
from sustained import save

NAMES=['native-visit125','web-visit125','movie125']
IMAGES=['moviecut125','moviedesc125']

def movie(reports, *, legacy=False):
    r=reports[NAMES[0]]
    data=features('Ceara')
    ids=[str(f['id']) for f in data]
    values=[f['properties'] for f in data]
    calc=reports['movie125']
    check(calc['views']==1480 and calc['transitions']==1110 and calc['rejected']==8,'frame coverage')
    for field in ('sanitation','housing'):
        for desc in (False,True):
            order=sorted(range(len(data)),key=lambda i: values[i][field],reverse=desc)
            check(order==calc['orders'][field+('Desc' if desc else 'Asc')],'full order')
    def frame(phase,rank,step=None,field='sanitation',desc=False,cumulative=False):
        state=r[phase]['result']
        if step:state=state[step]
        order=sorted(range(len(data)),key=lambda i: values[i][field],reverse=desc)
        slots=sorted(order[:rank] if cumulative else order[max(0,rank-1):rank])
        keys=sorted(ids[i] for i in slots)
        slot=order[rank-1] if rank else None
        fields=[field,'infra'] if legacy else [field]
        check(state['rank']==rank and state['fields']==fields and
              state['order']==('desc' if desc else 'asc') and state['cumulative']==cumulative and
              state['slots']==slots and state['key']==(ids[slot] if rank else '') and
              state['record']==(slot+1 if rank else 0) and
              state['value']==(values[slot][field] if rank else None) and not state['playing'],phase)
        if not step or step in ('back','begin','resumed'):
            check(r[phase]['keys']==keys,'linked '+phase)
        if 'rows' in r[phase]:
            check(r[phase]['rows']==[[k,k in keys] for k in ids],'table flags')
        return keys
    first=frame('cut',21,cumulative=True)
    check(first==calc['ids']==r['initialKeys'] and sum('acu_mic_4q' not in v for k,v in zip(ids,values) if k in first)==5,'missing x')
    frame('desc',21,desc=True,cumulative=True)
    frame('field',21,field='housing',desc=True)
    for step,k in [('clear',0),('last',184),('wrap',0),('first',1),('back',0)]:
        frame('manual',k,step)
    frame('auto',184,'end')
    frame('auto',1,'begin')
    for step in ['looped','paused','resumed']:
        frame('loop',183 if step=='resumed' else 184,step)
    check(first==frame('drag',21,cumulative=True),'coalesced drag')
    return dict(rows=len(ids),rank=21,selected=first,missing=5,frames=calc['views'])

CASES=[('1/5','5.5',movie)]
CHANGES=[(NAMES[0],path,value,movie) for path,value in [
    (['initialKeys',0],'bad'),(['cut','rows',0,1],True),(['desc','result','rank'],22),
    (['field','keys',0],'bad'),(['manual','result','last','rank'],0),
    (['auto','result','begin','rank'],2),(['loop','result','paused','playing'],True),
    (['drag','result','slots',0],0)]]

def verify(folder, *, replay=False):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit125',same,
                    legacy_case=movie if replay and recorded_ui(folder,125) else None)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book125.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book125.json'),'changed book125 evidence')
