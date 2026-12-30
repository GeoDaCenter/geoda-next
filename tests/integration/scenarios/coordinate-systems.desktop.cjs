const fs=require('node:fs'),path=require('node:path');
const {Menu,dialog}=require('electron');
const {visitCoordinateSystems}=require('./coordinate-systems.cjs');
module.exports=require('../desktop-textbook.mts').default(89,async h=>{
  const out=process.env.GEODA_RESULTS;
  const name='community_areas_proj.zip';
  const filename=path.join(fs.mkdtempSync(path.join(out,'state89-')),name);
  return visitCoordinateSystems({...h,
    point:fs.readFileSync(path.join(out,'Cars89.zip')).toString('base64'),
    async saveAs(){Menu.getApplicationMenu().getMenuItemById('table-export').click();},
    async dialog(mode,run){
      const save=mode==='save';
      const prop=save?'showSaveDialog':'showOpenDialog',original=dialog[prop];
      let called=false;
      dialog[prop]=async(_,options)=>{
        if(called || options.title!==(save?'Save a new file':'Open project or data') ||
          (save?options.defaultPath!==name:options.filters[0].extensions.join()!=='shp,zip'))
          return {canceled:true};
        called=true;
        return save?{canceled:false,filePath:filename}:{canceled:false,filePaths:[filename]};
      };
      try{
        const result=await run();
        if(!called)throw Error('Missing '+mode+' dialog');
        return save?{...result,file:new Uint8Array(fs.readFileSync(filename))}:result;
      }finally{dialog[prop]=original;}
    }
  });
});
