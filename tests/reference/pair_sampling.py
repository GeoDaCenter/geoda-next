"""Compile GeoDa's original random correlogram and attribute distance functions.

Use projected coordinates and an explicit 150 km cutoff. The disabled arc
and auto-diameter paths are guarded by abort(), not replaced with estimates.
"""
import hashlib,json,os
from pathlib import Path
from subprocess import run,check_output
from tempfile import TemporaryDirectory

root=Path(os.environ.get('GEODA_SOURCE','../geoda'))
reference=json.loads(Path(__file__).with_name('distance-plots.json').read_text())
def get(path):
    return check_output(['git','show',reference['revision']+':'+path],cwd=root).decode()
source=get('Explore/CorrelogramAlgs.cpp')
distance=get('Algorithms/distanceplot.cpp')
source=source[source.index('void CorrelogramAlgs::GetSamp'):source.index('bool CorrelogramAlgs::MakeCorrAllPairs')].replace('CorrelogramAlgs::','')
distance=distance[distance.index('bool DistancePlot::compute_var_dist'):distance.index('double DistancePlot::compute_geo_dist')].replace('DistancePlot::','')
# Count selected identities inside the original loop, without changing the draw.
assert source.count('out[b].num_pairs++;')==1
source=source.replace('out[b].num_pairs++;','out[b].num_pairs++; if (i == j) self_pairs++; if (b == 0) { endpoints.insert(i); endpoints.insert(j); }')
raw=Path('assets/demo/ItalyBanks.geojson').read_bytes()
assert hashlib.sha256(raw).hexdigest()==reference['sha256']
rows=[r['properties'] for r in json.loads(raw)['features']]
fields=['COORD_X','COORD_Y','LLP_16','TE_IN_16']
data=''.join(' '.join(str(r[k]) for k in fields)+'\n' for r in rows)
cpp=r"""
#include <set>
#include <boost/random.hpp>
#include <cmath>
#include <iostream>
#include <iomanip>
#include <vector>
struct wxRealPoint{double x,y;};
struct wxStopWatch{};
#define wxLogMessage(...)
#define LOG(...)
namespace GdaConst{uint64_t gda_user_seed=123456789;bool use_gda_user_seed=true;}
namespace PointSetAlgs{
double EstDiameter(const std::vector<wxRealPoint>&,bool,wxRealPoint&,wxRealPoint&){abort();}
}
namespace GenGeomAlgs{
double DegToRad(double){abort();}
double ComputeEucDist(double x1,double y1,double x2,double y2){
    return sqrt((x2-x1)*(x2-x1)+(y2-y1)*(y2-y1));
}
double ComputeArcDistRad(double,double,double,double){abort();}
}
struct CorreloBin {
    double dist_min=0,dist_max=0,corr_avg=0;
    bool corr_avg_valid=false;
    int num_pairs=0;
};
std::set<size_t> endpoints;
size_t self_pairs;
char dist_method;
const size_t num_vars=2;
std::vector<std::vector<double>> data(num_vars);
std::vector<std::vector<bool>> data_undefs(num_vars);
"""+source+distance+r"""
int main(){
    std::cout<<std::setprecision(17);
    std::vector<wxRealPoint> points;
    double x,y,v,q;
    while(std::cin>>x>>y>>v>>q){
        points.push_back({x,y});
        data[0].push_back(v);data[1].push_back(q);
    }
    size_t n=points.size();
    for(auto &a:data_undefs)a.resize(n,false);
    for(uint64_t seed:{123456789,31}){
        GdaConst::gda_user_seed=seed;
        for(int size:{1000000,10000}){
            std::vector<CorreloBin> bins;
            self_pairs=0;endpoints.clear();
            if(!MakeCorrRandSamp(points,data[0],data_undefs[0],false,150000,15,size,bins))return 2;
            std::cout<<self_pairs<<" "<<endpoints.size()<<" "<<*endpoints.rbegin()<<" ";
            for(auto b:bins)std::cout<<b.num_pairs<<" "<<b.corr_avg<<" ";
            std::cout<<"\n";
        }
    }
    for(auto &v:data){
        double m=0,sd=0;
        for(double x:v)m+=x;
        m/=n;
        for(double x:v)sd+=(x-m)*(x-m);
        sd=sqrt(sd/(n-1));
        for(double &x:v)x=(x-m)/sd;
    }
    for(size_t i=0;i<n;i++)for(size_t j=i+1;j<n;j++){
        auto a=points[i],b=points[j];
        double d=GenGeomAlgs::ComputeEucDist(a.x,a.y,b.x,b.y);
        if(d>=150000)continue;
        std::cout<<d<<" "<<i<<" "<<j;
        for(char method:{'e','m'}){
            double val=0;dist_method=method;
            if(compute_var_dist(i,j,val))abort();
            std::cout<<" "<<val;
        }
        std::cout<<"\n";
    }
}
"""
with TemporaryDirectory() as tmp:
    (Path(tmp)/'fixture.cpp').write_text(cpp)
    run(['clang++','-std=c++17','-O2','-I/opt/homebrew/include','fixture.cpp','-o','ref'],cwd=tmp,check=True)
    output=check_output(['./ref'],text=True,cwd=tmp,input=data).splitlines()
