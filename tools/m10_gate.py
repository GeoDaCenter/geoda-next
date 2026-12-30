"""Promote only a fully linked M10, with separate numerical and stochastic claims."""
from copy import deepcopy
import json
import math
from pathlib import Path
import sys
from benchmark import check
from prepare import ROOT, digest
from multi_gate import read
from sustained import save
from m9_gate import require_chapter_walkthroughs

REF = ROOT/'tests/reference'
sys.path.insert(0, str(REF))
import azp
import spectral
import tsne

TOOLS = ('tsne', 'spectral', 'azp')
FILES = [name+'-legacy.json' for name in (*TOOLS, 'highlight', 'rates')] + ['tsne-controls.json']
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'
EVIDENCE = ('m10-guide','m9','m10-start','performance','native-advanced','web-advanced','native-rates','web-rates')


def require_entry(out):
    require_chapter_walkthroughs(out)
    start = read(out/'m10-start.json')
    check(start['passed'] and len(start['scenarios'])==6 and start['m9SHA256']==digest(out/'m9.json'), 'M10 entry')
    for h in ('native','web'):
        check(start['evidence'][h]==digest(out/(h+'-sensitivity.json')), 'stale KNN')
    perf = read(out/'performance.json')
    check(perf['passed'] and perf['full'] and len(perf['trials'])==6, 'full performance tier')


def reference(name):
    r = read(REF/(name+'-legacy.json'))
    sample = 'SIDS' if name=='rates' else 'Chicago'
    check(r['revision']==REV and r.get('fixture',r.get('sha256'))==digest(ROOT/'assets/demo'/(sample+'.geojson')),
          'reference input '+name)
    return r


def hosts(out,stage,windows,cases):
    native,web = [read(out/(h+'-'+stage+'.json')) for h in ('native','web')]
    w = web['worker']
    check(native['passed'] and web['passed'] and native['windows']==windows and w['dedicated'] and
          w['wasm'] and not w['restarts'], stage+' windows / worker')
    check(native['results']==web['results'] and len(native['results'])==cases, stage+' UI results or links differ')
    return native['results']


def keys(sample):
    return [r['properties']['CODE_DE'] if sample=='Guerry' else r['id'] for r in read(ROOT/'assets/demo'/(sample+'.geojson'))['features']]


def controls(r,name,sample,menu,c):
    out = r['output']
    ids = keys(sample)
    check(r['method']==name and r['sample']==sample and [r['menu'],r['title']]==menu, name+' menu')
    check(r['fields']==c['x'] and r['rows']==len(ids) and out['keys']==ids, name+' input fields / CSV order')
    params = dict(c['options'])
    if name=='tsne':
        params.update(distance='euclidean',transform='zscore')
    if name=='azp':
        params = dict(dict(transform='zscore',minSize=1,boundField='',bound=0,initialField=''), **params)
        # M10/M11 archived UI reports predate the paired controls.
        if 'maxSize' in r['params']:
            params = dict(dict(maxSize=0,upperField='',upperBound=0), **params)
    check(r['params']=={k:str(v) for k,v in params.items()}, name+' parameters')
    check(out['metrics'].keys()==r['metrics'].keys(),name+' metric count')
    for k,value in out['metrics'].items():
        if value is None and name=='tsne' and k=='rank' and len(ids)*(len(ids)-1)>2_000_000:
            check(r['metrics'][k]==['—'],'missing pair statistic')
            continue
        values = value if isinstance(value,list) else [value]
        visible = r['metrics'][k]
        check(len(values)==len(visible) and all(math.isfinite(a) and math.isclose(a,float(b),rel_tol=1e-9,abs_tol=1e-12)
              for a,b in zip(values,visible)), name+' visible values '+k)
    check(len(out['values'])==len(ids) and all(math.isfinite(v) for v in out['values']), name+' finite values')
    if name=='tsne':
        check(out['header']=='Key,TSNE1,TSNE2' and r['points']==len(ids),'coordinates')
    else:
        header = 'Key,Cluster' if name in (*TOOLS,'pam','maxp') else 'Key,'+menu[1]
        check(out['header']==header and r['polygons']==len(ids) and r['map']==out['values'],name+' map vs CSV')


def linked(r,wanted):
    ids = keys(r['sample'])
    check(0<len(wanted)<len(ids) and r['first']['count']==len(wanted),'group selection')
    check(r['reverse']['marked']==[0] and r['reverse']['key']==ids[0] and
          r['rowKey']==ids[2] and 2<=r['clicked']<len(ids), 'reverse highlights')
    actions = dict(group=wanted,table=ids[:1],fromPlot=[ids[r['clicked']]],fromRow=[ids[2]])
    if r['method']=='tsne':
        xs=[p[0] for p in r['output']['points']]
        left=[k for k,x in zip(ids,xs) if x<=(min(xs)+max(xs))/2]
        check(1<len(left)<len(ids),'degenerate brush')
        actions.update(preview=left,release=left)
    for action,expected in actions.items():
        a = r[action]
        check(a['keys']==expected and sum(a['bins'])==len(expected) and
              a['visible']==sorted(set(ids[:100])&set(expected)),r['method']+' '+action)


