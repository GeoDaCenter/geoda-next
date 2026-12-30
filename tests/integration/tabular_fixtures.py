"""Deterministic two-sheet fixtures using the published Chicago records."""
from csv import writer
from json import loads
from pathlib import Path
from sys import argv
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED,ZIP_STORED,ZipFile,ZipInfo

out=Path(argv[1])
out.mkdir(parents=True,exist_ok=True)
profiles=['area_num_1','community','districtno','TOT_POP','2000_POP','2010_POP']
incidents=['ID','Date','Latitude','Longitude','Commu_Area','Ward','District']


def table(name,fields):
    source=loads((Path('assets/demo')/(name+'.geojson')).read_text())['features']
    return [fields]+[[r['properties'][k] for k in fields] for r in source]


sheets={'ChicagoCCA':table('ChicagoCCA',profiles),'Carjackings':table('Carjackings',incidents)}
with (out/'Chicago65.csv').open('w',encoding='utf-8',newline='') as f:
    writer(f).writerows([int(x) if isinstance(x,float) and x.is_integer() else x for x in row]
                         for row in sheets['ChicagoCCA'])


def store(file,name,content,method=ZIP_DEFLATED):
    file.writestr(ZipInfo(name,(2020,1,1,0,0,0)),content,compress_type=method)


def xcell(x,y,value):
    ref=chr(65+x)+str(y)
    if value is None:
        return ''
    if isinstance(value,str):
        return f'<c r="{ref}" t="inlineStr"><is><t>{escape(value)}</t></is></c>'
    return f'<c r="{ref}" t="n"><v>{value}</v></c>'


pkg='http://schemas.openxmlformats.org/package/2006/'
office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
sheet='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
format_prefix='application/vnd.openxmlformats-officedocument.'
with ZipFile(out/'Chicago65.xlsx','w') as book:
    store(book,'[Content_Types].xml',f'<Types xmlns="{pkg}content-types">'
          f'<Default Extension="rels" ContentType="{format_prefix}package.relationships+xml"/>'
          '<Default Extension="xml" ContentType="application/xml"/>'
          f'<Override PartName="/xl/workbook.xml" ContentType="{format_prefix}spreadsheetml.sheet.main+xml"/>'
          +''.join(f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="{format_prefix}spreadsheetml.worksheet+xml"/>'
                   for i in (1,2))+'</Types>')
    store(book,'_rels/.rels',f'<Relationships xmlns="{pkg}relationships">'
          f'<Relationship Id="rId1" Type="{office}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    store(book,'xl/workbook.xml',f'<workbook xmlns="{sheet}" xmlns:r="{office}"><sheets>'
          +''.join(f'<sheet name="{name}" sheetId="{i}" r:id="rId{i}"/>' for i,name in enumerate(sheets,1))
          +'</sheets></workbook>')
    store(book,'xl/_rels/workbook.xml.rels',f'<Relationships xmlns="{pkg}relationships">'
          +''.join(f'<Relationship Id="rId{i}" Type="{office}/worksheet" Target="worksheets/sheet{i}.xml"/>'
                   for i in (1,2))+'</Relationships>')
    for i,rows in enumerate(sheets.values(),1):
        body=''.join(f'<row r="{y}">'+''.join(xcell(x,y,v) for x,v in enumerate(row))+'</row>'
                     for y,row in enumerate(rows,1))
        store(book,f'xl/worksheets/sheet{i}.xml',f'<worksheet xmlns="{sheet}"><sheetData>{body}</sheetData></worksheet>')


def ocell(v):
    if v is None:
        return '<table:table-cell/>'
    attrs='office:value-type="string"' if isinstance(v,str) else f'office:value-type="float" office:value="{v}"'
    return f'<table:table-cell {attrs}><text:p>{escape(str(v))}</text:p></table:table-cell>'


mime='application/vnd.oasis.opendocument.spreadsheet'
urn='urn:oasis:names:tc:opendocument:xmlns:'
with ZipFile(out/'Chicago65.ods','w') as book:
    store(book,'mimetype',mime,ZIP_STORED)
    store(book,'META-INF/manifest.xml',f'<manifest:manifest xmlns:manifest="{urn}manifest:1.0" manifest:version="1.2">'
          f'<manifest:file-entry manifest:full-path="/" manifest:media-type="{mime}"/>'
          '<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/></manifest:manifest>')
    body=''
    for name,rows in sheets.items():
        content=''.join('<table:table-row>'+''.join(map(ocell,row))+'</table:table-row>' for row in rows)
        body+=f'<table:table table:name="{name}">{content}</table:table>'
    store(book,'content.xml','<office:document-content office:version="1.2" '
          +''.join(f'xmlns:{name}="{urn}{name}:1.0" ' for name in ('office','table','text'))+'>'
          f'<office:body><office:spreadsheet>{body}</office:spreadsheet></office:body></office:document-content>')
