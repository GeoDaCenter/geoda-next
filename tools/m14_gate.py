"""Verify data management, fields, spatial joins, durable layers and Arrow streaming."""
from copy import deepcopy
from pathlib import Path
from math import isclose
import sys
import statistics

from benchmark import check
from prepare import ROOT, digest
from multi_gate import read
from sustained import save
import m13_gate as previous

REF = ROOT/'tests/reference/data14-legacy.json'
FILES = ['m13', 'm14-start','native-transfer14','web-transfer14','performance',
         'performance-policy','batch14','tools14','native-data14','web-data14']
IMAGES = ['data14-'+k+'.png' for k in ('calculator','join','layer','setup')]


def close(a,b):
    return isclose(float(a),float(b),rel_tol=1e-12,abs_tol=1e-12)


def reference():
    metadata = read(REF)
    case = metadata['results']['Guerry']
    check(metadata['revision'] == previous.previous.REV and
          case['sha256'] == digest(ROOT/'assets/demo/Guerry.geojson'), 'wrong GeoDa reference')
    rows, graph = previous.reference()
    for k,r in case['rows'].items():
        values = [rows[j]['Litercy'] for j in [k]+graph[k]]
        expected = dict(count=len(values),sum=sum(values),avg=statistics.mean(values),
                        median=statistics.median(values),stddev=statistics.pstdev(values),
                        ratio=rows[k]['Crm_prs']/rows[k]['Litercy'])
        check(all(close(r[a],b) for a,b in expected.items()), 'original operations '+k)
    check(len(case['rows'])==85 and sum(r['count'] for r in case['rows'].values())==505,
          'spatial join reference domain')
    return rows,graph,case['rows']


def engine(result, rows, graph, ref):
    ids = sorted(rows)
    check(len(result['joins'])==12 and len(result['fields'])==5 and result['intact']==85
          and len(set(result['rejected']))==10 and result['finalTables']==['geoda'], 'case coverage')
    errors = {}
    for name, trial in result['joins'].items():
        check(trial['keys']==ids and len(trial['values'])==85, 'join keys '+name)
        delta = []
        for key,got in zip(ids,trial['values']):
            if name in ref[key]:
                target=ref[key][name]
            elif name in ('min','max'):
                values=[rows[x]['Litercy'] for x in [key]+graph[key]]
                target=(max if name=='max' else min)(values)
            else:
                target=rows[key]['Litercy'] if name in ('contains','covers') and key!='75' else 0
            check(close(got,target), 'join '+name+' '+key)
            delta.append(abs(got-target))
        errors[name]=max(delta)
    mean=statistics.mean(r['Litercy'] for r in rows.values())
    for name, trial in result['fields'].items():
        check(trial['keys']==ids and len(trial['values'])==85, 'calculator keys '+name)
        for key,got in zip(ids,trial['values']):
            x=rows[key]['Litercy']
            target=dict(doubled=x*2,delta=x-mean,cast=x,flag=x>40,
                        missing=None if key=='75' else rows[key]['Dprtmnt'])[name]
            check((type(got)==type(target) and got==target) if name in ('flag','missing')
                  else close(got,target), 'calculator '+name+' '+key)
    check(result['paging']==dict(rows=2061,preview=100,ordered=True)
          and [r['id'] for r in result['subset']['features']]==['55','25','39']
          and result['point']['features'][0]['id']=='75' and not result['detached']['linked'],
          'layer export and key handling')
    return errors


