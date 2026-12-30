"""Rebuild the independent GeoDa C++ oracle for the two classroom datasets.

Command: python3 -B tests/reference/weights_preview.py <out>. The original CMake
build is read-only. No application window or GUI event loop is started.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import legacy

files=['DialogTools/FieldNewCalcLagDlg.cpp','DialogTools/CreatingWeightDlg.cpp',
       'ShapeOperations/RateSmoothing.cpp','ShapeOperations/GalWeight.cpp',
       'ShapeOperations/PolysToContigWeights.cpp','ShapeOperations/WeightUtils.cpp',
       'SpatialIndAlgs.cpp','GdaShape.cpp','ShapeOperations/OGRLayerProxy.cpp']
legacy.require_source(*files)
out=Path(sys.argv[1]).resolve()
tmp=out/'weightlab35-reference'
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
driver=Path(__file__).with_name('weights-preview.cpp.in').read_text()
panel=Path(__file__).with_name('legacy.cpp.in').read_text()
driver=panel.split('extern "C" int geoda_reference')[0]+driver

# Use the original row loop, substituting only an in-memory row count.
src=(legacy.old/files[0]).read_text()
i=src.index('for (int i=0; i < table_int->GetNumberRows(); ++i) {',src.index('bool not_binary_w'))
lag=src[i:src.index('table_int->SetColData(',i)].replace('table_int->GetNumberRows()','rows')
driver=legacy.once(driver,'// GEODA_LAG',lag)

# No GUI dependencies in the computation itself. Supply one category vector.
src=(legacy.old/files[1]).read_text()
i=src.index('boost::unordered_map<wxInt64, std::set<int> > cat_dict;',src.index('CreatingWeightDlg::CreateBlockWeights()'))
block=src[i:src.index('if ((int)cat_dict.size()',i)]
block+=src[src.index('GalElement* gal = new GalElement',i):src.index('GalWeight* w = new GalWeight',i)]
driver=legacy.once(driver,'// GEODA_BLOCK',block)

# Redirect GetGal to an in-memory provider. Do not edit the smoothing formulas.
src=(legacy.old/files[2]).read_text()
smooth=src[src.index('bool GdaAlgs::RateSmoother_SEBS'):].replace('GdaAlgs::','').replace('WeightsManInterface*','PreviewWeightsManager*')
driver=legacy.once(driver,'// GEODA_SMOOTH',smooth)
shapes=panel[panel.index('Shapefile::Main data;'):panel.index('auto w=PolysToContigWeights')]
shapes=legacy.once(shapes,'src>>keys[i]>>values[i]>>count;',r'''
        std::string json;
        src>>values[i]>>base[i]>>region[i]>>json>>count;
        std::unique_ptr<OGRGeometry> geometry(OGRGeometryFactory::createFromGeoJson(json.c_str()));
        OGRPoint point;
        if(!geometry || geometry->Centroid(&point)!=OGRERR_NONE)return 4;
        x[i]=point.getX();y[i]=point.getY();
''')
shapes=legacy.once(shapes,'p->num_points=p->points.size();',r'''
        p->num_points=p->points.size();
        auto mean=GdaShapeAlgs::calculateMeanCenter(p->points);
        mx[i]=mean.x;my[i]=mean.y;
''')
driver=legacy.once(driver,'// GEODA_SHAPES',shapes)
if any(word in driver for word in ['wxMessageDialog','wxMessageBox','ShowModal']):
    raise SystemExit("Unexpected interactive path in the original source")
exe=legacy.compile_reference(driver)
result={'revision':subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
        'sources':{f:legacy.digest(legacy.old/f) for f in files}}
for dataset,n in [('ItalyBanks',261),('Oaxaca',570)]:
    path=legacy.root/'assets/demo'/(dataset+'.geojson')
    features=json.loads(path.read_bytes())['features']
    assert len(features)==n
    file=tmp/(dataset+'.txt')
    with file.open('w') as f:
        print(n,file=f)
        for feature in features:
            p=feature['properties']
            if dataset=='ItalyBanks':
                print(p['XKM'],p['YKM'],p['SERV_16'],file=f)
                continue
            g=feature['geometry']
            parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            rings=[ring for part in parts for ring in part]
            print(p['DIS20'],p['PTOT20'],int(p['Region']),json.dumps(g,separators=(',',':')),len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for x,y in ring:
                    print(x,y,file=f)
    report=tmp/(dataset+'-results.txt')
    subprocess.run([exe,file,report],cwd=tmp,timeout=90,check=True)
    sample={'fixture':legacy.digest(path),'graphs':{},'values':{}}
    lines=iter(report.read_text().splitlines())
    for line in lines:
        kind,key,*values=line.split()
        if kind=='A':
            graph=[sorted(map(int,next(lines).split())) for _ in range(n)]
            encoded=json.dumps(graph,separators=(',',':')).encode()
            sample['graphs'][key]={'edges':sum(map(len,graph)),'sha256':hashlib.sha256(encoded).hexdigest()}
        else:
            assert kind=='C' and len(values)==n
            sample['values'][key]=[None if v=='null' else float(v) for v in values]
    result[dataset]=sample
    print(dataset,len(sample['graphs']),'matrices',len(sample['values']),'columns')
(out/'weightlab35-legacy.json').write_text(json.dumps(result,allow_nan=False,separators=(',',':'))+'\n')
