const {dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitAggregateAndDissolve}=require('./aggregate-and-dissolve.cjs');
const {readAggregateOutput}=require('../aggregate-files.cjs');
module.exports=require('../desktop-textbook.mts').default(85,h=>visitAggregateAndDissolve({...h,async file(ext,save){
  const name='Chicago_district_2020.'+ext;
  const file=path.join(fs.mkdtempSync(path.join(process.env.GEODA_RESULTS,'district85-')),name);
  const original=dialog.showSaveDialog;
  let once=false;
  dialog.showSaveDialog=async(_,opts)=>{
    if(once||opts.title!=='Save a new file'||opts.defaultPath!==name)return {canceled:true};
    once=true;
    return {canceled:false,filePath:file};
  };
  try{
    await save();
    return readAggregateOutput(ext,new Uint8Array(fs.readFileSync(file)));
  }finally{dialog.showSaveDialog=original;}
}}));
