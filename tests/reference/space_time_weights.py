"""Read the native/Web exports with the original non-UI GeoDa file readers.

Run node tests/integration/space-time-weights.cjs <out> first. This driver reads those
files directly, with IDs supplied by the original source data. GeoDa itself
is never launched. Dialog branches become failed checks instead.
"""
import json
from pathlib import Path
import subprocess
import sys
import legacy

out=Path(sys.argv[1]).resolve()
legacy.require_source('ShapeOperations/WeightUtils.cpp')
manifest=out/'weights32-files.json'
if not manifest.is_file():
    raise SystemExit("Missing export fixtures. Run node tests/integration/space-time-weights.cjs <out> first.")
files=json.loads(manifest.read_text())
if set(files)!={'id_m.gwt','id_km.gwt','epa.kwt','space_time.gal'}:
    raise SystemExit("Unexpected file list in weights32-files.json")
tmp=out/'weights32-cpp'
tmp.mkdir(parents=True,exist_ok=True)
legacy.tmp=tmp
src=(legacy.old/'ShapeOperations/WeightUtils.cpp').read_text()
def reader(name):
    a=src.index('GalElement* WeightUtils::'+name+'(')
    method=src[a:src.index('\n}',a)+2]
    return method.replace('WeightUtils::','').replace('TableInterface*','ReadOnlyID*').replace('wxMessageDialog dlg','FailDialog dlg')

driver=Path(__file__).with_name('legacy.cpp.in').read_text().split('extern "C" int geoda_reference')[0]+r'''
#include <climits>
#include <map>
#include "GdaConst.h"
struct ReadOnlyID {
    wxString key;
    std::vector<wxInt64> ids;
    int GetNumberRows(){return ids.size();}
    void DbColNmToColAndTm(wxString field,int& col,int& tm){tm=0;col=field==key?0:wxNOT_FOUND;}
    GdaConst::FieldType GetColType(int){return GdaConst::long64_type;}
    void GetColData(int,int,std::vector<wxInt64>& column){column=ids;}
    void GetColData(int,int,std::vector<wxString>& column){throw std::runtime_error("Unexpected string IDs");}
};
struct FailDialog {
    FailDialog(void*,const wxString& msg,const wxString&,int){throw std::runtime_error(msg.ToStdString());}
    int ShowModal(){return 0;}
};
''' + reader('ReadGal') + '\n' + reader('ReadGwtAsGal') + r'''
extern "C" int geoda_reference(int argc,char** argv){
    if(argc!=5)return 1;
    wxLog::EnableLogging(false);
    ReadOnlyID table;
    std::ifstream input(argv[2]);
    table.key=wxString::FromUTF8(argv[3]);
    wxInt64 id;
    while(input>>id)table.ids.push_back(id);
    wxString file=wxString::FromUTF8(argv[1]);
    bool gal=file.EndsWith(".gal");
    try{
        GalElement* links=gal?ReadGal(file,&table):ReadGwtAsGal(file,&table);
        if(!links)return 2;
        std::ofstream output(argv[4]);
        output<<std::setprecision(17);
        for(int i=0;i<table.GetNumberRows();i++){
            auto neighbors=links[i].GetNbrs();
            auto values=links[i].GetNbrWeights();
            for(int j=0;j<neighbors.size();j++)
                output<<i<<" "<<neighbors[j]<<" "<<(gal?1.:values.at(j))<<"\n";
        }
        output.close();delete[] links;
    }catch(const std::exception& e){
        std::cerr<<e.what()<<"\n";return 3;
    }
    return 0;
}
'''
assert 'wxMessageDialog' not in driver
exe=legacy.compile_reference(driver)
ita=json.loads((legacy.root/'assets/demo/ItalyBanks.geojson').read_text())['features']
report={'revision':subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip(),
        'source':legacy.digest(legacy.old/'ShapeOperations/WeightUtils.cpp'),'files':{}}
for name,expected in files.items():
    table='STID' if name.endswith('.gal') else 'idd'
    ids=list(range(1,1711)) if table=='STID' else [r['properties']['idd'] for r in ita]
    assert all(float(i).is_integer() for i in ids)
    ids=list(map(int,ids))
    keys=tmp/'keys.txt'
    keys.write_text('\n'.join(map(str,ids))+'\n')
    target=tmp/(name+'.txt')
    subprocess.run([exe,out/name,keys,table,target],cwd=tmp,timeout=60,check=True)
    links=sorted((int(a),int(b),float(v)) for a,b,v in (l.split() for l in target.read_text().splitlines()))
    assert len(links)==len(expected),(name,len(links),len(expected))
    error=0.
    for (a,b,x),(i,j,y) in zip(links,expected):
        assert (a,b)==(i,j),(name,a,b,i,j)
        error=max(error,abs(x-y))
    assert error<1e-14,(name,error)
    report['files'][name]={'links':len(links),'maxError':error,'sha256':legacy.digest(out/name)}
assert len(files)==4
report['passed']=True
(out/'weights32-cpp.json').write_text(json.dumps(report,indent=2)+'\n')
print(report)
