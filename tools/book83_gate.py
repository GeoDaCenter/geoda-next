"""II §11.2. Compare the serial simulated annealing path at every temperature."""
from math import exp,isclose
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from book59_gate import evaluator,partition
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit83','web-visit83','anneal83']
IMAGES=['sa83','arisel5083','schc83']


def near(x,y,label):
    check(isclose(x,y,rel_tol=1e-11,abs_tol=1e-11),label)


def verify_data(a,u):
    ref=read(ROOT/'tests/reference/anneal83-legacy.json')
    old=read(ROOT/'tests/reference/zoning22-legacy.json')
    base=read(ROOT/'tests/reference/spatial21-legacy.json')
    tree=read(ROOT/'tests/reference/regional21-legacy.json')['cases']['schcward']
    rows=features('Ceara')
    check(a['passed'] and u['passed'] and a['rejections']==7 and
          a['fixture']==ref['sha256']==base['sha256']==old['sha256']==digest(ROOT/'assets/demo/Ceara.geojson')
          and a['revision']==ref['revision']==old['revision'] and a['fields']==base['fields']==ref['fields'] and
          a['comparisons']>=14373 and a['maxError']<1e-10,'source, engines and invalid inputs')
    check(u['ratio']==.464124 and u['field']=='CLschc' and a['cases']['schc']['initial']==tree['labels'],'SCHC input')
    within=evaluator(rows,a['fields'],base['adjacency'])
    temperatures=events=0
    names=['sa','sa5','anneal','arisel10','arisel50','schc']
    check(set(names)==a['cases'].keys()==ref['cases'].keys()==u['cases'].keys(),'six serial runs')
    for name,seed,moved,standard in zip(names,[789,789,789,791,833,789],[102,85,73,80,54,23],
            [614.826176736721,628.6565342115468,629.8575880278627,635.0086173493185,599.2748785132803,549.5965094541718]):
        c,r,v=a['cases'][name],old['cases'][name],u['cases'][name]
        o=r['options']
        near(c['defaultSS'],standard,'standard path unchanged')
        near(c['initialSS'],within(c['initial']),'connected start')
        near(c['withinSS'],within(c['final']),'connected end')
        check(c['labels']==r['values'] and partition(c['labels'])==partition(c['final']),'all original map labels')
        near(c['initialSS'],r['initialSS'],'C++ initial')
        near(c['withinSS'],r['withinSS'],'C++ final')
        near(c['betweenRatio'],1-c['withinSS']/1098,'BSS/TSS')
        near(c['betweenRatio'],r['ratio'],'C++ fit')
        check(c['bestSeed']==123456000+seed and v['seed']==123456789 and v['searchMethod']=='sa' and
              v['source']==('CLschc' if name=='schc' else 'ARiSeL' if o['starts']>1 else 'Region growth'),'initialization')
        for key in ['initialSS','withinSS','betweenRatio']:
            near(c[key],v[key],'visible '+key)
        changed=[i for i,(g,h) in enumerate(zip(c['initial'],c['final'])) if g!=h]
        check(c['moved']==v['moved']==len(changed)==moved,'changed assignments')
        check(len(c['steps'])==len(v['bars'])==len(ref['cases'][name]),'temperature steps')
        prev=c['initialSS']
        stale=count=0
        for j,(s,step,bar) in enumerate(zip(c['steps'],ref['cases'][name],v['bars'])):
            activity=s['audit']
            for key in ['signature','direct','tests','accepted']:
                check(activity[key]==step[key],'serial decisions '+key)
            for key in ['temperature','before','wss']:
                near(s[key],step[key],'temperature result '+key)
            near(s['temperature'],o['cooling']**j,'cooling')
            near(s['before'],prev,'carry best configuration')
            check(bar==[step[k] for k in ['direct','tests','accepted']],'acceptance bars')
            p=s['proposal']
            for key,val in step['proposal'].items():
                near(p[key],val,'first uphill '+key)
            near(p['probability'],exp(-p['delta']*184/(p['current']*s['temperature'])),'Metropolis probability')
            count+=activity['direct']+activity['tests']+o['iterations']*2
            check(step['passes']==o['iterations'] and activity['accepted']<=activity['tests'] and
                  s['wss']<=s['before'] and stale<3,'restart and best objective')
            prev=s['wss']
            stale=0 if s['wss']<s['before'] else stale+1
            check(s['counter']==stale,'stopping counter')
        check(c['events']==count and stale==3,'trace length and stopping rule')
        near(prev,c['withinSS'],'last accepted objective')
        check(v['counts']==v['bars'][3] and v['slot']==c['steps'][3]['proposal']['slot'],'interactive temperature')
        near(v['wss'],c['steps'][3]['wss'],'selected temperature objective')
        slots=changed if name=='schc' else [v['slot']]
        check(c['keys']==v['keys']==sorted(str(rows[i]['id']) for i in slots),'linked map and main views')
        temperatures+=len(c['steps'])
        events+=count
    check(a['temperatures']==temperatures==96 and a['events']==events==174534,'temperature and event totals')
    return dict(temperatures=temperatures,events=events,labels=184*6,linked=[1,1,1,1,1,23],boundary=a['boundary'])


def lesson(r):
    return verify_data(r['anneal83'],r['native-visit83'])


CASES=[('2/11','11.2.3 11.2.4 11.2.5 11.2.7.3 11.2.8.1 11.2.8.2',lesson)]
CHANGES=[
    ('anneal83',['events'],174533,lesson),
    ('anneal83',['cases','sa','steps',0,'audit','signature'],'bad',lesson),
    ('anneal83',['cases','sa5','steps',0,'audit','tests'],586,lesson),
    ('anneal83',['cases','anneal','steps',3,'proposal','probability'],2,lesson),
    ('anneal83',['cases','arisel10','bestSeed'],123456789,lesson),
    ('anneal83',['cases','arisel50','labels',0],0,lesson),
    ('anneal83',['cases','schc','withinSS'],545.063,lesson),
    ('anneal83',['cases','schc','defaultSS'],545.53676,lesson),
    ('native-visit83',['cases','sa','bars',2,0],-1,lesson),
    ('native-visit83',['cases','arisel50','slot'],0,lesson),
    ('native-visit83',['cases','schc','keys',0],'wrong',lesson),
]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit83',same)


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book83.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book83.json'),'changed book83 evidence')
