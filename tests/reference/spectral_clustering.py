"""Chapter 8, unmodified GeoDa on the book's 300 spirals. No window or event loop."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import spectral

src=spectral.ROOT/'assets/demo/Spirals.geojson'
props=[f['properties'] for f in json.loads(src.read_bytes())['features']]
assert len(props)==300
cases={}
defaults=dict(k=2,affinity='knn',neighbors=3,sigma=.707107,transform='zscore',
              init='kmeans++',starts=150,iterations=1000,distance='euclidean',seed=12345)
settings=dict(knn3={},knn6={'neighbors':6},mutual3={'affinity':'mutual'},
              mutual6={'affinity':'mutual','neighbors':6})
for sigma in [.707107,3.477121,6.703782,.08,.07]:
    settings['sigma'+str(sigma)]={'affinity':'gaussian','sigma':sigma}
with tempfile.TemporaryDirectory() as tmp:
    exe=spectral.compile_legacy(Path(tmp))
    data=Path(tmp)/'points.txt'
    for name,change in settings.items():
        o={**defaults,**change}
        with data.open('w') as f:
            print(300,2,*(o[k] for k in ['k','affinity','neighbors','sigma','starts','iterations','seed']),file=f)
            for row in props: print(row['x'],row['y'],file=f)
        output=subprocess.check_output([exe,data],cwd=tmp,timeout=60,text=True)
        m={key:list(map(float,a)) for line in output.splitlines() for key,*a in [line.split()]
           if key in ['labels','eigenvalues','within']}
        labels=list(map(int,m['labels']))
        assert len(labels)==300 and set(labels)=={1,2}
        cases[name]=dict(options=o,values=labels,eigenvalues=m['eigenvalues'],within=m['within'][0])
        print(name,labels.count(1),m['eigenvalues'],m['within'])
ref=dict(revision=spectral.REVISION,sha256=hashlib.sha256(src.read_bytes()).hexdigest(),cases=cases)
Path(__file__).with_name('spectral18-legacy.json').write_text(json.dumps(ref,separators=(',',':'))+'\n')
