const {Menu,dialog}=require('electron');
const path=require('node:path');
const {visitTextEncoding}=require('./text-encoding.cjs');
module.exports=require('../desktop-textbook.mts').default(113,h=>visitTextEncoding({...h,
  async file(ext,run){
    const original=dialog.showOpenDialog;
    let once=false;
    dialog.showOpenDialog=async(_,options)=>{
      if(once||options.title!==(ext==='csv'?'Open project or data':'Add layer')||
        !options.filters.some(item=>item.extensions.includes(ext)))throw Error('Unexpected picker');
      once=true;
      return {canceled:false,filePaths:[path.join(process.env.GEODA_RESULTS,'Ceara113.'+ext)]};
    };
    try{
      if(ext==='csv')await run();
      else Menu.getApplicationMenu().getMenuItemById('table-encode').click();
      for(let i=0;i<200&&!once;i++)await new Promise(r=>setTimeout(r,20));
      if(!once)throw Error('Missing file picker');
    }finally{dialog.showOpenDialog=original;}
  }
}));
