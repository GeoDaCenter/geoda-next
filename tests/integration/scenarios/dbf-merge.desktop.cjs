const {dialog,Menu}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitDbfMerge}=require('./dbf-merge.cjs');
module.exports=require('../desktop-textbook.mts').default(105,h=>{
  const out=process.env.GEODA_RESULTS;
  return visitDbfMerge({...h,
    csv:fs.readFileSync(path.join(out,'Chicago105.csv'),'utf8'),
    async merge(){Menu.getApplicationMenu().getMenuItemById('table-merge').click();},
    async file(run){
      const original=dialog.showOpenDialog;
      let called=false;
      dialog.showOpenDialog=async(_,options)=>{
        if(called||options.title!=='Open project or data'||!options.filters.some(f=>f.extensions.includes('geojson')))
          throw Error('Unexpected file picker');
        called=true;
        return {canceled:false,filePaths:[path.join(out,'Chicago101.geojson')]};
      };
      try{
        await run();
        if(!called)throw Error('File picker missing');
      }finally{dialog.showOpenDialog=original;}
    }
  });
});
