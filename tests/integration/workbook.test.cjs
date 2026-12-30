// node --test tests/integration/workbook.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {readTable}=require('../../apps/sql/import-tabular.ts');
const {dbase}=require('../../apps/shared/export-shapefile.ts');
function zip(entries){
  return execFileSync('python3',['-B','-c',[
    'from zipfile import ZipFile,ZIP_DEFLATED',
    'import sys,json,io,warnings',
    'warnings.filterwarnings("ignore",message="Duplicate name")',
    'buffer=io.BytesIO()',
    'with ZipFile(buffer,"w",compression=ZIP_DEFLATED) as z:',
    '    for name,value in json.load(sys.stdin):z.writestr(name,value)',
    'sys.stdout.buffer.write(buffer.getvalue())',
  ].join('\n')],{input:JSON.stringify(entries)});
}
function book(value='<f>1+1</f><v>2</v>',mode=false){
  const headers=['ID','When','Cached','Flag','Missing','Label'].map(v=>'<c t="inlineStr"><is><t>'+v+'</t></is></c>').join('');
  return [
    ['xl/_rels/workbook.xml.rels','<Relationships><Relationship Id="R" Type="office/worksheet" Target="/xl/worksheets/a.xml"/></Relationships>'],
    ['xl/workbook.xml','<workbook><workbookPr date1904="'+Number(mode)+'"/><sheet name="A" r:id="R"/></workbook>'],
    ['xl/sharedStrings.xml','<sst><si><r><t>quoted &amp; </t></r><r><t>"hi"</t></r></si></sst>'],
    ['xl/styles.xml','<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="22"/></cellXfs></styleSheet>'],
    ['xl/worksheets/a.xml','<worksheet><sheetData><row>'+headers+'</row><row>'+
      '<c t="inlineStr"><is><t>001</t></is></c><c s="1"><v>44176.5</v></c><c>'+value+
      '</c><c t="b"><v>1</v></c><c r="F2" t="s"><v>0</v></c></row></sheetData></worksheet>'],
  ];
}
const read=(bytes,ext='xlsx',sheet='A')=>readTable([{name:'case.'+ext,bytes}],sheet);
test('Excel serial epochs, cached formulas, sparse rows, quoted Unicode and Boolean columns',async()=>{
  for(const mode of [false,true]){
    const item=await read(zip(book(undefined,mode)));
    assert.deepEqual(item.types,{ID:'string',When:'datetime',Cached:'integer',Flag:'bool',Missing:'string',Label:'string'});
    const stamp=mode?'2024-12-12':'2020-12-11';
    assert.equal(item.csv.split('\r\n')[1],'"001","'+stamp+' 12:00:00","2","true",,"quoted & ""hi"""');
  }
  await assert.rejects(read(zip(book('<f>1+1</f>'))),/Recalculate/);
  await assert.rejects(read(zip(book('<v>9007199254740992</v>'))),/large worksheet integers/);
});
test('ODS typed dates and bounded row repeats',async()=>{
  const ods=count=>zip([['content.xml','<table:table table:name="A">'+
    '<table:table-row><table:table-cell><text:p>When</text:p></table:table-cell></table:table-row>'+
    '<table:table-row table:number-rows-repeated="'+count+'"><table:table-cell office:value-type="date" '+
    'office:date-value="2024-02-29T01:02:03"/></table:table-row></table:table>']]);
  const x=await read(ods(2),'ods');
  assert.equal(x.rows,2);
  assert.equal(x.csv,'"When"\r\n"2024-02-29 01:02:03"\r\n"2024-02-29 01:02:03"\r\n');
  await assert.rejects(read(ods(8000001),'ods'),/eight million/);
});
test('invalid packages and workbook XML fail without loading external resources',async()=>{
  for(const name of ['../escape','/root','xl/workbook.xml','xl/vbaProject.bin','xl/externalLinks/doc.xml']){
    await assert.rejects(read(zip([...book(),[name,'abc']])),/valid|without macros/);
  }
  const x=book();
  x[1][1]='<!DOCTYPE workbook>'+x[1][1];
  await assert.rejects(read(zip(x)),/DTD/);
  const bytes=zip(book());
  const directory=bytes.indexOf(Buffer.from('504b0102','hex'));
  const small=Buffer.from(bytes);
  small.writeUInt32LE(1,directory+24);
  await assert.rejects(read(small),/valid/);
  bytes[directory+16]^=1;
  await assert.rejects(read(bytes),/valid/);
});
test('standalone DBF handles UTF-8, nulls, logical values and skips deleted rows',async()=>{
  const {dbf}=dbase([{name:'Area'},{name:'Flag',type:'BOOLEAN'}],[['衢州',true],['abc',false],['z',null]]);
  const view=new DataView(dbf.buffer);
  dbf[view.getUint16(8,true)+view.getUint16(10,true)]=42;
  const x=await read(dbf,'dbf','input');
  assert.equal(x.rows,2);
  assert.equal(x.csv,'"Area","Flag"\r\n"衢州","true"\r\n"z",\r\n');
});
