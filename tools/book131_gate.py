"""II §12.4. Pool original events and populations for the same region labels."""
from math import isclose
from pathlib import Path
from statistics import mean,stdev
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save


NAMES=['native-visit131','web-visit131','pooled131']
IMAGES=['pool131','rates131']


def near(a,b):
    check(isclose(a,b,abs_tol=1e-10,rel_tol=1e-11),'raw and pooled rates')


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/pooled131-legacy.json')
    src=read(ROOT/'tests/reference/validity22-legacy.json')
    raw=features('Ceara')
    check(a['passed'] and u['passed'] and len(raw)==184 and
          a['fixture']==ref['sha256']==src['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
          a['revision']==ref['revision']==src['revision'] and
          a['comparisons']>=2316 and a['maxError']<1e-10,'Ceará and dual engine rates')
    rows=[f['properties'] for f in raw]
    def totals(slots):
        e=sum(rows[i]['zik_1q'] for i in slots)
        b=sum(rows[i]['pop_zikv'] for i in slots)
        return e,b,e/b*100000
    events,base,overall=totals(range(184))
    check((events,base)==(420,8904459) and a['overall']['events']==events and
          a['overall']['base']==base and a['overall']['slots']==list(range(184)),'overall totals')
    near(overall,a['overall']['rate'])
    near(overall,ref['cases']['overall'][0][-1])
    summary={}
    above={}
    for k in ['raw','schc','skater','redcap']:
        rec=a['records'][k]
        cpp=ref['cases'][k]
        ids=list(range(184)) if k=='raw' else src['cases'][k]['labels']
        groups=sorted([[i for i,g in enumerate(ids) if g==j] for j in set(ids)])
        ordered=sorted(rec['groups'],key=lambda row:row['slots'][0])
        check(groups==[r['slots'] for r in ordered]==sorted(row[0] for row in cpp),'partition labels')
        above[k]=set()
        small=0
        for row,legacy in zip(ordered,sorted(cpp)):
            e,b,rate=totals(row['slots'])
            check((e,b)==(row['events'],row['base'])==tuple(legacy[1:3]),'ratio of totals')
            near(row['rate'],rate)
            near(legacy[3],rate)
            if k=='raw':
                check(abs(rate-rows[row['slots'][0]]['inc_zik_1q'])<.005,'published incidence')
            if rate>overall:
                above[k].update(row['slots'])
            small+=b<100000
        summary[k]=[len(groups),len(above[k]),small]
        check([len(groups),rec['above'],rec['flagged']]==summary[k],'map totals')
    changes={}
    for k,n in [('skater',83),('redcap',3)]:
        ids=above['schc']^above[k]
        keys=sorted(str(raw[i]['id']) for i in ids)
        ui=u[k]
        check(len(ids)==n==ui['n'] and ui['keys']==a['reports'][k]==keys and
              ui['linked']==[n]*5,'shared selection')
        check(ui['summary']==[summary[name] for name in ['raw','schc',k]] and
              abs(ui['rate']-overall)<.0000051,'regional denominators and displayed rates')
        changes[k]=n
    check(u['after']==u['redcap']['keys'] and u['saved']==['Pool_A','Pool_B'],'saved joined rates')
    return dict(overall=overall,counts=summary,crossings=changes,boundary=a['boundary'])


def lesson(r):
    return verify_data(r['pooled131'],r['native-visit131'])


CASES=[('2/12','12.4',lesson)]
CHANGES=[
    ('pooled131',['overall','events'],421,lesson),
    ('pooled131',['records','raw','groups',0,'rate'],204.44,lesson),
    ('pooled131',['records','schc','groups',0,'base'],100000,lesson),
    ('pooled131',['records','skater','groups',0,'slots',0],-1,lesson),
    ('pooled131',['records','redcap','flagged'],5,lesson),
    ('native-visit131',['skater','summary',0,2],174,lesson),
    ('native-visit131',['skater','linked',1],82,lesson),
    ('native-visit131',['redcap','rate'],4.7,lesson),
    ('native-visit131',['redcap','keys',0],'0',lesson),
    ('native-visit131',['saved',1],'Pool_A',lesson),
    ('native-visit131',['after',0],'0',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit131',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book131.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book131.json'),'changed book131 evidence')
