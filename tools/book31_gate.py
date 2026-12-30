"""XRC toolbar and per-command desktop / browser routing."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book_replay import recorded_ui
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit31', 'web-visit31']
IMAGES=[k+'31' for k in ['toolbar']]

def toolbar(r, *, legacy=False):
    ref=read(ROOT/'tests/reference/toolbar31-legacy.json')
    t=r['native-visit31']
    tools=t['list']
    check(len(tools)==len(ref['tools'])==25,'icon count')
    icons={digest(p) for p in (ROOT/'assets/icons/32x32').glob('*.png')}
    for a,b in zip(tools,ref['tools']):
        check(a['title']==b['title'] and a['sha256']==b['sha256'] and b['sha256'] in icons,b['id'])
    menus=['tools-menu','MAP','conditional','clusters','moran-menu','pair-menu','lisa-menu']
    if legacy:
        menus.append('time')
    check([x['id'] for x in tools if x['menu']]==menus,'popup affordances')
    check(t['keys']==['regression','OPEN','regression','OPEN'],'wraparound keys')
    targets={'tools-menu':'weights22','MAP':'categories','cartogram':'cartogram','movie':'movie',
        'categories':'categories','box':'box','conditional':'conditional','clusters':'pca',
        'moran-menu':'moran','pair-menu':'distanceScatter','lisa-menu':'lisa26',
        'averages':'averages'}
    direct={'weights22','HISTOGRAM','SCATTER','matrix','bubble','3d','pcp','regression'}
    if legacy:
        targets['time']='timeEditor'
    else:
        targets['time-editor-menu']='timeEditor'
        targets.update({key:key for key in direct})
    check(len(t['opened'])==len(targets) and dict(t['opened'])==targets,'exercise routing')
    check({t['id'] for t in tools} == (set(targets)-{'time-editor-menu'}) | direct | {'OPEN','CLOSE','SAVE','TABLE','time'},'all toolbar ids')
    check(t['selected']==t['retained']==['35'],'retained selection')
    return dict(revision=ref['revision'],icons=len(tools),routes=len(targets),selected=t['selected'])

CASES=[('1/1','1.2 1.2.1 1.2.2 1.2.3 1.2.4 1.2.5 1.2.6 1.2.7 1.2.8 1.2.9',toolbar)]
CHANGES=[
    ('native-visit31',['list',12,'title'],'Histogram',toolbar),
    ('native-visit31',['list',3,'sha256'],'changed',toolbar),
    ('native-visit31',['opened',0,1],'categories',toolbar),
    ('native-visit31',['list',4,'menu'],False,toolbar)
]

def verify(folder, *, replay=False):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit31',same,
                    legacy_case=toolbar if replay and recorded_ui(folder,31) else None)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book31.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book31.json'),'changed book31 evidence')
