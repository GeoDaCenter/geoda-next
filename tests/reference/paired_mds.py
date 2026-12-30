"""Reproduce Fig 3.15 with GeoDa's Thiessen and Local Moran routines.
Run python3 -B tests/reference/paired_mds.py <empty-output-directory>.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import legacy

tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
source=legacy.root/'assets/demo/ItalyBanks.geojson'
banks=[f['properties'] for f in json.loads(source.read_bytes())['features']]
assert len(banks)==261
ref=json.loads(Path(__file__).with_name('distance-weights.json').read_text())
assert legacy.digest(source)==ref['sha256']
base=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=base[:base.index('    Shapefile::Main data;')].replace('n!=85','n!=261')
driver=driver.replace('#include "GenUtils.h"','#include "GenUtils.h"\n#include "ShapeOperations/VoronoiUtils.h"')
driver+=r"""
    std::vector<double> x(n),y(n);
    for(int i=0;i<n;i++)src>>keys[i]>>values[i]>>x[i]>>y[i];
    std::vector<std::set<int>> edges;
    if(!src||!Gda::VoronoiUtils::PointsToContiguity(x,y,queen,edges))return 3;
    auto w=Gda::VoronoiUtils::NeighborMapToGal(edges);
"""
driver+=base[base.index('    if(!w)return 4;'):base.index('    a.CalcPseudoP_range(')]
driver+=r"""
    int cores=std::stoi(argv[5]);
    for(int i=0,start=0;i<cores;i++){
        int end=start+n/cores+(i<n%cores);
        a.CalcPseudoP_range(start,end-1,seed+start);
        start=end;
    }
    std::ofstream out(argv[7]);out<<std::setprecision(17);
    for(int i=0;i<n;i++)
        out<<keys[i]<<" "<<a.data1_vecs[0][i]<<" "<<a.lags_vecs[0][i]<<" "
           <<a.local_moran_vecs[0][i]<<" "<<a.GetLocalSignificanceValues(0)[i]<<" "
           <<a.GetClusterIndicators(0)[i]<<" "<<a.counts[i]<<"\n";
    delete[] w;
    return 0;
}
"""
exe=legacy.compile_reference(driver)
src,gal,out=[tmp/f for f in ['banks.txt','queen.gal','moran.txt']]
with src.open('w') as f:
    print(len(banks),file=f)
    for row in banks:
        print(int(row['idd']),row['TE_OUT_13'],row['COORD_X'],row['COORD_Y'],file=f)
params=dict(seed=123456789,permutations=99999,ranges=6)
subprocess.run([exe,src,'queen',str(params['permutations']),str(params['seed']),str(params['ranges']),gal,out],cwd=tmp,timeout=240,check=True)
neighbors=[[int(v)-1 for v in line.split()] for line in gal.read_text().splitlines()[2::2]]
fingerprint=hashlib.sha256(json.dumps(neighbors,separators=(',',':')).encode()).hexdigest()
assert fingerprint==ref['cases']['queen']['sha256']
data=[line.split() for line in out.read_text().splitlines()]
assert len(data)==261
result={k:[t(r[i]) for r in data] for i,(k,t) in enumerate([
    ('keys',str),('z',float),('lag',float),('local',float),('p',float),('quadrant',int),('exceed',int)])}
sources=['Explore/AbstractCoordinator.cpp','Explore/LisaCoordinator.cpp','ShapeOperations/VoronoiUtils.cpp',
         'ShapeOperations/GalWeight.cpp','GdaConst.cpp']
frozen=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={p:legacy.digest(legacy.old/p) for p in sources},fixture=legacy.digest(source),queen=fingerprint,
         params=params,result=result)
Path(__file__).with_name('embedding70-legacy.json').write_text(json.dumps(frozen,separators=(',',':'))+'\n')
print([sum(p<=.01 and label==q for p,label in zip(result['p'],result['quadrant'])) for q in range(1,5)])
