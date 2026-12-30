const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createLarge,exerciseLarge}=require('./large-layers.cjs');
const {action}=require('./drive-sql.cjs');
module.exports=async function desktop({js,getState,openFile,errors,saveFile,saved}){
  const out=process.env.GEODA_RESULTS;
  const run=fn=>(...args)=>js('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  const result=await exerciseLarge(run(action),run(createLarge));
  const wait=async test=>{
    for(let i=0;i<600;i++){
      if(errors.length) throw Error(JSON.stringify(errors));
      if(test()) return;
      await new Promise(r=>setTimeout(r,40));
    }
    throw Error('Large project timeout');
  };
  const epoch=getState().epoch;
  const file=path.join(out,'large15.gdan');
  saveFile(file);
  await wait(()=>saved.length);
  const bytes=fs.statSync(file).size;
  assert(bytes>64*1024*1024);
  const parsed=JSON.parse(fs.readFileSync(file,'utf8'));
  const dataset=parsed.layers[parsed.active].dataset;
  const last=dataset.rows.at(-1);
  assert.equal(last[dataset.columns.indexOf('record_no')],119999);
  assert.equal(last[dataset.columns.indexOf('payload')],'x'.repeat(3499)+'Z');
  openFile(file);
  await wait(()=>getState().epoch!==epoch);
  const {rows,selected}=getState();
  assert.equal(rows,120000);
  assert.equal(selected,1);
  fs.writeFileSync(path.join(out,'native-large15.json'),JSON.stringify(
    {passed:true,...result,rows,selected,bytes,last:dataset.keys.at(-1)},null,2)+'\n');
  console.log('PASS Desktop large query layer and project', bytes);
};
