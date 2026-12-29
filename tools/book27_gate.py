"""Time fields and analysis across saved scores, maps and local inference."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit27', 'web-visit27', 'table32', 'component32']
IMAGES=[k+'27' for k in ['table32', 'gearyLocal-banks', 'gearyMulti-banks']]

def all_times(r):
    a,u=r['table32'],r['native-visit27']['table']
    rows=features('Oaxaca')
    p=rows[0]['properties']
    years=['2000','2010','2020']
    fields=['HEALTH_'+y for y in years]
    check(a['years']==years and a['saved']==dict(name='HEALTH',fields=fields)
          and a['rejectedEdits']==4 and a['rows']==len(rows)==570 and a['recipes']==18
          and a['maxError']<1e-12 and a['comparisons']>=17670,'atomic grouping')
    check(u['keys']==['20001'] and u['groups']==['PHA','PTOT','HEALTH'] and
          u['headers']==['Key',*fields],'field order')
    maxdelta=0
    for i,y in enumerate(['00','10','20']):
        ratio=p['PHA'+y]/p['PTOT'+y]
        check(abs(u['fixed'][i]-p['PHA'+y]/p['PTOT00'])<1e-14 and
              abs(u['fraction'][i]-ratio)<1e-14 and abs(u['values'][i]-100*ratio)<1e-11,y)
        for row in rows:
            f=row['properties']
            maxdelta=max(maxdelta,abs(100*f['PHA'+y]/f['PTOT'+y]-f['p_PHA'+y]))
    check(abs(u['specific'][0]-u['values'][1])<1e-12 and maxdelta<5.1e-9
          and abs(maxdelta-a['maxSourceError'])<1e-12,'cross-year rates')
    return dict(fields=fields,values=u['values'],sourceValues=len(rows)*3,rollback=a['rejectedEdits'])

def spatial_pca(r):
    a,u=r['component32'],r['native-visit27']['components']
    check(a['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and a['n']==261 and
          a['comparisons']>=9376 and a['maxError']<1e-12 and u['links']==1508,'Italy')
    # The numeric control reverses SVD's sign. Current UI uses Eigen (population RMS).
    scale=1 if r.recorded(27, 'native-visit27') else (261/260)**.5
    for field,i,b in zip(['PC2','PC2e'],[5,0],a['boxes']):
        z=u[field]
        check(z['field']==field==b['field'] and z['keys']==b['keys']==['224','385'] and
              z['method']=='box15' and z['index']==b['index']==i and z['counts'][i]==2 and
              same(z['breaks'],[v*scale for v in b['cuts']] if i==0 else b['cuts']),'Box Map')
    check(all(abs(scale*x+y)<1e-12 for x,y in zip(u['PC2']['breaks'],reversed(u['PC2e']['breaks']))),'mirrored signs')
    for k,c,counts,keys in [('gearyLocal','pc',[222,14,19,3,3],'lowLow'),('gearyMulti','multi',[219,38,4],'negative')]:
        ui=u[k]
        check(ui['counts']==a['clusters'][c]==counts and ui['keys']==sorted(map(str,a[keys])) and
              len(ui['keys'])==counts[2] and (ui['seed'],ui['ranges'],ui['permutations'],ui['cutoff'])==
              (123456789,6,99999,.01),k)
    check(a['observed']==dict(pc=39,lowLow=19,multi=42,sharedSicily=2) and
          a['book']==dict(pc=39,lowLow=19,multi=43,sharedSicily=2) and
          a['nearCutoff']==[dict(id=91,p=.01005)] and
          sorted(a['sharedSicily'])==['AGRIGENTO','SAN CATALDO'],'fixed seed difference')
    return dict(boxKeys=u['PC2']['keys'],observed=a['observed'],book=a['book'],nearCutoff=a['nearCutoff'])

CASES=[
    ('1/2','2.4.2 2.4.2.4',all_times),
    ('1/6','6.2.2.1',all_times),
    ('1/9','9.2 9.2.1',all_times),
    ('2/2','2.5 2.5.1 2.5.2 2.5.3',spatial_pca)
]
CHANGES=[
    ('native-visit27',['table','fixed',1],29/1084,all_times),
    ('native-visit27',['table','headers',2],'HEALTH_2020',all_times),
    ('table32',['rejectedEdits'],3,all_times),
    ('native-visit27',['components','PC2e','index'],5,spatial_pca),
    ('native-visit27',['components','gearyMulti','keys',0],'91',spatial_pca),
    ('component32',['observed','multi'],43,spatial_pca)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit27',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book27.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book27.json'),'changed book27 evidence')
