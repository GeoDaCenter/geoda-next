"""Desktop and Web textbook exercises. Replay is offline, UI capture is explicit."""
from copy import deepcopy
from pathlib import Path
import sys

from benchmark import check
from book17_gate import INDEX, Reports, close
from multi_gate import read
from prepare import ROOT, digest
from sustained import save

NAMES = ['native-visit18','web-visit18','geometry18','assign18','brush17','export17','sne18']
IMAGES = ['centroid18','mean18','tree18','thiessen18','mds18']


def editing(r):
    item=r['native-visit18']
    check(item['variables']==dict(date='2020-12-11 23:45:00',longitude='-87,6482',
          edited=['12130750','12.25'],selected='0'), 'source ID and display format')
    check(item['exported']==['38']==[item['thiessen']['key']], 'one selected polygon')
    report=r['export17']
    for host in ('native','web'):
        files=report[host]['files']
        check({f:v['rows'] for f,v in files.items()}=={
          **{'November.'+s:207 for s in ['geojson','zip','gpkg','csv','dbf']},
          'Communities.zip':77,'Communities.gpkg':77}, 'file formats')
        checks=report['independent']['hosts'][host]
        check(len(report[host]['negative'])==6 and checks['communityPolygons']==77 and
              checks['november']==207 and checks['pointErrorDegrees']<1e-7,'independent GDAL read')
    brush=r['brush17']
    check((brush['rows'],brush['gestures'],brush['checks'],brush['flagsPages'])==(1412,6,42,630) and
          brush['cases']==[[0,'rectangle',11,44],[0,'circle',24,10],[0,'line',18,19],
                           [1,'rectangle',11,40],[1,'circle',24,10],[1,'line',19,19]], 'brush cases')
    return dict(files=14,gestures=6,checks=42)


def geometry(r):
    item=r['native-visit18']
    g=r['geometry18']
    ref=g['reference']
    check(g['sha256']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and g['epsg']==32616 and
          g['areas']==g['sites']==g['cells']==77 and g['edges']==76 and
          g['numericComparisons']>200000 and g['tolerance']==1e-6, 'geometry parity')
    check(g['gwt']==dict(id='GEOID',links=152) and g['linked']==['35','4','31'],'GWT and IDs')
    check(max(ref['maxErrorMeters'].values())<.002 and max(ref['coverError'],ref['overlap'])<1e-10
          and close(ref['length'],189111.59898,.002), 'GEOS, PROJ and SciPy comparison')
    for k,key in [('centroid','35'),('mean','36'),('tree','37'),('thiessen','38')]:
        check(item[k]['key']==key and item[k]['count']==77 and item[k]['epsg']==32616, 'linked '+k)
    check(item['tree']['edges']==76 and item['tree']['field']==g['gwt']['id']
          and item['thiessen']['cells']==77 and len(item['centroid']['values'])==2 and
          all(close(x,y,.002) for x,y in zip(item['centroid']['values'],ref['firstCentroid'])),
          'saved coordinates and derived geometry')
    a=r['assign18']
    check(a['unmatched']==['12008441','12202245','12206880'] and len(set(a['different']))==30 and
          not set(a['different']).intersection(a['unmatched']), 'source attributes vs spatial assignment')
    check(a['hosts']['native']==a['hosts']['web'] and a['hosts']['native']['assigned']==1409 and
          a['hosts']['native']['total']==1409 and a['hosts']['native']['error']<1e-8,'point-in-polygon')
    return dict(centers=77,cells=77,edges=76,assigned=1409,unmatched=3)


def dimensions(r):
    m=r['native-visit18']['mds']
    check(m['keys']==['1'] and len(m['fields'])==10 and m['pair']==m['saved'] and
          len(m['pair'])==2 and all(close(x,y,1e-9) for x,y in zip(m['pair'],[2.2624437864,.4333050734])),
          'classic scaling GUI and table')
    return dict(fields=len(m['fields']),saved=m['saved'])


def embedding(r):
    s=r['sne18']
    check(s['nativeWasmIdentical'] and s['rows']==261 and s['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson')
          and s['duplicates']==[[89,159],[25,253]] and s['uniqueControl']['rows']==259 and
          s['uniqueControl']['cppExact'] and s['controls']['presets']==4,'t-SNE data and duplicate control')
    for n,(p,t,m,kl,rank) in enumerate([(30,.5,250,.721722,.629770),(30,0,250,.693947,.678491),
                                       (50,.5,250,.545295,.676645),(50,.5,100,.564248,.663466)]):
        case=s['cases'][str(n)]
        o=case['options']
        metrics=case['metrics']
        check((o['perplexity'],o['theta'],o['switch'],o['seed'],metrics['iterations'])==(p,t,m,12345,5000)
              and close(metrics['kl'],kl,1e-6) and close(metrics['rank'],rank,1e-6), 't-SNE preset '+str(n))
    check(s['smacofEndpoints']['textbook']==[10.44,28.38] and
          s['selectedSlots']==[10,24,66,93,114,183,184] and
          s['saved']==['V1tsne','V2tsne','card','cpval'], 'neighbors and writeback')
    return dict(presets=4,rows=261,cppExactRows=259,fullSampleCppExact=False)


CASES=[
  ('1/2','2.4.1.1 2.4.1.2 2.4.1.3 2.5.3 2.5.4.1',editing),
  ('1/3','3.2.3 3.3.1 3.3.1.1 3.3.2 3.3.2.1 3.4.2 3.7.1 3.7.2',geometry),
  ('2/3','3.2.2 3.2.2.1',dimensions),
  ('2/4','4.4.2.1 4.4.2.2 4.4.2.3 4.4.3.1 4.5.1 4.5.2',embedding),
]


changes=[('brush17',['cases',2,3],0,editing),('geometry18',['edges'],75,geometry),
        ('assign18',['unmatched',2],'38',geometry),('native-visit18',['mds','saved',1],0,dimensions),
        ('sne18',['cases','0','options','theta'],.4,embedding)]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,changes,'visit18')


def run_gate(folder,names,images,cases,changes,ui,equal=lambda a,b:a==b,*,legacy_case=None):
    # Select the contract once for the original inputs and every negative control.
    def evaluate(case, data):
        return case(data, legacy=True) if case is legacy_case else case(data)

    reports=Reports(folder,names)
    check(all(o['passed'] is True for o in reports.values()),'missing result')
    check(equal(reports['native-'+ui],reports['web-'+ui]),'host UI differences')
    index=read(INDEX)
    results={}
    for chapter,ids,case in cases:
        sections=[chapter[0]+'/'+s for s in ids.split()]
        check(all(s in index for s in sections),'unknown section')
        results[chapter]=dict(sections=sections,result=evaluate(case,reports))
        print('PASS',chapter,case.__name__)
    for name,keys,bad,case in changes:
        copy=deepcopy(reports)
        target=copy[name]
        for k in keys[:-1]:
            target=target[k]
        target[keys[-1]]=bad
        try:
            evaluate(case,copy)
        except ValueError:
            continue
        raise ValueError('missed mutation '+name)
    return dict(passed=True,scope='selected textbook exercises',checks=results,negativeControls=len(changes),
                evidence={k:digest(folder/(k+'.json')) for k in names},
                screenshots={k:digest(folder/(k+'.png')) for k in images})


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book18.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book18.json'),'changed book18 evidence')
