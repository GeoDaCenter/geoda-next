"""M12 release checks and automatic cross-sample max-p transfer exercise."""
from pathlib import Path
import math
import sys

from benchmark import check
from prepare import ROOT,digest
from multi_gate import read
from sustained import save
import m11_gate as previous
from m10_gate import hosts,controls,linked,keys,verify_case,REV,REF
import azp,azp_initial_labels,azp_constraints,maxp_constraints,tsne_ui,moving_brush

FILES=['native-regions','web-regions','native-brush12','web-brush12','tsne12','m11',
       'm12-start','m12-guide','performance','native-bounds','web-bounds']
SOURCES=['azp12','maxp12','brush12','highlight12']


def hashes(out):
    return {name:digest(out/(name+'.json')) for name in FILES}


def references():
    return {name:digest(REF/name) for name in [*(s+'-legacy.json' for s in SOURCES),
                                               'guerry-legacy.json','tsne-legacy.json','tsne11-legacy.json']}


def trace(out):
    ref=read(REF/'brush12-legacy.json')
    check(ref['revision']==REV and ref['observers']==3,'brush reference version')
    for key,p in moving_brush.INPUTS.items():
        check(ref['inputs'][key]==digest(p), 'changed brush fixture '+p.name)
    a,b=[read(out/(h+'-brush12.json')) for h in ('native','web')]
    w=b['worker']
    check(a['passed'] and b['passed'] and a['windows']==6 and w['dedicated'] and w['wasm'] and not w['restarts'],
          'brush windows')
    expected=ref['records']
    check(len(expected)==len(a['records'])==len(b['records'])==126,'brush trace length')
    for i,(actual,web,want) in enumerate(zip(a['records'],b['records'],expected)):
        for entry,host,epsilon in [(actual,'desktop',1e-5),(web,'web',.0005)]:
            label=f"{host} {want['kind']} {i} {want['phase']}"
            for field in ['kind','active','phase','bins','keys']:
                check(entry[field]==want[field],f"{label} {field} {entry[field]} vs {want[field]}")
            check(entry['table']==sorted(want['keys']), label+' visible rows')
            rect,box=entry['box'],want['box']
            check(rect is None if box is None else rect and len(rect)==4 and all(
                abs(x-y)<epsilon for x,y in zip(rect,box)),label+' box '+str(rect)+' vs '+str(box))
    summary=[]
    for i in range(0,126,21):
        seq=expected[i:i+21]
        check(seq[3]['box']==seq[2]['box'] and seq[3]['box']!=seq[10]['box'] and
              seq[10]['keys']==seq[13]['keys'] and seq[13]['box']==seq[10]['box']
              and len({tuple(s['keys']) for s in seq[5:10]})>=4 and not seq[20]['keys'],
              'degenerate movement')
        summary.append(dict(view=seq[0]['kind'],counts=[len(e['keys']) for e in seq],
                            held=seq[3]['box'],moved=seq[10]['box']))
    check(len(set(a['view'] for a in summary))==6,'brush views')
    print('PASS 126 states including 6 continuous linked brushes and cancellation')
    return summary


def audit(r):
    m=r['output']['metrics']
    rows=list(map(list,zip(*[m[k] for k in ['sizes','lowerSums','upperSums'] if k in m])))
    check(r['audit']==rows and len(rows)==len(m['sizes']),'visible region constraints')
    members=[key for key,g in zip(r['output']['keys'],r['output']['values']) if g==len(rows)]
    check(members==r['lastRegion']['keys'] and sum(r['lastRegion']['bins'])==len(members),
          'last region to histogram and table')


def regions(out):
    refs=read(REF/'highlight12-legacy.json')
    check(refs['revision']==REV and refs['observers']==3 and len(refs['events'])==8 and
          refs['fixture']==digest(ROOT/'assets/demo/Chicago.geojson'),'reference regions')
    records=hosts(out,'regions',2,8)
    trials=[]
    for method,menu,n,module in [('azp','AZP',5,azp_constraints),('maxp','max-p',3,maxp_constraints)]:
        path=REF/(method+'12-legacy.json')
        data=read(path)
        check(data['revision']==REV and len(data['cases'])==n and digest(path)==refs['references'][path.name],
              method+' trials')
        for j,c in enumerate(data['cases']):
            i=len(trials)
            r=records[i]
            controls(r,method,'Chicago',['Clusters',menu],c)
            verified=verify_case(module.check,method,c,r['output'])
            m=r['output']['metrics']
            for name in ['initialSS','withinSS']:
                check(abs(c[name]-m[name])<1e-9,method+' '+name)
            audit(r)
            targets=refs['events'][i]
            linked(r,targets[0])
            check([r[k]['keys'] for k in ['group','table','fromRow','lastRegion']]==targets,
                  'GeoDa highlight observer')
            if j==n-1:
                check(r.get('infeasible')=='Check minimum size, number of regions and minimum bound',
                      'infeasible case must explain the invalid constraints and clear stale results')
            trials.append(dict(method=method,settings=c['options'],metrics=m,comparison=verified,
                               selected=len(targets[0]),last=len(targets[-1]),
                               error=r.get('infeasible')))
    print('PASS five AZP and three max-p constrained region trials')
    return trials


