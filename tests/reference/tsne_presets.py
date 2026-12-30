"""Vol. 2 §4.4 on GeoDa's unmodified C++ t-SNE code (macOS, single lane).

The textbook does not publish a seed. Pin the GeoDa Next replay seed for
comparisons, and store C++ hashes separately from textbook observations.
Regenerate with python3 tests/reference/tsne_presets.py on the original toolchain.
"""
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import tsne

fields = 'CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split()
settings = [(30, .5, 250), (30, 0, 250), (50, .5, 250), (50, .5, 100)]
if __name__ == '__main__':
    source=tsne.ROOT / 'assets/demo/ItalyBanks.geojson'
    with TemporaryDirectory() as tmp:
        evidence=Path(tmp) / 'vp.txt'
        # Use the already normalized X after the unmodified GeoDa run.
        # Repeat its K+1 VP search to inspect whether dropping result 0
        # really removed the row itself when distances are tied at zero.
        tsne.DRIVER='#include <fstream>\n'+tsne.DRIVER.replace('    run.run(queue, log, result);',r'''
    run.run(queue, log, result);
    std::ofstream audit("PROBE",std::ios::app);
    srand(seed);
    std::vector<DataPoint> obs;
    for(int i=0;i<n;i++) obs.emplace_back(d,i,x.data()+i*d);
    VpTree tree;
    tree.create(obs);
    for(int i=0;i<n;i++) {
        std::vector<DataPoint> ids;
        std::vector<double> distances;
        tree.search(obs[i],3*p+1,&ids,&distances);
        if(ids[0].index()!=i) audit << i << " ";
    }
    audit << "\n";
'''.replace('PROBE',str(evidence)))
        ref=tsne.generate(data_path=source, fields=fields,
                      configurations=[(p, theta, 5000, switch, 12345, 200)
                                        for p, theta, switch in settings])
        for case,slots in zip(ref['cases'],evidence.read_text().splitlines()):
            case['selfNeighborSlots']=[int(s) for s in slots.split()]
        control=json.loads(source.read_bytes())
        seen=set()
        unique=[]
        for f in control['features']:
            key=tuple(f['properties'][c] for c in fields)
            if key not in seen:
                unique.append(f)
                seen.add(key)
        control['features']=unique
        path=Path(tmp) / 'UniqueBanks.geojson'
        path.write_text(json.dumps(control))
        ref['uniqueControl']=tsne.generate(data_path=path, fields=fields,
                                configurations=[(30,.5,5000,250,12345,200)])['cases'][0]
        ref['uniqueControl']['rows']=len(unique)
    for case in [*ref['cases'],ref['uniqueControl']]:
        for key in ['first', 'points']:
            case[key+'SHA256'] = tsne.coordinate_hash(case.pop(key))
    (tsne.ROOT / 'tests/reference/sne18-legacy.json').write_text(
        json.dumps(ref, indent=2, allow_nan=False)+'\n')
