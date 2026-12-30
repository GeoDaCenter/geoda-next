const {dialog,Menu}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitGmlRecentFiles}=require('./gml-recent-files.cjs');
module.exports=require('../desktop-textbook.mts').default(101,h=>{
  const out=process.env.GEODA_RESULTS;
  const dst=path.join(fs.mkdtempSync(path.join(out,'gml-import-')),'Chicago_community_areas.gml');
  return visitGmlRecentFiles({...h,
    async saveAs(){Menu.getApplicationMenu().getMenuItemById('table-export').click();},
    async file(mode,run){
      const save=mode==='save',source=mode==='geo'?path.join(out,'Chicago101.geojson'):dst;
      const prop=save?'showSaveDialog':'showOpenDialog',original=dialog[prop];
      let called=false;
      dialog[prop]=async(_,options)=>{
        if(called||(save?options.title!=='Save a new file'||options.defaultPath!==path.basename(dst):
          options.title!=='Open project or data'||!options.filters[0].extensions.includes(path.extname(source).slice(1))))
          throw Error('Unexpected file picker');
        called=true;
        return save?{canceled:false,filePath:dst}:{canceled:false,filePaths:[source]};
      };
      try{
        await run();
        if(!called)throw Error('File picker missing');
        if(save)return fs.readFileSync(dst,'utf8');
      }finally{dialog[prop]=original;}
    }
  });
});
