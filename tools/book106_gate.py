"""I §4.5.1. Original colors on the five natural breaks in Fig. 4.7."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit106', 'web-visit106']
IMAGES=[k+'106' for k in ['sequential', 'thematic']]

from bisect import bisect_right


def palette(r):
    reference=read(ROOT/'tests/reference/legacy-classifications.json')
    original=reference['colors']
    check(original==read(ROOT/'apps/shared/geoda-palettes.json') and reference['fixture']==digest(ROOT/'assets/demo/Ceara.geojson'),'original scheme data')
    a=r['native-visit106']
    cuts=[.759,.80500001,.84200001,.89899999]
    groups=[[] for _ in range(5)]
    for f in features('Ceara'):
        groups[bisect_right(cuts,f['properties']['housing'])].append(str(f['id']))
    counts=list(map(len,groups))
    check(counts==[9,36,66,67,6] and a['initial']['counts']==counts and a['high']==sorted(groups[4]),'Fig 4.7')
    for name,scheme in [('sequential','sequential'),('diverging','diverging'),('cancel','sequential'),('thematic','qualitative')]:
        view=a[name]
        ramp=original[scheme]['5']
        applied=original['diverging']['5'] if name=='cancel' else ramp[::-1] if name=='thematic' else ramp
        check(view['ramp']==ramp and view['colors']==applied,'GeoDa colors after '+name)
        check(view['selected']==[0,0,0,0,6] and view['cuts']==cuts and view['counts']==counts,'unchanged legend')
        check(view['keys']==sorted(groups[0 if name=='thematic' else 4]),'stable ids after '+name)
    return dict(originalRamps=27,colorsInEditor=15,counts=counts,linked=[6,9])


CASES=[('1/4','4.5 4.5.1 4.6.1.1',palette)]
CHANGES=[('native-visit106',path,bad,palette) for path,bad in [
    (['cancel','colors',0],'bad'),(['thematic','keys',1],'bad'),(['thematic','selected',0],9),
    (['diverging','cuts',2],.86),(['sequential','ramp',0],'bad'),(['sequential','counts',0],10)
]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit106',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book106.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book106.json'),'changed book106 evidence')
