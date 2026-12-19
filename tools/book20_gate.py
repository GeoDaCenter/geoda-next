"""Selected exercises, not entire chapters. Replay compares unrounded values."""
import math, sys
from pathlib import Path
from benchmark import check
from book16_gate import features
from book17_gate import close
from book18_gate import run_gate
from prepare import ROOT,digest
from multi_gate import read
from sustained import save

NAMES=['native-visit20','web-visit20','rates19','web-rates19','distribution19','scatter19',
       'matrix19','averages20','medians18','spectral18','multivariate20','web-multivariate20']
IMAGES=['histogram20','box20','regimes20','smooth20','matrix20','averages20','did20']

def same(a,b):
    # Permit one part in 10^13 only for non-integral JSON numbers. In the
    # initial capture one tiny matrix p-value differed by one binary64 ULP.
    if type(a)!=type(b):return False
    if isinstance(a,dict):return a.keys()==b.keys() and all(same(a[k],b[k]) for k in a)
    if isinstance(a,list):return len(a)==len(b) and all(same(x,y) for x,y in zip(a,b))
    if type(a)==float and not (a.is_integer() or b.is_integer()):
        return math.isfinite(a) and math.isfinite(b) and math.isclose(a,b,rel_tol=1e-13)
    return a==b

def ids(test):
    return sorted(str(f['id']) for f in features('Oaxaca') if test(f['properties']))