def validate(out):
    return trace(out),regions(out)


def require_previous(out):
    previous.require(out)
    entry=read(out/'m12-start.json')
    check(entry['passed'] and entry['m11SHA256']==digest(out/'m11.json') and
        all(entry['evidence'][h]==digest(out/(h+'-bounds.json')) for h in ('native','web')),'M12 entry')
    guide=read(out/'m12-guide.json')
    check(guide['passed'] and guide['comparisons']==39 and
          guide['bundled']==guide['measured']==read(out/'m11-guide.json')['measured'],'M12 workbook')
    check(tsne_ui.verify(out)==read(out/'tsne12.json'),'strict t-SNE evidence')


def finish(out):
    require_previous(out)
    brushes,trials=validate(out)
    save(out/'m12.json',dict(stage='M12',passed=True,revision=REV,brushes=brushes,events=126,
         trials=trials,negativeControls=8,infeasible=2,regionEvents=32,
         workbookSHA256=digest(out/'m12-classroom.html'),references=references(),evidence=hashes(out)))
    print('PASS M12. Starting max-p transfer to Guerry.')


def require(out):
    require_previous(out)
    m=read(out/'m12.json')
    brushes,trials=validate(out)
    check(m['brushes']==brushes and m['trials']==trials,'mismatched selection or partition evidence')
    check(m['passed'] and m['stage']=='M12' and m['evidence']==hashes(out) and
          m['references']==references() and m['workbookSHA256']==digest(out/'m12-classroom.html')
          and len(m['trials'])==m['negativeControls']==8 and m['events']==126,'M12 evidence')


def advance(out):
    require(out)
    r,=hosts(out,'transfer12',1,1)
    audit(r)
    opts=read(ROOT/'apps/shared/extensions.json')['maxp']['options']
    controls(r,'maxp','Guerry',['Clusters','max-p'],dict(x=['Litercy','Crm_prs'],
             options=dict(opts,minSize=7,starts=12,seed=42,transform='range')))
    ids=keys('Guerry')
    labels=r['output']['values']
    check(r['method']=='maxp' and r['sample']=='Guerry' and r['params']['minSize']=='7' and
          r['params']['transform']=='range' and r['fields']==['Litercy','Crm_prs'] and
          ids==r['output']['keys'] and r['map']==labels and r['infeasible'],'max-p transfer parameters')
    graph=read(REF/'guerry-legacy.json')['cases']['queen']['neighbors']
    k=r['output']['metrics']['regions']
    check(len(labels)==85 and 2<=k<=85//7 and set(labels)==set(range(1,k+1)),'max-p labels')
    ss=0
    with azp_initial_labels.fixture('Guerry'):
        for j in range(1,k+1):
            rows={i for i,v in enumerate(labels) if v==j}
            seen=set()
            todo=[min(rows)]
            while todo:
                i=todo.pop()
                if i not in seen:
                    seen.add(i)
                    todo.extend(({ids.index(x) for x in graph[i]}&rows)-seen)
            check(seen==rows and len(rows)==r['audit'][j-1][0]>=7,'Guerry connectivity')
            for name in r['fields']:
                col=[row['properties'][name] for row in azp.ROWS]
                mean=math.fsum(col[i] for i in rows)/len(rows)
                ss+=math.fsum(((col[i]-mean)/(max(col)-min(col)))**2 for i in rows)
    check(abs(ss-r['output']['metrics']['withinSS'])<1e-9,'Guerry max-p objective')
    linked(r,[key for key,g in zip(ids,labels) if g==1])
    save(out/'m13-start.json',dict(stage='M13 entry',passed=True,sample='Guerry',regions=k,
        sizes=r['output']['metrics']['sizes'],independentSS=ss,m12SHA256=digest(out/'m12.json'),
        evidence={h:digest(out/(h+'-transfer12.json')) for h in ('native','web')}))
    print('PASS M13 entry, Guerry regions',k)


if __name__=='__main__':
    {'verify':validate,'finish':finish,'require':require,'advance':advance}[sys.argv[2]](Path(sys.argv[1]))
