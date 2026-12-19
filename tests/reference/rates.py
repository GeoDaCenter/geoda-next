"""GeoDa rate routines on complete observations. Supply independently built Queen adjacency."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import tempfile
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
REV = '4052f761b8c694d9a40d3902f6bed6c926881c95'
HEADER = """
#include <iostream>
#include <iomanip>
#include <vector>
namespace boost {namespace uuids {using uuid=int;}}
struct GalElement:std::vector<int> { int Size() const {return size();} };
struct GalWeight { GalElement* gal; void Update(std::vector<bool>&){std::abort();} };
struct WeightsManInterface { GalWeight graph; GalWeight* GetGal(int){return &graph;} };
namespace GdaAlgs {
"""
DRIVER = """
}
int main(){
    int n;
    std::cin >> n;
    std::vector<GalElement> gal(n);
    WeightsManInterface w;
    w.graph.gal=gal.data();
    std::vector<double> pop(n),ev(n),out(n);
    std::vector<bool> missing(n,false);
    for(int i=0;i<n;++i){
        int k;
        std::cin >> pop[i] >> ev[i] >> k;
        gal[i].resize(k);
        for(auto& id:gal[i])std::cin>>id;
    }
    if(!std::cin)return 2;
    auto emit=[&](bool invalid){
        if(invalid)std::exit(3);
        for(auto v:out)std::cout<<std::setprecision(17)<<v<<" ";
        std::cout<<std::endl;
    };
    using namespace GdaAlgs;
    emit(RateSmoother_ExcessRisk(n,pop.data(),ev.data(),out.data(),missing));
    emit(RateSmoother_EBS(n,pop.data(),ev.data(),out.data(),missing));
    emit(RateSmoother_SRS(n,&w,0,pop.data(),ev.data(),out.data(),missing));
    emit(RateSmoother_SEBS(n,&w,0,pop.data(),ev.data(),out.data(),missing));
}
"""


def original(name):
    return subprocess.check_output(['git','-C',ROOT.parent/'geoda','show',REV+':'+name])


def generate(sample='SIDS', fields=(('sid74', 'bir74'), ('sid79', 'bir79')), scale=1000, classes=4):
    source = original('ShapeOperations/RateSmoothing.cpp')
    code = source.decode().split('bool GdaAlgs::RateSmoother_ExcessRisk',1)[1]
    code = 'bool RateSmoother_ExcessRisk'+code.replace('bool GdaAlgs::','bool ')
    raw = (ROOT/'assets/demo'/(sample+'.geojson')).read_bytes()
    rows = json.loads(raw)['features']
    touches = defaultdict(set)
    graph = [set() for f in rows]
    for i,feature in enumerate(rows):
        g = feature['geometry']
        for polygon in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]):
            for ring in polygon:
                for coord in ring:
                    touches[tuple(coord)].add(i)
    for ids in touches.values():
        for i in ids:
            graph[i].update(ids-{i})
    methods = ['risk','eb','spatialrate','spatialeb']
    tree = ElementTree.fromstring(original('rc/menus.xrc')).find('.//object[@class="wxMenuBar"]')
    parent = next(el for el in tree.findall('object') if el.findtext('label','').replace('&','')=='Map')
    rates = next(el for el in parent.findall('object') if el.findtext('label')=='Rates-Calculated Map')
    menu = [el.findtext('label') for el in rates.findall('object')][1:]
    if len(menu)!=len(methods):
        raise ValueError(menu)
    cases = {k:[] for k in methods}
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['clang++','-std=c++17','-ffp-contract=off','-x','c++','-','-o','rates'],
                       cwd=tmp,input=HEADER+code+DRIVER,text=True,check=True)
        for e,p in fields:
            lines = [len(rows)]
            for r,ids in zip(rows,graph):
                lines.extend([r['properties'][p],r['properties'][e],len(ids),*sorted(ids)])
            output = subprocess.check_output(['./rates'],cwd=tmp,input=' '.join(map(str,lines)),text=True)
            for kind,line in zip(methods,output.splitlines()):
                opts = dict(classes=classes)
                if kind!='risk':
                    opts.update(scale=scale)
                values = [float(a)*opts.get('scale',1) for a in line.split()]
                if len(values)!=len(rows):
                    raise ValueError('rate reference shape')
                cases[kind].append(dict(x=[e,p],options=opts,values=values))
    return dict(revision=REV,fixture=sha256(raw).hexdigest(),source=sha256(source).hexdigest(),
                menu=dict(zip(methods,menu)),cases=cases)


if __name__=='__main__':
    print(json.dumps(generate(),indent=2,allow_nan=False))
