"""Reproduce restart boundaries in the Apple Silicon GeoDa build.
The seeded dialog partitions indices 1..N across workers. Capture those
same indices individually, then in one group to check the winning map.
Compile the same source without FP contraction to test earlier builds.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib, json, subprocess
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
DRIVER=r"""
#include <iostream>
#include <iomanip>
#include <vector>
#include "Algorithms/cluster.h"
int main(){
    int n,d,k,runs,seed;
    char method,dist;
    double floor;
    std::cin >> n >> d >> k >> runs >> seed >> floor >> method >> dist;
    std::vector<double> data(n*d),weight(d,1.),population(n);
    std::vector<int> valid(d,1),labels(n);
    std::vector<int*> mask(n,valid.data());
    std::vector<double*> values(n);
    for(auto& v:data) std::cin>>v;
    for(auto& v:population) std::cin>>v;
    for(int i=0;i<n;i++) values[i]=data.data()+i*d;
    if(!std::cin) return 2;
    for(int s=0;s<=runs;s++){
        const int start=s==runs?seed:seed+s, count=s==runs?runs:1;
        double error;
        int found;
        kcluster(k,n,d,values.data(),mask.data(),weight.data(),0,count,1000,method,dist,
            labels.data(),&error,&found,population.data(),s==runs?floor:0,start,start+count);
        std::cout<<std::setprecision(17)<<error;
        for(auto i:labels) std::cout<<' '<<i;
        std::cout<<'\n';
    }
}
"""

src=ROOT/'assets/demo/ChicagoSDOH.geojson'
fields=json.loads(Path(__file__).with_name('partition18-legacy.json').read_bytes())['fields']
rows=[f['properties'] for f in json.loads(src.read_bytes())['features']]
a=np.array([[r[name] for name in fields] for r in rows])
pop=np.array([r['Pop2014'] for r in rows])
u,s,v=np.linalg.svd((a-a.mean(0))/a.std(0,ddof=1),full_matrices=False)
scores=u[:,:4]*s[:4]
z=(scores-scores.mean(0))/scores.std(0,ddof=1)
ref=dict(fields=fields,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),cases={},
    revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip())
cases=[
    ('first','a',8,1,1,0),('random','a',8,150,1,0),('bound','a',8,150,1,200000),
    ('alt','a',8,20,42,0),('k15','a',15,150,1,0),
    ('medians','m',8,150,1,0),('medBound','m',8,150,1,200000),
    ('plus','b',8,150,1,0),
]
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(DRIVER)
    for split in (False,True):
        flags=['-ffp-contract=off'] if split else []
        subprocess.run(['clang++','-std=c++17','-O2',*flags,'-I'+str(OLD),'-I/opt/homebrew/include',
            'main.cpp',OLD/'Algorithms/cluster.cpp','-L/opt/homebrew/lib','-lboost_thread','-o','driver'],cwd=work,check=True)
        for name,method,k,runs,seed,floor in cases:
            if split and method!='a': continue
            if split: name='split'+name.capitalize()
            dist='b' if method=='m' else 'e'
            data=' '.join(map(str,[len(rows),4,k,runs,seed,floor,method,dist,*z.flat,*pop]))
            out=subprocess.check_output([work/'driver'],input=data,text=True)
            batch=np.fromstring(out,sep=' ').reshape(runs+1,len(rows)+1)
            labels=batch[:,1:].astype('uint8')
            raw=labels[-1]
            groups=sorted([np.flatnonzero(raw==i) for i in np.unique(raw)],key=lambda g:(-len(g),g[0]))
            assert len(groups)==k,name
            within=sum(np.sum((z[ids]-z[ids].mean(0))**2) for ids in groups)
            canonical=np.zeros(len(rows),int)
            for i,ids in enumerate(groups,1): canonical[ids]=i
            ok=[min(np.bincount(ids,weights=pop))>=floor for ids in labels[:-1]]
            i=min((i for i in range(runs) if ok[i]),key=lambda j:batch[j,0])
            assert np.array_equal(raw,labels[i]) and batch[-1,0]==batch[i,0]
            ref['cases'][name]=dict(k=k,starts=runs,seed=seed,bound=floor,method=method,
                labels=canonical.tolist(),within=within,ratio=1-within/np.sum(z*z),
                cost=batch[-1,0],accepted=sum(map(int,ok)),bestSeed=i+seed,
                trials=hashlib.sha256(labels[:-1].tobytes()).hexdigest())
            print(name,round(within,5),round(1-within/np.sum(z*z),6),i+seed,sum(ok))
Path(__file__).with_name('restarts75-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
