"""Run the original GeoDa Moran coordinator and randomization panel on Chicago CCA.
Usage: python3 tests/reference/moran_scatter_plot.py runs/moran23/ref
Dependencies and build paths are shared with legacy.py. The offline fixture
retains exact results and the source hashes. Nothing is installed.
"""
from pathlib import Path
import json
import sys
import subprocess
import legacy

directory = Path(sys.argv[1]).resolve()
directory.mkdir(parents=True,exist_ok=True)
legacy.tmp = directory
source = legacy.root/'assets/demo/ChicagoCCA.geojson'
rows = json.loads(source.read_bytes())['features']
assert len(rows) == 77
driver = Path(__file__).with_name('legacy.cpp.in').read_text()
driver = legacy.once(driver,'n!=85','n!=77')
driver = legacy.once(driver,'<<hex64(a.hash)','<<g.MMean<<" "<<g.MSdev')
driver = legacy.once(driver,'    out.close();','    for(auto v:g.MoranI)out<<v<<" ";\n    out.close();')
exe = legacy.compile_reference(driver)
files=['Explore/LisaCoordinator.cpp','ShapeOperations/Randik.cpp','DialogTools/RandomizationDlg.cpp',
       'ShapeOperations/GalWeight.cpp','ShapeOperations/PolysToContigWeights.cpp','GenUtils.cpp']
output=dict(revision=subprocess.check_output(['git','-C',str(legacy.old),'rev-parse','HEAD'],text=True).strip(),
            files={f:legacy.digest(legacy.old/f) for f in files},fixture=legacy.digest(source),cases={})
for method,seed,n in [('queen',123456789,999),('rook',12345,199)]:
    data=directory/'source.txt'
    with data.open('w') as f:
        print(len(rows),file=f)
        for r in rows:
            g=r['geometry']
            polys = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            rings = [ring for poly in polys for ring in poly]
            print(r['id'],r['properties']['INCPERCAP'],len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for x,y in ring:
                    print(x,y,file=f)
    result=directory/(method+'.txt')
    subprocess.run([exe,data,method,str(n),str(seed),'0.05',directory/(method+'.gal'),result],
                   cwd=directory,timeout=60,check=True)
    lines=result.read_text().splitlines()
    assert len(lines)==79
    i,p,count,fingerprint,mean,sd=lines[0].split()
    values=[float(x) for x in lines[-1].split()]
    assert len(values)==n
    data=[r.split() for r in lines[1:-1]]
    output['cases'][method]=dict(seed=seed,permutations=n,i=float(i),p=float(p),count=int(count),
        fingerprint=fingerprint,mean=float(mean),sd=float(sd),values=values,
        keys=[r[0] for r in data],z=[float(r[1]) for r in data],lag=[float(r[2]) for r in data])
    print(method,i,p,mean,sd)
Path(__file__).with_name('moran23-legacy.json').write_text(json.dumps(output,indent=2)+'\n')
