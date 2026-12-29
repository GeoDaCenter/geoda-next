"""Weight inspection, distances, empirical Bayes extremes and PCA coefficients."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit38', 'web-visit38', 'weightlab35', 'weightlab35-italy', 'loading35']
IMAGES=[k+'38' for k in ['tail35', 'matrix35', 'centers35', 'nested35', 'disability35', 'pca-worksheet']]

from collections import Counter
from math import isclose

def weights(r):
    a,u=r['weightlab35'],r['native-visit38']['weightlab']
    b=r['weightlab35-italy']
    check(u['passed'] and b==a['italy'] and b['maxError']==a['maxError']==0 and
          b['comparisons']+a['comparisons']>=149635 and b['observations']+a['oaxaca']['observations']==8310 and
          a['reference']['graphs']==13 and a['reference']['columns']==20,'legacy and Rust reports')
    for t in [b,a['oaxaca']]:
        check(t['maxRateError']<1e-14 and t['maxRelativeError']<1.3e-11,'C++ reference')
    demo=a['classroom']
    check(demo['asymmetric']==[1/3,1/4] and demo['second']==[3] and
          demo['queen']==[1,2,3,4,6,7,8,9] and demo['rook']==[2,4,6,8] and
          demo['rook2']==[1,3,7,9],'six cells and grid')
    check(u['queen']==dict(values=[1/6]*6,excluded=[6,12,7]) and u['weights']==[1/3,1] and
          len(set(u['second']))==13 and len(set(u['cumulative']))==19 and
          set(u['second'])<set(u['cumulative']),'strict second order')
    groups=Counter((f['properties']['Region'],f['properties']['GRAD00']) for f in features('Oaxaca'))
    check(u['block']==dict(links=sum(n*(n-1) for n in groups.values()),isolates=sum(n==1 for n in groups.values())),'block cross')
    return dict(grid=demo,block=u['block'],row=u['queen'],second=u['second'])

def distance(r):
    a,u=r['weightlab35'],r['native-visit38']['weightlab']
    check(abs(u['maximum']-174.884551)<1e-6 and u['longest']==['215','279'] and
          u['longLinks']==3 and u['ends']==['215','237','277','279','42','420'],'KNN long links')
    check(a['oaxaca']['edges']['k6']==a['oaxaca']['edges']['k6mean']==3420 and a['differing']==402 and
          set(u['arc']['centroid'])^set(u['arc']['mean'])=={'275','437'},'centers')
    return dict(longest=u['maximum'],endpoints=u['longest'],differing=a['differing'])

def rates(r):
    a,u=r['weightlab35'],r['native-visit38']['weightlab']
    eb=u['eb']
    check(eb['limits']==[format(v,'.4f') for k in ['raw','eb'] for v in a['ranges'][k]]==
          ['0.0149','0.3161','0.0174','0.2164'] and u['focus']==['20503'] and
          str(features('Oaxaca')[eb['mapped'][1]]['id'])=='20503','Oaxaca rates')
    check(abs(eb['correlation']-a['correlations']['rawEB'])<1e-13 and
          abs(eb['correlation']-.984)<.0005,'EB correlation')
    return dict(focus=u['focus'],correlations=a['correlations'],limits=eb['limits'])

def loadings(r):
    a,u=r['loading35'],r['native-visit38']['loading']
    check(u['passed'] and a['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson') and
          a['reconstructed']==10440 and a['coefficients']==400 and a['maxScoreError']<1e-13 and
          a['comparisons']>=13504 and a['maxError']<1e-12,'PCA scores')
    svd=a['fits']['SVD-z']
    # Current worksheets include a line for the PCA divisor.
    ui_lines = 34 if r.recorded(38, NAMES[0]) else 35
    report_lines = 34 if r.recorded(38, 'loading35') else 35
    check(u['lines']==ui_lines and svd['lines']==report_lines and u['keys']==['8'] and u['selected']==1 and
          abs(u['first']-2.2624)<.00005 and abs(u['second']-1.1769)<.00005,'PC1')
    for k,code,expected in [(0,'pc1',[617,573,518]),(1,'pc2',[526,361,311])]:
        check(u[code]==[[name,round(v*1000)] for name,v in svd['ranked'][k]] and
              [v for name,v in u[code]]==expected,'correlations')
        check(isclose(u[['first','second'][k]],svd['first'][k][0],rel_tol=1e-13),'sign convention')
    return dict(worksheet=u,reconstructed=a['reconstructed'],maxError=a['maxScoreError'])

CASES=[
    ('1/10','10.2.1 10.2.1.1 10.2.2 10.2.3 10.2.3.1',weights),
    ('1/11','11.4.3.2 11.5.2 11.5.3',distance),
    ('1/12','12.4.0.1',rates),
    ('2/2','2.3.1.2 2.3.2.2 2.3.2.3 2.3.2.4',loadings),
]
CHANGES=[
    ('native-visit38',['weightlab','weights',1],1/3,weights),
    ('native-visit38',['weightlab','block','links'],14111,weights),
    ('weightlab35',['differing'],0,distance),
    ('native-visit38',['weightlab','eb','correlation'],.95,rates),
    ('native-visit38',['loading','pc2',1,0],'Z_13',loadings),
    ('loading35',['maxScoreError'],.00001,loadings),
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit38',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book38.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book38.json'),'changed book38 evidence')
