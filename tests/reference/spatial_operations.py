"""Freeze original GeoDa dissolve and independent GDAL overlay measurements for Guerry."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import json
import shlex
import subprocess
import legacy
from data_management import between

DRIVER = r"""
#include <cfloat>
#include <fstream>
#include <iomanip>
#include <map>
#include <memory>
#include "ogrsf_frmts.h"

// TYPES
OGRGeometry* dissolved(std::vector<OGRGeometry*>& geoms) {
    // UNION
    return ogr_contour;
}

double measure(std::vector<double>& vals, std::vector<int>& ids, int op) {
    std::vector<bool> undefs(vals.size());
    struct Button { bool active; bool GetValue(){return active;} };
    Button s{op==0}, a{op==1}, lo{op==2}, hi{op==3};
    auto m_sum=&s,m_avg=&a,m_min=&lo,m_max=&hi;
    // MEASURE
}

using Geometry=std::unique_ptr<OGRGeometry>;

extern "C" int geoda_reference(int argc,char** argv) {
    GDALAllRegister();
    auto ds=(GDALDataset*)GDALOpenEx(argv[1],GDAL_OF_VECTOR,nullptr,nullptr,nullptr);
    if(!ds) return 2;
    auto layer=ds->GetLayer(0);
    std::vector<Geometry> input,clean;
    std::vector<double> values;
    std::vector<std::string> keys;
    std::map<std::string,std::vector<int>> groups;
    while(auto f=layer->GetNextFeature()) {
        groups[f->GetFieldAsString("Region")].push_back(input.size());
        input.emplace_back(f->GetGeometryRef()->clone());
        keys.push_back(f->GetFieldAsString("CODE_DE"));
        values.push_back(f->GetFieldAsDouble("Litercy"));
        OGRFeature::DestroyFeature(f);
    }
    GDALClose(ds);
    std::ofstream out(argv[2]);
    out<<std::setprecision(17);
    auto record=[&](std::string op, std::string key, OGRGeometry* g){
        if (!g || g->IsEmpty()) return;
        if (!g->IsValid()) throw std::runtime_error("invalid result "+key);
        OGRPoint p;
        if(g->Centroid(&p)!=OGRERR_NONE) throw std::runtime_error("no centroid");
        out<<op<<" "<<key<<" "<<OGR_G_Area(OGRGeometry::ToHandle(g))
           <<" "<<p.getX()<<" "<<p.getY()<<"\n";
    };
    // GeoDa OGRLayerProxy::DissolvePolygons before conversion to display coordinates.
    for(auto& group:groups) {
        std::vector<OGRGeometry*> subset;
        for(int i:group.second) subset.push_back(input[i].get());
        Geometry merged(dissolved(subset));
        record("dissolve",group.first,merged.get());
        out<<"stats "<<group.first<<" "<<subset.size();
        for(int op=0;op<4;op++) out<<" "<<measure(values,group.second,op);
        out<<"\n";
    }

    // Independent OGR/GEOS checks for tools not exposed by GeoDa's dissolve dialog.
    OGRLinearRing ring;
    ring.addPoint(2.5,45);ring.addPoint(2.5,52);ring.addPoint(5,52);
    ring.addPoint(5,45);ring.addPoint(2.5,45);
    OGRPolygon mask;
    mask.addRing(&ring);
    std::vector<OGRGeometry*> all;
    for(int i=0;i<input.size();i++) {
        Geometry buffered(input[i]->Buffer(.05,8));
        record("buffer",keys[i],buffered.get());
        CPLPushErrorHandler(CPLQuietErrorHandler);
        bool valid=input[i]->IsValid();
        CPLPopErrorHandler();
        clean.emplace_back(valid ? input[i]->clone() : input[i]->Buffer(0));
        auto g=clean.back().get();
        all.push_back(g);
        Geometry part(g->Intersection(&mask)), rest(g->Difference(&mask));
        record("intersection",keys[i],part.get());
        record("left",keys[i],rest.get());
    }
    Geometry coverage(dissolved(all));
    Geometry rest(mask.Difference(coverage.get()));
    record("right","mask",rest.get());
    return 0;
}
"""


def main():
    old, build = legacy.old, legacy.build
    rev = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True, cwd=old).strip()
    sources = ['ShapeOperations/OGRLayerProxy.cpp', 'DialogTools/DissolveDlg.cpp']
    subprocess.run(['git', 'diff', '--exit-code', 'HEAD', '--', *sources], cwd=old, check=True)
    layer, dlg = [(old / p).read_text() for p in sources]
    blocks = {
        'TYPES': between(layer, 'bool OGRLayerProxy::IsWkbSinglePolygon',
                         'bool OGRLayerProxy::IsWkbPoint').replace('OGRLayerProxy::', ''),
        'UNION': between(layer.split('OGRLayerProxy::DissolvePolygons(', 1)[1],
                         'OGRMultiPolygon geocol;', 'if (ogr_contour)'),
        'MEASURE': between(dlg.split('double DissolveDlg::ComputeAgg(', 1)[1],
                           'if (m_sum->GetValue())', '\n}'),
    }
    program = DRIVER
    for k, v in blocks.items():
        program = legacy.once(program, '// ' + k, v)
    entries = json.loads((build / 'compile_commands.json').read_bytes())
    cmd = shlex.split(next(c for c in entries if c['file'].endswith('/DialogTools/DissolveDlg.cpp'))['command'])
    link = shlex.split(subprocess.check_output(['ninja', '-C', str(build), '-t', 'commands', 'geoda'],
                                              text=True).splitlines()[-1].split('&&')[1])
    with TemporaryDirectory() as folder:
        t = Path(folder)
        src = t / 'driver.cpp'
        src.write_text(program)
        subprocess.run([*cmd[:cmd.index('-o')], '-I' + str(old), '-c', src, '-o', t/'driver.o'],
                       cwd=build, check=True)
        link[link.index('-o')+1] = t / 'compare'
        subprocess.run([*link, t/'driver.o', '-Wl,-e,_geoda_reference'], cwd=build, check=True)
        f = legacy.root / 'assets/demo/Guerry.geojson'
        subprocess.run([t/'compare', f, t/'out'], cwd=t, check=True, timeout=60)
        rows = {}
        for line in (t/'out').read_text().splitlines():
            op, key, *values = line.split()
            names = ['count', 'sum', 'avg', 'min', 'max'] if op == 'stats' else ['area', 'x', 'y']
            if len(names) != len(values) or key in rows.setdefault(op, {}):
                raise ValueError(line)
            rows[op][key] = dict(zip(names, map(float, values)))
        if len(rows['dissolve']) != 5 or len(rows['buffer']) != 85:
            raise ValueError('Incomplete reference')
    print(json.dumps(dict(revision=rev, sources={n: legacy.digest(old/n) for n in sources},
                          driverSHA256=hashlib.sha256(program.encode()).hexdigest(),
                          sourceSHA256=legacy.digest(f), rows=rows), indent=2))


if __name__ == '__main__':
    main()
