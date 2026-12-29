"""Vol I 4.5: Jenks legend, map camera and print output."""
import sys
from pathlib import Path
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from prepare import ROOT,digest
from benchmark import check
from multi_gate import read
from sustained import save

NAMES=['native-visit33', 'web-visit33']
IMAGES=[k+'33' for k in ['mapLegend', 'imageExport']]

from bisect import bisect_right

def maps(r):
    a=r['native-visit33']['map']
    cuts=[.759,.80500001,.84200001,.89899999]
    groups=[[] for _ in range(5)]
    for row in features('Ceara'):
        p=row['properties']
        groups[bisect_right(cuts,p['housing'])].append(str(p['code7']))
    check(a['passed'] and a['keys']==sorted(groups[4]),'housing selection')
    check(a['legend']==dict(counts=[len(g) for g in groups],breaks=cuts,label='≥ 8.990e-1',icons=10) and
          a['legend']['counts']==[9,36,66,67,6],'natural breaks')
    # Zoom out preserves the view center. Zoom in needs a nonempty rectangle.
    clicks=([[.5,.5,1],[.75,.75,2]] if r.recorded(33,'native-visit33')
            else [[.625,.375,1],[.625,.375,1]])
    check(a['cameras']==[[.5,.5,2],[.625,.375,2],*clicks,[.5,.5,1]],'map camera')
    check(a['images']==[dict(format=k,width=900,height=600,dpi=300) for k in ('png','bmp','svg')],'resolution')
    return a

CASES=[('1/4','4.3.1 4.3.2 4.3.3 4.4.3 4.5.1 4.5.2 4.5.5',maps)]
CHANGES=[('native-visit33',['map']+path,bad,maps) for path,bad in
         [(['legend','counts',1],37),(['keys',0],'2300101'),(['cameras',1,1],.625),(['images',0,'dpi'],96)]]

def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit33',same)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book33.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book33.json'),'changed book33 evidence')
