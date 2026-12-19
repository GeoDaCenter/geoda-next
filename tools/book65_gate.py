"""Verify four local table sources against the unmodified textbook samples."""
from csv import reader
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from struct import unpack_from
from xml.etree.ElementTree import fromstring
from zipfile import ZipFile
import sys
from benchmark import check
from book16_gate import features
from book18_gate import run_gate
from book20_gate import same
from multi_gate import read
from prepare import ROOT,digest
from sustained import save

NAMES=['native-visit65','web-visit65','import65']
IMAGES=['worksheet65','typecsv65','typexlsx65','typed65']
FILES=['Chicago65.xlsx','Chicago65.ods','Chicago65.dbf','Chicago65.csv']
AREA=['area_num_1','community','districtno','TOT_POP','2000_POP','2010_POP']
EVENT=['ID','Date','Latitude','Longitude','Commu_Area','Ward','District']


@lru_cache(maxsize=2)
def source(event):
    return [f['properties'] for f in features('Carjackings' if event else 'ChicagoCCA')]


def plain(x):
    return str(int(x)) if isinstance(x,float) and x.is_integer() else str(x)


def files(folder,m):
    check(m['files']=={k:digest(folder/k) for k in FILES},'wrong table file')
    areas=source(False)
    with (folder/FILES[3]).open(encoding='utf8',newline='') as f:
        check(list(reader(f))==[AREA]+[[plain(row[k]) for k in AREA] for row in areas],'CSV source')
    dbf=(folder/FILES[2]).read_bytes()
    count,start,stride=unpack_from('<IHH',dbf,4)
    names=[dbf[i:i+11].split(b'\0')[0].decode() for i in range(32,start-1,32)]
    check(names==AREA[:4] and count==77 and dbf[start-1]==13,'DBF header')
    for i,row in enumerate(areas):
        at=start+i*stride+1
        for j,key in enumerate(names):
            width=dbf[48+32*j]
            check(dbf[at:at+width].decode().strip()==plain(row[key]),'DBF '+key)
            at+=width
    with ZipFile(folder/FILES[0]) as xlsx,ZipFile(folder/FILES[1]) as ods:
        tables=fromstring(ods.read('content.xml')).findall('.//{*}table')
        check(len(tables)==2 and xlsx.testzip() is None and ods.testzip() is None,'workbook CRC')
        for index,fields in enumerate((AREA,EVENT)):
            records=source(index==1)
            book=fromstring(xlsx.read('xl/worksheets/sheet%d.xml'%(index+1)))
            for rows,cell in [(book.findall('.//{*}row'),'{*}c'),(tables[index].findall('{*}table-row'),'{*}table-cell')]:
                values=[[''.join(c.itertext()) for c in r.findall(cell)] for r in rows]
                check(values==[fields]+[[str(row[k]) for k in fields] for row in records],'sheet values')


def expected(event,dbf=False):
    records=source(event)
    fields=EVENT if event else AREA[:4] if dbf else AREA
    def value(k,v):
        if k in ('ID','districtno','area_num_1'):
            return plain(v)
        if k=='Date':
            return str(datetime.strptime(v,'%m/%d/%Y %I:%M:%S %p'))
        return v
    def row(i):
        return [value(k,records[i][k]) for k in fields]
    return dict(fields=fields,rows=len(records),first=row(0),last=row(-1),epsg=4326 if event else 0,
        firstID=row(0)[0],sum=sum(r['Commu_Area' if event else 'TOT_POP'] for r in records))


def compare(m,u):
    check(m['area']==digest(ROOT/'assets/demo/ChicagoCCA.geojson') and
          m['point']==digest(ROOT/'assets/demo/Carjackings.geojson'),'Chicago sources')
    check(m['comparisons']>=38566 and m['gdal']==21000 and m['maxError']==0,'native / Wasm import values')
    check('Legacy Excel .xls' in u['legacy'] and '.xlsx' in u['legacy'],'legacy Excel guidance')
    check(set(m['errors'])=={'legacy','wrong extension','bad sheet','truncated','expanded','wrong DBF',
          'identifier','missing column','invalid text','unknown type','invalid coordinate','late value'},'bad input checks')
    check(expected(False)['sum']==2708500 and expected(True)['sum']==52837,'published totals')
    for ext in ('csv','dbf','ods','xlsx'):
        item=m['formats'][ext]
        x=u[ext]
        is_dbf=ext=='dbf'
        event=ext=='xlsx'
        check(item['profiles']==expected(False,is_dbf),'Chicago community table '+ext)
        if ext in ('ods','xlsx'):
            check(item['events']==expected(True),'incident coordinates, dates and sums '+ext)
        row=expected(event,is_dbf)
        if ext!='csv':
            tabs=[dict(name='input',rows=77,columns=4)] if is_dbf else [
                dict(name='ChicagoCCA',rows=77,columns=6),dict(name='Carjackings',rows=1412,columns=7)]
            check(item['sheets']==tabs and x['sheet']==dict(list=[s['name'] for s in tabs],
                  rows=row['rows'],columns=len(row['fields'])),'worksheet selection '+ext)
        types=['string','usdatetime','real','real','integer','integer','integer'] if event else [
            'string','string','string','integer']+['auto' if ext=='csv' else 'integer']*2
        check(x['preview']==dict(table=not event,id=row['fields'][0],fields=[list(pair) for pair
              in zip(row['fields'],types)]),'column types '+ext)
        props=dict(Date=dict(type='datetime',value=row['first'][1])) if event else dict(
              districtno=dict(type='text',value=row['first'][2]),TOT_POP=dict(type='integer',value=plain(row['first'][3])))
        check(x['properties']==props and x['selected']==[row['firstID']],'properties and linked key '+ext)
    return dict(areas=77,events=1412,formats=4,imports=6,checks=m['comparisons'],gdal=m['gdal'],rejected=len(m['errors']))


def report(r):
    return compare(r['import65'],r['native-visit65'])


CASES=[('1/2','2.2 2.2.2 2.3 2.3.1',report)]
CHANGES=[
    ('import65',['errors',0],'absent',report),
    ('import65',['formats','dbf','profiles','rows'],0,report),
    ('import65',['formats','xlsx','events','last',1],'2020-05-30 12:10:00',report),
    ('import65',['formats','ods','events','epsg'],0,report),
    ('import65',['formats','csv','profiles','sum'],0,report),
    ('import65',['maxError'],1,report),
    ('import65',['gdal'],0,report),
    ('native-visit65',['legacy'],'ok',report),
    ('native-visit65',['xlsx','sheet','rows'],77,report),
    ('native-visit65',['ods','sheet','list',1],'ChicagoCCA',report),
    ('native-visit65',['dbf','preview','fields',2,1],'integer',report),
    ('native-visit65',['xlsx','properties','Date','value'],'bad',report),
    ('native-visit65',['csv','properties','TOT_POP','type'],'real',report),
    ('native-visit65',['ods','selected',0],'2',report),
    ('native-visit65',['xlsx','selected',0],'35',report),
]


def verify(folder):
    result=run_gate(folder,NAMES,IMAGES,CASES,CHANGES,'visit65',same)
    files(folder,read(folder/'import65.json'))
    result['evidence'].update({k:digest(folder/k) for k in FILES})
    return result


if __name__=='__main__':
    folder=Path(sys.argv[1])
    result=verify(folder)
    if sys.argv[2]=='finish':
        save(folder/'book65.json',result)
    else:
        check(sys.argv[2]=='require' and result==read(folder/'book65.json'),'changed book65 evidence')
