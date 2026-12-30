"""Independent check of Chicago_2020_sdoh.dbf against the teaching sample.
Run from the repository root with the official Chi-CCA.zip path or --refresh.
No files are extracted. Static Figure 3.18 values are a separate source.
"""
import sys,io,urllib.request,zipfile,hashlib,json,struct
from pathlib import Path

url='https://geodacenter.github.io/data-and-lab/data/Chi-CCA.zip'
figure='https://lanselin.github.io/introbook_vol1/pics/pics03/03_18_chicagodistricttable.png'
if len(sys.argv)!=2:raise SystemExit(__doc__)
if sys.argv[1]=='--refresh':
    raw=urllib.request.urlopen(url,timeout=20).read(32*1024*1024)
    png=urllib.request.urlopen(figure,timeout=15).read(2*1024*1024)
    if hashlib.sha256(png).hexdigest()!='7feb0294b5841d154271fb1a710754c11e7f82bee71ec84f329e6b3417080730':
        raise ValueError('Check Figure 3.18 again. Its image has changed.')
else:raw=Path(sys.argv[1]).read_bytes()
if hashlib.sha256(raw).hexdigest()!='3c36b8e567ef8c7b984ee029246f29f87a264ae1d8472610f23db032cbf1dd85':
    raise ValueError('Changed data release. Check the original DBF schema and populations.')
z=zipfile.ZipFile(io.BytesIO(raw))
b=z.read('Chi_CCA/Chicago_2020_sdoh.dbf')
n,h,w=struct.unpack_from('<IHH',b,4)
defs={}
at=1
for p in range(32,h-1,32):
    name=b[p:p+11].split(b'\x00')[0].decode().lower()
    length=b[p+16]
    defs[name]=(at,at+length,b[p+17])
    at+=length
def col(i,k):
    l,r,_=defs[k]
    return float(b[h+w*i+l:h+w*i+r])
fields=['districtno','2000_POP','2010_POP','TOT_POP']
by={int(col(i,'area_num_1')):[int(col(i,c.lower())) for c in fields] for i in range(n)}
features=json.load(open('assets/demo/ChicagoCCA.geojson'))['features']
expected={int(f['id']):[f['properties'][c] for c in fields] for f in features}
assert by==expected and len(by)==n==77
groups=[[row for row in by.values() if row[0]==i] for i in range(1,10)]
totals=[[i,len(g),*map(sum,list(zip(*g))[1:])] for i,g in enumerate(groups,1)]
print(json.dumps(dict(rows=n,totals=totals,source=url,figure=figure),indent=2))
