"""Weight files and worked Arizona merge / edge-cut examples."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit32', 'web-visit32', 'weights32', 'weights32-italy', 'arizona33']
IMAGES=[k+'32' for k in ['weightsFile32', 'spaceTime32', 'az-schc', 'az-skater', 'az-redcap']]

def files(r):
    a,i,u=r['weights32'],r['weights32-italy'],r['native-visit32']['weights']
    old=read(ROOT/'tests/reference/weights32-legacy.json')
    check(old['passed'] and a['legacy']['revision']==old['revision'] and
          a['links']=={k:v['links'] for k,v in old['files'].items()} and
          sum(a['links'].values())==15138 and all(v['maxError']==0 for v in old['files'].values()),'C++ reader')
    exports=i.get('exportsOnly',i)
    check(exports['comparisons']>=11331 and a['comparisons']>=3334 and
          exports['maxError']==a['maxError']==0 and i['maxError']<1e-12,'engines')
    x=u['result']
    check(all(v['header']=='0 261 ItalyBanks idd' and v['n']==a['links'][k+('.kwt' if k=='epa' else '.gwt')]
          for k,v in x.items()) and abs(x['id_m']['value']*1000-x['id_km']['value'])<1e-12 and
          abs(x['epa']['value']-.12268378368065763)<1e-12,'units or diagonal')
    first=[177,178,218,264,298,362]
    check(a['spaceTime']==dict(rows=1710,first=first) and
          u['blocks']==[dict(id=base+1,links=[base+j for j in first]) for base in [0,570,1140]],'time blocks')
    mexico=features('Oaxaca')
    check(u['keys']==sorted(str(mexico[j-1]['id']) for j in first) and
          u['kernel']==['249','267','272','309','64','95','96'],'weights selection')
    return dict(links=a['links'],linked=[7,6],blocks=u['blocks'])

def trees(r):
    a,u=r['arizona33'],r['native-visit32']['arizona']
    ref=read(ROOT/'tests/reference/arizona33-legacy.json')
    check(a['fixture']==ref['sha256']==digest(ROOT/'assets/demo/Arizona14.geojson') and
          a['distances']==1820 and a['candidates']==108 and a['rows']==14 and
          a['comparisons']>=5605 and a['maxError']<1e-12,'Arizona')
    for kind in ['schc','skater','redcap']:
        c,v=a['cases'][kind],u[kind]
        check(c['cppPartitionChecked'] and abs(c['ratio']-v['ratio'])<.00000051 and
              len(c['edges'])==13 and v['keys']==(['14','8','9'] if kind=='schc' else ['10','5']),kind)
        if kind!='skater':
            check([s['ids'] for s in v['merges']]==[[8,14],[8,9,14]] and
                  abs(v['merges'][0]['cost']-.026)<.001,'first merge')
        if kind!='schc':
            check(len(c['splits'])==len(v['cuts'])==3,'three cuts')
            for actual,cut,pair,num in zip(c['splits'],v['cuts'],[[5,10],[8,11],[1,10]],[9.820,1.441,.958]):
                check(actual['cut']=='-'.join(map(str,pair)) and cut['ids']==pair and
                      abs(actual['reduction']-cut['cost'])<1e-12 and abs(num-cut['cost'])<.001,kind)
    return dict(merges=u['schc']['merges'],splits=u['skater']['cuts'],candidates=a['candidates'])

CASES=[
    ('1/11','11.5.4',files),
    ('1/12','12.2.1.3 12.2.2.4',files),
    ('2/10','10.2.1 10.2.1.1 10.3.1 10.4.1',trees)
]
CHANGES=[
    ('native-visit32',['weights','blocks',2,'links',0],177,files),
    ('native-visit32',['weights','result','id_m','value'],.02015494,files),
    ('weights32',['links','epa.kwt'],1566,files),
    ('native-visit32',['arizona','skater','cuts',0,'ids'],[5,9],trees),
    ('arizona33',['cases','schc','cppPartitionChecked'],False,trees)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit32',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book32.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book32.json'),'changed book32 evidence')
