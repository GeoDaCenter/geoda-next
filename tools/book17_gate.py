"""Sequential acceptance of the first textbook workflows, without displaying windows.

A passed exercise does not certify its siblings or all the features in its chapter.
The offline check only replays reports. Fresh UI capture is a separate operation.
"""
from collections import Counter
from copy import deepcopy
from pathlib import Path
from math import sqrt
from statistics import mean, stdev
import json
import sys

from benchmark import check
from multi_gate import read
from prepare import ROOT, digest
from sustained import save
from book16_gate import selections, LEGACY, features

INDEX = ROOT / 'tests/lessons/sections.json'
BOOK = ROOT / 'apps/shared/book-samples.json'
COUNTS = dict(Carjackings=1412, Ceara=184, Oaxaca=570, ItalyBanks=261, ChicagoCCA=77,
              ChicagoSDOH=791, Spirals=300)
NAMES = ['samples17','selection16','native-selection16','web-selection16','native-ui17',
         'calculator17','merge17','districts17','native-visit17','web-visit17','pca17','mds17','contributions17','neighbors17']
IMAGES = ['connect17','banks17','dissolve17','group17','data16-november']
CASES = {
    '1/1': ('1.2.1 1.3', 'Sample Data · seven examples'),
    '2/1': ('1.2', 'Sample Data · five examples'),
    '1/2': ('2.2.2 2.3.1 2.3.2 2.4.1.4 2.4.2.1 2.4.2.2 2.4.2.3 2.4.2.4 2.4.2.5 2.4.3 '
            '2.5.1.1 2.5.1.2 2.5.2', 'Points, grid, table, calculator, merge and selection'),
    '2/2': ('2.3.1 2.3.1.1 2.3.2.1 2.4.1 2.4.2 2.5.1', 'PCA · scores, maps and save'),
    '1/3': ('3.5.1 3.5.2', 'Chicago · district sums and dissolved polygons'),
    '2/3': ('3.2.2 3.2.2.1 3.3.2 3.3.2.1 3.5.2.1 3.5.2.2 3.5.3', 'Italy · MDS and SMACOF'),
}


def close(x,y,tol=1e-10):
    return abs(x-y) <= tol


def samples(r, volume):
    index=read(BOOK)
    data=r['samples17']['data']
    cat=r['native-ui17']['catalog']
    names=list(COUNTS) if volume==1 else ['Ceara','ItalyBanks','ChicagoCCA','ChicagoSDOH','Spirals']
    check(cat['samples' if volume==1 else 'second']==names, 'sample picker')
    check(r['samples17']['overflowRejected'] and data['Oaxaca']['fields']==411,'wide table')
    for k in names:
        info=index[k]
        check(info['rows']==data[k]['rows']==COUNTS[k] and volume in info['volumes'] and
              data[k]['fields']==len(info['fields']) and
              data[k]['sha256']==digest(ROOT/('assets/demo/'+k+'.geojson')), 'sample '+k)
    return names


