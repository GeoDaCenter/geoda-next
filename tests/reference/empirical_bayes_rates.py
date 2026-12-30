"""Raw and adjusted Moran panels on the same unrounded Oaxaca observations.
Regenerate with python3 -B tests/reference/empirical_bayes_rates.py runs/lesson132/ref
"""
from pathlib import Path
import json
import subprocess
import sys

import legacy

legacy.require_source('ShapeOperations/RateSmoothing.cpp')
tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
file=legacy.root/'assets/demo/Oaxaca.geojson'
rows=json.loads(file.read_bytes())['features']
assert len(rows)==570
driver=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=legacy.once(driver,'#include "GenUtils.h"','#include "GenUtils.h"\n#include "ShapeOperations/RateSmoothing.h"')
driver=legacy.once(driver,'n!=85','n!=570')
driver=legacy.once(driver,'std::vector<double> values(n);','int mode;src>>mode;std::vector<double> values(n),base(n);')
driver=legacy.once(driver,'>>values[i]>>count','>>values[i]>>base[i]>>count')
driver=legacy.once(driver,'    Observed a(','''
    if(mode==1){
        for(int i=0;i<n;i++)values[i]/=base[i];
    }else{
        std::vector<bool> missing(n,false);
        auto events=values;
        GdaAlgs::RateStandardizeEB(n,base.data(),events.data(),values.data(),missing);
        if(std::count(missing.begin(),missing.end(),true))return 5;
    }
    Observed a(''')
driver=legacy.once(driver,'    a.CalcPseudoP_range(0,n-1,seed);','')
driver=legacy.once(driver,'<<hex64(a.hash)','<<g.MMean<<" "<<g.MSdev')
driver=driver[:driver.index('        auto p=a.GetLocalSignificanceValues')] + r'''
        out<<keys[i]<<" "<<values[i]<<" "<<g.raw_data1[i]<<" "
           <<g.W[i].SpatialLag(g.raw_data1,true,i)<<"\n";
    }
''' +driver[driver.index('    out.close();'):]
exe=legacy.compile_reference(driver)
sources=['Explore/LisaCoordinator.cpp','ShapeOperations/RateSmoothing.cpp','ShapeOperations/GalWeight.cpp',
         'GenUtils.cpp','ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/Randik.cpp','DialogTools/RandomizationDlg.cpp']
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},fixture=legacy.digest(file),
         seed=123456789,permutations=999,cases={})
for x in ['DIS20','PHH20']:
    cases=out['cases'][x]={}
    for mode,label in [(1,'raw'),(2,'adjusted')]:
        source=tmp/'oaxaca.txt'
        with source.open('w') as f:
            print(len(rows),mode,file=f)
            for row in rows:
                g=row['geometry']
                p=row['properties']
                parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
                rings=[ring for part in parts for ring in part]
                print(row['id'],p[x],p['PTOT20'],len(rings),file=f)
                for ring in rings:
                    print(len(ring),file=f)
                    for a,b in ring:
                        print(a,b,file=f)
        target=tmp/(x+'-'+label+'.txt')
        subprocess.run([exe,source,'queen',str(out['permutations']),str(out['seed']),'0.05',tmp/'oaxaca.gal',target],
                       cwd=tmp,timeout=80,check=True)
        lines=target.read_text().splitlines()
        assert len(lines)==len(rows)+1
        i,p,count,fingerprint,mean,sd=lines[0].split()
        matrix=[v.split() for v in lines[1:]]
        assert [r[0] for r in matrix]==[str(f['id']) for f in rows]
        cases[label]=dict(i=float(i),p=float(p),mean=float(mean),sd=float(sd),
                          points=[[float(v) for v in r[1:]] for r in matrix])
        print(x,label,i,p,mean,sd)
Path(__file__).with_name('rates132-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
