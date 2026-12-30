"""Vol 2 §12.2–3. Execute original spatial_validation and sub_joincount_ratio
with plain geometry and adjacency adaptors. ARI and NID are independent Python
references for the book equations, unavailable in the original GeoDa dialogs.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from itertools import combinations
from math import log,comb
import json,hashlib,subprocess,sys
import numpy as np
from scipy.cluster.hierarchy import linkage,cut_tree
from pyproj import Transformer
from shapely.ops import transform
from shapely.geometry import shape
from shapely.geometry.polygon import orient

ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
source=ROOT/'assets/demo/Ceara.geojson'
def saved(name):
    ref=json.loads(Path(__file__).with_name(name+'-legacy.json').read_bytes())
    assert ref['sha256']==hashlib.sha256(source.read_bytes()).hexdigest()
    return ref
base=saved('spatial21')
region=saved('regional21')['cases']
features=json.loads(source.read_bytes())['features']
a=np.array([[f['properties'][c] for c in base['fields']] for f in features])
n=len(a)
z=(a-a.mean(0))/a.std(0,ddof=1)
classes=cut_tree(linkage(z,'ward'),n_clusters=12).ravel()
ward=np.zeros(n,int)
for i,g in enumerate(sorted([np.flatnonzero(classes==c) for c in np.unique(classes)],key=lambda g:(-len(g),g[0])),1):
    ward[g]=i
labels=dict(kmeans=base['cases']['attributes']['labels'],ward=ward.tolist(),skater=region['skater']['labels'],
    schc=region['schcward']['labels'],redcap=region['redcapward']['labels'])
output='validity22-legacy.json'
if sys.argv[1:]==['--all']:
    # The three stochastic classifications are independent legacy C++ runs.
    zoning=saved('zoning22')['cases']
    labels.update(azp=zoning['anneal']['values'],init=zoning['schc']['values'],maxp=zoning['max5']['values'])
    output='validity63-legacy.json'
elif len(sys.argv)==3 and sys.argv[1]=='--next':
    # Validation-only reference. Feed the three actual Rust classifications
    # to GeoDa C++ without assuming their assignments match its own search.
    later=json.loads(Path(sys.argv[2]).read_text())
    assert later['fixture']==base['sha256'] and set(later['labels'])=={'azp','init','maxp'}
    for values in later['labels'].values():
        assert len(values)==n and set(values)==set(range(1,13))
    labels.update(later['labels'])
    output='validity63-next.json'
elif sys.argv[1:]:
    raise SystemExit('usage: cluster_validation.py [--all | --next path/to/labels63.json]')
ref=dict(sha256=base['sha256'],fields=base['fields'],revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),cases={},pairs={})
pre=r"""
#define __NO_THREAD__
#include <vector>
#include <iomanip>
struct GeoDaWeight:std::vector<std::vector<long>> {
 const std::vector<long>& GetNeighbors(int i) const {return at(i);}
 int GetNumObs() const {return size();}
};
namespace Shapefile {
 enum ShapeType {POLYGON,POINT_TYP};
 struct RecordContents {};
 struct PointContents:RecordContents {double x,y;};
 struct PolygonContents:RecordContents {
    int num_parts,num_points;
    std::vector<PointContents> points;
    std::vector<int> parts;
 };
}
"""
main=r"""
void show(Fragmentation f){
 std::cout<<f.n<<" "<<f.entropy<<" "<<f.std_entropy<<" "<<f.simpson<<" "<<f.std_simpson<<"\n";
}
int main(){
 int n,k;std::cin>>n>>k;
 GeoDaWeight w;w.resize(n);
 std::vector<std::vector<int>> clusters(k);
 std::vector<Shapefile::PolygonContents> polys(n);
 std::vector<Shapefile::RecordContents*> geometry;
 for(int i=0;i<n;i++){
    int g,c;std::cin>>g>>c;
    clusters[g-1].push_back(i);
    w[i].resize(c);
    for(auto& j:w[i])std::cin>>j;
    auto &p=polys[i];std::cin>>p.num_parts;
    for(int j=0;j<p.num_parts;j++){
        int count;std::cin>>count;
        p.parts.push_back(p.points.size());
        for(int h=0;h<count;h++){
            Shapefile::PointContents point;
            std::cin>>point.x>>point.y;
            p.points.push_back(point);
        }
    }
    p.num_points=p.points.size();
    geometry.push_back(&p);
 }
 if(!std::cin)return 2;
 SpatialValidation s(n,clusters,&w,geometry,Shapefile::POLYGON);
 std::cout<<std::setprecision(17);
 show(s.GetFragmentation());
 for(int i=0;i<k;i++){
    boost::unordered_map<int,bool> selected;
    for(int j:clusters[i])selected[j]=true;
    auto jc=sub_joincount_ratio("",selected,&w);
    std::cout<<jc.totalNeighbors<<" "<<jc.totalJoinCount<<" "<<jc.ratio<<" ";
    if(s.IsSpatiallyConstrained()){
        auto d=s.GetDiameterFromClusters()[i];
        std::cout<<d.steps<<" "<<d.ratio<<" "<<s.GetCompactnessFromClusters()[i].isoperimeter_quotient<<"\n";
    }else show(s.GetFragmentationFromClusters()[i]);
 }
}
"""
def read(name):
    raw=(OLD/'Algorithms'/name).read_text()
    return '\n'.join(s for s in raw.splitlines() if not s.startswith(('#include "','#include <ogrsf','#include <wx/')))+'\n'

projection=Transformer.from_crs(4326,32724,always_xy=True).transform
lines=[]
for f,adj in zip(features,base['adjacency']):
    geom=transform(projection,shape(f['geometry']))
    polys=[geom] if geom.geom_type=='Polygon' else geom.geoms
    rings=[r for poly in polys for p in [orient(poly,sign=-1.)] for r in [p.exterior,*p.interiors]]
    line=[len(adj),*adj,len(rings)]
    for ring in rings:
        line.extend([len(ring.coords),*np.asarray(ring.coords).flat])
    lines.append(' '.join(map(str,line)))

with TemporaryDirectory() as tmp:
    d=Path(tmp)
    code=pre+read('spatial_validation.h')+read('spatial_validation.cpp')
    code+=read('joincount_ratio.h').split('std::vector<JoinCountRatio>')[0]+'\n#endif\n'
    code+=read('joincount_ratio.cpp').split('std::vector<JoinCountRatio>')[0]+main
    (d/'main.cpp').write_text(code)
    subprocess.run(['clang++','-std=c++17','-O2','-I/opt/homebrew/include','main.cpp','-o','validity'],cwd=d,check=True)
    for key,vec in labels.items():
        text=f'{n} 12\n'+'\n'.join(f'{v} {line}' for v,line in zip(vec,lines))
        out=subprocess.check_output([d/'validity'],input=text,text=True,timeout=20)
        stats=[list(map(float,row.split())) for row in out.splitlines()]
        assert len(stats)==13
        ref['cases'][key]=dict(labels=vec,summary=stats[0],detail=stats[1:])
        print(key,stats[0],stats[1])
for first,second in combinations(labels,2):
    x,y=labels[first],labels[second]
    same_x,same_y,both=0,0,0
    for i,j in combinations(range(n),2):
        sx=x[i]==x[j]
        sy=y[i]==y[j]
        same_x+=sx
        same_y+=sy
        both+=sx and sy
    expected=same_x*same_y/comb(n,2)
    ari=(both-expected)/((same_x+same_y)/2-expected)
    p=np.zeros((12,12))
    for i,j in zip(x,y):p[i-1,j-1]+=1
    p/=n
    def entropy(prob):return -sum(v*log(v) for v in prob if v>0)
    hx,hy=entropy(p.sum(0)),entropy(p.sum(1))
    nid=1-(hx+hy-entropy(p.flat))/max(hx,hy)
    ref['pairs'][first+'-'+second]=dict(ari=ari,nid=nid)
    print(first,second,ari,nid)
Path(__file__).with_name(output).write_text(json.dumps(ref,separators=(',',':'))+'\n')
