"""Rebuild the offline atlas with GDAL. Run from the checkout, passing a cache folder."""
from hashlib import sha256
from pathlib import Path
from subprocess import check_output
import json, math, struct, sys, urllib.request

cache = Path(sys.argv[1]).resolve()
cache.mkdir(exist_ok=True,parents=True)
def features(name, digest, *args):
    key = ('50m_physical/ne_50m_' if name=='land' else '10m_cultural/ne_10m_')+name
    p = cache/(name+'.zip')
    if not p.exists():
        urllib.request.urlretrieve('https://naturalearth.s3.amazonaws.com/'+key+'.zip',p)
    assert sha256(p.read_bytes()).hexdigest()==digest
    data = check_output(['ogr2ogr','-f','GeoJSON','/vsistdout/','/vsizip/'+str(p),*args])
    return json.loads(data)['features']

# Signed Web Mercator microradians, a scale rank, and a count per path.
def point(x,y):
    return round(math.radians(x)*1e6),round(-math.asinh(math.tan(math.radians(max(-85.051129,min(85.051129,y)))))*1e6)
def write(tag, rank, coords):
    pts = [point(*c) for c in coords]
    xs,ys=zip(*pts)
    atlas.write(struct.pack('<BBIiiii',tag,rank,len(pts),min(xs),min(ys),max(xs),max(ys)))
    atlas.write(b''.join(struct.pack('<ii',*p) for p in pts))

with open('assets/demo/atlas.ne','wb') as atlas:
    for f in features('land','0b8e670cf80dce9cbebe2a193bc44ba5602758c22e1fa603980553646d7ff162','-simplify','0.02','-explodecollections'):
        for i,ring in enumerate(f['geometry']['coordinates']):
            write(int(i>0),0,ring)
    for f in features('admin_0_boundary_lines_land','16ead035f539c8b6c23650c5845d86ad3556553e7456bdf9b4730210f26aacbe','-simplify','0.018','-explodecollections'):
        write(2,0,f['geometry']['coordinates'])
    for f in features('roads','880b235383a1e1ccf33f4ea6f82b6755a2ffbce07e3974e412b43e88fe954ae9','-where',
                      "type IN ('Major Highway','Secondary Highway','Beltway','Bypass')",'-simplify','0.007','-explodecollections'):
        write(3,f['properties']['scalerank'],f['geometry']['coordinates'])
    cities=features('populated_places_simple','2963ee08f7743f13f37d5243acd77a2f7a510e26a36c7e04b920f1b381f2b251')
    for f in sorted(cities,key=lambda f:f['properties']['scalerank']):
        name=f['properties']['name'].encode()
        write(4,f['properties']['scalerank'],[f['geometry']['coordinates']])
        atlas.write(bytes([len(name)])+name)
