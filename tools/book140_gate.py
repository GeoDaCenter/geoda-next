import sys
from pathlib import Path
from benchmark import check
from book18_gate import run_gate
from book_replay import recorded_ui
from book20_gate import same
from multi_gate import read
from sustained import save

NAMES=['native-visit140','web-visit140']
IMAGES=['mds140','pca140','regression140']

def picker(r, *, legacy=False):
    initial=dict(pca=0,mds=0,tsne=0,kmeans=0,kmedians=0,ward=2,pam=0,spectral=0,
                 azp=3,maxp=3,skater=3,schc=3,redcap=3,scmeans=3,regression=1,colocation=2)
    if not r.recorded(140,'native-visit140'):
        initial.update(azp=0,maxp=0,colocation=0)
    if legacy:
        initial.update(pca=16,mds=2,tsne=3,kmeans=16,kmedians=16,pam=3,spectral=3)
    counts=dict(regression=50,colocation=16)
    expected={k:dict(n=counts.get(k,51),initial=v) for k,v in initial.items()}
    check(r[NAMES[0]]==dict(passed=True,**expected),'eligible variables and initial selection')
    return dict(dialogs=len(initial),candidates=expected['pca']['n'])

CASES=[('2/2','2.3.1',picker)]
CHANGES=[(NAMES[0],[k,key],-1,picker) for k,key in
         [('pca','initial'),('mds','initial'),('regression','n'),('colocation','n')]]

def verify(folder, *, replay=False):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit140',same,
                    legacy_case=picker if replay and recorded_ui(folder,140) else None)

if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder, replay=sys.argv[2]=='require')
    if sys.argv[2]=='finish':
        save(folder/'book140.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book140.json'),'changed book140 evidence')
