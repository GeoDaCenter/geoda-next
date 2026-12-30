const {dialog}=require('electron');
const path=require('node:path');
const {visit82}=require('./shapefile-import.cjs');
module.exports=require('../desktop-textbook.mts').default(82,h=>visit82({...h,async choose82(base,run){
  const open=dialog.showOpenDialog;
  let called=false;
  dialog.showOpenDialog=async(_,opts)=>{
    if(called||opts.title!=='Open project or data'||opts.filters[0].extensions.join()!=='shp,zip')
      return {canceled:true};
    called=true;
    return {canceled:false,filePaths:[path.join(process.env.GEODA_RESULTS,base+'.zip')]};
  };
  try{
    const result=await run();
    if(!called)throw Error('Missing native selector');
    return result;
  }finally{dialog.showOpenDialog=open}
}}));