def rates(r):
    a,b=r['rates19'],r['web-rates19']
    check(a['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and a['rows']==b['rows']==184 and
        a['cppChecks']==1472 and a['cppMaxAbsError']<1e-10 and a['recipes']==30 and
        a['comparisons']>=16170 and a['outliers']==[10,13,25,18] and a['eb']==[31,30,31,31,30,31] and
        a['excessRisk']==[0,104,71,5,3,1] and a['selected']==9 and a['highest']=='Quixeré','rates')
    check(b['selectionChecks']==7 and b['previewComparisons']==300 and
        b['saved']==['R_RAW_RT','R_EBS','R_EXCESS'],'web rate map/table')
    return dict(municipalities=184,recipes=30,legacyValues=1472)

def exploration(r):
    ui=r['native-visit20']
    oaxaca=digest(ROOT/'assets/demo/Oaxaca.geojson')
    hist,s,m,av=[r[k] for k in ['distribution19','scatter19','matrix19','averages20']]
    check(all(i['sha256']==oaxaca for i in (hist,s,m,av)),'Oaxaca source')
    check(len(hist['links'])==8 and ui['histogram']['selected']==99 and
          ui['ordinal']==ids(lambda p:p['CATMAX20']<=2) and
          all(ui['histogram'][k]==hist['counts'][k] for k in ['seven','twelve','unique']),'histogram')
    for k,key,n in [('1.5','box15',15),('3','box30',5)]:
        b=ui['box'+k]
        check(close(b['upper'],hist[key]['upper']) and b['selected']==n and
              b['keys']==ids(lambda p:p['c_ptot12']>b['upper']),'box '+k)
    check(ui['selected']==s['selected']==ids(lambda p:35<=p['ppov_20']<=77.3) and
          ui['moved']==ids(lambda p:42.05<=p['ppov_20']<=84.35 and p['pfood_20']<=66) and
          ui['move']==len(ui['moved'])==272 and ui['regimes']['counts']==[570,206,364] and
          ui['regimes']['renderer']=='webgpu' and ui['regimes']['p']==.542 and
          '3.2539' in ui['regimes']['chow'] and '0.0393' in ui['regimes']['chow'],'scatter brush')
    check(len(s['nativeWasm'])==8 and max(s['nativeWasm'].values())<1e-9 and
          s['legacyMax']<1e-8 and len(s['curves'])==4 and max(s['curves'].values())<1e-9 and
          close(s['raw']['chow']['p'],.03934526738658) and
          ui['z']==dict(r=.301412,n=570,curve=570),'regimes and smoother')
    matrix=ui['matrix']
    check(matrix['keys']==sorted(m['linkedIds']) and len(matrix['keys'])==12 and
          m['geometry']['dots']==6840 and m['legacyDelta']<1e-9 and max(m['maxRelativeDelta'].values())<1e-10 and
          len(matrix['raw'])==len(matrix['correlations'])==len(m['pairs'])==12 and
          matrix['span']==.6 and m['foodAltitude']['turning'][0]==1666, 'matrix')
    for raw,z,pair in zip(matrix['raw'],matrix['correlations'],m['pairs']):
        check(close(raw['value'],pair['slope']) and close(z['value'],pair['r']) and
          math.isclose(raw['p'],pair['p'],rel_tol=1e-12) and raw['n']==z['n']==570,'pair')
    check(ui['region']==ids(lambda p:p['Region']==8) and ui['means']==dict(df=568,f=64.992716,
        rows=[['Selected','121','17.65','7.74'],['Unselected','449','29.09','15.07']]),'means')
    check(av['linked']==72 and av['webMax']<1e-10 and av['max']<1e-9 and av['panels']==[
        [213,75.42,78.46,.052],[215,73.69,79.53,0],[87,79.01,77.02,.348],
        [93,-.217,-.303,.0012],[77,-.390,-.266,.3871],[33,.056,-.307,.0071]],'spatial regimes')
    return dict(rows=570,selected=206,moved=272,lowess=4,pairs=12,region=121,rectangles=6)

def multivariate(r):
    a,b=r['multivariate20'],r['web-multivariate20']
    check(a['sha256']==digest(ROOT/'assets/demo/Oaxaca.geojson') and a['rows']==570 and
        a['checks']>=12914 and len(a['regions'])==8 and a['panels']==[109,81,46,145,64,125] and
        a['medians']==b['medians'] and a['medians'][0]==15.8 and a['medians'][-1]==35.8 and
        a['maps']==[151,136,130,153] and b['maps']==570,'conditional maps')
    check(b['selected']==[121,2,3,9,3,1,81,1] and b['low']==[35,157,350] and b['high']==450
        and b['smallCube']==3 and b['largerCube']==9,'web brushing')
    return dict(panels=6,selections=8)

def treatment(r):
    ui=r['native-visit20']
    av=r['averages20']
    model=av['interaction']
    check(ui['treated']==ids(lambda p:p['ALTID']>=1807) and len(ui['treated'])==190,'altitude')
    check(ui['did']==dict(coefficients=[14.73862,-4.28552,59.1596,9.90215],r2=.830374) and
        av['exported']==model['n']==1140 and model['df']==1136 and
        close(model['r2'],.8303743220706424) and
        [round(c['estimate'],5) for c in model['coefficients']]==ui['did']['coefficients'],'OLS interaction')
    return dict(treated=190,panel=1140,interaction=9.90215)

def medians(r):
    a=r['medians18']
    check(a['nativeWasmIdentical'] and a['sha256']==digest(ROOT/'assets/demo/ChicagoSDOH.geojson') and
        a['rows']==791 and a['saved']==['CLkmed','CLpam'] and
        a['firstSixCentroidMaxErrorUSFoot']<.001,'medians source')
    cases=a['cases']
    check(all(cases[k]['cppEqualLabels'] for k in ['medians','lab','build']) and
        close(cases['medians']['distanceRatio'],.527176535811123) and
        close(cases['lab']['ratio'],.8704163259158817) and
        sorted(cases['lab']['medoids'])==a['selected']==[274,314,334,386,481,566,607,743],
        'Manhattan and PAM')
    return dict(tracts=791,partitions=3)

def spectral(r):
    s=r['spectral18']
    check(s['nativeWasmIdentical'] and s['rows']==300 and s['saved']=='CLspectral' and
        s['selected']==150 and s['sha256']==digest(ROOT/'assets/demo/Spirals.geojson'),'spirals')
    c=s['cases']
    check(len(c)==9 and all(c[k]['ari']==1 and c[k]['sizes']==[150,150]
        for k in ['knn3','sigma0.07','sigma0.08']),'two spirals')
    amb=c['mutual3']
    check(s['cppExactPartitions']==sum(v['cppEqualLabels'] for v in c.values())==8 and
        amb['components']==10 and amb['isolates']==3 and amb['cppDifferencesAfterRelabeling']==139
        and amb['eigenvalues']==[0,0], 'mutual graph degeneracy')
    return dict(points=300,cases=9,legacyMatches=8,nonunique=['mutual3'])

CASES=[
 ('1/6','6.2.2 6.2.2.1 6.3.2 6.3.2.1 6.4.3 6.4.3.1 6.4.3.2',rates),
 ('1/7','7.2.1 7.2.1.1 7.2.1.2 7.2.1.3 7.2.1.4 7.2.2 7.2.2.1 7.2.2.2 7.3.1 7.3.1.1 7.3.1.2 7.3.2 7.3.2.1 7.4.1 7.4.1.1 7.4.1.2 7.4.1.3 7.5.1.1 7.5.1.2 7.5.1.3 7.5.2.1 7.5.2.2',exploration),
 ('1/8','8.3.1 8.3.2 8.4.1 8.4.2 8.4.3 8.5.1 8.5.1.2 8.5.2',multivariate),
 ('1/9','9.4.1 9.4.2 9.4.2.1 9.4.2.2',treatment),
 ('2/7','7.2.1 7.2.2 7.3.1.1 7.3.1.2 7.3.2.3 7.3.3 7.3.3.1',medians),
 ('2/8','8.5.1 8.5.2.1 8.5.2.2',spectral),
]
CHANGES=[
 ('rates19',['cppChecks'],1471,rates),
 ('native-visit20',['selected',0],'wrong',exploration),
 ('averages20',['panels',5,1],.050,exploration),
 ('web-multivariate20',['largerCube'],8,multivariate),
 ('averages20',['interaction','coefficients',3,'estimate'],9.1,treatment),
 ('medians18',['selected',0],273,medians),
 ('spectral18',['cppExactPartitions'],9,spectral),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit20',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book20.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book20.json'),'changed book20 evidence')
