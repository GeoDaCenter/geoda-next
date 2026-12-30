"""M11 linked UI, pinned legacy solvers and independent capacity assertions."""
import math
from pathlib import Path
import sys
from benchmark import check
from prepare import ROOT, digest
from sustained import save
from multi_gate import read
import m10_gate as prior
import azp
import azp_initial_labels
import spectral_large_sample
import tsne_large_sample

FILES = ['lessons11','azp11','spectral11','tsne11']
REF = prior.REF
DEMO = ROOT/'assets/demo'
SCHEDULE = {'fdr':('Guerry',1,3),'medoids':('Chicago',2,3),'counties':('Counties',1,1),
            'places':('Places',1,4),'panel':('CountyPanel',1,2)}
EVIDENCE = [h+'-'+s for s in SCHEDULE for h in ('native','web')]+['m10','m11-start','azp-scale','spectral-scale','performance','m11-guide']


def reference():
    refs={k:read(REF/(k+'-legacy.json')) for k in FILES}
    a=refs['lessons11']
    check(all(v['revision']==prior.REV for v in refs.values()),'legacy revision')
    for sample in ['Chicago','Guerry']:
        check(a[sample.lower()]==digest(DEMO/(sample+'.geojson')),'lesson input')
    check(refs['tsne11']['fixture']==digest(DEMO/'CountyPanel.geojson'),'county coordinates')
    places=DEMO/'populated_places_simple.geojson'
    check(refs['spectral11']['sha256']==digest(places),'places input')
    original=read(places)['features']
    clipped=read(DEMO/'Places.geojson')['features']
    check(len(original)==len(clipped)==1251 and all(
        str(f['properties']['ne_id'])==g['id'] and
        all(f['properties'][k]==g['properties'][k] for k in ['longitude','latitude'])
        for f,g in zip(original,clipped)),'analysis columns changed during projection')
    return [*a['cases'][:3], *a['cases'][3:],
            *(dict(c,method='azp') for c in refs['azp11']['cases']),
            *(dict(c,sample='Places',method='spectral') for c in refs['spectral11']['cases']),
            *(dict(c,sample='CountyPanel',method='tsne') for c in refs['tsne11']['cases'])]


def lesson(c,result):
    if c['values']!=result['values']:
        raise ValueError('Reference classes')
    metrics=result['metrics']
    if c['method']=='inference':
        alpha=c['options']['alpha']
        n=len(c['p'])
        if (len(result['probabilities'])!=n or any(abs(a-b)>1e-11 for a,b in zip(c['p'],result['probabilities']))
            or metrics['tests']!=n or metrics['fdr']!=c['cutoff'] or metrics['bonferroni']!=alpha/n
            or metrics['significant']!=c['values'].count(1)
            or metrics['最小可达 p']!=1/(1+c['options']['permutations'])
            or result['warning']!=(metrics['最小可达 p']>c['cutoff'])):
            raise ValueError('FDR inference')
        return dict(tested=n,significant=metrics['significant'],cutoff=c['cutoff'])
    keys=prior.keys(c['sample'])
    if (result['representatives']!=[keys[i] for i in c['medoids']] or
        metrics['sizes']!=[c['values'].count(i+1) for i in range(c['options']['k'])] or
        abs(metrics['cost']-c['cost'])>1e-10 or metrics['swaps']<1):
        raise ValueError('FastPAM medoids or objective')
    return dict(matched=len(keys),costError=abs(metrics['cost']-c['cost']),medoids=result['representatives'])


def validate(out):
    refs=reference()
    check(len(refs)==sum(q[2] for q in SCHEDULE.values())==13,'trials')
    trials=[]
    for stage,(sample,windows,n) in SCHEDULE.items():
        for r in prior.hosts(out,stage,windows,n):
            c=refs[len(trials)]
            name=c['method']
            menu={'inference':['Space','Inference Settings'],'pam':['Clusters','K Medoids'],
                  'azp':['Clusters','AZP'],'spectral':['Clusters','Spectral'],'tsne':['Clusters','t-SNE']}[name]
            check(sample==c['sample'],'sample order')
            prior.controls(r,name,sample,menu,c)
            output=r['output']
            func={'tsne':tsne_large_sample.check,'spectral':spectral_large_sample.check,'azp':azp_initial_labels.check}.get(name,lesson)
            verified=prior.verify_case(func,name,c,output)
            keys=prior.keys(sample)
            if name=='tsne':
                wanted=[k for k,x in zip(keys,output['values']) if x>=0]
            else:
                group=1 if 1 in c['values'] else 2
                wanted=[k for k,x in zip(keys,c['values']) if x==group]
            prior.linked(r,wanted)
            if name in ('pam','inference'):
                expected=sorted(c['medoids']) if name=='pam' else [i for i,p in enumerate(c['p']) if p<=c['options']['alpha']]
                check(r['secondary']['keys']==[keys[i] for i in expected] and
                      sum(r['secondary']['bins'])==len(expected),'medoid / unadjusted brush')
            trials.append(dict(method=name,sample=sample,x=c['x'],options=c['options'],rows=len(keys),selected=len(wanted),
                               comparison=verified,metrics=output['metrics']))
        print('PASS',stage,n,'UI trials',flush=True)
    return trials


