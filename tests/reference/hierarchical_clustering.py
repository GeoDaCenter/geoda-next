"""Regenerate Chapter 5 reference with GeoDa fastcluster and SciPy (macOS).
The original source files are compiled unchanged. No GUI or desktop session.
"""
import hashlib
import sys
import json
from pathlib import Path
import shlex
from subprocess import check_output,run
from tempfile import TemporaryDirectory

import numpy as np
from scipy.cluster.hierarchy import linkage,cut_tree

ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
DRIVER=r"""
#include <iostream>
#include <iomanip>
#include "Algorithms/fastcluster.h"
int main(){
    size_t n;
    int method;
    std::cin >> n >> method;
    std::vector<double> distances(n*(n-1)/2);
    for(auto& d:distances) std::cin >> d;
    if (!std::cin) return 2;
    fastcluster::auto_array_ptr<t_index> members;
    members.init(n,1);
    fastcluster::cluster_result Z(n-1);
    if (method==0) fastcluster::NN_chain_core<fastcluster::METHOD_METR_WARD,t_index>(n,distances.data(),members,Z);
    if (method==1) fastcluster::MST_linkage_core(n,distances.data(),Z);
    if (method==2) fastcluster::NN_chain_core<fastcluster::METHOD_METR_COMPLETE,t_index>(n,distances.data(),nullptr,Z);
    if (method==3) fastcluster::NN_chain_core<fastcluster::METHOD_METR_AVERAGE,t_index>(n,distances.data(),members,Z);
    std::stable_sort(Z[0],Z[n-1]);
    fastcluster::union_find nodes(n);
    for(size_t i=0;i<n-1;i++){
        auto a=nodes.Find(Z[i]->node1),b=nodes.Find(Z[i]->node2);
        nodes.Union(a,b);
        std::cout<<std::min(a,b)<<" "<<std::max(a,b)<<" "<<std::setprecision(17)<<Z[i]->dist<<"\n";
    }
}
"""
source=ROOT/'assets/demo/ChicagoCCA.geojson'
fields="INCPERCAP Und20 Ov65 Minrty Unemprt Noveh Lt_high Rentocc Rntburd Noeng".split()
seven='--seven' in sys.argv
sensitivity='--sensitivity' in sys.argv
assert not (seven and sensitivity)
if seven:
    source=ROOT/'assets/demo/SevenPoints.geojson'
    fields=['X','Y']
features=json.loads(source.read_bytes())['features']
raw=np.array([[f['properties'][c] for c in fields] for f in features])
z=(raw-raw.mean(0))/raw.std(0,ddof=1)
if seven:
    z=raw.astype(float)
elif sensitivity:
    z=(raw-raw.min(0))/np.ptp(raw,axis=0)
n=len(z)
reference=dict(fields=fields,sha256=hashlib.sha256(source.read_bytes()).hexdigest(),
    revision=check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),cases={})
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(DRIVER)
    flags=shlex.split(check_output(['wx-config','--cxxflags','--libs','base'],text=True))
    run(['clang++','-std=c++17','-O2','-I'+str(OLD),'main.cpp',OLD/'Algorithms/fastcluster.cpp',
         *flags,'-o','hierarchy'],cwd=work,check=True)
    for method,name in enumerate(['ward','single','complete','average']):
        for metric in (['euclidean'] if method==0 else ['euclidean','manhattan']):
            tree=linkage(z,name,'euclidean' if metric=='euclidean' else 'cityblock')
            delta=[]
            for i in range(n):
                for j in range(i+1,n):
                    d=z[i]-z[j]
                    delta.append(abs(d).sum() if metric=='manhattan' else (d@d if method==0 else np.linalg.norm(d)))
            cpp=check_output([work/'hierarchy'],input=' '.join(map(str,[n,method,*delta])),text=True)
            merges=np.array([list(map(float,line.split())) for line in cpp.splitlines()])
            if method==0:
                merges[:,2]=np.sqrt(merges[:,2])
            if seven or sensitivity:
                # SciPy may break ties differently. Keep both complete trees for inspection.
                reference.setdefault('scipy',{})[name+'-'+metric]=tree[:,:3].tolist()
                sizes=[1]*n
                for row,(a,b,d) in enumerate(merges):
                    sizes.append(sizes[int(a)]+sizes[int(b)])
                    tree[row]=[a,b,d,sizes[-1]]
            else:
                assert np.allclose(merges,tree[:,:3],rtol=1e-12,atol=1e-12)
            classes=cut_tree(tree,n_clusters=5).ravel()
            if seven or sensitivity:
                # cut_tree sorts equal heights independently of the input order.
                # Use the actual first n-5 merges to cut the C++ tree.
                classes=np.arange(n)
                for index,(a,b,_) in enumerate(merges[:n-5]):
                    classes[(classes==a)|(classes==b)]=n+index
            groups=sorted([np.where(classes==c)[0] for c in np.unique(classes)],key=lambda ids:(-len(ids),ids[0]))
            labels=np.zeros(n,int)
            within=0.
            for i,ids in enumerate(groups,1):
                labels[ids]=i
                within+=np.sum((z[ids]-z[ids].mean(0))**2)
            reference['cases'][name+'-'+metric]=dict(labels=labels.tolist(),within=within,
                    ratio=1-within/np.sum((z-z.mean(0))**2 if seven or sensitivity else z**2),merges=merges.tolist())
(ROOT/'tests/reference'/('seven34-legacy.json' if seven else 'sensitivity55-legacy.json' if sensitivity else 'hierarchy18-legacy.json')).write_text(json.dumps(reference,separators=(',',':'))+'\n')
if sensitivity:
    print('Saved C++ and SciPy trees for 77 Chicago range-standardized community profiles')
else:
    print('Saved original GeoDa and SciPy trees for seven textbook points' if seven else 'PASS original GeoDa fastcluster and SciPy match across 7 complete dendrograms')
