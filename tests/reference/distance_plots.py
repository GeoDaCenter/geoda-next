"""Regenerate Ch. 15. GeoDa's original C++ all-pair implementation and
C/Netlib LOESS, plus independent SciPy pair distances. Requires GeoDa's
built CLAPACK archives. The committed fixture runs without C++ or Python.
"""
import hashlib,json,os
from pathlib import Path
from subprocess import run,check_output
from tempfile import TemporaryDirectory
import numpy as np
from scipy.spatial.distance import pdist

rev='4052f761b8c694d9a40d3902f6bed6c926881c95'
root=Path(os.environ.get('GEODA_SOURCE','../geoda')).resolve()
lib=Path(os.environ.get('GEODA_CLAPACK',root/'build/native/BuildTools/clapack')).resolve()
def get(path):
    return check_output(['git','show',rev+':'+path],cwd=root).decode()
def block(raw,start,end):
    lo=raw.index(start)
    return raw[lo:raw.index(end,lo)]
data=Path('assets/demo/ItalyBanks.geojson').read_bytes()
rows=json.loads(data)['features']
def col(k):
    return np.array([r['properties'][k] for r in rows],float)
xy=np.stack([col('COORD_X'),col('COORD_Y')],1)
llp,te=col('LLP_16'),col('TE_IN_16')
d=pdist(xy)
i,j=np.triu_indices(len(llp),1)
z=(llp-llp.mean())/llp.std()
report=dict(revision=rev,sha256=hashlib.sha256(data).hexdigest(),n=len(rows),
    source='https://lanselin.github.io/introbook_vol1/spatial-correlogram.html',
    metrics='SciPy Euclidean, C++ MakeCorrAllPairs, GeoDa LOESS at 20 abscissae',
    correlograms={},curves={})
