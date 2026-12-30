"""Rebuild Chicago SDOH multivariate LISA and neighbor matches.
python3 -B tests/reference/multivariate_lisa.py runs/lisa28/ref [--full]
Geometry via PROJ/GEOS, neighbors and probabilities via SciPy, conditional
tests via GeoDa's linked C++ code. No application or renderer is started.
"""
import json,subprocess,sys
from pathlib import Path
import legacy
import numpy as np
from scipy.spatial.distance import cdist
from scipy.stats import hypergeom
from shapely.geometry import shape
from shapely.ops import transform
from pyproj import Transformer
file=legacy.root/'assets/demo/ChicagoSDOH.geojson'
rows=json.loads(file.read_bytes())['features']
names=['ChldPvt14','EP_CROWD','EP_UNINSUR']
arr=np.array([[r['properties'][c] for c in names] for r in rows])
n=len(rows)
assert n==791
def knn(a,k=6):
    # The six nearest neighbors are unique in space. Three attribute rows
    # have ties at k=6, for which the UI retains the earlier source row.
    distances=cdist(a,a,'sqeuclidean')
    np.fill_diagonal(distances,np.inf)
    idx=np.argsort(distances,kind='stable',axis=1)[:,:k]
    return np.sort(idx,axis=1).tolist()
attr=knn((arr-arr.mean(0))/arr.std(0,ddof=1))
def neighbors(epsg):
    proj=Transformer.from_crs(4326,epsg,always_xy=True)
    xy=[transform(proj.transform,shape(r['geometry'])).centroid.coords[0] for r in rows]
    return knn(xy)
def overlap(spatial):
    return [sorted(set(a)&set(b)) for a,b in zip(spatial,attr)]

tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
spatial=neighbors(3435)
matches=overlap(spatial)
assert np.bincount([len(v) for v in matches]).tolist()==[680,101,10]
gal=tmp/'sdoh.gal'
with gal.open('w') as f:
    print(n,file=f)
    for i,row in enumerate(spatial):
        print(i+1,len(row),file=f)
        print(*(j+1 for j in row),file=f)
src=tmp/'sdoh.txt'
with src.open('w') as f:
    for r in arr:print(*r,file=f)
driver=Path(__file__).with_name('legacy.cpp.in').read_text().split('extern "C" int geoda_reference')[0]+r'''
#include "Explore/LocalGearyCoordinator.h"
extern "C" int geoda_reference(int argc,char** argv){
  wxLog::EnableLogging(false);
  int n=791,reps=std::stoi(argv[3]),seed=123456789;
  std::vector<std::vector<double>> vars(3,std::vector<double>(n));
  std::ifstream src(argv[1]);
  for(int i=0;i<n;i++)for(auto& v:vars)src>>v[i];
  if(!src)return 1;
  auto path=wxString::FromUTF8(argv[2]);
  std::ofstream out(argv[4]);
  out<<std::setprecision(17);
  for(int dir=0;dir<2;dir++){
    const auto &x=vars[dir],&y=vars[1-dir];
    LisaCoordinator a(path,n,x,y,1,reps,true,true);
    // The file-only constructor reads the first column twice. Populate
    // both buffers as GeoDa's project constructor does, then standardize.
    std::copy(x.begin(),x.end(),a.data1_vecs[0]);
    std::copy(y.begin(),y.end(),a.data2_vecs[0]);
    a.StandardizeData();a.Calc();
    for(int i=0,start=0;i<6;i++){
      int end=start+n/6+(i<n%6);
      a.CalcPseudoP_range(start,end-1,seed+start);start=end;
    }
    for(int i=0;i<n;i++)out<<a.local_moran_vecs[0][i]<<" "<<a.GetLocalSignificanceValues(0)[i]
      <<" "<<a.GetClusterIndicators(0)[i]<<" "<<a.lags_vecs[0][i]<<"\n";
  }
  LocalGearyCoordinator gc(path,n,vars,reps,false,true);
  gc.sig_local_geary_vecs[0]=new double[n];
  gc.sig_cat_vecs[0]=new int[n];
  for(int i=0,start=0;i<6;i++){
    int end=start+n/6+(i<n%6);
    gc.CalcPseudoP_range(start,end-1,seed+start);start=end;
  }
  for(int i=0;i<n;i++)out<<gc.local_geary_vecs[0][i]<<" "<<gc.sig_local_geary_vecs[0][i]
    <<" "<<gc.cluster_vecs[0][i]<<" "<<gc.lags_vecs[0][i]<<"\n";
  out.close();return 0;
}
'''
exe=legacy.compile_reference(driver)
target=tmp/'results.txt'
permutations=99999 if '--full' in sys.argv[2:] else 999
subprocess.run([exe,src,gal,str(permutations),target],cwd=tmp,timeout=600,check=True)
sources=['Explore/LisaCoordinator.cpp','Explore/AbstractCoordinator.cpp','Explore/LocalGearyCoordinator.cpp',
         'DialogTools/nbrMatchDlg.cpp','GenUtils.cpp','ShapeOperations/GalWeight.cpp']
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},fixture=legacy.digest(file),
         fields=names,seed=123456789,permutations=permutations,ranges=6,epsg=3435,cases={},
         keys=[row['id'] for row in rows],spatial=spatial,attribute=attr,matches=matches,
         p=[float(hypergeom.pmf(len(row),n-1,6,6)) if row else None for row in matches])
values=np.loadtxt(target).reshape(3,n,4)
for name,v in zip(['forward','reverse','multi'],values):
    out['cases'][name]={k:a.tolist() for k,a in zip(['local','p','quadrant','lag'],v.T)}
    print(name, np.bincount(np.where(v[:,1]<=.05,v[:,2],0).astype(int)))
Path(__file__).with_name('lisa54-legacy.json' if permutations==99999 else 'lisa28-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
