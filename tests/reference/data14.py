"""Execute the original GeoDa calculation blocks with an OGR fixture, no GUI or checkout edits."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json, hashlib, subprocess, shlex
import legacy

DRIVER = r"""
#include <wx/wx.h>
#include <fstream>
#include <iomanip>
#include <mutex>
#include "SpatialIndTypes.h"
#include "GenUtils.h"
#include "ogrsf_frmts.h"

extern "C" int geoda_reference(int argc,char** argv){
    GDALAllRegister();
    auto ds=(GDALDataset*) GDALOpenEx(argv[1], GDAL_OF_VECTOR,nullptr,nullptr,nullptr);
    if(!ds) return 2;
    auto layer=ds->GetLayer(0);
    struct Input {
        std::vector<OGRGeometry*> geoms;
        OGRGeometry* GetGeometry(int i){return geoms[i];}
    } source;
    auto ml=&source, ogr_layer=&source;
    std::vector<std::string> keys;
    std::vector<double> data1,data2;
    while(auto f=layer->GetNextFeature()){
        keys.push_back(f->GetFieldAsString("CODE_DE"));
        data1.push_back(f->GetFieldAsDouble("Crm_prs"));
        data2.push_back(f->GetFieldAsDouble("Litercy"));
        source.geoms.push_back(f->GetGeometryRef()->clone());
        OGRFeature::DestroyFeature(f);
    }
    int n=keys.size(), n_joins=n;
    std::vector<bool> undefined0(n);
    std::vector<double> data0(n);
    struct Table {int rows; int GetNumberRows(){return rows;}} t{n};
    Table* table_int=&t;
    // CALC
    rtree_box_2d_t rtree;
    // INDEX
    std::mutex mutex;
    bool join_variable=true;
    std::vector<std::vector<wxInt64>> join_ids(n);
    std::vector<wxInt64> spatial_counts(n);
    for(int i=0;i<n;i++){
        OGREnvelope e;
        source.geoms[i]->getEnvelope(&e);
        double box[]={e.MinX,e.MinY,e.MaxX,e.MaxY};
        struct Box {double* box;} p{box};
        auto pc=&p;
        // INTERSECTION
    }
    enum Op {MEAN,MEDIAN,SUM,STD};
    std::vector<Op> join_operation={MEAN,MEDIAN,SUM,STD};
    std::vector<std::vector<double>> spatial_joins,join_values(4,data2);
    // AGGREGATE
    std::ofstream f(argv[2]);
    f << std::setprecision(17);
    for(int i=0;i<n;i++){
        f<<keys[i]<<" "<<data0[i]<<" "<<spatial_counts[i];
        for(auto& v:spatial_joins)f<<" "<<v[i];
        f<<"\n";
        OGRGeometryFactory::destroyGeometry(source.geoms[i]);
    }
    GDALClose(ds);
    return 0;
}
"""


def between(s, first, last):
    i=s.index(first)
    return s[i:s.index(last,i)].strip()


def run():
    old,build=legacy.old,legacy.build
    rev=subprocess.check_output(['git','rev-parse','HEAD'],text=True,cwd=old).strip()
    sources=['DialogTools/SpatialJoinDlg.cpp','DialogTools/FieldNewCalcBinDlg.cpp','GenUtils.cpp']
    subprocess.run(['git','diff','--exit-code','HEAD','--',*sources],cwd=old,check=True)
    join,calc=[(old/p).read_text() for p in sources[:2]]
    ops=dict(CALC=between(calc.split('case divide_op:',1)[1],'{','break;'),
             INDEX=between(join.split('CountPolygonInPolygon::CountPolygonInPolygon',1)[1],
                           'for (int i=0; i<n;', '\n}'),
             INTERSECTION=between(join.split('void CountPolygonInPolygon::sub_run',1)[1],
                                  'box_2d b(', '\n    }\n}'),
             AGGREGATE=between(join,'// join variable if needed','\n}\n'))
    program=DRIVER
    for k,v in ops.items():
        program=legacy.once(program,'// '+k,v)
    entries=json.loads((build/'compile_commands.json').read_bytes())
    cmd=shlex.split(next(c for c in entries if c['file'].endswith('/DialogTools/SpatialJoinDlg.cpp'))['command'])
    link=shlex.split(subprocess.check_output(['ninja','-C',str(build),'-t','commands','geoda'],
        text=True).splitlines()[-1].split('&&')[1])
    with TemporaryDirectory() as folder:
        t=Path(folder)
        src=t/'driver.cpp'
        src.write_text(program)
        subprocess.run([*cmd[:cmd.index('-o')],'-I'+str(old),'-c',src,'-o',t/'driver.o'],cwd=build,check=True)
        link[link.index('-o')+1]=t/'compare'
        subprocess.run([*link,t/'driver.o','-Wl,-e,_geoda_reference'],cwd=build,check=True)
        results={}
        for sample in ['Guerry']:
            f=legacy.root/'assets/demo'/(sample+'.geojson')
            subprocess.run([t/'compare',f,t/'out'],cwd=t,check=True,timeout=60)
            rows={}
            for line in (t/'out').read_text().splitlines():
                key,*values=line.split()
                rows[key]=dict(zip(['ratio','count','avg','median','sum','stddev'],map(float,values)))
            if len(rows)!=85 or sum(v['count'] for v in rows.values())!=505:
                raise ValueError('Incomplete reference')
            results[sample]=dict(sha256=legacy.digest(f),rows=rows)
    print(json.dumps(dict(revision=rev,sources={n:legacy.digest(old/n) for n in sources},
        driverSHA256=hashlib.sha256(program.encode()).hexdigest(),results=results),indent=2))


if __name__=='__main__':
    run()