def require_previous(out):
    prior.require(out)
    prev=read(out/'m10.json')
    entry=read(out/'m11-start.json')
    check(entry['passed'] and entry['matched']==300 and entry['m10SHA256']==digest(out/'m10.json'),'M11 entry')
    for h in ('native','web'):
        check(digest(out/(h+'-transfer.json'))==entry['evidence'][h],'Spirals trace')
    t=[c for c in prev['advanced'] if c['method']=='tsne']
    check(len(t)==3 and all(c['comparison']['comparison']=='coordinates' and
          c['comparison']['maxPointError']<=1e-5 and c['legacyGroupSymmetricDifference']==0
          for c in t),'Chicago t-SNE coordinate parity')
    spectrum=read(out/'spectral-scale.json')
    check(spectrum['passed'] and spectrum['rows']==100000 and spectrum['nativeSHA256']==spectrum['wasmSHA256']
          and spectrum['spec']['options']['neighbors']==16 and sum(spectrum['metrics']['sizes'])==100000
          and spectrum['inputSHA256']==digest(DEMO/'Points.geojson')
          and abs(spectrum['independentNCut']-spectrum['metrics']['ncut'])<1e-11,'100k spectral')
    scale=read(out/'azp-scale.json')
    check(scale['passed'] and scale['rows']==100000 and scale['connected']==64 and
          scale['nativeSHA256']==scale['wasmSHA256'] and
          abs(scale['independentSS']-scale['metrics']['withinSS'])<1e-7,'100k AZP')


def hashes(out):
    return {name:digest(out/(name+'.json')) for name in EVIDENCE}


def references():
    return {p.name:digest(p) for p in [*(REF/(k+'-legacy.json') for k in FILES),
                                      REF/'highlight11-legacy.json',REF/'guerry-legacy.json']}


def finish(out):
    require_previous(out)
    guide=read(out/'m11-guide.json')
    check(guide['passed'] and guide['comparisons']==31 and guide['bundled']==guide['measured']
          ==read(out/'m10-guide.json')['measured'],'M11 workbook')
    trials=validate(out)
    observers=read(REF/'highlight11-legacy.json')
    check(observers['revision']==prior.REV and observers['observers']==3 and len(observers['events'])==13,'observers')
    events=iter(zip(observers['events'],trials))
    for stage in SCHEDULE:
        for r in read(out/('native-'+stage+'.json'))['results']:
            (group,table,row),trial=next(events)
            diff=len(set(group)^set(r['group']['keys']))
            check(table==r['table']['keys'] and row==r['fromRow']['keys'],'original table selection')
            check(diff==trial['comparison'].get('legacyGroupSymmetricDifference',0),'legacy observer delta')
    save(out/'m11.json',dict(stage='M11',passed=True,revision=prior.REV,trials=trials,negativeControls=len(trials),
         workbookSHA256=digest(out/'m11-classroom.html'),referenceEvents=39,references=references(),evidence=hashes(out)))
    print('PASS M11. Starting constrained regionalization.')


def require(out):
    require_previous(out)
    m=read(out/'m11.json')
    check(m['passed'] and m['stage']=='M11' and len(m['trials'])==m['negativeControls']==13 and
          m['referenceEvents']==39 and m['workbookSHA256']==digest(out/'m11-classroom.html')
          and m['references']==references() and m['evidence']==hashes(out),'M11 evidence')


def advance(out):
    require(out)
    r,=prior.hosts(out,'bounds',1,1)
    labels=r['output']['values']
    ids=prior.keys('Chicago')
    check(labels==r['map'] and r['output']['keys']==ids and set(labels)=={1,2,3,4}
          and r['fields']==['unemprt','lt_high'] and r['params']['minSize']=='6'
          and r['params']['boundField']=='medinc' and r['params']['bound']=='200000'
          and r['params']['transform']=='range','AZP bounds')
    graph=azp.neighbors('queen')
    groups=[]
    for j in range(1,5):
        members={i for i,g in enumerate(labels) if g==j}
        total=sum(azp.ROWS[i]['properties']['medinc'] for i in members)
        seen=set()
        work=[min(members)]
        while work:
            i=work.pop()
            if i not in seen:
                seen.add(i)
                work.extend(graph[i]&members-seen)
        check(seen==members and len(members)>=6 and total>=200000,'infeasible group')
        groups.append(dict(size=len(members),sum=total))
    prior.linked(r,[k for k,v in zip(ids,labels) if v==1])
    save(out/'m12-start.json',dict(stage='M12 entry',passed=True,groups=groups,m11SHA256=digest(out/'m11.json'),
        evidence={h:digest(out/(h+'-bounds.json')) for h in ('native','web')}))
    print('PASS M12 entry',groups)


if __name__=='__main__':
    {'verify':validate,'finish':finish,'require':require,'advance':advance}[sys.argv[2]](Path(sys.argv[1]))
