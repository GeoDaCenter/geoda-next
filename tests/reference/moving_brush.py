"""Compare normalized gestures with the original GeoDa selection kernels.

Desktop and web plot extents differ. Convert both to an integer reference
viewport of 100000 units, avoiding dependence on one screen's pixel rounding.
The replay drives the C++ rectangle tests and original HighlightState observers.
"""
from hashlib import sha256
from pathlib import Path
import json
import math
import shlex
import subprocess
import tempfile
import highlight

HERE=Path(__file__).resolve().parent
DATA=highlight.ROOT/'assets/demo/Guerry.geojson'
PLAN=HERE.parent/'integration/brush-trajectory.cjs'
LISA=HERE/'guerry-legacy.json'
# Input keys are part of the signed-off M12 report and its downstream checksums.
INPUTS={DATA.name:DATA,'trajectory12.cjs':PLAN,LISA.name:LISA}


def source():
    names=['TemplateCanvas.cpp','GdaShape.cpp','GenGeomAlgs.cpp','Explore/HistogramView.cpp']
    files={name:highlight.original(name) for name in names}
    canvas,shape,geom,hist=[s.decode() for s in files.values()]
    assert 'remember_shiftdown = false' in canvas and 'sel1 += diff;' in canvas
    assert 'GenGeomAlgs::RectsIntersect(rec->lower_left' in hist
    def body(text,start):
        a=text.index(start)
        return text[a:text.index('\n}',a)+2]
    mean=body(shape,'wxRealPoint GdaShapeAlgs::calculateMeanCenter(\n').replace('GdaShapeAlgs::','')
    overlap=body(geom,'bool GenGeomAlgs::RectsIntersect(').replace('GenGeomAlgs::','')
    a=canvas.index('wxRegion rect(wxRect(sel1, sel2));',canvas.index('void TemplateCanvas::UpdateSelectionPoints'))
    b=canvas.index('} else if (brushtype == circle)',a)
    cpp=r"""
#include <wx/region.h>
#include <wx/gdicmn.h>
#include <iostream>
#include <cmath>
#include <vector>
namespace Shapefile { struct Point {double x,y;}; }
struct Shape { wxPoint center; };
bool _IsShpValid(int i) {return true;}
"""+mean+'\n'+overlap+r"""
int main() {
  int n,hl_size;
  double x,y,w,h;
  std::cin >> hl_size >> x >> y >> w >> h;
  std::vector<Shape> storage(hl_size);
  std::vector<Shape*> selectable_shps;
  std::vector<wxPoint> low,high;
  for (auto &s : storage) {
    std::cin>>n;
    if(n>0) {
      std::vector<Shapefile::Point> pts(n);
      for(auto &p:pts) std::cin>>p.x>>p.y;
      auto c=calculateMeanCenter(pts);
      s.center={int(std::round((c.x*M_PI/180-x)*100000/w)),
                int(std::round((-std::asinh(std::tan(c.y*M_PI/180))-y)*100000/h))};
    } else std::cin>>s.center.x>>s.center.y;
    selectable_shps.push_back(&s);
    int l,r,t;
    std::cin>>l>>r>>t;
    low.push_back({l,100000});
    high.push_back({r,t});
  }
  int histogram,shiftdown;
  wxPoint sel1,sel2;
  while(std::cin>>histogram>>shiftdown>>sel1.x>>sel1.y>>sel2.x>>sel2.y){
    bool selection_changed=false;
    std::vector<bool> hs(hl_size);
    for(int i=0,v;i<hl_size;++i) {std::cin>>v;hs[i]=v;}
    if(histogram){
      for(int i=0;i<hl_size;++i)
        hs[i]=(shiftdown && hs[i]) || RectsIntersect(low[i],high[i],{sel1.x,sel2.y},{sel2.x,sel1.y});
    } else {
"""+canvas[a:b]+r"""
    }
    for(bool v:hs) std::cout<<v;
    std::cout<<'\n';
  }
}
"""
    return cpp,{k:sha256(v).hexdigest() for k,v in files.items()}


