"""Reproduce GeoDa's default Oaxaca Local Moran stream, without a GUI.
python3 -B tests/reference/local_moran.py runs/lisa26/ref
Only this fixture generator links GeoDa's separately compiled test objects.
"""
import json
from pathlib import Path
import subprocess
import sys
import legacy

tmp=Path(sys.argv[1]).resolve()
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
source=legacy.root/'assets/demo/Oaxaca.geojson'
rows=json.loads(source.read_bytes())['features']
assert len(rows)==570
driver=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=legacy.once(driver,'n!=85','n!=570')
driver=driver[:driver.index('    a.CalcPseudoP_range(')] + r'''
    int cores=std::stoi(argv[5]);
    int q=n/cores,r=n%cores;
    for(int i=0,start=0;i<cores;i++){
        int end=start+q+(i<r);
        a.CalcPseudoP_range(start,end-1,seed+start);
        start=end;
    }
    std::ofstream out(argv[7]);out<<std::setprecision(17);
    for(int i=0;i<n;i++)
        out<<keys[i]<<" "<<a.data1_vecs[0][i]<<" "<<a.lags_vecs[0][i]<<" "
           <<a.local_moran_vecs[0][i]<<" "<<a.GetLocalSignificanceValues(0)[i]<<" "
           <<a.GetClusterIndicators(0)[i]<<" "<<a.counts[i]<<"\n";
    out.close();delete[] w;return 0;
}
'''
exe=legacy.compile_reference(driver)
sources=['Explore/AbstractCoordinator.cpp','Explore/LisaCoordinator.cpp',
         'ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/GalWeight.cpp','GdaConst.cpp']
out=dict(revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
         files={s:legacy.digest(legacy.old/s) for s in sources},fixture=legacy.digest(source),seed=123456789,cases={})
# For the extensions pass the raw change and the rate standardized by
# GeoDa's GdaAlgs::RateStandardizeEB to the original Local Moran evaluator.
more='--extensions' in sys.argv[2:]
columns={'p_PHA10':[p['properties']['p_PHA10'] for p in rows]}
if more:
    raw=[r['properties'] for r in rows]
    rate=json.loads(Path(__file__).with_name('moran24-legacy.json').read_bytes())
    assert rate['fixture']==out['fixture']
    columns.update(year20=[p['p_PHA20'] for p in raw],
                   diffLocal=[p['p_PHA20']-p['p_PHA10'] for p in raw],
                   ebLocal=rate['cases']['eb']['rate'],crude=[p['p_DIS20'] for p in raw])
    del columns['p_PHA10']
for key,values in columns.items():
    data=tmp/'oaxaca.txt'
    with data.open('w') as f:
        print(570,file=f)
        for i,row in enumerate(rows):
            geo=row['geometry']
            polys=geo['coordinates'] if geo['type']=='MultiPolygon' else [geo['coordinates']]
            rings=[r for poly in polys for r in poly]
            print(row['id'],values[i],len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for x,y in ring: print(x,y,file=f)
    for ranges,n in ([(6,99999)] if more else [(6,999),(6,99999)]):
        result=tmp/(str(ranges)+'-'+str(n)+key+'.txt')
        subprocess.run([exe,data,'queen',str(n),str(out['seed']),str(ranges),tmp/'oaxaca.gal',result],
                       cwd=tmp,check=True,timeout=120)
        lines=[s.split() for s in result.read_text().splitlines()]
        assert len(lines)==570
        values={k:[t(r[i]) for r in lines] for i,(k,t) in enumerate([
            ('keys',str),('z',float),('lag',float),('local',float),('p',float),('quadrant',int),('exceed',int)])}
        values.update(ranges=ranges,permutations=n)
        out['cases'][key if more else str(n)]=values
        print(key,ranges,n,[sum(p<=.05 and q==label for p,q in zip(values['p'],values['quadrant'])) for label in range(1,5)],
            [sum(p<=cut for p in values['p']) for cut in [.05,.01,.001,.0001,.00001]],flush=True)
Path(__file__).with_name('lisa50-legacy.json' if more else 'lisa26-legacy.json').write_text(json.dumps(out,indent=None if more else 2)+'\n')
