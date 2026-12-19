"""Chicago SDOH §7.2–7.3 numerical reference, GeoDa's unmodified C++."""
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
#include <vector>
#include "Algorithms/cluster.h"
#include "Algorithms/pam.h"
int main(){
    int n,d,k,method;
    std::cin >> n >> d >> k >> method;
    std::vector<double> data(n*d),weight(d,1.);
    std::vector<int> valid(d,1),labels(n);
    std::vector<int*> mask(n,valid.data());
    std::vector<double*> values(n);
    for(auto& v:data) std::cin>>v;
    for(int i=0;i<n;i++)values[i]=data.data()+i*d;
    if(!std::cin)return 2;
    if(method==0){
      double error;
      int found;
      kcluster(k,n,d,values.data(),mask.data(),weight.data(),0,150,1000,'m','b',
        labels.data(),&error,&found,nullptr,0,1,151);
      for(auto i:labels)std::cout<<i<<' ';
    }else{
      auto distances=distancematrix(n,d,values.data(),mask.data(),weight.data(),'b',0);
      RawDistMatrix dist(distances);
      LAB lab(&dist,123456789);
      BUILD build(&dist);
      PAMInitializer *init=&lab;
      if(method==2)init=&build;
      FastPAM model(n,&dist,init,k,0,1);
      model.run();
      for(auto i:model.getMedoids())std::cout<<i<<' ';
    }
}
"""
src=ROOT/'assets/demo/ChicagoSDOH.geojson'
base=json.loads((ROOT/'tests/reference/partition18-legacy.json').read_bytes())
fields=base['fields']
features=json.loads(src.read_bytes())['features']
ref=dict(sha256=hashlib.sha256(src.read_bytes()).hexdigest(),
  revision=subprocess.check_output(['git','-C',OLD,'rev-parse','HEAD'],text=True).strip(),cases={})
a=np.array([[f['properties'][c] for c in fields] for f in features])
u,s,v=np.linalg.svd((a-a.mean(0))/a.std(0,ddof=1),full_matrices=False)
scores=u[:,:4]*s[:4]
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
    for i,name in enumerate(['medians','lab','build']):
        rows=geo if i else scores
        z=(rows-rows.mean(0))/rows.std(0,ddof=1)
        text=' '.join(map(str,[len(rows),rows.shape[1],8,i,*z.flat]))
        raw=np.fromstring(subprocess.check_output([work/'driver'],input=text,text=True),dtype=int,sep=' ')
        if i:
            d=np.abs(z[:,None]-z[None,:]).sum(axis=2)
            representatives=raw.copy()
            raw=d[:,representatives].argmin(1)
            global_center=z[np.sqrt(d).sum(1).argmin()]
        else:
            global_center=np.median(z,axis=0)
        rank=sorted(np.unique(raw),key=lambda c:(-(raw==c).sum(),np.flatnonzero(raw==c)[0]))
        within=0.
        squared=0.
        labels=np.zeros(len(rows),int)
        for j,c in enumerate(rank,1):
            labels[raw==c]=j
            grp=z[raw==c]
            middle=z[representatives[c]] if i else np.median(grp,axis=0)
            within+=np.sum(abs(grp-middle))
            squared+=np.sum((grp-grp.mean(0))**2)
        total=np.sum(abs(z-global_center))
        medoids=[int(representatives[c]) for c in rank] if i else []
        ref['cases'][name]=dict(labels=labels.tolist(),medoids=medoids,total=total,within=within,
           distanceRatio=within/total,ratio=1-squared/np.sum(z*z))
        print(name,total,within,within/total,1-squared/np.sum(z*z),medoids)
(ROOT/'tests/reference/medians18-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
