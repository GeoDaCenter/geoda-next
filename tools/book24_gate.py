"""Oaxaca Local Moran and extensions. Keep the 999 and 99,999 draws separate."""
import sys
from pathlib import Path
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit24','web-visit24','lisa26','lisa27']
IMAGES=[k+'24' for k in ['lisa-clusters','lisa-conditional','medianLocal','diffLocal','ebLocal','gearyLocal','getis','getisStar']]

def local(r):
    a,u=r['lisa26'],r['native-visit24']['local']
    b=a['book']
    check(a['fixture']==digest(ROOT/'assets/demo/Oaxaca.geojson') and a['rows']==570 and a['hostChecks']>=6479
          and a['legacyChecks']>=5704 and a['maxDelta']<1.e-12,'Oaxaca')
    check(b['base']['counts']==u['base']['counts']==[454,40,48,12,16] and b['base']['cuts']==u['base']['cuts']==[454,72,35,9] and
          u['base']['names']==['LISA_I','LISA_CL','LISA_P'] and
          b['base']['permutations']==999 and b['fine']['permutations']==99999 and
          b['fine']['counts']==[453,42,48,12,15] and b['fine']['cuts']==[453,70,34,11,1,1],'conditional permutations')
    check(all(x['seed']==123456789 and x['ranges']==6 for x in [u['base'],b['base'],b['fine']]),'RNG settings')
    check(b['quadrants']==[233,138,91,108] and u['scatter']==dict(quadrant=233,significant=40) and
          u['filtered']==[526,14,22,1,7] and len(set(u['high']))==40 and u['point']==['20001'] and
          len(set(u['cores']))==44,'selection')
    check(abs(b['bonferroni']-.05/570)<1e-14 and abs(b['fdr']-.05*17/570)<1e-14 and
         b['adjusted']==[553,6,7,0,4] and len(set(b['cores']))==17 and
         b['neighbors']==84 and b['both']==101,'FDR')
    check([v['n'] for v in b['conditional']]==u['bins']==[340,230] and
          [v['counts'] for v in b['conditional']]==[[280,35,12,8,5],[173,7,36,4,10]] and
          len(set(u['indigenous']))==230,'Natural Breaks')
    return dict(n=570,permutations=[999,99999],cores=17,combined=101,linked=[40,1,44,230],
        nativeVsWasm=a['hostChecks'],legacy=a['legacyChecks'])

def extensions(r):
    a,u=r['lisa27'],r['native-visit24']['extensions']
    check(a['n']==570 and a['source']==r['lisa26']['source'] and
        (a['permutations'],a['seed'],a['ranges'])==(99999,123456789,6) and
        a['maxError']<1e-12 and a['comparisons']>=29709,'Oaxaca extensions')
    counts=dict(lisa26=[453,42,48,12,15],medianLocal=[471,35,49,10,5],diffLocal=[412,57,78,11,12],
      year20=[418,51,69,16,16],ebLocal=[424,50,67,11,18],crude=[425,47,67,12,19],
      gearyLocal=[446,51,51,6,16],getis=[453,54,63],getisStar=[453,54,63])
    check({k:v['clusters'] for k,v in a['book'].items()}==counts and
          all(sum(v['cuts'])==570 and v['cuts'][0]==v['clusters'][0] for v in a['book'].values()),'99,999 counts')
    ui=dict(medianLocal=[470,35,50,10,5],diffLocal=[414,59,75,10,12],ebLocal=[426,47,69,12,16],
          gearyLocal=[443,53,50,5,19],getis=[454,52,64],getisStar=[454,52,64])
    for kind,v in ui.items():
        d=u[kind]
        check(d['counts']==v and sum(d['cuts'])==570 and d['seed']==123456789 and
              len(set(d['keys']))==v[1],kind)
    m=u['medianLocal']['center']
    check(m['reference']==[m['z'],m['z']] and round(m['z'],4)==.1613 and round(m['lag'],4)==.1786 and
          u['getis']['keys']==u['getisStar']['keys'] and u['diffLocal']['fields']==['p_PHA20','p_PHA10'] and
          u['ebLocal']['fields']==['DIS20','PTOT20'],'median reference, fields, hot spots')
    return dict(cases=len(counts),checks=a['comparisons'],maxError=a['maxError'],
         selected=[x[1] for x in ui.values()],medianAxes=[m['z'],m['lag']])

CASES=[
    ('1/16','16.3.1 16.3.2 16.3.2.1 16.3.2.2 16.3.2.3 16.3.2.4 16.4.1 16.4.2 16.5.1.1 16.5.1.2 16.5.1.3 16.6',local),
    ('1/17','17.2.1.1 17.2.1.2 17.2.1.3 17.2.2.1 17.2.3.1 17.3.1 17.3.2 17.4.1 17.4.2 17.4.3',extensions)
]
CHANGES=[
    ('lisa26',['book','base','ranges'],4,local),
    ('lisa26',['book','fdr'],.05,local),
    ('native-visit24',['local','scatter','significant'],233,local),
    ('lisa27',['book','getisStar','clusters',1],52,extensions),
    ('native-visit24',['extensions','medianLocal','center','lag'],.1613,extensions),
    ('native-visit24',['extensions','getisStar','keys',0],'missing',extensions)
]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit24',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book24.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book24.json'),'changed book24 evidence')
