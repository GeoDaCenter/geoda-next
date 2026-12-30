"""Independent Ceará K-Means results. GeoDa C++, pyproj, shapely and NumPy."""
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform
from scipy.sparse.csgraph import connected_components
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess,sys
import hashlib
import json
import numpy as np
probe=sys.argv[1:]==['--weights']
if sys.argv[1:] and not probe:
    raise SystemExit("Usage: spatial_clustering.py [--weights]")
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
    for(auto& v:weight) std::cin>>v;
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
src=ROOT/'assets/demo/Ceara.geojson'
features=json.loads(src.read_bytes())['features']
x="mobility environ housing sanitation infra gdpcap".split()
a=np.array([[f['properties'][name] for name in x] for f in features])
z=(a-a.mean(0))/a.std(0,ddof=1)
poly=[shape(f['geometry']) for f in features]
neighbors=np.array([[i!=j and p.intersects(q) for j,q in enumerate(poly)] for i,p in enumerate(poly)])
ref=dict(fields=x,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),cases={},
          revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip())
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(DRIVER)
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include',
            'main.cpp',OLD/'Algorithms/cluster.cpp','-L/opt/homebrew/lib','-lboost_thread','-o','means'],cwd=work,check=True)
    def solve(rows,fit,weight=None):
        if weight is None:weight=np.ones(rows.shape[1])
        text=' '.join(map(str,[len(rows),rows.shape[1],12,150,1,0,*rows.flat,*weight,*np.ones(len(rows))]))
        raw=np.fromstring(subprocess.check_output([work/'means'],input=text,text=True),dtype=int,sep=' ')
        groups=sorted([np.flatnonzero(raw==i) for i in np.unique(raw)],key=lambda g:(-len(g),g[0]))
        assert len(groups)==12
        within=0.
        labels=np.zeros(len(rows),int)
        components=[]
        for i,ids in enumerate(groups,1):
            labels[ids]=i
            within+=np.sum((fit[ids]-fit[ids].mean(0))**2)
            components.append(connected_components(neighbors[ids,:][:,ids],directed=False,return_labels=False))
        return dict(labels=labels.tolist(),ratio=1-within/np.sum((fit-fit.mean(0))**2),components=components,
                    sizes=list(map(len,groups)))
    ref['cases']['attributes']=solve(z,z)
    for epsg in [32724]:
        project=Transformer.from_crs(4326,epsg,always_xy=True)
        xy=np.array([transform(project.transform,p).centroid.coords[0] for p in poly])
        geo=(xy-xy.mean(0))/xy.std(0,ddof=1)
        both=np.hstack([z,geo])
        ref['cases']['only']=solve(xy,xy)
        ref['cases']['include']=solve(both,both)
        cache={}
        def weighted(w):
            v=int(100*w)/100
            if v not in cache:cache[v]=solve(np.hstack([geo,z]),z,[v/2]*2+[(1-v)/6]*6)
            return cache[v]
        left,right=0.,1.
        while right-left>.0001:
            mid=(left+right)/2
            if mid<.01 or mid>.99:break
            if max(weighted(mid)['components'])==1:right=mid
            else:left=mid
        ref['cases']['auto']=weighted(right)
        ref['autoWeight']=right
        ref['cases']['manual']=weighted(.5)
        ref['centroids']=xy[:6].tolist()
        if probe:
            # Reproduce the integer positions of the original weight slider.
            # Keep the exact interval endpoints, not just the final answer.
            left,right=0.,1.
            trace=[]
            while right-left>.0001:
                mid=(left+right)/2
                if mid<.01 or mid>.99:break
                ok=max(weighted(mid)['components'])==1
                trace.append([left,right,mid,int(mid*100),ok])
                if ok:right=mid
                else:left=mid
            for i in [0,25,29,57,58,75,*range(80,101)]:
                v=i/100
                if v not in cache:cache[v]=solve(np.hstack([geo,z]),z,[v/2]*2+[(1-v)/6]*6)
            trials={round(v*100):r for v,r in cache.items()}
            for i,r in sorted(trials.items()):
                print(i,round(r['ratio'],6),sum(r['components']))
            ref.update(trace=trace,trials=trials,centroids=xy.tolist())
            ref['adjacency']=[np.flatnonzero(row).tolist() for row in neighbors]
            Path(__file__).with_name('weights67-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
            break
        print(epsg,right)
        for name,c in ref['cases'].items():print(name,c['ratio'],c['sizes'],c['components'])

    if probe:sys.exit(0)
    # The source algorithm accesses the weight object only via GetNeighbors.
    # Substitute a read-only adjacency adapter to run without a wx event loop.
    cpp=(OLD/'Algorithms/spatial_kmeans.cpp').read_text().replace('#include "../ShapeOperations/GeodaWeight.h"',"""
#include <vector>
struct GeoDaWeight {
    std::vector<std::vector<long>> adj;
    const auto& GetNeighbors(int i) const {return adj[i];}
};""")
    (work/'sc.cpp').write_text(cpp+"""
int main() {
    int n,k;
    std::cin>>n>>k;
    GeoDaWeight w;
    std::vector<std::vector<int>> groups(k);
    w.adj.resize(n);
    for(int i=0;i<n;i++){
        int label,d;
        std::cin>>label>>d;
        groups[label-1].push_back(i);
        w.adj[i].resize(d);
        for(auto& item:w.adj[i])std::cin>>item;
    }
    SpatialKMeans s(n,groups,&w);
    s.Run();
    if(!s.IsValid())return 1;
    auto out=s.GetClusters();
    std::vector<int> labels(n);
    for(int i=0;i<k;i++)for(auto j:out[i])labels[j]=i+1;
    for(int x:labels)std::cout<<x<<' ';
}
""")
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD/'Algorithms'),'-I/opt/homebrew/include',
            'sc.cpp','-o','spatial'],cwd=work,check=True)
    def make(labels):
        content=['184 12']
        for label,row in zip(labels,neighbors):
            ids=np.flatnonzero(row)
            content.append(' '.join(map(str,[label,len(ids),*ids])))
        raw=np.fromstring(subprocess.check_output([work/'spatial'],input='\n'.join(content),text=True),dtype=int,sep=' ')
        within=0.
        for label in set(raw):
            group=z[raw==label]
            within+=np.sum((group-group.mean(0))**2)
        return dict(labels=raw.tolist(),ratio=1-within/np.sum(z**2))
    ref['cases']['repair']=make(ref['cases']['attributes']['labels'])
    print('repair',ref['cases']['repair']['ratio'])
    ref['adjacency']=[np.flatnonzero(row).tolist() for row in neighbors]
Path(__file__).with_name('spatial21-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
