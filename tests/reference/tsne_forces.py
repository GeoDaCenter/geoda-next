"""Evaluate the original SplitTree on two fixed layouts, without editing GeoDa."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import tsne
from tsne_presets import fields

source=tsne.ROOT/'assets/demo/ItalyBanks.geojson'
old=json.loads(Path(__file__).with_name('sne18-legacy.json').read_bytes())
with TemporaryDirectory() as tmp:
    saved=Path(tmp)/'pressure.txt'
    tsne.DRIVER='#include <fstream>\n#include "splittree.h"\n'+tsne.DRIVER.replace('    run.run(queue, log, result);',r'''
    run.run(queue, log, result);
    std::ofstream out("FILENAME",std::ios::app);
    out << std::setprecision(17);
    auto coords=result.back();
    SplitTree tree(coords.data(),n,2);
    for(double angle : {0.,.2,.5,.8,1.}){
        double z=0.,x=0.,y=0.;
        for(int i=0;i<n;i++){
            double force[2]={};
            tree.computeNonEdgeForces(i,angle,force,&z);
            if(i==66){x=force[0];y=force[1];}
        }
        out<<angle<<" "<<z<<" "<<x<<" "<<y<<"\n";
    }
'''.replace('FILENAME',str(saved)))
    result=tsne.generate(data_path=source,fields=fields,configurations=[
        (30,.5,5000,250,12345,200),(50,.5,5000,100,12345,200)])
    lines=saved.read_text().splitlines()
    assert len(lines)==10
    for i,case in enumerate(result['cases']):
        case.pop('first')
        case['hash']=tsne.coordinate_hash(case.pop('points'))
        assert case['hash']==old['cases'][i*3]['pointsSHA256']
        case['slot']=66
        case['frozen']=[list(map(float,line.split())) for line in lines[5*i:5*i+5]]
        print(case['metrics']['kl'],case['frozen'][2])
Path(__file__).with_name('forces71-legacy.json').write_text(json.dumps(result,allow_nan=False,separators=(',',':'))+'\n')