def operations(r):
    visit=r['native-visit17']
    car=features('Carjackings')
    ids=[str(f['properties']['ID']) for f in car]
    check(visit['points']['settings']==['Longitude','Latitude','4326'] and
          visit['points']['keys']==ids[:100], 'table to points')
    check(visit['grid']['settings']==['10','5'] and
          visit['grid']['keys']==list(map(str,range(1,51))), 'grid')
    web=deepcopy(r['web-selection16'])
    ui=web.pop('ui17')
    check(ui==r['native-ui17'] and web==dict(r['native-selection16'],byteIdentical=True),'selection hosts')
    states=selections(web)
    grid=ui['grid']
    check(grid['cycle']==[min(ids),max(ids),ids[0]] and grid['counts']==[100,100,7] and
          grid['pinned']==[k for k in ids if k in set(web['november']['keys'])], 'source order')
    source={f['properties']['CODE_DE']:f['properties']['Litercy'] for f in features('Guerry')}
    center,sd=mean(source.values()),stdev(source.values())
    for name, expected in [('z',[(v-center)/sd for v in source.values()]),
                           ('squares',[v*v for v in source.values()]),('rank',list(range(1,len(source)+1)))]:
        values=ui['calculator'][name]
        check([k for k,_ in values]==list(source) and all(close(v,w) for (_,v),w in zip(values,expected)),name)
    calc=r['calculator17']
    check(calc['native']==calc['web'] and calc['native']['november']==207 and calc['native']['maxError']<1e-10
          and calc['native']['deterministic']>=24 and len(calc['native']['dates'])==6,'calculator')
    check(read(LEGACY)==r['selection16']['reference'] and read(LEGACY)['cases']==r['selection16']['cases'],
          'legacy range selection')
    merge=r['merge17']
    check(merge['nativeWasmEqual'] and merge['keyed']['matched']==77 and merge['partial']==76
          and len(merge['negative'])>=13 and visit['mergedKey']==['35'], 'merge checks')
    rows={str(f['id']):f['properties'] for f in features('ChicagoCCA')}
    result=visit['merge']['result']
    check(len(result)==77 and {x[0] for x in result}==rows.keys(),'joined keys')
    for key, geoid, pop, income, area in result:
        row=rows[key]
        check([float(geoid),float(pop),float(income),area]==[row[k] for k in ('GEOID','TOT_POP','MEDINC','GEOG')],
              'merged fields '+key)
    return dict(guerry=states, november=207, merged=len(result),grid=50)


def districts(r):
    rows=features('ChicagoCCA')
    target=[]
    for i in range(1,10):
        chosen=[x for x in rows if x['properties']['districtno']==i]
        sums=[sum(f['properties'][field] for f in chosen) for field in ('2000_POP','2010_POP','TOT_POP')]
        target.append([i,len(chosen),*sums,sorted(x['id'] for x in chosen)])
    result=r['districts17']
    check(result['rows']==target and result['total']==[77,2895668,2695598,2708500] and
          result['negative']==5,'district calculation')
    for name in ['group','dissolve']:
        visit=r['native-visit17']
        check(visit[name]==[row[:-1] for row in target] and visit[name+'Keys']==target[0][-1],
              name+' members or rounded result')
    return result['total']


def pca(r):
    result=r['pca17']
    visit=r['native-visit17']
    check(result['nativeWasmIdentical'] and result['fields']==visit['pca']['fields'] and
          result['sha256']==r['samples17']['data']['ItalyBanks']['sha256'],'banks fields')
    recorded = r.recorded(17, 'pca17')
    for method in ('SVD','Eigen'):
        values=result['solvers'][method]
        # Eigen uses population RMS scaling. SVD and the original recording
        # use sample standard deviations for the 261 ItalyBanks observations.
        divisor = 261 if method == 'Eigen' and not recorded else 260
        check(result['features'] == 261 and (recorded or values['divisor'] == divisor), 'PCA divisor')
        scale = sqrt(divisor / 260)
        check(len(values['firstRows']) == 2 and values['kaiser']==3 and values['recommended']==7 and values['reaches95']==8 and
              values['cumulative'][6]<.95<=values['cumulative'][7] and
              close(values['eigenvalues'][0],2.98675,5e-6) and
              all(close(x,y*scale,5e-5) for x,y in zip(values['firstRows'],[2.2624,1.1769])),'PCA '+method)
    check(visit['scatter']==['1'] and visit['picked']==['8'] and visit['stored']['key']=='8' and
          len(visit['stored']['values'])==visit['pca']['count']==7 and
          close(visit['stored']['values'][0],visit['map'][1]) and
          close(visit['map'][0],visit['pca']['pair'][0]) and
          visit['map'][:2]==result['solvers']['SVD']['firstRows'],'PCA scores and links')
    low=r['contributions17']
    check(low['fields']==['INTR_13','EQLN_13','CAPRAT13'] and len(set(low['ids']))==26 and
          low['ids'][:3]==['30','217','262'] and len(low['means'])==3 and
          all(close(x,y,5e-6) for x,y in zip(low['means'],[1.149633,-.665996,-.640101])),
          'lower decile of PC1')
    return dict(first=visit['map'][:2],cumulative=result['solvers']['SVD']['cumulative'][6:8])


