"""M15. Recheck spatial results, membership, GUI evidence and sustained stability."""
from copy import deepcopy
from pathlib import Path
from collections import Counter
import sys

from benchmark import check
from prepare import ROOT, digest
from multi_gate import read, summarize
from sustained import save
from m8_gate import stability, ALTERNATING
import m14_gate as previous

REF = ROOT / 'tests/reference/spatial15-legacy.json'
FILES = ['m14','m15-start','spatial15','native-data15','web-data15','native-large15',
         'web-large15','performance','performance-policy','native-damage15']
IMAGES = ['data15-'+name+'.png' for name in ('setup','aggregate','buffer','dissolve')]
SHAPES = dict(dissolve=5,buffer=85,clip=31,intersect=31,union=112,aggregate=85)


def verify_engine(result, ref, source, joins):
    check({name:len(result[name]) for name in SHAPES}==SHAPES, 'operation sizes')
    check(result['all']==[1,85,85] and result['tables']==['geoda','mask'] and
          len(set(result['rejected']))==11, 'engine cleanup and invalid inputs')
    metric=result['metric']
    check(metric['count']==85 and 994 < metric['nearest'] <= metric['farthest'] < 1006,
          '1 km projection')
    check(result['points']['clip']==result['points']['intersect'] and
          len(result['points']['buffer'])==85, 'point geometry')
    for row in result['dissolve']:
        group=row['id']
        members=sorted(k for k,r in source.items() if r['Region']==group)
        stats=ref['stats'][group]
        check(row['keys']==members and len(members)==row['count']==17 and
              previous.close(row['avg'],stats['avg']) and
              all(result['statistics'][fn][group]==stats[fn] for fn in ('count','sum','min','max')),
              'GeoDa dissolve statistics and source membership')
    check([row['id'] for row in result['aggregate']]==sorted(source) and
          all(previous.close(row['avg'],joins[row['id']]['avg']) for row in result['aggregate']),
          'GeoDa spatial aggregation')
    errors={}
    for name,targets in [('dissolve',['dissolve']),('buffer',['buffer']),
                         ('clip',['intersection']),('intersect',['intersection']),
                         ('union',['left','right','intersection'])]:
        expected={(target,key):v for target in targets for key,v in ref[target].items()}
        actual={(r.get('part',targets[0]),r['id']):r for r in result[name]}
        check(expected.keys()==actual.keys(),name+' dropped keys')
        for axis in ('area','x','y'):
            error=max(abs(actual[k][axis]-v[axis]) for k,v in expected.items())
            check(error < (1e-8 if name=='buffer' else 1e-10),name+' '+axis)
            errors[name+'.'+axis]=error
    return errors


