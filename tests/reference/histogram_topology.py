"""GeoDa I §10.3. C++ precision suggestion and both contiguity graphs, no GUI."""
import json
import subprocess
import tempfile
from pathlib import Path
import legacy


def generate(folder):
    legacy.require_source('DialogTools/CreatingWeightDlg.cpp')
    legacy.tmp=folder
    source=legacy.root/'assets/demo/Ceara.geojson'
    rows=json.loads(source.read_bytes())['features']
    settings=legacy.old/'DialogTools/CreatingWeightDlg.cpp'
    calculation=settings.read_text().split('// give a suggested value',1)[1].split('wxString tmpTxt;',1)[0]
    calculation=calculation.replace('project->main_data.header.', 'h.')
    assert 'suggest_precision = pow(10, suggest_precision);' in calculation
    base=Path(__file__).with_name('legacy.cpp.in').read_text()
    driver=base.split('    Observed a(',1)[0]+"""
    std::ofstream out(argv[7]);
    out<<std::setprecision(17)<<suggest_precision;
    out.close();delete[] w;
    return 0;
}
"""
    driver=legacy.once(driver,'n!=85','n!=184')
    driver=legacy.once(driver,'auto w=PolysToContigWeights(data,queen);',
        calculation+'auto w=PolysToContigWeights(data,queen,alpha>0?suggest_precision:0.);')
    exe=legacy.compile_reference(driver)
    raw=folder/'ceara.txt'
    with raw.open('w') as f:
        print(len(rows),file=f)
        for row in rows:
            g=row['geometry']
            parts=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            rings=[ring for part in parts for ring in part]
            print(row['id'],0,len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for x,y in ring:print(x,y,file=f)
    report=dict(fixture=legacy.digest(source),settings=legacy.digest(settings),
                revision=subprocess.check_output(['git','-C',legacy.old,'rev-parse','HEAD'],text=True).strip())
    for kind in ['rook','queen']:
        for suggested in [0,1]:
            gal=folder/(kind+'.gal')
            target=folder/'precision.out'
            subprocess.run([exe,raw,kind,'0','0',str(suggested),gal,target],cwd=folder,timeout=60,check=True)
            report['precision']=float(target.read_text())
            lines=gal.read_text().splitlines()
            assert len(lines)==369 and lines[0]=='184'
            matrix=[[int(n)-1 for n in line.split()] for line in lines[2::2]]
            assert sum(map(len,matrix))==dict(rook=936,queen=1000)[kind]
            if suggested:
                assert report[kind]==matrix
            else:
                report[kind]=matrix
    return report


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temp:
        print(json.dumps(generate(Path(temp)),separators=(',',':')))
