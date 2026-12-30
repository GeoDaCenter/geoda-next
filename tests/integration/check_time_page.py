import base64,json,csv,io,pathlib
root=pathlib.Path('runs/phase327')
d,w=[json.loads((root/(host+'.json')).read_text()) for host in ('desktop','web')]
assert d==w
rows=list(csv.reader(io.StringIO(base64.b64decode(d['files']['csv']).decode())))
assert rows[0]==d['columns'] and len(rows)==1711
assert [r[0] for r in rows[1:] if r[2]=='1']==['1','571','1141']
for i,r in enumerate(rows[1:]):
    assert int(r[0])==i+1 and r[3]==str(2000+i//570*10) and r[4:7]==[str(int(i//570==j)) for j in range(3)]
    if i//570==1: assert r[-1]==''
gal=base64.b64decode(d['files']['gal']).decode().splitlines()
assert gal[0]=='0 1710 SpaceTime STID' and len(gal)==3421
for i in range(1710):
    k,n=map(int,gal[2*i+1].split())
    nb=list(map(int,gal[2*i+2].split()))
    assert k==i+1 and len(nb)==n and all((v-1)//570==i//570 for v in nb)
    assert [v%570 for v in nb]==[int(v)%570 for v in gal[2*(i%570)+2].split()]
print('PASS same files, 1710 rows, 570 missing, 3 identical isolated graphs')