def smooth(c,output):
    delta=max(abs(a-b) for a,b in zip(c['values'],output['values']))
    if delta>1e-10 or len(c['values'])!=len(output['values']):
        raise ValueError('smoothed rate mismatch '+str(delta))
    cuts=sorted(c['values'])
    breaks=sorted({cuts[i-1] for i in (25,50,75) if cuts[i-1]<cuts[-1]})
    m=output['metrics']['断点']
    if len(breaks)!=len(m) or any(abs(a-b)>1e-10 for a,b in zip(m,breaks)):
        raise ValueError('rate legend')
    return dict(maxError=delta)


def verify_case(fn,name,case,result):
    stats=fn(case,result)
    broken=deepcopy(result)
    if name=='tsne':
        broken['metrics']['kl']+=1
    else:
        broken['values'][0]+=100
    try:
        fn(case,broken)
    except ValueError:
        return stats
    raise ValueError(name+' accepted altered result')


def validate(out):
    groups=reference('highlight')
    events=groups['events']
    check(groups['observers']==3 and len(events)==30,'legacy observer coverage')
    records=hosts(out,'advanced',3,10)
    summary=[]
    for name,module,n in zip(TOOLS,(tsne,spectral,azp),(3,3,4)):
        cases=reference(name)['cases']
        check(len(cases)==n and len({json.dumps(c['options'],sort_keys=True) for c in cases})==n,name+' variation')
        for c in cases:
            i=len(summary)
            r=records[i]
            controls(r,name,'Chicago',groups['menu'][name],c)
            output=r['output']
            stats=verify_case(module.check,name,c,output)
            wanted=[k for k,v in zip(output['keys'],output['values']) if (v>=0 if name=='tsne' else v==1)]
            linked(r,wanted)
            a,b,d=events[3*i:3*i+3]
            check(r['table']['keys']==b and r['fromRow']['keys']==d,'GeoDa observer row')
            diff=len(set(wanted)^set(a))
            check(diff==0,name+' original class selection')
            summary.append(dict(method=name,settings=c['options'],selected=len(wanted),
                                legacyGroupSymmetricDifference=diff,metrics=output['metrics'],comparison=stats))
    rates=reference('rates')
    records=hosts(out,'rates',4,8)
    smoothers=[]
    check(set(rates['cases'])=={'risk','eb','spatialrate','spatialeb'},'smoothing methods')
    for name,cases in rates['cases'].items():
        check([c['x'] for c in cases]==[['sid74','bir74'],['sid79','bir79']],'rate periods')
        for c in cases:
            r=records[len(smoothers)]
            controls(r,name,'SIDS',['Map',rates['menu'][name]],c)
            stats=verify_case(smooth,name,c,r['output'])
            threshold=sorted(c['values'])[24]
            wanted=[k for k,v in zip(keys('SIDS'),c['values']) if v<=threshold]
            linked(r,wanted)
            smoothers.append(dict(method=name,variables=c['x'],selected=len(wanted),**stats))
    print("PASS 10 Chicago and 8 SIDS workflows with CSV, brush and negative controls")
    return dict(advanced=summary,rates=smoothers)


def finish(out):
    require_entry(out)
    result=validate(out)
    guide=read(out/'m10-guide.json')
    check(guide['passed'] and guide['comparisons']==18 and guide['bundled']==guide['measured']
          ==read(out/'ui-guide.json')['measured'], 'incomplete M10 guide')
    save(out/'m10.json',dict(stage='M10',passed=True,revision=REV,chapters=33,negativeControls=18,
        workbookSHA256=digest(out/'m10-classroom.html'),references={p:digest(REF/p) for p in FILES},
        evidence={k:digest(out/(k+'.json')) for k in EVIDENCE},**result))
    print('PASS M10 18 desktop/web workflows, 18 negative controls. Next: Spirals.')


def require(out):
    require_entry(out)
    m=read(out/'m10.json')
    check(m['passed'] and m['stage']=='M10' and m['negativeControls']==18,'M10 gate')
    check(m['workbookSHA256']==digest(out/'m10-classroom.html'),'changed workbook')
    check(m['references']=={p:digest(REF/p) for p in FILES},'changed reference')
    check(m['evidence']=={k:digest(out/(k+'.json')) for k in EVIDENCE},'stale M10 trials')


def transfer(out):
    require(out)
    r,=hosts(out,'transfer',1,1)
    labels=[f['properties']['cl'] for f in read(ROOT/'assets/demo/Spirals.geojson')['features']]
    ids=keys('Spirals')
    check(len(ids)==len(set(ids))==300 and r['fields']==['x','y'] and r['params']['neighbors']=='3'
          and r['params']['transform']=='raw' and r['params']['k']=='2','Spirals inputs')
    values=r['output']['values']
    check(values==r['map'] and r['output']['keys']==ids and r['output']['metrics']['ncut']==0,'Spirals cut')
    check(len(values)==300 and len(set(labels))==len(set(values))==len(set(zip(labels,values)))==2,
          'Spirals ground truth')
    linked(r,[k for k,v in zip(ids,values) if v==1])
    save(out/'m11-start.json',dict(passed=True,stage='M11 entry',m10SHA256=digest(out/'m10.json'),
        sample='Spirals',observations=len(ids),matched=300,ncut=0,sizes=r['output']['metrics']['sizes'],
        evidence={h:digest(out/(h+'-transfer.json')) for h in ('native','web')}))
    print('PASS M11 entry, Spirals labels and links on both hosts')


if __name__=='__main__':
    target=Path(sys.argv[1])
    {'verify':validate,'finish':finish,'require':require,'transfer':transfer}[sys.argv[2]](target)
