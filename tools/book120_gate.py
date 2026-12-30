"""Vol I Figures 11.4–12. Compare actual distance GWT files to GeoDa."""
from functools import lru_cache
from hashlib import sha256
from math import isclose
from pathlib import Path
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit120','web-visit120']
IMAGES=['gwt120','threshold120','components120']


@lru_cache(maxsize=4)
def inspect(text,keys):
    slots={key:i for i,key in enumerate(keys)}
    lines=text.splitlines()
    check(lines and lines[0]=='0 261 ItalyBanks idd','GWT header')
    edges=[]
    adj=[set() for _ in keys]
    for line in lines[1:]:
        origin,target,value=line.split()
        check(origin in slots and target in slots and origin!=target and float(value)>0,'GWT ID or distance')
        a,b=slots[origin],slots[target]
        edges.append((a,b,float(value)))
        adj[a].add(b)
        adj[b].add(a)
    norm=''.join(f'{a} {b} {d:.6f}\n' for a,b,d in sorted(edges))
    # Independent traversal of the undirected closure, including isolates.
    remaining=set(range(len(keys)))
    groups=[]
    while remaining:
        queue={min(remaining)}
        part=set()
        while queue:
            slot=queue.pop()
            if slot in part:continue
            part.add(slot)
            queue.update(adj[slot]-part)
        remaining-=part
        groups.append(sorted(keys[i] for i in part))
    groups.sort(key=len,reverse=True)
    return len(edges),sha256(norm.encode()).hexdigest(),groups


def distance(r):
    d=r['native-visit120']
    ref=read(ROOT/'tests/reference/distance-threshold.json')
    f=features('ItalyBanks')
    keys=tuple(str(row['id']) for row in f)
    check(len(keys)==261 and all(str(int(row['properties']['idd']))==key for key,row in zip(keys,f))
          and ref['fixture']==digest(ROOT/'assets/demo/ItalyBanks.geojson')
          and ref['revision']=='4052f761b8c694d9a40d3902f6bed6c926881c95','Italy Banks and source revision')
    check(d['warning']==dict(minimum=ref['threshold'],isolates=2,initial='threshold120-no',active='italy_banks_te_d')
          and d['cancelled']==dict(current='italy_banks_te_d',name='italy_banks_te_d73',threshold=73000)
          and d['empty']==dict(n=261,blocked=True),'Threshold alert and no partial commit')
    checked=0
    expected=[
        ('automatic','default','d',10324,'1 / 95','15.16%',ref['threshold'],[242,19]),
        ('band','band','d73',5358,'0 / 59','7.87%',73000,[233,18,8,1,1]),
        ('knn','knn','k6',1566,'6 / 6','2.3%',None,[261]),
    ]
    for key,kind,label,n,degree,density,band,sizes in expected:
        item=d[key]
        file=item['file']
        reference=ref['cases'][kind]
        check(file['filename']==f'italy_banks_te_{label}.gwt' and item['units']=='m' and
              item['range']==degree and item['density']==density and item['islands']==sizes.count(1) and
              (item['threshold'] is None if band is None else isclose(float(item['threshold']),band,abs_tol=1e-8)),
              'File name and weights properties')
        count,fingerprint,groups=inspect(file['contents'],keys)
        check(count==n==item['links']==reference['links'] and fingerprint==reference['sha256'],
              'GWT pairs and original distances to 1e-6 m')
        checked+=count
        check(item['count']==len(groups) and sizes==list(map(len,groups)) and
              item['sizes']==(sizes if len(groups)>1 else []),'Components and isolates')
        check([[a,round(b,6)] for a,b in file['targets']]==[[keys[a],b] for a,b in reference['first']],
              'File viewer shows original links and distances')
        if key=='automatic':
            check(d['small']==groups[1] and len(file['targets'])==28 and
                  d['neighbors']==sorted(a for a,b in file['targets']),'ID 1 and smaller connected component')
        if key=='band':
            check(d['parts']==groups[:3] and d['isolates']==sorted(g[0] for g in groups[3:])
                  ==['269','287'],'Three linked components and two isolates')
    return dict(observations=261,threshold=ref['threshold'],comparedLinks=checked,firstNeighbors=len(d['neighbors']),
                default=d['automatic']['sizes'],at73000=d['band']['sizes'],isolates=d['isolates'])


CASES=[('1/11','11.4 11.4.1 11.4.1.1 11.4.1.2 11.4.2 11.4.3 11.4.3.1',distance)]
CHANGES=[('native-visit120',p,bad,distance) for p,bad in [
    (['warning','initial'],'threshold120-yes'),(['warning','minimum'],125000),(['empty','blocked'],False),
    (['cancelled','current'],'italy_banks_te_d73'),(['automatic','range'],'1 / 94'),
    (['automatic','threshold'],'123'),(['automatic','file','targets',0,1],31000),(['neighbors',0],'x'),
    (['small',18],'x'),(['band','sizes',1],17),(['band','density'],'7.86%'),(['band','file','contents'],'bad'),
    (['parts',2,7],'x'),(['isolates',0],'1'),(['knn','file','filename'],'wrong.gwt'),
    (['knn','count'],2),(['knn','file','contents'],'0 261 ItalyBanks idd'),
]]


def verify(folder):
    return run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit120')


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book120.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book120.json'),'changed book120 evidence')