src=get('Explore/CorrelogramAlgs.cpp')
with TemporaryDirectory() as tmp:
    td=Path(tmp)
    for sub,files in [('Algorithms','loess.h S.h loess.c loessc.c loessf.c linpack_lite.c misc.c predict.c'),
                      ('Regression','blaswrap.h f2c.h')]:
        (td/sub).mkdir()
        for f in files.split():
            (td/sub/f).write_text(get(sub+'/'+f))
    cpp=r'''
#include <vector>
#include <cmath>
#include <iostream>
#include <iomanip>
#include "Algorithms/loess.h"
struct wxRealPoint{double x,y;};
struct wxStopWatch{};
#define wxLogMessage(...)
#define LOG(...)
#define wxIsNaN std::isnan
namespace GenGeomAlgs{
double ComputeEucDist(double x1,double y1,double x2,double y2){
    return sqrt((x2-x1)*(x2-x1)+(y2-y1)*(y2-y1));
}
double ComputeArcDistRad(double,double,double,double){abort();}
}
namespace CorrelogramAlgs {
struct CorreloBin {
    double dist_min=0, dist_max=0, corr_avg=0;
    bool corr_avg_valid=false;
    int num_pairs=0;
};
''' + block(src,'void CorrelogramAlgs::GetSamp','bool CorrelogramAlgs::MakeCorrRandSamp').replace('CorrelogramAlgs::','') + block(src,'bool CorrelogramAlgs::MakeCorrAllPairs','bool CorrelogramAlgs::MakeCorrThresh').replace('CorrelogramAlgs::','') + r'''
}
int main(){
    std::cout<<std::setprecision(17);
    long n,degree; double span; int robust;
    std::cin>>n>>span>>degree>>robust;
    std::vector<double>x(n),y(n),w(n,1);
    if(degree==0){
        std::vector<wxRealPoint> p(n);
        for(int i=0;i<n;i++)std::cin>>p[i].x>>p[i].y>>y[i];
        std::vector<CorrelogramAlgs::CorreloBin>b;
        if(!CorrelogramAlgs::MakeCorrAllPairs(p,y,std::vector<bool>(n,false),false,10,b))return 2;
        for(auto v:b)std::cout<<v.num_pairs<<" "<<v.corr_avg<<"\n";
        return 0;
    }
    for(int i=0;i<n;i++)std::cin>>x[i]>>y[i];
    loess lo;
    prediction pre;
    loess_setup(x.data(),y.data(),w.data(),n,1,&lo);
    lo.model->span=span;lo.model->degree=degree;
    if(robust)lo.model->family=(char*)"symmetric";
    loess_fit(&lo);
    double points[20];
    for(int i=0;i<20;i++)points[i]=x.front()+(x.back()-x.front())/20*i;
    pre.m=20;pre.se=0;
    predict(points,&lo,&pre);
    for(int i=0;i<20;i++)std::cout<<points[i]<<" "<<pre.fit[i]<<"\n";
    pred_free_mem(&pre);
    loess_free_mem(&lo);
}
'''
    (td/'driver.cpp').write_text(cpp)
    run(['clang','-O2','-c',*sorted((td/'Algorithms').glob('*.c'))],cwd=td,check=True)
    run(['clang++','-std=c++17','-O2','driver.cpp',*sorted(td.glob('*.o')),lib/'blas.a',lib/'libf2c.a','-o','driver'],cwd=td,check=True)
    def legacy(a,span=0,degree=0,robust=0):
        raw=f'{len(a)} {span} {degree} {robust}\n'+'\n'.join(' '.join(map(str,row)) for row in a)
        return np.array([list(map(float,l.split())) for l in
            check_output([td/'driver'],input=raw.encode()).decode().splitlines()])
    original=legacy(np.c_[xy,llp])
    for name,bins,cut in [('all',10,None),('half',10,d.max()/2),('limit',10,150000),('fine',15,150000)]:
        keep=d<cut if cut else np.ones(len(d),bool)
        maximum=cut or d.max()
        cells=np.minimum(bins-1,(d[keep]/(maximum/bins)).astype(int))
        count=np.bincount(cells,minlength=bins)
        avg=np.bincount(cells,weights=(z[i]*z[j])[keep],minlength=bins)/count
        if name=='all':
            np.testing.assert_array_equal(count,original[:,0])
            np.testing.assert_allclose(avg,original[:,1],atol=1.e-12)
        report['correlograms'][name]=dict(bins=bins,cut=cut,total=int(count.sum()),count=count.tolist(),
            maximum=maximum,avg=avg.tolist(),links=[np.unique(np.r_[i[keep][cells==k],j[keep][cells==k]]).tolist()
                for k in [0,bins-1]])
        print(name,count.sum(),count[-1],avg[:3])
    for name,span,deg,robust,metric in [('default',.75,2,0,'one'),('local',.5,2,0,'one'),
                    ('linear',.5,1,0,'one'),('robust',.5,2,1,'one'),('both',.75,2,0,'euclidean'),
                    ('legacyL1',.75,2,0,'rootL1'),('L1',.75,2,0,'cityblock')]:
        fields=[llp] if metric=='one' else [llp,te]
        vals=np.array([(a-a.mean())/a.std(ddof=1) for a in fields]).T
        y=pdist(vals,'cityblock' if metric in ('cityblock','rootL1') else 'euclidean')
        if metric=='rootL1': y=np.sqrt(y)
        order=np.argsort(d,kind='stable')
        order=order[d[order]<150000]
        points=np.c_[d[order],y[order]]
        if name=='both':
            x=61+620*d/d[order].max()
            screen_y=342-305*y/2
            selected=(x>=194)&(x<=233)&(screen_y>=222)&(screen_y<=266)
            slots=np.unique(np.r_[i[selected],j[selected]])
            assert len(slots)==92
            report['moved']=sorted(str(int(col('idd')[k])) for k in slots)
        grid=legacy(points,span,deg,robust)
        assert grid.shape==(20,2) and np.isfinite(grid).all()
        report['curves'][name]=dict(span=span,degree=deg,family='symmetric' if robust else 'gaussian',
            metric=metric,grid=grid.tolist(),min=y[order].min(),max=y[order].max(),
            witness=[[int(i[k]),int(j[k]),float(d[k]),float(y[k])] for k in order[[0,75,300,-1]]])
        print(name,grid[0],grid[10])
Path('tests/reference/distance-plots.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
