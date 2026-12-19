"""Regenerate Chicago SDOH K Means using NumPy SVD and GeoDa cluster.cpp.
Refer to KClusterDlg::Run: seeded workers start at 1 + the offset in the
global restart range. A single worker traverses the same 150 seeds.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import hashlib
import sys
import json
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
DRIVER=r"""
#include <iostream>
#include <vector>
#include "Algorithms/cluster.h"
int main(){
    int n,d,k,runs,seed;
    double floor;
    std::cin >> n >> d >> k >> runs >> seed >> floor;
    std::vector<double> data(n*d),weight(d,1.),population(n);
    std::vector<int> valid(d,1),labels(n);
    std::vector<int*> mask(n,valid.data());
    std::vector<double*> values(n);
    for(auto& v:data) std::cin>>v;
    for(auto& v:population) std::cin>>v;
    for(int i=0;i<n;i++)values[i]=data.data()+i*d;
    if(!std::cin)return 2;
    double error;
    int found;
    kcluster(k,n,d,values.data(),mask.data(),weight.data(),0,runs,1000,'b','e',
        labels.data(),&error,&found,population.data(),floor,seed,seed+runs);
    for(auto i:labels)std::cout<<i<<' ';
}
"""
src=ROOT/'assets/demo/ChicagoSDOH.geojson'
x="EP_MINRTY Ovr6514P EP_AGE17 EP_DISABL EP_NOHSDP EP_LIMENG EP_SNGPNT Pov14 EP_PCI Unemp14 EP_UNINSUR EP_CROWD EP_NOVEH ChldPvt14 HealthLit FORCLRISK".split()
rows=[f['properties'] for f in json.loads(src.read_bytes())['features']]
a=np.array([[r[name] for name in x] for r in rows])
pop=np.array([r['Pop2014'] for r in rows])
z=(a-a.mean(0))/a.std(0,ddof=1)
u,s,v=np.linalg.svd(z,full_matrices=False)
scores=u[:,:4]*s[:4]
z=(scores-scores.mean(0))/scores.std(0,ddof=1)
ref=dict(fields=x,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),proportion=(s**2/sum(s**2)).tolist(),cases={},
          revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip())
sensitivity='--transforms' in sys.argv
cases=[('default',8,150,1,0),('bound',8,150,1,200000),('tooHigh',8,150,1,271050),('alt',8,20,42,0),('k15',15,150,1,0)]
output='partition18-legacy.json'
if sensitivity:
    output='sensitivity44-legacy.json'
    centered=scores-scores.mean(0)
    transformations=dict(zscore=z,raw=scores,demean=centered,mad=centered/np.abs(centered).mean(0),
        adjust=scores/np.ptp(scores,axis=0),range=(scores-scores.min(0))/np.ptp(scores,axis=0))
    cases=[(name,8,150,1,0) for name in transformations] + [(f'k{k}',k,150,1,0) for k in range(2,21) if k!=8]
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(DRIVER)
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include',
            'main.cpp',OLD/'Algorithms/cluster.cpp','-L/opt/homebrew/lib','-lboost_thread','-o','means'],cwd=work,check=True)
    for name,k,runs,seed,floor in cases:
        if sensitivity:
            z=transformations.get(name,transformations['zscore'])
        total=np.sum((z-z.mean(0))**2) if sensitivity else np.sum(z**2)
        text=' '.join(map(str,[len(rows),4,k,runs,seed,floor,*z.flat,*pop]))
        raw=np.fromstring(subprocess.check_output([work/'means'],input=text,text=True),dtype=int,sep=' ')
        groups=sorted([np.flatnonzero(raw==i) for i in np.unique(raw)],key=lambda g:(-len(g),g[0]))
        if len(groups)!=k:
            assert name=='tooHigh'
            ref['cases'][name]=dict(noSolution=True)
            continue
        within=0.
        labels=np.zeros(len(rows),int)
        for i,ids in enumerate(groups,1):
            labels[ids]=i
            within+=np.sum((z[ids]-z[ids].mean(0))**2)
        ref['cases'][name]=dict(k=k,starts=runs,seed=seed,bound=floor,labels=labels.tolist(),
           within=within,ratio=1-within/total,populations=[int(pop[g].sum()) for g in groups])
        print(name,within,1-within/total,min(pop[g].sum() for g in groups))
(ROOT/'tests/reference'/output).write_text(json.dumps(ref,separators=(',',':'))+'\n')
