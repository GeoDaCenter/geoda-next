"""Spatial weights, smoothing, and partitioning exercises on real sample data."""
import sys
from pathlib import Path
from book18_gate import run_gate
from book20_gate import same
from benchmark import check
from prepare import ROOT,digest
from multi_gate import read
from sustained import save

NAMES=['native-visit22','web-visit22','weights22','distance22','advanced22','zoning22','validity22']
IMAGES=['connectivity22','distance22','mutual22','kernel22','rate-q222','rate-region22','azp22','maxp22','validity22']

def contiguity(r):
    a,u=r['weights22'],r['native-visit22']['weights']
    check(a['rows']==184 and a['thirteen']==['2308708','2312205'] and
          {k:v['links'] for k,v in a['summary'].items()}==
          dict(ceara_r=936,ceara_q=1000,ceara_q2=2220,ceara_q2i=3220),'Ceará edges')
    check(u['focus']==['2312205'] and u['related']==13 and
        [u['linked'],u['first'],u['second']]==a['expanded']==[1,14,40] and
        u['distribution']==[a['six'][str(k)] for k in [4,5,6]]==[2,12,22],'linked connectivity')
    check(a['spaceTime']==dict(rows=1710,links=9918,id='mun',periods=['2000','2010','2020']),'space time file')
    return dict(rows=184,orders=[1000,2220,3220],expanded=a['expanded'],panelLinks=9918)

def distance(r):
    a,u=r['distance22'],r['native-visit22']['distance']
    check(a['rows']==261 and a['sha256']==digest(ROOT/'assets/demo/ItalyBanks.geojson')
        and a['maxRelativeDelta']<1e-10 and a['restored']==12 and a['negative']==5 and
        abs(u['threshold']-124659.9812053)<1e-6 and a['description']['threshold']==u['threshold'],'projected distances')
    check({k:v['links'] for k,v in a['cases'].items()}==dict(default=10324,band=5358,knn=1566,
          block=7004,queen=1508,rook=1508,euclidean=1566,cityblock=1566,union=5415,intersection=1509,
          inclusive=1954,mutual=1178),'neighbor sets')
    check(u['selected']==a['selectedIds']==['269','287'] and a['gwtRecords']==5358 and
          len(u['combined'])==4,'isolates and GWT')
    for k,summary in dict(band=u['band'],knn=u['knn'],**u['combined']).items():
        item=a['cases'][k]
        check((summary['links'],summary['isolates'],summary['symmetric'])==
              (item['links'],item['islands'],'Yes' if item['symmetric'] else 'No'),'UI matrix '+k)
    return dict(cases=12,threshold=u['threshold'],isolates=u['selected'],linked=5358)

def advanced(r):
    a,u=r['advanced22'],r['native-visit22']['advanced']
    for name,n,m in [('ItalyBanks',261,16),('Oaxaca',570,19)]:
        t=a[name]
        check(t['sha256']==digest(ROOT/('assets/demo/'+name+'.geojson')) and t['rows']==n and
           t['comparisons']==m and t['maxScaledDelta']<1e-10,'advanced '+name)
    check(u['kernel']==dict(links=2088,mean=8) and u['bank']==['1'] and u['lags']==dict(
        mean=.605840,sum=3.635042,median=.637403,windowSum=4.275251,window=.610750,potential=.093700,
        standard=.564334,kernel=1.508157) and
        all(abs(a['ItalyBanks']['first'][k]-v)<.00000051 for k,v in u['lags'].items()),'lags')
    for k,n in [('q1',23),('q2',21),('region',10)]:
        x,y=a['Oaxaca'][k],u[k]
        check(x['box']==y['groups'] and len(set(y['selected']))==len(set(y['slots']))==y['groups'][-1]==n and
          all(abs(x[z]-y[z])<.000051 for z in ('min','max')),'spatial rate '+k)
    check([round(a['Oaxaca'][k]['correlation'],3) for k in ['q1','q2']]==[.504,.468] and
          round(a['Oaxaca']['region']['correlationEB'],3)==.996,'correlations')
    return dict(comparisons=35,lag=u['lags']['mean'],epa=u['lags']['kernel'],outliers=[23,21,10])

