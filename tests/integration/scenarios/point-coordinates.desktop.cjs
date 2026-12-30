const {dialog,Menu}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitPointCoordinates}=require('./point-coordinates.cjs');
module.exports=require('../desktop-textbook.mts').default(97,h=>visitPointCoordinates({
  ...h,async command(id){
    if(id.startsWith('map-'))return h.open(id);
    Menu.getApplicationMenu().getMenuItemById(id).click();
  },
  async file(name,run){
    const out=process.env.GEODA_RESULTS;
    const filename=name?path.join(fs.mkdtempSync(path.join(out,'points97-')),name+'.zip'):path.join(out,'Chicago97.csv');
    const prop=name?'showSaveDialog':'showOpenDialog',original=dialog[prop];
    let once=false;
    dialog[prop]=async(_,options)=>{
      if(once||(name?options.title!=='Save a new file'||options.defaultPath!==name+'.zip':
          options.title!=='Open project or data'||!options.filters.some(f=>f.extensions.includes('csv'))))
        throw Error('Unexpected file picker');
      once=true;
      return name?{canceled:false,filePath:filename}:{canceled:false,filePaths:[filename]};
    };
    try{
      const result=await run();
      if(!once)throw Error('File picker missing');
      return name?{...result,file:new Uint8Array(fs.readFileSync(filename))}:result;
    }finally{dialog[prop]=original;}
  }
}));
