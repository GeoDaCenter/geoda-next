const path=require('node:path');
const fs=require('node:fs');
const {action,exercise}=require('./drive-sql13.cjs');
module.exports=async function desktop({check,js,getState,openSpatial,getTable,until,brush,scatter,hist,errors,evidence}){
  const out=process.env.GEODA_RESULTS;
  const drive=(...args)=>js('('+action.toString()+')(...'+JSON.stringify(args)+')');
  const links={};
  const report=await exercise({
    files:{scatter,hist}, drive,
    async verify(label,keys,operation) {
      await check(label,keys,typeof operation==='string'?()=>brush(operation):operation);
      const {keys:ids,bins}=evidence.at(-1);
      links[label]={keys:ids.slice().sort(),bins};
    },
    async capture(label) {
      const image=await getTable().webContents.capturePage();
      fs.writeFileSync(path.join(out,'sql-'+label+'.png'),image.toPNG());
    },
    upload:name=>drive('file',name,fs.readFileSync(path.join(out,name)).toString('base64')),
    async load(name,add) {
      const before=getState().epoch;
      await openSpatial(path.join(out,name),add);
      await until(()=>getState().epoch!==before || errors.length, name);
      if (errors.length) throw Error(JSON.stringify(errors));
      await until(async()=>await js("document.querySelector('tbody')?.dataset.epoch")===getState().epoch,'GDAL epoch');
    }
  });
  fs.writeFileSync(path.join(out,'native-sql13.json'),JSON.stringify({passed:true,report,links},null,2)+'\n');
  console.log('PASS DuckDB desktop Table and GDAL');
};