cases=[]
for seed in (123456789,31):
    for iterations in (1000000,10000):
        same,num,last,*row=output.pop(0).split()
        counts=list(map(int,row[::2]))
        cases.append(dict(seed=seed,size=iterations,count=sum(counts),counts=counts,avg=list(map(float,row[1::2])),
                          selfPairs=int(same),firstBinIDs=int(num),lastSlot=int(last)))
pairs=sorted([list(map(float,line.split())) for line in output])
assert len(pairs)==6579
controls=[dict(distance=d,i=int(i),j=int(j),euclidean=e,rootL1=r) for d,i,j,e,r in
          (pairs[k] for k in [0,75,300,6578])]
# Fit Fig. 15.12 with the same original Netlib implementation as distance_plots.py,
# here using the source C++ distances above and span .50 for all three metrics.
library=Path(os.environ.get('GEODA_CLAPACK',root/'build/native/BuildTools/clapack')).resolve()
loess=r"""
#include <iostream>
#include <vector>
#include <iomanip>
#include "Algorithms/loess.h"
int main() {
    std::vector<double>x,y;
    double a,b;
    while(std::cin>>a>>b){x.push_back(a);y.push_back(b);}
    std::vector<double>w(x.size(),1);
    loess model;
    prediction p;
    loess_setup(x.data(),y.data(),w.data(),x.size(),1,&model);
    model.model->span=.5;
    model.model->degree=2;
    loess_fit(&model);
    double points[20];
    for(int i=0;i<20;i++)points[i]=x.front()+(x.back()-x.front())/20*i;
    p.m=20;p.se=0;
    predict(points,&model,&p);
    std::cout<<std::setprecision(17);
    for(int i=0;i<20;i++)std::cout<<points[i]<<" "<<p.fit[i]<<"\n";
    pred_free_mem(&p);
    loess_free_mem(&model);
}
"""
grids={}
with TemporaryDirectory() as tmp:
    path=Path(tmp)
    for sub,files in [('Algorithms','loess.h S.h loess.c loessc.c loessf.c linpack_lite.c misc.c predict.c'),
                      ('Regression','blaswrap.h f2c.h')]:
        (path/sub).mkdir()
        for f in files.split():
            (path/sub/f).write_text(get(sub+'/'+f))
    (path/'plot.cpp').write_text(loess)
    run(['clang','-O2','-c',*sorted((path/'Algorithms').glob('*.c'))],cwd=tmp,check=True)
    run(['clang++','-std=c++17','-O2','plot.cpp',*sorted(path.glob('*.o')),
          library/'blas.a',library/'libf2c.a','-o','plot'],cwd=tmp,check=True)
    for metric,extract in [('euclidean',lambda p:p[3]),('cityblock',lambda p:p[4]**2),('rootL1',lambda p:p[4])]:
        trace=''.join(f'{p[0]} {extract(p)}\n' for p in pairs)
        curve=check_output(['./plot'],input=trace,cwd=tmp,text=True).splitlines()
        grids[metric]=[list(map(float,row.split())) for row in curve]
        assert len(grids[metric])==20
report=dict(grids=grids,revision=reference['revision'],sha256=reference['sha256'],source=reference['source'],
            scope='Original MakeCorrRandSamp, compute_var_dist',cases=cases,witness=controls)
Path(__file__).with_suffix('.json').write_text(json.dumps(report,indent=2)+'\n')
