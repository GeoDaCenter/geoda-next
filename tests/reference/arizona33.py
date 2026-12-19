"""Build the Arizona exercise layer from the same 14 historical county boundaries.
The 1990 indicator and population columns come from GeoDa's US Homicides sample.
INITIAL encodes the example partition in GeoDa Vol II, Fig 11.2 (a=1, ... d=4).
Run from a checkout alongside the original geoda repository.
"""
import hashlib
import json
from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[2]
county = root / 'assets/demo/Counties.geojson'
assert hashlib.sha256(county.read_bytes()).hexdigest() == 'e471d736472572a664cc9706e44dc800180b52b782a20d5ddddc4b6a6a48b0d2'
source = root.parent / 'geoda/BuildTools/CommonDistFiles/web_plugins/samples.sqlite'
with sqlite3.connect(source.as_uri()+'?mode=ro',uri=True) as db:
    census = {str(code).zfill(5):(name,pop,ue)
              for code,name,pop,ue in db.execute('SELECT fips,name,po90,ue90 FROM [US Homicides] WHERE CAST(fips AS INT) BETWEEN 4000 AND 4999')}
counties = sorted((f for f in json.loads(county.read_bytes())['features'] if f['id'].startswith('04')),key=lambda f:f['id'])
assert len(counties)==len(census)==14
groups = [[7,9,14],[1,3,10],[4,8,11,12],[2,5,6,13]]
initial = {i:label for label,members in enumerate(groups,1) for i in members}
assert sorted(initial)==list(range(1,15))
features = []
for i,f in enumerate(counties,1):
    key = f['id']
    name,pop,ue = census[key]
    assert ue == f['properties']['ue90']
    props = dict(county_id=i,fips=key,ue90=ue,county=name,PO90=int(pop),INITIAL=initial[i])
    features.append(dict(type='Feature',id=str(i),properties=props,geometry=f['geometry']))
out = county.with_name('Arizona14.geojson')
out.write_text(json.dumps(dict(type='FeatureCollection',name='Arizona14',features=features),allow_nan=False,separators=(',',':'))+'\n')
print(hashlib.sha256(out.read_bytes()).hexdigest(),out.relative_to(root))
