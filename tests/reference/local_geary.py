"""II §§2.5.2–3. Headless original GeoDa (prebuilt CMake objects required).

Run python3 -B tests/reference/local_geary.py. Preserve the original feature
order, source ID, Queen weights, seed and 99,999 draws. Six ranges reproduce
the existing exercise. A single range is a predeclared sensitivity check.
NumPy independently computes the signed PC1 used by C++ Local Geary.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib,json,subprocess
import numpy as np
import legacy

here=Path(__file__).resolve().parent
source=legacy.root/'assets/demo/ItalyBanks.geojson'
banks=[f['properties'] for f in json.loads(source.read_bytes())['features']]
baseline=json.loads((here/'embedding70-legacy.json').read_bytes())
names='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split()
geo='INTR_13 EQLN_13 CAPRAT13'.split()
assert len(banks)==261 and legacy.digest(source)==baseline['fixture']
a=np.array([[b[f] for f in names] for b in banks])
z=(a-a.mean(0))/a.std(0,ddof=1)
eigenvalues,v=np.linalg.eigh(z.T@z/(len(banks)-1))
pc=z@v[:,-1]
if pc[0]<0:pc=-pc
assert abs(pc[0]-2.2624)<.00005
base=(here/'legacy.cpp.in').read_text()
driver=base.split('extern "C" int geoda_reference')[0]+r"""
#include "Explore/LocalGearyCoordinator.h"
#include "ShapeOperations/VoronoiUtils.h"
extern "C" int geoda_reference(int argc,char** argv){
    wxLog::EnableLogging(false);
    constexpr int n=261;
    int reps=std::stoi(argv[3]),seed=std::stoi(argv[4]);
    std::vector<double> x(n),y(n);
    std::vector<std::vector<double>> single(1,std::vector<double>(n)),multi(3,std::vector<double>(n));
    std::ifstream source(argv[1]);
    for(int i=0;i<n;i++){
        source>>x[i]>>y[i]>>single[0][i];
        for(auto& v:multi)source>>v[i];
    }
    std::vector<std::set<int>> edges;
    if(!source||!Gda::VoronoiUtils::PointsToContiguity(x,y,true,edges))return 1;
    auto w=Gda::VoronoiUtils::NeighborMapToGal(edges);
"""
driver+=base[base.index('    if(!w)return 4;'):base.index('    Observed a(')].replace('argv[6]','argv[2]')
driver+=r"""
    std::ofstream out(argv[5]);
    out<<std::setprecision(17);
    auto run=[&](int cores,std::vector<std::vector<double>> vars){
        LocalGearyCoordinator geary(wxString::FromUTF8(argv[2]),n,vars,reps,false,true);
        geary.sig_local_geary_vecs[0]=new double[n];
        geary.sig_cat_vecs[0]=new int[n];
        for(int j=0,start=0;j<cores;j++){
            int end=start+n/cores+(j<n%cores);
            geary.CalcPseudoP_range(start,end-1,seed+start);
            start=end;
        }
        for(int i=0;i<n;i++)out<<geary.local_geary_vecs[0][i]<<" "
            <<geary.sig_local_geary_vecs[0][i]<<" "<<geary.cluster_vecs[0][i]<<"\n";
    };
    run(6,single);
    run(6,multi);
    run(1,multi);
    delete[] w;
    return 0;
}
"""
with TemporaryDirectory() as tmp:
    legacy.tmp=Path(tmp)
    exe=legacy.compile_reference(driver)
    src,gal,out=[Path(tmp)/f for f in ('banks.txt','queen.gal','scores.txt')]
    with src.open('w') as stream:
        for b,score in zip(banks,pc):
            print(b['COORD_X'],b['COORD_Y'],score,*[b[f] for f in geo],file=stream)
    subprocess.run([exe,src,gal,'99999','123456789',out],cwd=tmp,timeout=500,check=True)
    neighbors=[[int(v)-1 for v in line.split()] for line in gal.read_text().splitlines()[2::2]]
    digest=hashlib.sha256(json.dumps(neighbors,separators=(',',':')).encode()).hexdigest()
    assert digest==baseline['queen']
    table=np.loadtxt(out).reshape(3,261,3)
sources=['Explore/LocalGearyCoordinator.cpp','ShapeOperations/GalWeight.cpp','ShapeOperations/VoronoiUtils.cpp']
ref=dict(queen=digest,neighbors=neighbors,fixture=legacy.digest(source),fields=geo,keys=[str(int(b['idd'])) for b in banks],
         revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},scores=pc.tolist(),cases={})
for tag,values in zip(['pc','multi','serial'],table):
    ref['cases'][tag]=dict(zip(['local','p','quadrant'],values.T.tolist()))
    print(tag,int(sum(values[:,1]<=.01)),np.bincount(values[values[:,1]<=.01,2].astype(int)),values[ref['keys'].index('91'),1])
(here/'geary143-legacy.json').write_text(json.dumps(ref,allow_nan=False,separators=(',',':'))+'\n')
