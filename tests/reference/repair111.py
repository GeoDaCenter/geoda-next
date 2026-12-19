"""II §9.5. Record the serial GeoDa Make Spatial trajectory.
Instrument UpdateComponent at entry. Keep all choices in spatial_kmeans.cpp.
"""
import json,subprocess,os
from pathlib import Path
from tempfile import TemporaryDirectory

here=Path(__file__).resolve().parent
old=here.parents[1].parent/'geoda'
ref=json.loads((here/'spatial21-legacy.json').read_bytes())
cppdir=old/'Algorithms'
subprocess.run(['git','-C',old,'diff','--exit-code',ref['revision'],'--',
                'Algorithms/spatial_kmeans.cpp','Algorithms/spatial_kmeans.h'],check=True)
cpp=(cppdir/'spatial_kmeans.cpp').read_text().replace('#include "../ShapeOperations/GeodaWeight.h"',"""
#include <vector>
#include <iostream>
struct GeoDaWeight {
    std::vector<std::vector<long>> adj;
    const auto& GetNeighbors(int i) const {return adj[i];}
};""")
marker='    // update cluster_dict first!!'
assert cpp.count(marker)==1
cpp=cpp.replace(marker,r"""
    std::cout << moved_comp->GetClusterId()+1 << ' ' << target->GetClusterId()+1 << ' '
              << moved_comp->GetSize();
    for (int i:moved_comp->GetElements())std::cout<<' '<<i;
    for (int i:target->GetElements())std::cout<<' '<<i;
    std::cout<<'\n';""")
cpp+=r"""
int main(){
    int n,k; std::cin >> n >> k;
    GeoDaWeight w;
    std::vector<std::vector<int>> groups(k);
    w.adj.resize(n);
    for(int i=0;i<n;i++){
        int g,d;
        std::cin>>g>>d;
        groups[g-1].push_back(i);
        w.adj[i].resize(d);
        for(auto& item:w.adj[i])std::cin>>item;
    }
    SpatialKMeans s(n,groups,&w);
    s.Run();
    if(!s.IsValid())return 1;
}
"""
traces={}
with TemporaryDirectory() as tmp:
    exe=Path(tmp)/'spatial'
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(cppdir),
                    '-I'+os.environ.get('BOOST_INCLUDE','/opt/homebrew/include'),'-x','c++','-','-o',exe],
                    input=cpp,text=True,check=True)
    for name in ('attributes','include','repair'):
        labels=ref['cases'][name]['labels'][:]
        args=[len(labels),max(labels)]
        for g,row in zip(labels,ref['adjacency']):
            args.extend([g,len(row),*row])
        lines=subprocess.check_output([exe],input=' '.join(map(str,args)),text=True).splitlines()
        moves=[]
        for line in lines:
            a,b,n,*slots=map(int,line.split())
            assert all(labels[i]==a for i in slots[:n]) and all(labels[i]==b for i in slots[n:])
            moves.append({'from':a,'to':b,'slots':slots[:n],'target':slots[n:]})
            for i in slots[:n]:
                labels[i]=b
        if name=='attributes':
            assert labels==ref['cases']['repair']['labels']
        print(name,len(moves),moves[:2])
        traces[name]=moves
out=dict(revision=ref['revision'],sha256=ref['sha256'],traces=traces)
(here/'repair111-legacy.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
