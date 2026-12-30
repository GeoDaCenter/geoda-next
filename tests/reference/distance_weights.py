"""Rebuild the Italy chapter fixtures. No GUI or application under test.
Use unmodified Voronoi adjacency and box clipping from the original GeoDa;
all distances and matrix operations are independent NumPy / SciPy references.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import check_output,run
import os,json,hashlib
import numpy as np
from scipy.spatial.distance import cdist
rev='4052f761b8c694d9a40d3902f6bed6c926881c95'
def get(name):
    return check_output(['git','show',rev+':'+name],cwd=os.environ.get('GEODA_SOURCE','../geoda')).decode()
data=Path('assets/demo/ItalyBanks.geojson').read_bytes()
records=json.loads(data)['features']
def col(key):
    return np.array([row['properties'][key] for row in records])
xy=np.stack([col('COORD_X'),col('COORD_Y')],axis=1)
n=len(records)
assert n==261
vor=get('ShapeOperations/VoronoiUtils.cpp')
clip=get('GenGeomAlgs.cpp')
with TemporaryDirectory() as d:
    cpp=r'''
#include <algorithm>
#include <map>
#include <iostream>
#include <set>
#include <list>
#include <vector>
#include <boost/polygon/voronoi.hpp>
#define LOG_MSG(...)
struct wxStopWatch {};
struct SampleStatistics {
 static void CalcMinMax(const std::vector<double>& x,double& a,double& b){
   auto p=std::minmax_element(x.begin(),x.end()); a=*p.first;b=*p.second;
 }
};
using namespace boost::polygon;
namespace GenGeomAlgs{
 bool ClipToBB(double&,double&,double&,double&,const double&,const double&,const double&,const double&);
}
namespace Gda {namespace VoronoiUtils {
 bool PointsToContiguity(const std::vector<double>&,const std::vector<double>&,bool,std::vector<std::set<int>>&);
}}
'''+clip[clip.rindex('namespace GenGeomAlgs {',0,clip.index('const int INSIDE')):clip.index('/** convert input rectangle')]+vor[vor.index('namespace Gda {'):vor.index('/** Input: double precision x/y')]+vor[vor.index('std::list<int>* Gda::VoronoiUtils::getCellList'):vor.index('GalElement* Gda::VoronoiUtils::NeighborMapToGal')]+r'''
int main(){
 std::vector<double>x,y;
 double a,b;
 while(std::cin>>a>>b){x.push_back(a);y.push_back(b);}
 for(bool queen:{true,false}){
   std::vector<std::set<int>> m;
   if(!Gda::VoronoiUtils::PointsToContiguity(x,y,queen,m))return 2;
   for(auto& row:m){for(int j:row)std::cout<<j<<" ";std::cout<<"\n";}
 }
}'''
    (Path(d)/'main.cpp').write_text(cpp)
    run(['clang++','-std=c++17','-O2','-I/opt/homebrew/include','main.cpp','-o','ref'],cwd=d,check=True)
    lines=check_output(['./ref'],cwd=d,text=True,input=''.join(f'{x} {y}\n' for x,y in xy)).splitlines()
    assert len(lines)==2*n
def mask(rows):
    m=np.zeros((n,n),dtype=bool)
    for i,row in enumerate(rows):m[i,[int(v) for v in row.split()]]=True
    return m
d=cdist(xy,xy)
np.fill_diagonal(d,np.inf)
def knn(dist,k):
    m=np.zeros_like(dist,dtype=bool)
    m[np.arange(n)[:,None],np.argsort(dist,axis=1,kind='stable')[:,:k]]=True
    return m
threshold=d.min(axis=1).max()
kn=knn(d,6)
band=d<=73000
block=col('REGCODE')[:,None]==col('REGCODE')
np.fill_diagonal(block,False)
# Bank financial indicators in standardized attribute space.
attributes=['TE_IN_11','TE_IN_12','TE_IN_13','TE_IN_14']
z=np.stack([col(name) for name in attributes],axis=1)
z=(z-z.mean(axis=0))/z.std(axis=0,ddof=1)
cases=dict(default=d<=threshold,band=band,knn=kn,block=block,intersection=kn&band,
           union=kn|band,mutual=kn&kn.T,inclusive=kn|kn.T,
           queen=mask(lines[:n]),rook=mask(lines[n:]))
for metric in ['euclidean','cityblock']:
    distances=cdist(z,z,metric=metric)
    np.fill_diagonal(distances,np.inf)
    cases[metric]=knn(distances,6)
result={}
for key,m in cases.items():
    degree=m.sum(axis=1)
    rows=[np.flatnonzero(row).tolist() for row in m]
    fingerprint=hashlib.sha256(json.dumps(rows,separators=(',',':')).encode()).hexdigest()
    result[key]=dict(links=int(m.sum()),minimum=int(degree.min()),maximum=int(degree.max()),
        median=float(np.median(degree)),islands=np.flatnonzero(degree==0).tolist(),sha256=fingerprint)
    print(key,result[key]['links'],degree.min(),degree.max(),np.median(degree),m.mean()*100)
Path('tests/reference/distance-weights.json').write_text(json.dumps(dict(
    revision=rev,sha256=hashlib.sha256(data).hexdigest(),threshold=threshold,
    cases=result,attributes=attributes),indent=2)+'\n')
