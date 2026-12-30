"""Compare original GeoDa DorlingCartogram.cpp at a fixed iteration count.
Uses no GeoDa GUI or Rust outputs. Requires Shapely 2, a C++ compiler, and
a sibling GeoDa checkout (or set GEODA_SOURCE). Run from the project root.
"""
from pathlib import Path
from subprocess import check_output,run
from tempfile import TemporaryDirectory
import os, math, hashlib, json
from shapely.geometry import shape, MultiPoint, box
from shapely.ops import voronoi_diagram

rev='4052f761b8c694d9a40d3902f6bed6c926881c95'
repo=Path(os.environ.get('GEODA_SOURCE','../geoda'))
def source(name):
    return check_output(['git','show',rev+':ShapeOperations/'+name],cwd=repo)

raw=Path('assets/demo/Ceara.geojson').read_bytes()
features=json.loads(raw)['features']
n=len(features)
assert n==184
# GeoDa's SampleStatistics and cartogram use the arithmetic mean, sample
# standard deviation and the exponential of each standardized size.
sizes=[f['properties']['housing'] for f in features]
mean=sum(sizes)/n
sd=math.sqrt(sum((x-mean)**2 for x in sizes)/(n-1))
p=[shape(f['geometry']).centroid for f in features]
bounds=MultiPoint(p).bounds
pad=.02*max(bounds[2]-bounds[0],bounds[3]-bounds[1])
clip=box(bounds[0]-pad,bounds[1]-pad,bounds[2]+pad,bounds[3]+pad)
tess=voronoi_diagram(MultiPoint(p),envelope=clip)
cells=[next(cell for cell in tess.geoms if cell.contains(a)).intersection(clip) for a in p]
adj=[[] for _ in p]
for i,cell in enumerate(cells):
    for j in range(i):
        if cell.intersection(cells[j]).length>1e-10:
            adj[i].append(j)
            adj[j].append(i)
assert min(map(len,adj))>0
lines=[str(n)]
for i,a in enumerate(p):
    line=[a.x,a.y,math.exp((sizes[i]-mean)/sd),len(adj[i]),*adj[i]]
    lines.append(' '.join(map(str,line)))
# Provide only the external data container, min/max helper, logging and
# stopwatch substitutes. Both C++ source files are compiled byte-for-byte.
driver=r"""
#include <iostream>
#include <iomanip>
#include <algorithm>
#include <cmath>
#include <vector>
#define LOG_MSG(...)
struct wxStopWatch { int Time(){return 1;} };
struct SampleStatistics {
    static void CalcMinMax(const std::vector<double> &v,double &a,double &b){
        auto p=std::minmax_element(v.begin(),v.end());
        a=*p.first;
        b=*p.second;
    }
};
class GalElement: public std::vector<int> {
public:
    int Size(){return size();}
};
#include "ShapeOperations/DorlingCartogram.cpp"
int main(){
    int n;
    std::cin>>n;
    std::vector<double> x(n),y(n),z(n);
    std::vector<GalElement> g(n);
    for(int i=0;i<n;i++){
        int k;
        std::cin>>x[i]>>y[i]>>z[i]>>k;
        g[i].resize(k);
        for(int &j:g[i])std::cin>>j;
    }
    double lo,hi;
    SampleStatistics::CalcMinMax(z,lo,hi);
    CartNbrInfo neighbors(g.data(),n);
    DorlingCartogram result(&neighbors,x,y,z,lo,hi);
    std::cout<<std::setprecision(17);
    for(int count:{1,99,100}){
        result.improve(count);
        for(int i=0;i<n;i++) std::cout<<result.output_x[i]<<" "<<result.output_y[i]<<" "<<result.output_radius[i]<<"\n";
    }
}
"""
with TemporaryDirectory() as base:
    d=Path(base)
    (d/'ShapeOperations').mkdir()
    (d/'wx').mkdir()
    for f in ('wx/msgdlg.h','wx/stopwatch.h','logger.h','GenUtils.h','ShapeOperations/GalWeight.h'):
        (d/f).touch()
    for f in ('DorlingCartogram.h','DorlingCartogram.cpp'):
        (d/'ShapeOperations'/f).write_bytes(source(f))
    (d/'driver.cpp').write_text(driver)
    run([os.getenv('CXX','c++'),'-std=c++17','-O2','-I.', 'driver.cpp','-o','dorling'],cwd=d,check=True)
    rows=check_output(['./dorling'],cwd=d,input='\n'.join(lines),text=True).splitlines()
assert len(rows)==n*3
samples={str(k):[list(map(float,row.split())) for row in rows[i*n:i*n+n]] for i,k in enumerate([1,100,200])}
record=dict(revision=rev,sha256=hashlib.sha256(raw).hexdigest(),field='housing',neighbors=adj,
            iterations=samples,sourceSHA256=hashlib.sha256(source('DorlingCartogram.cpp')).hexdigest())
Path('tests/reference/cartogram19-legacy.json').write_text(json.dumps(record,separators=(',',':'))+'\n')
print('PASS',n,'circles,',sum(map(len,adj))//2,'Voronoi edges, 1/100/200 original iterations')