def verify_ui(native, web, source, joins, reference):
    check(native['passed'] and web['passed'] and web['byteIdentical'] and web['restored']==['75']
          and web['worker']['dedicated'] and not web['worker']['restarts'], 'host or project')
    check(all(native[k]==web[k] for k in ['project','links','report']), 'host UI mismatch')
    check([(l['name'],l['active'],l['rows']) for l in web['project']]==
          [('Guerry',True,85),('Literacy regions',False,5)], 'layer stack')
    r=web['report']
    for name in ('clip','buffer','aggregate'):
        check([a[0] for a in r[name]]==sorted(source) and all(a[2]==1 for a in r[name]),name+' preview')
    check(all(previous.close(a[3],joins[a[0]]['avg']) for a in r['aggregate']), 'aggregate UI')
    check(len(r['intersect'])>=85 and r['intersect']==r['union'], 'self-overlay UI')
    check([a[0] for a in r['dissolve']]==sorted(reference['stats']) and
          all(a[2]==17 and previous.close(a[3],reference['stats'][a[0]]['avg']) for a in r['dissolve']),
          'dissolve UI')
    check(r['added']==dict(name='Local literacy',rows=85,selected=['01']) and
          r['removed']==dict(name='Guerry',rows=85,selected=['01']) and
          r['regions']==dict(name='Regions',rows=5,selected=['feature:2']) and
          r['renamed']==web['regions']==dict(name='Literacy regions',rows=5,selected=['feature:2']),
          'inheritance, removal or rename')
    east=sorted(k for k,v in source.items() if v['Region']=='E')
    scatter='01 15 16 17 31 32 33 38 42 45 47 59 61 64 69 71 76 79 89'.split()
    expected=dict(buffer=['75'],scatter=scatter,clip=['01'],map=['75'],aggregate=['01'],
                  removed=['01'],dissolve=east,original=east,paris=['75'])
    for name,keys in expected.items():
        hist=Counter(min(7,(source[k]['Litercy']-12)*8//62) for k in keys)
        check(web['links'][name]==dict(keys=keys,bins=[hist[i] for i in range(8)]),name+' brush')
    return len(expected)


def verify_large(native, web):
    check(native['passed'] and web==dict(native,byteIdentical=True) and native['bytes']>64*1024**2
          and native['rows']==120000 and native['last']=='feature:120000'
          and native['displayed']==100000 and native['preview']==100 and native['selected']==1,
          'full result vs preview, project restore or selection')
    return native['bytes']


def verify(out):
    source,_,joins=previous.reference()
    reference=read(REF)
    check(reference['revision']==read(previous.REF)['revision'] and
          reference['sourceSHA256']==digest(ROOT/'assets/demo/Guerry.geojson'), 'GeoDa source')
    ref=reference['rows']
    engine=read(out/'spatial15.json')
    check(engine['passed'], 'spatial engines')
    errors={h:verify_engine(engine[h],ref,source,joins) for h in ('native','web')}
    ui=[read(out/(h+'-data15.json')) for h in ('native','web')]
    links=verify_ui(*ui,source,joins,ref)
    large=[read(out/(h+'-large15.json')) for h in ('native','web')]
    size=verify_large(*large)
    def reject(fn,*args):
        try:
            fn(*args)
        except ValueError:
            return
        raise ValueError('M15 accepted invalid evidence')
    for method,field,value in [('dissolve','keys',[]),('aggregate','avg',0),('union','area',0)]:
        bad=deepcopy(engine['web'])
        bad[method][0][field]=value
        reject(verify_engine,bad,ref,source,joins)
    bad=deepcopy(ui[1])
    bad['links']['dissolve']['keys'].pop()
    reject(verify_ui,bad,bad,source,joins,ref)
    reject(verify_large,*[dict(r,rows=100000) for r in large])
    print('PASS M15 spatial operations, grouped brush and 120000-row project')
    return dict(operations=SHAPES,errors=errors,links=links,largeBytes=size,negativeControls=5)

def performance(out):
    damage=read(out/'native-damage15.json')
    check(damage['passed'] and damage['sourceRows']==100000 and damage['windows']==23 and
          damage['warmups']==[2,3,6] and damage['originalFrames']==46 and damage['additionalFrames']==69
          and all(len(damage['sha256'][s])==23 for s in ('wide','first-delta','last-delta')),
          'incremental texture comparison')
    perf=read(out/'performance.json')
    policy=read(out/'performance-policy.json')
    check(policy['fullSHA256']==digest(out/'performance.json') and perf['passed'] and perf['full']
          and (perf['rows'],perf['hz'],perf['seconds'])==(100000,60,60), 'performance provenance')
    trials=perf['trials']
    check([(r['host'],r['trial']) for r in trials]==ALTERNATING and
          all(r['inputs']==3600 for r in trials), 'six timed trials')
    study=stability(trials)
    summary=summarize(trials)
    check(summary==perf['heterogeneous'] and study==perf['stability'], 'timing summary')
    for host in ('desktop','web'):
        check(study[host]['stable'],host+' stability '+str(study[host]))
    old=read(ROOT/'docs/next/results/m13/performance.json')['heterogeneous']
    check(summary['web']['p95']<=old['web']['p95'],'Web P95 must recover to M13')
    return dict(summary=summary,stability=study)


def summary(out):
    previous.require(out)
    entry=read(out/'m15-start.json')
    check(entry['passed'] and entry['m14SHA256']==digest(out/'m14.json') and
          all(digest(out/(k+'.json'))==v for k,v in entry['evidence'].items()),'M15 entry')
    return dict(stage='M15',passed=True,referenceSHA256=digest(REF),**verify(out),
                **performance(out),evidence={k:digest(out/(k+'.json')) for k in FILES},
                screenshots={k:digest(out/k) for k in IMAGES})


def finish(out):
    save(out/'m15.json',summary(out))


def require(out):
    check(read(out/'m15.json')==summary(out),'M15 evidence')
    print('PASS M15 including both stability checks')


def advance(out):
    require(out)
    package=read(out/'package16.json')
    ref=read(REF)['rows']
    check(package['passed'] and package['native']==package['web'] and
          [row[0] for row in package['web']]==sorted(ref['stats']), 'GPKG round trip')
    for region, n, mean, valid, area in package['web']:
        check(n==17 and previous.close(mean,ref['stats'][region]['avg']) and valid and
              abs(area-ref['dissolve'][region]['area'])<1e-9, 'GPKG region '+region)
    save(out/'m16-start.json',dict(stage='M16 entry',passed=True,format='GeoPackage',features=5,
         m15SHA256=digest(out/'m15.json'),evidence={'package16':digest(out/'package16.json')}))
    print('PASS M16 entry, five exported regions re-imported on both engines')


if __name__=='__main__':
    {'verify':verify,'performance':performance,'finish':finish,'require':require,
     'advance':advance}[sys.argv[2]](Path(sys.argv[1]))
