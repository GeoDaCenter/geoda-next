const {dialog}=require('electron');
const path=require('node:path');
const {visitTabularImport}=require('./tabular-import.cjs');
module.exports=require('../desktop-textbook.mts').default(65,h=>visitTabularImport({
  ...h,async openLocal(ext,load){
    const original=dialog.showOpenDialog;
    let called=false;
    dialog.showOpenDialog=async(_,options)=>{
      if(called||options.title!=='Open project or data'||!options.filters.some(f=>f.extensions.includes(ext)))
        throw Error('Unexpected file picker for '+ext);
      called=true;
      return {canceled:false,filePaths:[path.resolve(process.env.GEODA_RESULTS,'Chicago65.'+ext)]};
    };
    try{
      await load();
      if(!called)throw Error('No file picker for '+ext);
    }finally{dialog.showOpenDialog=original;}
  }
}));
