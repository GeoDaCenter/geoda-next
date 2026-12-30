"""Regenerate the Oaxaca 14.2–14.3 reference using GeoDa's C++ numerical routines.

Run python3 -B tests/reference/multivariate_moran.py runs/moran24/ref. Only the test
executable links the old build. It never starts the app or creates windows.
The old headless coordinator copies vals_1 into both fields, so this driver
supplies the two vectors directly to the rate and global panel routines.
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
driver=legacy.once(driver,'std::vector<double> values(n);','int mode;src>>mode;std::vector<double> values(n),second(n);')
driver=legacy.once(driver,'>>values[i]>>count','>>values[i]>>second[i]>>count')
driver=legacy.once(driver,'    Observed a(','''
    if(mode==1){
        for(int i=0;i<n;i++)values[i]-=second[i];
    }else if(mode==2){
        std::vector<bool> missing(n,false);
        auto events=values;
        GdaAlgs::RateStandardizeEB(n,second.data(),events.data(),values.data(),missing);
        if(std::count(missing.begin(),missing.end(),true))return 5;
    }
    Observed a(''')
driver=legacy.once(driver,'    a.CalcPseudoP_range(0,n-1,seed);','')
driver=legacy.once(driver,'    Randik rng(seed);', '''
    if(mode==3){
        g.is_bivariate=true;
        GenUtils::StandardizeData(n,second.data(),g.undefs);
        g.raw_data2=second;
    }
    Randik rng(seed);''')
driver=legacy.once(driver,'<<hex64(a.hash)','<<g.MMean<<" "<<g.MSdev')
driver=driver[:driver.index('        auto p=a.GetLocalSignificanceValues')] + r'''
        out<<keys[i]<<" "<<values[i]<<" "<<g.raw_data1[i]<<" "
           <<g.W[i].SpatialLag(g.is_bivariate?g.raw_data2:g.raw_data1,true,i)<<"\n";
    }
    for(auto v:g.MoranI)out<<v<<" ";
''' +driver[driver.index('    out.close();'):]
exe=legacy.compile_reference(driver)
sources=['Explore/LisaCoordinator.cpp','ShapeOperations/RateSmoothing.cpp','ShapeOperations/GalWeight.cpp',
         'GenUtils.cpp','ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/Randik.cpp','DialogTools/RandomizationDlg.cpp']
seed=123456789
perms=999
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={f:legacy.digest(legacy.old/f) for f in sources},fixture=legacy.digest(file),seed=seed,permutations=perms,cases={})
cases={'health10':(0,'p_PHA10','p_PHA10'),'health20':(0,'p_PHA20','p_PHA20'),
       'differential':(1,'p_PHA20','p_PHA10'),'crude':(0,'p_DIS20','p_DIS20'),
       'eb':(2,'DIS20','PTOT20'),'bivariate':(3,'p_PHA20','p_PHA10')}
for name,(mode,x,y) in cases.items():
    source=tmp/'oaxaca.txt'
    with source.open('w') as f:
        print(len(rows),mode,file=f)
        for row in rows:
            g=row['geometry']
            p=row['properties']
            parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            rings=[ring for part in parts for ring in part]
            print(row['id'],p[x],p[y],len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for a,b in ring:
                    print(a,b,file=f)
    target=tmp/(name+'.txt')
    subprocess.run([exe,source,'queen',str(perms),str(seed),'0.05',tmp/'oaxaca.gal',target],
                   cwd=tmp,timeout=80,check=True)
    lines=target.read_text().splitlines()
    assert len(lines)==len(rows)+2
    i,p,count,fingerprint,mean,sd=lines[0].split()
    entry=dict(i=float(i),p=float(p),mean=float(mean),sd=float(sd))
    if mode:
        matrix=[v.split() for v in lines[1:-1]]
        assert [r[0] for r in matrix]==[str(f['id']) for f in rows]
        if mode==2:
            entry['rate']=[float(r[1]) for r in matrix]
        entry['z']=[float(r[2]) for r in matrix]
        entry['lag']=[float(r[3]) for r in matrix]
        entry['random']=[float(v) for v in lines[-1].split()]
        assert len(entry['random'])==perms
    out['cases'][name]=entry
    print(name,i,p,mean,sd)
Path(__file__).with_name('moran24-legacy.json').write_text(json.dumps(out,allow_nan=False)+'\n')
