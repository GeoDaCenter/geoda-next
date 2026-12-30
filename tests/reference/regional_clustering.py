"""Ceará regionalization reference from GeoDa's Algorithms/redcap.cpp.
Pass --arizona to regenerate the 14-county worked examples in sections 10.2-10.4.
Use an adjacency-only GalElement adapter, run the original tree classes,
and cut the SCHC tree after n-k merges. No window or event loop.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib,json,shlex,subprocess,sys
import numpy as np
ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
az=sys.argv[1:]==['--arizona']
bounds=sys.argv[1:]==['--bounds']
if sys.argv[1:] and not (az or bounds):
    raise SystemExit('Usage: regional_clustering.py [--arizona | --bounds]')
if bounds:
    subprocess.run(['git','-C',OLD,'diff','--exit-code','HEAD','--','Algorithms/redcap.cpp','Algorithms/redcap.h'],check=True)
if az:
    from shapely.geometry import shape
    src=ROOT/'assets/demo/Arizona14.geojson'
    polygons=[shape(f['geometry']) for f in json.loads(src.read_bytes())['features']]
    assert len(polygons)==14
    base={'fields':['ue90'],'adjacency':[[j for j,q in enumerate(polygons) if i!=j and p.intersects(q)]
         for i,p in enumerate(polygons)]}
else:
    src=ROOT/'assets/demo/Ceara.geojson'
    base=json.loads(Path(__file__).with_name('spatial21-legacy.json').read_bytes())
    assert base['sha256']==hashlib.sha256(src.read_bytes()).hexdigest()
adj=base['adjacency']
props=[f['properties'] for f in json.loads(src.read_bytes())['features']]
a=np.array([[p[x] for x in base['fields']] for p in props])
z=(a-a.mean(0))/a.std(0,ddof=1)
result=dict(sha256=hashlib.sha256(src.read_bytes()).hexdigest(),revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),cases={})
pre=r"""
#include <iostream>
#include <vector>
#include <numeric>
struct GalElement: public std::vector<long>{
  const std::vector<long>& GetNbrs() const{return *this;}
  int Size() const{return size();}
};
namespace GdaConst { const bool gda_set_cpu_cores=false; const int gda_cpu_cores=1; }
"""
main=r"""
int main(){
 using namespace SpanningTreeClustering;
 std::string method,linkage;
 int n,p,k;
 double threshold;
 std::cin>>method>>linkage>>n>>p>>k>>threshold;
 std::vector<GalElement> adj(n);
 std::vector<double> controls(n);
 std::vector<bool> undef(n,false);
 std::vector<double*> d(n),x(n);
 for(int i=0;i<n;i++){
    x[i]=new double[p];
    d[i]=new double[n];
    int size;
    std::cin>>size>>controls[i];
    adj[i].resize(size);
    for(long& j:adj[i])std::cin>>j;
    for(int j=0;j<p;j++)std::cin>>x[i][j];
 }
 for(int i=0;i<n;i++)for(int j=0;j<n;j++){
    double s=0;
    for(int h=0;h<p;h++)s+=pow(x[i][h]-x[j][h],2);
    d[i][j]=linkage=="ward" || method=="skater"?s:sqrt(s);
 }
 if(!std::cin)return 1;
 AbstractClusterFactory* t;
 #define ARGS n,p,d.data(),x.data(),undef,adj.data(),threshold>0?controls.data():nullptr,threshold
 if(method=="skater")t=new Skater(ARGS);
 else if(linkage=="ward")t=new FullOrderWardRedCap(ARGS);
 else if(linkage=="complete")t=new FullOrderCLKRedCap(ARGS);
 else if(linkage=="average")t=new FullOrderALKRedCap(ARGS);
 else if(linkage=="single")t=new FullOrderSLKRedCap(ARGS);
 else t=new FirstOrderSLKRedCap(ARGS);
 std::vector<int> parent(n);
 std::iota(parent.begin(),parent.end(),0);
 int remaining=n;
 for(auto e:t->ordered_edges){
    int a=e->orig->id,b=e->dest->id;
    std::cout<<a<<" "<<b<<" ";
    if(remaining-->k){
        int old=parent[b],now=parent[a];
        for(auto& v:parent)if(v==old)v=now;
    }
 }
 std::cout<<"\n";
 std::vector<std::vector<int>> groups;
 if(method=="schc"){
    std::map<int,int> ids;
    for(int i=0;i<n;i++){
        int u=parent[i];
        if(!ids.count(u)){ids[u]=groups.size();groups.push_back({});}
        groups[ids[u]].push_back(i);
    }
 }else{t->Partitioning(k);groups=t->GetRegions();}
 std::sort(groups.begin(),groups.end(),[](auto &a,auto &b){return a.size()>b.size();});
 std::vector<int> labels(n);
 for(int i=0;i<groups.size();i++)for(int j:groups[i])labels[j]=i+1;
 for(int g:labels)std::cout<<g<<" ";
 std::cout<<"\n";
}
"""
def source(name):
    raw=(OLD/'Algorithms'/name).read_text()
    return '\n'.join(s for s in raw.splitlines() if not s.startswith('#include "'))
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(pre+source('redcap.h')+'\n'+source('redcap.cpp')+main)
    flags=shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'],text=True))
    subprocess.run(['clang++','-std=c++17','-O2','-I/opt/homebrew/include',
            'main.cpp',*flags,'-lboost_thread','-o','regional'],cwd=work,check=True)
    def solve(name,method,linkage='ward',k=12,limit=0,pop=False):
        n,p=z.shape
        text=[f'{method} {linkage} {n} {p} {k} {limit}']
        for i,neighbors in enumerate(adj):
            text.append(' '.join(map(str,[len(neighbors),props[i]['pop'] if pop else 1,*neighbors,*z[i]])))
        out=subprocess.check_output([work/'regional'],input='\n'.join(text),text=True,timeout=20).splitlines()
        edges=np.fromstring(out[0],dtype=int,sep=' ').reshape(n-1,2)
        labels=np.fromstring(out[1],dtype=int,sep=' ')
        assert len(labels)==n and min(labels)==1
        groups=[z[labels==i] for i in sorted(set(labels))]
        ratio=1-sum(np.sum((group-group.mean(0))**2) for group in groups)/np.sum(z**2)
        options=dict(method=method,linkage=linkage,k=k,minSize=1 if pop else max(1,limit),
                     bound=limit if pop else 0,boundField='pop' if pop else '')
        result['cases'][name]=dict(options=options,edges=edges.tolist(),labels=labels.tolist(),ratio=ratio)
        print(name,ratio,[len(g) for g in groups])
    if az:
        result.update(adjacency=adj,fields=base['fields'])
        solve('schc','schc','complete',4)
        solve('skater','skater','first',4)
        solve('redcap','redcap','complete',4)
    elif bounds:
        for k in [12,13,14,15]:
            solve('size'+str(k),'skater','first',k,10)
        for k in [6,7]:
            solve('pop'+str(k),'skater','first',k,845238,True)
    else:
        for method in ['schc','redcap']:
            for link in ['ward','complete','single','average']:
                solve(method+link,method,link)
        solve('first','redcap','first')
        solve('skater','skater','first')
        solve('size','skater','first',12,10)
        solve('population','skater','first',7,845238,True)
Path(__file__).with_name('arizona33-legacy.json' if az else 'bounds119-legacy.json' if bounds else 'regional21-legacy.json').write_text(json.dumps(result,separators=(',',':'))+'\n')