def generate():
    rows=json.loads(DATA.read_bytes())['features']
    keys=[r['properties']['CODE_DE'] for r in rows]
    plan=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require(process.argv[1])))',PLAN]))
    stats=json.loads(LISA.read_bytes())['cases']['queen']['stats']
    limit=math.ceil(max(map(abs,stats['z']+stats['lag'])))
    shapes=[]
    for feature in rows:
        g=feature['geometry']
        parts=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
        shapes.append([p[:2] for poly in parts for ring in poly for p in ring])
    xs,ys=zip(*(p for row in shapes for p in row))
    xs=list(map(math.radians,xs))
    ys=[-math.asinh(math.tan(math.radians(v))) for v in ys]
    extent=[min(xs),min(ys),max(xs)-min(xs),max(ys)-min(ys)]
    bins=[min(7,int((r['properties']['Litercy']-12)*8/62)) for r in rows]
    peak=max(map(bins.count,bins))
    cpp,files=source()
    events=[]
    with tempfile.TemporaryDirectory() as tmp:
        exe=Path(tmp)/'brush'
        flags=lambda *args:shlex.split(subprocess.check_output(['wx-config',*args],text=True))
        subprocess.run(['clang++','-std=c++17',*flags('--cxxflags'),'-x','c++','-',*flags('--libs'),'-o',exe],
                       input=cpp,text=True,check=True)
        for kind in plan['views']:
            data=[len(keys),*extent]
            for i,(r,pts,bin_id) in enumerate(zip(rows,shapes,bins)):
                p=r['properties']
                if kind in ('SCATTER','BIN'):
                    data.extend([0,round(1e5*(p['Litercy']-12)/62),round(1e5*(37014-p['Crm_prs'])/31131)])
                elif kind=='MORAN':
                    data.extend([0,round(5e4*(1+stats['z'][i]/limit)),round(5e4*(1-stats['lag'][i]/limit))])
                else:
                    data.append(len(pts))
                    data.extend(v for pair in pts for v in pair)
                data.extend([bin_id*12500,(bin_id+1)*12500,round(1e5*(1-bins.count(bin_id)/peak))])
            with subprocess.Popen([exe],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as proc:
                proc.stdin.write(' '.join(map(str,data))+'\n')
                box=None
                selected=[]
                for phase,*point in plan['steps']:
                    if point:
                        u,v=[round(t*100000) for t in point[:2]]
                    if phase=='down':
                        prior,base=box,selected
                        moving=box and box[0]<=u<=box[2] and box[1]<=v<=box[3]
                        add=not moving and point[2:]==['add']
                        if not moving: box=None
                        x,y=u,v
                    elif phase in ['move','up'] and (x!=u or y!=v):
                        box=([prior[0]+u-x,prior[1]+v-y,prior[2]+u-x,prior[3]+v-y]
                            if moving else [min(x,u),min(y,v),max(x,u),max(y,v)])
                        line=[int(kind=='BIN'),int(add),*box,*[int(i in base) for i in range(len(rows))]]
                        proc.stdin.write(' '.join(map(str,line))+'\n')
                        proc.stdin.flush()
                        result=proc.stdout.readline().strip()
                        assert len(result)==len(keys)
                        selected=[i for i,v in enumerate(result) if v=='1']
                    elif phase=='cancel': box,selected=prior,base
                    elif phase=='dismiss': box=None
                    elif phase=='clear': box,selected=None,[]
                    events.append(dict(kind=kind,phase=phase,active=phase in ['down','move'],
                        box=box and [x/1e5 for x in box],indices=selected,
                        bins=[sum(bins[i]==j for i in selected) for j in range(8)]))
                proc.stdin.close()
                assert proc.wait()==0
    observers,streams=highlight.replay([(keys,[r.pop('indices') for r in events])])
    for event,ids in zip(events,streams[0]): event['keys']=ids
    return dict(revision=highlight.REV,observers=3,files={**files,**observers},records=events,
                inputs={name:sha256(p.read_bytes()).hexdigest() for name,p in INPUTS.items()})


if __name__=='__main__':
    print(json.dumps(generate(),separators=(',',':')))