def mds(r):
    result=r['mds17']
    check(result['nativeWasmIdentical'] and result['saved']==['V1','V2'] and result['selectedSlots']==[6,9]
          and result['sha256']==r['samples17']['data']['ItalyBanks']['sha256'],'MDS project')
    expected={'classic':(.394,.804,0),'euclidean':(.593,.910,421),'manhattan':(.363,.782,713)}
    for name, numbers in expected.items():
        v=result['cases'][name]['metrics']
        check((round(v['stress'],3),round(v['rank'],3),v.get('iterations',0))==numbers,name+' MDS')
    links=r['neighbors17']
    g=links['graphs']
    b=links['between']
    check(links['sha256']==result['sha256'] and links['nativeWasmIdentical'] and links['independentChecks']
          and (links['rows'],links['k'])==(261,6)
          and [g[k]['links'] for k in expected]==[97,109,108]
          and g['earlier']['counts']==[155,81,19,6] and g['later']['counts']==[155,82,18,6]
          and [b[k] for k in ('classicEuclidean','euclideanManhattan','classicManhattan')]==[726,956,666]
          and b['minimumClassicManhattan']==726+956-261*6
          and close(b['recomputedPercent'],66600/261**2)
          and b['status']=='textbook-conflict' and b['printedPercent']==.08, 'directed neighbors')
    return {k:result['cases'][k]['metrics'] for k in expected}


class Reports(dict):
    """Keep the evidence version fixed when negative controls mutate a copy."""

    def __init__(self, folder, names):
        super().__init__((name, read(folder/(name+'.json'))) for name in names)
        self.folder = folder

    def recorded(self, batch, name):
        # A computation run mixes archived UI and newly calculated reports.
        # Only the exact artifact in the original manifest uses its old schema.
        manifest = ROOT / f'docs/next/results/book{batch}/book{batch}.json'
        return manifest.is_file() and (
            digest(self.folder/(name+'.json')) == read(manifest)['evidence'].get(name)
        )


def verify(folder):
    r=Reports(folder,NAMES)
    check(all(o['passed'] is True for o in r.values()), 'missing positive result')
    check(r['native-visit17']==r['web-visit17'],'desktop/web mismatch')
    index=read(INDEX)
    check(Counter(k[0] for k in index)=={'1':489,'2':209} and
          Counter(k[0] for k in index if '.' not in k)=={'1':21,'2':12},'chapter index')
    reports={}
    tests={'1/1':lambda d:samples(d,1),'2/1':lambda d:samples(d,2),'1/2':operations,
           '2/2':pca,'1/3':districts,'2/3':mds}
    check(tests.keys()==CASES.keys(),'missing exercise')
    for key,(sections,title) in CASES.items():
        test=tests[key]
        labels=[key[0]+'/'+n for n in sections.split()]
        check(all(k in index for k in labels),'missing section')
        reports[key]=dict(title=title,sections=labels,result=test(r))
        print('PASS',key,title)
    for name,path,fn,wrong in [('samples17',['data','Oaxaca','fields'],lambda d:samples(d,1),256),
        ('native-visit17',['stored','key'],pca,'2'),('districts17',['rows',0,5,0],districts,'42'),
        ('neighbors17',['between','classicManhattan'],mds,54),
        ('mds17',['cases','classic','metrics','stress'],mds,0),
        ('native-visit17',['merge','result',0,2],operations,'0')]:
        bad=deepcopy(r)
        obj=bad[name]
        for k in path[:-1]:
            obj=obj[k]
        obj[path[-1]]=wrong
        try:
            fn(bad)
        except ValueError:
            continue
        raise ValueError('accepted invalid '+name)
    return dict(scope='selected textbook workflows',passed=True,checks=reports,
                indexed=len(index),indexSHA256=digest(INDEX),negativeControls=6,
                evidence={k:digest(folder/(k+'.json')) for k in NAMES},
                screenshots={k:digest(folder/(k+'.png')) for k in IMAGES})


if __name__=='__main__':
    out=Path(sys.argv[1])
    result=verify(out)
    if sys.argv[2]=='finish':
        save(out/'book17.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(out/'book17.json'),'changed evidence')
