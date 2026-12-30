const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readTable}=require('../../apps/sql/import-tabular.ts');
const x=require('@e965/xlsx');
const open=bytes=>readTable([{name:'sample.xls',bytes}],'Test');
test('reject disguised files, missing BIFF streams and VBA storage',async()=>{
  const fake=Buffer.alloc(1024);
  fake.write('PK');
  await assert.rejects(open(fake),/Legacy Excel/);
  const cfb=x.CFB.utils.cfb_new();
  const write=()=>x.CFB.write(cfb,{type:'buffer'});
  await assert.rejects(open(write()),/Missing Excel/);
  x.CFB.utils.cfb_add(cfb,'VBA/Module1',Buffer.from('dummy'));
  await assert.rejects(open(write()),/macros/);
});
test('Excel dates and Boolean cells follow the same rules as XLSX',async()=>{
  const wb=x.utils.book_new();
  const sheet=x.utils.aoa_to_sheet([['ID','Date','Flag'],['0004',44176,true]]);
  sheet.B2.z='yyyy-mm-dd';
  x.utils.book_append_sheet(wb,sheet,'Test');
  const result=await open(x.write(wb,{bookType:'xls',type:'buffer'}));
  assert.deepEqual(result.types,{ID:'string',Date:'date',Flag:'bool'});
  assert.match(result.csv,/"0004","2020-12-11","true"/);
});
