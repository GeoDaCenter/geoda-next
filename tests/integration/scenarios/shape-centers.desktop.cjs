const {dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitShapeCenters}=require('./shape-centers.cjs');
module.exports=require('../desktop-textbook.mts').default(93,h=>visitShapeCenters({...h,async file(name,save){
  const filename=name+'.zip';
  const output=path.join(fs.mkdtempSync(path.join(process.env.GEODA_RESULTS,'shape93-')),filename);
  const original=dialog.showSaveDialog;
  let once=false;
  dialog.showSaveDialog=async(_,opts)=>{
    if(once||opts.title!=='Save a new file'||opts.defaultPath!==filename)return {canceled:true};
    once=true;
    return {canceled:false,filePath:output};
  };
  try{
    await save();
    return new Uint8Array(fs.readFileSync(output));
  }finally{dialog.showSaveDialog=original;}
}}));