def zoning(r):
    a,u=r['zoning22'],r['native-visit22']
    check(a['rows']==184 and a['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and
        a['nativeWasmIdentical'] and len(a['cases'])==12 and a['saved']==['CLazp','CLmaxp'] and
        set(a['exactCpp'])=={k for k,v in a['cases'].items() if v['cppEqualPartition']}==
        {'greedy','tabu','tabu50','max10'},'zoning comparison')
    z,p=u['azp'],u['maxp']
    for key,v,ss in [('greedy',z['greedy'],670.704092),('tabu50',z['tabu'],658.326264),
                     ('schc',z['schc'],549.596509),('max10',p['result'],818.511651)]:
        t=a['cases'][key]
        check(abs(t['within']-ss)<1e-6 and v['within']==ss and v['initial']>=ss and
            v['sizes']==t['sizes'] and sum(t['sizes'])==184,'within SS '+key)
    check([a['cases'][k]['regions'] for k in ('max10','max5','max3')]==[6,12,19] and
          len(p['totals'])==6 and min(p['totals'])>=845238 and
          len(set(z['keys']))==z['painted']==95 and len(set(p['keys']))==p['painted']==59,'linked bounds')
    return dict(cases=12,cppEqual=4,maxP=[6,12,19],bound=845238,limitations=a['boundary'],driver=a['driver'])

def validity(r):
    a,u=r['validity22'],r['native-visit22']['validity22']
    check(a['sha256']==digest(ROOT/'assets/demo/Ceara.geojson') and a['rows']==184 and
          a['maxNativeWasmError']<=1e-13 and len(a['cases'])==5 and len(a['pairs'])==10,'Ceará validation')
    check(a['cases']['ward']['first']['fragmentation']['n']==9 and
          all(case['balance']['n']==12 for case in a['cases'].values()),'fragmentation')
    for name,k,ari,nid in [('classic','kmeans-ward',.351953,.389250),
            ('regional','schc-redcap',.910418,.107689),('match','kmeans-skater',.061792,.747895)]:
        check(u[name]==dict(ari=ari,nid=nid) and
          all(abs(a['pairs'][k][metric]-val)<.00000051 for metric,val in u[name].items()),name)
    check(a['overlaps']==u['sizes']==[6,4,11,10,8,1,0,0,0,1,0,0] and
        a['origin']==41 and a['unmatched']==u['unmatched']==143 and u['painted']==[11,11] and
        len(set(u['keys']))==a['selected']==u['selected']==11,'linked overlap')
    return dict(pairs=10,cells=1440,focus=41,selected=11,maxError=a['maxNativeWasmError'])

CASES=[
    ('1/10','10.3.1 10.3.1.1 10.3.2 10.3.2.1 10.3.3 10.3.4 10.3.5 10.3.6 10.3.7 10.4.1 10.4.2 10.4.2.1 10.4.3 10.4.4 10.4.5.2',contiguity),
    ('1/11','11.2.1 11.2.2 11.2.3 11.4.1 11.4.1.1 11.4.1.2 11.4.2 11.4.3 11.4.3.1 11.4.4 11.5.1 11.5.1.1 11.5.3 11.5.3.1 11.6.1 11.6.2',distance),
    ('1/12','12.2.1 12.2.1.1 12.2.1.2 12.2.2 12.2.2.1 12.2.2.2 12.2.2.3 12.3.1 12.3.1.1 12.3.1.2 12.3.1.3 12.3.1.4 12.3.2.1 12.3.2.2 12.3.3 12.4.1 12.4.1.1 12.4.2 12.4.2.1',advanced),
    ('2/11','11.2.6 11.2.7 11.2.7.1 11.2.7.2 11.2.7.3 11.2.8 11.2.8.1 11.2.8.2 11.3.2 11.3.3',zoning),
    ('2/12','12.2.1 12.2.2 12.2.3 12.2.4 12.2.5 12.2.6 12.3.1.1 12.3.1.2 12.3.2.1 12.3.2.2',validity)
]
CHANGES=[
    ('weights22',['summary','ceara_q2','links'],3220,contiguity),
    ('native-visit22',['weights','second'],41,contiguity),
    ('distance22',['cases','mutual','links'],1954,distance),
    ('native-visit22',['distance','selected',0],'267',distance),
    ('advanced22',['ItalyBanks','first','kernel'],.75,advanced),
    ('native-visit22',['advanced','q2','groups',5],23,advanced),
    ('zoning22',['cases','sa','cppEqualPartition'],True,zoning),
    ('native-visit22',['maxp','totals',0],845237,zoning),
    ('native-visit22',['validity22','sizes',2],10,validity)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit22',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book22.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book22.json'),'changed book22 evidence')
