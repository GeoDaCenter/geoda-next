"""Rebuild Oaxaca Chapter 17 references with the GeoDa source checkout.

Run python3 -B tests/reference/local_statistics.py runs/lisa27/ref [--full]. Uses the compiled
CMake objects only. No GUI, GeoDa project file or preprocessing in Rust.
"""
import json
import subprocess
import sys
from pathlib import Path
import legacy

legacy.require_source('Explore/GStatCoordinator.cpp')
tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
file=legacy.root/'assets/demo/Oaxaca.geojson'
rows=json.loads(file.read_bytes())['features']
assert len(rows)==570
# GStatCoordinator requires a live wx project. Supply its in-memory arrays
# directly, using the original calculation and randomization methods verbatim.
gstat=(legacy.old/'Explore/GStatCoordinator.cpp').read_text()
def extract(method):
    start=gstat.index('void GStatCoordinator::'+method+'(')
    return gstat[start:gstat.index('\n}',start)+2].replace('GStatCoordinator::','')
wrapper=r'''
#include "Explore/LocalGearyCoordinator.h"
#include <boost/math/distributions/normal.hpp>
struct TestG {
    int num_obs=570,num_time_vals=1,permutations;
    bool row_standardize=true,is_local_join_count=false;
    bool has_isolates[1]={false};
    std::vector<bool> x_undefs[1]={std::vector<bool>(570,false)};
    GalWeight* Gal_vecs[1];
    bool* G_defined,*G_defined_vecs[1]={new bool[570]};
    wxInt64 *nn_1_t,*num_neighbors_1[1]={nullptr};
    double n[1]={570},x_star[1]={0},x_sstar[1]={0},ExG[1]={1./569},ExGstar[1]={1./570};
    double mean_x[1],var_x[1],sdGstar[1];
    double *G,*G_star,*z,*p,*z_star,*p_star,*pseudo_p,*pseudo_p_star,*x;
    double *G_vecs[1]={new double[570]},*G_star_vecs[1]={new double[570]};
    double *z_vecs[1]={new double[570]},*p_vecs[1]={new double[570]};
    double *z_star_vecs[1]={new double[570]},*p_star_vecs[1]={new double[570]};
    double *pseudo_p_vecs[1]={new double[570]},*pseudo_p_star_vecs[1]={new double[570]};
    double *x_vecs[1];
''' + extract('CalcGs')+'\n'+extract('CalcPseudoP_range')+'\n};\n'
driver=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=legacy.once(driver,'n!=85','n!=570')
driver=legacy.once(driver,'struct Global {',wrapper+'\nstruct Global {')
driver=driver[:driver.index('    a.CalcPseudoP_range')] +r'''
    a.using_median=true;
    a.Calc();
    std::vector<std::vector<double>> vars={values};
    LocalGearyCoordinator gc(wxString::FromUTF8(argv[6]),n,vars,reps,false,true);
    gc.sig_local_geary_vecs[0]=new double[n];
    gc.sig_cat_vecs[0]=new int[n];
    TestG g;
    g.permutations=reps;
    g.Gal_vecs[0]=a.Gal_vecs[0];
    g.x_vecs[0]=values.data();
    for(int i=0;i<n;i++){
        g.G_defined_vecs[0][i]=true;
        g.x_star[0]+=values[i];
        g.x_sstar[0]+=values[i]*values[i];
    }
    auto mean=g.mean_x[0]=g.x_star[0]/n;
    auto var=g.var_x[0]=g.x_sstar[0]/n-mean*mean;
    g.sdGstar[0]=sqrt(var/(n*n*mean*mean));
    g.CalcGs();
    for(int i=0;i<n;i+=95){
        a.CalcPseudoP_range(i,i+94,seed+i);
        gc.CalcPseudoP_range(i,i+94,seed+i);
        g.CalcPseudoP_range(i,i+94,seed+i);
    }
    std::ofstream out(argv[7]);
    out<<std::setprecision(17);
    for(int i=0;i<n;i++){
        out<<keys[i]<<" "<<a.local_moran_vecs[0][i]<<" "<<a.GetLocalSignificanceValues(0)[i]<<" "<<a.GetClusterIndicators(0)[i]
           <<" "<<gc.local_geary_vecs[0][i]<<" "<<gc.sig_local_geary_vecs[0][i]<<" "<<gc.cluster_vecs[0][i]
           <<" "<<g.G[i]<<" "<<g.pseudo_p[i]<<" "<<(g.z[i]>0?1:2)
           <<" "<<g.G_star[i]<<" "<<g.pseudo_p_star[i]<<" "<<(g.z_star[i]>0?1:2)<<"\n";
    }
    out.close();
    delete[] w;
    return 0;
}
'''
exe=legacy.compile_reference(driver)
source=tmp/'oaxaca.txt'
with source.open('w') as f:
    print(len(rows),file=f)
    for row in rows:
        g=row['geometry']
        parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        rings=[ring for part in parts for ring in part]
        print(row['id'],row['properties']['p_PHA10'],len(rings),file=f)
        for ring in rings:
            print(len(ring),file=f)
            for a,b in ring:
                print(a,b,file=f)
target=tmp/'lisa.txt'
seed=123456789
perms=99999 if "--full" in sys.argv[2:] else 999
subprocess.run([exe,source,'queen',str(perms),str(seed),'0.05',tmp/'oaxaca.gal',target],cwd=tmp,timeout=600 if perms==99999 else 80,check=True)
sources=['Explore/LisaCoordinator.cpp','Explore/AbstractCoordinator.cpp','Explore/LocalGearyCoordinator.cpp',
         'Explore/GStatCoordinator.cpp','GenUtils.cpp','ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/GalWeight.cpp']
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},fixture=legacy.digest(file),seed=seed,permutations=perms,ranges=6,cases={})
lines=[line.split() for line in target.read_text().splitlines()]
assert [row[0] for row in lines]==[str(f['id']) for f in rows]
for j,name in enumerate(['medianLocal','gearyLocal','getis','getisStar']):
    local,p,q=zip(*[list(map(float,line[1+3*j:4+3*j])) for line in lines])
    out['cases'][name]=dict(local=local,p=p,quadrant=q)
    print(name,[sum(v<=.05 and k==i for v,k in zip(p,q)) for i in range(1,5)])
Path(__file__).with_name('lisa46-legacy.json' if perms==99999 else 'lisa27-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
