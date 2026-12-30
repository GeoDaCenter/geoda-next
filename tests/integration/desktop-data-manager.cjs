const path=require('node:path');
const fs=require('node:fs');
const {dataManagerAction,exerciseDataManager}=require('./drive-data-manager.cjs');
const {action}=require('./drive-sql.cjs');
module.exports=async function desktop({check,js,getState,getTable,until,brush,scatter,hist,errors,evidence,saveFile,saved,send}){
  const out=process.env.GEODA_RESULTS;
  const run=fn=>(...args)=>js('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  const links={};
  const report=await exerciseDataManager({
    drive:run(dataManagerAction), sql:run(action),
    file:fs.readFileSync(path.join(out,'regions.fgb')).toString('base64'),
    async verify(label,keys,operation) {
      const expected = keys || (label==='histogram' ? hist : scatter);
      await check(label,expected,typeof operation==='string'?()=>brush(operation):operation);
      const {keys:ids,bins}=evidence.at(-1);
      links[label]={keys:ids.slice().sort(),bins};
    },
    async capture(label){
      const image=await getTable().webContents.capturePage();
      fs.writeFileSync(path.join(out,'data14-'+label+'.png'),image.toPNG());
    }
  });
  saveFile(path.join(out,'native14.gdan'));
  await until(()=>saved.length || errors.length,'save new layers');
  if (errors.length) throw Error(JSON.stringify(errors));
  const project=getState().project.layers;
  const epoch=getState().epoch;
  send({op:'layer',epoch,edit:{action:'activate',index:0}});
  await until(()=>getState().epoch!==epoch,'original layer');
  await check('original',['75']);
  const original=evidence.at(-1).keys;
  fs.writeFileSync(path.join(out,'native-data14.json'),JSON.stringify({passed:true,report,links,project,original},null,2)+'\n');
  console.log('PASS desktop Data Manager, Calculator, joins and SQL layer');
};
