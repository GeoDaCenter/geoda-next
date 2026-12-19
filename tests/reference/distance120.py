"""GeoDa distance-band and nearest-neighbor oracle for Vol I, Figs 11.4–11.12."""
import hashlib
import json
import shlex
import subprocess
import tempfile
from pathlib import Path
from legacy import old, root, build, digest
from rates import REV, original


def generate(folder):
    src=original('DialogTools/CreatingWeightDlg.cpp').decode()
    assert 'm_thres_delta_factor(1.00001)' in src and 'wxYES_NO | wxNO_DEFAULT | wxICON_WARNING' in src
    assert 'thresh_build(m_XCOO, m_YCOO, t_val * m_thres_delta_factor' in src
    assert subprocess.check_output(['git','-C',old,'rev-parse','HEAD'],text=True).strip()==REV
    sample=root/'assets/demo/ItalyBanks.geojson'
    data=json.loads(sample.read_bytes())['features']
    assert len(data)==261
    coords=[(r['properties']['COORD_X'],r['properties']['COORD_Y']) for r in data]
    # Original code displays a wx dialog if a row exceeds 200 neighbors.
    # Check this bound independently before calling the unmodified routines.
    assert max(sum((x-a)**2+(y-b)**2<=125000**2 for a,b in coords) for x,y in coords)<200
    fixture=folder/'coordinates.txt'
    fixture.write_text(''.join(f'{x} {y}\n' for x,y in coords))
    file=folder/'main.cpp'
    file.write_text(r"""
#include <wx/wx.h>
#include <iostream>
#include <fstream>
#include <iomanip>
#include <memory>
#include "ShpFile.h"
#include "ShapeOperations/GalWeight.h"
#include "ShapeOperations/GwtWeight.h"
#include "SpatialIndAlgs.h"
using namespace SpatialIndAlgs;
extern "C" int geoda_reference(int argc,char**argv){
    wxLog::EnableLogging(false);
    std::ifstream input(argv[1]);
    std::vector<double> x(261),y(261);
    for(int i=0;i<261;i++)input>>x[i]>>y[i];
    double minimum=find_max_1nn_dist(x,y,false,false);
    if(minimum*1.00001>125000.)return 1;
    std::cout<<std::setprecision(17)<<"minimum "<<minimum<<"\n";
    for(int t=0;t<3;t++){
        std::unique_ptr<GwtWeight> w(t==2?knn_build(x,y,6,false,false):
            thresh_build(x,y,(t==0?minimum:73000.)*1.00001,1.,false,false));
        if(!w||!w->gwt)return 2;
        for(int i=0;i<261;i++){
            auto& row=w->gwt[i];
            for(int j=0;j<row.Size();j++){
                auto nb=row.elt(j);
                std::cout<<"edge "<<t<<" "<<i<<" "<<nb.nbx<<" "<<nb.weight<<"\n";
            }
        }
    }
    return 0;
}
""")
    commands=json.loads((build/'compile_commands.json').read_text())
    cmd=shlex.split(next(c['command'] for c in commands if c['file'].endswith('/SpatialIndAlgs.cpp')))
    obj=folder/'main.o'
    subprocess.run([*cmd[:cmd.index('-o')],'-c',file,'-o',obj],cwd=build,check=True)
    recipe=subprocess.check_output(['ninja','-C',str(build),'-t','commands','geoda'],text=True)
    link=shlex.split(recipe.splitlines()[-1].split('&&')[1])
    exe=folder/'weights'
    link[link.index('-o')+1]=str(exe)
    subprocess.run([*link,obj,'-Wl,-e,_geoda_reference'],cwd=build,check=True)
    output=subprocess.check_output([exe,fixture],cwd=folder,text=True,timeout=45).splitlines()
    threshold=float(next(l.split()[1] for l in output if l.startswith('minimum ')))
    cases={}
    for i,kind in enumerate(['default','band','knn']):
        edges=[]
        for l in output:
            if l.startswith(f'edge {i} '):
                _,_,a,b,d=l.split()
                edges.append((int(a),int(b),round(float(d),6)))
        normalized=''.join(f'{a} {b} {d:.6f}\n' for a,b,d in sorted(edges))
        cases[kind]=dict(links=len(edges),sha256=hashlib.sha256(normalized.encode()).hexdigest(),
                         first=sorted([b,d] for a,b,d in edges if a==0))
    return dict(revision=REV,fixture=digest(sample),cases=cases,threshold=threshold)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as d:
        print(json.dumps(generate(Path(d)),indent=2,allow_nan=False))
