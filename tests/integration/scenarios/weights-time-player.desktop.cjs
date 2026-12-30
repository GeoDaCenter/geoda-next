const {dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path');
const {visitWeightsTimePlayer}=require('./weights-time-player.cjs');
module.exports=require('../desktop-textbook.mts').default(137,h=>visitWeightsTimePlayer({...h,async exportLegacyProject(save){
  const output=path.join(fs.mkdtempSync(path.join(process.env.GEODA_RESULTS,'classic137-')),'Panel.gda');
  const original=dialog.showSaveDialog;
  let once=false;
  dialog.showSaveDialog=async(_,opts)=>{
    if(once||opts.title!=='Save a new file'||opts.defaultPath!=='Panel.gda')return {canceled:true};
    once=true;
    return {canceled:false,filePath:output};
  };
  try{
    const result=await save();
    return {...result,xml:fs.readFileSync(output,'utf8')};
  }finally{dialog.showSaveDialog=original;}
}}));
