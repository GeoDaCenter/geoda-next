"""I §2.4.1.3 documents encoding choices. The CSV/TSV are teaching
fixtures derived from the official Ceará download, not tables printed there."""
import csv,io,sys
from pathlib import Path
from hashlib import sha256
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit113','web-visit113','encoding113']
IMAGES=['windows113','unicode113','accented113']
FILES=['Ceara113.csv','Ceara113.tsv']
HEAD=['code7','mun_name','micro_name','pop']
TYPES=[('csv','windows-1252',',','utf-8','Invalid UTF-8'),
       ('tsv','utf-16le','\t','utf-16le','byte order mark specifies UTF-16 LE')]
NEGATIVE=['UTF8 fallback','stale csv','BOM conflict','stale tsv','unknown','NUL','unassigned',
          'dangling UTF8','dangling UTF16','invalid Shift JIS','bad tail']


def rows():
    return [[r['properties'][key] for key in HEAD] for r in features('Ceara')]


def source(folder,m):
    expected=[[str(int(a)),b,c,str(int(d))] for a,b,c,d in rows()]
    for filename,(ext,encoding,delimiter,*_) in zip(FILES,TYPES):
        path=folder/filename
        check(digest(path)==m[ext]['sha'],'source fingerprint')
        raw=path.read_bytes()
        if ext=='tsv':
            check(raw.startswith(b'\xff\xfe'),'little-endian BOM')
            raw=raw[2:]
        text=raw.decode(encoding,errors='strict')
        check(list(csv.reader(io.StringIO(text),delimiter=delimiter))==[HEAD,*expected]
              and sha256(text.encode('utf8')).hexdigest()==m[ext]['converted'],'verified lossless '+ext)


def compare(m,u):
    check(m['fixture']==digest(ROOT/'assets/demo/Ceara.geojson') and
          m['comparisons']==1472 and m['maxError']==0 and
          m['negative']==NEGATIVE,'source and controls')
    check(m['encodings']==30 and m['examples']==['gbk','big5','shift_jis','euc-jp','euc-kr',
          'windows-1251','windows-1256','cp852','utf-16be'],'legacy and multilingual probes')
    expected=rows()
    check(m['accented']==sum(not r[1].isascii() for r in expected)==58 and
          m['total']==sum(r[3] for r in expected)==8452380 and len(expected)==184,'Ceará population')
    for ext,encoding,delimiter,initial,message in TYPES:
        info=m[ext]
        check(info['encoding']==encoding and info['bom']==('' if ext=='csv' else 'utf-16le')
              and info['rows']==expected,'source values '+ext)
        observed=u[ext]
        p=observed['preview']
        check(p['encoding']==encoding and p['initial']==initial and p['count']==30 and
              message in p['blocked'] and p['key']=='mun_name' and p['locked'] and
              p['delimiter']==delimiter and p['fields']==HEAD,'encoding and identifier preview '+ext)
        check(p['preview']==[[str(int(a)),b,c,str(int(d))] for a,b,c,d in expected[:4]],
              'all preview values '+ext)
        check(observed['rows']==[[r[1],*r] for r in expected] and observed['selected']==['Acaraú'],
              'all rows and highlighted key '+ext)
    check(u['layers']==2 and u['resumed']=='Acaraú' and u['retained']==['Acaraú'],'source table retained')
    return dict(records=len(expected),accented=58,selected=u['retained'],population=m['total'],
                comparisons=m['comparisons'],encodings=m['encodings'],controls=len(NEGATIVE))


def report(r):
    return compare(r['encoding113'],r['native-visit113'])


CASES=[('1/2','2.4.1.3',report)]
CHANGES=[
    ('encoding113',['encodings'],1,report),
    ('encoding113',['examples',1],'utf8',report),
    ('encoding113',['negative',1],'NUL',report),
    ('encoding113',['csv','rows',183,0],0,report),
    ('encoding113',['tsv','bom'],'utf-8',report),
    ('native-visit113',['csv','preview','initial'],'windows-1252',report),
    ('native-visit113',['csv','preview','preview',2,1],'Acarau',report),
    ('native-visit113',['tsv','preview','blocked'],'allowed',report),
    ('native-visit113',['tsv','preview','locked'],False,report),
    ('native-visit113',['csv','rows',130,0],'bad',report),
    ('native-visit113',['tsv','rows',2,4],0,report),
    ('native-visit113',['layers'],1,report),
    ('native-visit113',['resumed'],'Acarau',report),
    ('native-visit113',['retained',0],'Acarau',report)
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit113',same)
    source(folder,read(folder/'encoding113.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book113.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book113.json'),'changed book113 evidence')