def ui(record, rows, ref):
    report = record['report']
    ids=sorted(rows)
    check(record['passed'] and report['tables']==[['geoda'],['geoda','overlay'],['areas','geoda'],['geoda']],
          'import, rename and drop temporary table')
    for name in ('ratio','avg','count'):
        check([k for k,v in report[name]]==ids and all(close(v,ref[k][name]) for k,v in report[name]),
              'UI preview '+name)
    check([r[0] for r in report['derived']]==ids and [r[0] for r in report['geometry']]==ids,
          'SQL layer keys')
    for k,x,y,ratio,avg in report['derived']:
        check(close(x,rows[k]['Litercy']) and close(y,rows[k]['Crm_prs']) and
              close(ratio,ref[k]['ratio']) and close(avg,ref[k]['avg']), 'persisted fields '+k)
    check('CrimeRatio' in report['fields'] and 'LocalMean' in report['joinFields']
          and set(report['layerFields'])=={'Litercy','Crm_prs','CrimeRatio','LocalMean'}
          and 'Matches' in report['linkFields'], 'table schema')
    check(len(record['project'])==2 and record['project'][1]['name']=='Literacy summary'
          and all(l['rows']==85 and l['visible'] for l in record['project']) and record['original']==['75'],
          'active and inactive selections')
    scatter='01 15 16 17 31 32 33 38 42 45 47 59 61 64 69 71 76 79 89'.split()
    bins={k:min(7,(r['Litercy']-12)*8//62) for k,r in rows.items()}
    expected=dict(preview=['75'],scatter=scatter,computed=scatter,join=['01'],map=['75'],
                  joined=['75'],inherited=['75'],histogram=[k for k in ids if bins[k]==2],
                  secondLayer=['02'],savedLayer=['02'])
    for view,keys in expected.items():
        check(record['links'][view]==dict(keys=keys,bins=[sum(bins[k]==i for k in keys) for i in range(8)]),
              'selection '+view)


def stream(batch):
    check(batch['passed'], 'batch adapters')
    result={}
    for sample,n,m,selected in [('Guerry',85,1,85),('Points',100000,13,49990),('Double',200000,25,99980)]:
        native=batch['native'][sample]
        heap=native['heap']
        wasm=batch['wasm'][sample]
        check(native['row']==wasm['row'] and native['row'][:4]==[n,n,n,selected]
              and int(native['row'][4])>0 and wasm['transferred'], 'row, key, attribute and WKB checksums')
        check(heap['batches']==wasm['batches']==m and heap['rows']==wasm['rows']==n
              and heap['maxRows']==wasm['maxRows']==min(n,8192)
              and 0 < heap['maxPageBytes']==wasm['maxPageBytes'] <= 2**21, 'batch sizes')
        if m>1:
            check(0 < heap['streamHeapPeakBytes'] < heap['fullHeapPeakBytes']/5, 'export memory')
        result[sample]=heap
    return result


def verify(out):
    rows,graph,ref=reference()
    desktop,web=[read(out/(h+'-data14.json')) for h in ('native','web')]
    check(desktop['report']==web['report'] and desktop['links']==web['links']
          and web['worker']['dedicated'] and web['worker']['wasm'] and web['byteIdentical']
          and web['restored']==['02'], 'linked UI or project mismatch')
    for case in (desktop,web):
        ui(case,rows,ref)
    pair=read(out/'tools14.json')
    check(pair['passed'] and pair['native']==pair['web'], 'different SQL data tools')
    errors=engine(pair['native'],rows,graph,ref)
    batch=read(out/'batch14.json')
    peaks=stream(batch)
    for issue in ['key','value','bins','memory','digest']:
        item=deepcopy(web)
        pages=deepcopy(batch)
        if issue=='key':
            item['report']['avg'][1][0]='75'
        elif issue=='value':
            item['report']['derived'][0][3]='0'
        elif issue=='bins':
            item['links']['secondLayer']['bins'][0]+=1
        elif issue=='memory':
            pages['native']['Double']['heap']['streamHeapPeakBytes']=32970240
        else:
            pages['wasm']['Points']['row'][4]='0'
        try:
            ui(item,rows,ref)
            stream(pages)
        except ValueError:
            continue
        raise ValueError('failed to reject '+issue)
    print('PASS M14 Data Manager, 85 rows, 505 matches, 10 linked states and bounded Arrow exports')
    return dict(joinErrors=errors,export=peaks,links=len(web['links']),negativeControls=5)


def summary(out):
    previous.require(out)
    entry=read(out/'m14-start.json')
    check(entry['passed'] and entry['m13SHA256']==digest(out/'m13.json') and
          all(digest(out/(k+'.json'))==v for k,v in entry['evidence'].items()), 'M14 entry')
    return dict(stage='M14',passed=True,referenceSHA256=digest(REF),**verify(out),
                evidence={k:digest(out/(k+'.json')) for k in FILES},
                screenshots={k:digest(out/k) for k in IMAGES})


def finish(out):
    save(out/'m14.json',summary(out))


def require(out):
    check(summary(out)==read(out/'m14.json'), 'M14 evidence')
    print('PASS M14')


def advance(out):
    require(out)
    data=read(out/'dissolve15.json')
    check(data['passed'] and data['native']==data['web'], 'M15 dissolve engines')
    result=data['native']
    rows,_=previous.reference()
    groups=sorted(set(r['Region'] for r in rows.values()))
    check(len(result)==len(groups)==5 and [r['region'] for r in result]==groups, 'region keys')
    for record in result:
        members=[k for k,v in rows.items() if v['Region']==record['region']]
        check(record['members']==members and record['count']==len(members) and
              close(record['mean'],statistics.mean(rows[k]['Litercy'] for k in members)) and
              record['valid'] and record['type'] in ('Polygon','MultiPolygon'),
              'dissolved geometry or attributes')
    save(out/'m15-start.json',dict(stage='M15 entry',passed=True,regions=groups,
         counts=[r['count'] for r in result],m14SHA256=digest(out/'m14.json'),
         evidence={'dissolve15':digest(out/'dissolve15.json')}))
    print('PASS M15 entry, five regional polygons and 85 source members')


if __name__=='__main__':
    {'verify':verify,'finish':finish,'require':require,'advance':advance}[sys.argv[2]](Path(sys.argv[1]))
