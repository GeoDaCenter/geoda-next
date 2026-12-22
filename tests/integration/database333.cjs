const assert=require('node:assert/strict');
const {createTable}=require('../../apps/shared/database-writer.cjs');
const {readDatabase,connection}=require('../../apps/shared/database-reader.cjs');
async function test(){
  const account={host:'127.0.0.1',port:'49632',database:'postgres',user:'writer333',password:'fixture-only-333'};
  const table='地名.测"试',columns=[{name:'id',numeric:true,type:'INTEGER'},{name:'名字'}];
  const rows=Array.from({length:320},(_,i)=>[i,i?'测试 '+i:null]);
  const submit=values=>createTable({...account,table,batch:{columns,rows:values}});
  assert((await submit([...rows,[1,'duplicate']])).error);
  assert.deepEqual(await submit(rows),{table,rows:320});
  assert.match((await submit(rows.slice(1))).error,/already exists/);
  const sql=connection(account,true);
  try{
    const [r]=await sql`select count(*)::integer as n, count("名字")::integer as populated, current_setting('transaction_read_only') as flag from public."地名.测""试"`;
    assert.deepEqual(r,{n:320,populated:319,flag:'on'});
  }finally{await sql.end()}
  const r=await readDatabase({...account,user:'reader332',password:'fixture-only-332'});
  assert(r.layers.some(l=>l.geometry==='POINT'));
  console.log('PASS rollback, quoted identifiers, NULL, primary key, no overwrite, read-only mode');
}
test().catch(e=>{console.error(e);process.exitCode=1});
