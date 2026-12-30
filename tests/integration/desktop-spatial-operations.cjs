const path=require('node:path');
const fs=require('node:fs');
const {spatialOperationAction,exerciseSpatialOperations}=require('./drive-spatial-operations.cjs');
module.exports=async function desktop({features,check,js,getState,getTable,until,brush,scatter,errors,evidence,saveFile,saved}){
  const out=process.env.GEODA_RESULTS;
  const links={};
  const report=await exerciseSpatialOperations({
    drive:(...args)=>js('('+spatialOperationAction.toString()+')(...'+JSON.stringify(args)+')'), features,
    async verify(label,keys,operation) {
      await check(label,keys || scatter,typeof operation==='string'?()=>brush(operation):operation);
      const {keys:ids,bins}=evidence.at(-1);
      links[label]={keys:ids.slice().sort(),bins};
    },
    async capture(label){
      const image=await getTable().webContents.capturePage();
      fs.writeFileSync(path.join(out,'data15-'+label+'.png'),image.toPNG());
    }
  });
  saveFile(path.join(out,'native15.gdan'));
  await until(()=>saved.length || errors.length,'save new layers');
  if (errors.length) throw Error(JSON.stringify(errors));
  const project=getState().project.layers;
  fs.writeFileSync(path.join(out,'native-data15.json'),JSON.stringify({passed:true,report,links,project},null,2)+'\n');
  console.log('PASS desktop spatial tools, grouped preview, rename and remove');
};
