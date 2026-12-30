"""Record GeoDa's existing t-SNE output history and log (single CPU lane).
No source edits to GeoDa. Only the standalone caller serializes the outputs.
"""
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

import tsne
from tsne_presets import fields

source=tsne.ROOT/'assets/demo/ItalyBanks.geojson'
with TemporaryDirectory() as tmp:
    output=Path(tmp)/'frames.txt'
    tsne.DRIVER='#include <fstream>\n'+tsne.DRIVER.replace('    run.run(queue, log, result);',r'''
    run.run(queue, log, result);
    std::ofstream capture("PATH",std::ios::app);
    capture << std::setprecision(17);
    for (auto &line:log) capture << line << "\n";
    for (int i=0;i<iterations;i++) {
        if (i!=0 && (i+1)%50!=0) continue;
        capture << "frame " << i+1;
        for (auto value:result[i]) capture << " " << value;
        capture << "\n";
    }'''.replace('PATH',str(output)))
    ref=tsne.generate(data_path=source,fields=fields,configurations=[
        (30,.5,5000,250,12345,200),(50,.5,5000,100,12345,200)])
    lines=output.read_text().splitlines()
    logs=[(int(i),float(err)) for i,err in re.findall(r'Iteration (\d+): error is (\S+)',output.read_text())]
    frames=[line.split() for line in lines if line.startswith('frame ')]
    assert len(logs)==200 and len(frames)==202,(len(logs),len(frames))
    for index,case in enumerate(ref['cases']):
        case['trace']=logs[index*100:(index+1)*100]
        snaps=[]
        for _,step,*values in frames[index*101:(index+1)*101]:
            assert len(values)==522
            points=[[float(values[i]),float(values[i+1])] for i in range(0,len(values),2)]
            snaps.append(dict(iteration=int(step),hash=tsne.coordinate_hash(points),first=points[0]))
        assert snaps[0]['hash']==tsne.coordinate_hash(case.pop('first'))
        assert snaps[-1]['hash']==tsne.coordinate_hash(case.pop('points'))
        case['frames']=snaps
        print(index,case['trace'][4:6],case['trace'][-1],case['metrics']['kl'])

(tsne.ROOT/'tests/reference/replay52-legacy.json').write_text(json.dumps(ref,separators=(',',':'),allow_nan=False)+'\n')
