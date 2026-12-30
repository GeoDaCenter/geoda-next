"""Conditional scatter settings and six separate LOWESS fits on Oaxaca."""
from math import isclose
from pathlib import Path
from statistics import mean
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book_replay import recorded_ui
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit112','web-visit112']
IMAGES=['conditions112','lowess-cells112','lowess-options112']


def conditional(r, *, legacy=False):
    d=r['native-visit112']
    src=features('Oaxaca')
    ref=read(ROOT/'tests/reference/conditional-lowess.json')
    check(ref['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and len(src)==570 and
          ref['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95','Oaxaca and C++ source')
    names=['pch12','ALTID','peduc_20','pfood_20']
    check(d['dialog']==dict(labels=['Horizontal Cells','Vertical Cells','Independent Var (x-axis)',
        'Dependent Var (y-axis)'],blocked=True,choices=names),'two conditioning variables')
    raw=[f['properties'] for f in src]
    cells=d['cells']
    parts=[[i for i,f in enumerate(raw) if f['pch12']==col and
            (2 if f['ALTID']<1414 else 1 if f['ALTID']<=1806 else 0)==row]
           for row in range(3) for col in range(2)]
    vertical=[190,191,189]
    tied=vertical if legacy else [count for n in vertical for count in (0,n,0)]
    check(cells['tied']==tied and cells['counts']==[109,81,46,145,64,125]==list(map(len,parts))
          and [c['slots'] for c in ref['cells']]==parts,'Figures 8.15–16')
    fits=cells['before']
    check(len(fits)==6 and fits==d['marked']['fits']==d['edited']['fits'],'regression stays fixed')
    for j,(slope,p) in enumerate(fits):
        x,y=[[raw[i][field] for i in parts[j]] for field in names[2:]]
        mx,my=mean(x),mean(y)
        b=sum((a-mx)*(v-my) for a,v in zip(x,y))/sum((a-mx)**2 for a in x)
        check(isclose(slope,b,abs_tol=1e-10) and 0<=p<=1 and
              (p>.05 if j%2==0 else b>0 and p<.01),'Figure 8.16 slope and significance')
    errors=[]
    for state,kind in [(cells,'default'),(d['marked'],'default'),(d['edited'],'edited'),(d['axes']['reset'],'default')]:
        value=dict(span=.2,iterations=5,delta=.02) if kind=='default' else dict(span=.6,iterations=2,delta=.12)
        check(state['smoother']==value and state['fields']==names[2:] and len(state['panels'])==6,'LOWESS settings')
        for panel,expected in zip(state['panels'],ref['cells']):
            check(panel['slots']==expected['slots'] and len(panel['curve'])==len(expected[kind])==len(panel['slots']),
                  'LOWESS paired source slots')
            for a,b in zip(panel['curve'],expected[kind]):
                check(isclose(a,b,rel_tol=0,abs_tol=1e-9),'GeoDa C++ curve in '+kind)
                errors.append(abs(a-b))
    axes=d['axes']
    check(d['edited']['blocked'] is True and axes['horizontal']==[219,351] and axes['vertical']==vertical
          and axes['cancelled']==names[2],'valid parameter ranges, single axis and cancel')
    keys=sorted(str(src[i]['id']) for i in parts[1])
    check(axes['linked']==81 and keys==d['keys']==d['preserved'],'high-altitude population increases')
    return dict(total=len(src),panels=cells['counts'],horizontal=axes['horizontal'],vertical=axes['vertical'],
                linked=len(keys),positiveSignificant=3,sourcePairsByParameterSet=1140,compared=len(errors),maxError=max(errors))


CASES=[('1/8','8.4.1 8.4.1.1 8.4.2',conditional)]
CHANGES=[('native-visit112',path,bad,conditional) for path,bad in [
    (['dialog','blocked'],False),(['dialog','choices',0],'ALTID'),(['cells','tied',0],189),
    (['cells','counts',5],124),(['cells','before',0,0],0),(['cells','before',1,1],.5),
    (['cells','panels',0,'curve',2],-100),(['marked','panels',4,'slots',0],-1),
    (['edited','panels',5,'curve',124],0),(['edited','smoother','iterations'],5),
    (['edited','blocked'],False),(['axes','reset','smoother','span'],.6),(['axes','horizontal',1],350),
    (['axes','vertical',1],190),(['axes','cancelled'],'ALTID'),(['keys',0],'x'),(['preserved',80],'x'),
]]


def verify(folder, *, replay=False):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit112',same,
                    legacy_case=conditional if replay and recorded_ui(folder,112) else None)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book112.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book112.json'),'changed book112 evidence')
