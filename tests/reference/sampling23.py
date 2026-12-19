"""Chicago SDOH §7.3.2 numerical reference, GeoDa's unmodified C++."""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import hashlib
import json
import shlex
import numpy as np
from shapely.geometry import shape
from shapely.ops import transform
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[2]
OLD=ROOT.parent/'geoda'
DRIVER=r"""
#include <iostream>
#include <iomanip>
#include <vector>
#include "Algorithms/cluster.h"
#include "Algorithms/pam.h"
int main(){
    int n,d,k,method,samples,keep,seed,build;
    double size;
    std::cin >> n >> d >> k >> method >> samples >> size >> keep >> seed >> build;
    std::vector<double> data(n*d),weight(d,1.);
    std::vector<int> valid(d,1),labels(n);
    std::vector<int*> mask(n,valid.data());
    std::vector<double*> values(n);
    for(auto& v:data) std::cin>>v;
    for(int i=0;i<n;i++)values[i]=data.data()+i*d;
    if(!std::cin)return 2;
    auto distances=distancematrix(n,d,values.data(),mask.data(),weight.data(),'b',0);
    RawDistMatrix dist(distances);
    std::vector<int> medoids;
    double score;
    if(method==0){
        LAB lab(&dist,seed);
        BUILD greedy(&dist);
        PAMInitializer* init=&lab;
        if(build)init=&greedy;
        FastCLARA clara(n,&dist,init,k,0,1,samples,size,!keep,seed);
        score=clara.run();
        medoids=clara.getMedoids();
    }else{
        FastCLARANS clarans(n,&dist,k,samples,size,seed);
        score=clarans.run();
        medoids=clarans.getMedoids();
    }
    std::cout<<std::setprecision(17)<<score<<" ";
    for(auto i:medoids)std::cout<<i<<' ';
}
"""
src=ROOT/'assets/demo/ChicagoSDOH.geojson'
features=json.loads(src.read_bytes())['features']
ref=dict(sha256=hashlib.sha256(src.read_bytes()).hexdigest(),
  revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),cases={})
project=Transformer.from_crs(4326,3435,always_xy=True)
geo=np.array([transform(project.transform,shape(f['geometry'])).centroid.coords[0] for f in features])
ref['centroids']=geo[:6].tolist()
with TemporaryDirectory() as tmp:
    work=Path(tmp)
    (work/'main.cpp').write_text(DRIVER)
    flags=shlex.split(subprocess.check_output(['wx-config','--cxxflags','--libs','base'],text=True))
    subprocess.run(['clang++','-std=c++17','-O2','-I'+str(OLD),'-I/opt/homebrew/include',
            'main.cpp',OLD/'Algorithms/cluster.cpp',OLD/'Algorithms/pam.cpp',*flags,
            '-lboost_thread','-o','driver'],cwd=work,check=True)
    z=(geo-geo.mean(0))/geo.std(0,ddof=1)
    distances=np.abs(z[:,None]-z[None,:]).sum(axis=2)
    for name,method,samples,size,keep,seed,build in [
        ('clara',0,10,112,1,123456789,0), ('claraBuild',0,10,112,1,123456789,1),
        ('independent',0,5,112,0,123456789,0), ('large',0,2,250,1,123456789,0),
        ('seed',0,7,100,1,2345,1), ('clarans',1,2,.025,0,123456789,0),
        ('wide',1,4,.05,0,123456789,0), ('other',1,3,.1,0,2345,0)]:
        text=' '.join(map(str,[len(geo),2,8,method,samples,size,keep,seed,build,*z.flat]))
        output=np.fromstring(subprocess.check_output([work/'driver'],input=text,text=True),dtype=float,sep=' ')
        cpp_score=output[0]
        medoids=output[1:].astype(int)
        assert len(set(medoids))==8
        selected=distances[:,medoids]
        labels=selected.argmin(1)
        within=selected.min(1).sum()
        cost=np.sqrt(selected.min(1)).sum()
        options=dict(method='clara' if method==0 else 'clarans',samples=samples,sampling=size,seed=seed)
        if method==0:options.update(keepMedoids=bool(keep),initialization='build' if build else 'lab')
        ref['cases'][name]=dict(options=options,medoids=medoids.tolist(),labels=labels.tolist(),
             within=within,cost=cost,cppScore=cpp_score)
        print(name,medoids,within,cost,cpp_score)
(ROOT/'tests/reference/sampling23-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
